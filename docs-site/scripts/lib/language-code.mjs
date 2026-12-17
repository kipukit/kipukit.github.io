// Language codes shared by the docs and the landing page. A code is a folder
// or file name such as `es` or `pt_br`: lowercase, with `_` before a region or
// script, the same spelling the engine uses for docs/<lang>/.
export const LANGUAGE = "[a-z]{2,3}(?:_[a-z0-9]{2,8})?";

export function isLanguageCode(name) {
  return new RegExp(`^${LANGUAGE}$`).test(name);
}

/** The BCP 47 tag of a code, for `lang` and `hreflang`: `pt_br` → `pt-BR`. */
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
