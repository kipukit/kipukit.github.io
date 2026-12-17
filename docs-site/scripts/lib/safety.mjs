import { fileURLToPath } from "node:url";
import { markdownToHtml } from "satteri";

const SAFE_SCHEMES = new Set(["http", "https", "mailto"]);
// Properties (in hast's camelCase) that hold a URL a browser may load or follow.
const URL_PROPERTIES = ["href", "src", "srcSet", "action", "formAction", "poster", "cite", "data", "xLinkHref", "background", "longDesc", "useMap", "manifest", "ping"];
// The only raw HTML a built page may render is what the sync itself writes
// after checking the page: the English anchors of a translation
// (headings.mjs) and the Mermaid container (mermaid.mjs), whose source is
// escaped. The sync's own check allows none (see markdownProblems).
const SYNC_RAW = [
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

// Starlight's asides add their icon as raw HTML with no source position: the
// aside icon SVG around one of Starlight's built-in icons (a custom icon must
// be a built-in one, or Starlight throws). Exactly those strings are allowed
// without a position. If Starlight's icons cannot be read, none is, and a page
// with an aside fails the build rather than letting anything through.
const ASIDE_ICONS = await (async () => {
  try {
    const { Icons } = await import(new URL("components-internals/Icons.js", import.meta.resolve("@astrojs/starlight")).href);
    return new Set(Object.values(Icons).map((icon) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" class="starlight-aside__icon">${icon}</svg>`));
  } catch {
    return new Set();
  }
})();

const snippet = (text) => JSON.stringify(String(text).trim().slice(0, 60));

/**
 * A Sätteri hast plugin that records what a rendered page must not hold:
 * raw HTML (other than the sync's own anchors and diagram containers), any
 * `on*` event attribute, and URLs that are not http, https, mailto or
 * relative. It sees the page as rendered, GFM tables included, so it cannot
 * read a construct differently from the renderer.
 */
export function safetyVisitor(record, { allowSyncHtml = true } = {}) {
  const allowed = allowSyncHtml ? SYNC_RAW : [];
  const report = (message, node, ctx) => record(node.position ? `line ${node.position.start.line}: ${message}` : message, ctx);
  return {
    name: "kipukit-rendered-safety",
    options: { position: true },
    raw(node, ctx) {
      // Raw HTML written in the page has a source position; the only raw node
      // without one is Starlight's aside icon.
      const fine = node.position ? allowed.some((pattern) => pattern.test(node.value)) : ASIDE_ICONS.has(node.value);
      if (!fine) report(`raw HTML ${snippet(node.value)}`, node, ctx);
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

// The Markdown features the site renders with: Astro's defaults (GFM, smart
// punctuation) and Starlight's directives (asides), so a page reads the same
// to the sync as to the build.
export const SITE_FEATURES = { gfm: true, smartPunctuation: true, directive: true };

/**
 * The problems that keep a Markdown page off the site, found by rendering it
 * with the site's Markdown engine and features and checking the result with
 * safetyVisitor. No raw HTML at all is allowed here: the sync adds its
 * anchors and diagram containers after this check.
 */
export async function markdownProblems(markdown) {
  const problems = [];
  await markdownToHtml(markdown, {
    features: SITE_FEATURES,
    mdastPlugins: [keepDirectives],
    hastPlugins: [safetyVisitor((message) => problems.push(message), { allowSyncHtml: false })],
  });
  return problems;
}

// Without Starlight, Sätteri drops directives from the output. On the site,
// an aside or an unknown container keeps its content, and an unknown text or
// leaf directive shows as text, so here every directive keeps its content
// (label included) to be checked: never laxer than the site.
const keepDirectives = {
  name: "kipukit-keep-directives",
  containerDirective: (node) => ({ type: "paragraph", data: { hName: "div" }, children: [...node.children] }),
  leafDirective: (node) => ({ type: "paragraph", children: [...node.children] }),
  textDirective: (node) => ({ type: "emphasis", children: [...node.children] }),
};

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
