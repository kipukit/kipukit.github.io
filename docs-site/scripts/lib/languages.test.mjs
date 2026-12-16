import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { blobHash, isLanguageCode, languageOf, languageTag, outdatedAside } from "./languages.mjs";

test("recognises language folders", () => {
  assert.equal(languageOf("docs/es/guides/a.md"), "es");
  assert.equal(languageOf("docs/pt_br/guides/images/a.png"), "pt_br");
  assert.equal(languageOf("docs/guides/a.md"), null);
  assert.equal(languageOf("docs/es/glossary.md"), null);
  assert.deepEqual(["es", "pt_br", "fil", "guides", "contributing", "pt-BR", "e"].map(isLanguageCode), [true, true, true, false, false, false, false]);
});

test("turns a folder code into a BCP 47 tag", () => {
  assert.deepEqual(["es", "pt_br", "zh_hans", "es_419"].map(languageTag), ["es", "pt-BR", "zh-Hans", "es-419"]);
});

test("hashes a file the way git hash-object does", () => {
  for (const text of ["", "hola\n", "ñ é 🙂\r\nline"]) {
    assert.equal(blobHash(text), execFileSync("git", ["hash-object", "--stdin"], { input: text, encoding: "utf8" }).trim());
  }
});

test("writes the out-of-date note as a caution aside linking to the English page", () => {
  assert.equal(outdatedAside("Puede que esté\n desactualizada [ver].", "/docs/dev/guides/a/"), ":::caution\n[Puede que esté desactualizada \\[ver\\].](/docs/dev/guides/a/)\n:::\n\n");
});

test("escapes HTML in the out-of-date note", () => {
  assert.equal(outdatedAside("Vieja <img src=x onerror=alert(1)> & *ya*", "/a/"), ":::caution\n[Vieja &lt;img src=x onerror=alert(1)&gt; &amp; \\*ya\\*](/a/)\n:::\n\n");
});
