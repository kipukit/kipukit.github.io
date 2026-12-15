// The landing copy: one JSON file per language in landing/i18n/.
const files = import.meta.glob("../i18n/*.json", { eager: true, import: "default" });

export const strings = Object.fromEntries(
  Object.entries(files).map(([file, data]) => [file.match(/([\w-]+)\.json$/)[1], data]),
);
export const defaultLocale = "en";
export const locales = [defaultLocale, ...Object.keys(strings).filter((l) => l !== defaultLocale).sort()];
