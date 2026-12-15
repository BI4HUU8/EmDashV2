/** @jsxImportSource react */
// Admin → Тема сайту › Шапка і підвал: the mini top bar ("міні-надменю"),
// the header and footer layouts, each with a full-width preview drawn from
// the site's real title, logo, menus, social links and footer settings.
//
// The previews copy the look of Base.astro and src/styles/layout-variants.css
// at real size; keep them in step when a variant changes there.
import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
	FOOTER_VARIANTS,
	HEADER_VARIANTS,
	RADIUS_PRESETS,
	THEME_COLOR_TOKENS,
	TOPBAR_VARIANTS,
	emailHref,
	parseTopbarLinks,
	phoneHref,
} from "../theme-settings.mjs";
import { Switch, resolveFont, type Values } from "./StyleSections";

type Setter = (key: string, value: string | number | boolean) => void;
type Mode = "Light" | "Dark";
type Device = "desktop" | "mobile";

interface MenuLink {
	label: string;
	url: string;
	button: boolean;
}

interface SiteData {
	title: string;
	tagline: string;
	logo: string | null;
	primary: MenuLink[];
	columns: { heading: string; items: MenuLink[] }[];
	social: string[];
	footer: {
		tagline: string;
		copyright: string;
		themeSwitcher: boolean;
		labels: [string, string, string];
		poweredBy: boolean;
		wordmark: boolean;
		blocks: number;
	};
	loaded: boolean;
}

const SAMPLE_PRIMARY: MenuLink[] = [
	{ label: "Каталог", url: "/shop", button: false },
	{ label: "Доставка", url: "/delivery", button: false },
	{ label: "Про нас", url: "/about", button: false },
	{ label: "Контакти", url: "/contact", button: false },
	{ label: "Замовити дзвінок", url: "/contact", button: true },
];

const SAMPLE_COLUMNS = [
	{ heading: "Покупцям", items: ["Доставка і оплата", "Гарантія", "Повернення"] },
	{ heading: "Категорії", items: ["Двигун", "Підвіска", "Кузов", "Оптика"] },
	{ heading: "Контакти", items: ["+380 44 123 45 67", "info@example.com"] },
].map((column) => ({
	heading: column.heading,
	items: column.items.map((label) => ({
		label,
		url: label.startsWith("+") ? "tel:" : label.includes("@") ? "mailto:" : "/",
		button: false,
	})),
}));

const EMPTY_SITE: SiteData = {
	title: "Мій сайт",
	tagline: "",
	logo: null,
	primary: SAMPLE_PRIMARY,
	columns: SAMPLE_COLUMNS,
	social: ["facebook", "instagram"],
	footer: {
		tagline: "",
		copyright: "© {year} {site}. Усі права захищено.",
		themeSwitcher: true,
		labels: ["Світла", "Темна", "Авто"],
		poweredBy: true,
		wordmark: true,
		blocks: 0,
	},
	loaded: false,
};

const SOCIAL_KEYS = ["facebook", "instagram", "youtube", "twitter", "linkedin", "github"];

async function getJson(url: string) {
	const response = await fetch(url, { credentials: "same-origin", headers: { "X-EmDash-Request": "1" } });
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const json = await response.json();
	return json?.data ?? json;
}

type RawMenu = { label?: string; items?: { label?: string; customUrl?: string | null; cssClasses?: string | null }[] } | null;

const toLinks = (menu: RawMenu): MenuLink[] =>
	(menu?.items ?? [])
		.filter((item) => item.label)
		.map((item) => ({
			label: String(item.label),
			url: item.customUrl ?? "",
			button: (item.cssClasses ?? "").split(/\s+/).includes("button"),
		}));

/** The site's identity, menus and footer settings, for realistic previews. */
function useSiteData(): SiteData {
	const [site, setSite] = useState<SiteData>(EMPTY_SITE);
	useEffect(() => {
		let cancelled = false;
		const menu = (name: string) => getJson(`/_emdash/api/menus/${name}`).catch(() => null) as Promise<RawMenu>;
		Promise.all([
			getJson("/_emdash/api/settings").catch(() => ({})),
			menu("primary"),
			menu("footer_product"),
			menu("footer_company"),
			menu("footer_support"),
			getJson("/_emdash/api/content/pages/footer").catch(() => null),
		]).then(([settings, primary, product, company, support, footerPage]) => {
			if (cancelled) return;
			const social = (settings?.social ?? {}) as Record<string, unknown>;
			const blocks: Record<string, unknown>[] = footerPage?.item?.data?.content ?? [];
			const footer = blocks.find((block) => block._type === "site_footer") ?? {};
			const text = (value: unknown, fallback: string) => (typeof value === "string" && value.trim()) || fallback;
			const columns = [product, company, support]
				.map((menu) => ({ heading: menu?.label ?? "", items: toLinks(menu) }))
				.filter((column) => column.items.length > 0);
			setSite({
				title: text(settings?.title, "Мій сайт"),
				tagline: text(settings?.tagline, ""),
				logo: typeof settings?.logo?.url === "string" ? settings.logo.url : null,
				primary: toLinks(primary),
				columns,
				social: SOCIAL_KEYS.filter((key) => typeof social[key] === "string" && String(social[key]).trim()),
				footer: {
					tagline: text(footer.tagline, ""),
					copyright: text(footer.copyright, EMPTY_SITE.footer.copyright),
					themeSwitcher: footer.show_theme_switcher !== false,
					labels: [text(footer.light_label, "Світла"), text(footer.dark_label, "Темна"), text(footer.system_label, "Авто")],
					poweredBy: footer.show_powered_by !== false,
					wordmark: footer.show_wordmark !== false,
					blocks: blocks.filter((block) => block._type !== "site_footer").length,
				},
				loaded: true,
			});
		});
		return () => {
			cancelled = true;
		};
	}, []);
	return site;
}

/* ---------- Small glyphs, drawn inline so the previews need no icon set ---------- */

const GLYPHS: Record<string, string> = {
	clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-1 3v6l5 3 1-1.7-4-2.4V7h-2Z",
	pin: "M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z",
	phone: "M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z",
	mail: "M3 5h18c.6 0 1 .4 1 1v12c0 .6-.4 1-1 1H3a1 1 0 0 1-1-1V6c0-.6.4-1 1-1Zm1 2.4V17h16V7.4l-8 5.3-8-5.3ZM5.2 7 12 11.5 18.8 7H5.2Z",
	cart: "M3 3h2.4l.6 3H21l-2 9H7.4L5.1 5H3V3Zm5 14a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm9 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM6.5 8l1.5 5h9.4l1.1-5h-12Z",
	menu: "M3 6h18v2H3V6Zm0 5h18v2H3v-2Zm0 5h18v2H3v-2Z",
	facebook: "M14 8h3V4h-3c-2.8 0-4 1.8-4 4.4V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.6-.6Z",
	instagram:
		"M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H8Zm4 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM17 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z",
	youtube: "M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12c0 1.6.1 3.2.4 4.8.3.9 1 1.5 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8c.3-1.6.4-3.2.4-4.8s-.1-3.2-.4-4.8ZM10 15V9l5.2 3L10 15Z",
	twitter: "M4 4h4.6l3.9 5.4L17 4h3l-6.1 7.1L21 20h-4.6l-4.2-5.8L7 20H4l6.7-7.7L4 4Z",
	linkedin: "M5 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM3 9h4v12H3V9Zm7 0h3.8v1.7c.6-1 1.9-2 3.9-2 4 0 4.3 2.6 4.3 6V21h-4v-5.5c0-1.5 0-3.3-2-3.3s-2.3 1.5-2.3 3.2V21H10V9Z",
	github:
		"M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8 0-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z",
};

function Glyph({ name, className }: { name: string; className?: string }) {
	return (
		<svg viewBox="0 0 24 24" width="1em" height="1em" className={className} aria-hidden="true">
			<path fill="currentColor" fillRule="evenodd" d={GLYPHS[name] ?? GLYPHS.clock} />
		</svg>
	);
}

const linkGlyph = (url: string) => (/^tel:/i.test(url) ? "phone" : /^mailto:/i.test(url) ? "mail" : null);

/* ---------- Preview parts ---------- */

interface TopbarData {
	style: string;
	text: string;
	phone: string | null;
	email: string | null;
	address: string;
	links: { label: string; url: string }[];
	social: string[];
}

function topbarFrom(values: Values, site: SiteData): TopbarData | null {
	if (values.topbarEnabled !== true) return null;
	const phone = String(values.topbarPhone ?? "").trim();
	const email = String(values.topbarEmail ?? "").trim();
	const data: TopbarData = {
		style: String(values.topbarStyle || "sunken"),
		text: String(values.topbarText ?? "").trim(),
		phone: phoneHref(phone) ? phone : null,
		email: emailHref(email) ? email : null,
		address: String(values.topbarAddress ?? "").trim(),
		links: parseTopbarLinks(values.topbarLinks),
		social: values.topbarSocial !== false ? site.social : [],
	};
	const empty = !data.text && !data.phone && !data.email && !data.address && !data.links.length && !data.social.length;
	return empty ? null : data;
}

function PreviewTopbar({ data, header }: { data: TopbarData; header: string }) {
	return (
		<div className={`lp-topbar lp-topbar--${data.style} lp-topbar--under-${header}`}>
			<div className="lp-topbar__inner">
				<span className="lp-topbar__group">
					{data.text && (
						<span className="lp-topbar__text">
							<Glyph name="clock" />
							<span>{data.text}</span>
						</span>
					)}
					{data.address && (
						<span className="lp-wide">
							<Glyph name="pin" />
							{data.address}
						</span>
					)}
				</span>
				<span className="lp-topbar__group lp-topbar__group--end">
					{data.links.map((link) => (
						<span key={`${link.label}${link.url}`} className="lp-wide">
							{link.label}
						</span>
					))}
					{data.email && (
						<span className="lp-wide">
							<Glyph name="mail" />
							{data.email}
						</span>
					)}
					{data.phone && (
						<b className="lp-topbar__phone">
							<Glyph name="phone" />
							{data.phone}
						</b>
					)}
					{data.social.length > 0 && (
						<span className="lp-topbar__icons">
							{data.social.map((key) => (
								<Glyph key={key} name={key} />
							))}
						</span>
					)}
				</span>
			</div>
		</div>
	);
}

function PreviewLogo({ site, className }: { site: SiteData; className: string }) {
	return site.logo ? (
		<span className={className}>
			<img src={site.logo} alt="" />
		</span>
	) : (
		<span className={className}>{site.title}</span>
	);
}

function PreviewHeader({ variant, site, topbar }: { variant: string; site: SiteData; topbar: TopbarData | null }) {
	const menu = site.primary.length ? site.primary : SAMPLE_PRIMARY;
	const links = menu.filter((item) => !item.button);
	const buttons = menu.filter((item) => item.button);
	return (
		<>
			{topbar && <PreviewTopbar data={topbar} header={variant} />}
			<div className={`lp-header lp-header--${variant}`}>
				<div className="lp-nav">
					<PreviewLogo site={site} className="lp-nav__logo" />
					{links.length > 0 && (
						<span className="lp-nav__links">
							{links.map((item, index) => (
								<span key={`${item.label}${index}`} className={index === 0 ? "is-current" : undefined}>
									{item.label}
								</span>
							))}
						</span>
					)}
					<span className="lp-nav__actions">
						<span className="lp-nav__cart">
							<Glyph name="cart" />
							<span className="lp-wide">Кошик</span>
							<b>2</b>
						</span>
						{buttons.map((item, index) => (
							<span key={`${item.label}${index}`} className={`lp-nav__cta${index > 0 ? " lp-wide" : ""}`}>
								{item.label}
							</span>
						))}
						<span className="lp-nav__burger">
							<Glyph name="menu" />
						</span>
					</span>
				</div>
			</div>
		</>
	);
}

function PageSkeleton({ end = false }: { end?: boolean }) {
	return end ? (
		<div className="lp-page lp-page--end">
			<span className="lp-sk lp-sk--h2" />
			<span className="lp-cards">
				<i />
				<i />
				<i />
			</span>
		</div>
	) : (
		<div className="lp-page">
			<span className="lp-sk lp-sk--eyebrow" />
			<span className="lp-sk lp-sk--h1" />
			<span className="lp-sk lp-sk--lead" />
			<span className="lp-hero-photo" />
		</div>
	);
}

function PreviewFooter({ variant, site }: { variant: string; site: SiteData }) {
	const usingSample = site.columns.length === 0;
	const columns = usingSample ? SAMPLE_COLUMNS : site.columns;
	const tagline = site.footer.tagline || site.tagline;
	const year = new Date().getFullYear();
	const copyright = site.footer.copyright.replaceAll("{year}", String(year)).replaceAll("{site}", site.title);
	const socialInContacts = !usingSample && site.columns.length === 3;
	const social = (
		<span className="lp-footer__social">
			{site.social.map((key) => (
				<span key={key}>
					<Glyph name={key} />
				</span>
			))}
		</span>
	);
	return (
		<div className={`lp-footer lp-footer--${variant}`}>
			{site.footer.blocks > 0 && (
				<div className="lp-footer__blocks">
					Блоки зі сторінки «Footer»: {site.footer.blocks}
				</div>
			)}
			<div className="lp-container">
				<div className="lp-footer__grid">
					<div className="lp-footer__brand">
						<PreviewLogo site={site} className="lp-footer__logo" />
						{tagline && <p className="lp-footer__tagline">{tagline}</p>}
						{!socialInContacts && site.social.length > 0 && social}
					</div>
					{columns.map((column, index) => (
						<div key={`${column.heading}${index}`} className={`lp-footer__column${usingSample ? " is-sample" : ""}`}>
							{column.heading && <b className="lp-footer__heading">{column.heading}</b>}
							<span className="lp-footer__links">
								{column.items.map((item, itemIndex) => {
									const glyph = linkGlyph(item.url);
									return (
										<span key={`${item.label}${itemIndex}`} className="lp-footer__link">
											{glyph && <Glyph name={glyph} />}
											{item.label}
										</span>
									);
								})}
							</span>
							{socialInContacts && index === 2 && site.social.length > 0 && social}
						</div>
					))}
				</div>
				<div className="lp-footer__legal">
					<span>{copyright}</span>
					{site.footer.themeSwitcher && (
						<span className="lp-switcher">
							{site.footer.labels.map((label, index) => (
								<span key={label} className={index === 2 ? "is-on" : undefined}>
									{label}
								</span>
							))}
						</span>
					)}
					{site.footer.poweredBy && (
						<span>
							Працює на <u>EmDash</u>
						</span>
					)}
				</div>
			</div>
			{site.footer.wordmark && <Wordmark title={site.title} />}
		</div>
	);
}

/**
 * The giant cropped wordmark. Base.astro sizes it from the viewport
 * (min(27vw, 250vw / letters)); here an SVG scales the same proportions
 * to the preview's width.
 */
function Wordmark({ title }: { title: string }) {
	const width = 1000;
	const size = Math.min(270, 2500 / Math.max([...title].length, 1));
	// line-height 0.8 and margin-bottom -0.2em on the site: the cap tops sit
	// at the box top and the bottom of the letters is cut off.
	const height = size * 0.62;
	const fill = `lp-wordmark-${useId().replace(/:/g, "")}`;
	return (
		<svg className="lp-footer__wordmark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMax meet">
			<defs>
				<linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" className="lp-footer__wordmark-top" />
					<stop offset="0.75" className="lp-footer__wordmark-bottom" />
				</linearGradient>
			</defs>
			<text x={width / 2} y={size * 0.73} fontSize={size} textAnchor="middle" fill={`url(#${fill})`}>
				{title}
			</text>
		</svg>
	);
}

/* ---------- Choice cards ---------- */

function Choice({
	name,
	value,
	current,
	label,
	note,
	onChange,
	children,
}: {
	name: string;
	value: string;
	current: string;
	label: string;
	note?: string;
	onChange: (value: string) => void;
	children: ReactNode;
}) {
	const checked = value === current;
	return (
		// The whole card selects the option; the radio in its head keeps it keyboard-accessible.
		<div className="lp-choice" onClick={() => onChange(value)}>
			<label className="lp-choice__head">
				<input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} />
				<span className="lp-choice__radio" aria-hidden="true" />
				<span className="lp-choice__label">{label}</span>
				{note && <span className="lp-choice__note">{note}</span>}
				{checked && <span className="tp-badge">обрано</span>}
			</label>
			<div className="lp-choice__body" aria-hidden="true">
				{children}
			</div>
		</div>
	);
}

/* ---------- What each variant does ---------- */

const HEADER_NOTES: Record<string, string> = {
	glass: "Напівпрозора, прилипає зверху з відступом",
	solid: "Біла смуга від краю до краю, з тінню",
	centered: "Логотип у центрі, пункти меню рядком нижче",
	minimal: "Без фону, прокручується разом зі сторінкою",
	night: "Капсула кольору темних панелей",
};

const FOOTER_NOTES: Record<string, string> = {
	columns: "Логотип, колонки меню і великий напис внизу",
	simple: "Усе по центру, без заголовків колонок і великого напису",
	night: "Заокруглена темна панель з відступом від країв",
};

/* ---------- Section ---------- */

function useVars(values: Values, color: (key: string, mode: Mode) => string, mode: Mode): CSSProperties {
	return useMemo(() => {
		const radius = RADIUS_PRESETS[String(values.radius ?? "") as keyof typeof RADIUS_PRESETS]?.values as Record<string, string> | undefined;
		const navSize = Number(values.fontSizeNav) || 14.5;
		const uppercase = values.navUppercase === true;
		return {
			...Object.fromEntries(THEME_COLOR_TOKENS.map(({ key }) => [`--p-${key}`, color(key, mode)])),
			"--p-font-body": resolveFont(values, "Body"),
			"--p-font-display": resolveFont(values, "Display"),
			"--p-font-nav": resolveFont(values, "Nav"),
			"--p-nav-size": `${navSize}px`,
			"--p-nav-weight": String(values.fontWeightNav || "inherit"),
			"--p-nav-transform": uppercase ? "uppercase" : "none",
			"--p-nav-spacing": uppercase ? "0.06em" : "normal",
			"--p-radius-full": radius?.full ?? "999px",
			"--p-radius-sheet": radius?.sheet ?? "clamp(20px, 2.2vw, 32px)",
			"--p-radius-media": radius?.media ?? "28px",
			"--p-radius-xl": radius?.xl ?? "22px",
			"--p-glow": values.glows === false ? "none" : undefined,
			colorScheme: mode === "Dark" ? "dark" : "light",
		} as CSSProperties;
	}, [values, color, mode]);
}

function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (value: T) => void }) {
	return (
		<div className="lp-seg" role="group" aria-label={label}>
			{options.map((option) => (
				<button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
					{option.label}
				</button>
			))}
		</div>
	);
}

function TextField({ label, value, placeholder, hint, error, onChange }: { label: string; value: string; placeholder?: string; hint?: string; error?: string | null; onChange: (value: string) => void }) {
	return (
		<label className="tp-field">
			<span className="tp-field__label">{label}</span>
			<input className="tp-input" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
			{error ? (
				<span className="tp-field__error" role="alert">
					{error}
				</span>
			) : (
				hint && <span className="tp-field__hint">{hint}</span>
			)}
		</label>
	);
}

/** Lines of the links field that will not show on the site. */
function badLinkLines(value: string) {
	const lines = value.split(/\r?\n/).filter((line) => line.trim());
	return lines.filter((line) => parseTopbarLinks(line).length === 0);
}

export function topbarError(values: Values): string | null {
	if (values.topbarEnabled !== true) return null;
	const phone = String(values.topbarPhone ?? "").trim();
	if (phone && !phoneHref(phone)) return "Надменю: телефон має містити щонайменше 5 цифр.";
	const email = String(values.topbarEmail ?? "").trim();
	if (email && !emailHref(email)) return "Надменю: пошта має бути у форматі name@example.com.";
	return null;
}

export function LayoutSection({ values, set, color }: { values: Values; set: Setter; color: (key: string, mode: Mode) => string }) {
	const site = useSiteData();
	const [mode, setMode] = useState<Mode>("Light");
	const [device, setDevice] = useState<Device>("desktop");
	const vars = useVars(values, color, mode);
	const topbar = topbarFrom(values, site);
	const header = String(values.headerStyle || "glass");
	const footer = String(values.footerStyle || "columns");
	const topbarOn = values.topbarEnabled === true;
	const linksText = String(values.topbarLinks ?? "");
	const badLines = badLinkLines(linksText);
	const phone = String(values.topbarPhone ?? "");
	const email = String(values.topbarEmail ?? "");

	const frame = (children: ReactNode, extra = "") => (
		<div className={`lp-frame lp-frame--${device}`}>
			<div className={`lp-site lp-site--${device} ${extra}`} style={vars}>
				{children}
			</div>
		</div>
	);

	return (
		<section className="tp-section lp">
			<div className="lp-headrow">
				<div>
					<h2 className="tp-heading">Шапка і підвал</h2>
					<p className="tp-muted tp-section__intro">
						Превю показують вашу назву, логотип, меню й налаштування підвалу з поточними кольорами та шрифтами. Клацніть варіант, щоб обрати.
						{!site.loaded && " Завантажую дані сайту…"}
					</p>
				</div>
				<div className="lp-toolbar">
					<Segmented
						label="Тема превю"
						value={mode}
						onChange={setMode}
						options={[
							{ id: "Light", label: "Світла" },
							{ id: "Dark", label: "Темна" },
						]}
					/>
					<Segmented
						label="Пристрій"
						value={device}
						onChange={setDevice}
						options={[
							{ id: "desktop", label: "Комп'ютер" },
							{ id: "mobile", label: "Телефон" },
						]}
					/>
				</div>
			</div>

			<div className="lp-block">
				<h3 className="lp-subheading">Міні-надменю</h3>
				<Switch
					label="Показувати міні-надменю над шапкою"
					hint="Тонка смуга з графіком роботи, телефоном, поштою, адресою, посиланнями й соцмережами. Прокручується разом зі сторінкою; на телефоні лишаються текст, телефон та іконки."
					checked={topbarOn}
					onChange={(value) => set("topbarEnabled", value)}
				/>
				{topbarOn && (
					<>
						<div className="lp-chips" role="radiogroup" aria-label="Вигляд міні-надменю">
							{Object.entries(TOPBAR_VARIANTS).map(([key, label]) => (
								<label key={key} className="lp-chip">
									<input type="radio" name="topbarStyle" checked={String(values.topbarStyle || "sunken") === key} onChange={() => set("topbarStyle", key)} />
									<span className={`lp-chip__swatch lp-chip__swatch--${key}`} style={vars} aria-hidden="true" />
									{label}
								</label>
							))}
						</div>
						<div className="tp-grid-2">
							<TextField label="Текст (графік, оголошення)" value={String(values.topbarText ?? "")} placeholder="Пн–Сб 9:00–19:00, Нд — вихідний" onChange={(value) => set("topbarText", value)} />
							<TextField
								label="Телефон"
								value={phone}
								placeholder="+380 44 123 45 67"
								error={phone.trim() && !phoneHref(phone) ? "Щонайменше 5 цифр." : null}
								hint="Стає посиланням для дзвінка."
								onChange={(value) => set("topbarPhone", value)}
							/>
							<TextField
								label="Пошта"
								value={email}
								placeholder="info@example.com"
								error={email.trim() && !emailHref(email) ? "Формат name@example.com." : null}
								onChange={(value) => set("topbarEmail", value)}
							/>
							<TextField label="Адреса" value={String(values.topbarAddress ?? "")} placeholder="Київ, вул. Хрещатик, 1" onChange={(value) => set("topbarAddress", value)} />
						</div>
						<label className="tp-field">
							<span className="tp-field__label">Посилання — одне на рядок: «Назва | адреса»</span>
							<textarea
								className="tp-input lp-textarea"
								rows={3}
								value={linksText}
								placeholder={"Доставка і оплата | /delivery\nГарантія | /warranty\nTelegram | https://t.me/name"}
								onChange={(event) => set("topbarLinks", event.target.value)}
							/>
							{badLines.length > 0 ? (
								<span className="tp-field__error" role="alert">
									Не з'являться на сайті: {badLines.map((line) => `«${line.trim()}»`).join(", ")}. Потрібна риска «|» і адреса, що починається з /, #, https://, mailto: або tel:.
								</span>
							) : (
								<span className="tp-field__hint">До 8 посилань. На телефоні посилання, пошта й адреса ховаються.</span>
							)}
						</label>
						<Switch
							label="Іконки соцмереж"
							hint={site.social.length ? `З Налаштування → Соціальні посилання: ${site.social.length}.` : "Додайте профілі в Налаштування → Соціальні посилання."}
							checked={values.topbarSocial !== false}
							onChange={(value) => set("topbarSocial", value)}
						/>
						{!topbar && <p className="tp-notice">Заповніть хоча б одне поле, інакше надменю не з'явиться.</p>}
					</>
				)}
			</div>

			<fieldset className="lp-block lp-group">
				<legend className="lp-subheading">Шапка</legend>
				{Object.entries(HEADER_VARIANTS).map(([key, label]) => (
					<Choice key={key} name="headerStyle" value={key} current={header} label={label} note={HEADER_NOTES[key]} onChange={(value) => set("headerStyle", value)}>
						{frame(
							<>
								<PreviewHeader variant={key} site={site} topbar={topbar} />
								<PageSkeleton />
							</>,
							"lp-site--top",
						)}
					</Choice>
				))}
			</fieldset>

			<fieldset className="lp-block lp-group">
				<legend className="lp-subheading">Підвал</legend>
				{site.loaded && site.columns.length === 0 && (
					<p className="tp-muted">Меню підвалу (Покупцям, Категорії, Контакти) порожні, тому колонки показано для прикладу. Наповніть їх у розділі «Меню & Футер».</p>
				)}
				{Object.entries(FOOTER_VARIANTS).map(([key, label]) => (
					<Choice key={key} name="footerStyle" value={key} current={footer} label={label} note={FOOTER_NOTES[key]} onChange={(value) => set("footerStyle", value)}>
						{frame(
							<>
								<PageSkeleton end />
								<PreviewFooter variant={key} site={site} />
							</>,
							"lp-site--bottom",
						)}
					</Choice>
				))}
			</fieldset>
		</section>
	);
}
