/** @jsxImportSource react */
// Admin UI for the site-theme plugin: registered as `adminEntry` in
// astro.config.mjs and shown at Admin → Тема сайту.
import { ThemePage } from "./ThemePage";

export const pages = {
	"/": ThemePage,
};
