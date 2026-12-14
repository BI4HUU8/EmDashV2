import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";
import { resolveSiteIdentity } from "../utils/site";

// Web app manifest: lets Android and desktop browsers use the converted icons.
export const GET: APIRoute = async () => {
	const { siteTitle } = resolveSiteIdentity(await getSiteSettings());
	const manifest = {
		name: siteTitle,
		short_name: siteTitle,
		lang: "uk",
		start_url: "/",
		display: "browser",
		icons: [
			{ src: "/icon-192.png", sizes: "192x192", type: "image/png" },
			{ src: "/icon-512.png", sizes: "512x512", type: "image/png" },
		],
	};
	return new Response(JSON.stringify(manifest, null, "\t"), {
		headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
	});
};
