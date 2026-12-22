# Website, second round (2026-12-21)

The owner on the first round (PLAN.md): "Trông đơn điệu quá" (too monotonous). It had one kind of scene: a title, a list, flat ground, nothing moving. The film the owner likes changes world at each scene: running type on blue, tilted cards in space, a night with a grid floor, a tree of modules, a cloud of languages. The page does the same: **each question is its own scene, with its own ground, its own composition and its own movement**. The hero idea, the typeface, the tokens and the calm of the last sections stay.

## Worlds

The film gives each tab a colour. The page uses the same code, so colour says which tab you are in.

| Scene | Ground | Accent | Text |
|---|---|---|---|
| Hero | aubergine `#43203c` | mint `#2fd3b2` | white |
| Questions (running type) | cobalt `#2f4fd8` | white | white, the rest at 28% |
| View | pale mint `#d9f6ec` | `#0b8f76` | ink `#2a1525` |
| Record | violet `#c7a4f0` | `#4a1f7a` | ink |
| RPC | raspberry `#b52a63` | `#ffd1e0` | white |
| Code | amber `#ffc64f` | `#7a3b00` | ink |
| Security | night `#0f0a16`, a grid floor to a horizon | coral `#ff8f70`, then `#4ade9b` when allowed | white |
| Perf | the same night, no floor | `#ff5d6c` for the repeated query, `#4ade9b` | white |
| Translations, Apps, Menus | page white | each its own | ink |
| Film | mint | | |

Grounds are flat and saturated. No pale washes, no blurred blobs, no abstract ornament: everything that moves is a thing from Odoo or from the panel (a view, a call, a rule, a query, a field, a module).

## Scenes

No two scenes in a row share a composition. The data is the demo panel's (`website/panel/index.html`), never invented: sale.order #7, $ 1,706.00, Marc Demo.

1. **Hero**: plays itself. A cursor goes to the field, clicks, the mark draws, the headline changes word by word, the panel answers; five questions, about 6 s each, the current question's underline fills as time passes. Any click by the visitor stops it for good; a pause button beside the questions.
2. **Questions**: a full-bleed cobalt band, three rows of the nine questions in very large type, sliding in opposite directions as the page scrolls. In the middle the statement "Developer mode shows what. Odoo Debug shows why." Under it nine links with the tabs' icons and names, to the scenes.
3. **View**, "Why is this field read-only?": the form's inherited views as sheets of XML in 3D, stacked flat at first, pulled apart as the page scrolls (sticky stage, about 180vh); a line runs from the read-only field on top down to the sheet and the attribute that set it, which lights up.
4. **Record**, "What is this field?": a graph. The fields it depends on on the left, `amount_total` large in the middle, what it affects on the right; values travel along the lines and the total counts up to 1,706.00. Text centred above.
5. **RPC**, "What did that call send?": a waterfall of the page's calls racing across the full width; one is picked, lifts out as a tilted card and shows its payload and its answer. Clicking another call picks it.
6. **Code**, "What would this change do?": a dark editor at the start, tilted, the two lines of Python typed, Run; at the end the total goes 1,706.00 → 1,535.40 in huge figures, and the database's own figure stays 1,706.00. A button runs it again.
7. **Security**, "Why can't Marc open this order?": night, grid floor. Marc's request meets the record rules one after the other, as gates standing on the floor; Personal Orders stops it in coral. A switch with the group "Sales / User: All Documents" (simulated): the gates turn green and it goes through. The switch is real and can be used.
8. **Perf**, "Why is this screen slow?": the 70 queries of one request as a field of small bars across the whole width; the ten that are the same one light up, leave their places and stack into one column "10×"; from it a line to the Python line `base/models/ir_rule.py:134`. Text at the bottom end, the reverse of the others.
9. **Translations, Apps, Menus**: three smaller scenes in one asymmetric composition, not three equal cards. Translations: "Order Date" passing through the ten languages in large type, with its source. Apps: the tree of what `website_sale` installs, growing. Menus: the wheel of technical screens (Models, Fields, Record Rules, Views, Crons…) turning under the cursor.
10. **Film**: a short muted loop of the film plays in the frame instead of a still; click opens the dialog.
11. **Install, Privacy, FAQ**: calm, as built, with one thing alive each at most. Privacy: a picture above the lists, the browser and your Odoo server with requests going back and forth between them, and nothing else on the map.
12. **Closing**: the answers of the nine scenes as small tags fly into the round launcher, then the title.

## Motion rules

- Native first: CSS scroll-driven animations (`animation-timeline`), 3D transforms, WAAPI; no library. Without support, or with reduced motion, every scene shows its finished state, complete and readable.
- `scenes.js` puts `.wait` on each `.scene` at load, then `.seen` (for good) the first time a third of it is visible, and `.in` while it is visible. The finished state is the default style; `.wait` holds the start; `.seen` plays. Loops run only under `.in`.
- One idea per scene, 1.2 to 4 s, then rest. Easing `cubic-bezier(.2,.8,.2,1)`, no bounce. Never the same entrance twice: no generic fade-up.
- Animate `transform`, `opacity`, `clip-path`, `stroke-dashoffset` only.
- Phones: the same scene recomposed for a narrow screen, not shrunk; no horizontal scroll; the sticky stage is shorter.

## Not childish either

The film's cartoon round was turned down as "trẻ con". The mascot stays a logo. No bouncing, no confetti, no stickers, no emoji. Real interface, real code, exact figures.

## As built

- The page is about 14,600px long at 1440: the hero, the questions band, seven scene sections (the last holds three tabs), film, install, privacy, FAQ, closing.
- RPC: the panel gives durations but no start offsets, so the calls race from zero instead of a staggered waterfall.
- Security: Personal Orders stays closed after the switch, as in Odoo: group rules are OR-ed, All Orders alone lets Marc in.
- Perf: the bars hang and have one length, since the panel has no time per query. They continue the floor lines of Security, so the two sections must stay in this order. Its `SELECT r.id FROM ir_rule r` comes from Odoo 18's source, not from the panel.
- View: the four XML views are Odoo 18's own source, with its line numbers.
- Translations: the ten terms come from Odoo 18's `sale/i18n`. Apps is on bottle green `#0c463c`, Menus on vermilion `#ff6d3f`.
- `intro-loop.mp4` is cut by hand from `intro.mp4` (ffmpeg, 13.4 s, no sound): cut it again when the film changes.

`shots/v2-*.jpg`: the page as built.

## The opening, again (third round)

The owner, on the first screen of the page as it loads, on a 2550×1210 window: "hơi đơn điệu" (a bit monotonous). It was one 1280px column on a plain ground, with both sides empty, and a click anywhere had stopped the self-play.

- **The question floods the screen.** The hero has one ground per question, in that tab's colour, full width behind the text and the window. When the cursor clicks a field, the next ground opens as a circle from the point of the click until it covers the hero. Text, button and header colours follow the ground.
- **Each ground has its motif**, giant, cropped by the edges of the screen, passing behind the window: View, sheets of XML in 3D; Security, the night floor and its gates; Record, the lines running into the total and the total itself; Perf, the 70 hanging bars and the ten; RPC, the bars shooting across. On a wide screen they fill both sides; on a laptop they show around the headline and past the window's edges.
- **The answer comes off the panel**: a card with the one line that answers, larger, tilted, in front of the window and over its edge.
- Order of the questions alternates light and dark: View, Security, Record, Perf, RPC.
- The page arrives with one short opening (under 1.5 s), and the first paint is already the full picture.
- Only a pick (a question, a field, a tab of the panel) or the pause button stops the self-play; a click on nothing does not.
- Very wide screens: content up to `--wide` (69vw, at most 1800px), and the type grows with it.

As built: the grounds are saturated mint (View), night (Security), violet (Record), hot red (Perf) and raspberry (RPC); the questions are the tabs of the drawn browser window; the four other tabs of the panel get a ground and large type, without a card. The scenes scale with the screen's width and height (`--u` in `scenes.css`); the calm sections grow with CSS `zoom` from 1856px. Rules of the hero's motifs are scoped under their ground: `scenes.css` uses short names too (`gate`, `sheet`, `floor`…).

`shots/v3-hero-2550.jpg`, `shots/v3-hero-390.jpg`: the opening, each question.
