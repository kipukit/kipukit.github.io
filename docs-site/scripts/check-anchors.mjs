import fs from "node:fs";
import path from "node:path";
import { headingsOf } from "./lib/headings.mjs";
import { languageFolders } from "./lib/languages.mjs";

// Checks a built version against the engine docs it was built from: every
// heading of every page has its anchor, and every English heading anchor
// also works on the page of each language (the translation's own heading,
// an alias the sync added, or the English fallback page), so a link written
// with an English anchor never misses, whatever language shows it.
const [docsDir, versionDir] = process.argv.slice(2);
if (!docsDir || !versionDir) {
  throw new Error("Usage: check-anchors.mjs <engine docs dir> <built version dir, e.g. _site/docs/dev>");
}

const languages = languageFolders(docsDir);
const pageIds = (section, stem) => {
  const html = fs.readFileSync(path.join(versionDir, section, stem, "index.html"), "utf8");
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
};
const pagesOf = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(".md")) : []);
const stemOf = (file) => (file === "README.md" ? "" : file.replace(/\.md$/, ""));

let headings = 0;
let aliases = 0;
const missing = [];
const sections = ["guides", "contributing", ...languages.map((code) => `${code}/guides`)];
for (const section of sections) {
  for (const file of pagesOf(path.join(docsDir, section))) {
    const ids = pageIds(section, stemOf(file));
    for (const { slug, line } of headingsOf(fs.readFileSync(path.join(docsDir, section, file), "utf8"))) {
      headings += 1;
      if (!ids.has(slug)) missing.push(`${section}/${file}: #${slug} (line ${line + 1})`);
    }
  }
}
for (const code of languages) {
  for (const file of pagesOf(path.join(docsDir, "guides"))) {
    const ids = pageIds(`${code}/guides`, stemOf(file));
    for (const { slug } of headingsOf(fs.readFileSync(path.join(docsDir, "guides", file), "utf8"))) {
      aliases += 1;
      if (!ids.has(slug)) missing.push(`${code}/guides/${file}: English anchor #${slug} is missing`);
    }
  }
}
console.log(`checked ${headings} headings in ${sections.join(", ")} and ${aliases} English anchors in ${languages.length} language(s), ${missing.length} without a matching anchor`);
for (const line of missing) console.log(`  ${line}`);
process.exit(missing.length ? 1 : 0);
