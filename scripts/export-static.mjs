import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
	access,
	copyFile,
	mkdir,
	readdir,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const astroCli = join(projectRoot, "node_modules/astro/bin/astro.mjs");
const build = spawnSync(process.execPath, [astroCli, "build"], {
	cwd: projectRoot,
	stdio: "inherit",
});

if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const clientDir = join(projectRoot, "dist/client");
const uploadsDir = join(projectRoot, "uploads");
const outputDir = join(projectRoot, "dist/shop-export");
const homePage = join(clientDir, "index.html");
const notFoundPage = join(clientDir, "404.html");
const llmsFile = join(clientDir, "llms.txt");

await access(homePage);
await access(llmsFile);
await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await copyFile(llmsFile, join(outputDir, "llms.txt"));

async function findHtmlFiles(directory) {
	const files = [];
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await findHtmlFiles(path)));
		} else if (entry.isFile() && entry.name.endsWith(".html")) {
			files.push(path);
		}
	}
	return files;
}

const pages = [...new Set(await findHtmlFiles(clientDir))];
try {
	await access(notFoundPage);
	pages.push(notFoundPage);
} catch (error) {
	if (error.code !== "ENOENT") throw error;
}

const assetPaths = new Set();
const sitemapUrls = new Set();
for (const page of pages) {
	const destination = join(outputDir, relative(clientDir, page));
	await mkdir(dirname(destination), { recursive: true });
	await copyFile(page, destination);
	const html = await readFile(page, "utf8");
	if (!/<meta\s+name=["']robots["']\s+content=["'][^"']*\bnoindex\b/i.test(html)) {
		const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
		if (canonical) sitemapUrls.add(canonical.replace(/&amp;/g, "&"));
	}
	const assetPattern =
		/\/_astro\/[A-Za-z0-9_./-]+|\/_emdash\/api\/media\/file\/[A-Za-z0-9_./-]+/g;
	for (const match of html.matchAll(assetPattern)) {
		assetPaths.add(match[0]);
	}
}

const sitemapOrigin = [...sitemapUrls]
	.map((canonical) => new URL(canonical).origin)
	.find((origin) => !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin));
const publicSitemapUrls = sitemapOrigin
	? [...sitemapUrls].filter((canonical) => new URL(canonical).origin === sitemapOrigin)
	: [];
if (publicSitemapUrls.length > 0) {
	const sitemap = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...publicSitemapUrls.map(
			(canonical) =>
				`  <url><loc>${canonical.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</loc></url>`,
		),
		"</urlset>",
		"",
	].join("\n");
	await writeFile(join(outputDir, "sitemap.xml"), sitemap);
}

const robotsLines = [
	"User-agent: *",
	"Allow: /",
	"Disallow: /_emdash/",
	"Disallow: /cart",
	...(publicSitemapUrls.length ? ["", `Sitemap: ${sitemapOrigin}/sitemap.xml`] : []),
	"",
];
await writeFile(join(outputDir, "robots.txt"), robotsLines.join("\n"));

let copiedAssets = 0;
const convertedImages = new Map();
const imageSizes = new Map([
	["84x40", "contain"],
	["400x300", "cover"],
	["440x440", "cover"],
	["1000x1000", "cover"],
]);
for (const assetPath of assetPaths) {
	const relativeAssetPath = assetPath.slice(1);
	if (relativeAssetPath.split("/").includes("..")) {
		throw new Error(`Unsafe asset path in exported HTML: ${assetPath}`);
	}

	const source = assetPath.startsWith("/_astro/")
		? join(clientDir, relativeAssetPath)
		: join(uploadsDir, assetPath.slice("/_emdash/api/media/file/".length));
	const destination = join(outputDir, relativeAssetPath);
	const resolvedSource = resolve(source);
	const allowedRoot = assetPath.startsWith("/_astro/") ? clientDir : uploadsDir;
	if (!resolvedSource.startsWith(`${resolve(allowedRoot)}${sep}`)) {
		throw new Error(`Asset path escapes its source directory: ${assetPath}`);
	}
	await mkdir(dirname(destination), { recursive: true });
	await copyFile(resolvedSource, destination);
	copiedAssets++;
}

async function findMediaFiles(directory) {
	const files = [];
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await findMediaFiles(path)));
		} else if (entry.isFile()) {
			files.push(path);
		}
	}
	return files;
}

try {
	await access(uploadsDir);
	for (const mediaFile of await findMediaFiles(uploadsDir)) {
		const mediaPath = relative(uploadsDir, mediaFile);
		if (mediaPath.split(sep).includes("..")) {
			throw new Error(`Unsafe media path: ${mediaPath}`);
		}
		const destination = join(outputDir, "_emdash", "api", "media", "file", mediaPath);
		await mkdir(dirname(destination), { recursive: true });
		await copyFile(mediaFile, destination);
		copiedAssets++;
	}
} catch (error) {
	if (error.code !== "ENOENT") throw error;
}

for (const page of pages) {
	const exportedPage = join(outputDir, relative(clientDir, page));
	const originalHtml = await readFile(exportedPage, "utf8");
	const parts = [];
	let cursor = 0;
	let logoPreload;

	for (const match of originalHtml.matchAll(/<img\b[^>]*>/g)) {
		const tag = match[0];
		const src = tag.match(/\bsrc=["']([^"']+)["']/)?.[1];
		const dimensions = tag.match(/\bwidth=["'](\d+)["'][^>]*\bheight=["'](\d+)["']/);
		const fit = dimensions
			? imageSizes.get(`${dimensions[1]}x${dimensions[2]}`)
			: undefined;
		parts.push(originalHtml.slice(cursor, match.index));
		cursor = match.index + tag.length;

		if (!fit || !src?.startsWith("/_emdash/api/media/file/")) {
			parts.push(tag);
			continue;
		}

		const storageKey = decodeURIComponent(src.slice("/_emdash/api/media/file/".length));
		const source = resolve(uploadsDir, storageKey);
		if (!source.startsWith(`${resolve(uploadsDir)}${sep}`)) {
			throw new Error(`Unsafe source image path: ${src}`);
		}

		const width = Number(dimensions[1]);
		const height = Number(dimensions[2]);
		const cacheKey = `${storageKey}:${width}x${height}:${fit}`;
		let optimizedPath = convertedImages.get(cacheKey);
		if (!optimizedPath) {
			const filename = `${createHash("sha256").update(cacheKey).digest("hex").slice(0, 20)}.webp`;
			optimizedPath = join("_astro", "images", filename);
			const destination = join(outputDir, optimizedPath);
			await mkdir(dirname(destination), { recursive: true });
			await sharp(source)
				.rotate()
				.resize(width, height, { fit, position: "centre" })
				.webp({ quality: 85 })
				.toFile(destination);
			convertedImages.set(cacheKey, optimizedPath);
		}

		const optimizedUrl = `/${optimizedPath.split(sep).join("/")}`;
		const optimizedTag = tag
			.replace(/\bsrc=["'][^"']+["']/, `src="${optimizedUrl}"`)
			.replace(/\s+srcset=["'][^"']*["']/, "");
		parts.push(optimizedTag);

		if (/\bclass=["'][^"']*\bnav__logo-img\b/.test(tag)) {
			logoPreload = `<link rel="preload" href="${optimizedUrl}" as="image" type="image/webp" fetchpriority="high">`;
		}
	}

	parts.push(originalHtml.slice(cursor));
	let optimizedHtml = parts
		.join("")
		.replace(/<link rel="preload" href="\/_image\?[^"]*"[^>]*>/g, "");
	if (logoPreload && !optimizedHtml.includes(logoPreload)) {
		optimizedHtml = optimizedHtml.replace(
			/(<meta name="viewport"[^>]*>)/,
			`$1${logoPreload}`,
		);
	}
	await writeFile(exportedPage, optimizedHtml);
}

if (!pages.includes(notFoundPage)) {
	await writeFile(
		join(outputDir, "404.html"),
		'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page not found</title></head><body><main><h1>Page not found</h1><a href="/">Go home</a></main></body></html>\n',
	);
}

await rm(clientDir, { recursive: true, force: true });
await rm(join(projectRoot, "dist/server"), { recursive: true, force: true });

console.log(
	`Store export created at dist/shop-export (${pages.length} pages, ${copiedAssets} referenced assets, ${convertedImages.size} optimized images).`,
);