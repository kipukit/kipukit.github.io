import assert from "node:assert/strict";
import test from "node:test";
import { dropTitle, firstParagraph, frontmatterField, makeLinkRewriter, readerOrder, splitFrontmatter, titleOf } from "./links.mjs";

function setup(enginePublic = true) {
  const warnings = [];
  const rewrite = makeLinkRewriter({
    base: "/docs/dev",
    ref: "main",
    isDirectory: (p) => p === "engine/core",
    exists: (p) => p !== "missing.md",
    classByPath: new Map([["engine/core/game.gd", "Game"]]),
    classUrl: (name) => `/docs/dev/reference/${name.toLowerCase()}/`,
    warnings,
    enginePublic,
  });
  return { rewrite, warnings };
}

test("rewrites guide, class, repository and image links", () => {
  const { rewrite } = setup();
  const source = [
    "[a](event_system.md#actors) [b](../contributing/README.md) [c](../../engine/core/game.gd)",
    "[d](../../engine/core) [e](../../content/x.tres) [f](images/a.png) [g](https://x.y) [h](#local)",
  ].join("\n");
  const out = rewrite(source, "docs/guides/composition.md");
  assert.equal(
    out,
    [
      "[a](../event_system/#actors) [b](../../contributing/) [c](../../reference/game/)",
      "[d](https://github.com/kipukit/kipukit/tree/main/engine/core) [e](https://github.com/kipukit/kipukit/blob/main/content/x.tres) [f](/docs/dev/images/guides/a.png) [g](https://x.y) [h](#local)",
    ].join("\n"),
  );
});

test("links between pages are relative, so they stay in the language that shows them", () => {
  const { rewrite, warnings } = setup();
  const source = [
    "[a](event_system.md#actores) [b](README.md) [c](../../../engine/core/game.gd) [d](../../contributing/conventions.md#names)",
    "[e](images/diagrams/x.png) [f](../../guides/images/tab.png) [g](../../../content/x.tres) [h](#local) [i](https://x.y)",
  ].join("\n");
  assert.equal(
    rewrite(source, "docs/pt_br/guides/credits.md"),
    [
      "[a](../event_system/#actores) [b](../) [c](../../reference/game/) [d](../../contributing/conventions/#names)",
      "[e](https://github.com/kipukit/kipukit/blob/main/docs/pt_br/guides/images/diagrams/x.png) [f](/docs/dev/images/guides/tab.png) [g](https://github.com/kipukit/kipukit/blob/main/content/x.tres) [h](#local) [i](https://x.y)",
    ].join("\n"),
  );
  assert.deepEqual(warnings, []);
});

test("links from an index page and to the same page", () => {
  const { rewrite } = setup();
  assert.equal(rewrite("[a](overworld.md) [b](README.md#x) [c](../contributing/README.md)", "docs/guides/README.md"), "[a](overworld/) [b](./#x) [c](../contributing/)");
  assert.equal(rewrite("[a](x.md#y)", "docs/es/guides/x.md"), "[a](./#y)");
});

test("renders repository paths as plain code while the engine is private", () => {
  const { rewrite } = setup(false);
  const source = [
    "[`engine/core`](../../engine/core) [content/x.tres](../../content/x.tres) [the folder](../../engine/core) [a](event_system.md) [c](../../engine/core/game.gd)",
    "[![shot](../../art/shot.png)](https://x.y)",
  ].join("\n");
  assert.equal(
    rewrite(source, "docs/guides/composition.md"),
    [
      "`engine/core` `content/x.tres` the folder [a](../event_system/) [c](../../reference/game/)",
      "[![shot](../../art/shot.png)](https://x.y)",
    ].join("\n"),
  );
});

test("leaves code untouched and warns on missing targets", () => {
  const { rewrite, warnings } = setup();
  const out = rewrite("`[a](b.md)`\n```\n[a](b.md)\n```\n[m](../../missing.md)", "docs/guides/x.md");
  assert.ok(out.startsWith("`[a](b.md)`\n```\n[a](b.md)\n```"));
  assert.equal(warnings.length, 1);
});

test("rewrites links whose text spans several lines of a paragraph", () => {
  const { rewrite } = setup(false);
  assert.equal(
    rewrite("see the [overworld\nguide](overworld.md)), and more", "docs/guides/event_system.md"),
    "see the [overworld\nguide](../overworld/)), and more",
  );
  assert.equal(
    rewrite("- see [the\n  guide](overworld.md#map-identity) and ![a\nshot](images/a.png)", "docs/guides/x.md"),
    "- see [the\n  guide](../overworld/#map-identity) and ![a\nshot](/docs/dev/images/guides/a.png)",
  );
  assert.equal(rewrite("[a\n\nb](overworld.md)", "docs/guides/x.md"), "[a\n\nb](overworld.md)");
});

test("leaves split links inside code untouched", () => {
  const { rewrite } = setup();
  const fenced = "```\nthe [overworld\nguide](overworld.md)\n```";
  assert.equal(rewrite(fenced, "docs/guides/x.md"), fenced);
  assert.equal(rewrite("`[overworld\nguide](overworld.md)`", "docs/guides/x.md"), "`[overworld\nguide](overworld.md)`");
  assert.equal(rewrite("`code\nspan` [a](overworld.md)", "docs/guides/x.md"), "`code\nspan` [a](../overworld/)");
});

test("keeps reference definitions working next to paragraph text", () => {
  const { rewrite } = setup();
  assert.equal(
    rewrite("See [the\nguide][g].\n[g]: overworld.md#top\n[h]: ../../engine/core", "docs/guides/x.md"),
    "See [the\nguide][g].\n[g]: ../overworld/#top\n[h]: https://github.com/kipukit/kipukit/tree/main/engine/core",
  );
});

test("reads the reading order, the title and drops the heading", () => {
  assert.deepEqual(readerOrder("1. [A](a.md): x\n2. [B](./b.md#h): y\n- [C](c.md)"), ["a.md", "b.md"]);
  assert.equal(titleOf("```\n# no\n```\n# Real `title`\ntext"), "Real `title`");
  assert.equal(dropTitle("# T\n\nbody"), "body");
});

test("splits the front matter and reads its description", () => {
  assert.deepEqual(splitFrontmatter('---\ndescription: "A page, with: colons."\n---\n\n# T\nbody'), {
    description: "A page, with: colons.",
    body: "\n# T\nbody",
  });
  assert.equal(splitFrontmatter("---\ndescription: plain text\n---\nbody").description, "plain text");
  assert.deepEqual(splitFrontmatter("# T\n\n---\nnot front matter\n---\n"), { description: null, body: "# T\n\n---\nnot front matter\n---\n" });
  assert.equal(splitFrontmatter("---\ntitle: x\n---\nbody").description, null);
});

test("reads any front matter field", () => {
  const page = '---\ndescription: "Una página."\nsource_hash: 92ec761d3184aee14d0ecc1b4fe0e1593432ad91\nlanguage: \'Español\'\n---\n# T';
  assert.equal(frontmatterField(page, "source_hash"), "92ec761d3184aee14d0ecc1b4fe0e1593432ad91");
  assert.equal(frontmatterField(page, "language"), "Español");
  assert.equal(frontmatterField(page, "outdated_note"), null);
  assert.equal(frontmatterField("# no front matter\nsource_hash: x", "source_hash"), null);
});

test("takes the first paragraph as a plain description", () => {
  assert.equal(firstParagraph("![img](a.png)\n\nSome `code`, a [link](x.md)\nand **bold** text.\n\nSecond."), "Some code, a link and bold text.");
  assert.equal(firstParagraph("```\nx\n```\n\n- list\n\nReal one."), "Real one.");
  assert.equal(firstParagraph("# only a heading"), null);
  const long = `${"word ".repeat(50)}end.`;
  const cut = firstParagraph(long);
  assert.ok(cut.length <= 160 && cut.endsWith("\u2026"));
  assert.equal(firstParagraph(`${"a".repeat(80)}. Next sentence goes on and on ${"b ".repeat(40)}`), `${"a".repeat(80)}.`);
});
