const GODOT_DOCS = "https://docs.godotengine.org/en/stable/classes";

const MEMBER_KINDS = new Set(["member", "method", "signal", "constant", "enum", "theme_item", "annotation"]);
const GODOT_ANCHOR_KINDS = { member: "property", method: "method", signal: "signal", constant: "constant", enum: "enum", theme_item: "theme-item", annotation: "annotation" };

/**
 * @typedef {object} Resolver
 * @property {(name: string) => boolean} hasClass  True when the class has a page in this reference.
 * @property {(name: string) => string} classUrl  Site URL of a reference page.
 * @property {(cls: string, kind: string, name: string) => { cls: string, anchor: string } | null} locate  Class page and heading anchor declaring a member, looking up the inheritance chain.
 * @property {string} current  Name of the class being rendered.
 */

export function godotClassUrl(name, kind, member) {
  const base = `${GODOT_DOCS}/class_${name.toLowerCase()}.html`;
  if (!member) {
    return base;
  }
  const slug = `class-${name.toLowerCase()}-${GODOT_ANCHOR_KINDS[kind]}-${member.toLowerCase().replaceAll("_", "-")}`;
  return `${base}#${slug}`;
}

function dedent(text) {
  const lines = text.replace(/\t/g, "    ").split("\n");
  const indents = lines.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length);
  const indent = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(indent)).join("\n");
}

function escapeText(text) {
  return text.replace(/\\/g, "\\\\").replace(/</g, "&lt;").replace(/([*_`|])/g, "\\$1").replace(/\[/g, "\\[");
}

function inlineCode(text) {
  const fence = text.includes("`") ? "``" : "`";
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

function referenceLink(label, name, kind, resolver) {
  const dot = name.indexOf(".");
  let cls = resolver.current;
  let member = name;
  if (kind === "class") {
    cls = name;
    member = null;
  } else if (dot > 0 && !resolver.hasClass(name)) {
    cls = name.slice(0, dot);
    member = name.slice(dot + 1);
  }
  if (kind === "class" && !/^[A-Z@]/.test(name)) {
    return null;
  }
  if (resolver.hasClass(cls)) {
    const found = member ? resolver.locate(cls, kind, member) : null;
    return `[${label}](${resolver.classUrl(found ? found.cls : cls)}${found ? `#${found.anchor}` : ""})`;
  }
  return `[${label}](${godotClassUrl(cls, kind, member)})`;
}

function convertInline(text, resolver) {
  let output = "";
  let position = 0;
  const open = [];
  const tag = /\[(\/?)([^\]\s=]+)((?:[ =][^\]]*)?)\]/g;
  let match;
  while ((match = tag.exec(text)) !== null) {
    output += escapeText(text.slice(position, match.index));
    position = match.index + match[0].length;
    const [whole, closing, name, rest] = match;
    const argument = rest.replace(/^[ =]/, "").trim();
    if (name === "code" && !closing) {
      const end = text.indexOf("[/code]", position);
      const body = end < 0 ? text.slice(position) : text.slice(position, end);
      output += inlineCode(body);
      position = end < 0 ? text.length : end + "[/code]".length;
      tag.lastIndex = position;
      continue;
    }
    if (closing) {
      const top = open.pop();
      output += top?.close ?? "";
      continue;
    }
    switch (name) {
      case "b":
        output += "**";
        open.push({ close: "**" });
        break;
      case "i":
        output += "*";
        open.push({ close: "*" });
        break;
      case "u":
      case "center":
      case "color":
      case "font":
      case "kbd":
        open.push({ close: "" });
        break;
      case "url": {
        const href = argument;
        output += href ? "[" : "";
        open.push({ close: href ? `](${href})` : "" });
        break;
      }
      case "br":
        output += "  \n";
        break;
      case "lb":
        output += "\\[";
        break;
      case "rb":
        output += "\\]";
        break;
      case "param":
        output += inlineCode(argument);
        break;
      default: {
        if (MEMBER_KINDS.has(name)) {
          const label = inlineCode(argument);
          output += referenceLink(label, argument, name, resolver) ?? label;
        } else if (!rest && /^[A-Za-z_@][\w.@]*$/.test(name)) {
          const link = referenceLink(inlineCode(name), name, "class", resolver);
          output += link ?? escapeText(whole);
        } else {
          output += escapeText(whole);
        }
      }
    }
  }
  output += escapeText(text.slice(position));
  while (open.length) {
    output += open.pop().close;
  }
  return output;
}

function convertProse(text, resolver) {
  const normalized = text.replace(/(?<=[.:!?)\]"])[ \t]{2,}(?=\S)/g, "\n\n");
  return normalized
    .split(/\n{2,}/)
    .map((paragraph) => convertInline(paragraph.replace(/\s*\n\s*/g, " ").trim(), resolver))
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Converts a Godot documentation BBCode string to Markdown. Code blocks keep
 * their line breaks; prose collapses to paragraphs.
 *
 * @param {string} source
 * @param {Resolver} resolver
 * @returns {string}
 */
export function bbcodeToMarkdown(source, resolver) {
  const blocks = [];
  const pattern = /\[codeblocks?(?:\s+[^\]]*)?\]([\s\S]*?)\[\/codeblocks?\]/g;
  let position = 0;
  const flush = (text) => {
    const prose = convertProse(text, resolver);
    if (prose) {
      blocks.push(prose);
    }
  };
  const input = source.replace(/\r/g, "");
  for (const match of input.matchAll(pattern)) {
    flush(input.slice(position, match.index));
    const code = dedent(match[1].replace(/^\n+|\s+$/g, ""));
    const body = code.replace(/\[\/?(?:gdscript|csharp)[^\]]*\]/g, "");
    blocks.push("```gdscript\n" + body + "\n```");
    position = match.index + match[0].length;
  }
  flush(input.slice(position));
  return blocks.join("\n\n");
}
