import { createHash } from "node:crypto";

export const LANGUAGE = "[a-z]{2,3}(?:_[a-z0-9]{2,8})?";
const TRANSLATED_GUIDE = new RegExp(`^docs/(${LANGUAGE})/guides/(.+)$`);

export function isLanguageCode(name) {
  return new RegExp(`^${LANGUAGE}$`).test(name);
}

export function translatedGuide(repoPath) {
  const match = repoPath.match(TRANSLATED_GUIDE);
  return match ? { language: match[1], rest: match[2] } : null;
}

export function languageOf(repoPath) {
  return translatedGuide(repoPath)?.language ?? null;
}

export function languageTag(code) {
  const [language, ...subtags] = code.split("_");
  return [
    language,
    ...subtags.map((subtag) => {
      if (subtag.length === 4) return subtag[0].toUpperCase() + subtag.slice(1);
      if (subtag.length === 2) return subtag.toUpperCase();
      return subtag;
    }),
  ].join("-");
}

export function blobHash(content) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

export function outdatedAside(note, englishUrl) {
  const text = note.replace(/\s+/g, " ").trim().replace(/[[\]\\]/g, "\\$&");
  return `:::caution\n[${text}](${englishUrl})\n:::\n\n`;
}
