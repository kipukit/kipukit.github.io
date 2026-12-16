import path from "node:path";
import { translatedGuide } from "./languages.mjs";

const GITHUB = "https://github.com/kipukit/kipukit";
const IMAGE_FOLDERS = ["guides", "contributing"];
const BLOCK_START = /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|\||\[[^\]]+\]:)/;

/**
 * Rewrites the links of an engine Markdown file so they work on the site.
 *
 * @param {object} context
 * @param {string} context.base  Site base, e.g. `/docs/dev`.
 * @param {string} context.ref  Git ref for repository links.
 * @param {(repoPath: string) => boolean} context.isDirectory
 * @param {(repoPath: string) => boolean} context.exists
 * @param {Map<string, string>} context.classByPath  Repo path of a script to its class_name.
 * @param {(className: string) => string} context.classUrl
 * @param {string[]} context.warnings  Collects unresolved targets.
 * @param {boolean} [context.enginePublic]  When false, repository paths are shown as inline code instead of GitHub links.
 */
export function makeLinkRewriter(context) {
  const { base, ref, isDirectory, exists, classByPath, classUrl, warnings, enginePublic = false } = context;

  // The site path of a guide or contributing page under the version base,
  // without the language: docs/guides/a.md and docs/es/guides/a.md are both
  // `guides/a/`. Null for any other file.
  function pageSlug(repoPath) {
    const translated = translatedGuide(repoPath);
    const match = (translated ? `docs/guides/${translated.rest}` : repoPath).match(/^docs\/(guides|contributing)\/(.+)\.md$/);
    if (!match) {
      return null;
    }
    const [, section, stem] = match;
    return stem === "README" ? `${section}/` : `${section}/${stem}/`;
  }

  // A link between pages is relative, so it stays in the language of the
  // page that shows it: an English page shown under /es/ (Starlight's
  // fallback) links to the Spanish pages, as the engine's Guides tab does.
  function pageLink(fromFile, slug) {
    const from = pageSlug(fromFile);
    if (!from) {
      return `${base}/${slug}`;
    }
    const relative = path.posix.relative(`/${from}`, `/${slug}`);
    return relative === "" ? "./" : `${relative}/`;
  }

  function rewriteTarget(target, fromFile) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) {
      return target;
    }
    const hashIndex = target.indexOf("#");
    const rawPath = hashIndex < 0 ? target : target.slice(0, hashIndex);
    const hash = hashIndex < 0 ? "" : target.slice(hashIndex);
    const repoPath = rawPath.startsWith("/") ? rawPath.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), rawPath));

    const page = pageSlug(repoPath);
    if (page) {
      return pageLink(fromFile, page) + hash;
    }
    const image = repoPath.match(/^docs\/(guides|contributing)\/images\/(.+)$/);
    if (image && IMAGE_FOLDERS.includes(image[1])) {
      return `${base}/images/${image[1]}/${image[2]}`;
    }
    const className = classByPath.get(repoPath);
    if (className) {
      const url = classUrl(className);
      return url.startsWith(`${base}/`) ? pageLink(fromFile, url.slice(base.length + 1)) : url;
    }
    if (!exists(repoPath)) {
      warnings.push(`${fromFile}: link target not found in the repository: ${target}`);
    }
    if (!enginePublic) {
      return null;
    }
    const kind = isDirectory(repoPath) ? "tree" : "blob";
    return `${GITHUB}/${kind}/${ref}/${repoPath.replace(/\/$/, "")}${hash}`;
  }

  function plainText(text) {
    const trimmed = text.trim();
    if (/^`[^`]*`$/.test(trimmed)) {
      return trimmed;
    }
    return /^[\w./-]+$/.test(trimmed) && /[./]/.test(trimmed) ? `\`${trimmed}\`` : trimmed;
  }

  function rewriteBlock(block, fromFile) {
    return block
      .replace(/(`+[^`]*`+)|(!?)\[((?:[^\[\]`]|`[^`]*`)*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g, (whole, code, bang, text, target, title) => {
        if (code) {
          return whole;
        }
        const rewritten = rewriteTarget(target, fromFile);
        if (rewritten === null) {
          return bang ? whole : plainText(text);
        }
        return `${bang}[${text}](${rewritten}${title})`;
      })
      .replace(/^([ \t]{0,3}\[[^\]\n]+\]:[ \t]+)(\S+)/gm, (_, open, target) => `${open}${rewriteTarget(target, fromFile) ?? target}`);
  }

  return function rewrite(markdown, fromFile) {
    const out = [];
    let block = [];
    let fenced = false;
    const flush = () => {
      if (block.length > 0) {
        out.push(rewriteBlock(block.join("\n"), fromFile));
        block = [];
      }
    };
    for (const line of markdown.split("\n")) {
      if (/^\s*(```|~~~)/.test(line)) {
        flush();
        fenced = !fenced;
        out.push(line);
      } else if (fenced) {
        out.push(line);
      } else if (line.trim() === "") {
        flush();
        out.push(line);
      } else {
        if (BLOCK_START.test(line)) {
          flush();
        }
        block.push(line);
      }
    }
    flush();
    return out.join("\n");
  };
}

export function readerOrder(readme) {
  const order = [];
  for (const match of readme.matchAll(/^\s*\d+\.\s+\[[^\]]*\]\(([^)#\s]+\.md)(?:#[^)\s]*)?\)/gm)) {
    order.push(match[1].replace(/^\.\//, ""));
  }
  return order;
}

export function titleOf(markdown) {
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
    } else if (!fenced && /^# /.test(line)) {
      return line.slice(2).trim();
    }
  }
  return null;
}

export function dropTitle(markdown) {
  let fenced = false;
  const lines = markdown.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    if (/^\s*(```|~~~)/.test(lines[index])) {
      fenced = !fenced;
    } else if (!fenced && /^# /.test(lines[index])) {
      lines.splice(index, 1);
      break;
    }
  }
  return lines.join("\n").replace(/^\s+/, "");
}

const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export function frontmatterField(markdown, name) {
  const block = markdown.match(FRONTMATTER);
  const field = block?.[1].match(new RegExp(`^${name}:[ \\t]*(.+?)[ \\t]*$`, "m"));
  if (!field) return null;
  const raw = field[1];
  try {
    return (raw.startsWith('"') ? JSON.parse(raw) : raw.replace(/^'(.*)'$/, "$1")) || null;
  } catch {
    return raw;
  }
}

export function splitFrontmatter(markdown) {
  const match = markdown.match(FRONTMATTER);
  if (!match) return { description: null, body: markdown };
  return { description: frontmatterField(markdown, "description"), body: markdown.slice(match[0].length) };
}

export function firstParagraph(markdown, limit = 160) {
  let fenced = false;
  let lines = [];
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      lines = [];
    } else if (fenced) {
      continue;
    } else if (line.trim() === "") {
      if (lines.length > 0) break;
    } else if (/^\s*(#|!\[|\||>|[-*+]\s|\d+\.\s|<|\[[^\]]+\]:)/.test(line)) {
      if (lines.length > 0) break;
    } else {
      lines.push(line.trim());
    }
  }
  const text = lines
    .join(" ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  if (text.length <= limit) return text;
  const sentence = text.slice(0, limit).match(/^.*[.!?](?=\s)/);
  if (sentence && sentence[0].length >= 70) return sentence[0];
  const cut = text.slice(0, limit - 1).replace(/\s+\S*$/, "").replace(/[,;:]$/, "");
  return `${cut}\u2026`;
}
