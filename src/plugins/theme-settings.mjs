// Settings for the "site-theme" plugin, edited at Admin → Тема сайту
// (src/plugins/theme-admin/). The schema validates what that page saves.
// Every field is optional: an empty value keeps the default from
// src/styles/tokens.css and src/styles/theme.css.
//
// src/utils/theme.ts turns the saved values into CSS custom properties.
// It validates every value, so nothing an editor types can break out of
// the generated <style> element.

/** @typedef {import("emdash").SettingField} SettingField */

/**
 * Colour tokens editors can change. Each gets a light-mode and a
 * dark-mode field; `light-dark()` keeps the footer theme switch working.
 */
export const THEME_COLOR_TOKENS = [
	{ key: "bg", token: "--color-bg", label: "Фон сторінки" },
	{ key: "surface", token: "--color-surface", label: "Фон карток і меню" },
	{ key: "sunken", token: "--color-sunken", label: "Фон панелей (Features, іконки)" },
	{ key: "text", token: "--color-text", label: "Основний текст" },
	{ key: "textSecondary", token: "--color-text-secondary", label: "Другорядний текст (ліди, посилання меню)" },
	{ key: "muted", token: "--color-muted", label: "Приглушений текст" },
	{ key: "brand", token: "--color-brand", label: "Колір кнопок (бренд)" },
	{ key: "onBrand", token: "--color-on-brand", label: "Текст на кнопках" },
	{ key: "accent", token: "--color-accent", label: "Акцент (лапки у відгуку)" },
	{ key: "night", token: "--color-night", label: "Темні панелі (Stats, виділений тариф, CTA)" },
	{ key: "onNight", token: "--color-on-night", label: "Текст на темних панелях" },
];

/** Font stacks offered in the font selects (no webfont downloads). */
export const FONT_PRESETS = {
	"system-sans": {
		label: "Системний без засічок",
		stack: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
	},
	"system-serif": {
		label: "Системний із засічками",
		stack: 'ui-serif, Georgia, Cambria, "Times New Roman", serif',
	},
	humanist: {
		label: "Гуманістичний (Segoe, Ubuntu, Calibri)",
		stack: 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif',
	},
	geometric: {
		label: "Геометричний (Avenir, Montserrat)",
		stack: 'Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif',
	},
	rounded: {
		label: "Заокруглений",
		stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", Calibri, source-sans-pro, sans-serif',
	},
	"old-style": {
		label: "Класичний книжковий (Palatino)",
		stack: '"Iowan Old Style", "Palatino Linotype", "URW Palladio L", P052, serif',
	},
	transitional: {
		label: "Перехідна антиква (Charter, Cambria)",
		stack: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, serif',
	},
	mono: {
		label: "Моноширинний",
		stack: 'ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, "DejaVu Sans Mono", monospace',
	},
};

/** Corner radius presets: values for the radius tokens in tokens.css. */
export const RADIUS_PRESETS = {
	square: {
		label: "Прямі кути",
		values: { sm: "0px", base: "0px", lg: "0px", xl: "0px", media: "0px", sheet: "0px", full: "0px" },
	},
	small: {
		label: "Малі заокруглення",
		values: { sm: "4px", base: "6px", lg: "8px", xl: "10px", media: "12px", sheet: "clamp(10px, 1.2vw, 16px)" },
	},
	large: {
		label: "Великі заокруглення",
		values: { sm: "10px", base: "16px", lg: "24px", xl: "30px", media: "36px", sheet: "clamp(28px, 3vw, 44px)" },
	},
};

/** Header and footer layouts: classes in src/styles/layout-variants.css. */
export const HEADER_VARIANTS = {
	glass: "Скляна плаваюча капсула (стандарт)",
	solid: "Суцільна смуга на всю ширину",
	centered: "Логотип по центру, меню під ним",
	minimal: "Мінімальний, без фону",
	night: "Темна капсула",
};

export const FOOTER_VARIANTS = {
	columns: "Колонки з великим логотипом (стандарт)",
	simple: "Простий, в один рядок по центру",
	night: "Темна панель",
};

/** Mini top bar above the header: classes .topbar--{key} in layout-variants.css. */
export const TOPBAR_VARIANTS = {
	sunken: "Світла смуга",
	night: "Темна смуга",
	brand: "Кольору кнопок (бренд)",
	plain: "Без фону, як сторінка",
};

const SAFE_HREF = /^(?:https?:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:\+?[\d\s()-]+|\/(?!\/)[^\s"'<>]*|#[\w-]*)$/i;

/**
 * Links of the top bar, one per line: `Назва | /url`. Lines without a
 * safe URL (http, https, mailto:, tel:, a site path or a #fragment) are
 * skipped. Shared by the site (src/utils/theme.ts) and the admin page.
 * @param {unknown} value
 * @returns {{ label: string, url: string }[]}
 */
export function parseTopbarLinks(value) {
	if (typeof value !== "string") return [];
	const links = [];
	for (const line of value.split(/\r?\n/)) {
		const index = line.lastIndexOf("|");
		if (index < 0) continue;
		const label = line.slice(0, index).trim().slice(0, 60);
		const url = line.slice(index + 1).trim();
		if (label && url.length <= 500 && SAFE_HREF.test(url)) links.push({ label, url });
		if (links.length >= 8) break;
	}
	return links;
}

/**
 * A tel: link for a phone number typed in any format, or null.
 * @param {unknown} value
 */
export function phoneHref(value) {
	if (typeof value !== "string") return null;
	const digits = value.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
	return digits.replace("+", "").length >= 5 && digits.length <= 20 ? `tel:${digits}` : null;
}

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

/**
 * A mailto: link for an email address, or null.
 * @param {unknown} value
 */
export function emailHref(value) {
	if (typeof value !== "string") return null;
	const email = value.trim();
	return email.length <= 200 && EMAIL.test(email) ? `mailto:${email}` : null;
}

/** Vertical rhythm presets for --section-space. */
export const SPACING_PRESETS = {
	compact: { label: "Компактно", value: "clamp(40px, 4.5vw, 64px)" },
	spacious: { label: "Просторо", value: "clamp(80px, 9vw, 128px)" },
};

const WEIGHT_OPTIONS = [
	{ value: "", label: "За замовчуванням" },
	{ value: "300", label: "300 — тонкий" },
	{ value: "400", label: "400 — звичайний" },
	{ value: "500", label: "500 — середній" },
	{ value: "600", label: "600 — напівжирний" },
	{ value: "700", label: "700 — жирний" },
];

const fontOptions = [
	{ value: "", label: "За замовчуванням" },
	...Object.entries(FONT_PRESETS).map(([value, preset]) => ({ value, label: preset.label })),
];

const COLOR_HINT =
	"Наприклад #1f6feb, rgb(31 111 235) або oklch(60% 0.15 250). Якщо поле темної теми порожнє, колір діє в обох темах. Порожньо — значення теми.";

/** @type {Record<string, SettingField>} */
const colorFields = {};
for (const { key, label } of THEME_COLOR_TOKENS) {
	colorFields[`${key}Light`] = {
		type: "string",
		label: `${label} — світла тема`,
		description: COLOR_HINT,
		default: "",
	};
	colorFields[`${key}Dark`] = {
		type: "string",
		label: `${label} — темна тема`,
		description: "Порожньо — колір світлої теми (або значення теми, якщо обидва поля порожні).",
		default: "",
	};
}

/** @type {Record<string, SettingField>} */
export const themeSettingsSchema = {
	enabled: {
		type: "boolean",
		label: "Застосовувати ці налаштування",
		description: "Вимкніть, щоб тимчасово повернути стандартний вигляд, не стираючи значень.",
		default: true,
	},

	headerStyle: {
		type: "select",
		label: "Вигляд шапки (header)",
		options: Object.entries(HEADER_VARIANTS).map(([value, label]) => ({ value, label })),
		default: "glass",
	},
	footerStyle: {
		type: "select",
		label: "Вигляд підвалу (footer)",
		options: Object.entries(FOOTER_VARIANTS).map(([value, label]) => ({ value, label })),
		default: "columns",
	},

	topbarEnabled: {
		type: "boolean",
		label: "Міні-надменю над шапкою",
		description: "Тонка смуга над шапкою: графік роботи, телефон, пошта, адреса, посилання й соцмережі.",
		default: false,
	},
	topbarStyle: {
		type: "select",
		label: "Вигляд міні-надменю",
		options: Object.entries(TOPBAR_VARIANTS).map(([value, label]) => ({ value, label })),
		default: "sunken",
	},
	topbarText: {
		type: "string",
		label: "Надменю: текст (графік, оголошення)",
		placeholder: "Пн–Сб 9:00–19:00",
		default: "",
	},
	topbarPhone: {
		type: "string",
		label: "Надменю: телефон",
		placeholder: "+380 44 123 45 67",
		default: "",
	},
	topbarEmail: {
		type: "string",
		label: "Надменю: пошта",
		default: "",
	},
	topbarAddress: {
		type: "string",
		label: "Надменю: адреса",
		default: "",
	},
	topbarLinks: {
		type: "string",
		multiline: true,
		label: "Надменю: посилання",
		description: "Одне на рядок у форматі «Назва | /адреса». До 8 посилань.",
		default: "",
	},
	topbarSocial: {
		type: "boolean",
		label: "Надменю: іконки соцмереж",
		description: "З Налаштування → Соціальні посилання.",
		default: true,
	},

	...colorFields,

	fontBody: {
		type: "select",
		label: "Шрифт основного тексту",
		options: fontOptions,
		default: "",
	},
	fontDisplay: {
		type: "select",
		label: "Шрифт великих заголовків (hero, секції, ціни)",
		options: fontOptions,
		default: "",
	},
	fontHeading: {
		type: "select",
		label: "Шрифт малих заголовків (картки)",
		options: fontOptions,
		default: "",
	},
	fontBodyCustom: {
		type: "string",
		label: "Власний шрифт тексту (font-family)",
		description: 'Перекриває вибір вище. Наприклад: "Inter", sans-serif',
		default: "",
	},
	fontDisplayCustom: {
		type: "string",
		label: "Власний шрифт великих заголовків (font-family)",
		description: 'Перекриває вибір вище. Наприклад: "Playfair Display", serif',
		default: "",
	},
	fontHeadingCustom: {
		type: "string",
		label: "Власний шрифт малих заголовків (font-family)",
		default: "",
	},
	fontStylesheetUrl: {
		type: "url",
		label: "Посилання на вебшрифти (Google Fonts або Bunny Fonts)",
		description:
			"Лише https://fonts.googleapis.com/css2?… або https://fonts.bunny.net/css?…. Додайте &subset=cyrillic або оберіть кирилицю при генерації посилання.",
		placeholder: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap",
		default: "",
	},
	fontSizeBase: {
		type: "number",
		label: "Розмір основного тексту, px",
		description: "Від 12 до 24. 0 — значення теми (17px).",
		min: 0,
		max: 24,
		default: 0,
	},
	fontWeightHeading: {
		type: "select",
		label: "Насиченість малих заголовків",
		options: WEIGHT_OPTIONS,
		default: "",
	},
	fontWeightDisplay: {
		type: "select",
		label: "Насиченість великих заголовків",
		options: WEIGHT_OPTIONS,
		default: "",
	},

	fontNav: {
		type: "select",
		label: "Шрифт меню (шапка)",
		options: fontOptions,
		default: "",
	},
	fontNavCustom: {
		type: "string",
		label: "Власний шрифт меню (font-family)",
		description: 'Перекриває вибір вище. Наприклад: "Montserrat", sans-serif',
		default: "",
	},
	fontSizeNav: {
		type: "number",
		label: "Розмір пунктів меню, px",
		description: "Від 12 до 22. 0 — значення теми (14.5px).",
		min: 0,
		max: 22,
		default: 0,
	},
	fontWeightNav: {
		type: "select",
		label: "Насиченість пунктів меню",
		options: WEIGHT_OPTIONS,
		default: "",
	},
	navUppercase: {
		type: "boolean",
		label: "Меню великими літерами",
		description: "ПУНКТИ МЕНЮ ВЕЛИКИМИ ЛІТЕРАМИ з невеликою розрядкою.",
		default: false,
	},

	radius: {
		type: "select",
		label: "Заокруглення кутів",
		options: [
			{ value: "", label: "За замовчуванням" },
			...Object.entries(RADIUS_PRESETS).map(([value, preset]) => ({ value, label: preset.label })),
		],
		default: "",
	},
	sectionSpace: {
		type: "select",
		label: "Відстань між блоками",
		options: [
			{ value: "", label: "За замовчуванням" },
			...Object.entries(SPACING_PRESETS).map(([value, preset]) => ({ value, label: preset.label })),
		],
		default: "",
	},
	wideWidth: {
		type: "number",
		label: "Ширина контенту, px",
		description: "Від 800 до 1600. 0 — значення теми (1200px).",
		min: 0,
		max: 1600,
		default: 0,
	},
	glows: {
		type: "boolean",
		label: "Світіння на панелях",
		description: "Теплі радіальні відблиски на панелях Features і Stats.",
		default: true,
	},

	customCss: {
		type: "string",
		multiline: true,
		label: "Додатковий CSS",
		description:
			"Довільні правила, додаються після всіх стилів сайту. Наприклад: .section-headline { letter-spacing: 0; }",
		default: "",
	},
};
