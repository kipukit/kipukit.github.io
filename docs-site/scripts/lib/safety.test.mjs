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

test("allows only the sync's own anchors and diagram containers as HTML", async () => {
  assert.deepEqual(await markdownProblems('<div id="pack-layout" class="heading-alias"></div>\n<div id="setup" class="heading-alias"></div>\n\n## Título\n'), []);
  assert.deepEqual(await markdownProblems('<div class="mermaid-diagram"><pre class="mermaid-source"><code>graph TD\n  A--&gt;B</code></pre></div>\n'), []);
  assert.notDeepEqual(await markdownProblems('<div id="x" class="heading-alias" onclick="alert(1)"></div>\n'), []);
  assert.notDeepEqual(await markdownProblems('<div class="mermaid-diagram"><pre class="mermaid-source"><code><img src=x onerror=alert(1)></code></pre></div>\n'), []);
});

test("in the build, only raw HTML from the page source counts", async () => {
  const { safetyVisitor } = await import("./safety.mjs");
  const found = [];
  const visitor = safetyVisitor((message) => found.push(message));
  visitor.raw({ type: "raw", value: '<svg viewBox="0 0 24 24"></svg>' }, {});
  assert.deepEqual(found, []);
  visitor.raw({ type: "raw", value: "<svg onload=alert(1)>", position: { start: { line: 4 } } }, {});
  assert.deepEqual(found, ['line 4: raw HTML "<svg onload=alert(1)>"']);
  visitor.element.visit({ type: "element", tagName: "img", properties: { src: "x", onError: "alert(1)" } }, {});
  assert.equal(found.length, 2);
});
