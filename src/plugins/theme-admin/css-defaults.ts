// Reads the site's current colours straight from its stylesheets, so the
// theme page always starts from what the site really looks like: the
// defaults in tokens.css, overridden by theme.css.
import themeCss from "../../styles/theme.css?raw";
import tokensCss from "../../styles/tokens.css?raw";
import { THEME_COLOR_TOKENS } from "../theme-settings.mjs";
import { cssToHex } from "./colors";

type Declarations = Map<string, string>;

/**
 * Collects custom properties declared directly in `:root` rules, ignoring
 * rules nested in @media / @supports (such as the light-dark() fallback).
 * Rules inside @layer count: tokens.css keeps its defaults in @layer base.
 */
function rootDeclarations(css: string, into: Declarations = new Map()): Declarations {
	const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
	const stack: string[] = [];
	let buffer = "";
	for (const char of source) {
		if (char === "{") {
			stack.push(buffer.trim());
			buffer = "";
		} else if (char === "}") {
			flush();
			stack.pop();
			buffer = "";
		} else if (char === ";") {
			flush();
			buffer = "";
		} else {
			buffer += char;
		}
	}
	return into;

	function flush() {
		const selector = stack.at(-1) ?? "";
		const conditional = stack.slice(0, -1).some((rule) => /^@(media|supports|container)/.test(rule));
		if (conditional || !selector.split(",").some((part) => part.trim() === ":root")) return;
		const match = /^\s*(--[\w-]+)\s*:\s*([\s\S]+)$/.exec(buffer);
		if (match) into.set(match[1], match[2].trim().replace(/\s+/g, " "));
	}
}

/** Splits at top-level commas: `a, rgb(1, 2, 3)` → ["a", "rgb(1, 2, 3)"]. */
function splitArgs(value: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let current = "";
	for (const char of value) {
		if (char === "(") depth++;
		if (char === ")") depth--;
		if (char === "," && depth === 0) {
			parts.push(current.trim());
			current = "";
		} else current += char;
	}
	parts.push(current.trim());
	return parts;
}

/** Replaces the first `name(...)` call in value using fn on its arguments. */
function replaceCall(value: string, name: string, fn: (args: string[]) => string): string | null {
	const start = value.indexOf(`${name}(`);
	if (start < 0) return null;
	let depth = 0;
	for (let i = start + name.length; i < value.length; i++) {
		if (value[i] === "(") depth++;
		if (value[i] === ")" && --depth === 0) {
			const args = splitArgs(value.slice(start + name.length + 1, i));
			return value.slice(0, start) + fn(args) + value.slice(i + 1);
		}
	}
	return null;
}

/** Resolves var() and light-dark() for one colour mode. */
function resolve(value: string, mode: "light" | "dark", vars: Declarations, depth = 0): string {
	if (depth > 12) return value;
	let result = value;
	for (let next; (next = replaceCall(result, "light-dark", ([light, dark]) => (mode === "light" ? light : dark))); ) {
		result = next;
	}
	for (
		let next;
		(next = replaceCall(result, "var", ([name, fallback]) => {
			const declared = vars.get(name.trim());
			return declared !== undefined
				? resolve(declared, mode, vars, depth + 1)
				: (fallback ?? "transparent");
		}));

	) {
		result = next;
	}
	return result;
}

export interface ColorDefaults {
	/** Hex values keyed like the settings: bgLight, bgDark, … */
	values: Record<string, string>;
	/** The CSS each default came from, for the tooltip. */
	sources: Record<string, string>;
}

/** The site's current colour for every editable token, light and dark. */
export function readColorDefaults(): ColorDefaults {
	const vars = rootDeclarations(themeCss, rootDeclarations(tokensCss));
	const values: Record<string, string> = {};
	const sources: Record<string, string> = {};
	for (const { key, token } of THEME_COLOR_TOKENS) {
		const raw = vars.get(token) ?? "";
		for (const mode of ["light", "dark"] as const) {
			const settingKey = `${key}${mode === "light" ? "Light" : "Dark"}`;
			values[settingKey] = cssToHex(resolve(raw, mode, vars)) ?? (mode === "light" ? "#ffffff" : "#000000");
			sources[settingKey] = `${token}: ${raw}`;
		}
	}
	return { values, sources };
}
