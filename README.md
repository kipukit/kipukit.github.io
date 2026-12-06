# kipukit.github.io

The landing page of [Kipukit](https://github.com/kipukit), a monster-taming RPG framework for Godot. It is a plain static site with no build step: `index.html`, its stylesheet in `css/`, the brand files it uses in `brand/` (copied from [kipukit/brand](https://github.com/kipukit/brand)) and the design system files in `assets/`.

## Preview locally

Serve the folder over HTTP (the page loads ES modules, so opening the file directly does not work):

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Files

| Path | Contents |
| --- | --- |
| `index.html` | The page, with its copy and the Godot editor mock-ups (Inspector, Script, Packs, Map and Database panels) built in HTML |
| `css/kipukit.css` | The page's own styles, including the Godot editor look of the mock-ups |
| `brand/` | Logo, lockup, animated logo, favicon and social preview from the brand kit |
| `assets/` | The parts of the design system the page loads: tokens, layout, motion and one moment (MIT, see `assets/LICENSE`) |

Kipukit is not affiliated with or endorsed by the Godot Foundation.
