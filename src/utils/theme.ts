import { getPluginSettings } from "emdash";
import {
	FONT_PRESETS,
	FOOTER_VARIANTS,
	HEADER_VARIANTS,
	RADIUS_PRESETS,
	SPACING_PRESETS,
	THEME_COLOR_TOKENS,
	TOPBAR_VARIANTS,
	emailHref,
	parseTopbarLinks,
	phoneHref,
} from "../plugins/theme-settings.mjs";

export const THEME_PLUGIN_ID = "site-theme";

export interface SiteTopbar {
	/** A key of TOPBAR_VARIANTS. */
	style: string;
	text: string;
	phone: { label: string; url: string } | null;
	email: { label: string; url: string } | null;
	address: string;
	links: { label: string; url: string }[];
	social: boolean;
}

export interface SiteTheme {
	/** Token overrides, ready for a <style> element. Empty when nothing is set. */
	css: string;
	/** Editor-supplied CSS, escaped for a <style> element. */
	customCss: string;
	/** A validated Google Fonts / Bunny Fonts stylesheet URL. */
	fontStylesheetUrl: string | null;
	/** Header layout, a key of HEADER_VARIANTS. */
	header: string;
	/** Footer layout, a key of FOOTER_VARIANTS. */
	footer: string;
	/** Mini top bar above the header, or null when it is off or empty. */
	topbar: SiteTopbar | null;
	/** Hex page backgrounds for the theme-color meta tags. */
	themeColor: { light: string | null; dark: string | null };
}

const EMPTY_THEME: SiteTheme = {
	css: "",
	customCss: "",
	fontStylesheetUrl: null,
	header: "glass",
	footer: "columns",
	topbar: null,
	themeColor: { light: null, dark: null },
};

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_FUNCTION =
	/^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*[a-z0-9.,%/\s+-]+\)$/i;
const NAMED_COLOR = /^[a-z]{3,20}$/i;
const FONT_FAMILY = /^[\p{L}\p{N}\s,"'_-]+$/u;
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.bunny.net"]);

function str(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number {
	const n = typeof value === "number" ? value : Number(str(value));
	return Number.isFinite(n) ? n : 0;
}

/** Accepts hex, CSS colour functions and named colours; rejects anything else. */
export function sanitizeColor(value: unknown): string | null {
	const color = str(value);
	if (!color || color.length > 80) return null;
	if (HEX.test(color) || COLOR_FUNCTION.test(color) || NAMED_COLOR.test(color)) return color;
	return null;
}

function sanitizeFontFamily(value: unknown): string | null {
	const family = str(value);
	if (!family || family.length > 300 || !FONT_FAMILY.test(family)) return null;
	// Quotes must be balanced, or the declaration would swallow what follows.
	if ((family.match(/"/g)?.length ?? 0) % 2 || (family.match(/'/g)?.length ?? 0) % 2) return null;
	return family;
}

function sanitizeFontUrl(value: unknown): string | null {
	const raw = str(value);
	if (!raw) return null;
	try {
		const url = new URL(raw);
		return url.protocol === "https:" && FONT_HOSTS.has(url.hostname) ? url.href : null;
	} catch {
		return null;
	}
}

function presetFont(value: unknown): string | null {
	const key = str(value);
	return key && key in FONT_PRESETS ? FONT_PRESETS[key as keyof typeof FONT_PRESETS].stack : null;
}

/** Keeps editor CSS inside its <style> element: `<` can't open `</style>`. */
function escapeStyleText(css: string): string {
	return css.replace(/</g, "\\3c ");
}

function buildTopbar(settings: Record<string, unknown>): SiteTopbar | null {
	if (settings.topbarEnabled !== true) return null;
	const phone = str(settings.topbarPhone).slice(0, 40);
	const phoneUrl = phoneHref(phone);
	const email = str(settings.topbarEmail);
	const emailUrl = emailHref(email);
	const topbar: SiteTopbar = {
		style: pickVariant(settings.topbarStyle, TOPBAR_VARIANTS, "sunken"),
		text: str(settings.topbarText).slice(0, 160),
		phone: phoneUrl ? { label: phone, url: phoneUrl } : null,
		email: emailUrl ? { label: email, url: emailUrl } : null,
		address: str(settings.topbarAddress).slice(0, 160),
		links: parseTopbarLinks(settings.topbarLinks),
		social: settings.topbarSocial !== false,
	};
	return topbar;
}

function pickVariant(value: unknown, variants: Record<string, string>, fallback: string): string {
	const key = str(value);
	return key && Object.hasOwn(variants, key) ? key : fallback;
}

export function buildSiteTheme(settings: Record<string, unknown>): SiteTheme {
	// Layouts are structural, so they apply even when the style overrides are off.
	const header = pickVariant(settings.headerStyle, HEADER_VARIANTS, EMPTY_THEME.header);
	const footer = pickVariant(settings.footerStyle, FOOTER_VARIANTS, EMPTY_THEME.footer);
	const topbar = buildTopbar(settings);
	if (settings.enabled === false) return { ...EMPTY_THEME, header, footer, topbar };

	const declarations: string[] = [];
	const darkOnly: string[] = [];
	const set = (token: string, value: string | null) => {
		if (value) declarations.push(`\t${token}: ${value};`);
	};

	for (const { key, token } of THEME_COLOR_TOKENS) {
		const light = sanitizeColor(settings[`${key}Light`]);
		const dark = sanitizeColor(settings[`${key}Dark`]);
		if (light && dark) set(token, `light-dark(${light}, ${dark})`);
		else if (light) set(token, light);
		else if (dark) darkOnly.push(`\t${token}: ${dark};`);
	}
	// Mixed tokens follow the brand and accent, so they need no fields of their own.

	set("--font-body", sanitizeFontFamily(settings.fontBodyCustom) ?? presetFont(settings.fontBody));
	set(
		"--font-display",
		sanitizeFontFamily(settings.fontDisplayCustom) ?? presetFont(settings.fontDisplay),
	);
	set(
		"--font-heading",
		sanitizeFontFamily(settings.fontHeadingCustom) ?? presetFont(settings.fontHeading),
	);

	const fontSize = num(settings.fontSizeBase);
	if (fontSize >= 12 && fontSize <= 24) set("--font-size-base", `${fontSize / 16}rem`);

	// Header menu: Base.astro reads these with fallbacks to the default look.
	set("--font-nav", sanitizeFontFamily(settings.fontNavCustom) ?? presetFont(settings.fontNav));
	const navSize = num(settings.fontSizeNav);
	if (navSize >= 12 && navSize <= 22) set("--font-size-nav", `${navSize}px`);
	if (settings.navUppercase === true) {
		set("--nav-text-transform", "uppercase");
		set("--nav-letter-spacing", "0.06em");
	}

	for (const [field, token] of [
		["fontWeightHeading", "--font-weight-heading"],
		["fontWeightDisplay", "--font-weight-display"],
		["fontWeightNav", "--font-weight-nav"],
	] as const) {
		const weight = str(settings[field]);
		if (/^[1-9]00$/.test(weight)) set(token, weight);
	}

	const radius = RADIUS_PRESETS[str(settings.radius) as keyof typeof RADIUS_PRESETS];
	if (radius) {
		const v: Record<string, string> = radius.values;
		set("--radius-sm", v.sm);
		set("--radius", v.base);
		set("--radius-lg", v.lg);
		set("--radius-xl", v.xl);
		set("--radius-media", v.media);
		set("--radius-sheet", v.sheet);
		set("--radius-full", v.full ?? null);
	}

	const spacing = SPACING_PRESETS[str(settings.sectionSpace) as keyof typeof SPACING_PRESETS];
	if (spacing) set("--section-space", spacing.value);

	const width = num(settings.wideWidth);
	if (width >= 800 && width <= 1600) set("--wide-width", `${Math.round(width)}px`);

	if (settings.glows === false) {
		set("--glow-daylight", "none");
		set("--glow-dusk", "none");
	}

	// `html:root` outranks the plain `:root` in theme.css, whatever order
	// Astro emits the stylesheets in.
	const blocks: string[] = [];
	if (declarations.length) blocks.push(`html:root {\n${declarations.join("\n")}\n}`);
	if (darkOnly.length) {
		// A dark value without a light one changes dark mode only: the footer
		// switch pins it with :root.dark, otherwise the OS preference decides.
		const body = darkOnly.join("\n");
		blocks.push(`html:root.dark {\n${body}\n}`);
		blocks.push(
			`@media (prefers-color-scheme: dark) {\n\thtml:root:not(.light) {\n${body.replace(/^/gm, "\t")}\n\t}\n}`,
		);
	}

	const hex = (value: string | null) => (value && HEX.test(value) ? value : null);
	const bgLight = hex(sanitizeColor(settings.bgLight));
	const bgDark = sanitizeColor(settings.bgDark);
	return {
		css: blocks.join("\n"),
		customCss: escapeStyleText(str(settings.customCss)),
		fontStylesheetUrl: sanitizeFontUrl(settings.fontStylesheetUrl),
		header,
		footer,
		topbar,
		themeColor: { light: bgLight, dark: bgDark ? hex(bgDark) : bgLight },
	};
}

/** Reads the site-theme plugin settings. Never throws: a failure keeps the default look. */
export async function getSiteTheme(): Promise<SiteTheme> {
	try {
		return buildSiteTheme(await getPluginSettings(THEME_PLUGIN_ID));
	} catch (error) {
		console.error("[site-theme] Could not load theme settings:", error);
		return EMPTY_THEME;
	}
}
