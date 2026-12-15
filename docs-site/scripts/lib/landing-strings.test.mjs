// Every landing/i18n/<locale>.json must have the same keys as en.json, with
// non-empty text, the same {placeholders}, and dialogue the sample script can quote.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const dir = new URL("../../landing/i18n/", import.meta.url);
const read = (name) => JSON.parse(fs.readFileSync(new URL(name, dir), "utf8"));
const en = read("en.json");
const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json"));

function leaves(value, path = "") {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, k) => leaves(item, `${path}[${k}]`));
  return Object.entries(value).flatMap(([key, item]) => leaves(item, path ? `${path}.${key}` : key));
}
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test("there is an English file, the default language", () => {
  assert.ok(files.includes("en.json"));
});

for (const file of files) {
  test(`${file} has the same strings as en.json`, () => {
    const strings = read(file);
    const expected = new Map(leaves(en));
    const actual = new Map(leaves(strings));
    assert.deepEqual([...actual.keys()], [...expected.keys()]);
    for (const [key, text] of actual) {
      assert.ok(text.trim(), `${file}: ${key} is empty`);
      assert.deepEqual(placeholders(text), placeholders(expected.get(key)), `${file}: ${key} placeholders`);
      assert.ok(!text.includes("—"), `${file}: ${key} has an em dash`);
    }
    for (const key of ["sayLuck", "sayTakeMap", "sayTakeMapOld", "sayTakeMapNew"]) {
      assert.ok(!/["\n\\]/.test(strings.demo[key]), `${file}: demo.${key} must fit in a KipuScript string`);
    }
    assert.notEqual(strings.demo.sayTakeMap, strings.demo.sayTakeMapOld, `${file}: the demo diff needs two different lines`);
  });
}
