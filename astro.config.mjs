import node from "@astrojs/node";
import react from "@astrojs/react";
import icon from "astro-iconset";
import { defineConfig } from "astro/config";
import { fileURLToPath } from "node:url";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";
import { Features } from "lightningcss";

const shopPluginEntrypoint = fileURLToPath(new URL("./src/plugins/shop.ts", import.meta.url));
const themePluginEntrypoint = fileURLToPath(new URL("./src/plugins/theme.ts", import.meta.url));
const themeAdminEntrypoint = fileURLToPath(
	new URL("./src/plugins/theme-admin/index.tsx", import.meta.url),
);

// Public domain of the exported site, e.g. SITE_URL=https://example.com npm run export.
// Canonical links, og:url, JSON-LD and the sitemap are built from it.
const siteUrl = process.env.SITE_URL?.replace(/\/+$/, "") || undefined;

export default defineConfig({
	site: siteUrl,
	output: "static",
	adapter: node({
		mode: "standalone",
	}),
	build: {
		// "auto" inlines only small stylesheets; the shared block CSS stays in
		// cached /_astro/*.css files instead of being repeated in every page.
		inlineStylesheets: "auto",
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		css: {
			// Keep light-dark() native so the footer theme switcher works in
			// production. For older browsers, Lightning CSS otherwise rewrites
			// it into variables that follow only prefers-color-scheme, which the
			// :root.light / :root.dark color-scheme rules in Base.astro can't
			// reach. Browsers without light-dark() get the light fallback in
			// tokens.css.
			lightningcss: { exclude: Features.LightDark },
		},
	},
	integrations: [
		react(),
		icon({
			// Only ship the Phosphor icons actually referenced in templates,
			// not the full @iconify-json/ph set.
			include: {
				ph: [
					"arrow-right",
					"bell-simple",
					"buildings",
					"chart-bar",
					"chat-circle",
					"check",
					"check-circle",
					"clock",
					"cloud",
					"code",
					"currency-dollar",
					"envelope",
					"file-text",
					"gauge",
					"globe",
					"heart",
					"leaf",
					"lifebuoy",
					"lightning",
					"list",
					"lock",
					"map-pin",
					"minus",
					"pause",
					"phone",
					"play",
					"plug",
					"plus",
					"shield-check",
					"sparkle",
					"star",
					"sun",
					"thermometer-simple",
					"trend-up",
					"users-three",
					"x",
					"shopping-cart",
					// Footer social links and contact icons (src/utils/social.ts).
					"facebook-logo",
					"instagram-logo",
					"youtube-logo",
					"x-logo",
					"linkedin-logo",
					"github-logo",
					"telegram-logo",
					"whatsapp-logo",
					"tiktok-logo",
					// Map block.
					"arrow-square-out",
					"navigation-arrow",
				],
			},
		}),
		emdash({
			database: sqlite({ url: "file:./data.db" }),
			updateCheck: false,
			admin: {
				// Ship only the Ukrainian admin catalog (English is always included).
				locales: ["uk"],
				hiddenNavItems: ["bylines", "calendar", "comments", "widgets", "sections", "import"],
			},
			storage: local({
				directory: "./uploads",
				baseUrl: "/_emdash/api/media/file",
			}),
			plugins: [
				{
					id: "site-shop",
					version: "1.0.0",
					entrypoint: shopPluginEntrypoint,
					format: "standard",
					capabilities: ["content:read", "content:write", "content:publish"],
					settingsSchema: {
						orderApiUrl: {
							type: "url",
							label: "Адреса API замовлень",
							description: "Повна URL-адреса, на яку надсилаються замовлення з кошика.",
							default: "https://crm-public.be4huu.workers.dev/api/public/order",
						},
					},
				},
				{
					id: "site-theme",
					version: "1.0.0",
					entrypoint: themePluginEntrypoint,
					// Native, so the plugin can ship its React admin page (Тема сайту).
					// The admin patch hides it from Plugins: see scripts/patch-emdash-admin.mjs.
					format: "native",
					adminEntry: themeAdminEntrypoint,
					adminPages: [{ path: "/", label: "Тема сайту", icon: "palette" }],
				},
			],
		}),
	],
	devToolbar: { enabled: false },
});
