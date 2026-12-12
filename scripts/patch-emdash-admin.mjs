import { readFileSync, writeFileSync } from "node:fs";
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

for (const locale of ["en", "uk"]) {
	const messagesPath = resolve(
		adminDirectory,
		`dist/locales/${locale}/messages.mjs`,
	);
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
	const menuLabel = messages.NXjnVQ;

	if (
		!Array.isArray(menuLabel) ||
		menuLabel.length !== 1 ||
		!["Menus", "Меню", "Меню & Футер"].includes(menuLabel[0])
	) {
		throw new Error(`Unexpected ${locale} EmDash menu label; review the patch.`);
	}

	if (menuLabel[0] !== "Меню & Футер") {
		messages.NXjnVQ = ["Меню & Футер"];
		const patchedMessages = JSON.stringify(JSON.stringify(messages));
		writeFileSync(
			messagesPath,
			`${source.slice(0, argumentStart)}${patchedMessages}${source.slice(argumentEnd)}`,
		);
	}
}
