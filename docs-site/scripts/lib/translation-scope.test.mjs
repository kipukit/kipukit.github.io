import assert from "node:assert/strict";
import test from "node:test";
import { translationScope } from "./translation-scope.mjs";

test("a pull request that only changes language files is translation only", () => {
  const scope = translationScope(["docs-site/landing/i18n/fr.json", "docs-site/landing/i18n/pt-br.json"]);
  assert.equal(scope.kind, "only");
  assert.equal(scope.message, "Translation only: docs-site/landing/i18n/fr.json, docs-site/landing/i18n/pt-br.json.");
});

test("files outside the language files are listed", () => {
  const scope = translationScope(["docs-site/landing/i18n/fr.json", "css/kipukit.css", "docs-site/landing/i18n/en.json"]);
  assert.equal(scope.kind, "mixed");
  assert.deepEqual(scope.others, ["css/kipukit.css", "docs-site/landing/i18n/en.json"]);
});

test("English is the source, not a translation", () => {
  assert.equal(translationScope(["docs-site/landing/i18n/en.json", "README.md"]).kind, "none");
  assert.equal(translationScope([]).kind, "none");
});
