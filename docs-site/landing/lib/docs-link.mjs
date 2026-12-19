import { languageTag } from "../../scripts/lib/language-code.mjs";

const guideLanguages = JSON.parse(process.env.LATEST_DOCS_LANGUAGES ?? "[]");

export function latestDocs(locale, section = "") {
  const translation = [locale, locale.split("_")[0]]
    .find((code) => code !== "en" && guideLanguages.includes(code));
  const path = translation ? `/docs/latest/${translation}/` : "/docs/latest/";
  return { href: path + section, hreflang: languageTag(translation ?? "en") };
}
