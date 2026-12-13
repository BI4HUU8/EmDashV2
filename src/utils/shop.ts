export const SHOP_CURRENCIES = ["UAH", "USD"] as const;
export type ShopCurrency = (typeof SHOP_CURRENCIES)[number];
export const DEFAULT_SHOP_CURRENCY: ShopCurrency = "UAH";

export function isShopCurrency(value: unknown): value is ShopCurrency {
	return typeof value === "string" && (SHOP_CURRENCIES as readonly string[]).includes(value);
}

/** Products saved before the currency field existed have no value: they are priced in UAH. */
export function normalizeCurrency(value: unknown): ShopCurrency {
	return isShopCurrency(value) ? value : DEFAULT_SHOP_CURRENCY;
}

const amountFormatter = new Intl.NumberFormat("uk-UA", {
	minimumFractionDigits: 0,
	maximumFractionDigits: 2,
});

/** Formats a price as "10 грн" or "$10". */
export function formatPrice(amount: number, currency: unknown = DEFAULT_SHOP_CURRENCY): string {
	const value = amountFormatter.format(amount);
	return normalizeCurrency(currency) === "USD" ? `$${value}` : `${value} грн`;
}

export function isEnabled(value: boolean | number | null | undefined): boolean {
	return value === true || value === 1;
}

export function toMinorUnits(amount: number): number | null {
	if (!Number.isFinite(amount) || amount <= 0) return null;
	const minorUnits = Math.round(amount * 100);
	return Number.isSafeInteger(minorUnits) && Math.abs(amount * 100 - minorUnits) < 0.000001
		? minorUnits
		: null;
}
