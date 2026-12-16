import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addEnglishAnchors } from "./lib/headings.mjs";
import { blobHash, escapeHtml, languageFolders, languageTag, outdatedAside } from "./lib/languages.mjs";
import { makeLinkRewriter, dropTitle, firstParagraph, frontmatterField, readerOrder, splitFrontmatter, titleOf } from "./lib/links.mjs";
import { wrapMermaidBlocks } from "./lib/mermaid.mjs";
import { ReferenceBuilder, classSlug, readClass } from "./lib/reference.mjs";
import { markdownProblems, safeLanguageLabel } from "./lib/safety.mjs";
import { parseXml } from "./lib/xml.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultSite = path.resolve(here, "..");

function parseArguments(argv) {
  const options = { version: "dev", ref: "main", godot: process.env.GODOT || "godot", reference: true, source: "res://engine", site: defaultSite };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = () => argv[++index];
    if (flag === "--engine") options.engine = path.resolve(value());
    else if (flag === "--version") options.version = value();
    else if (flag === "--ref") options.ref = value();
    else if (flag === "--godot") options.godot = value();
    else if (flag === "--source") options.source = value();
    else if (flag === "--skip-reference") options.reference = false;
    else if (flag === "--site") options.site = path.resolve(value());
    else throw new Error(`Unknown argument: ${flag}`);
  }
  if (!options.engine) {
    throw new Error("Usage: sync-engine.mjs --engine <path> [--version <label>] [--ref <git ref>] [--godot <binary>] [--skip-reference] [--site <docs-site folder to write into>]");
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

const DEFAULT_OUTDATED_NOTE = "This translation may be out of date: the English page has changed since it was translated. Read the English page.";

function displayName(tag) {
  try {
    const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag);
    return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
  } catch {
    return tag;
  }
}

// Every file the sync reads from the engine must be a real file or folder
// inside the snapshot: a symbolic link could point anywhere on the build
// machine and publish it.
function assertNoLink(root, target) {
  let current = root;
  for (const part of path.relative(root, target).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error(`${path.relative(root, current)} is a symbolic link; the docs must be real files`);
    }
  }
}

// What a language folder may hold, the same list as the engine's
// translations check: the glossary, the guide pages (.md, never .mdx) and
// the Mermaid diagram images with their .import files.
const LANGUAGE_FILE = /^(glossary\.md|guides\/[^/]+\.md|guides\/images\/diagrams\/[0-9a-f]{12}\.(dark|light)\.png(\.import)?)$/;

function languageFolderProblems(engine, code) {
  const root = path.join(engine, "docs", code);
  const problems = [];
  (function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(root, full).split(path.sep).join("/");
      if (entry.isSymbolicLink()) problems.push(`docs/${code}/${relative} is a symbolic link`);
      else if (entry.isDirectory()) visit(full);
      else if (!LANGUAGE_FILE.test(relative)) problems.push(`docs/${code}/${relative} is not a glossary, a guide page (.md) or a diagram image`);
    }
  })(root);
  return problems;
}

function readLanguages(engine) {
  const docs = path.join(engine, "docs");
  const codes = languageFolders(docs);
  const problems = codes.flatMap((code) => languageFolderProblems(engine, code));
  if (problems.length) {
    throw new Error(`Language folders hold files the site does not take:\n  ${problems.join("\n  ")}`);
  }
  return codes.map((code) => {
    const glossaryFile = path.join(docs, code, "glossary.md");
    assertNoLink(engine, glossaryFile);
    const glossary = fs.existsSync(glossaryFile) ? fs.readFileSync(glossaryFile, "utf8") : "";
    const label = frontmatterField(glossary, "language") ?? displayName(languageTag(code));
    if (!safeLanguageLabel(label)) {
      throw new Error(`docs/${code}/glossary.md: the language name ${JSON.stringify(label)} may hold only letters, spaces and .()'- (it is shown as HTML in the language menu)`);
    }
    return {
      code,
      lang: languageTag(code),
      label,
      outdatedNote: frontmatterField(glossary, "outdated_note") ?? DEFAULT_OUTDATED_NOTE,
    };
  });
}

// English images are copied without the Mermaid diagram images (the site
// draws diagrams from their source) and without Godot's .import files.
// Language folders get nothing: the engine allows only diagram images there.
function copyImages(options, imageDir, target) {
  if (!fs.existsSync(imageDir)) return;
  assertNoLink(options.engine, imageDir);
  fs.cpSync(imageDir, target, {
    recursive: true,
    filter: (source) => {
      if (fs.lstatSync(source).isSymbolicLink()) {
        throw new Error(`${path.relative(options.engine, source)} is a symbolic link; the docs must be real files`);
      }
      const relative = path.relative(imageDir, source).split(path.sep);
      return !source.endsWith(".import") && relative[0] !== "diagrams";
    },
  });
}

async function syncSection(options, section, rewrite, pages, language = null) {
  const sourcePath = language ? `docs/${language.code}/${section}` : `docs/${section}`;
  const targetPath = language ? `${language.code}/${section}` : section;
  const dir = path.join(options.engine, sourcePath);
  if (!fs.existsSync(dir)) return { count: 0, outdated: [] };
  assertNoLink(options.engine, dir);
  const files = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.name.endsWith(".md"))
    .map((entry) => {
      if (entry.isSymbolicLink()) throw new Error(`${sourcePath}/${entry.name} is a symbolic link; the docs must be real files`);
      return entry.name;
    })
    .sort();
  const order = files.includes("README.md") ? readerOrder(fs.readFileSync(path.join(dir, "README.md"), "utf8")) : [];
  const outdated = [];
  const unsafe = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const { description: declared, body: source } = splitFrontmatter(raw);
    unsafe.push(...(await markdownProblems(source)).map((problem) => `${sourcePath}/${file}: ${problem}`));
    const isIndex = file === "README.md";
    const stem = isIndex ? "" : file.replace(/\.md$/, "");
    const position = order.indexOf(file);
    const title = (titleOf(source) ?? stem).replaceAll("`", "");
    let text = dropTitle(source);
    let aside = "";
    if (language) {
      const english = path.join(options.engine, "docs", section, file);
      if (fs.existsSync(english)) {
        assertNoLink(options.engine, english);
        const englishRaw = fs.readFileSync(english);
        const anchored = addEnglishAnchors(text, dropTitle(splitFrontmatter(englishRaw.toString("utf8")).body));
        text = anchored.body;
        for (const slug of anchored.conflicts) {
          console.warn(`warning: ${sourcePath}/${file}: #${slug} is the id of another heading of the translation, so an English link to #${slug} opens that heading`);
        }
        if (frontmatterField(raw, "source_hash") !== blobHash(englishRaw)) {
          aside = outdatedAside(language.outdatedNote, `${options.base}/${section}/${stem ? `${stem}/` : ""}`);
          outdated.push(`${targetPath}/${file}`);
        }
      }
    }
    const content = wrapMermaidBlocks(rewrite(text, `${sourcePath}/${file}`));
    const description = declared ?? firstParagraph(content);
    const sidebar = isIndex ? (language ? { order: 0 } : { order: 0, label: "Overview" }) : { order: position >= 0 ? position + 1 : 100 };
    const target = path.join(options.site, "src/content/docs", targetPath, isIndex ? "index.md" : file);
    write(target, frontmatter({ title, ...(description ? { description } : {}), editUrl: false, sidebar }) + aside + content);
    pages.add(`${targetPath}/${stem}`);
  }
  if (unsafe.length) {
    throw new Error(`Pages with raw HTML or unsafe links (write code in backticks, and link only to http, https, mailto or relative targets):\n  ${unsafe.join("\n  ")}`);
  }
  if (!language) copyImages(options, path.join(dir, "images"), path.join(options.site, "public/images", targetPath));
  return { count: files.length, outdated };
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const base = `/docs/${options.version}`;
  options.base = base;
  const enginePublic = process.env.ENGINE_PUBLIC === "true";
  for (const generated of ["src/content/docs", "src/generated", "public/images"]) {
    fs.rmSync(path.join(options.site, generated), { recursive: true, force: true });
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
  const guides = (await syncSection(options, "guides", rewrite, pages)).count;
  const contributing = (await syncSection(options, "contributing", rewrite, pages)).count;
  if (guides === 0) {
    throw new Error(`No docs/guides in ${options.engine}`);
  }
  const languages = readLanguages(options.engine);
  const translated = [];
  for (const language of languages) translated.push({ language, ...(await syncSection(options, "guides", rewrite, pages, language)) });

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
      write(path.join(options.site, "src/content/docs/reference", classSlug(model.name), "index.md"), builder.renderClass(model).markdown);
    }
    const index = builder.renderIndex();
    write(path.join(options.site, "src/content/docs/reference/index.md"), index.markdown);
    sidebar = index.sidebar;
    referenceCount = classes.size;
  }
  write(path.join(options.site, "src/generated/reference-sidebar.json"), JSON.stringify(sidebar, null, 2));
  write(path.join(options.site, "src/generated/event-keywords.json"), JSON.stringify(keywords, null, 2));
  write(path.join(options.site, "src/generated/languages.json"), JSON.stringify(languages.map(({ code, lang, label }) => ({ code, lang, label })), null, 2));

  const englishTagline = `Guides and class reference for the Kipukit framework (${options.version}).`;
  writeSplash("", { title: "Kipukit documentation", tagline: englishTagline, guides: "Read the guides" });
  for (const { language } of translated) {
    const readmeFile = path.join(options.engine, "docs", language.code, "guides", "README.md");
    const readme = fs.existsSync(readmeFile) ? fs.readFileSync(readmeFile, "utf8") : "";
    const heading = titleOf(splitFrontmatter(readme).body)?.replaceAll("`", "") ?? "Read the guides";
    writeSplash(`/${language.code}`, { title: "Kipukit", tagline: escapeHtml(frontmatterField(readme, "description") ?? englishTagline), guides: heading });
  }

  function writeSplash(prefix, { title, tagline, guides: guidesText }) {
    const actions = [{ text: guidesText, link: `${base}${prefix}/guides/`, icon: "right-arrow", variant: "primary" }];
    if (options.reference) actions.push({ text: "Class reference", link: `${base}${prefix}/reference/`, variant: "minimal" });
    if (contributing) actions.push({ text: "Contribute", link: `${base}${prefix}/contributing/`, variant: "minimal" });
    write(
      path.join(options.site, "src/content/docs", prefix, "index.md"),
      [
        "---",
        `title: ${JSON.stringify(title)}`,
        "template: splash",
        "editUrl: false",
        "hero:",
        `  tagline: ${JSON.stringify(tagline)}`,
        "  actions:",
        ...actions.flatMap((action) => [`    - text: ${JSON.stringify(action.text)}`, `      link: ${JSON.stringify(action.link)}`, ...(action.icon ? [`      icon: ${action.icon}`] : []), `      variant: ${action.variant}`]),
        "---",
        "",
      ].join("\n"),
    );
  }

  for (const warning of warnings) console.warn(`warning: ${warning}`);
  for (const { language, count, outdated } of translated) {
    console.log(`guides in ${language.code} (${language.label}): ${count} of ${guides} pages translated, ${outdated.length} out of date${outdated.length ? ` (${outdated.join(", ")})` : ""}`);
  }
  console.log(`synced ${options.version}: ${guides} guide pages, ${contributing} contributing pages, ${referenceCount} classes, ${languages.length} translations, ${warnings.length} warnings`);
}

await main();
