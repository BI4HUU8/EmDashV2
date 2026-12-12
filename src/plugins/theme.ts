import { definePlugin } from "emdash";

// Site theme: its settings form (Admin → Plugins → Site theme → Settings)
// is generated from src/plugins/theme-settings.mjs. Base.astro reads the
// saved values through src/utils/theme.ts and turns them into CSS custom
// properties, so the plugin itself needs no hooks or capabilities.
export default definePlugin({
	id: "site-theme",
	version: "1.0.0",
	capabilities: [],
});
