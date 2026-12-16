const PARAGRAPH_BREAK = /\n\s*\n/;

/** Splits plain text into paragraphs at blank lines, dropping empty ones. */
export function toParagraphs(text: string | null | undefined): string[] {
	return (text ?? "")
		.split(PARAGRAPH_BREAK)
		.map((paragraph) => paragraph.trim())
		.filter(Boolean);
}

const WHITESPACE = /\s+/;

/** Up to two initials from a name: first and last word. */
export function getInitials(name: string): string {
	const letters = name
		.trim()
		.split(WHITESPACE)
		.map((word) => [...word][0] ?? "");
	const ends = letters.length > 1 ? [letters[0], letters.at(-1)] : letters;
	return ends.join("").toUpperCase();
}

/** Splits text into trimmed, non-empty lines. */
export function toLines(text: string | null | undefined): string[] {
	return (text ?? "")
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean);
}

/**
 * One-line summary for meta descriptions: collapses whitespace and cuts at a word
 * boundary near `max` characters, adding an ellipsis when shortened.
 */
export function toMetaDescription(text: string | null | undefined, max = 160): string | undefined {
	const flat = (text ?? "").replace(/\s+/g, " ").trim();
	if (!flat) return undefined;
	if (flat.length <= max) return flat;
	const cut = flat.slice(0, max - 1);
	const lastSpace = cut.lastIndexOf(" ");
	return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:!?—-]+$/, "")}…`;
}
