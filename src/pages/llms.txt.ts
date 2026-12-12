import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings } from "emdash";
import { isEnabled } from "../utils/shop";
import { resolvePublicSiteUrl } from "../utils/site";

export const prerender = true;

const markdownText = (value: string) =>
	value.replace(/\s+/g, " ").trim().replace(/\[/g, "\\[").replace(/\]/g, "\\]");

export const GET: APIRoute = async () => {
	const [settings, productsResult, categoriesResult] = await Promise.all([
		getSiteSettings(),
		getEmDashCollection("products", { status: "published", limit: 1000 }),
		getEmDashCollection("product_categories", { status: "published", limit: 1000 }),
	]);

	if (productsResult.error) throw productsResult.error;
	if (categoriesResult.error) throw categoriesResult.error;

	const publicOrigin = resolvePublicSiteUrl(settings, "");
	const toPublicUrl = (path: string) => (publicOrigin ? new URL(path, publicOrigin).href : path);
	const siteTitle = settings.title?.trim() || "Auto Save";
	const tagline = settings.tagline?.trim();
	const products = productsResult.entries.filter((product) => isEnabled(product.data.active));

	const lines = [
		`# ${markdownText(siteTitle)}`,
		...(tagline ? [`> ${markdownText(tagline)}`] : []),
		"",
		"## Store",
		`- [Home](${toPublicUrl("/")})`,
		`- [Contact](${toPublicUrl("/contact")})`,
		"",
		"## Product categories",
		...categoriesResult.entries.map(
			(category) =>
				`- [${markdownText(category.data.title)}](${toPublicUrl(
					`/shop/category/${encodeURIComponent(category.id)}`,
				)})`,
		),
		"",
		"## Products",
		...products.map(
			(product) =>
				`- [${markdownText(product.data.title)}](${toPublicUrl(
					`/shop/${encodeURIComponent(product.id)}`,
				)})`,
		),
		"",
		"## Search resources",
		`- [XML sitemap](${toPublicUrl("/sitemap.xml")})`,
		`- [Robots rules](${toPublicUrl("/robots.txt")})`,
		"",
	];

	return new Response(lines.join("\n"), {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
}
