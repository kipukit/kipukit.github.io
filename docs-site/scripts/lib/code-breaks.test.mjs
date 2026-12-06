import assert from "node:assert/strict";
import test from "node:test";
import { splitAtWordBoundaries, withBreaks } from "./code-breaks.mjs";

test("splits camelCase, acronyms and separators", () => {
  assert.deepEqual(splitAtWordBoundaries("EventActionLookPlayer"), ["Event", "Action", "Look", "Player"]);
  assert.deepEqual(splitAtWordBoundaries("HTTPRequest"), ["HTTP", "Request"]);
  assert.deepEqual(splitAtWordBoundaries("EventActionZIndex"), ["Event", "Action", "ZIndex"]);
  assert.deepEqual(splitAtWordBoundaries("enter_tile_action"), ["enter_", "tile_", "action"]);
  assert.deepEqual(splitAtWordBoundaries("Array[EventAction]"), ["Array[", "Event", "Action]"]);
  assert.deepEqual(splitAtWordBoundaries("execute(actor, session)"), ["execute(", "actor, session)"]);
  assert.deepEqual(splitAtWordBoundaries("res://engine/core"), ["res://", "engine/", "core"]);
  assert.deepEqual(splitAtWordBoundaries("Vector2i"), ["Vector2i"]);
  assert.deepEqual(splitAtWordBoundaries("__init"), ["__init"]);
  assert.deepEqual(splitAtWordBoundaries("0.5"), ["0.5"]);
});

test("builds text and wbr nodes, or nothing without a break point", () => {
  assert.deepEqual(
    withBreaks("EventActionMove").map((node) => (node.type === "text" ? node.value : `<${node.tagName}>`)),
    ["Event", "<wbr>", "Action", "<wbr>", "Move"],
  );
  assert.equal(withBreaks("await"), null);
});
