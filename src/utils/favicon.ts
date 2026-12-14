// Favicon conversion. The admin's Settings → General favicon (else the logo)
// is an uploaded image of any size, so these helpers resize it into the icon
// files browsers and phones ask for: /favicon.ico, /apple-touch-icon.png,
// /icon-192.png, /icon-512.png. The routes in src/pages render them, so the
// static export writes small files instead of linking the original upload.
//
// Without a favicon or logo, the icons show the first letter of the site title.
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { getSiteSettings } from "emdash";
import sharp from "sharp";
import { resolveSiteIdentity } from "./site";

const MEDIA_PREFIX = "/_emdash/api/media/file/";
const UPLOADS_DIR = resolve(process.cwd(), "uploads");

interface IconSource {
	/** The uploaded image, or null for the lettered fallback. */
	image: Buffer | null;
	title: string;
}

async function readUpload(url: string | undefined): Promise<Buffer | null> {
	if (!url?.startsWith(MEDIA_PREFIX)) return null;
	const path = resolve(UPLOADS_DIR, decodeURIComponent(url.slice(MEDIA_PREFIX.length)));
	if (!path.startsWith(`${UPLOADS_DIR}${sep}`)) return null;
	try {
		return await readFile(path);
	} catch {
		return null;
	}
}

async function loadIconSource(): Promise<IconSource> {
	const settings = await getSiteSettings();
	const { siteTitle, siteFavicon, siteLogo } = resolveSiteIdentity(settings);
	const image = (await readUpload(siteFavicon?.url)) ?? (await readUpload(siteLogo?.url));
	return { image, title: siteTitle };
}

function letterSvg(title: string, size: number) {
	const letter = ([...title.trim()][0] ?? "S").toUpperCase().replace(/[<>&"']/g, "");
	return Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">` +
			`<rect width="100" height="100" rx="22" fill="#1c1917"/>` +
			`<text x="50" y="50" dy="0.35em" text-anchor="middle" font-family="Georgia, serif" font-size="64" fill="#fafaf9">${letter}</text>` +
			"</svg>",
	);
}

/**
 * A square PNG. The source keeps its proportions and is centred with
 * `padding` (a share of the side) around it. `background` fills the square,
 * as iOS shows transparent touch icons on black.
 */
async function squarePng(
	source: IconSource,
	size: number,
	{ padding = 0, background }: { padding?: number; background?: string } = {},
) {
	if (!source.image) return sharp(letterSvg(source.title, size)).png().toBuffer();
	const inner = Math.max(1, Math.round(size * (1 - padding * 2)));
	const fitted = await sharp(source.image, { animated: false })
		.rotate()
		.trim({ threshold: 4 })
		.resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
		.png()
		.toBuffer();
	return sharp({
		create: {
			width: size,
			height: size,
			channels: 4,
			background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
		},
	})
		.composite([{ input: fitted, gravity: "centre" }])
		.png({ compressionLevel: 9, palette: size <= 64 })
		.toBuffer();
}

/** Builds an .ico file from PNG images (supported by every current browser). */
function buildIco(images: { size: number; png: Buffer }[]) {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(images.length, 4);
	const entries: Buffer[] = [];
	let offset = 6 + images.length * 16;
	for (const { size, png } of images) {
		const entry = Buffer.alloc(16);
		entry.writeUInt8(size >= 256 ? 0 : size, 0);
		entry.writeUInt8(size >= 256 ? 0 : size, 1);
		entry.writeUInt8(0, 2);
		entry.writeUInt8(0, 3);
		entry.writeUInt16LE(1, 4);
		entry.writeUInt16LE(32, 6);
		entry.writeUInt32LE(png.length, 8);
		entry.writeUInt32LE(offset, 12);
		offset += png.length;
		entries.push(entry);
	}
	return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)]);
}

export type IconKind = "ico" | "apple" | 192 | 512;

export async function renderIcon(kind: IconKind): Promise<{ body: Buffer; type: string }> {
	const source = await loadIconSource();
	if (kind === "ico") {
		const sizes = [16, 32, 48];
		const images = await Promise.all(
			sizes.map(async (size) => ({ size, png: await squarePng(source, size) })),
		);
		return { body: buildIco(images), type: "image/x-icon" };
	}
	if (kind === "apple") {
		return {
			body: await squarePng(source, 180, { padding: 0.08, background: "#ffffff" }),
			type: "image/png",
		};
	}
	// Android / PWA icons: a little padding so the mask never crops the mark.
	return { body: await squarePng(source, kind, { padding: 0.06 }), type: "image/png" };
}

export function iconResponse({ body, type }: { body: Buffer; type: string }) {
	return new Response(new Uint8Array(body), {
		headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400" },
	});
}
