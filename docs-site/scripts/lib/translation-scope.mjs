const LANDING_FILE = /^docs-site\/landing\/i18n\/([\w-]+)\.json$/;

export function translationScope(paths) {
  const languages = new Map();
  const others = [];
  for (const file of paths) {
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
