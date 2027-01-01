import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// Runs landing-strings.test.mjs on a folder of language files, the way the
// Translations workflow runs it on a pull request.
const guard = fileURLToPath(new URL("./landing-strings.test.mjs", import.meta.url));
const i18n = fileURLToPath(new URL("../../landing/i18n/", import.meta.url));
const en = JSON.parse(fs.readFileSync(path.join(i18n, "en.json"), "utf8"));

function check(extra, trustedEnglish = null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kipukit-landing-"));
  for (const name of fs.readdirSync(i18n)) fs.copyFileSync(path.join(i18n, name), path.join(dir, name));
  for (const [name, data] of Object.entries(extra)) fs.writeFileSync(path.join(dir, name), JSON.stringify(data));
  const env = { ...process.env, LANDING_I18N_DIR: path.join(dir, "i18n") };
  fs.mkdirSync(env.LANDING_I18N_DIR);
  for (const name of fs.readdirSync(dir).filter((name) => name.endsWith(".json"))) fs.renameSync(path.join(dir, name), path.join(env.LANDING_I18N_DIR, name));
  if (trustedEnglish) {
    env.LANDING_TRUSTED_EN = path.join(dir, "trusted-en.json");
    fs.writeFileSync(env.LANDING_TRUSTED_EN, JSON.stringify(trustedEnglish));
  }
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ["--test", "--test-reporter=tap", guard], { env, encoding: "utf8" });
  fs.rmSync(dir, { recursive: true, force: true });
  return result;
}
const copy = (change) => {
  const data = structuredClone(en);
  change(data);
  return data;
};

for (const [what, change] of [
  ["an image tag", (d) => (d.ui.fieldName = "<img src=x onerror=alert(1)>")],
  ["a script tag", (d) => (d.home.hero.title = "Hola <script>alert(1)</script>")],
  ["a closing >", (d) => (d.ui.collision = "a > b")],
]) {
  test(`rejects a landing string with ${what}`, () => {
    const result = check({ "fr.json": copy(change) });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /has [<>], which the same string of main's en\.json does not have/);
  });
}

test("allows < or > only where main's English text has it", () => {
  const withArrow = copy((d) => (d.ui.collision = "Collision -> on"));
  // The pull request's own en.json does not count.
  let result = check({ "en.json": withArrow, "fr.json": copy((d) => (d.ui.collision = "Collision -> activée")) });
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /ui\.collision has >, which the same string of main's en\.json does not have/);
  result = check({ "en.json": copy((d) => (d.ui.fieldName = "Name <x>")), "fr.json": copy((d) => (d.ui.fieldName = "<img src=x onerror=alert(1)>")) });
  assert.notEqual(result.status, 0);
  // The en.json of the checkout that runs the test does.
  assert.equal(check({ "en.json": withArrow, "fr.json": copy((d) => (d.ui.collision = "Collision -> activée")) }, withArrow).status, 0);
  result = check({ "en.json": withArrow, "fr.json": copy((d) => (d.ui.collision = "Collision <- activée")) }, withArrow);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /ui\.collision has </);
});

test("a community language may miss keys, with a warning", () => {
  const result = check({ "fr.json": copy((d) => delete d.ui.fieldName) });
  assert.equal(result.status, 0, result.stdout);
  assert.match(result.stdout, /::warning title=fr\.json is missing strings::.*ui\.fieldName/);
});

test("a maintained language may not miss keys", () => {
  const result = check({ "es.json": copy((d) => delete d.ui.fieldName) });
  assert.notEqual(result.status, 0);
});

test("rejects extra keys and changed placeholders", () => {
  assert.notEqual(check({ "fr.json": copy((d) => (d.ui.extra = "x")) }).status, 0);
  assert.notEqual(check({ "fr.json": copy((d) => (d.ui.speciesCount = "{n} espèces")) }).status, 0);
});

test("rejects a file name the docs would spell differently", () => {
  assert.notEqual(check({ "pt-BR.json": en }).status, 0);
});
