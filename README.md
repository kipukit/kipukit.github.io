# kipukit.github.io

Kipukit website: a monster-taming RPG framework for Godot.

The site is one GitHub Pages deployment with two parts:

- the landing pages, in English at `/`, Spanish at `/es/` and Catalan at `/ca/`: the home page, `how-it-works/` (the interactive demos) and `comparison/`, rendered by Astro once per language from `docs-site/landing/`, plus static files tracked at the repository root;
- the documentation at `/docs/`: an [Astro Starlight](https://starlight.astro.build) project in `docs-site/`, generated from the engine repository ([kipukit/kipukit](https://github.com/kipukit/kipukit), private) and built once per version.

Generated content is never committed. `docs-site/src/content/docs`, `docs-site/src/generated`, `docs-site/public/images`, `docs-site/dist`, `docs-site/dist-landing` and `_site` are build outputs.

## Landing page

The pages are `Home.astro`, `HowItWorks.astro` and `Comparison.astro` in `docs-site/landing/components/`, built by their own Astro config (`docs-site/landing.config.mjs`, apart from Starlight) with Astro's i18n routing: English at `/`, every other language at `/<locale>/`, with the same path for a page in every language. `Page.astro` gives them the head, the header and the footer. Images, clips, the font, brand files and the stylesheet, script and design system files of the demos stay at the repository root and are copied as they are, so a new file shows in a build once git tracks it.

`landing/lib/pages.mjs` lists the pages, for the sitemap and `check-seo.mjs`, and where the old anchors of the home page (`#editor`, `#heights`, `#events`, `#database`, `#compare`) lead now.

`twitterUrl` in `docs-site/site.mjs` is the Twitter account, linked at the end of the home page, in its structured data and in the header of the documentation. `kofiUrl` is the maintainer's Ko-fi, a plain link in the footer of the landing pages. `videos` and `youtubeUrl` in `docs-site/site.mjs` are the presentation video of each language, with its thumbnail (`art/home/video_<language>.webp`), and the channel. A language that is not in `videos` uses the English video. When the video of a page is in another language, as in Catalan, the `home.video` strings of its file say so. The frame of the hero shows the thumbnail; "Watch the video" and the play button (any YouTube address works) play the video inside it, and nothing loads from YouTube before that click. The play button sits below the centre so that it does not cover the title of the thumbnails: check it when one changes. With a `youtubeUrl` the end of the page links to the channel.

Only the how it works page loads the styles and scripts of the demos (`assets/`, `css/kipukit.css`, `js/editor.js`). The rules of `landing/styles/site.css` apply inside an element with the class `site`, so they do not reach the demos.

To build and preview only the landing (no engine or Godot needed):

```sh
cd docs-site && npm ci && cd ..
docs-site/scripts/build-landing.sh
python3 -m http.server -d _site 8000
```

Then open <http://localhost:8000/>, <http://localhost:8000/es/> and <http://localhost:8000/ca/>.

### Languages

Every word on the page comes from one JSON file per language in `docs-site/landing/i18n/` (`en.json`, `es.json`, `ca.json`): the title, description and social tags, the copy, the table, the aria labels, and the strings the working panels show (the demo button, the dialogue in the sample event script). The how it works page embeds the panel strings as JSON and `js/editor.js` reads them from there. Code, KipuScript commands, flag names and GDScript stay in English in every language, and so do the labels that name editor UI (Map, Layers, Database, Species...) because the Kipukit editor plugins are English only; they are still in the files so they can follow when the plugins are translated.

To add a language, copy `en.json` to `<code>.json` and translate it: the config reads the folder, so the pages appear under `/<code>/` with its `lang`, `hreflang` alternates and a link in the language switcher, which lists every other language. The code is spelled as in the engine's guides folders: lowercase, two or three letters, then `_` and the region or script for a variant (`fr`, `pt_br`, `zh_hans`); `lang` and `hreflang` get the BCP 47 form (`pt-BR`). A docs page in `pt_br` links back to `/pt_br/`, or to `/pt/` when only that exists, or to `/`.

Every language is laid over `en.json` key by key (`landing/lib/i18n.mjs`), so a string a language does not have yet shows in English. `npm test` checks the files: the languages in `maintained.mjs` have every key of `en.json` in the same order; any other language may miss keys (the test prints a warning listing them) but may not add keys. In every file the strings are not empty, keep the `{placeholders}` of `en.json`, have no em dash and no `<` or `>` (the page does not take HTML; `js/editor.js` escapes the strings anyway), and the demo lines fit in a KipuScript string. The Docs links open the latest docs directly in the landing's language when available, with English as the fallback.

`docs-site/landing/lib/maintained.mjs` lists the languages the maintainer keeps up to date (`en`, `es`, `ca`). Any other language shows `footer.community` at the bottom of the page: a note that it is a community translation, linking to [Translating](#translating).

### Files

| Path | Contents |
| --- | --- |
| `docs-site/landing/components/Home.astro`, `components/home/` | The home page and its sections; `Clip.astro` is a clip with its pause button |
| `docs-site/landing/components/HowItWorks.astro` | The demos page: the styles and scripts they need, and `Demos.astro` with the Godot editor mock-ups and the interactive explainers |
| `docs-site/landing/components/Comparison.astro` | The comparison table |
| `docs-site/landing/components/Page.astro`, `SiteHeader.astro`, `SiteFooter.astro`, `Intro.astro` | What the pages share |
| `docs-site/landing/styles/site.css`, `docs-site/landing/scripts/home.js` | The shared styles, and the clips, battle picker, pack switch and video player of the home page |
| `docs-site/landing/components/GearSystem.astro` | The interactive system of gears in the Packs section: switch two packs on and off and watch their gears mesh with the Kipukit core, cover a default gear or add new ones |
| `docs-site/landing/components/HeightsExplainer.astro` | The interactive gorge after the Editor: a map with three heights (river, bridge, aqueduct) and a character on each, inside a world of seven maps that load and unload around the player with the engine's streaming rule |
| `docs-site/landing/i18n/*.json` | The page's words, one file per language |
| `docs-site/landing/pages/` | The routes: `/` and `/<locale>/`, and the same for `how-it-works/` and `comparison/` |
| `docs-site/landing.config.mjs` | The landing's Astro config (base `/`, i18n, no HTML compression so the mock-ups keep their spaces) |
| `docs-site/scripts/build-landing.sh` | Copies the root static files and builds the pages into `_site` (or the folder given) |
| `css/kipukit.css` | The styles of the demos, including the Godot editor look |
| `js/editor.js` | The working panels: map layers drawn on a canvas, the event script editor with suggestions, the live git diff, and the Packs and Database panels, each with an idle demo |
| `art/tiles.png` | The 25 tiles the map uses, cropped from Kenney's Tiny Town (CC0) |
| `art/home/` | The clips, their posters, the video thumbnails and the art of the home page: Kenney, LuizMelo, Hexany Ives and Atari Boy (CC0), Lorc and Delapouite from game-icons.net (CC BY 3.0) |
| `fonts/` | Sora (SIL Open Font License, see `fonts/sora-ofl.txt`) |
| `brand/` | Logo, lockup, animated logo, favicon and social preview from the brand kit |
| `assets/` | The parts of the design system the demos load: tokens, layout, motion and one moment (MIT, see `assets/LICENSE`) |

## Documentation

### What is generated

`docs-site/scripts/sync-engine.mjs` turns an engine checkout into Starlight content:

- `docs/guides/*.md` and `docs/contributing/*.md` become `/docs/<version>/guides/<name>/` and `/docs/<version>/contributing/<name>/`. The file name is kept as it is (`event_system`, not `event-system`), the `README.md` of each folder becomes the section index, the H1 becomes the page title, and the numbered list of the index sets the sidebar order. Heading anchors follow the GitHub slug rules, so `#anchors` from the editor plugin and from the Markdown keep working.
- Links are rewritten: other guides and contributing pages map to site pages, `.gd` files with a `class_name` map to their class reference page, everything else in the repository (`.tres` files, folders, scripts without a `class_name`) maps to GitHub at the ref being built when `ENGINE_PUBLIC=true`. While the engine repository is private (the default, `ENGINE_PUBLIC` unset or `false`) those paths render as inline code without a link, the "Source:" line of the class pages shows the path as plain code, and the header and footer link only to the `kipukit` organization. Links between pages and to class pages are relative (`../extensibility/#pack-layout`), so they stay in the language of the page that shows them. Images in `docs/guides/images/` and `docs/contributing/images/` are copied, except `diagrams/`: the site draws diagrams from their Mermaid source, so the engine's PNG renders are not used.
- Every page, English or translated, is checked twice for what it renders: raw HTML outside code (write `<pack>` in backticks), event attributes (`onerror`...), and link, image or other URLs that are not `http`, `https`, `mailto` or relative. The sync renders each page with the site's Markdown engine and features (Sätteri with GFM tables, smart punctuation and Starlight's directives, whose content is kept) and fails with the file and line of each problem; there no raw HTML is allowed at all, since the sync adds its own anchors and Mermaid containers after the check. The build runs the same check as a hast plugin next to `codeBreaks` (`scripts/lib/safety.mjs`) and fails on any guide or contributing page that renders unsafe HTML, so the check and the renderer cannot read a page differently. There the only raw HTML allowed is the sync's English anchors and Mermaid containers, and, without a source position, the exact icon SVG of Starlight's asides. A language folder may hold only its glossary, `.md` guide pages (never `.mdx`) and diagram images, as the engine requires, and a symbolic link anywhere the sync reads (a page, an image, a glossary) fails the sync, so a link to a file of the build machine can never be published.
- The class reference runs `godot --headless --doctool ... --gdscript-docs res://engine`, converts the XML (including Godot's BBCode) to one page per `class_name` class under `/docs/<version>/reference/<classname>/` and builds an index grouped by folder. Private members (leading `_`) are skipped; `@tutorial` links point to the guide pages.

The site expects the engine layout `docs/guides` (with a `README.md` index), `docs/contributing` and sources under `engine/`.

### Translated guides

The engine keeps one folder per language next to the English guides: `docs/<lang>/guides/*.md` with the English file names, and `docs/<lang>/glossary.md`, whose front matter gives the language's name (`language`) and the out-of-date note (`outdated_note`). `sync-engine.mjs` finds every `docs/<lang>/` that has a `guides/README.md` (the index the engine also requires) and turns on [Starlight's i18n](https://starlight.astro.build/guides/i18n/) for that version, with English as the root locale:

| Path | Contents |
| --- | --- |
| `/docs/<version>/guides/<name>/` | English |
| `/docs/<version>/<lang>/guides/<name>/` | the translation, or the English page with Starlight's "not available in your language" notice when the page is not translated yet; such a fallback page names the English page as its canonical URL and has `noindex` (`src/routeData.ts`) |
| `/docs/<version>/<lang>/contributing/`, `/docs/<version>/<lang>/reference/` | the English pages (only the guides are translated) |
| `/docs/<version>/<lang>/` | the home page, with the translated index's title and description |

The language menu in the header lists English and every language of the version, by the `language` of each glossary, which may hold only letters, spaces and `.()'-` (the menu shows it as HTML). Links between pages are relative, so a reader stays in their language on a translated page and on an English fallback page alike; paths into the English guides' images keep working, and nothing is copied from `docs/<lang>/` but the pages. Links written with English anchors also work on translated pages: for each translation, the sync compares its headings with those of the English page, as the engine's Guides tab does, and when both have the same heading levels in the same order it adds, before each translated heading, an empty anchor with the English heading's id; when they no longer match it puts the English anchors at the top of the page. `check-anchors.mjs`, which `build-site.sh` runs on every version, fails when a heading has no anchor or when an English anchor is missing from the page of any language. The sidebar group labels (Guides, Contributing, Class reference) stay in English: the glossaries do not name them yet. A translation whose `source_hash` front matter is not the git hash of the English file (`git hash-object docs/guides/<name>.md`) starts with a caution aside holding the `outdated_note`, linked to the English page; `sync-engine.mjs` lists those pages. An engine ref without language folders (older tags) builds as before, in English only. The `/docs/` redirect opens `/docs/latest/<lang>/` when the browser prefers a language that the latest version has.

### Diagrams

Fenced ```` ```mermaid ```` blocks in the guides and contributing pages render as diagrams. `src/plugins/remark-mermaid.mjs` turns them into a container that keeps the source as a plain code block (so Expressive Code never frames it), and `src/scripts/mermaid.js` renders them in the browser with the bundled [Mermaid](https://mermaid.js.org) library (MIT, pinned in `package.json`, no CDN). The library is a separate chunk that the footer script imports only on pages that contain a diagram. The palette follows the Starlight theme and is re-applied when the theme is toggled. A diagram that fails to parse stays visible as its source code; wide diagrams scroll horizontally.

### Versions

Every version is a separate Starlight build with its own base and its own search index:

| Path | Built from |
| --- | --- |
| `/docs/dev/` | the engine `main` branch (`DEV_REF`) |
| `/docs/X.Y.Z/` | the engine tag `vX.Y.Z` (tags without `docs/guides` are skipped) |
| `/docs/latest/` | the newest `vX.Y.Z` tag, else `dev` |

Only final versions count. A trial version, a tag with a suffix such as `v1.0.0-rc.1`, is ignored: it gets no folder, does not appear in the version selector and is never `latest`.

`/docs/` redirects to `/docs/latest/`. `/docs/versions.json` lists the versions; the selector in the header reads it and switches to the same page of another version, or to that version's index when the page does not exist there.

### Build and preview locally

Requirements: Node 22, the headless Godot version pinned in `docs-site/site.mjs`, and a checkout of the engine with its tags.

```sh
cd docs-site && npm ci && cd ..
ENGINE=/path/to/kipukit DEV_REF=main GODOT=/path/to/godot docs-site/scripts/build-site.sh
node docs-site/scripts/check-links.mjs _site
node docs-site/scripts/check-seo.mjs _site
python3 -m http.server -d _site 8000
```

`build-site.sh` assembles `_site/` from all documentation versions and the landing. It runs `check-anchors.mjs` on every documentation version. `build-landing.sh` copies the tracked files outside `docs-site/`, except for `.github/`, `README.md` and dot files, and builds the landing in every language. The root `robots.txt` advertises `sitemap-index.xml`, which lists the landing sitemap and the canonical, indexable pages in the latest docs. The docs list `hreflang` alternates only when the translated page exists. Development and numbered versions use `noindex, follow`. Set `WORK` to keep the engine snapshots between runs.

To work on a single version: `node docs-site/scripts/sync-engine.mjs --engine <path> --version dev --ref main`, then `cd docs-site && DOCS_VERSION=dev npx astro dev` (served under `/docs/dev/`). `npm test` runs the unit tests of the generator.

## Translating

Anyone can translate Kipukit into their language, in two separate places:

- **The guides** live in the engine repository. Its page [Translating the guides](https://kipukit.github.io/docs/dev/contributing/translating/) (`docs/contributing/translating.md` in the engine) explains how to start a language, what stays in English, the glossary and how to keep a page up to date. Once merged there, the guides appear on this site with the next build.
- **The landing page** lives here, in one file per language: `docs-site/landing/i18n/<code>.json`. You only need a GitHub account and a browser; the steps follow.

**A translation pull request changes only the files of its own language**: here, its one `docs-site/landing/i18n/<code>.json` file. A pull request that changes anything else (another language's file, `en.json`, a script, a style, a workflow) is not treated as a translation: it is reviewed as any other pull request, line by line. The same holds in the engine for `docs/<code>/`.

### Translate the landing page on GitHub

1. Pick your language code: lowercase, two or three letters, then `_` and the region for a regional variant, as in the guides: `fr`, `de`, `pt_br`. Your file will be `fr.json`, `pt_br.json`...
2. Open [`en.json`](https://github.com/kipukit/kipukit.github.io/blob/main/docs-site/landing/i18n/en.json) and press the "Copy raw file" button (two overlapping squares, above the text).
3. Open [the language folder](https://github.com/kipukit/kipukit.github.io/tree/main/docs-site/landing/i18n), then "Add file" → "Create new file". GitHub offers to copy the repository to your account first (a fork); accept.
4. Type the file name (`fr.json`), paste the English text, and translate it (see "What to translate" below).
5. Press "Commit changes...", then "Propose changes". GitHub opens a page titled "Comparing changes".
6. Add the translation checklist to the pull request: in the address bar, add `&template=translation.md` at the end of the address (or `?template=translation.md` if the address has no `?`), and press Enter. The address looks like
   `https://github.com/kipukit/kipukit.github.io/compare/main...YOUR-NAME:kipukit.github.io:patch-1?expand=1&template=translation.md`,
   with your GitHub name and the branch name GitHub gave your change. If the checklist does not show, copy it from [the template](.github/PULL_REQUEST_TEMPLATE/translation.md).
7. Press "Create pull request", fill in the checklist, and create it.
8. Wait for the checks at the bottom of the pull request. The **Translations** check must be green: when it is red, open "Details" to read which string to fix, edit your file on GitHub (the pencil on the "Files changed" tab, or in your fork) and commit again; the check runs again on its own. The first time you contribute, a maintainer may have to approve the checks before they run.

To change an existing language, open its file, press the pencil ("Edit this file") and follow steps 5 to 8.

### What to translate

The file is a list of **keys** and **texts**. The key is the part before the colon, in quotes; the page looks it up by that name, so it stays exactly as it is. The text after the colon is what you translate:

```json
"speciesCount": "{count} species",
"fieldName": "Name",
```

becomes, in `fr.json`:

```json
"speciesCount": "{count} espèces",
"fieldName": "Nom",
```

A word in curly braces, such as `{count}` or `{layer}`, is a **placeholder**: the page puts a number or a name there. Keep it exactly as written, braces included; you can move it inside the sentence. Also:

- Keep the quotes, commas, colons and braces of the file as they are, and translate only between the quotes of each text.
- Code, KipuScript commands, flag names and the labels that name editor UI (Map, Layers, Database...) stay in English.
- No `<` or `>` (the check allows one only in a string whose English text on `main` has one too, and none does today), and no em dashes (—). The demo lines (`sayLuck`, `sayTakeMap`, `sayTakeMapOld`, `sayTakeMapNew`) have no `"` and no line breaks, and `sayTakeMap` differs from `sayTakeMapOld`.
- A text you leave out shows in English on your page. The Translations check lists them as a warning; it fails only for keys that `en.json` does not have, changed placeholders, empty texts and the characters above.

A new language shows a note at the bottom of its page saying it is a community translation, until the maintainer adds it to `docs-site/landing/lib/maintained.mjs`. The languages listed there (English, Spanish, Catalan) must have every string.

### What the Translations check does

`.github/workflows/translations.yml` runs on pull requests that change a language file. It runs the checks as they are on `main`, not as the pull request has them, and it never checks out or runs the pull request's code: it reads the changed paths and the language files through the GitHub API as data (`docs-site/scripts/pull-translations.mjs`). It fails when a file in a language folder is not of the folder's type (`<code>.json` in the landing folder; only `.md` pages, never `.mdx`, in a docs language folder), and runs `landing-strings.test.mjs` on the language files, which fails on a string with `<` or `>` when the same string of `en.json` on `main` (the checkout that runs the test, not the pull request's `en.json`) has none. It then reports whether the pull request touches anything else: "Translation only" as a notice, or a warning listing the other files, counting both sides of a renamed file. That report never fails the check; it tells the reviewer at a glance whether the pull request is a translation or has to be reviewed as any other. Because the workflow runs from `main`, a change to it takes effect once merged. GitHub blocks `pull_request_target` on public repositories by default, so the repository has an Actions policy, "Allow pull_request_target for Translations" (Settings > Actions > Policies), that allows the event for `.github/workflows/translations.yml` only. Without it every run ends in `startup_failure` with no jobs.

To run the same checks locally (optional): `npm test` in `docs-site/`, `node docs-site/scripts/translation-scope.mjs origin/main`, and `docs-site/scripts/build-landing.sh` to look at the page.

## Deployment

`.github/workflows/pages.yml` builds on pull requests, pushes to `main`, manual runs and `repository_dispatch` events of type `engine-updated`, and deploys to GitHub Pages from `main` only. Pull requests from forks get no secrets, so they cannot read the engine: for them it builds the landing page only. On any other event a missing `ENGINE_DEPLOY_KEY` fails the build, so the site is never deployed without `/docs/`. Two one-time setup steps are needed before it can work:

1. Give the workflow access to the private engine: create an SSH key pair, add the public key as a read-only deploy key of `kipukit/kipukit`, and store the private key in this repository as the Actions secret `ENGINE_DEPLOY_KEY`.
2. Switch Pages to the workflow: in Settings, Pages, set Source to "GitHub Actions" (it is "Deploy from a branch" today).

The engine's `notify_website.yml` workflow sends `repository_dispatch` with event type `engine-updated` to this repository when `main` changes classes or docs and on every release tag, so the docs rebuild on their own. It authenticates with the engine secret `WEBSITE_DISPATCH_TOKEN`, a fine-grained token owned by the `kipukit` organization with Contents read and write on this repository.
