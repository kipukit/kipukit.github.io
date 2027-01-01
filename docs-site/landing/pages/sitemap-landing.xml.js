import { getAbsoluteLocaleUrl } from "astro:i18n";
import { locales } from "../lib/i18n.mjs";
import { pages } from "../lib/pages.mjs";

export function GET() {
  const entries = pages.flatMap((page) => locales.map((locale) => `  <url><loc>${getAbsoluteLocaleUrl(locale, page)}</loc></url>`));
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
}
