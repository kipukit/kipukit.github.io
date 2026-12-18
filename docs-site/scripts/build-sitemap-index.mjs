import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { siteUrl } from "../site.mjs";

const out = process.argv[2];
const latestSitemaps = (await readdir(join(out, "docs/latest")))
  .filter((name) => /^sitemap-\d+\.xml$/.test(name))
  .sort();
if (!latestSitemaps.length) throw new Error("Missing the latest documentation sitemap");

const entries = ["sitemap-landing.xml", ...latestSitemaps.map((name) => `docs/latest/${name}`)];
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map((name) => `  <sitemap><loc>${siteUrl}/${name}</loc></sitemap>`),
  "</sitemapindex>",
  "",
].join("\n");

await writeFile(join(out, "sitemap-index.xml"), xml);
await writeFile(join(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap-index.xml\n`);
