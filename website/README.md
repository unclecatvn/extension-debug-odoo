# Website

Landing page for Odoo Debug: https://odoo-debug.unclecatvn.com/

`npm run website` (`scripts/website.ts`) builds this folder into `dist/`, which is not committed; `.github/workflows/pages.yml` does the same and publishes it to GitHub Pages on every push to `main` that touches the site or the extension, at the custom domain set in the repository's Settings → Pages (an Actions deploy ignores a `CNAME` file). Preview: `npm run website && python3 -m http.server -d website/dist`.

| Folder | What |
|---|---|
| `pages/` | one `.html`, `.css` and `.js` per page: `home` (`/` and `/<lang>/`) and `guide` (`/debug-mode/`, English). They only list the parts they are made of |
| `sections/<name>/` | a section of the landing page: its markup, its look, and its script if it needs one |
| `shared/` | what more than one part uses: the colours (`tokens.css`), the top bar, the footer, the calm sections' lists, a scene's heading and when it plays (`scene.css`, `scene.js`), the drawn browser and Odoo (`drawn.css`, `odoo-*.html`) |
| `i18n/` | the translations, one JSON per language |
| `demo/` | the live demo ([below](#the-live-demo)) |
| `public/` | copied to the root as they are: the icon, the film, `robots.txt`, `llms.txt`, the IndexNow key |
| `screenshots/` | shared with the repository READMEs: regenerate an image once, both pick it up |

In the HTML, `<!-- include shared/header.html home="/" -->` puts a file there, and `{{home}}` in it is that value. The lists of themes and languages, the `hreflang` links and `sitemap.xml` are written by the build from the extension's own lists (`src/extension/settings.ts`, `src/i18n/i18n.ts`) and `i18n/`.

## Colour

Every colour comes from the theme, and only `shared/tokens.css` names one (`tests/unit/website/contrast.test.ts` checks both that and the contrast, in every theme):

1. **The theme** gives eleven tokens, `--t-*`. System, Light and Dark are the site's, in `tokens.css`; the nine editor themes are read by the build from the panel's stylesheet (`src/ui/panel.css`).
2. **The ground** turns them into roles: `data-ground="page"`, `alt` (the two take turns), `deep` (the night of Security and Perf) or `flood` (the accent: the hero and the closing) on an element sets its background and text, and `--ink`, `--soft`, `--rule`, `--tint`, `--fill`, `--hi`, `--good`… for everything in it.

A section's stylesheet uses the roles and does not know the theme or its ground. A box that stands on another ground takes its own `data-ground`.

The visitor's choice is under one key, `localStorage.theme`, that the demo and its popup read and write too; it is applied in `<head>`, before paint.

## Scenes

Each scene opens with the same block, `.ask`: the question, one sentence, the tab that answers it, at one size and from the shared edge. The picture under it is the scene's own. [PLAN-4.md](../docs/design/website/PLAN-4.md) says why; [PLAN-2.md](../docs/design/website/PLAN-2.md) what each picture is about.

`scene.js` puts three classes on each `.scene`: `.wait` holds its start, `.seen` plays it, once and for good, when a third of it is on screen, and `.in` is there while it is on screen. A section with `data-plays` is started by its own script, when its picture is there. The finished state is the default style and loops run only under `.in`. With no script, or with reduced motion, no scene gets any of them, so every one shows its finished state.

The hero plays itself, the tour: a cursor clicks the next question every 6 s in the live demo. It waits while it is off screen, in a tab at the back or under the film, and while the visitor's pointer moves over the demo. It ends at the first thing they do there, at a question they pick, and at the button at the end of the row, which then offers it again.

## Keep it smooth

What was measured at 2550×1210 and two pixels per CSS pixel, and what the page does about it:

- On a laptop's battery, a video at 30 frames a second made Chrome draw the whole page at 30, also after the video was paused, hidden or gone. Hence no video on the page itself, only in its dialog.
- At 20% of battery Chrome's Energy Saver holds every page at 30: measure on mains power, or a blank page first.
- Animate `transform` and `opacity`. While scrolling, set them on the element that moves, not as a custom property on a parent: every descendant would be restyled in each frame.
- `content-visibility: auto` on the big pictures (`.sky`, the View stage, the Security world, the Menus drum) drops their layers while they are away. It is only for boxes whose size does not come from what is in them, so that nothing on the page moves; `overflow-clip-margin` leaves room for what runs out of them.
- No selector may match everything in a scene (`.scene:not(.in) *`): it would restyle the scene each time it enters or leaves.
- At rest nothing runs but the Code scene's caret and the two calls of the Privacy picture, and only while they are on screen.

## The live demo

`demo/` is the page inside the first screen's window, and works alone at `/demo/`: the extension's own built code on a small Odoo that answers in the browser. Nothing of the extension is changed for it. The landing page drives it through `window.demo`.

| File | What |
|---|---|
| `demo/index.html` | sends Odoo's routes to `server.js`, then loads the extension's content scripts as Chrome would |
| `demo/data.json` | the snapshot the server answers from: sample records and view definitions of Odoo Community 18 (LGPL-3), recorded by `tools/demo-data.mjs` |
| `demo/server.js` | Odoo's routes: a small ORM over the snapshot's rows, recorded answers for what only Odoo computes, a plain error for the rest |
| `demo/odoo.js`, `demo/odoo.css` | the webclient: the list and the form, drawn from Odoo's own views |
| `demo/py.js` | the Python expressions of those views and rules |
| `demo/chrome.js` | `chrome.*` for the extension's scripts |
| `demo/demo.js` | `window.demo`: the answer to each question, in the real panel |
| `dist/demo/ext/` | the extension, built and minified |

## Languages

Each key of `i18n/<lang>.json` is the English text of a `data-i18n` element, exactly as written in the HTML, tags included. Two more keys are the page's `<title>` and its meta description. The build names what is not translated (it stays English) and what is no longer on the page (delete it). A new language is a JSON file here.

## The rest

- The films, `public/films/` ([PLAN.md](../docs/design/film/PLAN.md)): `intro` presents the product and opens from the hero; the others show one tab each and open from its scene. One dialog plays them all (`sections/film/`), and fetches a film only when it is opened. `npm run film -- <name>` renders one.
- `public/<key>.txt` is the IndexNow key: the Pages workflow sends the sitemap's URLs to IndexNow after each publish, which is how Bing learns of them.
- `public/llms.txt` says what the page says, as plain text for AI assistants that read it (llmstxt.org). When the page's facts change (versions, browsers, tabs), change it too.
