import { execFileSync } from "node:child_process";
import { LANGUAGE } from "./language-code.mjs";

const LANDING_FILE = new RegExp(`^docs-site/landing/i18n/(${LANGUAGE})\\.json$`);

export function translationScope(paths) {
  const languages = new Map();
  const others = [];
  for (const file of new Set(paths)) {
    const language = file.match(LANDING_FILE)?.[1];
    if (language && language !== "en") {
      languages.set(language, [...(languages.get(language) ?? []), file]);
    } else {
      others.push(file);
    }
  }
  const names = [...languages.keys()].sort().map((language) => `docs-site/landing/i18n/${language}.json`);
  if (languages.size === 0) {
    return { kind: "none", message: "No landing translation changed.", others };
  }
  if (others.length === 0) {
    return { kind: "only", message: `Translation only: ${names.join(", ")}.`, others };
  }
  return { kind: "mixed", message: `This pull request changes ${names.join(", ")} and ${others.length} file(s) outside the language files.`, others };
}

/**
 * The paths a branch changes since `base`, both sides of a rename: with
 * rename detection on, `git mv css/kipukit.css docs-site/landing/i18n/fr.json`
 * would list only the new path and look like a translation.
 */
export function changedSince(base, cwd = process.cwd()) {
  return execFileSync("git", ["diff", "--no-renames", "--name-only", "-z", `${base}...HEAD`], { cwd, encoding: "utf8" }).split("\0").filter(Boolean);
}

/** The paths of a pull request from the GitHub API's list of its files, both sides of a rename. */
export function changedInPull(files) {
  return files.flatMap((file) => [file.filename, ...(file.previous_filename ? [file.previous_filename] : [])]);
}

/** A path as it can be printed in a workflow log: no line breaks and no `::` that could read as a workflow command. */
export function shown(file) {
  const text = /^[\w./@+ -]+$/.test(file) ? file : JSON.stringify(file);
  return text.replace(/:(?=:)/g, ": ");
}

const LANDING_AREA = "docs-site/landing/i18n/";
const DOCS_AREA = new RegExp(`^(?:docs|docs-site/src/content/docs)/${LANGUAGE}/`);
const DIAGRAM = /\/images\/diagrams\/[0-9a-f]+\.(?:dark|light)\.png$/;

/**
 * The paths of a pull request that are in a language area but are not what
 * the area holds: the landing folder takes only `<code>.json` files; a docs
 * language folder takes only `.md` pages (never `.mdx`, which runs code) and
 * the engine's diagram images.
 */
export function languageAreaProblems(paths) {
  const problems = [];
  for (const file of new Set(paths)) {
    if (file.startsWith(LANDING_AREA) && !LANDING_FILE.test(file)) {
      problems.push(`${file}: the landing language folder takes only <code>.json files, such as fr.json or pt_br.json`);
    } else if (DOCS_AREA.test(file) && !file.endsWith(".md") && !DIAGRAM.test(file)) {
      problems.push(`${file}: a docs language folder takes only .md pages (never .mdx)`);
    }
  }
  return problems;
}
