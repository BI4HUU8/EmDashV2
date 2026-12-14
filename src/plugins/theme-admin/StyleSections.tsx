/** @jsxImportSource react */
// Typography, shape, spacing and custom CSS for Admin → Тема сайту.
// These used to live only in the generated Settings form of the
// site-theme plugin; the fields and their meaning are unchanged
// (src/plugins/theme-settings.mjs, applied by src/utils/theme.ts).
import { useEffect, useId, type CSSProperties, type ReactNode } from "react";
import { FONT_PRESETS, RADIUS_PRESETS, SPACING_PRESETS } from "../theme-settings.mjs";

export type Values = Record<string, string | number | boolean>;
type Setter = (key: string, value: string | number | boolean) => void;

const FONT_FAMILY = /^[\p{L}\p{N}\s,"'_-]+$/u;
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.bunny.net"]);
const WEIGHTS = [
	{ value: "", label: "За замовчуванням" },
	{ value: "300", label: "300 — тонкий" },
	{ value: "400", label: "400 — звичайний" },
	{ value: "500", label: "500 — середній" },
	{ value: "600", label: "600 — напівжирний" },
	{ value: "700", label: "700 — жирний" },
];
const DEFAULT_STACKS = {
	body: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
	display: 'ui-serif, Georgia, Cambria, "Times New Roman", serif',
};

/** Same rules as sanitizeFontFamily in src/utils/theme.ts. */
export function fontFamilyError(value: string) {
	const family = value.trim();
	if (!family) return null;
	if (family.length > 300 || !FONT_FAMILY.test(family)) {
		return "Лише літери, цифри, пробіли, коми, лапки, дефіс і підкреслення.";
	}
	if ((family.match(/"/g)?.length ?? 0) % 2 || (family.match(/'/g)?.length ?? 0) % 2) {
		return "Лапки мають бути парними.";
	}
	return null;
}

export function fontUrlError(value: string) {
	const raw = value.trim();
	if (!raw) return null;
	try {
		const url = new URL(raw);
		if (url.protocol === "https:" && FONT_HOSTS.has(url.hostname)) return null;
	} catch {
		// Falls through to the message.
	}
	return "Лише https://fonts.googleapis.com/… або https://fonts.bunny.net/…";
}

/** The font stack a role resolves to: custom family, else preset, else the site default. */
export function resolveFont(values: Values, role: "Body" | "Display" | "Heading" | "Nav"): string {
	const custom = String(values[`font${role}Custom`] ?? "").trim();
	if (custom && !fontFamilyError(custom)) return custom;
	const preset = FONT_PRESETS[String(values[`font${role}`] ?? "") as keyof typeof FONT_PRESETS];
	if (preset) return preset.stack;
	return role === "Display" ? DEFAULT_STACKS.display : role === "Body" ? DEFAULT_STACKS.body : resolveFont(values, "Body");
}

/** The preview radius for the selected preset. */
export function resolveRadius(values: Values) {
	const preset = RADIUS_PRESETS[String(values.radius ?? "") as keyof typeof RADIUS_PRESETS];
	return preset ? (preset.values as Record<string, string>).lg : "18px";
}

/** Loads the chosen webfont stylesheet into the admin, so the previews use it. */
export function useFontStylesheet(url: string) {
	useEffect(() => {
		if (!url.trim() || fontUrlError(url)) return;
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = url.trim();
		link.dataset.themePreview = "";
		document.head.append(link);
		return () => link.remove();
	}, [url]);
}

function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: (id: string) => ReactNode }) {
	const id = useId();
	return (
		<div className="tp-field">
			<label className="tp-field__label" htmlFor={id}>
				{label}
			</label>
			{children(id)}
			{error ? (
				<p className="tp-field__error" role="alert">
					{error}
				</p>
			) : (
				hint && <p className="tp-field__hint">{hint}</p>
			)}
		</div>
	);
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
	return (
		<label className="tp-switch">
			<input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
			<span className="tp-switch__track" aria-hidden="true" />
			<span>
				<span className="tp-switch__label">{label}</span>
				{hint && <span className="tp-switch__hint">{hint}</span>}
			</span>
		</label>
	);
}

const FONT_ROLES = [
	{ role: "Body", title: "Основний текст", sample: "Оригінальні запчастини з перевіркою перед відправкою." },
	{ role: "Display", title: "Великі заголовки", sample: "Запчастини для японських авто" },
	{ role: "Heading", title: "Малі заголовки", sample: "Двигун і коробка передач" },
] as const;

export function TypographySection({ values, set }: { values: Values; set: Setter }) {
	const url = String(values.fontStylesheetUrl ?? "");
	useFontStylesheet(url);
	const size = Number(values.fontSizeBase) || 0;
	return (
		<section className="tp-section">
			<h2 className="tp-heading">Шрифти</h2>
			<p className="tp-muted tp-section__intro">
				Системні шрифти не завантажуються з інтернету, тож сторінки відкриваються швидше. Вебшрифт підключайте посиланням на Google Fonts
				або Bunny Fonts з кирилицею.
			</p>
			<div className="tp-fonts">
				{FONT_ROLES.map(({ role, title, sample }) => {
					const custom = String(values[`font${role}Custom`] ?? "");
					const weightKey = role === "Body" ? null : `fontWeight${role}`;
					return (
						<div key={role} className="tp-font">
							<p className="tp-font__sample" style={{ fontFamily: resolveFont(values, role), fontWeight: weightKey ? Number(values[weightKey]) || undefined : undefined }}>
								{sample}
							</p>
							<Field label={title}>
								{(id) => (
									<select id={id} className="tp-input" value={String(values[`font${role}`] ?? "")} onChange={(event) => set(`font${role}`, event.target.value)}>
										<option value="">За замовчуванням</option>
										{Object.entries(FONT_PRESETS).map(([key, preset]) => (
											<option key={key} value={key}>
												{preset.label}
											</option>
										))}
									</select>
								)}
							</Field>
							<Field label="Власний font-family" hint="Перекриває вибір вище." error={fontFamilyError(custom)}>
								{(id) => (
									<input
										id={id}
										className="tp-input"
										value={custom}
										placeholder={role === "Display" ? '"Playfair Display", serif' : '"Inter", sans-serif'}
										onChange={(event) => set(`font${role}Custom`, event.target.value)}
									/>
								)}
							</Field>
							{weightKey && (
								<Field label="Насиченість">
									{(id) => (
										<select id={id} className="tp-input" value={String(values[weightKey] ?? "")} onChange={(event) => set(weightKey, event.target.value)}>
											{WEIGHTS.map((weight) => (
												<option key={weight.value} value={weight.value}>
													{weight.label}
												</option>
											))}
										</select>
									)}
								</Field>
							)}
						</div>
					);
				})}
			</div>
			<div className="tp-grid-2">
				<Field
					label="Посилання на вебшрифти"
					error={fontUrlError(url)}
					hint={
						<>
							Наприклад, з{" "}
							<a href="https://fonts.google.com/?subset=cyrillic" target="_blank" rel="noreferrer">
								Google Fonts
							</a>{" "}
							або{" "}
							<a href="https://fonts.bunny.net/" target="_blank" rel="noreferrer">
								Bunny Fonts
							</a>
							. Назву шрифту впишіть у «Власний font-family».
						</>
					}
				>
					{(id) => (
						<input
							id={id}
							className="tp-input"
							type="url"
							value={url}
							placeholder="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap"
							onChange={(event) => set("fontStylesheetUrl", event.target.value)}
						/>
					)}
				</Field>
				<Field label={`Розмір основного тексту: ${size ? `${size}px` : "за замовчуванням (17px)"}`}>
					{(id) => (
						<div className="tp-range">
							<input id={id} type="range" min={12} max={24} step={1} value={size || 17} onChange={(event) => set("fontSizeBase", Number(event.target.value))} />
							<button type="button" className="tp-btn tp-btn--ghost tp-btn--small" disabled={!size} onClick={() => set("fontSizeBase", 0)}>
								Скинути
							</button>
						</div>
					)}
				</Field>
			</div>
		</section>
	);
}

const NAV_SAMPLE = ["Головна", "Каталог", "Доставка", "Контакти"];

export function NavFontSection({ values, set }: { values: Values; set: Setter }) {
	const custom = String(values.fontNavCustom ?? "");
	const size = Number(values.fontSizeNav) || 0;
	const uppercase = values.navUppercase === true;
	return (
		<section className="tp-section">
			<h2 className="tp-heading">Шрифт меню</h2>
			<p className="tp-muted tp-section__intro">
				Пункти меню в шапці та в мобільному меню. Порожні поля — як основний текст. Вебшрифт підключається посиланням у розділі «Шрифти».
			</p>
			<div
				className="tp-nav-preview"
				aria-hidden="true"
				style={{
					fontFamily: resolveFont(values, "Nav"),
					fontSize: `${size || 14.5}px`,
					fontWeight: Number(values.fontWeightNav) || undefined,
					textTransform: uppercase ? "uppercase" : undefined,
					letterSpacing: uppercase ? "0.06em" : undefined,
				}}
			>
				{NAV_SAMPLE.map((item) => (
					<span key={item}>{item}</span>
				))}
			</div>
			<div className="tp-grid-2">
				<Field label="Шрифт">
					{(id) => (
						<select id={id} className="tp-input" value={String(values.fontNav ?? "")} onChange={(event) => set("fontNav", event.target.value)}>
							<option value="">Як основний текст</option>
							{Object.entries(FONT_PRESETS).map(([key, preset]) => (
								<option key={key} value={key}>
									{preset.label}
								</option>
							))}
						</select>
					)}
				</Field>
				<Field label="Власний font-family" hint="Перекриває вибір ліворуч." error={fontFamilyError(custom)}>
					{(id) => (
						<input id={id} className="tp-input" value={custom} placeholder='"Montserrat", sans-serif' onChange={(event) => set("fontNavCustom", event.target.value)} />
					)}
				</Field>
				<Field label="Насиченість">
					{(id) => (
						<select id={id} className="tp-input" value={String(values.fontWeightNav ?? "")} onChange={(event) => set("fontWeightNav", event.target.value)}>
							{WEIGHTS.map((weight) => (
								<option key={weight.value} value={weight.value}>
									{weight.label}
								</option>
							))}
						</select>
					)}
				</Field>
				<Field label={`Розмір: ${size ? `${size}px` : "за замовчуванням (14.5px)"}`}>
					{(id) => (
						<div className="tp-range">
							<input id={id} type="range" min={12} max={22} step={0.5} value={size || 14.5} onChange={(event) => set("fontSizeNav", Number(event.target.value))} />
							<button type="button" className="tp-btn tp-btn--ghost tp-btn--small" disabled={!size} onClick={() => set("fontSizeNav", 0)}>
								Скинути
							</button>
						</div>
					)}
				</Field>
			</div>
			<Switch label="Великі літери" hint="ПУНКТИ МЕНЮ ВЕЛИКИМИ ЛІТЕРАМИ з невеликою розрядкою." checked={uppercase} onChange={(value) => set("navUppercase", value)} />
		</section>
	);
}

const RADIUS_OPTIONS = [{ key: "", label: "За замовчуванням", art: "18px" }, ...Object.entries(RADIUS_PRESETS).map(([key, preset]) => ({ key, label: preset.label, art: (preset.values as Record<string, string>).lg }))];
const SPACING_OPTIONS = [{ key: "", label: "За замовчуванням" }, ...Object.entries(SPACING_PRESETS).map(([key, preset]) => ({ key, label: preset.label }))];

export function ShapeSection({ values, set }: { values: Values; set: Setter }) {
	const width = Number(values.wideWidth) || 0;
	return (
		<section className="tp-section">
			<h2 className="tp-heading">Форма і відступи</h2>
			<div className="tp-shape">
				<fieldset className="tp-layout">
					<legend className="tp-layout__title">Заокруглення кутів</legend>
					<div className="tp-chips">
						{RADIUS_OPTIONS.map((option) => (
							<label key={option.key || "default"} className="tp-chip">
								<input type="radio" name="radius" checked={String(values.radius ?? "") === option.key} onChange={() => set("radius", option.key)} />
								<span className="tp-chip__art" style={{ "--art-radius": option.art } as CSSProperties} aria-hidden="true" />
								<span>{option.label}</span>
							</label>
						))}
					</div>
				</fieldset>
				<fieldset className="tp-layout">
					<legend className="tp-layout__title">Відстань між блоками</legend>
					<div className="tp-chips">
						{SPACING_OPTIONS.map((option) => (
							<label key={option.key || "default"} className="tp-chip">
								<input type="radio" name="sectionSpace" checked={String(values.sectionSpace ?? "") === option.key} onChange={() => set("sectionSpace", option.key)} />
								<span className={`tp-chip__gap tp-chip__gap--${option.key || "default"}`} aria-hidden="true">
									<i />
									<i />
								</span>
								<span>{option.label}</span>
							</label>
						))}
					</div>
				</fieldset>
				<Field label={`Ширина контенту: ${width ? `${width}px` : "за замовчуванням (1200px)"}`}>
					{(id) => (
						<div className="tp-range">
							<input id={id} type="range" min={800} max={1600} step={20} value={width || 1200} onChange={(event) => set("wideWidth", Number(event.target.value))} />
							<button type="button" className="tp-btn tp-btn--ghost tp-btn--small" disabled={!width} onClick={() => set("wideWidth", 0)}>
								Скинути
							</button>
						</div>
					)}
				</Field>
				<Switch
					label="Світіння на панелях"
					hint="Теплі радіальні відблиски на панелях Features і Stats."
					checked={values.glows !== false}
					onChange={(value) => set("glows", value)}
				/>
			</div>
		</section>
	);
}

export function CustomCssSection({ values, set }: { values: Values; set: Setter }) {
	const css = String(values.customCss ?? "");
	return (
		<section className="tp-section">
			<h2 className="tp-heading">Додатковий CSS</h2>
			<Field
				label="Правила, що додаються після всіх стилів сайту"
				hint={`Наприклад: .section-headline { letter-spacing: 0; }  ·  ${css.length} символів`}
			>
				{(id) => (
					<textarea
						id={id}
						className="tp-input tp-code"
						rows={8}
						spellCheck={false}
						value={css}
						onChange={(event) => set("customCss", event.target.value)}
					/>
				)}
			</Field>
		</section>
	);
}
