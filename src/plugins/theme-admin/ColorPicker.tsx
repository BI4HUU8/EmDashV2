/** @jsxImportSource react */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hexToHsv, hsvToHex, normalizeHex, readableOn, swatchGrid, type Hsv } from "./colors";

interface Props {
	label: string;
	value: string;
	defaultValue: string;
	siteColors: string[];
	onChange: (hex: string) => void;
	onClose: () => void;
}

declare global {
	interface Window {
		EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
	}
}

const GRID = swatchGrid();

export function ColorPicker({ label, value, defaultValue, siteColors, onChange, onClose }: Props) {
	const root = useRef<HTMLDivElement>(null);
	// Keep HSV locally so the hue survives greys and black.
	const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
	const [hexText, setHexText] = useState(value);

	// Follow outside changes (swatches, reset) without losing the hue of greys.
	useEffect(() => {
		setHexText(value);
		setHsv((current) => {
			if (hsvToHex(current) === value) return current;
			const next = hexToHsv(value);
			return next.s ? next : { ...next, h: current.h };
		});
	}, [value]);

	useEffect(() => {
		const onPointer = (event: globalThis.PointerEvent) => {
			const target = event.target as Node;
			if (root.current && !root.current.contains(target) && !(target as Element).closest?.("[data-picker-anchor]")) {
				onClose();
			}
		};
		const onKey = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose();
		document.addEventListener("pointerdown", onPointer);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", onPointer);
			document.removeEventListener("keydown", onKey);
		};
	}, [onClose]);

	const commit = (next: Hsv) => {
		setHsv(next);
		onChange(hsvToHex(next));
	};

	const drag = (handler: (x: number, y: number) => void) => (event: PointerEvent<HTMLDivElement>) => {
		const element = event.currentTarget;
		element.setPointerCapture(event.pointerId);
		const move = (e: { clientX: number; clientY: number }) => {
			const rect = element.getBoundingClientRect();
			handler(
				Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
				Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
			);
		};
		move(event);
		const onMove = (e: globalThis.PointerEvent) => move(e);
		const onUp = () => {
			element.removeEventListener("pointermove", onMove);
			element.removeEventListener("pointerup", onUp);
		};
		element.addEventListener("pointermove", onMove);
		element.addEventListener("pointerup", onUp);
	};

	const onAreaKey = (event: KeyboardEvent) => {
		const step = event.shiftKey ? 0.1 : 0.02;
		const moves: Record<string, Partial<Hsv>> = {
			ArrowLeft: { s: Math.max(0, hsv.s - step) },
			ArrowRight: { s: Math.min(1, hsv.s + step) },
			ArrowUp: { v: Math.min(1, hsv.v + step) },
			ArrowDown: { v: Math.max(0, hsv.v - step) },
		};
		if (moves[event.key]) {
			event.preventDefault();
			commit({ ...hsv, ...moves[event.key] });
		}
	};

	const onHueKey = (event: KeyboardEvent) => {
		const step = event.shiftKey ? 15 : 2;
		const delta = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[event.key];
		if (delta) {
			event.preventDefault();
			commit({ ...hsv, h: (hsv.h + delta + 360) % 360 });
		}
	};

	const applyHex = (text: string) => {
		const hex = normalizeHex(text);
		if (hex) onChange(hex);
		else setHexText(value);
	};

	const pickFromScreen = async () => {
		if (!window.EyeDropper) return;
		try {
			const { sRGBHex } = await new window.EyeDropper().open();
			const hex = normalizeHex(sRGBHex);
			if (hex) onChange(hex);
		} catch {
			// The user cancelled.
		}
	};

	const uniqueSiteColors = useMemo(() => [...new Set(siteColors)].slice(0, 16), [siteColors]);
	const current = hsvToHex(hsv);

	return (
		<div ref={root} className="tp-picker" role="dialog" aria-label={`Колір: ${label}`}>
			<div
				className="tp-picker__area"
				style={{ background: `hsl(${hsv.h} 100% 50%)` }}
				onPointerDown={drag((x, y) => commit({ ...hsv, s: x, v: 1 - y }))}
				onKeyDown={onAreaKey}
				tabIndex={0}
				role="slider"
				aria-label="Насиченість і яскравість"
				aria-valuetext={current}
			>
				<span
					className="tp-picker__thumb"
					style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current }}
				/>
			</div>
			<div
				className="tp-picker__hue"
				onPointerDown={drag((x) => commit({ ...hsv, h: Math.min(359.9, x * 360) }))}
				onKeyDown={onHueKey}
				tabIndex={0}
				role="slider"
				aria-label="Відтінок"
				aria-valuemin={0}
				aria-valuemax={360}
				aria-valuenow={Math.round(hsv.h)}
			>
				<span className="tp-picker__thumb tp-picker__thumb--hue" style={{ left: `${(hsv.h / 360) * 100}%`, background: `hsl(${hsv.h} 100% 50%)` }} />
			</div>

			<div className="tp-picker__row">
				<span className="tp-picker__current" style={{ background: value, color: readableOn(value) }} aria-hidden="true">
					Aa
				</span>
				<label className="tp-picker__hex">
					<span className="tp-visually-hidden">HEX</span>
					<input
						value={hexText}
						spellCheck={false}
						maxLength={7}
						onChange={(event) => setHexText(event.target.value)}
						onBlur={(event) => applyHex(event.target.value)}
						onKeyDown={(event) => event.key === "Enter" && applyHex(event.currentTarget.value)}
					/>
				</label>
				{window.EyeDropper && (
					<button type="button" className="tp-icon-btn" onClick={pickFromScreen} title="Взяти колір з екрана">
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
							<path fill="currentColor" d="M20.7 5.6 18.4 3.3a1 1 0 0 0-1.4 0l-3.1 3.1-1.4-1.4-1.4 1.4 1.4 1.4-8.3 8.3a2 2 0 0 0-.6 1.4V20h2.5a2 2 0 0 0 1.4-.6l8.3-8.3 1.4 1.4 1.4-1.4-1.4-1.4 3.1-3.1a1 1 0 0 0 0-1.4ZM7 18H6v-1l8.3-8.3 1 1Z" />
						</svg>
						<span className="tp-visually-hidden">Взяти колір з екрана</span>
					</button>
				)}
			</div>

			<p className="tp-picker__caption">Палітра</p>
			<div className="tp-picker__grid">
				{GRID.flat().map((hex, index) => (
					<button
						key={`${hex}-${index}`}
						type="button"
						className="tp-swatch-mini"
						style={{ background: hex }}
						onClick={() => onChange(hex)}
						title={hex}
						aria-label={hex}
						aria-pressed={hex === value}
					/>
				))}
			</div>

			{uniqueSiteColors.length > 0 && (
				<>
					<p className="tp-picker__caption">Кольори сайту</p>
					<div className="tp-picker__site">
						{uniqueSiteColors.map((hex) => (
							<button
								key={hex}
								type="button"
								className="tp-swatch-mini"
								style={{ background: hex }}
								onClick={() => onChange(hex)}
								title={hex}
								aria-label={hex}
							/>
						))}
					</div>
				</>
			)}

			<div className="tp-picker__footer">
				<button type="button" className="tp-link-btn" onClick={() => onChange(defaultValue)}>
					<span className="tp-dot" style={{ background: defaultValue }} aria-hidden="true" />
					Стандартний ({defaultValue})
				</button>
				<button type="button" className="tp-btn tp-btn--small" onClick={onClose}>
					Готово
				</button>
			</div>
		</div>
	);
}
