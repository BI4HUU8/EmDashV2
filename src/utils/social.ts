// Social profile links from Admin → Налаштування → Соціальні посилання,
// and icons for footer links. The admin stores either a full URL or a
// username for each network; both turn into a profile URL here.

export interface SocialLink {
	key: string;
	label: string;
	icon: string;
	url: string;
}

const NETWORKS = [
	{ key: "facebook", label: "Facebook", icon: "ph:facebook-logo", base: "https://www.facebook.com/" },
	{ key: "instagram", label: "Instagram", icon: "ph:instagram-logo", base: "https://www.instagram.com/" },
	{ key: "youtube", label: "YouTube", icon: "ph:youtube-logo", base: "https://www.youtube.com/@" },
	{ key: "twitter", label: "X (Twitter)", icon: "ph:x-logo", base: "https://x.com/" },
	{ key: "linkedin", label: "LinkedIn", icon: "ph:linkedin-logo", base: "https://www.linkedin.com/in/" },
	{ key: "github", label: "GitHub", icon: "ph:github-logo", base: "https://github.com/" },
] as const;

const USERNAME = /^[\p{L}\p{N}._-]{1,100}$/u;

function profileUrl(raw: string, base: string): string | null {
	const value = raw.trim();
	if (!value) return null;
	if (/^https?:\/\//i.test(value)) {
		try {
			const url = new URL(value);
			return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
		} catch {
			return null;
		}
	}
	// A bare domain such as instagram.com/name.
	if (/^[\w-]+(\.[\w-]+)+\//.test(value)) return profileUrl(`https://${value}`, base);
	const username = value.replace(/^@/, "");
	return USERNAME.test(username) ? `${base}${username}` : null;
}

/** Profile links in a fixed order, skipping empty or invalid values. */
export function getSocialLinks(social: Record<string, unknown> | null | undefined): SocialLink[] {
	if (!social) return [];
	const links: SocialLink[] = [];
	for (const { key, label, icon, base } of NETWORKS) {
		const raw = social[key];
		const url = typeof raw === "string" ? profileUrl(raw, base) : null;
		if (url) links.push({ key, label, icon, url });
	}
	return links;
}

const LINK_ICONS: [RegExp, string][] = [
	[/^tel:/i, "ph:phone"],
	[/^mailto:/i, "ph:envelope"],
	[/^viber:/i, "ph:chat-circle"],
	[/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)(?:[/?#]|$)/i, "ph:telegram-logo"],
	[/^https?:\/\/(?:www\.)?(?:wa\.me|api\.whatsapp\.com|whatsapp\.com)(?:[/?#]|$)/i, "ph:whatsapp-logo"],
	[/^https?:\/\/(?:www\.)?instagram\.com(?:[/?#]|$)/i, "ph:instagram-logo"],
	[/^https?:\/\/(?:www\.|m\.)?facebook\.com(?:[/?#]|$)/i, "ph:facebook-logo"],
	[/^https?:\/\/(?:www\.|m\.)?youtube\.com(?:[/?#]|$)/i, "ph:youtube-logo"],
	[/^https?:\/\/(?:www\.)?tiktok\.com(?:[/?#]|$)/i, "ph:tiktok-logo"],
	[/^https?:\/\/(?:www\.)?(?:google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i, "ph:map-pin"],
];

/** An icon for a contact-style link (phone, email, messengers, maps), else null. */
export function linkIcon(url: string | null | undefined): string | null {
	if (!url) return null;
	for (const [pattern, icon] of LINK_ICONS) if (pattern.test(url)) return icon;
	return null;
}
