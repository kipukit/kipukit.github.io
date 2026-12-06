import fs from "node:fs";
import path from "node:path";
import GithubSlugger from "github-slugger";

const [docsDir, versionDir] = process.argv.slice(2);
if (!docsDir || !versionDir) {
  throw new Error("Usage: check-anchors.mjs <engine docs dir> <built version dir, e.g. _site/docs/dev>");
}

let headings = 0;
const missing = [];
for (const section of ["guides", "contributing"]) {
  const dir = path.join(docsDir, section);
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md"))) {
    const stem = file === "README.md" ? "" : file.replace(/\.md$/, "");
    const html = fs.readFileSync(path.join(versionDir, section, stem, "index.html"), "utf8");
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
    const slugger = new GithubSlugger();
    let fenced = false;
    for (const line of fs.readFileSync(path.join(dir, file), "utf8").split("\n")) {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        continue;
      }
      const match = !fenced && line.match(/^(#{2,6})\s+(.*?)\s*#*\s*$/);
      if (!match) continue;
      const text = match[2].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replaceAll("`", "");
      const slug = slugger.slug(text);
      headings += 1;
      if (!ids.has(slug)) missing.push(`${section}/${file}: #${slug} (${line})`);
    }
  }
}
console.log(`checked ${headings} headings, ${missing.length} without a matching anchor`);
for (const line of missing) console.log(`  ${line}`);
process.exit(missing.length ? 1 : 0);
