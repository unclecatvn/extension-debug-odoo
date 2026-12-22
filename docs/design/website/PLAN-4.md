# Website, fourth round: one palette, fewer scenes (2026-12-22)

Status: approved and built (2026-12-22), with one more request: optimised, clean code, sensible folders, nothing repeated. See "As built" at the end.

The owner on the page of PLAN-3.md: the website is very messy, its colours do not agree when the theme changes; change the whole website.

## What is wrong

Seen on `/vi/` at 1440×900 in Light, Dark, Dracula and Solarized Light.

1. **Most of the page ignores the theme.** From the questions band to Perf, and on Menus, Apps and the film, the grounds are the same in all four themes; the hero's ground too. Only the header, the window, Translations, Install, Privacy, FAQ and the end follow. This was a decision (PLAN-3: "the scenes keep their own grounds"). It is withdrawn.
2. **Too many colours.** One scroll crosses mint, cobalt, pale mint, violet, raspberry, amber, black, orange, bottle green and mint again. `scenes.css` has 80 different hex values, `site.css` 99.
3. **The same thing said again.** A question is a tab of the hero, a line of the running type, a tile of the strip and the title of its scene. The film has a button in the hero and a section.
4. **No fixed place for anything.** Titles sit left, centred or right, the tab's name above, below or beside the text. The two stylesheets have 133 different `font-size` values.
5. **Two theme systems.** System / Light / Dark are the site's own aubergine and mint; the editor themes come from the panel by another path.

## Colour: every pixel from the theme

- `themes.css` gives the same 11 tokens (`bg surface fg muted line accent on-accent ok warn err info`) to **all** themes, Light and Dark included. The branch in `site.css` that maps the editor themes apart goes.
- Light and Dark keep the brand: aubergine and mint, written as those 11 tokens. The only palette written by hand.
- Three grounds, no others:

| Ground | Made of | Where |
|---|---|---|
| page | `surface`, or `bg` for the alternate section | most of the page |
| deep | light themes: `fg` as ground; dark themes: `bg` | Security + Perf, one night |
| flood | `accent`, text `on-accent` | hero and closing |

- One highlight, `accent`. `ok` / `warn` / `err` only for a state (allowed, slow, denied), never decoration. A tab no longer has a colour: its icon and name identify it.
- Tints are `color-mix()` of tokens. No hex in `scenes.css`, none in `site.css` outside the brand palette.
- Fixed on purpose: the logo, the film, the Chrome Web Store picture.
- `on-accent` on `accent` is 5.1:1 or better in the nine editor themes, so the flood can carry text. `ok`, `warn` and `err` fall to 3.0:1 on `surface` in some (Solarized Light, Nord): large type and marks only, small text stays `fg`. On the deep ground of a light theme they are mixed towards `surface`.

## Page: from 16 parts to 10

Still a world and a movement per scene ("đơn điệu" was the complaint of the first two rounds): the variety comes from the composition and the motion, not from the ground's colour.

| # | Part | Ground | Change |
|---|---|---|---|
| 1 | Hero, live demo | flood | kept; one ground, the motif behind changes with the question |
| 2 | View, sheets in 3D | page | kept, shorter sticky stage |
| 3 | Code, the total before and after | page, alternate | kept |
| 4 | Security, gates on the night floor | deep | kept |
| 5 | Perf, the bars go on from the floor | deep | kept, stays next to Security |
| 6 | The other five tabs: Record, RPC, Translations, Apps, Menus | page | **one stage**, five tabs, the existing pictures one at a time |
| 7 | Install | page, alternate | kept |
| 8 | Privacy | page | picture and two lists; permissions and compatibility fold into `<details>` |
| 9 | FAQ | page, alternate | kept |
| 10 | Closing and footer | flood | one block |

Goes: the running questions and the coloured strip (their statement, "Developer mode shows what. Odoo Debug shows why.", opens View), the film section (the hero's button opens the film), the facts row under the hero (Privacy says it). `#tab-*` links keep working; the five of the stage open their tab.

Expected length: about 10,000px at 1440, from 14,624.

## Layout rules

- Title, one sentence, tab name: same order, same start edge, same size in every scene. Only the picture moves.
- Six type sizes as tokens: display, title, subtitle, body, small, code. Figures drawn inside a picture scale with the picture.
- One idea moves per scene, then rests (PLAN-2's motion rules stand).

## The rest of the site

`/debug-mode/` uses the same tokens, title and footer. `/demo/` already follows the theme; its Odoo keeps Odoo's colours in Light and Dark. The ten languages: removed texts leave the JSON files, new ones are translated.

## Steps

0. Commit the current tree on a branch: the whole of rounds 1 to 3 is uncommitted. The Perf and Record changes in `src/` go in their own commit.
1. **Mock**: hero, View, Security and the stage of five, in Light, Dark, Dracula and Solarized Light. The owner decides here, before the page is touched.
2. Tokens: `scripts/website.ts`, `themes.css`, `site.css`.
3. Structure: `index.html`, sections out, the stage of five.
4. Scenes on tokens, one after the other.
5. Guide, languages, README.
6. Checks below, shots into `shots/`.

## Done when

- A unit test finds no hex in `scenes.css`, and no theme whose text pairs are under 4.5:1 (3:1 for large type and marks).
- In all 12 choices, every section's ground is one of that theme's three; switching while the page is open leaves nothing behind, the demo's frames included.
- Looked at `/vi/` 2550×1210 @2x dark, 1440, 390, and `/ar/` right to left.
- As smooth as PLAN-3 measured: no frame over 34 ms at 2550×1210 @2x.

## As built

- The folders, the colour layers and the build are described in `website/README.md`.
- The home page is 9,496 px at 1440 (it was 14,624), in every theme.
- The twelve theme choices were switched live on `/vi/`: every section, the demo and its panel follow, and no section has a ground outside the theme.
- `tests/unit/website/contrast.test.ts` holds the contrast of the roles on every ground in every theme, and that only `shared/tokens.css` names a colour.
- Scrolled from top to foot at 2550×1210 @2x in Chrome, dark: 60 fps, longest frame 16.8 ms.
- Not tried: Safari, Firefox, a real phone, a screen reader.
- Shots: `shots/v5-*.jpg`.
