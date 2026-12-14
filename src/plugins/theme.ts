import { definePlugin } from "emdash";
import { themeSettingsSchema } from "./theme-settings.mjs";

// Site theme. A native plugin, so it can ship a React admin page:
// Admin → Тема сайту (src/plugins/theme-admin/) edits every setting: colours,
// presets, fonts, shape, spacing, header/footer and custom CSS. The plugin is
// hidden from Admin → Plugins (scripts/patch-emdash-admin.mjs); its settings
// schema stays, because it validates what the page saves.
//
// Base.astro reads the saved values through src/utils/theme.ts and turns
// them into CSS custom properties, so the plugin needs no hooks.
export function createPlugin() {
	return definePlugin({
		id: "site-theme",
		version: "1.0.0",
		capabilities: [],
		admin: {
			settingsSchema: themeSettingsSchema,
			pages: [{ path: "/", label: "Тема сайту", icon: "palette" }],
		},
	});
}

export default createPlugin;
