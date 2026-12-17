const files = import.meta.glob("../../landing/i18n/*.json");
const landingLocales = new Set(Object.keys(files).map((file) => file.match(/([\w-]+)\.json$/)![1]));

// The landing page and the docs spell a language the same way (es, pt_br), so
// a docs language opens its own landing page, or the one of its base
// language (pt_br → pt), or the English one.
export function landingUrl(locale: string | undefined) {
  if (!locale || locale === "en") return "/";
  const match = [locale, locale.split("_")[0]].find((code) => code !== "en" && landingLocales.has(code));
  return match ? `/${match}/` : "/";
}
