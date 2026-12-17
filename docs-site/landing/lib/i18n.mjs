import { overEnglish } from "./merge.mjs";

export { maintained } from "./maintained.mjs";

const files = import.meta.glob("../i18n/*.json", { eager: true, import: "default" });
const raw = Object.fromEntries(Object.entries(files).map(([file, data]) => [file.match(/([\w-]+)\.json$/)[1], data]));

export const defaultLocale = "en";
export const strings = Object.fromEntries(Object.entries(raw).map(([locale, data]) => [locale, overEnglish(raw[defaultLocale], data)]));
export const locales = [defaultLocale, ...Object.keys(strings).filter((l) => l !== defaultLocale).sort()];
