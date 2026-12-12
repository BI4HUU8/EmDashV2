// Ready-made palettes. Each one is generated in OKLCH from a neutral hue,
// a brand hue and an accent hue, so light and dark modes stay in step.
import { oklchToHex } from "./colors";

export interface Preset {
	id: string;
	name: string;
	/** Hex values keyed like the settings (bgLight, bgDark, …). Empty = site defaults. */
	values: Record<string, string>;
}

interface Recipe {
	id: string;
	name: string;
	/** Hue of the neutrals (backgrounds, text) and how tinted they are. */
	hue: number;
	tint: number;
	/** Brand (buttons) hue and chroma; chroma 0 keeps the ink-coloured buttons. */
	brandHue: number;
	brandChroma: number;
	accentHue: number;
}

function build({ hue, tint, brandHue, brandChroma, accentHue }: Recipe): Record<string, string> {
	const n = (l: number, c = tint) => oklchToHex(l, c, hue);
	const pairs: Record<string, [string, string]> = {
		bg: [n(0.985, tint * 0.6), n(0.16, tint * 0.8)],
		surface: [n(0.998, tint * 0.3), n(0.2, tint * 0.8)],
		sunken: [n(0.955), n(0.225)],
		text: [n(0.2, tint * 1.4), n(0.965, tint * 0.5)],
		textSecondary: [n(0.45, tint * 1.6), n(0.78, tint)],
		muted: [n(0.56, tint * 1.4), n(0.66, tint)],
		brand: brandChroma
			? [oklchToHex(0.48, brandChroma, brandHue), oklchToHex(0.8, brandChroma * 0.8, brandHue)]
			: [n(0.2, tint * 1.4), n(0.965, tint * 0.5)],
		onBrand: brandChroma ? ["#ffffff", oklchToHex(0.2, 0.03, brandHue)] : [n(0.985, tint * 0.6), n(0.18)],
		accent: [oklchToHex(0.66, 0.16, accentHue), oklchToHex(0.8, 0.14, accentHue)],
		night: [n(0.21, tint * 2), n(0.24, tint * 2)],
		onNight: [n(0.97, tint * 0.5), n(0.97, tint * 0.5)],
	};
	const values: Record<string, string> = {};
	for (const [key, [light, dark]] of Object.entries(pairs)) {
		values[`${key}Light`] = light;
		values[`${key}Dark`] = dark;
	}
	return values;
}

const RECIPES: Recipe[] = [
	{ id: "ocean", name: "Океан", hue: 240, tint: 0.012, brandHue: 250, brandChroma: 0.15, accentHue: 65 },
	{ id: "forest", name: "Ліс", hue: 150, tint: 0.012, brandHue: 155, brandChroma: 0.11, accentHue: 85 },
	{ id: "plum", name: "Слива", hue: 320, tint: 0.012, brandHue: 320, brandChroma: 0.14, accentHue: 70 },
	{ id: "terracotta", name: "Теракота", hue: 50, tint: 0.012, brandHue: 38, brandChroma: 0.14, accentHue: 90 },
	{ id: "graphite", name: "Графіт", hue: 260, tint: 0.004, brandHue: 260, brandChroma: 0, accentHue: 250 },
	{ id: "sand", name: "Пісок", hue: 80, tint: 0.018, brandHue: 60, brandChroma: 0.09, accentHue: 30 },
	{ id: "mint", name: "М'ята", hue: 175, tint: 0.01, brandHue: 180, brandChroma: 0.1, accentHue: 25 },
	{ id: "berry", name: "Ягода", hue: 10, tint: 0.01, brandHue: 5, brandChroma: 0.17, accentHue: 75 },
];

export function presets(): Preset[] {
	return [
		{ id: "default", name: "Стандартна", values: {} },
		...RECIPES.map((recipe) => ({ id: recipe.id, name: recipe.name, values: build(recipe) })),
	];
}
