import { readFileSync } from "node:fs";
import { satteri } from "@astrojs/markdown-satteri";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import { codeBreaks } from "./scripts/lib/code-breaks.mjs";
import { eventGrammar } from "./scripts/lib/event-grammar.mjs";
import { renderedSafety } from "./scripts/lib/safety.mjs";
import { siteUrl, socialImage, twitterUrl } from "./site.mjs";

const enginePublic = process.env.ENGINE_PUBLIC === "true";
const version = process.env.DOCS_VERSION || "dev";

function readGenerated(name, fallback) {
  try {
    return JSON.parse(readFileSync(new URL(`./src/generated/${name}`, import.meta.url), "utf8"));
  } catch {
    return fallback;
  }
}

const languages = readGenerated("languages.json", []);
const i18n = languages.length
  ? {
      defaultLocale: "root",
      locales: { root: { label: "English", lang: "en" }, ...Object.fromEntries(languages.map(({ code, label, lang }) => [code, { label, lang }])) },
    }
  : {};

export default defineConfig({
  site: siteUrl,
  base: `/docs/${version}`,
  trailingSlash: "always",
  markdown: { processor: satteri({ hastPlugins: [codeBreaks, renderedSafety] }) },
  integrations: [
    starlight({
      title: "Kipukit",
      description: "Guides and class reference for Kipukit, a monster-taming RPG framework for Godot.",
      logo: { light: "./src/assets/logo-light.svg", dark: "./src/assets/logo-dark.svg", alt: "Kipukit", replacesTitle: true },
      favicon: "/favicon.ico",
      head: [
        { tag: "meta", attrs: { property: "og:image", content: socialImage.url } },
        { tag: "meta", attrs: { name: "twitter:image", content: socialImage.url } },
        ...(version === "latest" ? [] : [
          { tag: "meta", attrs: { name: "robots", content: "noindex, follow" } },
          { tag: "link", attrs: { rel: "sitemap", href: "/sitemap-index.xml" } },
        ]),
      ],
      ...i18n,
      routeMiddleware: "./src/routeData.ts",
      social: [
        { icon: "github", label: "GitHub", href: enginePublic ? "https://github.com/kipukit/kipukit" : "https://github.com/kipukit" },
        { icon: "twitter", label: "Twitter", href: twitterUrl },
      ],
      customCss: ["./src/styles/theme.css"],
      expressiveCode: { shiki: { langs: [eventGrammar(readGenerated("event-keywords.json", null))] } },
      components: {
        ThemeSelect: "./src/components/ThemeSelect.astro",
        Footer: "./src/components/Footer.astro",
      },
      sidebar: [
        { label: "Guides", items: [{ autogenerate: { directory: "guides" } }] },
        { label: "Contributing", collapsed: true, items: [{ autogenerate: { directory: "contributing" } }] },
        { label: "Class reference", collapsed: true, items: [{ label: "Overview", link: "/reference/" }, ...readGenerated("reference-sidebar.json", [])] },
      ],
    }),
  ],
});
