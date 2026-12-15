// Builds the landing page (/ in English, /<locale>/ for the others) on its own,
// apart from the versioned Starlight docs that astro.config.mjs builds.
// Every landing/i18n/<locale>.json is a language; en is the default at /.
import { readdirSync } from "node:fs";
import { defineConfig } from "astro/config";

const locales = readdirSync(new URL("./landing/i18n/", import.meta.url))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.slice(0, -".json".length))
  .sort((a, b) => (a === "en" ? -1 : b === "en" ? 1 : a.localeCompare(b)));

export default defineConfig({
  site: "https://kipukit.github.io",
  srcDir: "./landing",
  publicDir: "./landing/public",
  outDir: "./dist-landing",
  trailingSlash: "always",
  // The editor mock-ups keep runs of spaces inside their code and panels.
  compressHTML: false,
  i18n: { locales, defaultLocale: "en", routing: { prefixDefaultLocale: false } },
});
