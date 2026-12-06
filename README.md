# kipukit.github.io

Kipukit website: a monster-taming RPG framework for Godot.

The site is one GitHub Pages deployment with two parts:

- the landing page at `/`: plain static files tracked at the repository root, copied as they are;
- the documentation at `/docs/`: an [Astro Starlight](https://starlight.astro.build) project in `docs-site/`, generated from the engine repository ([kipukit/kipukit](https://github.com/kipukit/kipukit), private) and built once per version.

Generated content is never committed. `docs-site/src/content/docs`, `docs-site/src/generated`, `docs-site/public/images`, `docs-site/dist` and `_site` are build outputs.

## Landing page

The landing page has no build step: `index.html`, its stylesheet in `css/`, its script in `js/`, the map tiles in `art/`, the brand files it uses in `brand/` (copied from [kipukit/brand](https://github.com/kipukit/brand)) and the design system files in `assets/`.

To preview only the landing, serve the repository root over HTTP (the page loads ES modules, so opening the file directly does not work):

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

### Files

| Path | Contents |
| --- | --- |
| `index.html` | The page, with its copy and the Godot editor mock-ups |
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

`build-site.sh` assembles `_site/`: every tracked file at the repository root except `docs-site/`, `.github/`, `README.md` and dot files, plus all documentation versions. Set `WORK` to keep the engine snapshots between runs.

To work on a single version: `node docs-site/scripts/sync-engine.mjs --engine <path> --version dev --ref main`, then `cd docs-site && DOCS_VERSION=dev npx astro dev` (served under `/docs/dev/`). `npm test` runs the unit tests of the generator.

## Deployment

`.github/workflows/pages.yml` builds on pull requests, pushes to `main`, manual runs and `repository_dispatch` events of type `engine-updated`, and deploys to GitHub Pages from `main` only. Two one-time setup steps are needed before it can work:

1. Give the workflow access to the private engine: create an SSH key pair, add the public key as a read-only deploy key of `kipukit/kipukit`, and store the private key in this repository as the Actions secret `ENGINE_DEPLOY_KEY`.
2. Switch Pages to the workflow: in Settings, Pages, set Source to "GitHub Actions" (it is "Deploy from a branch" today).

The engine's `notify_website.yml` workflow sends `repository_dispatch` with event type `engine-updated` to this repository when `main` changes classes or docs and on every release tag, so the docs rebuild on their own. It authenticates with the engine secret `WEBSITE_DISPATCH_TOKEN`, a fine-grained token owned by the `kipukit` organization with Contents read and write on this repository.

Kipukit is not affiliated with or endorsed by the Godot Foundation.
