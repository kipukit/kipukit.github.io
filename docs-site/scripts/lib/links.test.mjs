import assert from "node:assert/strict";
import test from "node:test";
import { dropTitle, firstParagraph, makeLinkRewriter, readerOrder, splitFrontmatter, titleOf } from "./links.mjs";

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
      "[a](/docs/dev/guides/event_system/#actors) [b](/docs/dev/contributing/) [c](/docs/dev/reference/game/)",
      "[d](https://github.com/kipukit/kipukit/tree/main/engine/core) [e](https://github.com/kipukit/kipukit/blob/main/content/x.tres) [f](/docs/dev/images/guides/a.png) [g](https://x.y) [h](#local)",
    ].join("\n"),
  );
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
      "`engine/core` `content/x.tres` the folder [a](/docs/dev/guides/event_system/) [c](/docs/dev/reference/game/)",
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

test("takes the first paragraph as a plain description", () => {
  assert.equal(firstParagraph("![img](a.png)\n\nSome `code`, a [link](x.md)\nand **bold** text.\n\nSecond."), "Some code, a link and bold text.");
  assert.equal(firstParagraph("```\nx\n```\n\n- list\n\nReal one."), "Real one.");
  assert.equal(firstParagraph("# only a heading"), null);
  const long = `${"word ".repeat(50)}end.`;
  const cut = firstParagraph(long);
  assert.ok(cut.length <= 160 && cut.endsWith("\u2026"));
  assert.equal(firstParagraph(`${"a".repeat(80)}. Next sentence goes on and on ${"b ".repeat(40)}`), `${"a".repeat(80)}.`);
});
