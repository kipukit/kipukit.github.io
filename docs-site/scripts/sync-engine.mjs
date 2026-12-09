import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeLinkRewriter, dropTitle, firstParagraph, readerOrder, splitFrontmatter, titleOf } from "./lib/links.mjs";
import { wrapMermaidBlocks } from "./lib/mermaid.mjs";
import { ReferenceBuilder, classSlug, readClass } from "./lib/reference.mjs";
import { parseXml } from "./lib/xml.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, "..");

function parseArguments(argv) {
  const options = { version: "dev", ref: "main", godot: process.env.GODOT || "godot", reference: true, source: "res://engine" };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = () => argv[++index];
    if (flag === "--engine") options.engine = path.resolve(value());
    else if (flag === "--version") options.version = value();
    else if (flag === "--ref") options.ref = value();
    else if (flag === "--godot") options.godot = value();
    else if (flag === "--source") options.source = value();
    else if (flag === "--skip-reference") options.reference = false;
    else throw new Error(`Unknown argument: ${flag}`);
  }
  if (!options.engine) {
    throw new Error("Usage: sync-engine.mjs --engine <path> [--version <label>] [--ref <git ref>] [--godot <binary>] [--skip-reference]");
  }
  return options;
}

function godot(options, args, quiet = true) {
  const env = { ...process.env, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME || path.join(os.tmpdir(), "kipukit-docs-godotcfg") };
  fs.mkdirSync(env.XDG_CONFIG_HOME, { recursive: true });
  const result = spawnSync(options.godot, ["--headless", "--path", options.engine, ...args], { env, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (!quiet && result.status !== 0) {
    throw new Error(`godot ${args.join(" ")} failed (${result.status}):\n${result.stdout}\n${result.stderr}`);
  }
  return result;
}

function walk(directory, filter) {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith(".")) found.push(...walk(full, filter));
    } else if (filter(full)) {
      found.push(full);
    }
  }
  return found;
}

function scanClassNames(options) {
  const sourceDir = options.source.replace("res://", "");
  const classByPath = new Map();
  const sources = new Map();
  for (const file of walk(path.join(options.engine, sourceDir), (name) => name.endsWith(".gd"))) {
    const match = fs.readFileSync(file, "utf8").match(/^class_name\s+(\w+)/m);
    if (match) {
      const repoPath = path.relative(options.engine, file).split(path.sep).join("/");
      classByPath.set(repoPath, match[1]);
      sources.set(match[1], repoPath);
    }
  }
  return { classByPath, sources };
}

function generateXml(options) {
  const xmlDir = fs.mkdtempSync(path.join(os.tmpdir(), "kipukit-docs-xml-"));
  godot(options, ["--import"]);
  godot(options, ["--import"]);
  godot(options, ["--doctool", xmlDir, "--gdscript-docs", options.source], false);
  const classes = new Map();
  let anonymous = 0;
  for (const file of fs.readdirSync(xmlDir).filter((name) => name.endsWith(".xml"))) {
    const model = readClass(parseXml(fs.readFileSync(path.join(xmlDir, file), "utf8")));
    if (model.name.startsWith('"')) {
      anonymous += 1;
      continue;
    }
    classes.set(model.name, model);
  }
  console.log(`reference: ${classes.size} named classes, ${anonymous} scripts without class_name skipped`);
  fs.rmSync(xmlDir, { recursive: true, force: true });
  return classes;
}

function builtinChains(options, classes) {
  const parents = new Set();
  for (const model of classes.values()) {
    if (model.inherits && !classes.has(model.inherits)) parents.add(model.inherits);
  }
  const chains = new Map();
  const result = godot(options, ["-s", path.join(here, "godot", "builtin_chain.gd"), "--", ...parents]);
  for (const line of result.stdout.split("\n")) {
    if (line.startsWith("CHAIN ")) {
      const chain = line.slice(6).trim().split(" ");
      chains.set(chain[0], chain);
    }
  }
  return chains;
}

function eventKeywords(options) {
  const result = godot(options, ["-s", path.join(here, "godot", "event_keywords.gd")]);
  const line = result.stdout.split("\n").find((text) => text.startsWith("EVENT_KEYWORDS "));
  return line ? JSON.parse(line.slice("EVENT_KEYWORDS ".length)) : null;
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function frontmatter(fields) {
  const lines = ["---"];
  for (const [key, value] of Object.entries(fields)) {
    if (key === "sidebar") {
      lines.push("sidebar:", ...Object.entries(value).map(([name, item]) => `  ${name}: ${JSON.stringify(item)}`));
    } else {
      lines.push(`${key}: ${JSON.stringify(value)}`);
    }
  }
  lines.push("---", "");
  return lines.join("\n");
}

function syncSection(options, section, rewrite, pages, sectionTitle) {
  const dir = path.join(options.engine, "docs", section);
  if (!fs.existsSync(dir)) return 0;
  const readme = path.join(dir, "README.md");
  const order = fs.existsSync(readme) ? readerOrder(fs.readFileSync(readme, "utf8")) : [];
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort();
  for (const file of files) {
    const { description: declared, body: source } = splitFrontmatter(fs.readFileSync(path.join(dir, file), "utf8"));
    const isIndex = file === "README.md";
    const position = order.indexOf(file);
    const title = (titleOf(source) ?? file.replace(/\.md$/, "")).replaceAll("`", "");
    const body = wrapMermaidBlocks(rewrite(dropTitle(source), `docs/${section}/${file}`));
    const sidebar = isIndex ? { order: 0, label: "Overview" } : { order: position >= 0 ? position + 1 : 100 };
    const target = path.join(siteRoot, "src/content/docs", section, isIndex ? "index.md" : file);
    const description = declared ?? firstParagraph(body);
    write(target, frontmatter({ title, ...(description ? { description } : {}), editUrl: false, sidebar }) + body);
    pages.add(`${section}/${isIndex ? "" : file.replace(/\.md$/, "")}`);
  }
  const imageDir = path.join(dir, "images");
  if (fs.existsSync(imageDir)) {
    fs.cpSync(imageDir, path.join(siteRoot, "public/images", section), {
      recursive: true,
      filter: (source) => !source.endsWith(".import"),
    });
  }
  return files.length;
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  const base = `/docs/${options.version}`;
  const enginePublic = process.env.ENGINE_PUBLIC === "true";
  for (const generated of ["src/content/docs", "src/generated", "public/images"]) {
    fs.rmSync(path.join(siteRoot, generated), { recursive: true, force: true });
  }

  const { classByPath, sources } = options.reference ? scanClassNames(options) : { classByPath: new Map(), sources: new Map() };
  const warnings = [];
  const rewrite = makeLinkRewriter({
    base,
    ref: options.ref,
    isDirectory: (repoPath) => fs.existsSync(path.join(options.engine, repoPath)) && fs.statSync(path.join(options.engine, repoPath)).isDirectory(),
    exists: (repoPath) => fs.existsSync(path.join(options.engine, repoPath)),
    classByPath,
    classUrl: (name) => `${base}/reference/${classSlug(name)}/`,
    warnings,
    enginePublic,
  });

  const pages = new Set();
  const guides = syncSection(options, "guides", rewrite, pages);
  const contributing = syncSection(options, "contributing", rewrite, pages);
  if (guides === 0) {
    throw new Error(`No docs/guides in ${options.engine}`);
  }

  let referenceCount = 0;
  let sidebar = [];
  let keywords = null;
  if (options.reference) {
    const classes = generateXml(options);
    keywords = eventKeywords(options);
    const builder = new ReferenceBuilder({
      classes,
      sources,
      builtinChains: builtinChains(options, classes),
      base,
      ref: options.ref,
      enginePublic,
      tutorialUrl: (target) => {
        if (/^https?:\/\//.test(target)) {
          return target;
        }
        const match = target.match(/^res:\/\/docs\/(guides|contributing)\/(.+)\.md$/);
        if (!match || !pages.has(`${match[1]}/${match[2]}`)) {
          warnings.push(`tutorial link does not resolve: ${target}`);
          return null;
        }
        return `${base}/${match[1]}/${match[2]}/`;
      },
    });
    for (const model of classes.values()) {
      write(path.join(siteRoot, "src/content/docs/reference", classSlug(model.name), "index.md"), builder.renderClass(model).markdown);
    }
    const index = builder.renderIndex();
    write(path.join(siteRoot, "src/content/docs/reference/index.md"), index.markdown);
    sidebar = index.sidebar;
    referenceCount = classes.size;
  }
  write(path.join(siteRoot, "src/generated/reference-sidebar.json"), JSON.stringify(sidebar, null, 2));
  write(path.join(siteRoot, "src/generated/event-keywords.json"), JSON.stringify(keywords, null, 2));

  const actions = [{ text: "Read the guides", link: `${base}/guides/`, icon: "right-arrow", variant: "primary" }];
  if (options.reference) actions.push({ text: "Class reference", link: `${base}/reference/`, variant: "minimal" });
  if (contributing) actions.push({ text: "Contribute", link: `${base}/contributing/`, variant: "minimal" });
  write(
    path.join(siteRoot, "src/content/docs/index.md"),
    [
      "---",
      'title: "Kipukit documentation"',
      "template: splash",
      "editUrl: false",
      "hero:",
      `  tagline: ${JSON.stringify(`Guides and class reference for the Kipukit framework (${options.version}).`)}`,
      "  actions:",
      ...actions.flatMap((action) => [`    - text: ${JSON.stringify(action.text)}`, `      link: ${JSON.stringify(action.link)}`, ...(action.icon ? [`      icon: ${action.icon}`] : []), `      variant: ${action.variant}`]),
      "---",
      "",
    ].join("\n"),
  );

  for (const warning of warnings) console.warn(`warning: ${warning}`);
  console.log(`synced ${options.version}: ${guides} guide pages, ${contributing} contributing pages, ${referenceCount} classes, ${warnings.length} warnings`);
}

main();
