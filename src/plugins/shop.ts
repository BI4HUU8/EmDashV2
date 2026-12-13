import {
	definePlugin,
	getEmDashEntry,
	PluginRouteError,
	ulid,
	type KVAccess,
} from "emdash";
import {
	isEnabled,
	isShopCurrency,
	normalizeCurrency,
	toMinorUnits,
	type ShopCurrency,
} from "../utils/shop";

interface SubmittedItem {
	slug: string;
	quantity: number;
	unitPriceMinor: number;
	currency?: ShopCurrency;
}

interface RateLimitRecord {
	count: number;
	resetAt: number;
}

interface OrderLine {
	/** The CRM product ID when set, otherwise the product's own ID. */
	id: string;
	productId: string;
	crmId: string | null;
	productSlug: string;
	title: string;
	sku: string | null;
	quantity: number;
	currency: ShopCurrency;
	unitPriceMinor: number;
	lineTotalMinor: number;
}

const MAX_BODY_BYTES = 16_384;
const MAX_ITEMS = 20;
const MAX_REQUESTS_PER_WINDOW = 8;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSubmittedItem(value: unknown): value is SubmittedItem {
	if (!isRecord(value)) return false;
	const { slug, quantity, unitPriceMinor, currency } = value;
	return (
		typeof slug === "string" &&
		slug.length > 0 &&
		slug.length <= 160 &&
		typeof quantity === "number" &&
		Number.isInteger(quantity) &&
		quantity >= 1 &&
		quantity <= 10 &&
		typeof unitPriceMinor === "number" &&
		Number.isSafeInteger(unitPriceMinor) &&
		unitPriceMinor > 0 &&
		(currency === undefined || isShopCurrency(currency))
	);
}

async function hashAddress(address: string): Promise<string> {
	const bytes = new TextEncoder().encode(address);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function applyRateLimit(
	kv: KVAccess,
	address: string,
): Promise<{ limited: boolean; retryAfterSeconds: number }> {
	const key = `checkout-rate-limits:${await hashAddress(address || "unknown")}`;
	for (let attempt = 0; attempt < 5; attempt++) {
		const now = Date.now();
		const current = await kv.getVersioned<RateLimitRecord>(key);
		const activeWindow = current !== null && current.value.resetAt > now;
		if (activeWindow && current.value.count >= MAX_REQUESTS_PER_WINDOW) {
			return {
				limited: true,
				retryAfterSeconds: Math.max(1, Math.ceil((current.value.resetAt - now) / 1000)),
			};
		}

		const resetAt = activeWindow ? current.value.resetAt : now + RATE_LIMIT_WINDOW_MS;
		const result = await kv.compareAndSet(key, current?.revision ?? null, {
			count: activeWindow ? current.value.count + 1 : 1,
			resetAt,
		});
		if (result.applied) return { limited: false, retryAfterSeconds: 0 };
	}

	throw new Error("Could not update checkout rate limit after concurrent retries");
}

export default definePlugin({
	id: "site-shop",
	version: "1.0.0",
	capabilities: ["content:read", "content:write", "content:publish"],
	hooks: {
		"content:afterSave": async (event, ctx) => {
			if (
				!event.isNew ||
				(event.collection !== "products" && event.collection !== "product_categories")
			) {
				return;
			}

			const id = event.content.id;
			if (typeof id !== "string") {
				throw new Error(`Cannot auto-publish new ${event.collection}: missing content ID`);
			}

			const content = ctx.content;
			if (!content?.getVersioned || !content.publish) {
				throw new Error("Cannot auto-publish new shop content: publishing capability is unavailable");
			}

			const versioned = await content.getVersioned(event.collection, id);
			if (!versioned) {
				throw new Error(`Cannot auto-publish ${event.collection}/${id}: content was not found`);
			}
			if (versioned.item.status !== "draft") return;

			await content.publish(event.collection, id, { _rev: versioned._rev });
		},
	},
	routes: {
		orders: {
			public: true,
			methods: ["POST"],
			request: { body: "json", maxBytes: MAX_BODY_BYTES },
			handler: async ({ input, request, requestMeta, kv, content }) => {
				const requestUrl = new URL(request.url);
				if (requestUrl.pathname !== "/api/orders") {
					throw PluginRouteError.notFound();
				}

				const origin = request.headers.get("origin");
				if (!origin || origin !== requestUrl.origin) {
					throw new PluginRouteError(
						"ORIGIN_REJECTED",
						"The order request could not be verified.",
						403,
					);
				}

				if (!isRecord(input)) {
					throw PluginRouteError.badRequest("The order details are invalid.");
				}

				const name = typeof input.name === "string" ? input.name.trim() : "";
				const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
				const phone = typeof input.phone === "string" ? input.phone.trim() : "";
				if (
					name.length < 2 ||
					name.length > 100 ||
					email.length > 254 ||
					!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
					phone.length > 40
				) {
					throw PluginRouteError.badRequest("Check your name, email, and phone number.");
				}

				if (typeof input.website === "string" && input.website.trim()) {
					throw PluginRouteError.badRequest("The order could not be submitted.");
				}

				if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > MAX_ITEMS) {
					throw PluginRouteError.badRequest("The cart contains invalid items.");
				}

				const submittedItems = input.items.filter(isSubmittedItem);
				if (submittedItems.length !== input.items.length) {
					throw PluginRouteError.badRequest("The cart contains invalid items.");
				}
				if (new Set(submittedItems.map((item) => item.slug)).size !== submittedItems.length) {
					throw PluginRouteError.badRequest("The cart contains duplicate products.");
				}

				const address =
					request.headers.get("x-shop-client-address") ??
					requestMeta.ip ??
					"unknown";
				const limit = await applyRateLimit(kv, address);
				if (limit.limited) {
					throw new PluginRouteError(
						"RATE_LIMITED",
						"Please wait before submitting another order.",
						429,
						{ retryAfterSeconds: limit.retryAfterSeconds },
					);
				}

				const lookups = await Promise.all(
					submittedItems.map((item) => getEmDashEntry("products", item.slug)),
				);
				for (const result of lookups) {
					if (result.error) {
						console.error("[shop] Product lookup failed while creating an order:", result.error);
						throw new PluginRouteError(
							"PRODUCT_LOOKUP_FAILED",
							"The shop could not verify the products.",
							503,
						);
					}
				}

				const currentPrices: Record<string, number> = {};
				const currentCurrencies: Record<string, ShopCurrency> = {};
				const orderLines: OrderLine[] = [];
				const totalsMinor: Record<ShopCurrency, number> = { UAH: 0, USD: 0 };
				for (let index = 0; index < submittedItems.length; index++) {
					const submitted = submittedItems[index];
					const product = lookups[index].entry;
					if (
						!product ||
						!isEnabled(product.data.active) ||
						!isEnabled(product.data.in_stock)
					) {
						throw PluginRouteError.conflict(
							"A product in your cart is no longer available.",
							{ productSlug: submitted.slug },
						);
					}

					const priceMinor =
						typeof product.data.price_uah === "number"
							? toMinorUnits(product.data.price_uah)
							: null;
					if (priceMinor === null) {
						console.error(`[shop] Product ${product.id} has an invalid price`);
						throw new PluginRouteError(
							"PRODUCT_PRICE_INVALID",
							"A product price needs to be corrected.",
							503,
						);
					}

					const currency = normalizeCurrency(product.data.currency);
					currentPrices[submitted.slug] = priceMinor;
					currentCurrencies[submitted.slug] = currency;
					if (
						submitted.unitPriceMinor !== priceMinor ||
						normalizeCurrency(submitted.currency) !== currency
					) {
						continue;
					}

					const lineTotalMinor = priceMinor * submitted.quantity;
					if (!Number.isSafeInteger(lineTotalMinor) || totalsMinor[currency] > 1_000_000_000 - lineTotalMinor) {
						throw PluginRouteError.badRequest("The order total is too large.");
					}
					totalsMinor[currency] += lineTotalMinor;
					const crmId = product.data.crm_id?.trim() || null;
					orderLines.push({
						id: crmId ?? product.data.id,
						productId: product.data.id,
						crmId,
						productSlug: product.id,
						title: product.data.title,
						sku: product.data.sku || null,
						quantity: submitted.quantity,
						currency,
						unitPriceMinor: priceMinor,
						lineTotalMinor,
					});
				}

				if (
					submittedItems.some(
						(item) =>
							item.unitPriceMinor !== currentPrices[item.slug] ||
							normalizeCurrency(item.currency) !== currentCurrencies[item.slug],
					)
				) {
					throw new PluginRouteError(
						"PRICE_CHANGED",
						"A product price changed. Review the updated cart before submitting.",
						409,
						{ currentPrices, currentCurrencies },
					);
				}

				if (!content?.create) {
					throw new PluginRouteError(
						"NOT_CONFIGURED",
						"The shop is not ready to accept orders.",
						503,
					);
				}

				const orderCode = ulid().slice(-6);
				await content.create("shop_orders", {
					title: `Order ${orderCode}`,
					customer_name: name,
					customer_email: email,
					customer_phone: phone,
					items: orderLines,
					// UAH lines only; each line in `items` records its own currency.
					total_uah: totalsMinor.UAH / 100,
					order_status: "new",
				});

				return { orderCode };
			},
		},
	},
});
