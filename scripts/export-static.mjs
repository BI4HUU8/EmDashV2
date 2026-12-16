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
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The site URL from Admin → Settings → General (the `site:url` option), if any. */
function readSettingsSiteUrl() {
	try {
		const db = new DatabaseSync(join(projectRoot, "data.db"), { readOnly: true });
		try {
			const row = db.prepare("SELECT value FROM options WHERE name = 'site:url'").get();
			const value = row ? JSON.parse(String(row.value)) : "";
			return typeof value === "string" && value.trim() ? new URL(value.trim()).origin : undefined;
		} finally {
			db.close();
		}
	} catch {
		return undefined;
	}
}

// Public domain: SITE_URL wins, else the site URL saved in the admin settings.
const siteUrl = (process.env.SITE_URL || readSettingsSiteUrl())?.replace(/\/+$/, "");
if (siteUrl && !/^https:\/\/[^/]+$/i.test(siteUrl)) {
	throw new Error(`The site URL must look like https://example.com, got: ${siteUrl}`);
}
if (siteUrl) {
	console.log(`Site URL: ${siteUrl}`);
} else {
	console.warn("\n⚠ No site URL: canonical links will point at localhost and no sitemap.xml is written.\n  Set it in Admin → Settings → General, or run: SITE_URL=https://your-domain npm run export\n");
}
// Pages that are drafts or demos: kept in the export but hidden from search engines.
const noindexPaths = new Set(
	(process.env.NOINDEX_PATHS ?? "/shop/test,/blocks-demo,/home2,/cart,/footer")
		.split(",")
		.map((path) => path.trim().replace(/\/+$/, ""))
		.filter(Boolean),
);
const localOriginPattern = /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/gi;

const astroCli = join(projectRoot, "node_modules/astro/bin/astro.mjs");

// Type-check first, so a schema change that broke a template stops the export
// instead of shipping a broken page. SKIP_TYPECHECK=1 skips it.
if (process.env.SKIP_TYPECHECK !== "1") {
	console.log("Type-checking (astro check)…");
	const check = spawnSync(process.execPath, [astroCli, "check"], {
		cwd: projectRoot,
		env: process.env,
		stdio: "inherit",
	});
	if (check.error) throw check.error;
	if (check.status !== 0) {
		console.error("\n✖ Type check failed: fix the errors above, or run with SKIP_TYPECHECK=1 to export anyway.");
		process.exit(check.status ?? 1);
	}
}

const build = spawnSync(process.execPath, [astroCli, "build"], {
	cwd: projectRoot,
	env: { ...process.env, ...(siteUrl ? { SITE_URL: siteUrl } : {}) },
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
// Build assets and media uploads the exported files link to. Only these are
// copied: unreferenced uploads (drafts, replaced or deleted photos) stay local.
const assetPaths = new Set();
const assetPattern =
	/\/_astro\/[A-Za-z0-9_./-]+|\/_emdash\/api\/media\/file\/[A-Za-z0-9_./-]+/g;
function collectAssetPaths(text) {
	for (const match of text.matchAll(assetPattern)) {
		assetPaths.add(match[0]);
	}
}

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
{
	const llms = await readFile(llmsFile, "utf8");
	collectAssetPaths(llms);
	await writeFile(join(outputDir, "llms.txt"), siteUrl ? llms.replace(localOriginPattern, siteUrl) : llms);
}

// Icons converted from the admin favicon (src/pages/favicon.ico.ts and friends).
for (const file of ["favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "site.webmanifest"]) {
	await copyFile(join(clientDir, file), join(outputDir, file));
}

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

const sitemapUrls = new Set();
for (const page of pages) {
	const destination = join(outputDir, relative(clientDir, page));
	await mkdir(dirname(destination), { recursive: true });
	let html = await readFile(page, "utf8");
	if (siteUrl) html = html.replace(localOriginPattern, siteUrl);
	// EmDash links the original favicon upload; the converted icons replace it.
	html = html.replace(/<link rel="icon" href="\/_emdash\/api\/media\/file\/[^"]*"[^>]*>/g, "");
	const urlPath = `/${relative(clientDir, page).split(sep).join("/")}`
		.replace(/(^|\/)index\.html$/, "")
		.replace(/\/+$/, "");
	if (noindexPaths.has(decodeURIComponent(urlPath || "/")) && !/name=["']robots["']/i.test(html)) {
		html = html.replace(/<head>/i, '<head><meta name="robots" content="noindex, follow">');
	}
	await writeFile(destination, html);
	if (!/<meta\s+name=["']robots["']\s+content=["'][^"']*\bnoindex\b/i.test(html)) {
		const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
		if (canonical) sitemapUrls.add(canonical.replace(/&amp;/g, "&"));
	}
	collectAssetPaths(html);
}

const exportDate = new Date().toISOString().slice(0, 10);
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
				`  <url><loc>${canonical.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</loc><lastmod>${exportDate}</lastmod></url>`,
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
// Stylesheets and scripts pull in more files: fonts and images through url(),
// other chunks through "./chunk.js" imports. The set grows while it is walked,
// so files they reference are copied too.
const relativeReferencePattern = /["'(]\.\/([A-Za-z0-9_.-]+\.[A-Za-z0-9]+)(?=[?#"')])/g;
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
	if (/^\/_astro\/.+\.(?:css|js|mjs)$/.test(assetPath)) {
		let text = await readFile(resolvedSource, "utf8");
		if (siteUrl) text = text.replace(localOriginPattern, siteUrl);
		collectAssetPaths(text);
		const assetDir = assetPath.slice(0, assetPath.lastIndexOf("/") + 1);
		for (const match of text.matchAll(relativeReferencePattern)) {
			assetPaths.add(`${assetDir}${match[1]}`);
		}
		await writeFile(destination, text);
	} else {
		await copyFile(resolvedSource, destination);
	}
	copiedAssets++;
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