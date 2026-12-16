import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const adminDirectory = resolve(root, "node_modules/@emdash-cms/admin");
const adminPackage = JSON.parse(
	readFileSync(resolve(adminDirectory, "package.json"), "utf8"),
);

if (adminPackage.version !== "1.6.0") {
	throw new Error(
		`Expected @emdash-cms/admin 1.6.0, found ${adminPackage.version}. Review the admin overrides before updating this patch.`,
	);
}

const stylesheetPath = resolve(adminDirectory, "dist/styles.css");
const stylesheet = readFileSync(stylesheetPath, "utf8");
const marker = "/* AutoSave EmDash admin overrides */";
const overrides = `${marker}
:root,
:host {
	--text-xs: 13px;
	--text-sm: 14px;
	--text-base: 15px;
	--text-lg: 17px;
}
[data-theme="classic"]:not([data-mode="dark"]) {
	--color-kumo-canvas: oklch(100% 0 0);
	--color-kumo-elevated: oklch(100% 0 0);
	--color-kumo-recessed: oklch(98% 0 0);
	--color-kumo-base: #fff;
}
[data-theme="classic"][data-mode="dark"] {
	--color-kumo-canvas: oklch(7% 0 0);
	--color-kumo-elevated: oklch(9% 0 0);
	--color-kumo-recessed: oklch(11% 0 0);
	--color-kumo-base: oklch(13% 0 0);
}`;

const markerIndex = stylesheet.indexOf(marker);
const originalStylesheet =
	markerIndex === -1 ? stylesheet : stylesheet.slice(0, markerIndex);
const patchedStylesheet = `${originalStylesheet.trimEnd()}\n${overrides}\n`;

if (stylesheet !== patchedStylesheet) {
	writeFileSync(stylesheetPath, patchedStylesheet);
}

// Each catalog ships twice: dist/locales/<locale>/messages.mjs and a bundled
// copy in dist/messages-<hash>.js (marked with a //#region comment), which is
// the one the admin actually loads. Patch both.
const distDirectory = resolve(adminDirectory, "dist");
const bundledCatalogs = new Map();
for (const file of readdirSync(distDirectory)) {
	if (!/^messages-.*\.js$/.test(file)) continue;
	const head = readFileSync(resolve(distDirectory, file), "utf8").slice(0, 120);
	const locale = head.match(/^\/\/#region src\/locales\/([\w-]+)\/messages\.mjs/)?.[1];
	if (locale) bundledCatalogs.set(locale, resolve(distDirectory, file));
}

for (const locale of ["en", "uk"]) {
	if (!bundledCatalogs.has(locale)) {
		throw new Error(`Could not find the bundled ${locale} EmDash message catalog.`);
	}
	for (const messagesPath of [
		resolve(adminDirectory, `dist/locales/${locale}/messages.mjs`),
		bundledCatalogs.get(locale),
	]) {
		patchCatalog(locale, messagesPath);
	}
}

function patchCatalog(locale, messagesPath) {
	const source = readFileSync(messagesPath, "utf8");
	const argumentStart = source.indexOf("JSON.parse(") + "JSON.parse(".length;
	const argumentEnd = source.lastIndexOf(");");

	if (argumentStart < "JSON.parse(".length || argumentEnd < argumentStart) {
		throw new Error(`Could not parse the ${locale} EmDash message catalog.`);
	}

	const serializedMessages = JSON.parse(
		source.slice(argumentStart, argumentEnd),
	);
	const messages = JSON.parse(serializedMessages);
	const before = JSON.stringify(messages);
	if (locale === "uk") {
		// Strings EmDash ships untranslated in Ukrainian (scripts/admin-uk-messages.json).
		const ukMessages = JSON.parse(
			readFileSync(resolve(root, "scripts/admin-uk-messages.json"), "utf8"),
		);
		for (const [id, message] of Object.entries(ukMessages)) {
			if (id in messages) messages[id] = message;
		}
	}
	const menuLabel = messages.NXjnVQ;

	if (
		!Array.isArray(menuLabel) ||
		menuLabel.length !== 1 ||
		!["Menus", "Меню", "Меню & Футер"].includes(menuLabel[0])
	) {
		throw new Error(`Unexpected ${locale} EmDash menu label; review the patch.`);
	}

	messages.NXjnVQ = ["Меню & Футер"];
	if (JSON.stringify(messages) !== before) {
		const patchedMessages = JSON.stringify(JSON.stringify(messages));
		writeFileSync(
			messagesPath,
			`${source.slice(0, argumentStart)}${patchedMessages}${source.slice(argumentEnd)}`,
		);
	}
}

// The admin picks its language from the emdash-locale cookie, then the
// browser's Accept-Language, so an English browser got English menus next to
// the Ukrainian collection and plugin labels. Default to Ukrainian instead;
// the language switcher still sets the cookie, which keeps priority.
const localeConfigPath = resolve(adminDirectory, "dist/locales/config.js");
const localeConfig = readFileSync(localeConfigPath, "utf8");
const localeOriginal = '\tconst acceptLang = request.headers.get("accept-language") ?? "";';
const localePatched = `\tif (SUPPORTED_LOCALE_CODES.has("uk")) return "uk";\n${localeOriginal}`;
if (!localeConfig.includes(localePatched)) {
	const count = localeConfig.split(localeOriginal).length - 1;
	if (count !== 1) {
		throw new Error(`Admin locale patch anchor found ${count} times; review scripts/patch-emdash-admin.mjs.`);
	}
	writeFileSync(localeConfigPath, localeConfig.replace(localeOriginal, localePatched));
}

// "Тема сайту" is the site-theme plugin's admin page. The plugin is part of
// the site, not an optional add-on, so it is hidden from Plugins and its page
// sits with Menus in the sidebar instead of under the Plugins heading.
const HIDDEN_PLUGINS = ["site-theme"];
const appPath = resolve(adminDirectory, "dist/App-6p4snG9E.js");
let app = readFileSync(appPath, "utf8");
const appPatches = [
	[
		"(joinsContentFolder(group, contentGroups) ? contentItems : pluginItems).push(item);",
		`(${JSON.stringify(HIDDEN_PLUGINS)}.includes(pluginId) ? manageItems : joinsContentFolder(group, contentGroups) ? contentItems : pluginItems).push(item);`,
	],
	[
		"const { data: plugins, isLoading, error } = useQuery({\n\t\tqueryKey: [\"plugins\"],\n\t\tqueryFn: fetchPlugins\n\t});",
		`const { data: allPlugins, isLoading, error } = useQuery({\n\t\tqueryKey: ["plugins"],\n\t\tqueryFn: fetchPlugins\n\t});\n\tconst plugins = allPlugins?.filter((plugin) => !${JSON.stringify(HIDDEN_PLUGINS)}.includes(plugin.id));`,
	],
	[
		// One place to edit the theme: the auto-generated settings form of a
		// hidden plugin (still reachable by URL or the command palette) shows
		// the plugin's own page (Тема сайту) instead.
		"\tconst { pluginId } = useParams$1({ from: \"/_admin/plugins-manager/$pluginId/settings\" });\n\treturn /* @__PURE__ */ jsx(PluginSettings, { pluginId });",
		`\tconst { pluginId } = useParams$1({ from: "/_admin/plugins-manager/$pluginId/settings" });\n\tconst HiddenPluginPage = usePluginPage(pluginId, "/");\n\tif (${JSON.stringify(HIDDEN_PLUGINS)}.includes(pluginId) && HiddenPluginPage) return /* @__PURE__ */ jsx(HiddenPluginPage, {});\n\treturn /* @__PURE__ */ jsx(PluginSettings, { pluginId });`,
	],
];
const appBefore = app;
for (const [original, patched] of appPatches) {
	if (app.includes(patched)) continue;
	const count = app.split(original).length - 1;
	if (count !== 1) {
		throw new Error(`Admin bundle patch anchor found ${count} times; review scripts/patch-emdash-admin.mjs.`);
	}
	app = app.replace(original, patched);
}
if (app !== appBefore) {
	writeFileSync(appPath, app);
	// Vite serves the admin from its pre-bundled copy in node_modules/.vite and
	// does not notice edits inside node_modules: drop it, so the next
	// `npm run dev` re-bundles the patched admin.
	rmSync(resolve(root, "node_modules/.vite"), { recursive: true, force: true });
}


// The dev-bypass login (README) re-applies seed/seed.json on every visit.
// Seeding replaces every item of each menu and widget area the seed lists,
// so each login reset the menus edited in Меню & Футер to the seed's (only
// the phone link in the header; nothing in the footer columns). Once the
// site is set up, keep seeding schema but leave menus and widget areas alone.
const devBypassPath = resolve(
	root,
	"node_modules/emdash/dist/astro/routes/api/setup/dev-bypass.mjs",
);
const devBypassOriginal = "const seedResult = await applySeed(emdash.db, seed, {";
const devBypassPatched =
	'const seedResult = await applySeed(emdash.db, await new OptionsRepository(emdash.db).get("emdash:setup_complete") ? { ...seed, menus: void 0, widgetAreas: void 0 } : seed, {';
const devBypass = readFileSync(devBypassPath, "utf8");
if (!devBypass.includes(devBypassPatched)) {
	const count = devBypass.split(devBypassOriginal).length - 1;
	if (count !== 1) {
		throw new Error(`dev-bypass patch anchor found ${count} times; review scripts/patch-emdash-admin.mjs.`);
	}
	writeFileSync(devBypassPath, devBypass.replace(devBypassOriginal, devBypassPatched));
}
