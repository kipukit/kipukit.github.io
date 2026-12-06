import assert from "node:assert/strict";
import test from "node:test";
import { bbcodeToMarkdown } from "./bbcode.mjs";

const resolver = {
  current: "Foo",
  hasClass: (name) => ["Foo", "Bar"].includes(name),
  classUrl: (name) => `/r/${name.toLowerCase()}/`,
  locate: (cls, kind, name) => (name === "size" ? { cls: "Foo", anchor: "size" } : null),
};

test("converts inline tags and references", () => {
  const out = bbcodeToMarkdown("A [b]bold[/b] [code]x[/code] [Bar] [member size] [param n] [method Node.get_tree] [Node]", resolver);
  assert.equal(
    out,
    "A **bold** `x` [`Bar`](/r/bar/) [`size`](/r/foo/#size) `n` [`Node.get_tree`](https://docs.godotengine.org/en/stable/classes/class_node.html#class-node-method-get-tree) [`Node`](https://docs.godotengine.org/en/stable/classes/class_node.html)",
  );
});

test("keeps code blocks, splits paragraphs and keeps unknown brackets literal", () => {
  const out = bbcodeToMarkdown("First.  Second [amount].\n[codeblock]\nvar a = 1\n[/codeblock]", resolver);
  assert.equal(out, "First.\n\nSecond \\[amount].\n\n```gdscript\nvar a = 1\n```");
});
