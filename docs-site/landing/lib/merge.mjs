/**
 * Lays a language's strings over the English ones, key by key: a string the
 * language does not have (a community translation that has not caught up
 * with a new English string) shows in English instead of breaking the page.
 * Only keys of English are kept, and a value of the wrong kind is ignored.
 */
export function overEnglish(english, value) {
  if (Array.isArray(english)) {
    return english.map((item, index) => (Array.isArray(value) && index in value ? overEnglish(item, value[index]) : item));
  }
  if (english && typeof english === "object") {
    const own = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return Object.fromEntries(Object.entries(english).map(([key, item]) => [key, key in own ? overEnglish(item, own[key]) : item]));
  }
  return typeof value === typeof english ? value : english;
}
