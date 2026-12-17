import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { LANGUAGE, isLanguageCode, languageTag } from "./language-code.mjs";

export { LANGUAGE, isLanguageCode, languageTag };
const TRANSLATED_GUIDE = new RegExp(`^docs/(${LANGUAGE})/guides/(.+)$`);

/**
 * The language folders of an engine `docs/` folder that turn a language on:
 * a real folder (not a symbolic link) named by a language code, holding a
 * `guides/README.md`, the index the engine also requires.
 */
export function languageFolders(docsDir) {
  if (!fs.existsSync(docsDir)) return [];
  const real = (target, kind) => {
    try {
      const stat = fs.lstatSync(target);
      return kind === "dir" ? stat.isDirectory() : stat.isFile();
    } catch {
      return false;
    }
  };
  return fs
    .readdirSync(docsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && isLanguageCode(entry.name))
    .map((entry) => entry.name)
    .filter((code) => real(path.join(docsDir, code, "guides"), "dir") && real(path.join(docsDir, code, "guides", "README.md"), "file"))
    .sort();
}

export function translatedGuide(repoPath) {
  const match = repoPath.match(TRANSLATED_GUIDE);
  return match ? { language: match[1], rest: match[2] } : null;
}

export function languageOf(repoPath) {
  return translatedGuide(repoPath)?.language ?? null;
}

export function blobHash(content) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

export function outdatedAside(note, englishUrl) {
  const text = escapeHtml(note.replace(/\s+/g, " ").trim()).replace(/[[\]\\`*_]/g, "\\$&");
  return `:::caution\n[${text}](${englishUrl})\n:::\n\n`;
}

/** Escapes text for HTML, and for Markdown text, where an entity reads as its character. */
export function escapeHtml(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
