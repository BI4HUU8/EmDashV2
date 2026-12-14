// Translates the admin labels of the site schema into Ukrainian: collection
// names and sidebar groups, field labels, taxonomy names, block type names,
// descriptions and block field labels.
//
// EmDash stores these labels in the database, so the admin shows whatever the
// seed files declared (mostly English). This script exports the current
// schema, swaps every label found in scripts/schema-uk-labels.json and
// applies it back with `--on-conflict update`. Only labels change: field
// slugs, types and validation are exported and re-applied as they are, so
// content is untouched.
//
// Run after adding block types or fields with English labels:
//   node scripts/translate-schema-uk.mjs            (applies)
//   node scripts/translate-schema-uk.mjs --dry-run  (lists untranslated labels)
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(root, "node_modules/emdash/dist/cli/index.mjs");
const dryRun = process.argv.includes("--dry-run");
const labels = JSON.parse(readFileSync(join(root, "scripts/schema-uk-labels.json"), "utf8"));

function emdash(args) {
	const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	if (result.status !== 0) {
		throw new Error(`emdash ${args[0]} failed:\n${result.stderr || result.stdout}`);
	}
	return result.stdout;
}

const exported = emdash(["export-seed"]);
const seed = JSON.parse(exported.slice(exported.indexOf("{")));

// `group` is the sidebar folder of a collection (e.g. Shop).
const LABEL_KEYS = new Set(["label", "labelSingular", "description", "group"]);
const untranslated = new Set();
let changed = 0;

function translate(value) {
	if (Array.isArray(value)) return value.forEach(translate);
	if (!value || typeof value !== "object") return;
	for (const [key, child] of Object.entries(value)) {
		if (LABEL_KEYS.has(key) && typeof child === "string") {
			if (Object.hasOwn(labels, child)) {
				if (labels[child] !== child) changed++;
				value[key] = labels[child];
			} else if (/[A-Za-z]{2}/.test(child) && !/[А-яІіЇїЄєҐґ]/.test(child)) {
				untranslated.add(child);
			}
		} else {
			translate(child);
		}
	}
}

const schema = {
	$schema: seed.$schema,
	version: seed.version,
	blockTypes: seed.blockTypes ?? [],
	collections: seed.collections ?? [],
	taxonomies: seed.taxonomies ?? [],
};
translate(schema.blockTypes);
translate(schema.collections);
translate(schema.taxonomies);

if (untranslated.size) {
	console.log(`Labels without a translation in scripts/schema-uk-labels.json (${untranslated.size}):`);
	for (const label of untranslated) console.log(`  ${label}`);
}
console.log(`${changed} labels to translate.`);
if (dryRun || changed === 0) process.exit(0);

const directory = mkdtempSync(join(tmpdir(), "emdash-uk-"));
try {
	const file = join(directory, "schema-uk.json");
	writeFileSync(file, JSON.stringify(schema, null, "\t"));
	console.log(emdash(["seed", file, "--no-content", "--on-conflict", "update"]));
} finally {
	rmSync(directory, { recursive: true, force: true });
}
