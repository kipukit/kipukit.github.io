import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { godotVersion, siteUrl, socialImage, twitterUrl } from "../site.mjs";
import { comparison, howItWorks, pages } from "../landing/lib/pages.mjs";
import { link, meta, tags } from "./lib/html-tags.mjs";
import { isLanguageCode, languageTag } from "./lib/language-code.mjs";
import { children, child, parseXml } from "./lib/xml.mjs";

const out = process.argv[2] ?? "_site";
const read = (file) => readFile(join(out, file), "utf8");
const sitemapNamespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const sitemapEntries = async (file, root, entry) => {
  const tree = parseXml(await read(file));
  assert.equal(tree.name, root, file);
  assert.equal(tree.attributes.xmlns, sitemapNamespace, file);
  return children(tree, entry);
};
const sitemapLinks = async (...args) => (await sitemapEntries(...args)).map((node) => child(node, "loc").text);
const alternateLinks = (html) => tags(html, "link").filter(({ rel, hreflang }) => rel === "alternate" && hreflang);
const checkSocialImage = (html, page) => {
  assert.equal(meta(html, "og:image"), socialImage.url, page);
  assert.equal(meta(html, "twitter:image"), socialImage.url, page);
};

assert.match(await read("robots.txt"), /^User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/kipukit\.github\.io\/sitemap-index\.xml\n$/);
const sitemaps = await sitemapLinks("sitemap-index.xml", "sitemapindex", "sitemap");
const latestFiles = await readdir(join(out, "docs/latest"));
const docsSitemaps = latestFiles.filter((file) => /^sitemap-\d+\.xml$/.test(file))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
  .map((file) => `${siteUrl}/docs/latest/${file}`);
assert.deepEqual(sitemaps, [`${siteUrl}/sitemap-landing.xml`, ...docsSitemaps]);
assert.ok(docsSitemaps.length > 0);
assert.deepEqual(await sitemapLinks("docs/latest/sitemap-index.xml", "sitemapindex", "sitemap"), docsSitemaps);
const sitemapPages = new Map();
for (const sitemap of docsSitemaps) {
  const entries = await sitemapEntries(new URL(sitemap).pathname, "urlset", "url");
  assert.ok(entries.length > 0);
  for (const entry of entries) {
    const url = child(entry, "loc").text;
    assert.ok(url.startsWith(`${siteUrl}/docs/latest/`), url);
    assert.ok(!sitemapPages.has(url), `Duplicate sitemap entry: ${url}`);
    const alternates = children(entry, "xhtml:link").map(({ attributes }) => attributes);
    sitemapPages.set(url, alternates);
  }
}

const locales = (await readdir(new URL("../landing/i18n/", import.meta.url)))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.slice(0, -5));
const landings = Object.fromEntries(locales.map((locale) => [locale, locale === "en" ? "/" : `/${locale}/`]));
assert.deepEqual((await sitemapLinks("sitemap-landing.xml", "urlset", "url")).sort(),
  Object.values(landings).flatMap((path) => pages.map((page) => siteUrl + path + page)).sort());

for (const [locale, home] of Object.entries(landings)) for (const page of pages) {
  const path = home + page;
  const html = await read(path + "index.html");
  const canonical = siteUrl + path;
  assert.equal(tags(html, "html")[0].lang, languageTag(locale), path);
  assert.equal(link(html, "canonical"), canonical, path);
  assert.equal(meta(html, "og:url"), canonical, path);
  assert.equal(meta(html, "og:site_name"), "Kipukit", path);
  assert.equal(meta(html, "og:image:width"), String(socialImage.width), path);
  assert.equal(meta(html, "og:image:height"), String(socialImage.height), path);
  checkSocialImage(html, path);
  const alternates = alternateLinks(html);
  assert.deepEqual(Object.fromEntries(alternates.map(({ hreflang, href }) => [hreflang, href])), {
    ...Object.fromEntries(locales.map((code) => [languageTag(code), siteUrl + landings[code] + page])),
    "x-default": `${siteUrl}/${page}`,
  });

  const docsLocale = [locale, locale.split("_")[0]].find((code) => code !== "en" && latestFiles.includes(code));
  const docsHref = docsLocale ? `/docs/latest/${docsLocale}/` : "/docs/latest/";
  const docsLinks = tags(html, "a").filter(({ href }) => href?.startsWith("/docs/"));
  assert.ok(docsLinks.every(({ href, hreflang }) => href.startsWith(docsHref) && hreflang === languageTag(docsLocale ?? "en")), path);
  const guides = page === "" ? ["guides/custom_screens/", "guides/event_system/"] : [];
  assert.deepEqual([...new Set(docsLinks.map(({ href }) => href))].sort(), ["", ...guides].map((guide) => docsHref + guide), path);
  const pageLinks = tags(html, "a").map(({ href }) => href);
  for (const other of [howItWorks, comparison]) assert.ok(pageLinks.includes(home + other), `${path} does not link to ${other}`);
  assert.doesNotMatch(html, /\bMIT\b/, path);

  if (page !== "") continue;
  const data = JSON.parse(html.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  assert.equal(data["@context"], "https://schema.org", path);
  const [software, organization] = data["@graph"];
  assert.equal(software["@type"], "SoftwareApplication", path);
  assert.equal(software.applicationCategory, "DeveloperApplication", path);
  assert.equal(software.runtimePlatform, `Godot ${godotVersion}`, path);
  assert.equal(software.offers.price, 0, path);
  assert.equal(software.license, undefined, path);
  assert.equal(software.url, canonical, path);
  assert.equal(software.image, socialImage.url, path);
  assert.equal(organization["@type"], "Organization", path);
  assert.equal(organization.logo, `${siteUrl}/brand/kipukit_logo.svg`, path);
  assert.deepEqual(organization.sameAs, ["https://github.com/kipukit", twitterUrl], path);
  assert.equal(software.publisher["@id"], organization["@id"], path);
}

const { versions } = JSON.parse(await read("docs/versions.json"));
let docsPages = 0;
const indexable = new Map();
for (const { label } of versions) {
  const directory = `docs/${label}`;
  const files = await readdir(join(out, directory), { recursive: true });
  if (label !== "latest") assert.ok(!files.some((file) => /^sitemap-.*\.xml$/.test(file)), directory);
  const canonicals = new Set();
  const alternateTargets = new Set();
  for (const file of files.filter((name) => name === "index.html" || name.endsWith("/index.html"))) {
    const page = `${directory}/${file}`;
    const html = (await read(page)).split("</head>", 1)[0];
    checkSocialImage(html, page);
    const canonical = new URL(link(html, "canonical"));
    assert.equal(canonical.origin, siteUrl, page);
    assert.ok(canonical.pathname.startsWith(`/${directory}/`), page);
    await access(join(out, decodeURIComponent(canonical.pathname), "index.html"));
    const url = new URL(`/${page.slice(0, -"index.html".length)}`, siteUrl).href;
    const robots = meta(html, "robots");
    const alternates = alternateLinks(html);
    if (canonical.href === url) canonicals.add(url);
    else assert.deepEqual(alternates, [], `Fallback page has alternates: ${page}`);
    for (const { href } of alternates) alternateTargets.add(href);
    if (label !== "latest") {
      assert.equal(robots, "noindex, follow", page);
      assert.equal(link(html, "sitemap"), "/sitemap-index.xml", page);
    } else if (canonical.href === url && !/\bnoindex\b/i.test(robots ?? "")) {
      indexable.set(url, alternates);
    }
    docsPages++;
  }
  for (const href of alternateTargets) assert.ok(canonicals.has(href), `Alternate is not a real translation: ${href}`);
}
const docsHome = `${siteUrl}/docs/latest/`;
assert.ok(indexable.has(docsHome));
assert.deepEqual([...sitemapPages.keys()].sort(), [...indexable.keys()].sort());
for (const [url, alternates] of sitemapPages) {
  for (const { href } of alternates) assert.ok(indexable.has(href), `Alternate is not indexable: ${href}`);
  assert.deepEqual(alternates, indexable.get(url), url);
}
for (const locale of latestFiles.filter(isLanguageCode)) {
  const home = docsHome + locale + "/";
  if (!indexable.has(home)) continue;
  assert.ok(sitemapPages.get(docsHome).some(({ href, hreflang }) => href === home && hreflang === languageTag(locale)), home);
  assert.ok(sitemapPages.get(home).some(({ href, hreflang }) => href === docsHome && hreflang === "en"), home);
}

const errorPage = await read("404.html");
assert.equal(meta(errorPage, "robots"), "noindex");
const englishError = errorPage.match(/<main\b[^>]*>(.*?)<\/main>/s)[1];
const templates = [...errorPage.matchAll(/(<template\s[^>]*>)(.*?)<\/template>/gs)].map(([, tag, content]) => {
  const attrs = tags(tag, "template")[0];
  return { dataset: { locale: attrs["data-locale"], title: attrs["data-title"] }, lang: attrs.lang, content: { cloneNode: () => content } };
});
assert.deepEqual(templates.map(({ dataset }) => dataset.locale).sort(), locales.filter((locale) => locale !== "en").sort());
const errorScript = errorPage.match(/<script>(.*?)<\/script>/s)[1];
const englishTitle = JSON.parse(await readFile(new URL("../landing/i18n/en.json", import.meta.url), "utf8")).notFound.title;
const paths = ["/missing/deep/page/", "/docs/latest/missing/deep/page/"];
for (const [locale, path] of Object.entries(landings)) {
  if (locale !== "en") paths.push(`/${locale}`, `${path}missing/deep/page/`, `/docs/dev/${locale}/missing/deep/page/`);
}
for (const pathname of paths) {
  const [, first, , docsLocale] = pathname.split("/");
  const matched = first === "docs" ? docsLocale : first;
  const expected = Object.hasOwn(landings, matched) ? matched : "en";
  const strings = JSON.parse(await readFile(new URL(`../landing/i18n/${expected}.json`, import.meta.url), "utf8"));
  let content = englishError;
  const document = {
    title: errorPage.match(/<title>(.*?)<\/title>/s)[1],
    documentElement: { lang: tags(errorPage, "html")[0].lang },
    querySelectorAll: () => templates,
    querySelector: () => ({ replaceChildren: (value) => { content = value; } }),
  };
  runInNewContext(errorScript, { document, location: { pathname } });
  assert.equal(document.documentElement.lang, languageTag(expected), pathname);
  assert.equal(document.title, `${strings.notFound?.title ?? englishTitle} | Kipukit`, pathname);
  const guidesLocale = [expected, expected.split("_")[0]].find((code) => code !== "en" && latestFiles.includes(code));
  const links = tags(content, "a");
  assert.deepEqual(links.map(({ href }) => href), [landings[expected], guidesLocale ? `/docs/latest/${guidesLocale}/guides/` : "/docs/latest/guides/"], pathname);
  assert.equal(links[1].hreflang, languageTag(guidesLocale ?? "en"), pathname);
}

const favicon = await readFile(join(out, "favicon.ico"));
assert.ok(favicon.length < 6_000, `favicon weighs ${favicon.length} bytes`);
assert.equal(favicon.readUInt16LE(2), 1);
assert.equal(favicon.readUInt16LE(4), 3);
assert.deepEqual([favicon[6], favicon[22], favicon[38]], [16, 32, 48]);
for (const { label } of versions) {
  assert.deepEqual(await readFile(join(out, "docs", label, "favicon.ico")), favicon);
}

console.log(`SEO checked for ${locales.length} landing pages and ${docsPages} documentation pages; ${sitemapPages.size} indexable documentation URLs; favicon ${favicon.length} bytes`);
