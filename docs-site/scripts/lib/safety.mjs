import { fileURLToPath } from "node:url";
import { markdownToHtml } from "satteri";

const SAFE_SCHEMES = new Set(["http", "https", "mailto"]);
// Properties (in hast's camelCase) that hold a URL a browser may load or follow.
const URL_PROPERTIES = ["href", "src", "srcSet", "action", "formAction", "poster", "cite", "data", "xLinkHref", "background", "longDesc", "useMap", "manifest", "ping"];
// The only raw HTML a page may render is what the sync itself writes: the
// English anchors of a translation (headings.mjs) and the Mermaid container
// (mermaid.mjs), whose source is escaped.
const ALLOWED_RAW = [
  /^(?:<div id="[\p{L}\p{N}_-]+" class="heading-alias"><\/div>\s*)+$/u,
  /^<div class="mermaid-diagram"><pre class="mermaid-source"><code>[^<>]*<\/code><\/pre><\/div>\s*$/,
];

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

const snippet = (text) => JSON.stringify(String(text).trim().slice(0, 60));

/**
 * A Sätteri hast plugin that records what a rendered page must not hold:
 * raw HTML (other than the sync's own anchors and diagram containers), any
 * `on*` event attribute, and URLs that are not http, https, mailto or
 * relative. It sees the page as rendered, GFM tables included, so it cannot
 * read a construct differently from the renderer.
 */
export function safetyVisitor(record) {
  const report = (message, node, ctx) => record(node.position ? `line ${node.position.start.line}: ${message}` : message, ctx);
  return {
    name: "kipukit-rendered-safety",
    options: { position: true },
    raw(node, ctx) {
      // Raw HTML written in the page has a source position. Raw nodes without
      // one are added by the site's own plugins, such as the icons of
      // Starlight's asides.
      if (node.position && !ALLOWED_RAW.some((pattern) => pattern.test(node.value))) report(`raw HTML ${snippet(node.value)}`, node, ctx);
    },
    element: {
      filter: [],
      visit(node, ctx) {
        for (const [key, value] of Object.entries(node.properties ?? {})) {
          if (/^on/i.test(key)) report(`<${node.tagName}> has the event attribute ${key}`, node, ctx);
          if (URL_PROPERTIES.includes(key)) {
            for (const url of Array.isArray(value) ? value : [value]) {
              if (unsafeTarget(url)) report(`link target ${snippet(url)} in <${node.tagName} ${key}> (only http, https, mailto and relative links)`, node, ctx);
            }
          }
        }
      },
    },
  };
}

/**
 * The problems that keep a Markdown page off the site, found by rendering it
 * with the site's Markdown engine (Sätteri, with GFM) and checking the
 * result with safetyVisitor.
 */
export async function markdownProblems(markdown) {
  const problems = [];
  await markdownToHtml(markdown, { features: { gfm: true }, hastPlugins: [safetyVisitor((message) => problems.push(message))] });
  return problems;
}

/**
 * The same check inside the site build (astro.config.mjs): the build fails on
 * any guide or contributing page, English or translated, that renders unsafe
 * HTML. The class reference pages are left out: the sync writes them from the
 * engine's code, with HTML of its own.
 */
export const renderedSafety = {
  ...safetyVisitor((message, ctx) => {
    ctx.data.kipukitUnsafe ??= [];
    ctx.data.kipukitUnsafe.push(message);
  }),
  after(root, ctx) {
    const file = ctx.fileURL ? fileURLToPath(ctx.fileURL) : "a Markdown page";
    if (ctx.data.kipukitUnsafe?.length && !/[\\/]src[\\/]content[\\/]docs[\\/]reference[\\/]/.test(file)) {
      throw new Error(`${file} renders unsafe HTML:\n  ${ctx.data.kipukitUnsafe.join("\n  ")}`);
    }
  },
};

/** A language's name for the language menu: letters, marks, spaces and `.()'-` only. */
export function safeLanguageLabel(label) {
  return /^[\p{L}\p{M} .()'’-]+$/u.test(label) && label.trim() === label && label.length <= 60;
}
