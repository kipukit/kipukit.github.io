import assert from "node:assert/strict";
import test from "node:test";
import { ReferenceBuilder } from "./reference.mjs";

function render(enginePublic) {
  const builder = new ReferenceBuilder({
    classes: new Map(),
    sources: new Map([["Game", "engine/core/game.gd"]]),
    builtinChains: new Map(),
    base: "/docs/dev",
    ref: "main",
    tutorialUrl: () => null,
    enginePublic,
  });
  const model = { name: "Game", inherits: "", brief: "", description: "", tutorials: [], properties: [], methods: [], signals: [], constants: [], enums: [] };
  return builder.renderClass(model).markdown;
}

test("shows the source path as plain code while the engine is private", () => {
  const markdown = render(false);
  assert.ok(markdown.includes("**Source:** `engine/core/game.gd`"));
  assert.ok(!markdown.includes("github.com"));
});

test("links the source path to GitHub once the engine is public", () => {
  assert.ok(render(true).includes("**Source:** [`engine/core/game.gd`](https://github.com/kipukit/kipukit/blob/main/engine/core/game.gd)"));
});
