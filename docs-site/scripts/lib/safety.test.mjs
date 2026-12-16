import assert from "node:assert/strict";
import test from "node:test";
import { markdownProblems, safeLanguageLabel, unsafeTarget } from "./safety.mjs";

test("accepts code, comparisons and safe links", async () => {
  const page = [
    "Data lives under `res://content/<pack>/data/`, and 1 < 2 > 0.",
    "",
    "```html",
    "<script>alert(1)</script>",
    "```",
    "",
    "    <img src=x onerror=alert(1)>",
    "",
    "| `move <up\\|down>` | `EventActionMove` |",
    "",
    "[a](overworld.md#map) [b](https://x.y) [c](mailto:a@b.c) [d](/docs/) [e](#top) ![f](images/a.png) <https://x.y>",
    "",
    "[g]: ../contributing/README.md",
  ].join("\n");
  assert.deepEqual(await markdownProblems(page), []);
});

test("rejects raw HTML outside code", async () => {
  for (const html of ["<script>alert(1)</script>", '<img src=x onerror="alert(1)">', '<iframe src="https://x.y"></iframe>', "<style>body{}</style>", "<!-- note -->", "<a\nhref=x>a</a>", "text <b>bold</b>", ":::note[<b>x</b>]\n:::"]) {
    assert.notDeepEqual(await markdownProblems(`Intro.\n\n${html}\n`), [], html);
  }
  assert.match((await markdownProblems("a\n\n<script>alert(1)</script>"))[0], /^line 3: raw HTML/);
});

test("rejects links that are not http, https, mailto or relative", async () => {
  for (const link of ["[x](javascript:alert(1))", "[x](JavaScript:alert(1))", "[x](java&#115;cript:alert(1))", "[x](<javascript:alert(1)>)", "![x](data:image/svg+xml;base64,PHN2Zz4=)", "<javascript:alert(1)>", "[x][r]\n\n[r]: vbscript:msgbox(1)"]) {
    assert.notDeepEqual(await markdownProblems(`Intro.\n\n${link}\n`), [], link);
  }
  assert.equal(unsafeTarget("java\tscript:alert(1)"), true);
  assert.equal(unsafeTarget("https://x.y"), false);
  assert.equal(unsafeTarget("../a/b:c"), false);
});

test("a language name is letters and a few punctuation marks", () => {
  for (const label of ["Español", "Português (Brasil)", "中文", "ʻŌlelo Hawaiʻi", "Bahasa Indonesia"]) assert.ok(safeLanguageLabel(label), label);
  for (const label of ["Español <script>alert(1)</script>", "Español <b>x</b>", "a&amp;b", "x\"y", " Español", ""]) assert.ok(!safeLanguageLabel(label), label);
});

test("reads table cells the way the site renders them (GFM)", async () => {
  const table = (row) => `| a | b |\n| --- | --- |\n${row}\n`;
  for (const row of [
    "| `x | <img src=x onerror=alert(1)> ` |",
    "| `x | <script>alert(1)</script> ` |",
    "| ``x | <iframe src=https://x.y></iframe> `` |",
    "| `x | [l](javascript:alert(1)) ` |",
    "| a | b <b onclick=alert(1)>c</b> |",
  ]) {
    assert.notDeepEqual(await markdownProblems(table(row)), [], row);
  }
  assert.match((await markdownProblems(`Intro.\n\n${table("| `x | <img src=x onerror=alert(1)> ` |")}`))[0], /^line 5: raw HTML "<img src=x onerror=alert\(1\)>"/);
  assert.deepEqual(await markdownProblems(table("| `move <up\\|down>` | `EventActionMove` |")), []);
});

const visit = (nodes) => {
  return import("./safety.mjs").then(({ safetyVisitor }) => {
    const found = [];
    const visitor = safetyVisitor((message) => found.push(message));
    for (const node of nodes) visitor.raw(node, {});
    return found;
  });
};
const at = (line) => ({ start: { line } });

test("the sync allows no raw HTML at all, not even what looks like its own", async () => {
  for (const html of ['<div id="starlight__search" class="heading-alias"></div>', '<div class="mermaid-diagram"><pre class="mermaid-source"><code>graph TD</code></pre></div>']) {
    assert.notDeepEqual(await markdownProblems(`${html}\n`), [], html);
  }
});

test("the build allows the sync's anchors and diagram containers", async () => {
  assert.deepEqual(await visit([{ type: "raw", value: '<div id="pack-layout" class="heading-alias"></div>\n<div id="setup" class="heading-alias"></div>\n', position: at(1) }]), []);
  assert.deepEqual(await visit([{ type: "raw", value: '<div class="mermaid-diagram"><pre class="mermaid-source"><code>graph TD\n  A--&gt;B</code></pre></div>', position: at(1) }]), []);
  assert.equal((await visit([{ type: "raw", value: '<div id="x" class="heading-alias" onclick="alert(1)"></div>', position: at(1) }])).length, 1);
  assert.equal((await visit([{ type: "raw", value: '<div class="mermaid-diagram"><pre class="mermaid-source"><code><img src=x onerror=alert(1)></code></pre></div>', position: at(1) }])).length, 1);
});

test("in the build, a raw node without a position may only be Starlight's aside icon", async () => {
  const icon = (await import(new URL("components-internals/Icons.js", import.meta.resolve("@astrojs/starlight")).href)).Icons.information;
  const aside = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" class="starlight-aside__icon">${icon}</svg>`;
  assert.deepEqual(await visit([{ type: "raw", value: aside }]), []);
  assert.equal((await visit([{ type: "raw", value: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" class="starlight-aside__icon"><path d="M0"/></svg>' }])).length, 1);
  assert.equal((await visit([{ type: "raw", value: "<img src=x onerror=alert(1)>" }])).length, 1);
  assert.deepEqual(await visit([{ type: "raw", value: "<svg onload=alert(1)>", position: at(4) }]), ['line 4: raw HTML "<svg onload=alert(1)>"']);
  const { safetyVisitor } = await import("./safety.mjs");
  const found = [];
  safetyVisitor((message) => found.push(message)).element.visit({ type: "element", tagName: "img", properties: { src: "x", onError: "alert(1)" } }, {});
  assert.equal(found.length, 1);
});

test("reads directives as the site does, so a page cannot pass the sync and fail the build", async () => {
  for (const page of ["`x\n:::note\n<img src=x onerror=alert(1)>\n:::\n`\n", ":::note[<b>title</b>]\nx\n:::\n", ":::foo\n- <img src=x onerror=alert(1)>\n:::\n", "a :t[<i>x</i>] b\n"]) {
    assert.notDeepEqual(await markdownProblems(page), [], page);
  }
  assert.deepEqual(await markdownProblems(':::caution\nSafe [link](../a/) and "quotes" -- here.\n:::\n'), []);
});
