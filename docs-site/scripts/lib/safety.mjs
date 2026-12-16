import { fromMarkdown } from "mdast-util-from-markdown";

// Raw HTML outside code: an opening or closing tag, a comment, a declaration
// or a processing instruction. `<pack>` inside backticks is code, not a tag.
const TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?=[\s/>])|<[!?]/g;
const SAFE_SCHEMES = new Set(["http", "https", "mailto"]);
const LINK_NODES = new Set(["link", "image", "definition"]);

/**
 * Whether a link or image target is unsafe: anything with a scheme other
 * than http, https or mailto (`javascript:`, `data:`, `vbscript:`...).
 * Browsers drop whitespace and control characters inside a scheme, so they
 * are dropped here too. Relative targets are safe.
 */
export function unsafeTarget(url) {
  const plain = String(url).replace(/[\u0000- \u007f-\u009f]/g, "").toLowerCase();
  const scheme = plain.match(/^([a-z][a-z0-9+.-]*):/)?.[1];
  return scheme !== undefined && !SAFE_SCHEMES.has(scheme);
}

/**
 * The problems that keep a Markdown page off the site: raw HTML outside
 * fenced and inline code, and link, image or reference targets that are not
 * http(s), mailto or relative. Each problem is `line N: what`.
 */
export function markdownProblems(markdown) {
  const tree = fromMarkdown(markdown);
  const problems = [];
  const code = [];
  (function visit(node) {
    if (node.type === "code" || node.type === "inlineCode") {
      code.push([node.position.start.offset, node.position.end.offset]);
      return;
    }
    if (LINK_NODES.has(node.type) && unsafeTarget(node.url)) {
      problems.push({ offset: node.position.start.offset, message: `link target ${JSON.stringify(node.url)} (only http, https, mailto and relative links)` });
    }
    for (const child of node.children ?? []) visit(child);
  })(tree);
  // A plain scan, not the parsed html nodes, so a tag the parser reads as
  // text (and another Markdown processor might not) is still caught.
  let text = markdown;
  for (const [start, end] of code) text = text.slice(0, start) + text.slice(start, end).replace(/[^\n]/g, " ") + text.slice(end);
  for (const match of text.matchAll(TAG)) {
    problems.push({ offset: match.index, message: `raw HTML ${JSON.stringify(markdown.slice(match.index, match.index + 40).split("\n")[0])}` });
  }
  return problems
    .sort((a, b) => a.offset - b.offset)
    .map(({ offset, message }) => `line ${markdown.slice(0, offset).split("\n").length}: ${message}`);
}

/** A language's name for the language menu: letters, marks, spaces and `.()'-` only. */
export function safeLanguageLabel(label) {
  return /^[\p{L}\p{M} .()'’-]+$/u.test(label) && label.trim() === label && label.length <= 60;
}
