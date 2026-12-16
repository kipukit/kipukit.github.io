const files = import.meta.glob("../../landing/i18n/*.json");
const landingLocales = new Set(Object.keys(files).map((file) => file.match(/([\w-]+)\.json$/)![1]));

export function landingUrl(locale: string | undefined) {
  return locale && locale !== "en" && landingLocales.has(locale) ? `/${locale}/` : "/";
}
