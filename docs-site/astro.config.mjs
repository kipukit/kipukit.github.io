import { readFileSync } from "node:fs";
import { satteri } from "@astrojs/markdown-satteri";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import { codeBreaks } from "./scripts/lib/code-breaks.mjs";

const enginePublic = process.env.ENGINE_PUBLIC === "true";
const version = process.env.DOCS_VERSION || "dev";

function readSidebar() {
  try {
    return JSON.parse(readFileSync(new URL("./src/generated/reference-sidebar.json", import.meta.url), "utf8"));
  } catch {
    return [];
  }
}

export default defineConfig({
  site: "https://kipukit.github.io",
  base: `/docs/${version}`,
  trailingSlash: "always",
  markdown: { processor: satteri({ hastPlugins: [codeBreaks] }) },
  integrations: [
    starlight({
      title: "Kipukit",
      description: "Guides and class reference for Kipukit, a monster-taming RPG framework for Godot.",
      logo: { light: "./src/assets/logo-light.svg", dark: "./src/assets/logo-dark.svg", alt: "Kipukit", replacesTitle: true },
      favicon: "/favicon.ico",
      social: [{ icon: "github", label: "GitHub", href: enginePublic ? "https://github.com/kipukit/kipukit" : "https://github.com/kipukit" }],
      customCss: ["./src/styles/theme.css"],
      components: {
        ThemeSelect: "./src/components/ThemeSelect.astro",
        Footer: "./src/components/Footer.astro",
      },
      sidebar: [
        { label: "Guides", items: [{ autogenerate: { directory: "guides" } }] },
        { label: "Contributing", collapsed: true, items: [{ autogenerate: { directory: "contributing" } }] },
        { label: "Class reference", collapsed: true, items: [{ label: "Overview", link: "/reference/" }, ...readSidebar()] },
      ],
    }),
  ],
});
