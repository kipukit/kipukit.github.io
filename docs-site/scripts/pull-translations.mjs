import fs from "node:fs";
import path from "node:path";
import { changedInPull } from "./lib/translation-scope.mjs";

// Reads a pull request through the GitHub API, as data only: its changed
// paths (both sides of each rename) into <out>/changed.json, and the landing
// language files of its head commit into <out>/i18n/. The Translations
// workflow runs it from the base branch, so the pull request's own code never
// runs and cannot change what the checks report.
//
// Environment: GH_TOKEN, REPO (owner/name), PR (number), HEAD_SHA.
const out = process.argv[2];
const { GH_TOKEN, REPO, PR, HEAD_SHA } = process.env;
if (!out || !GH_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(REPO ?? "") || !/^\d+$/.test(PR ?? "") || !/^[0-9a-f]{40}$/.test(HEAD_SHA ?? "")) {
  throw new Error("Usage: GH_TOKEN=... REPO=owner/name PR=<number> HEAD_SHA=<sha> pull-translations.mjs <out dir>");
}
const DIR = "docs-site/landing/i18n";
const MAX_BYTES = 512 * 1024;

async function api(url, accept = "application/vnd.github+json") {
  const response = await fetch(url.startsWith("https://") ? url : `https://api.github.com${url}`, {
    headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: accept, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "kipukit-translations" },
  });
  if (!response.ok) throw new Error(`${url}: ${response.status} ${await response.text()}`);
  return accept.endsWith("raw") ? Buffer.from(await response.arrayBuffer()) : response.json();
}

const files = [];
for (let page = 1; ; page += 1) {
  const batch = await api(`/repos/${REPO}/pulls/${PR}/files?per_page=100&page=${page}`);
  files.push(...batch);
  if (batch.length < 100) break;
}
fs.mkdirSync(path.join(out, "i18n"), { recursive: true });
fs.writeFileSync(path.join(out, "changed.json"), JSON.stringify(changedInPull(files), null, 2));

const listing = await api(`/repos/${REPO}/contents/${DIR}?ref=${HEAD_SHA}`);
let count = 0;
for (const entry of listing) {
  if (entry.type !== "file" || !/^[\w-]+\.json$/.test(entry.name)) continue;
  if (entry.size > MAX_BYTES) throw new Error(`${DIR}/${entry.name} is larger than ${MAX_BYTES} bytes`);
  const content = await api(`/repos/${REPO}/contents/${DIR}/${entry.name}?ref=${HEAD_SHA}`, "application/vnd.github.raw");
  fs.writeFileSync(path.join(out, "i18n", entry.name), content);
  count += 1;
}
console.log(`pull request #${PR}: ${files.length} changed file(s), ${count} language file(s) at ${HEAD_SHA.slice(0, 7)}`);
