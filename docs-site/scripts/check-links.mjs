import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "_site");
const htmlFiles = [];
(function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".html")) htmlFiles.push(full);
  }
})(root);

const ids = new Map();
const pages = new Map();
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])));
  pages.set(file, html);
}

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath);
  const candidates = [path.join(root, clean), path.join(root, clean, "index.html")];
  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

const hasLanding = fs.existsSync(path.join(root, "index.html"));
let skipped = 0;
let internal = 0;
let anchors = 0;
const broken = [];
for (const [file, html] of pages) {
  const page = "/" + path.relative(root, file).split(path.sep).join("/");
  const pageUrl = page.replace(/index\.html$/, "");
  for (const match of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const target = match[1];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("//")) continue;
    const [withoutHash, hash] = target.split("#");
    const [urlPath] = withoutHash.split("?");
    const absolute = urlPath === "" ? pageUrl : urlPath.startsWith("/") ? urlPath : path.posix.join(pageUrl, urlPath);
    if (!hasLanding && !absolute.startsWith("/docs/")) {
      skipped += 1;
      continue;
    }
    internal += 1;
    const resolved = resolveFile(absolute);
    if (!resolved) {
      broken.push(`${page}: missing ${target}`);
      continue;
    }
    if (hash !== undefined && hash !== "" && resolved.endsWith(".html")) {
      anchors += 1;
      if (!ids.get(resolved)?.has(decodeURIComponent(hash))) broken.push(`${page}: missing anchor ${target}`);
    }
  }
}

console.log(`checked ${htmlFiles.length} pages, ${internal} internal links, ${anchors} with anchors, ${broken.length} broken${skipped ? `, ${skipped} links to the landing skipped (no landing in this build)` : ""}`);
for (const line of broken.slice(0, 50)) console.log(`  ${line}`);
process.exit(broken.length ? 1 : 0);
