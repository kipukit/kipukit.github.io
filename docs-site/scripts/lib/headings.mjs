import GithubSlugger from "github-slugger";

/**
 * The headings of a page body below its title (levels 2 to 6), with the
 * anchors Starlight gives them: github-slugger over the heading text, the
 * same slugger the engine's Guides tab ports. `line` is the heading's index
 * in `markdown.split("\n")`.
 */
export function headingsOf(markdown) {
  const slugger = new GithubSlugger();
  const found = [];
  let fence = null;
  markdown.split("\n").forEach((line, index) => {
    // A code block closes only with a fence of its own character, at least as
    // long as the one that opened it (CommonMark), so a ~~~ line inside a
    // ``` block is code.
    if (fence) {
      if (new RegExp(`^\\s*${fence[0] === "`" ? "`" : "~"}{${fence.length},}\\s*$`).test(line)) fence = null;
      return;
    }
    const open = line.match(/^\s*(`{3,}|~{3,})/);
    if (open) {
      fence = open[1];
      return;
    }
    const match = line.match(/^(#{2,6})\s+(.*?)\s*#*\s*$/);
    if (!match) return;
    const text = match[2].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replaceAll("`", "");
    found.push({ level: match[1].length, slug: slugger.slug(text), line: index });
  });
  return found;
}

/**
 * Adds to a translated page body the anchors of its English page, so a link
 * written with an English anchor (from an English page shown in this
 * language) lands on the same heading. This is the rule of the engine's
 * Guides tab (GuideLanguages.localized_anchor): a translation keeps the
 * headings of its English page, so the n-th heading of one is the n-th of the
 * other, as long as both pages have the same heading levels in the same
 * order. When they do not (a translation left behind by a changed English
 * page), the English anchors open the top of the page, as in the Guides tab.
 *
 * Each anchor is an empty `<div id="..." class="heading-alias">` before the
 * heading, written only for an English slug the translation does not have.
 */
export function addEnglishAnchors(translated, english) {
  const conflicts = [];
  const own = headingsOf(translated);
  const source = headingsOf(english);
  const ids = new Set(own.map(({ slug }) => slug));
  const alias = (slug) => `<div id="${slug.replace(/[^\p{L}\p{N}_-]/gu, "")}" class="heading-alias"></div>`;
  const lines = translated.split("\n");
  const sameShape = own.length === source.length && own.every((heading, index) => heading.level === source[index].level);
  if (sameShape) {
    for (let index = own.length - 1; index >= 0; index -= 1) {
      const slug = source[index].slug;
      if (!ids.has(slug)) lines.splice(own[index].line, 0, alias(slug), "");
      // The translation has this id on another heading (one left in English
      // at another place). The id stays with that heading, where the
      // translation's own links lead; an id cannot point to two headings.
      else if (own[index].slug !== slug) conflicts.push(slug);
    }
    return { body: lines.join("\n"), mapped: true, conflicts: conflicts.reverse() };
  }
  const top = [...new Set(source.map(({ slug }) => slug))].filter((slug) => !ids.has(slug)).map(alias);
  return { body: top.length ? `${top.join("\n")}\n\n${translated}` : translated, mapped: false, conflicts };
}
