import assert from "node:assert/strict";
import test from "node:test";
import { dropTitle, makeLinkRewriter, readerOrder, titleOf } from "./links.mjs";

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
