# Website redesign (2026-12-21)

The owner rejected the look of the site (pale ground, blurred colour washes, an abstract ribbon, a serif italic, `// eyebrow` labels, rounded cards). This is a new style, not a repaint. The version before is kept at `refs/backup/website-2026-12-21`.

## Idea

An Odoo developer arrives with a question: "Why is this field read-only?". The page opens with that question as the headline, over the Odoo order it is asked about; the field is marked on the page and the real panel answers beside it. Picking another question changes the headline, moves the mark to another field and opens the panel's tab. That one interaction is the bold part. Everything else is quiet: flat colour, one typeface, plain lists.

## Tokens

| Name | Light | Dark | Use |
|---|---|---|---|
| ground | `#43203c` | `#43203c` | hero, closing and footer: aubergine, Odoo's plum taken darker |
| on-ground / its soft text | `#ffffff` / `#d9c3d3` | same | text on the ground |
| mint | `#2fd3b2` | same | the action button, the current question, the film band. Text on it: `#1f1020` |
| mark | `#0fae8d` | same | the selection box on the sample order |
| page | `#ffffff` | `#22101d` | the rest of the page |
| mist | `#f4eef2` | `#2e1929` | the one tinted band |
| ink / muted | `#2a1525` / `#6b5566` | `#f6eef3` / `#bda6b6` | text |
| line | `#e3d8df` | `#4a3143` | rules, only between rows of a list or a table |

Flat colour only: no gradients (the hard edge where the hero's window overlaps the page is not one), no blur, no glow. One shadow, under the hero's window.

Type: Familjen Grotesk 400–700 (Google Fonts, has Vietnamese and latin-ext) for everything; system fonts for Arabic, Japanese and Chinese. `ui-monospace` only for real code: field names, URLs, `kbd`, `<code>`. Scale: hero question clamp(44px, 7.3vw, 104px)/.98, 650, -.035em; section titles clamp(34px, 4.6vw, 64px)/1.02, 650, -.03em; block titles 24px/650; text 17–19px/1.5, at most 65 characters a line. CJK and Arabic: letter-spacing 0, line height 1.2 on headings.

Radius: 8px on buttons, 12px on the windows, 0 elsewhere. Content width 1280px, side margins 80px → 20px on a phone. Left-aligned throughout.

## What must not come back

Labels above headings (`// features`, "01"), upper-case labels, one word of a heading in another colour or face, gradient or blurred backgrounds, cards with a border and a radius around every text, checkmark lists in cards, fade-up on scroll, hover lift, `·` and `→` as decoration.

## Page

1. **Top bar**, on the ground, sticky, same colour, a thin line once scrolled. Logo, Features / Install / Privacy / FAQ / Changelog, theme, language, GitHub with the star count, `Add to Chrome` in mint. Under 1000px: menu button.
2. **Hero** on the ground.
   - `h1` is the current question. The five questions sit in one grid cell so the height never jumps, in any language; only the current one is visible (the others `visibility:hidden`). A visually hidden "Odoo Debug: " starts the `h1`.
   - One row: the sentence "A free Chrome extension to debug Odoo 18, 19 and 20, with its panel right on the Odoo page." at the start; `Add to Chrome` and `Watch demo 1:05` at the end.
   - The five questions as plain text buttons, the current one white with a 3px mint underline. A row that scrolls sideways on a phone.
   - The window: address bar, the sample order at the start, the panel docked at the end (iframe, light, 420px, full height). The window overlaps from the ground onto the page. First question: "Why is this field read-only?" (View). At 1440×900 the marked Customer field and the panel's answer are above the fold.
   - The mark is a 3px box with the technical name on a tab; it moves between fields with a 350ms transition when a question is picked. This is the only motion of the page besides opening things. No autoplay. Reduced motion: it jumps.
   - Phone: the order cropped around the marked field on top, the panel under it.
   - Under the window, the four facts (Right on the page / Isolated / Odoo 18, 19 and 20 / Private) as four plain columns of text, no icons, no boxes.
3. **Features** on the page. Title "Developer mode shows what. / Odoo Debug shows why." on two lines, large. The nine questions as a list at the start (question, and for the open one its answer and tab name); at the end the panel in its wide layout, dark, flush with the end edge of the viewport (radius only on the start corners), at least 900px wide from a 1440px viewport so the panel shows its rail. Under 1100px the panel goes under the list, full width.
4. **Film**: a full-bleed mint band. "Odoo Debug in 65 seconds" large, its summary sentence, a play button; the poster at the end side. Click opens the same `<dialog>` as the hero's Watch demo.
5. **Install** on the page. Three steps, a real sequence. Each starts with a small, faithful drawing in HTML of what the visitor will see: the store's button, the address bar of an Odoo page, the round launcher with its three keys. Then the step's text. No cards.
6. **Privacy** on the mist band. Title, then two columns of plain text lists (Private by design / Writes only when you ask), then two definition tables side by side (Permissions and why / Compatibility), rows separated by a line.
7. **FAQ** on the page: title at the start, native `details` at the end.
8. **Closing and footer**, on the ground, one block: title, sentence, `Add to Chrome`, `Star on GitHub`, latest release; the footer's links under a line.

Section padding differs with the content, it is not one number for every section: the film band is tight, features is roomy.

`debug-mode/` (the guide) uses the same parts: a short hero on the ground, plain sections, the closing block.

## Copy

Every visible text keeps an existing key of `i18n/`, so ten languages stay translated. Texts of the version before that one ("A free Chrome extension…", "The panel's real interface, with sample data. Pick a question, or click the page.") come back with their translations from `HEAD`.

## As built

Where the page differs from the plan above, after seeing it rendered:

- The hero question is 96px at most (Japanese and Chinese 91px, Vietnamese 81px), so it holds on one line in English, Arabic, Chinese and Vietnamese and the panel's answer stays above the fold at 1440×900. The other languages take two lines.
- The `h1` holds all nine questions, so it follows a tab clicked inside the panel too. Height is kept for the five offered. Apps, Menus and Code have nothing to mark on the order: the mark hides.
- Features under 1100px is an accordion: the panel opens under the question tapped.
- The mark's name tab has dark text (white on the mark's green is 2.8:1).
- The top bar's `Add to Chrome` is quiet until the page scrolls: one mint button at a time.
- The menu button shows from 1140px (German and French do not fit the bar under it).

`shots/`: `before.png`, then the page as built.
