import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { siteUrl } from "../site.mjs";
import { link, meta, tags } from "./lib/html-tags.mjs";
import { escapeHtml } from "./lib/languages.mjs";

const out = process.argv[2];
const latestPath = "docs/latest";
const latest = join(out, latestPath);
const pages = new Map();
const files = await readdir(latest, { recursive: true });
for (const file of files.sort()) {
  if (file !== "index.html" && !file.endsWith("/index.html")) continue;
  const head = (await readFile(join(latest, file), "utf8")).split("</head>", 1)[0];
  const path = file.slice(0, -"index.html".length).split("/").map(encodeURIComponent).join("/");
  const url = `${siteUrl}/${latestPath}/${path}`;
  if (link(head, "canonical") === url && !/\bnoindex\b/i.test(meta(head, "robots") ?? "")) {
    pages.set(url, tags(head, "link").filter(({ rel, hreflang }) => rel === "alternate" && hreflang));
  }
}
if (!pages.has(`${siteUrl}/${latestPath}/`)) throw new Error("Missing the indexable latest documentation home page");

const entries = [...pages].map(([url, alternates]) => {
  const links = alternates.filter(({ href }) => pages.has(href))
    .map(({ href, hreflang }) => `<xhtml:link rel="alternate" hreflang="${escapeHtml(hreflang)}" href="${escapeHtml(href)}"/>`);
  return `  <url><loc>${escapeHtml(url)}</loc>${links.join("")}</url>`;
});
const latestSitemaps = [];
for (let offset = 0; offset < entries.length; offset += 50_000) {
  const file = `${latestPath}/sitemap-${latestSitemaps.length}.xml`;
  latestSitemaps.push(file);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries.slice(offset, offset + 50_000),
    "</urlset>",
    "",
  ].join("\n");
  await writeFile(join(out, file), xml);
}

async function writeIndex(file, sitemaps) {
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemaps.map((name) => `  <sitemap><loc>${siteUrl}/${name}</loc></sitemap>`),
    "</sitemapindex>",
    "",
  ].join("\n");
  await writeFile(join(out, file), xml);
}

await writeIndex(`${latestPath}/sitemap-index.xml`, latestSitemaps);
await writeIndex("sitemap-index.xml", ["sitemap-landing.xml", ...latestSitemaps]);
await writeFile(join(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap-index.xml\n`);
