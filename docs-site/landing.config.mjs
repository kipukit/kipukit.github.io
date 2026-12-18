import { readdirSync } from "node:fs";
import { defineConfig } from "astro/config";
import { siteUrl } from "./site.mjs";

const locales = readdirSync(new URL("./landing/i18n/", import.meta.url))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.slice(0, -".json".length))
  .sort((a, b) => (a === "en" ? -1 : b === "en" ? 1 : a.localeCompare(b)));

export default defineConfig({
  site: siteUrl,
  srcDir: "./landing",
  publicDir: "./landing/public",
  outDir: "./dist-landing",
  trailingSlash: "always",
  compressHTML: false,
  i18n: { locales, defaultLocale: "en", routing: { prefixDefaultLocale: false } },
});
