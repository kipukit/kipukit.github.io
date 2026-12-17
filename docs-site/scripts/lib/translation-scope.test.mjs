import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { changedInPull, changedSince, shown, translationScope } from "./translation-scope.mjs";

test("a pull request that only changes language files is translation only", () => {
  const scope = translationScope(["docs-site/landing/i18n/fr.json", "docs-site/landing/i18n/pt_br.json"]);
  assert.equal(scope.kind, "only");
  assert.equal(scope.message, "Translation only: docs-site/landing/i18n/fr.json, docs-site/landing/i18n/pt_br.json.");
});

test("files outside the language files are listed", () => {
  const scope = translationScope(["docs-site/landing/i18n/fr.json", "css/kipukit.css", "docs-site/landing/i18n/en.json", "docs-site/landing/i18n/pt-BR.json"]);
  assert.equal(scope.kind, "mixed");
  assert.deepEqual(scope.others, ["css/kipukit.css", "docs-site/landing/i18n/en.json", "docs-site/landing/i18n/pt-BR.json"]);
});

test("English is the source, not a translation", () => {
  assert.equal(translationScope(["docs-site/landing/i18n/en.json", "README.md"]).kind, "none");
  assert.equal(translationScope([]).kind, "none");
});

test("a file renamed into a language file is not translation only", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "kipukit-scope-"));
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "test");
  fs.mkdirSync(path.join(repo, "css"));
  fs.mkdirSync(path.join(repo, "docs-site/landing/i18n"), { recursive: true });
  fs.writeFileSync(path.join(repo, "css/kipukit.css"), "body { color: red; }\n".repeat(20));
  git("add", ".");
  git("commit", "-q", "-m", "base");
  git("checkout", "-q", "-b", "pr");
  git("mv", "css/kipukit.css", "docs-site/landing/i18n/fr.json");
  git("commit", "-q", "-m", "rename");
  const changed = changedSince("main", repo);
  fs.rmSync(repo, { recursive: true, force: true });
  assert.deepEqual(changed.sort(), ["css/kipukit.css", "docs-site/landing/i18n/fr.json"]);
  assert.equal(translationScope(changed).kind, "mixed");
});

test("a rename in the API's list of files counts both paths", () => {
  const files = [{ filename: "docs-site/landing/i18n/fr.json", status: "renamed", previous_filename: "css/kipukit.css" }];
  assert.deepEqual(changedInPull(files), ["docs-site/landing/i18n/fr.json", "css/kipukit.css"]);
  assert.equal(translationScope(changedInPull(files)).kind, "mixed");
});

test("prints any path safely in a workflow log", () => {
  assert.equal(shown("css/kipukit.css"), "css/kipukit.css");
  assert.equal(shown("a\n::notice title=Translation only::x"), '"a\\n: :notice title=Translation only: :x"');
  assert.equal(shown("e:::f"), '"e: : :f"');
});

test("a language folder takes only its own type of file", async () => {
  const { languageAreaProblems } = await import("./translation-scope.mjs");
  assert.deepEqual(languageAreaProblems(["docs-site/landing/i18n/fr.json", "docs-site/landing/i18n/pt_br.json", "docs/es/guides/a.md", "docs/es/guides/images/diagrams/0a1b.dark.png", "css/kipukit.css"]), []);
  for (const file of [
    "docs-site/landing/i18n/fr.js",
    "docs-site/landing/i18n/fr.json.html",
    "docs-site/landing/i18n/fr/index.json",
    "docs-site/landing/i18n/pt-BR.json",
    "docs-site/landing/i18n/.fr.json",
    "docs/es/guides/a.mdx",
    "docs/es/guides/images/evil.svg",
    "docs-site/src/content/docs/es/guides/a.mdx",
  ]) {
    assert.equal(languageAreaProblems([file]).length, 1, file);
  }
});
