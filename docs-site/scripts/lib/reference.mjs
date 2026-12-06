import GithubSlugger from "github-slugger";
import { bbcodeToMarkdown, godotClassUrl } from "./bbcode.mjs";
import { child, children } from "./xml.mjs";

const PRIMITIVES = new Set(["void", "Variant"]);

export function classSlug(name) {
  return name.toLowerCase().replaceAll(".", "-");
}

export function isPublic(name) {
  return !name.startsWith("_");
}

function text(node) {
  return node ? node.text.replace(/^\n+|\s+$/g, "") : "";
}

function parseParams(node) {
  return children(node, "param").map((param) => ({
    name: param.attributes.name,
    type: param.attributes.enum || param.attributes.type,
    default: param.attributes.default,
  }));
}

/**
 * Reads one Godot class documentation XML tree into a plain model.
 */
export function readClass(root) {
  const name = root.attributes.name;
  const model = {
    name,
    inherits: root.attributes.inherits || "",
    brief: text(child(root, "brief_description")),
    description: text(child(root, "description")),
    tutorials: children(child(root, "tutorials"), "link").map((link) => ({ title: link.attributes.title, target: link.text.trim() })),
    properties: [],
    methods: [],
    signals: [],
    constants: [],
    enums: [],
  };
  for (const member of children(child(root, "members"), "member")) {
    model.properties.push({
      name: member.attributes.name,
      type: member.attributes.enum || member.attributes.type,
      default: member.attributes.default,
      description: text(member),
    });
  }
  for (const method of children(child(root, "methods"), "method")) {
    const returns = child(method, "return");
    model.methods.push({
      name: method.attributes.name,
      qualifiers: method.attributes.qualifiers || "",
      returns: returns ? returns.attributes.enum || returns.attributes.type : "void",
      params: parseParams(method),
      description: text(child(method, "description")),
    });
  }
  for (const signal of children(child(root, "signals"), "signal")) {
    model.signals.push({ name: signal.attributes.name, params: parseParams(signal), description: text(child(signal, "description")) });
  }
  const enums = new Map();
  for (const constant of children(child(root, "constants"), "constant")) {
    const entry = { name: constant.attributes.name, value: constant.attributes.value, description: text(constant) };
    const enumName = constant.attributes.enum;
    if (enumName && enumName !== "@unnamed_enums") {
      const short = enumName.startsWith(`${name}.`) ? enumName.slice(name.length + 1) : enumName;
      if (!enums.has(short)) {
        enums.set(short, []);
      }
      enums.get(short).push(entry);
    } else {
      model.constants.push(entry);
    }
  }
  model.enums = [...enums].map(([enumName, values]) => ({ name: enumName, values }));
  model.properties = model.properties.filter((item) => isPublic(item.name));
  model.methods = model.methods.filter((item) => isPublic(item.name));
  model.signals = model.signals.filter((item) => isPublic(item.name));
  model.constants = model.constants.filter((item) => isPublic(item.name));
  return model;
}

function yamlString(value) {
  return JSON.stringify(value);
}

function plain(source) {
  return source
    .replace(/\[(?:codeblock|codeblocks)[^\]]*\][\s\S]*?\[\/codeblocks?\]/g, "")
    .replace(/\[(?:\w+) ([^\]]+)\]/g, "$1")
    .replace(/\[\/?[a-z]+\]/g, "")
    .replace(/\[([A-Za-z_.@]+)\]/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export class ReferenceBuilder {
  /**
   * @param {object} options
   * @param {Map<string, object>} options.classes  Class models by name.
   * @param {Map<string, string>} options.sources  Repo path of the script of each class.
   * @param {Map<string, string[]>} options.builtinChains  Godot ancestry of built-in classes.
   * @param {string} options.base  Site base, e.g. `/docs/dev`.
   * @param {string} options.ref  Git ref used for source links.
   * @param {boolean} [options.enginePublic]  Link sources to GitHub only when the engine repository is public.
   * @param {(target: string) => string | null} options.tutorialUrl  Maps a res:// tutorial path to a page URL.
   */
  constructor({ classes, sources, builtinChains, base, ref, tutorialUrl, enginePublic = false }) {
    this.classes = classes;
    this.sources = sources;
    this.builtinChains = builtinChains;
    this.base = base;
    this.ref = ref;
    this.enginePublic = enginePublic;
    this.tutorialUrl = tutorialUrl;
    this.anchors = new Map();
    this.subclasses = new Map();
    for (const model of classes.values()) {
      if (model.inherits && classes.has(model.inherits)) {
        if (!this.subclasses.has(model.inherits)) {
          this.subclasses.set(model.inherits, []);
        }
        this.subclasses.get(model.inherits).push(model.name);
      }
    }
    for (const model of classes.values()) {
      this.anchors.set(model.name, this.renderClass(model, true).anchors);
    }
  }

  classUrl(name) {
    return `${this.base}/reference/${classSlug(name)}/`;
  }

  locate(className, kind, name) {
    const normalized = kind === "theme_item" || kind === "annotation" ? "member" : kind;
    let current = className;
    while (current && this.classes.has(current)) {
      const anchor = this.anchors.get(current)?.get(`${normalized}:${name}`);
      if (anchor) {
        return { cls: current, anchor };
      }
      current = this.classes.get(current).inherits;
    }
    return null;
  }

  resolver(current, dry) {
    return {
      current,
      hasClass: (name) => this.classes.has(name),
      classUrl: (name) => this.classUrl(name),
      locate: dry ? () => null : (cls, kind, name) => this.locate(cls, kind, name),
    };
  }

  typeMarkdown(type, dry) {
    if (!type) {
      return "`void`";
    }
    return type.replace(/[A-Za-z_@][\w.@]*/g, (word) => {
      if (PRIMITIVES.has(word) && word === "void") {
        return "`void`";
      }
      if (this.classes.has(word)) {
        return `[\`${word}\`](${this.classUrl(word)})`;
      }
      const owner = word.includes(".") ? word.slice(0, word.indexOf(".")) : null;
      if (owner && this.classes.has(owner)) {
        const found = dry ? null : this.locate(owner, "enum", word.slice(owner.length + 1));
        return `[\`${word}\`](${this.classUrl(found ? found.cls : owner)}${found ? `#${found.anchor}` : ""})`;
      }
      if (/^[A-Z]/.test(word)) {
        return `[\`${word}\`](${godotClassUrl(word)})`;
      }
      return word === "int" || word === "float" || word === "bool" ? `[\`${word}\`](${godotClassUrl(word)})` : `\`${word}\``;
    });
  }

  signature(model, item, kind, dry) {
    const params = (item.params ?? [])
      .map((param) => `\`${param.name}\`: ${this.typeMarkdown(param.type, dry)}${param.default ? ` = \`${param.default}\`` : ""}`)
      .join(", ");
    if (kind === "property") {
      return `${this.typeMarkdown(item.type, dry)} \`${item.name}\`${item.default ? ` = \`${item.default}\`` : ""}`;
    }
    if (kind === "signal") {
      return `\`${item.name}\`(${params})`;
    }
    const qualifiers = item.qualifiers ? ` *${item.qualifiers}*` : "";
    return `${this.typeMarkdown(item.returns, dry)} \`${item.name}\`(${params})${qualifiers}`;
  }

  inheritanceLine(model) {
    const parts = [];
    let current = model.inherits;
    while (current && this.classes.has(current)) {
      parts.push(`[\`${current}\`](${this.classUrl(current)})`);
      current = this.classes.get(current).inherits;
    }
    if (current) {
      const chain = this.builtinChains.get(current) ?? [current];
      for (const name of chain) {
        parts.push(`[\`${name}\`](${godotClassUrl(name)})`);
      }
    }
    return parts.length ? `**Inherits:** ${parts.join(" < ")}` : "";
  }

  renderClass(model, dry = false) {
    const slugger = new GithubSlugger();
    const anchors = new Map();
    const resolver = this.resolver(model.name, dry);
    const convert = (source) => bbcodeToMarkdown(source, resolver);
    const lines = [];
    const heading = (level, label, key) => {
      const slug = slugger.slug(label.replaceAll("`", ""));
      if (key) {
        anchors.set(key, slug);
      }
      lines.push(`${"#".repeat(level)} ${label}`, "");
    };

    const source = this.sources.get(model.name.split(".")[0]);
    const meta = [];
    const inheritance = this.inheritanceLine(model);
    if (inheritance) {
      meta.push(inheritance);
    }
    const inheritedBy = (this.subclasses.get(model.name) ?? []).sort();
    if (inheritedBy.length) {
      const list = inheritedBy.map((name) => `[\`${name}\`](${this.classUrl(name)})`).join(", ");
      meta.push(inheritedBy.length > 6 ? `<details><summary><strong>Inherited by</strong> (${inheritedBy.length})</summary>\n\n${list}\n\n</details>` : `**Inherited by:** ${list}`);
    }
    if (source) {
      meta.push(this.enginePublic ? `**Source:** [\`${source}\`](https://github.com/kipukit/kipukit/blob/${this.ref}/${source})` : `**Source:** \`${source}\``);
    }
    lines.push(meta.join("\n\n"), "");

    if (model.brief || model.description) {
      heading(2, "Description");
      if (model.brief) {
        lines.push(convert(model.brief), "");
      }
      if (model.description) {
        lines.push(convert(model.description), "");
      }
    }
    const tutorials = model.tutorials
      .map((tutorial) => ({ title: tutorial.title, url: this.tutorialUrl(tutorial.target) }))
      .filter((tutorial) => tutorial.url);
    if (tutorials.length) {
      heading(2, "Tutorials");
      for (const tutorial of tutorials) {
        lines.push(`- [${tutorial.title}](${tutorial.url})`);
      }
      lines.push("");
    }
    const section = (title, items, kind, key, extra) => {
      if (!items.length) {
        return;
      }
      heading(2, title);
      for (const item of items) {
        heading(3, `\`${item.name}\``, `${key}:${item.name}`);
        lines.push(extra(item), "");
        if (item.description) {
          lines.push(convert(item.description), "");
        }
      }
    };
    section("Properties", model.properties, "property", "member", (item) => this.signature(model, item, "property", dry));
    section("Signals", model.signals, "signal", "signal", (item) => this.signature(model, item, "signal", dry));
    section("Methods", model.methods, "method", "method", (item) => this.signature(model, item, "method", dry));
    section("Constants", model.constants, "constant", "constant", (item) => `\`${item.name}\` = \`${item.value}\``);
    if (model.enums.length) {
      heading(2, "Enumerations");
      for (const enumeration of model.enums) {
        heading(3, `\`${enumeration.name}\``, `enum:${enumeration.name}`);
        for (const value of enumeration.values) {
          anchors.set(`constant:${value.name}`, anchors.get(`enum:${enumeration.name}`));
          const description = value.description ? `: ${convert(value.description).replace(/\n\n/g, " ")}` : "";
          lines.push(`- \`${value.name}\` = \`${value.value}\`${description}`);
        }
        lines.push("");
      }
    }

    const description = plain(model.brief || model.description).slice(0, 200);
    const frontmatter = ["---", `title: ${yamlString(model.name)}`, description ? `description: ${yamlString(description)}` : null, "editUrl: false", "---", ""];
    return { markdown: frontmatter.filter((line) => line !== null).join("\n") + lines.join("\n").replace(/\n{3,}/g, "\n\n"), anchors };
  }

  groupOf(name) {
    const source = this.sources.get(name.split(".")[0]);
    if (!source) {
      return "other";
    }
    const parts = source.split("/");
    return parts.slice(1, -1).join("/") || "engine";
  }

  renderIndex() {
    const groups = new Map();
    for (const model of [...this.classes.values()].sort((a, b) => a.name.localeCompare(b.name))) {
      const group = this.groupOf(model.name);
      if (!groups.has(group)) {
        groups.set(group, []);
      }
      groups.get(group).push(model);
    }
    const lines = [
      "---",
      'title: "Class reference"',
      'description: "Every public class of the Kipukit engine, generated from its GDScript documentation comments."',
      "editUrl: false",
      "---",
      "",
      `Every public class of the engine, ${this.classes.size} in total, generated from the \`##\` documentation comments of the GDScript sources. Private members (a leading underscore) are left out. The same text is shown in the Godot editor when you press F1 on a class.`,
      "",
    ];
    const sidebar = new Map();
    for (const group of [...groups.keys()].sort()) {
      lines.push(`## ${group}`, "");
      for (const model of groups.get(group)) {
        const brief = model.brief ? `: ${bbcodeToMarkdown(model.brief, this.resolver(model.name, false)).replace(/\n\n/g, " ")}` : "";
        lines.push(`- [\`${model.name}\`](${this.classUrl(model.name)})${brief}`);
      }
      lines.push("");
      const top = group.split("/")[0];
      if (!sidebar.has(top)) {
        sidebar.set(top, []);
      }
      sidebar.get(top).push(...groups.get(group).map((model) => ({ label: model.name, link: `/reference/${classSlug(model.name)}/` })));
    }
    const sidebarGroups = [...sidebar].map(([label, items]) => ({ label, collapsed: true, items: items.sort((a, b) => a.label.localeCompare(b.label)) }));
    return { markdown: lines.join("\n"), sidebar: sidebarGroups };
  }
}
