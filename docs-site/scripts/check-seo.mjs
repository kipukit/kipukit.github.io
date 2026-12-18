import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { siteUrl, socialImage } from "../site.mjs";
import { languageTag } from "./lib/language-code.mjs";
import { children, child, parseXml } from "./lib/xml.mjs";

const out = process.argv[2] ?? "_site";
const read = (file) => readFile(join(out, file), "utf8");
const sitemapNamespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const sitemapLinks = async (file, root, entry) => {
  const tree = parseXml(await read(file));
  assert.equal(tree.name, root, file);
  assert.equal(tree.attributes.xmlns, sitemapNamespace, file);
  return children(tree, entry).map((node) => child(node, "loc").text);
};
const tags = (html, tag) => [...html.matchAll(new RegExp(`<${tag}\\s[^>]*>`, "g"))]
  .map(([element]) => Object.fromEntries([...element.matchAll(/([\w:-]+)="([^"]*)"/g)]
    .map(([, name, value]) => [name, value])));
const meta = (html, key) => tags(html, "meta").find(({ name, property }) => key === name || key === property)?.content;
const link = (html, rel) => tags(html, "link").find((entry) => entry.rel === rel)?.href;
const checkSocialImage = (html, page) => {
  assert.equal(meta(html, "og:image"), socialImage.url, page);
  assert.equal(meta(html, "twitter:image"), socialImage.url, page);
};

assert.match(await read("robots.txt"), /^User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/kipukit\.github\.io\/sitemap-index\.xml\n$/);
const sitemaps = await sitemapLinks("sitemap-index.xml", "sitemapindex", "sitemap");
const latestFiles = await readdir(join(out, "docs/latest"));
const docsSitemaps = latestFiles.filter((file) => /^sitemap-\d+\.xml$/.test(file))
  .map((file) => `${siteUrl}/docs/latest/${file}`).sort();
assert.deepEqual(sitemaps, [`${siteUrl}/sitemap-landing.xml`, ...docsSitemaps]);
assert.ok(docsSitemaps.length > 0);
for (const sitemap of docsSitemaps) {
  const urls = await sitemapLinks(new URL(sitemap).pathname, "urlset", "url");
  assert.ok(urls.length > 0);
  assert.ok(urls.every((url) => url.startsWith(`${siteUrl}/docs/latest/`)));
}

const locales = (await readdir(new URL("../landing/i18n/", import.meta.url)))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.slice(0, -5));
const landings = Object.fromEntries(locales.map((locale) => [locale, locale === "en" ? "/" : `/${locale}/`]));
assert.deepEqual((await sitemapLinks("sitemap-landing.xml", "urlset", "url")).sort(),
  Object.values(landings).map((path) => siteUrl + path).sort());

for (const [locale, path] of Object.entries(landings)) {
  const html = await read(path + "index.html");
  const canonical = siteUrl + path;
  assert.equal(tags(html, "html")[0].lang, languageTag(locale), path);
  assert.equal(link(html, "canonical"), canonical, path);
  assert.equal(meta(html, "og:url"), canonical, path);
  assert.equal(meta(html, "og:site_name"), "Kipukit", path);
  assert.equal(meta(html, "og:image:width"), String(socialImage.width), path);
  assert.equal(meta(html, "og:image:height"), String(socialImage.height), path);
  checkSocialImage(html, path);
  const alternates = tags(html, "link").filter(({ rel }) => rel === "alternate");
  assert.deepEqual(Object.fromEntries(alternates.map(({ hreflang, href }) => [hreflang, href])), {
    ...Object.fromEntries(locales.map((code) => [languageTag(code), siteUrl + landings[code]])),
    "x-default": `${siteUrl}/`,
  });

  const data = JSON.parse(html.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  assert.equal(data["@context"], "https://schema.org", path);
  const [software, organization] = data["@graph"];
  assert.equal(software["@type"], "SoftwareApplication", path);
  assert.equal(software.applicationCategory, "DeveloperApplication", path);
  assert.equal(software.offers.price, 0, path);
  assert.equal(software.license, "https://spdx.org/licenses/MIT.html", path);
  assert.equal(software.url, canonical, path);
  assert.equal(software.image, socialImage.url, path);
  assert.equal(organization["@type"], "Organization", path);
  assert.equal(organization.logo, `${siteUrl}/brand/kipukit_logo.svg`, path);
  assert.deepEqual(organization.sameAs, ["https://github.com/kipukit"], path);
  assert.equal(software.publisher["@id"], organization["@id"], path);

  const docsLocale = [locale, locale.split("_")[0]].find((code) => code !== "en" && latestFiles.includes(code));
  const docsHref = docsLocale ? `/docs/latest/${docsLocale}/` : "/docs/latest/";
  const docsLinks = tags(html, "a").filter(({ href }) => href?.startsWith("/docs/"));
  assert.equal(docsLinks.length, 2, path);
  assert.ok(docsLinks.every(({ href, hreflang }) => href === docsHref && hreflang === languageTag(docsLocale ?? "en")), path);
}

const { versions } = JSON.parse(await read("docs/versions.json"));
let docsPages = 0;
for (const { label } of versions) {
  const directory = `docs/${label}`;
  const files = await readdir(join(out, directory), { recursive: true });
  if (label !== "latest") assert.ok(!files.some((file) => /^sitemap-.*\.xml$/.test(file)), directory);
  for (const file of files.filter((name) => name === "index.html" || name.endsWith("/index.html"))) {
    const page = `${directory}/${file}`;
    const html = await read(page);
    checkSocialImage(html, page);
    const canonical = new URL(link(html, "canonical"));
    assert.equal(canonical.origin, siteUrl, page);
    assert.ok(canonical.pathname.startsWith(`/${directory}/`), page);
    await access(join(out, canonical.pathname, "index.html"));
    if (label !== "latest") {
      assert.equal(meta(html, "robots"), "noindex, follow", page);
      assert.equal(link(html, "sitemap"), "/sitemap-index.xml", page);
    }
    docsPages++;
  }
}
assert.equal(meta(await read("docs/latest/index.html"), "robots"), undefined);

const errorPage = await read("404.html");
assert.equal(meta(errorPage, "robots"), "noindex");
const recoveryLinks = tags(errorPage, "a").map(({ href }) => href);
assert.deepEqual(recoveryLinks, ["/", "/docs/latest/guides/"]);

const favicon = await readFile(join(out, "favicon.ico"));
assert.ok(favicon.length < 6_000, `favicon weighs ${favicon.length} bytes`);
assert.equal(favicon.readUInt16LE(2), 1);
assert.equal(favicon.readUInt16LE(4), 3);
assert.deepEqual([favicon[6], favicon[22], favicon[38]], [16, 32, 48]);
for (const { label } of versions) {
  assert.deepEqual(await readFile(join(out, "docs", label, "favicon.ico")), favicon);
}

console.log(`SEO checked for ${locales.length} landing pages and ${docsPages} documentation pages; favicon ${favicon.length} bytes`);
