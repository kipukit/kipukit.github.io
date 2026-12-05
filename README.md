# kipukit.github.io

The landing page of [Kipukit](https://github.com/kipukit), a monster-taming RPG framework for Godot. It is a plain static site with no build step: `index.html`, the brand files it uses in `brand/` (copied from [kipukit/brand](https://github.com/kipukit/brand)) and the page's styles and scripts in `assets/`.

## Preview locally

Serve the folder over HTTP (the page loads ES modules, so opening the file directly does not work):

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Files

| Path | Contents |
| --- | --- |
| `index.html` | The page, with its copy, page CSS and the editor mock-ups |
| `brand/` | Logo, lockup, animated logo, favicon and social preview from the brand kit |
| `assets/` | The design system: tokens, layout, motion, UI fragment, diagram, effect and moment scripts the page uses |

Kipukit is not affiliated with or endorsed by the Godot Foundation.
