import type { APIRoute } from "astro";
import { iconResponse, renderIcon } from "../utils/favicon";

// Resized from the favicon in Admin → Settings → General (src/utils/favicon.ts).
export const GET: APIRoute = async () => iconResponse(await renderIcon("apple"));
