import { defineConfig } from "astro/config";

// `npm run edit` sets TEXT_EDITOR. The text editor runs on this computer only and is never part of the built site.
const integrations = process.env.TEXT_EDITOR ? [(await import("./text-editor/plugin.mjs")).default()] : [];

export default defineConfig({ output: "static", integrations });
