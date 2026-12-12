// Colour helpers for the theme admin page: conversions, contrast and
// palette generation. Browser-only (cssToHex uses the DOM).

export interface Rgb {
	r: number;
	g: number;
	b: number;
}

export interface Hsv {
	h: number; // 0–360
	s: number; // 0–1
	v: number; // 0–1
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function isHex(value: string): boolean {
	return HEX.test(value.trim());
}

/** Normalises #abc / abc / #AABBCC to #aabbcc, or null. */
export function normalizeHex(value: string): string | null {
	const match = HEX.exec(value.trim());
	if (!match) return null;
	const digits =
		match[1].length === 3
			? [...match[1]].map((digit) => digit + digit).join("")
			: match[1];
	return `#${digits.toLowerCase()}`;
}

export function hexToRgb(hex: string): Rgb {
	const value = normalizeHex(hex) ?? "#000000";
	return {
		r: Number.parseInt(value.slice(1, 3), 16),
		g: Number.parseInt(value.slice(3, 5), 16),
		b: Number.parseInt(value.slice(5, 7), 16),
	};
}

export function rgbToHex({ r, g, b }: Rgb): string {
	return `#${[r, g, b]
		.map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, "0"))
		.join("")}`;
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
	const [rn, gn, bn] = [r / 255, g / 255, b / 255];
	const max = Math.max(rn, gn, bn);
	const delta = max - Math.min(rn, gn, bn);
	let h = 0;
	if (delta) {
		if (max === rn) h = ((gn - bn) / delta) % 6;
		else if (max === gn) h = (bn - rn) / delta + 2;
		else h = (rn - gn) / delta + 4;
		h *= 60;
		if (h < 0) h += 360;
	}
	return { h, s: max ? delta / max : 0, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
	const c = v * s;
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
	const m = v - c;
	const [r, g, b] =
		h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
	return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export const hexToHsv = (hex: string) => rgbToHsv(hexToRgb(hex));
export const hsvToHex = (hsv: Hsv) => rgbToHex(hsvToRgb(hsv));

/** OKLCH → sRGB, or null when the colour is outside the sRGB gamut. */
function oklchToRgbExact(l: number, c: number, h: number): Rgb | null {
	const rad = (h * Math.PI) / 180;
	const a = c * Math.cos(rad);
	const b = c * Math.sin(rad);
	const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const linear = [
		4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
		-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
		-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
	];
	if (linear.some((channel) => channel < -0.0005 || channel > 1.0005)) return null;
	const [r, g, bl] = linear.map((channel) => {
		const value = clamp(channel);
		return 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);
	});
	return { r, g, b: bl };
}

/** OKLCH → hex, reducing chroma until the colour fits in sRGB. */
export function oklchToHex(l: number, c: number, h: number): string {
	for (let chroma = c; chroma >= 0; chroma -= 0.005) {
		const rgb = oklchToRgbExact(l, chroma, h);
		if (rgb) return rgbToHex(rgb);
	}
	return rgbToHex(oklchToRgbExact(l, 0, h) ?? { r: 0, g: 0, b: 0 });
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
	const { r, g, b } = hexToRgb(hex);
	const [lr, lg, lb] = [r, g, b].map((channel) => {
		const value = channel / 255;
		return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG contrast ratio between two colours, 1–21. */
export function contrast(a: string, b: string): number {
	const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (light + 0.05) / (dark + 0.05);
}

/** Black or white, whichever reads better on the colour. */
export function readableOn(hex: string): string {
	return contrast(hex, "#000000") >= contrast(hex, "#ffffff") ? "#000000" : "#ffffff";
}

const RGB_FUNCTION = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i;
const SRGB_FUNCTION = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i;
const OKLCH_FUNCTION = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*[\d.]+%?)?\s*\)$/i;

let probe: HTMLElement | null = null;
let canvas: CanvasRenderingContext2D | null = null;

/**
 * Converts any CSS colour the browser understands (hex, rgb(), oklch(),
 * color-mix(), named colours) to #rrggbb. Returns null when it can't.
 */
export function cssToHex(value: string): string | null {
	const hex = normalizeHex(value);
	if (hex) return hex;
	if (typeof document === "undefined") return null;

	probe ??= Object.assign(document.createElement("span"), { hidden: true });
	if (!probe.isConnected) document.body.append(probe);
	probe.style.color = "";
	probe.style.color = value;
	if (!probe.style.color) return null;
	const computed = getComputedStyle(probe).color;

	let match = RGB_FUNCTION.exec(computed);
	if (match) return rgbToHex({ r: +match[1], g: +match[2], b: +match[3] });
	match = SRGB_FUNCTION.exec(computed);
	if (match) return rgbToHex({ r: +match[1] * 255, g: +match[2] * 255, b: +match[3] * 255 });
	match = OKLCH_FUNCTION.exec(computed);
	if (match) {
		const lightness = match[2] ? +match[1] / 100 : +match[1];
		return oklchToHex(lightness, +match[3], +match[4]);
	}

	// Last resort: the canvas serialises opaque colours as #rrggbb.
	canvas ??= document.createElement("canvas").getContext("2d");
	if (!canvas) return null;
	canvas.fillStyle = "#000000";
	canvas.fillStyle = computed;
	return normalizeHex(String(canvas.fillStyle));
}

/** A curated swatch grid: ten hues and a warm neutral, six shades each. */
export function swatchGrid(): string[][] {
	const shades = [0.95, 0.86, 0.74, 0.6, 0.46, 0.3];
	const hues = [25, 50, 80, 130, 160, 195, 240, 275, 310, 350];
	const columns = hues.map((hue) =>
		shades.map((lightness, index) => oklchToHex(lightness, [0.04, 0.09, 0.14, 0.17, 0.15, 0.1][index], hue)),
	);
	columns.unshift(shades.map((lightness) => oklchToHex(lightness, 0.006, 70)));
	// Rows of shades, columns of hues.
	return shades.map((_, row) => columns.map((column) => column[row]));
}
