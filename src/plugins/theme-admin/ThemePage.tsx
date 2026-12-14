/** @jsxImportSource react */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FOOTER_VARIANTS, HEADER_VARIANTS, THEME_COLOR_TOKENS, themeSettingsSchema } from "../theme-settings.mjs";
import { ColorPicker } from "./ColorPicker";
import { contrast, cssToHex } from "./colors";
import { readColorDefaults } from "./css-defaults";
import { presets } from "./presets";
import {
	CustomCssSection,
	NavFontSection,
	ShapeSection,
	Switch,
	TypographySection,
	fontFamilyError,
	fontUrlError,
	resolveFont,
	resolveRadius,
	type Values,
} from "./StyleSections";
import "./theme-page.css";

const API = "/_emdash/api/admin/plugins/site-theme/settings";
const COLOR_KEYS = THEME_COLOR_TOKENS.flatMap(({ key }) => [`${key}Light`, `${key}Dark`]);
const MODES = [
	{ id: "Light", label: "Світла" },
	{ id: "Dark", label: "Темна" },
] as const;
type Mode = (typeof MODES)[number]["id"];

async function api(method: "GET" | "PUT", body?: unknown) {
	const response = await fetch(API, {
		method,
		credentials: "same-origin",
		headers: { "X-EmDash-Request": "1", ...(body ? { "Content-Type": "application/json" } : {}) },
		body: body ? JSON.stringify(body) : undefined,
	});
	const json = await response.json().catch(() => null);
	if (!response.ok || !json?.success) {
		throw new Error(json?.error?.message ?? `HTTP ${response.status}`);
	}
	return json.data as { values: Record<string, unknown> };
}

/** Every setting the page edits, with the schema default. */
const DEFAULTS: Values = Object.fromEntries(
	Object.entries(themeSettingsSchema).map(([key, field]) => [key, (field as { default?: string | number | boolean }).default ?? ""]),
);
const KEYS = Object.keys(DEFAULTS);

/** Saved values, coerced to the type each field stores. */
function normalize(values: Record<string, unknown>): Values {
	const result: Values = {};
	for (const key of KEYS) {
		const fallback = DEFAULTS[key];
		const value = values[key];
		result[key] = typeof value === typeof fallback ? (value as string | number | boolean) : fallback;
	}
	// Select fields reject an empty string, so start from the real defaults.
	result.headerStyle ||= "glass";
	result.footerStyle ||= "columns";
	return result;
}

const pairKey = (key: string) => (key.endsWith("Light") ? key.replace(/Light$/, "Dark") : key.replace(/Dark$/, "Light"));

export function ThemePage() {
	const defaults = useMemo(() => readColorDefaults(), []);
	const allPresets = useMemo(() => presets(), []);
	const [saved, setSaved] = useState<Values | null>(null);
	const [draft, setDraft] = useState<Values>({});
	const importInput = useRef<HTMLInputElement>(null);
	const [open, setOpen] = useState<string | null>(null);
	const [status, setStatus] = useState<{ kind: "ok" | "error" | "busy"; text: string } | null>(null);

	useEffect(() => {
		api("GET")
			.then(({ values }) => {
				const initial = normalize(values);
				setSaved(initial);
				setDraft(initial);
			})
			.catch((error: Error) => setStatus({ kind: "error", text: `Не вдалося завантажити налаштування: ${error.message}` }));
	}, []);

	/** The colour each swatch shows: the saved value, else the site's current one. */
	const effective = useCallback(
		(key: string) => (draft[key] ? (cssToHex(String(draft[key])) ?? defaults.values[key]) : defaults.values[key]),
		[draft, defaults],
	);

	const setColor = (key: string, hex: string) => {
		setDraft((current) => {
			const next = { ...current, [key]: hex };
			const pair = pairKey(key);
			const isDefault = (k: string, value: string) => !value || value.toLowerCase() === defaults.values[k];
			if (isDefault(key, hex) && isDefault(pair, String(next[pair] ?? ""))) {
				// Both sides match the site again: store nothing, follow theme.css.
				next[key] = "";
				next[pair] = "";
			} else if (!next[pair]) {
				// Pin the other mode, or this colour would apply to both.
				next[pair] = defaults.values[pair];
			}
			return next;
		});
	};

	const resetToken = (key: string) =>
		setDraft((current) => ({ ...current, [`${key}Light`]: "", [`${key}Dark`]: "" }));

	const applyPreset = (values: Record<string, string>) =>
		setDraft((current) => {
			const next = { ...current };
			for (const key of COLOR_KEYS) next[key] = values[key] ?? "";
			return next;
		});

	const set = (key: string, value: string | number | boolean) => setDraft((current) => ({ ...current, [key]: value }));

	const dirty = saved !== null && KEYS.some((key) => draft[key] !== saved[key]);
	const invalid =
		fontUrlError(String(draft.fontStylesheetUrl ?? "")) ??
		(["fontBodyCustom", "fontDisplayCustom", "fontHeadingCustom", "fontNavCustom"] as const)
			.map((key) => fontFamilyError(String(draft[key] ?? "")))
			.find(Boolean) ??
		null;

	// Leaving with unsaved changes asks first.
	useEffect(() => {
		if (!dirty) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	const exportTheme = () => {
		const changed = Object.fromEntries(KEYS.filter((key) => draft[key] !== DEFAULTS[key]).map((key) => [key, draft[key]]));
		const blob = new Blob([JSON.stringify({ type: "site-theme", version: 1, values: changed }, null, "\t")], { type: "application/json" });
		const link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = `tema-saitu-${new Date().toISOString().slice(0, 10)}.json`;
		link.click();
		URL.revokeObjectURL(link.href);
	};

	const importTheme = async (file: File | undefined) => {
		if (!file) return;
		try {
			const json = JSON.parse(await file.text());
			const values = json?.type === "site-theme" && json.values && typeof json.values === "object" ? json.values : null;
			if (!values) throw new Error("це не файл теми");
			setDraft(normalize({ ...DEFAULTS, ...values }));
			setStatus({ kind: "ok", text: "Тему імпортовано. Перевірте й натисніть «Зберегти»." });
		} catch (error) {
			setStatus({ kind: "error", text: `Не вдалося імпортувати: ${(error as Error).message}` });
		}
	};

	const resetAll = () => {
		if (window.confirm("Повернути всі налаштування теми до стандартних? Зміни застосуються після «Зберегти».")) {
			setDraft(normalize(DEFAULTS));
		}
	};

	const save = async () => {
		if (invalid) {
			setStatus({ kind: "error", text: `Виправте помилку: ${invalid}` });
			return;
		}
		setStatus({ kind: "busy", text: "Зберігаю…" });
		try {
			await api("PUT", { values: draft });
			setSaved(draft);
			setStatus({ kind: "ok", text: "Збережено. Оновіть сторінку сайту, щоб побачити зміни." });
		} catch (error) {
			setStatus({ kind: "error", text: `Не вдалося зберегти: ${(error as Error).message}` });
		}
	};

	const siteColors = useMemo(() => COLOR_KEYS.map(effective), [effective]);
	const enabled = draft.enabled !== false;
	const activePreset = allPresets.find((preset) =>
		COLOR_KEYS.every((key) => (preset.values[key] ?? "") === (draft[key] ?? "")),
	)?.id;

	if (!saved) {
		return (
			<div className="tp">
				<h1 className="tp-title">Тема сайту</h1>
				<p className="tp-muted">{status?.text ?? "Завантаження…"}</p>
			</div>
		);
	}

	return (
		<div className="tp">
			<header className="tp-bar">
				<div>
					<h1 className="tp-title">Тема сайту</h1>
					<p className="tp-muted">Кольори, шрифти, форма, шапка й підвал. Стартові значення взято з поточних стилів сайту.</p>
				</div>
				<div className="tp-bar__actions">
					{status && <span className={`tp-status tp-status--${status.kind}`} role="status">{status.text}</span>}
					<details className="tp-menu">
						<summary className="tp-btn tp-btn--ghost">Ще</summary>
						<div className="tp-menu__list">
							<button type="button" onClick={exportTheme}>
								Експортувати тему (JSON)
							</button>
							<button type="button" onClick={() => importInput.current?.click()}>
								Імпортувати тему…
							</button>
							<button type="button" onClick={resetAll}>
								Скинути все до стандартних
							</button>
						</div>
					</details>
					<input
						ref={importInput}
						type="file"
						accept="application/json,.json"
						hidden
						onChange={(event) => {
							void importTheme(event.target.files?.[0]);
							event.target.value = "";
						}}
					/>
					<button type="button" className="tp-btn tp-btn--ghost" disabled={!dirty} onClick={() => setDraft(saved)}>
						Скасувати
					</button>
					<button type="button" className="tp-btn" disabled={!dirty || status?.kind === "busy"} onClick={save}>
						Зберегти
					</button>
				</div>
			</header>

			<section className="tp-section tp-section--flat">
				<Switch
					label="Застосовувати ці налаштування"
					hint="Вимкніть, щоб тимчасово повернути стандартний вигляд, не стираючи значень. Шапка й підвал діють завжди."
					checked={enabled}
					onChange={(value) => set("enabled", value)}
				/>
				{!enabled && <p className="tp-notice">Кольори, шрифти й форма збережуться, але на сайті не з'являться, доки не ввімкнете перемикач.</p>}
			</section>

			<section className="tp-section">
				<h2 className="tp-heading">Готові палітри</h2>
				<div className="tp-presets">
					{allPresets.map((preset) => {
						const color = (key: string) => preset.values[key] || defaults.values[key];
						return (
							<button
								key={preset.id}
								type="button"
								className="tp-preset"
								aria-pressed={activePreset === preset.id}
								onClick={() => applyPreset(preset.values)}
							>
								<span className="tp-preset__art" aria-hidden="true">
									<span style={{ background: color("bgLight") }}>
										<i style={{ background: color("brandLight") }} />
										<i style={{ background: color("accentLight") }} />
									</span>
									<span style={{ background: color("bgDark") }}>
										<i style={{ background: color("brandDark") }} />
										<i style={{ background: color("accentDark") }} />
									</span>
								</span>
								<span className="tp-preset__name">{preset.name}</span>
							</button>
						);
					})}
				</div>
			</section>

			<div className="tp-columns">
				<section className="tp-section">
					<h2 className="tp-heading">Кольори</h2>
					<div className="tp-colors" role="table" aria-label="Кольори теми">
						<div className="tp-colors__head" role="row">
							<span role="columnheader">Елемент</span>
							{MODES.map((mode) => (
								<span key={mode.id} role="columnheader">
									{mode.label}
								</span>
							))}
							<span role="columnheader">
								<span className="tp-visually-hidden">Скинути</span>
							</span>
						</div>
						{THEME_COLOR_TOKENS.map(({ key, label }) => {
							const changed = Boolean(draft[`${key}Light`] || draft[`${key}Dark`]);
							return (
								<div key={key} className="tp-colors__row" role="row">
									<span role="cell" className="tp-colors__label">
										{label}
										{changed && <span className="tp-badge">змінено</span>}
									</span>
									{MODES.map(({ id, label: modeLabel }) => {
										const settingKey = `${key}${id as Mode}`;
										const hex = effective(settingKey);
										return (
											<span role="cell" key={id} className="tp-colors__cell">
												<button
													type="button"
													className="tp-swatch"
													data-picker-anchor
													aria-expanded={open === settingKey}
													onClick={() => setOpen(open === settingKey ? null : settingKey)}
													title={defaults.sources[settingKey]}
												>
													<span className="tp-swatch__chip" style={{ background: hex }} />
													<span className="tp-swatch__hex">{hex}</span>
													<span className="tp-visually-hidden">
														{label}, {modeLabel.toLowerCase()} тема
													</span>
												</button>
												{open === settingKey && (
													<ColorPicker
														label={`${label} — ${modeLabel.toLowerCase()} тема`}
														value={hex}
														defaultValue={defaults.values[settingKey]}
														siteColors={siteColors}
														onChange={(next) => setColor(settingKey, next)}
														onClose={() => setOpen(null)}
													/>
												)}
											</span>
										);
									})}
									<span role="cell">
										<button
											type="button"
											className="tp-icon-btn"
											disabled={!changed}
											onClick={() => resetToken(key)}
											title="Повернути стандартний"
										>
											<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
												<path fill="currentColor" d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7Z" />
											</svg>
											<span className="tp-visually-hidden">Повернути стандартний колір: {label}</span>
										</button>
									</span>
								</div>
							);
						})}
					</div>
				</section>

				<section className="tp-section tp-preview-section">
					<h2 className="tp-heading">Попередній перегляд</h2>
					{MODES.map((mode) => (
						<Preview
							key={mode.id}
							label={mode.label}
							color={(key) => effective(`${key}${mode.id}`)}
							style={{
								"--p-font-body": resolveFont(draft, "Body"),
								"--p-font-display": resolveFont(draft, "Display"),
								"--p-font-heading": resolveFont(draft, "Heading"),
								"--p-radius": resolveRadius(draft),
							} as CSSProperties}
						/>
					))}
				</section>
			</div>

			<section className="tp-section">
				<h2 className="tp-heading">Шапка і підвал</h2>
				<div className="tp-layouts">
					<LayoutChoice
						title="Шапка"
						name="headerStyle"
						options={HEADER_VARIANTS}
						value={String(draft.headerStyle)}
						onChange={(value) => set("headerStyle", value)}
					/>
					<LayoutChoice
						title="Підвал"
						name="footerStyle"
						options={FOOTER_VARIANTS}
						value={String(draft.footerStyle)}
						onChange={(value) => set("footerStyle", value)}
					/>
				</div>
			</section>

			<TypographySection values={draft} set={set} />
			<NavFontSection values={draft} set={set} />
			<ShapeSection values={draft} set={set} />
			<CustomCssSection values={draft} set={set} />
		</div>
	);
}

function Preview({ label, color, style }: { label: string; color: (key: string) => string; style?: CSSProperties }) {
	const vars = { ...Object.fromEntries(THEME_COLOR_TOKENS.map(({ key }) => [`--p-${key}`, color(key)])), ...style } as CSSProperties;
	const checks = [
		{ label: "Текст на фоні", ratio: contrast(color("text"), color("bg")) },
		{ label: "Другорядний текст", ratio: contrast(color("textSecondary"), color("bg")) },
		{ label: "Текст на кнопці", ratio: contrast(color("onBrand"), color("brand")) },
		{ label: "Текст на темній панелі", ratio: contrast(color("onNight"), color("night")) },
	];
	return (
		<figure className="tp-preview">
			<figcaption className="tp-preview__caption">{label} тема</figcaption>
			<div className="tp-mock" style={vars} aria-hidden="true">
				<div className="tp-mock__nav">
					<b>Logo</b>
					<span>Каталог</span>
					<span>Контакти</span>
					<i className="tp-mock__btn">Купити</i>
				</div>
				<p className="tp-mock__eyebrow">Новинка</p>
				<p className="tp-mock__headline">
					Заголовок секції. <span>Друге речення.</span>
				</p>
				<p className="tp-mock__lead">Другорядний текст під заголовком.</p>
				<div className="tp-mock__row">
					<div className="tp-mock__card">
						<span className="tp-mock__quote">&ldquo;</span>
						Картка
					</div>
					<div className="tp-mock__sunken">Панель</div>
					<div className="tp-mock__night">
						<strong>23%</strong>
						<small>темна панель</small>
					</div>
				</div>
			</div>
			<ul className="tp-checks">
				{checks.map((check) => {
					const grade = check.ratio >= 4.5 ? "ok" : check.ratio >= 3 ? "warn" : "bad";
					return (
						<li key={check.label} className={`tp-check tp-check--${grade}`}>
							<span>{check.label}</span>
							<b>
								{check.ratio.toFixed(1)}:1 {grade === "ok" ? "✓" : grade === "warn" ? "лише великий текст" : "погано читається"}
							</b>
						</li>
					);
				})}
			</ul>
		</figure>
	);
}

function LayoutChoice({
	title,
	name,
	options,
	value,
	onChange,
}: {
	title: string;
	name: string;
	options: Record<string, string>;
	value: string;
	onChange: (value: string) => void;
}) {
	return (
		<fieldset className="tp-layout">
			<legend className="tp-layout__title">{title}</legend>
			<div className="tp-layout__options">
				{Object.entries(options).map(([key, label]) => (
					<label key={key} className="tp-layout__option">
						<input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} />
						<span className={`tp-layout__art tp-layout__art--${name}-${key}`} aria-hidden="true">
							<i />
						</span>
						<span>{label}</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}
