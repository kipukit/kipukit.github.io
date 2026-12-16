import assert from "node:assert/strict";
import test from "node:test";
import { addEnglishAnchors, headingsOf } from "./headings.mjs";

const english = "Intro.\n\n## Pack layout\n\ntext\n\n### The `data` folder\n\n```\n## not a heading\n```\n\n## Pack layout\n";

test("reads the headings and their Starlight anchors", () => {
  assert.deepEqual(headingsOf(english), [
    { level: 2, slug: "pack-layout", line: 2 },
    { level: 3, slug: "the-data-folder", line: 6 },
    { level: 2, slug: "pack-layout-1", line: 12 },
  ]);
});

test("adds the English anchors by heading position", () => {
  const translated = "Intro.\n\n## Estructura de un pack\n\ntexto\n\n### La carpeta `data`\n\n## Otra vez\n";
  const { body, mapped } = addEnglishAnchors(translated, english);
  assert.equal(mapped, true);
  assert.equal(
    body,
    'Intro.\n\n<div id="pack-layout" class="heading-alias"></div>\n\n## Estructura de un pack\n\ntexto\n\n<div id="the-data-folder" class="heading-alias"></div>\n\n### La carpeta `data`\n\n<div id="pack-layout-1" class="heading-alias"></div>\n\n## Otra vez\n',
  );
});

test("puts the English anchors at the top when the headings no longer match", () => {
  const { body, mapped } = addEnglishAnchors("Intro.\n\n## Estructura\n", english);
  assert.equal(mapped, false);
  assert.ok(body.startsWith('<div id="pack-layout" class="heading-alias"></div>\n<div id="the-data-folder" class="heading-alias"></div>\n<div id="pack-layout-1" class="heading-alias"></div>\n\nIntro.'));
});

test("adds nothing when the anchors are the same", () => {
  assert.deepEqual(addEnglishAnchors("## Pack layout\n", "## Pack layout\n"), { body: "## Pack layout\n", mapped: true, conflicts: [] });
});

test("a fence closes only with its own character and length", () => {
  const page = "## One\n\n````md\n~~~\n## not a heading\n```\n## still code\n````\n\n## Two\n";
  assert.deepEqual(headingsOf(page).map(({ slug }) => slug), ["one", "two"]);
});

test("reports an English id that another translated heading already has", () => {
  const { body, conflicts } = addEnglishAnchors("## Inicio\n\n## Setup\n", "## Setup\n\n## Usage\n");
  assert.deepEqual(conflicts, ["setup"]);
  assert.ok(body.includes('<div id="usage" class="heading-alias"></div>\n\n## Setup'));
  assert.ok(!body.includes('id="setup"'));
});
