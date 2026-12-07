import assert from "node:assert/strict";
import test from "node:test";
import { EVENT_LANGUAGE, eventGrammar } from "./event-grammar.mjs";

const words = { reserved: ["if", "else", "end"], commands: ["say", "set_flag", "set_flag_now", "gd"], conditions: ["flag", "local_flag"] };

test("builds keyword rules from the compiler keywords, longest first", () => {
  const grammar = eventGrammar(words);
  assert.equal(grammar.name, EVENT_LANGUAGE);
  const sources = grammar.patterns.map((pattern) => pattern.match ?? pattern.include);
  assert.ok(sources.includes("^\\s*(set_flag_now|set_flag|say|gd)\\b"));
  assert.ok(sources.includes("^\\s*(if)\\s+(?:(not)\\s+)?(local_flag|flag)\\b"));
});

test("keeps the generic rules when the engine has no compiler", () => {
  const grammar = eventGrammar(null);
  assert.ok(grammar.patterns.some((pattern) => pattern.include === "#string"));
  assert.ok(!grammar.patterns.some((pattern) => pattern.captures?.[1]?.name === "entity.name.function.kipuscript"));
});
