import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { blobHash } from "./languages.mjs";

// Runs sync-engine.mjs (without the class reference, so no Godot) on a
// fixture engine and writes into a scratch site folder.
const script = fileURLToPath(new URL("../sync-engine.mjs", import.meta.url));
const ENGLISH_ALPHA = "# Alpha\n\nIntro.\n\n## Pack layout\n\nSee [beta](beta.md#setup).\n";
const ENGLISH_BETA = "# Beta\n\nBeta intro.\n\n## Setup\n\nSteps.\n";

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "kipukit-sync-test-"));
  const engine = path.join(root, "engine");
  const all = {
    "docs/guides/README.md": "# Guides\n\n1. [Alpha](alpha.md): first.\n2. [Beta](beta.md): second.\n",
    "docs/guides/alpha.md": ENGLISH_ALPHA,
    "docs/guides/beta.md": ENGLISH_BETA,
    "docs/guides/images/tab.png": "png",
    "docs/guides/images/diagrams/abc.dark.png": "png",
    "docs/es/glossary.md": '---\nlanguage: "Español"\noutdated_note: "Desactualizada <img src=x onerror=alert(1)>"\n---\n# Glosario\n',
    "docs/es/guides/README.md": `---\ndescription: "Guías <b>x</b>"\nsource_hash: 0000\n---\n# Guías\n\n1. [Alfa](alpha.md): primera.\n`,
    "docs/es/guides/alpha.md": `---\nsource_hash: ${blobHash(ENGLISH_ALPHA)}\n---\n# Alfa\n\nIntro.\n\n## Estructura de un pack\n\nVer [beta](beta.md#setup).\n`,
    ...files,
  };
  for (const [name, content] of Object.entries(all)) {
    if (content === null) continue;
    const file = path.join(engine, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (typeof content === "object") fs.symlinkSync(content.link, file);
    else fs.writeFileSync(file, content);
  }
  return { root, engine, site: path.join(root, "site") };
}

function sync(files = {}) {
  const { root, engine, site } = fixture(files);
  const result = spawnSync(process.execPath, [script, "--engine", engine, "--site", site, "--skip-reference"], { encoding: "utf8" });
  const read = (name) => fs.readFileSync(path.join(site, name), "utf8");
  const exists = (name) => fs.existsSync(path.join(site, name));
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true });
  return { ...result, read, exists, cleanup };
}

test("builds a language: relative links, English anchors, escaped note and tagline, no diagram images", (t) => {
  const run = sync();
  t.after(run.cleanup);
  assert.equal(run.status, 0, run.stderr);
  const alpha = run.read("src/content/docs/es/guides/alpha.md");
  assert.match(alpha, /<div id="pack-layout" class="heading-alias"><\/div>\n\n## Estructura de un pack/);
  assert.match(alpha, /\[beta\]\(\.\.\/beta\/#setup\)/);
  assert.match(run.read("src/content/docs/guides/alpha.md"), /\[beta\]\(\.\.\/beta\/#setup\)/);
  const readme = run.read("src/content/docs/es/guides/index.md");
  assert.match(readme, /Desactualizada &lt;img src=x onerror=alert\(1\)&gt;/);
  assert.ok(!readme.includes("<img"));
  assert.match(run.read("src/content/docs/es/index.md"), /tagline: "Guías &lt;b&gt;x&lt;\/b&gt;"/);
  assert.deepEqual(JSON.parse(run.read("src/generated/languages.json")), [{ code: "es", lang: "es", label: "Español" }]);
  assert.ok(run.exists("public/images/guides/tab.png"));
  assert.ok(!run.exists("public/images/guides/diagrams"));
});

test("fails on a language name with HTML", (t) => {
  const run = sync({ "docs/es/glossary.md": '---\nlanguage: "Español <script>alert(1)</script>"\n---\n' });
  t.after(run.cleanup);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /docs\/es\/glossary\.md: the language name/);
});

for (const [name, body] of [
  ["a script", "<script>alert('raw')</script>"],
  ["an image with onerror", "<img src=x onerror=alert(1)>"],
  ["an iframe", '<iframe src="https://evil.example"></iframe>'],
  ["a javascript: link", "[x](javascript:alert(1))"],
]) {
  test(`fails on a translated page with ${name}`, (t) => {
    const run = sync({ "docs/es/guides/beta.md": `# Beta\n\nTexto.\n\n${body}\n` });
    t.after(run.cleanup);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /docs\/es\/guides\/beta\.md: line 5: (raw HTML|link target)/);
  });
}

test("fails on an English page with raw HTML too", (t) => {
  const run = sync({ "docs/guides/beta.md": "# Beta\n\n<script>alert(1)</script>\n" });
  t.after(run.cleanup);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /docs\/guides\/beta\.md: line 3: raw HTML/);
});

test("fails on a symbolic link instead of publishing its target", (t) => {
  const secret = path.join(os.tmpdir(), `kipukit-secret-${process.pid}.txt`);
  fs.writeFileSync(secret, "secret");
  t.after(() => fs.rmSync(secret, { force: true }));
  for (const files of [{ "docs/es/guides/beta.md": { link: secret } }, { "docs/guides/images/leak.png": { link: secret } }, { "docs/es/glossary.md": { link: secret } }]) {
    const run = sync(files);
    t.after(run.cleanup);
    assert.notEqual(run.status, 0, Object.keys(files)[0]);
    assert.match(run.stderr, /is a symbolic link/);
  }
});

for (const file of ["docs/es/guides/beta.mdx", "docs/es/guides/images/evil.svg", "docs/es/guides/images/phish.html", "docs/es/notes.txt"]) {
  test(`fails on ${file}, which a language folder does not take`, (t) => {
    const run = sync({ [file]: "<svg onload=alert(1)>" });
    t.after(run.cleanup);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, new RegExp(`${file.replace(/[.]/g, "\\.")} is not a glossary, a guide page \\(\\.md\\) or a diagram image`));
  });
}

test("fails on raw HTML in a table cell, read as GFM", (t) => {
  const run = sync({ "docs/es/guides/beta.md": "# Beta\n\n| a | b |\n| --- | --- |\n| `x | <img src=x onerror=alert(1)> ` |\n" });
  t.after(run.cleanup);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /docs\/es\/guides\/beta\.md: line 5: raw HTML "<img src=x onerror=alert\(1\)>"/);
});

test("copies no images from a language folder and needs its guides/README.md", (t) => {
  const run = sync({
    "docs/es/guides/images/diagrams/0123456789ab.dark.png": "png",
    "docs/fr/glossary.md": '---\nlanguage: "Français"\n---\n',
    "docs/fr/guides/alpha.md": "# Alpha\n",
  });
  t.after(run.cleanup);
  assert.equal(run.status, 0, run.stderr);
  assert.ok(!run.exists("public/images/es"));
  assert.deepEqual(JSON.parse(run.read("src/generated/languages.json")).map(({ code }) => code), ["es"]);
  assert.ok(!run.exists("src/content/docs/fr"));
});
