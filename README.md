# kipukit.github.io

Kipukit website: a monster-taming RPG framework for Godot.

The site is one GitHub Pages deployment with two parts:

- the landing page at `/` (English), `/es/` (Spanish) and `/ca/` (Catalan): one Astro page rendered once per language from `docs-site/landing/`, plus static files tracked at the repository root;
- the documentation at `/docs/`: an [Astro Starlight](https://starlight.astro.build) project in `docs-site/`, generated from the engine repository ([kipukit/kipukit](https://github.com/kipukit/kipukit), private) and built once per version.

Generated content is never committed. `docs-site/src/content/docs`, `docs-site/src/generated`, `docs-site/public/images`, `docs-site/dist`, `docs-site/dist-landing` and `_site` are build outputs.

## Landing page

The page is `docs-site/landing/components/Landing.astro`, built by its own Astro config (`docs-site/landing.config.mjs`, apart from Starlight) with Astro's i18n routing: English at `/`, every other language at `/<locale>/`. Its stylesheet, script, map tiles, brand files and design system files stay at the repository root and are copied as they are.

To build and preview only the landing (no engine or Godot needed):

```sh
cd docs-site && npm ci && cd ..
docs-site/scripts/build-landing.sh
python3 -m http.server -d _site 8000
```

Then open <http://localhost:8000/>, <http://localhost:8000/es/> and <http://localhost:8000/ca/>.

### Languages

Every word on the page comes from one JSON file per language in `docs-site/landing/i18n/` (`en.json`, `es.json`, `ca.json`): the title, description and social tags, the copy, the table, the aria labels, and the strings the working panels show (the demo button, the dialogue in the sample event script). The page embeds the panel strings as JSON and `js/editor.js` reads them from there. Code, KipuScript commands, flag names and GDScript stay in English in every language, and so do the labels that name editor UI (Map, Layers, Database, Species...) because the Kipukit editor plugins are English only; they are still in the files so they can follow when the plugins are translated.

To add a language, copy `en.json` to `<locale>.json` (for example `fr.json`) and translate it: the config reads the folder, so the page appears at `/<locale>/` with its `lang`, `hreflang` alternates and a link in the language switcher, which lists every other language. `npm test` checks that all the files have the same keys in the same order, the `{placeholders}` of `en.json`, and no empty strings. The Docs links point to the same `/docs/` from every language, which opens the guides in the browser's language when they are translated.

`docs-site/landing/lib/maintained.mjs` lists the languages the maintainer keeps up to date (`en`, `es`, `ca`). Any other language shows `footer.community` at the bottom of the page: a note that it is a community translation, linking to [Translating](#translating).

### Files

| Path | Contents |
| --- | --- |
| `docs-site/landing/components/Landing.astro` | The page, with the Godot editor mock-ups |
| `docs-site/landing/i18n/*.json` | The page's words, one file per language |
| `docs-site/landing/pages/` | The routes: `/` and `/<locale>/` |
| `docs-site/landing.config.mjs` | The landing's Astro config (base `/`, i18n, no HTML compression so the mock-ups keep their spaces) |
| `docs-site/scripts/build-landing.sh` | Copies the root static files and builds the pages into `_site` (or the folder given) |
| `css/kipukit.css` | The page's own styles, including the Godot editor look |
| `js/editor.js` | The working panels: map layers drawn on a canvas, the event script editor with suggestions, the live git diff, and the Packs and Database panels, each with an idle demo |
| `art/tiles.png` | The 25 tiles the map uses, cropped from Kenney's Tiny Town (CC0) |
| `brand/` | Logo, lockup, animated logo, favicon and social preview from the brand kit |
| `assets/` | The parts of the design system the page loads: tokens, layout, motion and one moment (MIT, see `assets/LICENSE`) |

## Documentation

### What is generated

`docs-site/scripts/sync-engine.mjs` turns an engine checkout into Starlight content:

- `docs/guides/*.md` and `docs/contributing/*.md` become `/docs/<version>/guides/<name>/` and `/docs/<version>/contributing/<name>/`. The file name is kept as it is (`event_system`, not `event-system`), the `README.md` of each folder becomes the section index, the H1 becomes the page title, and the numbered list of the index sets the sidebar order. Heading anchors follow the GitHub slug rules, so `#anchors` from the editor plugin and from the Markdown keep working.
- Links are rewritten: other guides map to site pages, `.gd` files with a `class_name` map to their class reference page, everything else in the repository (`.tres` files, folders, scripts without a `class_name`) maps to GitHub at the ref being built when `ENGINE_PUBLIC=true`. While the engine repository is private (the default, `ENGINE_PUBLIC` unset or `false`) those paths render as inline code without a link, the "Source:" line of the class pages shows the path as plain code, and the header and footer link only to the `kipukit` organization. Images in `docs/*/images/` are copied.
- The class reference runs `godot --headless --doctool ... --gdscript-docs res://engine`, converts the XML (including Godot's BBCode) to one page per `class_name` class under `/docs/<version>/reference/<classname>/` and builds an index grouped by folder. Private members (leading `_`) are skipped; `@tutorial` links point to the guide pages.

The site expects the engine layout `docs/guides` (with a `README.md` index), `docs/contributing` and sources under `engine/`.

### Translated guides

The engine keeps one folder per language next to the English guides: `docs/<lang>/guides/*.md` with the English file names, and `docs/<lang>/glossary.md`, whose front matter gives the language's name (`language`) and the out-of-date note (`outdated_note`). `sync-engine.mjs` finds every `docs/<lang>/` that has a `guides/` folder and turns on [Starlight's i18n](https://starlight.astro.build/guides/i18n/) for that version, with English as the root locale:

| Path | Contents |
| --- | --- |
| `/docs/<version>/guides/<name>/` | English |
| `/docs/<version>/<lang>/guides/<name>/` | the translation, or the English page with Starlight's "not available in your language" notice when the page is not translated yet |
| `/docs/<version>/<lang>/contributing/`, `/docs/<version>/<lang>/reference/` | the English pages (only the guides are translated) |
| `/docs/<version>/<lang>/` | the home page, with the translated index's title and description |

The language menu in the header lists English and every language of the version. Links in a translated page stay in its language, images in `docs/<lang>/guides/images/` go to `/docs/<version>/images/<lang>/guides/`, and paths into the English guides keep working. A translation whose `source_hash` front matter is not the git hash of the English file (`git hash-object docs/guides/<name>.md`) starts with a caution aside holding the `outdated_note`, linked to the English page; `sync-engine.mjs` lists those pages. An engine ref without language folders (older tags) builds as before, in English only. The `/docs/` redirect opens `/docs/latest/<lang>/` when the browser prefers a language that the latest version has.

### Diagrams

Fenced ```` ```mermaid ```` blocks in the guides and contributing pages render as diagrams. `src/plugins/remark-mermaid.mjs` turns them into a container that keeps the source as a plain code block (so Expressive Code never frames it), and `src/scripts/mermaid.js` renders them in the browser with the bundled [Mermaid](https://mermaid.js.org) library (MIT, pinned in `package.json`, no CDN). The library is a separate chunk that the footer script imports only on pages that contain a diagram. The palette follows the Starlight theme and is re-applied when the theme is toggled. A diagram that fails to parse stays visible as its source code; wide diagrams scroll horizontally.

### Versions

Every version is a separate Starlight build with its own base and its own search index:

| Path | Built from |
| --- | --- |
| `/docs/dev/` | the engine `main` branch (`DEV_REF`) |
| `/docs/X.Y.Z/` | the engine tag `vX.Y.Z` (tags without `docs/guides` are skipped) |
| `/docs/latest/` | the newest stable tag, else the newest prerelease tag, else `dev` |

`/docs/` redirects to `/docs/latest/`. `/docs/versions.json` lists the versions; the selector in the header reads it and switches to the same page of another version, or to that version's index when the page does not exist there.

### Build and preview locally

Requirements: Node 22, Godot 4.7.2 (headless) and a checkout of the engine with its tags.

```sh
cd docs-site && npm ci && cd ..
ENGINE=/path/to/kipukit DEV_REF=main GODOT=/path/to/godot docs-site/scripts/build-site.sh
node docs-site/scripts/check-links.mjs _site
python3 -m http.server -d _site 8000
```

`build-site.sh` assembles `_site/`: the landing (`build-landing.sh`: every tracked file at the repository root except `docs-site/`, `.github/`, `README.md` and dot files, plus the page in every language), then all documentation versions. Set `WORK` to keep the engine snapshots between runs.

To work on a single version: `node docs-site/scripts/sync-engine.mjs --engine <path> --version dev --ref main`, then `cd docs-site && DOCS_VERSION=dev npx astro dev` (served under `/docs/dev/`). `npm test` runs the unit tests of the generator.

## Translating

Anyone can translate Kipukit into their language, in two separate places:

- **The guides** live in the engine repository. Its page [Translating the guides](https://kipukit.github.io/docs/dev/contributing/translating/) (`docs/contributing/translating.md`) explains how to start a language, what stays in English, the glossary and how to keep a page up to date. Once merged there, the guides appear on this site with the next build.
- **The landing page** lives here, in one file per language: `docs-site/landing/i18n/<lang>.json` (see [Languages](#languages)). Copy `en.json`, translate the strings, keep the keys and the `{placeholders}`, run `npm test` in `docs-site/`, and open the pull request with the translation template by adding `?template=translation.md` to the address of the page that opens it. A new language shows the community translation note until it is added to `maintained.mjs`.

A landing translation changes only its own file. The **Translations** workflow checks the file against `en.json` and reports whether the pull request touches anything else: "Translation only" as a notice, or a warning with the list of other files. The report never fails the check; it tells the reviewer at a glance what kind of change it is.

## Deployment

`.github/workflows/pages.yml` builds on pull requests, pushes to `main`, manual runs and `repository_dispatch` events of type `engine-updated`, and deploys to GitHub Pages from `main` only. Pull requests from forks get no secrets, so they cannot read the engine: for them it builds the landing page only. Two one-time setup steps are needed before it can work:

1. Give the workflow access to the private engine: create an SSH key pair, add the public key as a read-only deploy key of `kipukit/kipukit`, and store the private key in this repository as the Actions secret `ENGINE_DEPLOY_KEY`.
2. Switch Pages to the workflow: in Settings, Pages, set Source to "GitHub Actions" (it is "Deploy from a branch" today).

The engine's `notify_website.yml` workflow sends `repository_dispatch` with event type `engine-updated` to this repository when `main` changes classes or docs and on every release tag, so the docs rebuild on their own. It authenticates with the engine secret `WEBSITE_DISPATCH_TOKEN`, a fine-grained token owned by the `kipukit` organization with Contents read and write on this repository.

### Pull request previews

Every pull request build uploads the site as the `preview` artifact. `.github/workflows/preview.yml` runs after it, in this repository's context, and publishes that artifact to [Cloudflare Pages](https://pages.cloudflare.com/) (free plan) at `https://pr-<number>.kipukit-previews.pages.dev/`, then comments the address on the pull request and updates the comment on every push. Each pull request gets its own address at the root of a domain, so the site's absolute paths work as on kipukit.github.io, and it opens on a phone.

It is safe for pull requests from forks: the fork's build has no secrets, and the preview workflow never runs the fork's code. It only uploads the built files (after removing `_worker.js`, the one file that Cloudflare would run), and deploys only when the artifact's pull request still points at the commit that was built.

Previews stay off until this one-time setup is done:

1. Create a free Cloudflare account and a Pages project named `kipukit-previews` with direct upload (Workers and Pages, Create, Pages, "Upload assets"; or `npx wrangler pages project create kipukit-previews --production-branch main`). Another name works if you set it in the Actions variable `PREVIEW_PROJECT`.
2. Create an API token with the permission "Account, Cloudflare Pages, Edit" and store it in this repository as the Actions secret `CLOUDFLARE_API_TOKEN`; store the account id (shown on the dashboard) as `CLOUDFLARE_ACCOUNT_ID`.

Until then the workflow notes that previews are off and succeeds. A preview can also be opened by hand: download the `preview` artifact from the run, unzip it and serve `site/` with `python3 -m http.server -d site 8000`.

Kipukit is not affiliated with or endorsed by the Godot Foundation.
