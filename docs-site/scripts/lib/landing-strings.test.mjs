import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { overEnglish } from "../../landing/lib/merge.mjs";
import { maintained } from "../../landing/lib/maintained.mjs";
import { isLanguageCode } from "./language-code.mjs";

// The Translations workflow runs this file from the base branch against the
// language files of a pull request, given in LANDING_I18N_DIR.
const dir = process.env.LANDING_I18N_DIR ? path.resolve(process.env.LANDING_I18N_DIR) : fileURLToPath(new URL("../../landing/i18n/", import.meta.url));
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
const en = read("en.json");
// The English text that decides where < or > may appear is the en.json of
// the checkout that runs this test: in the Translations workflow, main's, so
// a pull request cannot allow them by editing its own en.json.
// LANDING_TRUSTED_EN points elsewhere for the tests of this rule.
const trustedFile = process.env.LANDING_TRUSTED_EN ?? fileURLToPath(new URL("../../landing/i18n/en.json", import.meta.url));
const trustedEnglish = new Map(leaves(JSON.parse(fs.readFileSync(trustedFile, "utf8"))));
const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json"));

function leaves(value, at = "") {
  if (typeof value === "string") return [[at, value]];
  if (Array.isArray(value)) return value.flatMap((item, k) => leaves(item, `${at}[${k}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => leaves(item, at ? `${at}.${key}` : key));
  return [[at, value]];
}
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
const englishKeys = leaves(en).map(([key]) => key);

test("there is an English file, the default language", () => {
  assert.ok(files.includes("en.json"));
});

test("every file is named by a language code, as the guides are (es, pt_br)", () => {
  for (const file of files) assert.ok(isLanguageCode(file.slice(0, -".json".length)), `${file}: use a lowercase code with _ before a region, such as pt_br.json`);
});

test("every maintained language has a file", () => {
  for (const locale of maintained) assert.ok(files.includes(`${locale}.json`), `${locale}.json is missing`);
});

test("every maintained language has every key of en.json, in the same order", () => {
  for (const locale of maintained.filter((l) => files.includes(`${l}.json`))) {
    assert.deepEqual(leaves(read(`${locale}.json`)).map(([key]) => key), englishKeys, `${locale}.json`);
  }
});

test("a community language may miss keys (they show in English) but has no others", () => {
  for (const file of files.filter((name) => !maintained.includes(name.slice(0, -".json".length)))) {
    const keys = leaves(read(file)).map(([key]) => key);
    assert.deepEqual(keys.filter((key) => !englishKeys.includes(key)), [], `${file} has keys that en.json does not have`);
    const missing = englishKeys.filter((key) => !keys.includes(key));
    if (missing.length) {
      const names = missing.map((key) => (/^[\w.[\]]+$/.test(key) ? key : JSON.stringify(key).replace(/:(?=:)/g, ": ")));
      const warning = `::warning title=${file} is missing strings::${file} has no ${names.join(", ")}: the page shows them in English until they are translated.`;
      // The Translations workflow turns workflow commands off while this
      // test runs on a pull request's files, and prints this file after.
      if (process.env.LANDING_WARNINGS) fs.appendFileSync(process.env.LANDING_WARNINGS, `${warning}\n`);
      else console.log(warning);
    }
  }
});

for (const file of files) {
  test(`${file} has complete strings with the placeholders of en.json`, () => {
    const strings = read(file);
    const expected = new Map(leaves(en));
    for (const [key, text] of leaves(strings)) {
      assert.ok(expected.has(key), `${file}: ${key} is not in en.json`);
      assert.equal(typeof text, "string", `${file}: ${key} must be text`);
      assert.ok(text.trim(), `${file}: ${key} is empty`);
      assert.deepEqual(placeholders(text), placeholders(expected.get(key)), `${file}: ${key} must keep the {placeholders} of en.json`);
      assert.ok(!text.includes("—"), `${file}: ${key} has an em dash`);
      for (const char of ["<", ">"]) {
        assert.ok(!text.includes(char) || (trustedEnglish.get(key) ?? "").includes(char), `${file}: ${key} has ${char}, which the same string of main's en.json does not have; the page does not take HTML`);
      }
    }
    const merged = overEnglish(en, strings);
    for (const key of ["sayLuck", "sayTakeMap", "sayTakeMapOld", "sayTakeMapNew"]) {
      assert.ok(!/["\n\\]/.test(merged.demo[key]), `${file}: demo.${key} must fit in a KipuScript string`);
    }
    assert.notEqual(merged.demo.sayTakeMap, merged.demo.sayTakeMapOld, `${file}: the demo diff needs two different lines`);
  });
}

test("a language is laid over English key by key", () => {
  const english = { a: "A", b: { c: "C", d: "D" }, rows: [{ x: "1" }, { x: "2" }] };
  assert.deepEqual(overEnglish(english, { a: "a", b: { d: "d" }, rows: [{ x: "uno" }], extra: "x" }), { a: "a", b: { c: "C", d: "d" }, rows: [{ x: "uno" }, { x: "2" }] });
  assert.deepEqual(overEnglish(english, { b: "not an object", a: 3 }), english);
});
