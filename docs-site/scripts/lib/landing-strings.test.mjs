import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { maintained } from "../../landing/lib/maintained.mjs";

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

test("every maintained language has a file", () => {
  for (const locale of maintained) assert.ok(files.includes(`${locale}.json`), `${locale}.json is missing`);
});

test("every locale file has the same keys in the same order", () => {
  const keys = Object.fromEntries(files.map((file) => [file, leaves(read(file)).map(([key]) => key)]));
  const all = [...new Set(Object.values(keys).flat())];
  for (const file of files) {
    assert.deepEqual(all.filter((key) => !keys[file].includes(key)), [], `${file} is missing keys`);
  }
  for (const file of files) {
    assert.deepEqual(keys[file], keys["en.json"], `${file} has its keys in a different order from en.json`);
  }
});

for (const file of files) {
  test(`${file} has complete strings with the placeholders of en.json`, () => {
    const strings = read(file);
    const expected = new Map(leaves(en));
    const actual = new Map(leaves(strings));
    for (const [key, text] of actual) {
      assert.ok(expected.has(key), `${file}: ${key} is not in en.json`);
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
