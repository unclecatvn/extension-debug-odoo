# Website

Landing page for Odoo Debug: https://odoo-debug.unclecatvn.com/

Static files, and one step: `npm run website` (`scripts/website.ts`) writes the page in each language, `<lang>/index.html`, from `index.html` and `i18n/`, builds the extension into `demo/ext/` for the live demo, and writes `themes.css` from the panel's own. The first two are not committed. `.github/workflows/pages.yml` runs the step and publishes this folder to GitHub Pages on every push to `main` that touches it or the extension, at the custom domain set in the repository's Settings → Pages (an Actions deploy ignores a `CNAME` file). Preview locally with `npm run website && python3 -m http.server -d website`. Paths in `index.html` start at `/`: the same file is served from `/` and from `/<lang>/`.

`screenshots/` is shared with the repository READMEs: regenerate an image once, both pick it up.

## The page

`index.html` is, in order: the first screen, a cobalt band with the nine questions running past and a link to each tab's scene, the nine scenes (View, Record, RPC, Code, Security, Perf, then Translations, Apps and Menus together), the film band, then Install, Privacy, FAQ and the closing. [PLAN-2.md](../docs/design/website/PLAN-2.md) says what each scene is for, [PLAN-3.md](../docs/design/website/PLAN-3.md) how the live demo works.

The first screen has one question per tab of the panel as its title, and under it a drawn browser window whose tabs are the questions and whose page is the live demo. Each question has its own ground behind the window, in its tab's colour, which floods the hero as a disc from the point of the click; a mark that goes round what the question is about; and a card with the short answer over the window's edge. It plays itself, the tour: a cursor clicks the next question every 6 s. The tour waits while it is off screen, in a tab at the back or under the film, and while the visitor's pointer moves over the demo. It ends at the first thing they do in the demo (a click, a key, the toolbar icon, "Start over"), at a question they pick, and at the button at the end of the row, which then offers it again. A tab clicked in the panel comes back as a message and picks its question.

| File | What |
|---|---|
| `site.css` | the tokens, the top bar, the first screen, the calm sections (Install, Privacy, FAQ) and the footer; the guide uses it too |
| `scenes.css` | the look and the movement of each scene (`.s-view`, `.s-record`, and so on), landing page only |
| `themes.css` | the palettes of the extension's nine editor themes; written, not edited |
| `site.js` | the sticky top bar, the narrow page's menu, the theme, the GitHub star count and release number (left out if the fetch fails); the guide uses it too |
| `languages.js` | the language list, and the first visit's way to the browser's language |
| `film.js` | the film's dialog and the muted loop in the film band |
| `hero.js` | the first screen: titles, grounds, the mark, the tour, the demo and the extension's popup |
| `scenes.js` | when each scene plays, and what CSS cannot do in them |

The theme button lists the extension's own themes (System, Light, Dark and the nine editor themes), under one key, `localStorage.theme`, that the demo's popup reads and writes too. The choice colours the neutral parts, the window and the demo; the scenes keep their own grounds. The saved one is applied in `<head>`, before paint.

`scenes.js` and `scenes.css` meet in three classes on each `.scene`: `.wait` holds its start, `.seen` plays it, once and for good, when a third of the scene (or its picture, where the heading alone is a third) is on screen, and `.in` is there while the scene is on screen. The finished state is the default style and loops run only under `.in`. With no script, or with reduced motion, no scene gets any of them, so every one shows its finished state. The three parts of the last scene (`.s-trio`) wait and play one by one.

`intro.mp4` (65 s, 1920×1080, 13 MB) is fetched only when the dialog is opened. `intro-loop.mp4` is the film band's moving picture, seven shots of it at 960×540 without sound, with `intro-poster.jpg` under it until it plays. Cut it again when the film changes, and keep it at 60 frames a second:

```sh
f=; n=0
for shot in 3.4:2 6.6:2.3 15.7:1.6 23.4:1.2 30.4:1.9 42.8:2.7 59.4:1.7; do # start:seconds, in the film
  f="$f[0:v]trim=start=${shot%:*}:duration=${shot#*:},setpts=PTS-STARTPTS[v$n];"; n=$((n + 1))
done
ffmpeg -i intro.mp4 -filter_complex "$f[v0][v1][v2][v3][v4][v5][v6]concat=n=7,scale=960:540:flags=lanczos[v]" -map '[v]' -an -c:v libx264 -preset veryslow -crf 24 -pix_fmt yuv420p -movflags +faststart intro-loop.mp4
```

## Keep it smooth

What was measured at 2550×1210 and two pixels per CSS pixel, and what the page does about it:

- On a laptop's battery, a video at 30 frames a second made Chrome draw the whole page at 30, also after the video was paused, hidden or gone. Hence the loop at 60.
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
| `demo/ext/` | the extension, built and minified (not committed) |

## Languages

`i18n/` holds one JSON file per language (the extension's ten, English excepted: it is the page itself). Each key is the English text of a `data-i18n` element of `index.html`, exactly as written there, HTML included; a missing key shows the English. Two more keys are the page's `<title>` and its meta description. Each language has its own URL so that search engines index it: a new language is a JSON file here, a `hreflang` link and a line of the language list in `index.html`, and a line of `sitemap.xml`.

## The rest

`debug-mode/` is a guide to Odoo's debug mode (English), for people who search how to turn it on. It is built from the landing page's parts: `site.css`, `themes.css`, the same top bar (without the language list: the guide is English only) and footer, and `site.js`. A change to the top bar or the footer of `index.html` is made here too.

The logo and favicon use `icon.svg`, the original extension artwork from `assets/icons/icon.svg`.

`<key>.txt` is the IndexNow key: the Pages workflow sends the sitemap's URLs to IndexNow after each publish, which is how Bing learns of them.

`llms.txt` says what the page says, as plain text for AI assistants that read it (llmstxt.org). When the page's facts change (versions, browsers, tabs), change it too.
