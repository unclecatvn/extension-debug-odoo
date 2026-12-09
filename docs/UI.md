# Odoo Debug — UI standard

What the panel's interface must do, for whoever changes it. How the panel is built: [ARCHITECTURE](ARCHITECTURE.md).

A rule marked ✓ is checked by `npm run check:ui`; the others are checked by reading the change against this page, with `npm run screenshots`. Each section ends with the published guidance it rests on ([Sources](#sources)). Where the panel does not follow a rule yet, [Status](#status) says so: a change never moves a part further from this page.

## Status

| Part | State |
|---|---|
| This page; `npm run check:ui`, part of `npm run check` | ✅ |
| Foundations: the scales, contrast in the 11 themes, one focus ring, targets of 24px, arrow keys in the tabs and the segmented controls, reduced motion | ✅ |
| Components: button / toggle chip / tag apart, one primary per view, the sub-nav, the alert, the dialog | ✅ |
| Icons: one set as masks, one stroke, three sizes; no pictograph from a font; the marks of a text drawn from the set | ✅ |
| The plain pieces (`button()`, `box()`, `row()`, `toolbar()`, `text()`, `link()`, `title()`, `plainList()`): one of each, in `ui/parts.ts` | ✅ |
| One tooltip (a `title` is taken over by the panel's own), one table and pane (`tablePane()`), one look for names and values, one short code box (`.code-plain`), `aria-expanded` on a table's row that opens | ✅ |
| One section (`section()`; `part()` the one that folds, `block()` its use with a body built on opening), one facts list (`facts()`, and `kv()` its use for plain values), `aria-expanded` on a list's row that opens | ✅ |
| One pane for a list's detail and a table's (`ui/lists.ts`: beside the list when wide, in its place under a Back bar when narrow); a list's row and a table's row both say `aria-expanded` | ✅ |
| Left as it is, on purpose: two kinds of rows open a pane (a `<ul>`'s through `masterDetail()`, a `<table>`'s through `tablePane()`), and a list's row carries `aria-expanded` itself where the strict pattern is a button of its own in each row | — |
| Shell: the narrow panel's header line, then the tabs: a strip of icons under it below 480px (← →), the rail beside the content from 480px (each icon over its name, or the icons alone, kept), the sidebar from 900px (↑ ↓); the wide header line: the context, the open tab's sub-nav while it fits, then who (the user over the database); 1–9 open a tab; a dot on RPC when a call fails | ✅ |
| One search field (`searchField()`, [Search field](#search-field)): every filter, find and pick of the panel in one look (a pill, 28px, 32px on the wide panel; a light edge, the focus ring inside it; the magnifier, ✕ while it holds text, "/" while empty), its words in three patterns, its tooltip what it matches; the count right after it in every filter bar (RPC and Languages too); one empty result with Clear Filter; Esc and "/" the same everywhere; a filter's text kept while the panel is open; `npm run check:markup` fails on a search built elsewhere | ✅ |
| Skeleton: the sub-nav sticks, a view's filter bar under it; on the wide panel one left edge for every tab, a search field of 600px at most, a table of marks on its tracks (Security: `marksTable()`) | ✅ |
| The wide panel flat: one surface, sections and bars as bands with one rule between them, a list and its detail divided by one line; no card, no shadow, no radius on a section, a bar, a table or a pane | ✅ |
| The tabs on the skeleton: Security (the result first, the record said once; wide, what fixes or explains the answer in an aside beside its tables: Record, This model, System; Record's rule opened in that aside; By model a table and its pane), Perf (the three steps only while nothing is profiled, what the tab is and how to read a request behind a help button, deleting in red), View (its sections named for what they hold, no number; the page's view opens beside the list, one column of links), category tags neutral, no label in capitals | ✅ |
| Perf's requests and recorder: a request's name whole (the method, its model beside or under it, a route broken after `/ . _ ? &`), its id and time of day on the second line; the numbers in narrow tracks, Time first (600, the sort), SQL, CPU, the heavy SQL pill kept and lined up with the plain numbers; the recorder a grid (the state at the start, help and the button together at the end, until when under or beside the state, then what it collects) | ✅ |
| Record on the wide panel: its summary one line of facts (name, external ID, created, last updated; the header says the model and the id, the narrow panel keeps its facts), its fields a table (field, value, definition; the head in the filter bar), its quick filters quiet after "Show only", Copy as JSON at the bar's end; RPC's log two lines a row beside its pane, the call at the start and the duration at the end | ✅ |
| No toolbar has more than five actions (four at most: Apps' action bar), so none has a "⋯" yet: the rule waits in [A tab's skeleton](#a-tabs-skeleton) | ✅ |
| The Code console as an IDE: a strip of file tabs (console.py, console.js) with icon-only Snippets, History and Guide, Run a split button whose label says the mode, a status bar under the editor, the result a panel (Result · Output, a summary, Copy, download) beside the code or under it (wide: the strip's toggle, or the result dragged by its tab bar); one menu button (`ui/menu.ts`) for the window mode, the run mode and Copy | ✅ |
| RPC's request as the Code console ([RPC's request](#rpcs-request)): the strip (the route its file tab; Copy as cURL, Profile → Perf, Why was it blocked? as icon buttons; Send the primary at its end, ▷ as Run), the body the console's editor (one editor, `ui/editor.ts`: no frame, a slim gutter, the caret's line tinted, indent guides, a ring only from Tab), the status bar facts only (Ln, Col; the call; the body's size), the answer a panel as Code's result (its tab Response, ✓ ok or the error, how long, when; Copy at its end; the value edge to edge); wide, the editor beside the answer as Code's; no box, one rule between two parts | ✅ |
| Bars: two heights, one rule each (a navigation bar 36px: the sub-nav, the Code console's strip and RPC's request's strip, the result's tabs, a pane's title bar (the Code aside's, New Request's); a tool bar 40px, its field 28px (a search field 32px on the wide panel): a filter bar, Security's user bar, the status bar of the Code console and of RPC's request, the Code result's line and RPC's answer's line); the IDE bars' buttons 28px, 32px on the wide panel, where the strips and title bars are 40px and line up with the result's line; every tab with views opens on its sub-nav (`viewShell()`), Security's user bar under it; every filter bar through `filterBar()` in one order, its count in one wording | ✅ |
| One section everywhere ([Components](#components), Section): a band on the wide panel, a block on the narrow one; a title line of 36px, its title in the accent (`--fs-md` wide, `--fs-sm` narrow), its text on the content's edge (24px wide, 12px narrow); a table in it runs to its sides, its first column on that edge. Record, View, Security's views (a section per titled table: This model, System, Record's fixes, Groups' risks; a list or an answer a section with no title), every view of Translations; Menus' groups take the same title line | ✅ |
| A table of marks on its tracks in every Security view (`marksTable()`), By model's in a section beside its pane, a group's parts sections in its pane | ✅ |
| Security's user bar as one line of three slots, each value a button opening a popover (`popoverButton()`): the user (`identity()`), their companies as Odoo's switcher, the user compared; Recent in the pickers; the same bar wrapping on the narrow panel ([Security's user bar](#securitys-user-bar)) | ✅ |
| A pane's head as a title bar (Bars); the folds of Apps' and Perf's panes still `.fold`, not sections | ⏳ |
| The narrow panel in blocks ([The narrow panel](#the-narrow-panel)): every tab as Menus' groups and the Code console, the content 12px in (`--in`), no card, no boxed table, nothing on the bare canvas; a view a block under its sub-nav, its bands to its sides; a list's detail and its Back bar on the block's surface | ✅ |
| Inside the narrow panel's panes: a fold's title after its chevron, a fold's table 24px in, a finding's text after its 3px stripe (15px) | ⏳ |
| Popup (the narrow panel's blocks: sections of rows edge to edge, a switch, menu buttons for the language and theme, the shortcuts as keys) and launcher (the palette's values, the focus ring), the website's demo (`website/panel/`: its markup taken from the built panel's DOM, `panel.css` copied by `npm run website`), the screenshots (`npm run screenshots`) | ✅ |
| The intro film (`tools/intro.html`, drawn by hand) still shows the earlier look | ⏳ |

## Principles

1. **The answer first.** What the user came for (allowed or refused, the slow query, the field's value) is at the top of the tab. Setup that is already set folds to one line.
2. **Say it once.** The header says which record and view; a tab does not repeat it, and a value is not shown twice.
3. **One concept, one treatment.** An action, a filter and a tag never look alike, and the same concept looks the same in every tab.
4. **Nothing risky looks routine.** Writing to the database, deleting and uninstalling differ from reading in look and in place.
5. **Recognition over recall.** A name beside a glyph, a legend beside the table it explains, the subject of a block in its title.
6. **Dense, not crowded.** Density is what the user gets for the space and time spent. Decoration that says nothing goes; separators and spacing that show what belongs together stay.

Sources: NN/g heuristics · Laws of UX · UI Density.

## Foundations

Every value lives in the `:root` block of `src/ui/panel.css`. No build step, no token file: CSS custom properties are the tokens.

### Colour ✓

| Token | Role | Must |
|---|---|---|
| `--bg` · `--surface` | the canvas (the wide panel's sidebar) · blocks, fields, the raised option, the wide panel's content | |
| `--fg` · `--muted` | text · secondary text (still text) | 4.5:1 on `--bg` and `--surface` |
| `--line` | separators, a block's rules: decoration | no minimum |
| `--border` | the edge of a field: input, select, textarea, editor; a search field's under the pointer | 3:1 on `--bg` and `--surface` |
| `--field-edge` | a search field's edge at rest (`--muted` 25% into `--surface`) | no minimum: the field is found by its magnifier and placeholder (WCAG 1.4.11) |
| `--focus` | the focus ring | 3:1 on `--bg` and `--surface` |
| `--accent` · `--on-accent` · `--accent-soft` | the main action, the selection, links · text on it · the selected row, a pressed chip | 4.5:1 as text, and for `--on-accent` on `--accent` |
| `--ok` `--warn` `--err` `--info`, each with `-soft` | an outcome, and its tint behind | 4.5:1 on `--bg`, `--surface` and its own tint |
| `--kw` | code only | 4.5:1 on `--surface` |
| `--tint` | a faint step from `--surface` (`--fg` 3%): a table's head, the caret's line in the editor | `--fg` and `--muted` 4.5:1 on it |
| `--skel` | a skeleton's bars (`--fg` 9%, see-through: the same on `--surface` and `--bg`) | no minimum: decoration |
| `--drop` | where a dragged pane lands (Code: the result), over what is there (`--accent` 16%, see-through) | no minimum: decoration |
| `--code-kw` `-var` `-type` `-fn` `-str` `-num` `-comment` | the syntax colours of the Code editor and nothing else: VS Code's Light+ and Dark+ palettes, nudged the least that passes (number, comment, type) | 4.5:1 on `--surface`, on `--tint` and on `--err-soft` (the caret's line, an error's line) |
| `--shadow-1` · `--shadow-2` | raised (the active tab, the chosen option) · over the content (suggestions, tooltip, dialog) | |
| `--paper` | the white page a module's own description is written for (Apps) | |

- A status colour says an outcome (allowed / refused, passed / failed, slow) and nothing else. A category (a field's type, a module, a kind of term) is a neutral tag.
- Never colour alone: an outcome also has a mark or a word.
- No colour is written outside `:root` ✓: a shadow, a tint, a mix is a token.
- The dark theme is not the light one inverted: a surface gets lighter as it rises, accents are less saturated.
- An editor theme (GitHub, Solarized, Nord…) reproduces a published palette. Its text, borders and focus ring must pass like everyone's; the palette's own accent, status and keyword colours are kept as published, and listed by the check as notes with the secondary text on a selected row's tint. In an editor theme the `--code-*` colours fall back to the theme's own tokens (`--kw`, `--info`, `--ok`, `--warn`, `--muted`), so the editor reads in the theme's palette.

Sources: WCAG 1.4.3, 1.4.11, 1.4.1 · Radix Colors · Primer primitives · Material dark theme.

### Type ✓

- Three sizes, `--fs-xs` (meta, tags, column titles), `--fs-sm` (text, code and every control label: button, chip, segmented option), `--fs-md` (titles). Nothing else sets a size.
- Their values step with the viewport, never with a mode: 11/12/13px under 900px (the docked panel, the rail, the popup); 12/13/14px from 900px; 12/14/15px from 1600px, Odoo's own 14px body. Only the tokens change (on `body`, beside `--rail`), every rule follows; the fixed widths sized for the text step with them (a matrix's name track, a key's value, the Code console's `--ide-fixed`).
- On the wide panel what the user reads in a table is text, not meta: Record's values and the Code console's result table are `--fs-sm`.
- Two weights: 400 and 600.
- Two line heights: `--lh` for text, `--lh-code` for code. No line height in px: text must survive the user's own spacing.
- Monospace is for code and identifiers (model, field, method, xmlid, technical module name, a value). Never for a title or a column of prose.
- A section's title is `--accent`, 600, `--fs-md` on the wide panel and `--fs-sm` on the narrow one, sentence case; a sub-title inside a section or a pane (`title()`) `--fs-sm`, 600, `--fg`; a pane's head (what is opened) `--fs-md`, 600, `--fg`. A column title is `--fs-xs`, 600, `--muted`. No uppercase labels.
- Numbers in a column: `font-variant-numeric: tabular-nums`, aligned to the end.

Sources: MDN font-variant-numeric · WCAG 1.4.12.

### Spacing ✓

One scale, in px: **2 · 4 · 6 · 8 · 12 · 16 · 24 · 32 · 48** (and 1, the hairline, to sit on a border or cancel one). `padding`, `margin` and `gap` take no other value. Written as plain px: the check holds the scale, a variable per step would add nothing.

- 2 to 8: inside a control, between an icon and its label, a cell's padding. A row has 8px above and below (`--row-y`).
- 12 and 16: a block's content edge (`--in`, 12px on the narrow panel), the gap between two blocks.
- 24 and more: an empty state, the wide panel's gutters.
- What belongs together is closer than what does not.

Sources: Atlassian spacing · Carbon spacing · Laws of UX (proximity).

### Icons ✓

- One set: Lucide (ISC), each icon drawn once in `src/ui/panel.css` (the `[data-icon=…]` lines). No emoji, no pictograph taken from a font: a character is drawn differently by every system, the set is not.
- An icon is a mask: it takes the colour of the text it sits in, in every theme.
- One stroke, 1.5px at every size (`non-scaling-stroke`): a small icon is not a thin one. Three sizes: 16px in a control (a tab, an icon button, a button with its label), 14px in a line of text and in a small button, 12px in a toggle chip, a tag and a generated mark (pressed, copied, opens a new tab, unfolds).
- `data-icon="name"` puts an icon before an element's text; `icon()` puts one alone in the content; `marks()` draws the marks a text holds. A link that opens a new browser tab gets its arrow from the stylesheet, not from its label.
- An icon stands alone only where its meaning needs no word (close, reload, copy, expand, open in a new tab, help), with a tooltip and an `aria-label`. Everywhere else it comes with its word.
- ✓ Every icon named in `src/` exists in the set.

Sources: Lucide (licence, icon design guide) · NN/g icon usability · MDN vector-effect.

### Shape, motion, layers

- Corner radius ✓: 4px (a small box: a tag's inner part, a code box), 8px `--r` (a control), 12px (the floating frame, the dialog), 999px (a pill). No section, bar, table or pane is rounded, on either panel ([The wide panel](#the-wide-panel), [The narrow panel](#the-narrow-panel)).
- One duration, 150ms, for a colour, border or shadow that changes. Nothing animates the layout. Under `prefers-reduced-motion: reduce` the spinner, the flash and a skeleton's pulse stop; the text beside them already says what is happening, and a skeleton still waits its 0.3 s, then appears at once.
- Three layers: 1–3 a sticky bar (and what sticks inside it: a filter bar 1, or 2 when its field opens a panel over the table, as Apps'; the bars kept under a sub-nav 2, so a pick's suggestions open over the view; the sub-nav 3), 20 what opens over the content (suggestions, the layer of a drag), 100 the dialog; menus, popovers and the dialog are in the top layer, the tooltip last in it, over them.

Sources: Carbon motion · MDN prefers-reduced-motion.

## Layout

### Widths

The panel is used docked (420px by default, 340px at least) and wide (full screen or its own window). Everything works at 340px without scrolling sideways; code, JSON and tables scroll inside their own box.

Three layout breakpoints and one type-only step, no more: the shell reads the viewport (480px: the tab strip becomes the rail; 900px: the rail becomes the sidebar), a component reads its container (`@container`, 760px: a list gains columns, a list and its detail sit side by side). At 1600px the type steps up ([Type](#type-)) and nothing else changes: type never decides layout, and the type step is no precedent for a fourth layout width.

Sources: WCAG 1.4.10.

### Shell

- **Narrow:** the header line, then the tabs: a strip under it below 480px (the docked panel; the content the whole width under it), the rail beside the content from 480px. The header line reads: the mark, the context (model, id, view type; the action's name when there is room), the Odoo version's number, the window buttons. A long model name ellipsises; its full name is in its tooltip and is what its click copies.
- **Header line (wide):** as Odoo's navbar, where am I on the left, who and where on the right: the brand (heading the sidebar), the context (model, #id, view type, the action's name), a rule and the open tab's sub-nav ([A tab's skeleton](#a-tabs-skeleton)), then at the line's end who (the user, `--fs-sm`, over the database, `--fs-xs` in the code font after its icon, as Odoo's user menu in debug mode), ⟳ and the window buttons. Each of who's lines ellipsises (its full text in its tooltip), 96px at least. While Security simulates a user, "as Marc Demo" in `--warn` on a `--warn-soft` tint follows the user, through `ui/context.ts` (`setActingAs()`, called by Security's user bar; cleared when it is yourself again or the Odoo changes). What gives way: the action's name first, then who, then the sub-nav goes back to its band; the model's name is never cut for it. Narrow, who is not drawn: the version's tooltip says it; wide, the version is in the database's tooltip, and a pill is drawn only when it has a warning (untested, unsupported, missing fields). The own window's title carries the database.
- **Window mode:** one button, then −. Its icon is where the panel is (floating, docked to the side, full screen), its tooltip and name say it; it opens a menu of those three (the one in use ticked) and, apart, Open in Its Own Window. Esc closes the menu and nothing else; a second Esc leaves full screen. Full screen covers the panel docked or not: leaving it goes back to where it was. In its own window the header has only Back into the Odoo Page.
- **Strip (under 480px):** the nine tabs as icons (16px) in a row under the header line, on its surface: a sunken track (`--bg`, an inset `--line`), 8px from the sides, each tab an equal share of it and 36px tall (34px wide at 340px). The open tab: the tint, the icon in the accent, the accent's line under it. No name written, no toggle: each name is the tab's tooltip and accessible name.
- **Rail (480px to 899px):** a column of `--bg` at the start, a rule at its end, as the wide sidebar. Each tab its icon (16px) over its name (`--fs-xs`), the column's whole width (68px, the name 56px of it), 46px tall at least; a long name takes two lines, broken with a hyphen (a soft hyphen, U+00AD, in the string where the browser has no dictionary for it: Translations in English and Vietnamese, Terjemahan in Indonesian), then ends in …. Its toggle at the column's end, Hide Tab Names (pressed: the icons alone, the column 44px), is kept for every panel. The open tab as the sidebar's: a square row the column's whole width in the accent, its name and icon in `--on-accent`, its name kept at 400 (a bolder name breaks elsewhere in Spanish, Indonesian and Portuguese and moves the tabs under it). A tab never moves when the selection changes. The column scrolls by itself when the panel is short. Every tab has a tooltip (its whole name and its key: "Record (1)") and an accessible name, the name hidden or not.
- **A dot:** on a tab that is not open, a dot of `--err` at its icon's corner (wide: at its name's end) says something new there (RPC: a call failed), and its description says it ("New errors"); opening the tab clears it.
- **Wide:** the tabs are a sidebar, icon and name, under the brand: one column of `--bg`, a rule at its end. The open tab is a square row the column's whole width, filled with `--accent`, its name and icon in `--on-accent`: no tint, no stripe, no radius; the pointer over another tab is `--hover` on the same square row. The header is one line, a rule under it, the context 24px in as the content. The content sits beside, on one surface ([The wide panel](#the-wide-panel)).
- **Own window:** opens at 1024×860 (outer): less the frame, the 208px sidebar and a scrollbar, the page keeps over 760px, the wide layout with a list beside its pane; the bounds the user left it with win.
- **Keyboard:** the tabs are one tab stop, a tablist: horizontal on the strip (← →), vertical on the rail and the sidebar (↑ ↓); Home and End jump, each tab has `aria-controls`. 1 to 9 open the tab in that place (no modifier; not while typing in a field, a select or the Code editor), each tab's `aria-keyshortcuts`. Wide, the header comes first in the Tab order: the model, the open tab's sub-nav (one stop), ⟳, the window buttons, then the tabs and the content; the sub-nav thus precedes its tab, as Odoo's sections precede its page.
- Two levels of navigation in the whole panel: the tabs, then a tab's sub-nav. Anything deeper is a disclosure or a list and its detail.

Sources: NN/g tabs · NN/g progressive disclosure · Primer UnderlineNav · ARIA APG tabs · VS Code sidebars · Material navigation rail · JetBrains tool windows.

### The wide panel

One surface, as in an editor: no cards on a canvas. Rules and spacing separate the parts.

- A band runs edge to edge, its content 24px in, a 1px `--line` under it. A band draws no rule over itself: where two bands meet, one line.
- A section (`section()`, `part()`, `block()`) is a band: its title line of 36px ([Bars](#bars); its title in `--accent`, `--fs-md`, 600, on the content's edge; its tools; the chevron at its end when it folds), a rule, its body 24px in. A band in it (a table, a filter bar, findings, a list) runs to its sides, first or last against its rules; a table's first column on the content's edge, its head's tint from the band's side. No radius, no shadow, no gap between two sections; under what is not a band (a note, a legend) a section draws its own rule over it.
- The sub-nav, a filter bar, Security's user bar and Perf's recorder are bands, their rule under them; the action bar (Apps) has its rule over it. A bar that sticks has the surface's colour.
- A list, a table of texts, a list and its detail run the width of the tab, their first column 24px in. A table's head row is tinted (`--fg` 3% on `--surface`), as its section rows; its rows are separated by `--line`.
- A list and its detail are two panes and one line between them, the whole height. The detail sticks under the bars while the list scrolls.
- A module's description (Apps; Odoo's HTML, prose) is 900px at most, a page's width rather than the pane's.
- Prose stops at a reading measure, 72 characters (`max-inline-size: 72ch`): a note, a legend, an alert's text (its tint keeps the width), Perf's diagnosis, Security's sentences, Record's definitions. What is read in a box (code, JSON, XML, SQL) fills it instead.
- Heights: a list and its detail that end a tab (RPC, Perf, Apps, Security › Groups) fill it to the window's bottom, the line between the panes too, and what follows them (Perf's line, Apps' action bar) ends the tab; under a short list the tab does not scroll. Inside a pane that scrolls nothing scrolls by itself: code, JSON and Perf's SQL scroll with the pane (the Code console's result and aside are such panes; so is RPC's pane, its answer's JSON or text scrolling with it, or with its column beside the request). A box of code, JSON or a comparison elsewhere (View's Final XML, Record's Compare) stops at the window's bottom, less the header (`--head-h`), the sub-nav and 48px that keep the next title line in sight, and scrolls by itself. An editor's textarea is not such a box: it fills its editor.
- A table of marks has one set of tracks ([Tables](#tables)): its name column 360px (400px from 1600px), a mark 58px (96px when a person names the column), fixed, so filtering, folding and unfolding move no column and the tables of a view line up. In a pane or an aside narrower than its tracks its name column gives up room first; it never fills a pane wider than them. A rule over and under it, no side: in a section, from the band's side to the other, its first column on the content's edge.
- A view of tables with an aside (Security: Record, This model, System; `split()`): its main column as wide as its tables, its aside the rest (320px at least), one line between them, the aside's content sticking under the bars and scrolling by itself when taller than the window. What fixes or explains the answer goes in the aside (To allow it, Configuration check, Server check), in sight with it. A table of the main whose rows open (Security › Record: its rules) opens them in the aside, under what fixes the answer, in a section of its own (Rule: the rule's name and whom it applies to over its domain; `asidePane()`), not under the row: the rule that refuses the record for the user is open from the start (in the operation an error named, else the first one refused: a failing global rule first, a group rule when none of the user's passes; else the first of the user's; with no rule, no section), ↑ ↓ move it. Where the aside is not beside the main (narrow, or under it when they don't fit, as at 1024px), a row opens under it, as before; a view drawn one way per layout is drawn again when that changes (`whenFlips()`). An aside may also hold an index (Translations › Languages: the languages not active). Where both don't fit, the aside comes under the main, each the whole width: no breakpoint, they wrap by their own widths.
- Menus is an index, not a table: its screens in four groups (database structure, views and actions, security, automation and settings), each a block on the colour the tab is not (`--bg` on the wide panel's surface, `--surface` on the narrow panel's canvas, so its text keeps the measured contrast), a rule over and under it, no side, no radius, its title a section's title line (36px, `--accent`) over its rows. The groups flow down as many columns of 256px as fit, four at most (1376px), 24px in, never split; a row is the screen's icon and name and ↗, its model under the name, its action's xmlid under that. Narrow, the groups stand one under the other and a row is one line.
- Translations' views are sections: a block on the narrow panel, a band on the wide one, a table in each, their tables' columns lined up from section to section. Find a text, a section per kind of source (code, field label, selection, menu, action, record, view, in that order; no tag of the kind left in a row); Record, the fields translated whole, then a section per field translated term by term; View, a section per view (its xmlid, "view · N terms" muted beside it); Modules (.po), the modules, the languages with their actions and results, the import; Languages, the active ones and the ones not active: wide, the active ones (and the legend) in the main column and the ones not active always beside them in the aside (`split()`), an index of names flowing down columns of 280px, as many as fit (no head; its rows kept, so the filter narrows both sides), Activate quiet until pointed at, the active ones' actions on one line; the count says every language shown; narrow, the ones not active only while the filter searches. Each table has its own head, which sticks under the filter bar. A view's filter bar stays a band over all its sections: its count sums them, a section left without a row hides.
- What a view holds besides its bands (a title, a table of marks, a legend, a form) sits 24px in, 16px under the band over it.
- A radius is for a control (button, field, chip, tag), a box of code or of a document (`.code`, `.json`, a module's description and diagram; the Code editor and its result are not boxes), an alert, and what opens over the content (suggestions, the tooltip, a menu, the dialog). No section, bar, table or pane is rounded or raised.

Sources: VS Code views · Primer data table · Carbon data table.

### The narrow panel

Every tab is in blocks, as Menus' groups and the Code console: the surface edge to edge, a rule over and under, no side, no radius, 12px apart, their content 12px in (`--in`). No card, no boxed table, nothing on the bare canvas.

- One edge: every first text is 12px from the panel's side; a row that opens with a mark (a dot, a checkbox, an icon, a chevron) has the mark there, its text after it.
- A section (`section()`, `part()`, `block()`) is a block: its title line of 36px (its title in `--accent`, `--fs-sm`, 12px in), a rule, its body 12px in; a band in it runs to its sides.
- A tab's sub-nav is a block, and the tool bars kept under it (Security's user bar) are in it, their rule under them.
- A view is a block 12px under them. Its bands (a filter bar, a list and its detail, a table, a list of findings, Perf's recorder, Apps' action bar) run to its sides; first or last in it they sit against its rule, under another band against it: where two meet, one line. A title, a note or a form in it sits 12px in.
- A view of sections (Security's views; Translations': a section per kind of source, field or view) stays on the canvas: its sections are the blocks, and its filter bar, a note, a legend or a line between them (the record looked at) are blocks too. A list heading such a view (Security › Groups, By model) or its answer (Security › Record) is a section with no title. A view with an aside (`split()`) shows the main's sections, then the aside's: the answer first (Record: the table, To allow it; This model: the rules, then Configuration check; System: Session, then Server check).
- A tab without views: RPC is one block of its bands (its filter bar, the request drafted under it, the log or nothing logged yet); Perf a view's block, its recorder first; Record and View a block per section.
- A list's detail takes the list's place in its block ([A list and its detail](#a-list-and-its-detail)): a Back bar of the block's surface, Back on the content's edge, the detail 12px in.
- From 760px of container (the panel in its own window, about 800px) a list becomes a table of two columns in its block, and a table of marks takes its tracks, from the block's side.
- The same rules hold the Code console's blocks ([The Code console](#the-code-console), Aside) and Menus' groups.

Sources: VS Code views · Primer navigation (narrow viewports).

### Bars

Two heights, one rule each in `panel.css` (Bars, Filter bar).

- A navigation or title bar is a band of 36px, its rule under it: a tab's sub-nav, the Code console's strip, its result's tabs, its aside's title, a section's title line (Menus' groups too); a pane's title bar too ([Status](#status)).
- A tool bar is 40px, a field in it 28px (a search field 32px on the wide panel) and nothing in it taller: a filter bar, Security's user bar, the Code result's line and RPC's answer's line, the status bar of the Code console and of RPC's request. Its content wraps to more lines rather than shrink.
- The IDE bars (the Code console's strip, status bar, result's line and pane's title; RPC's request's strip, status bar, answer's line and New Request's title bar) hold their buttons at one size, `--ctl`: 28px, 32px on the wide panel, their label `--fs-sm`, their icon 16px; an icon button `--ctl` square (Run's ▾ 28px wide). The primary (Send, Run) filled, 12px in (16px wide); the others the panel's button at rest (the surface, a `--line` edge), never bare text. On the wide panel the strips and title bars are 40px, so the strip, the result's line and a pane's title line up and hold Run with 4px over and under it. The status bar's facts stay `--fs-xs`.

### A tab's skeleton

Top to bottom. A tab takes the parts it needs, always in this order:

1. **Sub-nav** (`viewShell()`, which holds `subnav()`): the tab's views (Security: Record · By model · This model · Groups · System). An item names a role, never data ("This model", not "sale.order"). The first thing under the tab bar, as far under it as Code's strip: a navigation bar ([Bars](#bars)), the names centred in it, 16px apart, the first on the content's edge (narrow: a block of the surface edge to edge, a rule over and under it, the first name 12px in, as Code's strip); the open one in 600 over an accent line as wide as its name, one pointed at in the text's colour, no fill. It wraps when narrow, 36px each line: every view stays in sight. It sticks. Wide, it goes up into the header line after the context, as tall as the line, its names 24px apart, the open one's accent line on the header's rule, and its tablist is named "Views of Security" (the shell moves it: `ui/context.ts` → `viewsShown()`, `entrypoints/panel` → `hoist()`; moved while it holds the focus, the focus stays on it); where the line has no room for it with the model whole (about 1100px, or long translations) it keeps its band, as narrow: no "More" menu, every view stays in sight. Nothing sticks over the view then: its bars start at the top (`--subnav-h` 0). Under it the tool bars that stay whatever the view (Security's user bar, [Security's user bar](#securitys-user-bar); narrow, in the sub-nav's block), then the view (narrow, a block of its own), whose filter bar sticks under the sub-nav. A tab without views opens on its first bar: RPC its filter bar, Perf its recorder, Record and View their first section's title line, Code its strip; Menus, an index, has none.
2. **Filter bar** (`filterBar()`): one order, the field first (a filter, [Search field](#search-field): wide, from 320px to 600px, as much as the line leaves), then its count, the toggle chips, a filter with one value at a time (a segmented control: RPC's status, Security's groups; a select: Perf's session), then the actions at the end: five at most, one of them primary and last, the rest under "⋯"; a table's column names on its last line, sticking with it. The count right after the field, in one wording (`countOf()`): "12 fields", and "3 of 12 fields" while some are filtered out. A filter that leaves nothing says so in the list's place: “Nothing matches “abc”.” and Clear Filter (with no text typed, what the chips left out: “Nothing matches these filters.”, or the view's own words). Narrow, the field, its count and the actions make the first line and the filters flow on the next. A tool bar ([Bars](#bars)), sticky under the sub-nav.
3. **Verdict**: what this is about and the answer, one strip (Security: the user and the result; View › Inspect a field: the field and its current state; Perf: the diagnosis).
4. **Content**: a list, a table or matrix, a list and its detail, or the console (Code: [the Code console](#the-code-console)).
5. **Action bar**, at the bottom, sticky: only for actions on a selection (Apps: the ticked modules). It says how many are selected and is disabled when none is.

Sources: Carbon data table (toolbar) · VS Code views · Pencil & Paper filtering.

### The Code console

Laid out as an IDE, not as a form.

- **Strip:** the file tabs (console.py, console.js) at the start, then Snippets, History and Guide as icon buttons; on the wide panel Result below the code (a toggle, pressed while it is) and Run at the end. The strip is the chrome's colour, the open tab the editor's.
- **Run:** a split button. Its label names the mode ("Run · Dry run", "Run · Commit") and it turns red in a writing mode; its menu holds the modes and, in a writing mode, a check item Auto Refresh.
- **Editor:** the surface, no frame and no focus ring (one only when reached with Tab, until a click or a key); small dim numbers (the caret's line bright), the caret's line tinted (`--tint`) while it has focus, an indent guide per level, the line an error names marked. A long line wraps on the narrow panel (its tint and guide cover all its rows, the number sits on the first) and scrolls sideways inside the editor on the wide one. Colours are the `--code-*` tokens.
- **Status bar:** a tool bar under the editor ([Bars](#bars)): Ln/Col, what it runs on, as whom, and ⟳ to read the selection again. In a writing mode it takes `--warn-soft` and says "Writes are saved" first. On the narrow panel Run sits at its end and who it runs as moves into a tooltip.
- **Result:** a panel whose first line is one: the tabs (Result, Output (n) when something was printed, Calls) first, the summary after them (✓ rows, how long; a JS dry run says so, a Python one says nothing of it, nor of a failed write), and at the line's end the tools, Table | JSON for a list or Value | JSON for the rest, a Copy menu (its icon and a chevron: the tooltip says what it copies) and a download. On the wide panel that line is sticky over the scrolling result. A dict's keys are shown as returned.
- **The result's place:** wide, beside the code (the default) or under it, as VS Code's panel. The strip's toggle Result below the code moves it (the keyboard's way, the focus staying on it); so does dragging the result by its tab bar (its tabs and facts, not its tools; a grab cursor). A press that moves less than 6px is a click (a tab opens); past it a layer over the console shows a guide for each place and fills with `--drop` the place under the pointer where the result will land: the edge the pointer is nearer to, the inline end or the bottom, nothing over the code's own quarter. A drop there moves it; Esc or a drop elsewhere moves nothing, and the tab the drag started on does not open. Under the code: the strip, the editor, the result, the status bar across the bottom. Kept per user (`code.state.ts`). Narrow, the result is under the editor: no toggle, no drag.
- **JSON view:** Table | JSON → JSON paints the value's JSON as History paints code: numbered (the numbers 8px in, a compact gutter: no `--in` before them), in the `--code-*` colours, an indent guide per level, long lines wrapped (a wrapped text's rows under its key), edge to edge as the table; a text over 1,000 characters is cut with "…" (Copy ▸ JSON still gives it whole). It paints 400 lines at a time, the next page as the pane scrolls near its end, and a muted "Lines 1–N of M" under the lines while more remain. An array or object of more than one line folds as in an IDE: a chevron button (Fold / Unfold, `aria-expanded`) between the number and the code, always in sight; folded, its line ends with " … ]," and a muted "3 items" (drawn, not copied), the numbers jump past its inside, which is not painted (a page counts the lines shown); Alt+click folds or unfolds everything inside it too; the line clicked stays where it was.
- **One edge:** in the result the tabs' labels and their underline (on the line's bottom rule), the facts and the table's first column start on one edge (`--in`: 12px narrow; wide, 24px in the result, 16px in the pane), and so do History's runs, its line, its code's numbers. The row's layout follows what it holds, measured by the parts' own widths (`data-fit`, code.result.ts → `summaryFit`): `line` when the tabs, the facts and the tools fit one row (the facts never wrap there), else `bar` when the tabs and the tools do (tabs at the start, tools at the end, the facts a status line under a rule, wrapping inside it), else `stack` (the tabs alone, then the facts at the start and the tools at the end). It changes live with the pane's width. The facts are set apart by 16px, no separator between them.
- **History:** the runs, one line each (✓ ✗, the time, the code's first line). The run opened: one line saying its file (so its language) and what it ran on, Restore code and Save as snippet… at its end (under it with no room); its code, read-only, painted as the editor paints it (numbered, coloured, wrapped, 12 lines then it scrolls, the line an error names marked); then its result as the result's panel shows it, whose summary says how long and how it ran. Nothing is said twice.
- **Guide:** task first. Try it: an example that only reads and runs on any database for any internal user (five users from `res.users`, rows that come out as a table), where the language runs, its code painted as History's, Insert into editor (one undo step) and "then ⌘/Ctrl+Enter to run". Then What your code has, Modes and Keys: a part's title `--fs-sm` 600 `--fg` with room above it, a rule between the parts; under it a term (code in the code font, `--fg`, not bold; a mode in words) beside its description (`--muted`, the text font), any code inside a description (`env.user`, `sudo()`) in the code font (backticks in the msgid, split in `quoted()`).
- **Aside:** Snippets, History and Guide open in an aside. Under about 1180px of tab it takes the result's place (beside the code or under it); wider it stands beside editor and result, 320px, the whole height when the result is under the code. Narrow, the editor, the aside and the result are blocks one under the other, as Menus' groups: the surface edge to edge, its bars too, a rule over and under, no side, no radius, 12px apart, their content 12px in.
- **Proportions and splitters:** wide, the editor comes first and roomier: 55% of the room it shares with the result (about 75 columns of code at 1400px, 100 at 1920px; the result's table scrolls in its own box), never narrower than its strip (about 567px in English at 13px, 608px at 14px, more in German), the result 320px at least; under the code, 55% of the height it shares with the result, each 120px at least; the aside 320px, 280px at least and at most what leaves the strip and the result theirs (`--ide-fixed`: 890px, 930px from 1600px, so the aside opens beside the result at 1440px and the strip never wraps). Narrow, the editor grows with its code, 5 lines to 50vh. A splitter (`splitter()`) lies on the rule at the editor's end and at the aside's start when it is a third column, on the rule over the result under the code (the editor's height), and under the editor's block on the narrow panel (its height, 5 lines to 70vh); each keeps its share of the room per user (`code.state.ts`), so a size follows the window and the bounds hold when it changes. Enter or a double click puts the default back.

Sources: VS Code status bar · VS Code editor (sashes) · DataGrip console · ARIA APG window splitter.

### RPC's request

A call opened, or New Request, is laid out as the Code console and looks like it at a glance: its parts, rules and classes are the console's (`.ide-strip`, `.ide-tabs`, `.ide-acts`, `.ide-status`, `.ide-summary`, `.ide-ptabs`, `.ide-sums`, the editor).

- **Strip:** as Code's: a navigation bar of the chrome's colour (narrow: the surface; 40px on the wide panel). The route is its file tab: editable, in the code font, the surface with the accent along its top and a rule at its end, as wide as the route (cut, and scrolled in, when the actions need the room); its focus ring inside it. Then the call's actions as icon buttons of `--ctl`, as Snippets, History and Guide: Copy as cURL (`code`, its tooltip the external API it writes for, or its warnings), Profile → Perf (`timer`), Why was it blocked? → Security (`lock`, an access error only); each named by its label (`aria-label`), its tooltip saying more. Send last, the primary as Run (▷ and its name, filled), its tooltip "Send (Ctrl/⌘ + Enter)"; at the strip's end on every width (Code's Run moves to the status bar on the narrow panel; Send stays, the strip has room for it). New Request has a title bar over it (its name, ✕).
- **Body:** the console's editor (`ui/editor.ts`), JSON in the panel's `tok-*` colours, as the answer: no frame, small dim numbers on the content's edge, the caret's line tinted, an indent guide per level, a ring only when reached with Tab; its long lines always wrap. Taller by its corner when stacked; beside the answer it fills its row. Ctrl/⌘ + Enter in it sends.
- **Status bar:** under the body, as Code's: a tool bar of the chrome's colour, a rule over it, facts only, in small text: "Ln 1, Col 1" (`ui/editor.logic.ts` → `lineCol`, Code's too), the call (method · model, a call_kw only), the body's size ("1.3 kB"). No button.
- **Answer:** a panel as Code's result: its line (a tool bar of the chrome's colour on the wide panel, sticky over the value scrolling under it): the tab Response (underlined as Result), the state as Code's "✓ 1 row" (✓ ok in the text's colour, its mark `--ok`; ✗ the error's type in `--err`, the lock for a refused access; Pending; Response unavailable, its mark `--warn`), how long, "Recorded at …" or the HTTP status after a send; Copy at its end once there is a value (an icon chip, as Code's Download); alone, a call pending, it draws no rule under it. Then the value edge to edge (a JSON tree, its chevrons on the content's edge; text; an error as an alert).
- **Layout:** stacked (strip, body, status bar, answer) on the narrow panel and in a pane under 960px. From 960px of pane (the wide panel from about 1780px), and in New Request's band on the wide panel, as Code's console: the strip over the body, the answer beside them (55% | 45%), its line level with the strip, the status bar across the bottom; each side scrolling by itself, the answer in sight without scrolling; New Request half the window tall, the body the whole width until something is sent. One rule between two parts, no inner box, no radius. Content on `--in`: 12px narrow, 16px in the pane, 24px in New Request's band.
- **Keyboard:** Tab goes as it reads: the route, the strip's icon buttons, Send, the body, the answer's tab, Copy.

### Security's user bar

- **What it says:** who Security's answers are about, one tool bar ([Bars](#bars)) of three slots read as a sentence: User, Companies, Compare with, each a muted label then its value. Nothing is a form that unfolds: each value is a button opening a popover under it (`popoverButton()`), and the view under the bar never moves.
- **User:** an identity button (`identity()`: initials in a disc, the name in 600, its pills: me, superuser, portal or public, archived; login · #id · N groups muted, cut first, dropped on the narrow panel and whole in the tooltip; ▾; then the name ends in …, whole in the tooltip; its accessible name says all of it, pills too). Someone else simulated: the button takes `--warn-soft` and the name `--warn`, as the header's "as X" (`setActingAs()`), then ↗ "Log in as X in an incognito window" (an active user only) and ✕ "Back to my user". A user that can't be read (deleted since Recent kept them, no rights): #id as the value and why muted after it (the view says it whole), the picker and ✕ still there.
- **Companies:** "★ the current one" and "+N" the others on, their list and count in the tooltip; one company, its name as text, no button. Its popover as Odoo's switcher: a checkbox per company puts it on or off, its name switches to it (the current one, applied at once, the popover closes), the current one tinted with ★, "N of M on", All and Current only, a filter above 9 companies; the ticks apply when the popover closes (Esc too, a click elsewhere), one redraw for all, the focus back on the button of the slot that held it (Tab moved it on, a click in the bar), a popover that click opened open again; a click that changed the user meanwhile (✕) drops them; the last one on stays on. ↑ ↓ move between the boxes (one tab stop: the current one), Space ticks, Enter switches to it.
- **Compare with:** "Choose a user" (dashed, muted) while nobody is compared; then their identity button (opening the same picker to change it), ↗ and ✕ "Stop comparing"; one that can't be read, #id and why, the picker and ✕.
- **The user pickers:** a popover (a dialog named "Simulate a user", "Compare with a user"): a pick whose suggestions are inline under it ([Search field](#search-field)), "Recent" before typing (the last 5 users picked in this Odoo, the slot's own value left out; gone at the first key; forgotten on ⟳ Reload Data), a line per user (initials, name, pills, login · #id, N groups at its end); Compare with never lists the user simulated, in Recent or in the answers; "Archived too" under them, one setting for both pickers, asking again for the text typed. The search takes the focus on opening; a pick closes it and the focus goes to the slot's new button.
- **Keys:** Tab reaches the slots and their ↗ ✕ in order; Enter or Space opens a popover; Esc closes it (never the full screen behind it, wherever the focus is: on its button, on its text clicked) and gives the focus back to its button; the focus leaving a popover and its button closes it.
- **Widths:** wide, one line of 40px (32px controls), short of room the user's facts are cut first, then the names, the compared one last; narrow, the same bar wraps to two or three lines (28px controls), no rule between the slots.
- **Under it:** the groups being tried (Apply, Discard) and what the last write changed, as alerts.

### A list and its detail

One implementation (`masterDetail()`), in every tab that has one.

- 760px and more: the list and the detail side by side, the detail staying in sight while the list scrolls.
- Narrower: one pane at a time. The detail takes the list's place (`.showing-detail` on the wrapper), 12px in, under a sticky Back bar (a band of the list's block, Back on the content's edge) that returns to the list as it was: same scroll, the row focused. Typing in the tab's filter also returns. A row the user opened stays opened when the tab is drawn again; a row only opened by default (View's own view, Security's first group, the page's model in By model) never replaces the list. The detail lives in the pane in both layouts, so a change of width keeps the row opened.
- A row unfolds in place only for a few short facts (a field's definition). Anything with its own actions or its own scrolling opens as the detail.
- Keyboard: ↑ ↓ on a row go to the row above or under it (past the last, the first), Home and End to the first and the last (the rows a filter or a folded section hides are skipped). Wide, that row opens and the pane follows, as in the devtools' Network panel; narrow, where a row opens in the list's place, they move the focus alone. Only on the row itself: a key typed in a field stays the field's, and a row added to RPC's log takes neither the focus nor the open row. One implementation (`lists.ts`, `roving()`), for `masterDetail()`, `tablePane()` and `asidePane()`: RPC, View inheritance, View › Inspect a field, Perf, Apps, Security › By model and Groups, Security › Record's rules (wide).
- View › Inspect a field is one on the wide panel: its filter bar a band over the fields of the view, the field inspected in the pane beside them (the one inspected when the section opens already there), the next one a click or ↑ ↓ away. Narrow, the inspection stays over the list: a field is read, not opened.
- Beside its pane a list has two fifths of the width, 560px at most (reached from a band of 1400px: the full screen of 1600px and more), the detail the rest; a table beside its pane (`tablePane()`: Perf, Apps, Security › Groups) never under 352px. A row keeps two lines, not columns (RPC: the call at the start of the first and its duration at the end, the time and the route under them), which would cut the call's name.
- A table of marks beside its pane (Security › By model: `tablePane(hint, true)`) keeps its tracks and the pane takes the rest, half each at least in a small window.
- RPC: the pane holds the call opened edge to edge ([RPC's request](#rpcs-request)); in a pane of 960px and more (the wide panel from about 1780px), as the Code console: the body beside its response, both as tall as the pane, each scrolling by itself, so the response is in sight without scrolling; the strip over the body, the status bar across the bottom. Narrower, one under the other.

Sources: Primer navigation (narrow viewports) · NN/g data tables.

### Tables

- Text aligned to the start, numbers to the end, nothing centred, except a matrix cell that holds one mark, under its column title. A column of values of every type (Record's) is text: a number starts where the others do.
- The header row sticks. The first column is the readable name. Columns in order of importance.
- A list that is a table when wide (Record's fields) has the same tracks in every row and in its head, which sticks in the filter bar: a filter that hides rows moves no column. A column empty in every row (no record, no value) is not drawn.
- Text wraps. An identifier or a path the user must read is never cut; where a cut is unavoidable, the full text is on hover and on focus.
- Rows are separated by a 1px `--line` and tinted on hover. No stripes.
- A row shows its one or two actions always, not only on hover; more go under "⋯".
- An empty cell is empty. "Does not apply" is "·" among marks, "—" among values.
- Narrow: the least important columns move into the row's detail before the table scrolls sideways.
- Wide: a table is as wide as its columns need, not as the screen. A row's label and its marks stay within one glance: a table of marks on its tracks ([The wide panel](#the-wide-panel)), the room left to an aside or a pane.
- Wide, a table of texts fills its band and a column of prose is capped by its track, so the width left goes where there is more to read: Record's fields, Field `minmax(200px, min(26%, 320px))` (the name, its label under it), Definition `minmax(240px, min(34%, 440px))` (in a few words, the code font: the type, → the model it points to, then only what differs from a plain stored field, computed or related, store=False, required, readonly, indexed (`fieldFlags()`), a lock in `--info` when groups= restricts it, its groups and spec in its tooltip; no tags), the values the rest, one line each, cut with … (an empty one "—"); the row opened, tinted, holds the whole value under Value and the whole description line under Definition; narrow (and in a container under 760px), the row as before: its type and groups as tags; Translations › Find a text, the source `min(28%, 320px)` and where to change it `min(36%, 480px)`, the English text the rest, alike in every kind's section so their columns line up (its other views, terms × languages, share the width).
- A row's second line (an identifier, the ACL's name) sits on its name's line in a table of marks on the wide panel when both fit, whole under it when not. Marks before a name (a user's relation to the row's group: ● ○) have a slot of their own, so the second line starts under the name.
- In a table whose columns are the operations, a user's relation to the row's group is a mark before its name (Security › Record, This model), not a column; a column named after the user only where the columns are not operations (Groups' list, Fields restricted to groups).
- In a table of texts, a column without a title is one of actions (a row's ↗): narrow.
  - Exception: the Code console's result table (and History's) is an IDE's result grid: the head row tinted, the first column on the pane's content edge, numbers to the end in tabular figures, text to the start; with many columns it scrolls sideways in its box. Narrow, and History's always, it fills its pane, its rules across it; the result's on the wide panel is as wide as its columns, a number under its head, its rules ending with it, the pane's width at most.

Sources: Primer data table · NN/g data tables · Pencil & Paper data tables · Carbon data table.

## Components

One of each. The last column is what merges into it.

| Component | Built with | For | Becomes this |
|---|---|---|---|
| Button | `.btn`, neutral; `.primary` the one main action of a view; `.danger` what destroys (with `.primary`: filled red); a `.chip` without `aria-pressed` is its small size, for a row or a filter bar | an action | every text button |
| Icon button | `.icon-btn` + `data-icon` + `data-tip` + `aria-label`; in a row, a `.chip` with `data-icon` and no text | an action whose icon is known | `.copy-btn`, `.aside-btn` |
| Toggle chip | `.chip[aria-pressed]`, a pill; pressed = tint and a ✓ | a filter, on or off; never an action | |
| Tag | `pill()` | a fact about a thing; never clicked | `.chip-text`, `.facet` (its ✕ is an icon button) |
| Menu button | `menuButton()` (`ui/menu.ts`), a button and a popover `role=menu`; items are built from entries (radio or check items, a note, a separator) | a menu of choices (the window mode, Copy), a choice of one value among many (the popup's language and theme: the button shows the value chosen), or the options of a split button | |
| Switch | `input[type=checkbox][role=switch]`, drawn by CSS only, in a row that is its label | a setting that is on or off and applies at once (the popup's Keep it on for this Odoo) | the popup's checkbox |
| Split button | a `.btn` and a menu button side by side, `Run · mode ▾`: the button does, the arrow picks how | one action with a few ways to do it, the way named on the button | |
| Segmented control | `segmented()`, a radio group, arrow keys | a mode or a format, or a filter with one value at a time (RPC's status): 2 to 5 options, applied at once | (the popup keeps its own few lines: it does not load the panel's kit; the chosen option has an edge of `--border`, so it shows in every theme) |
| Sub-nav | `subnav()`, a tab list: arrow keys move, Enter opens | the views of a tab | |
| View shell | `viewShell()`: the sub-nav, a slot for the tool bars kept under it (`bars`), the view (`body`, emptied for the next) | a tab's views, or a tab without (Perf) | the `view` template copied in three tabs, Perf's own `subview` |
| Search field | `searchField()` (`ui/search.ts`): a filter, a find or a pick ([Search field](#search-field)) | every search, filter and lookup | `filterBox()`, Security's user search, Translations' module search, Apps' search bar, Find a text's field |
| Filter bar | `filterBar()`: a filter (a search field; Apps' holds its facets and ▾), the count (`countOf()`), toggle chips, one filter of one value at a time, actions, column names; the empty result | the filter of a view's list or table | a `toolbar()` and a `filterBox()` assembled by each tab, each tab's "No matching …" line |
| Alert | `.alert` + `.ok` `.warn` `.err` `.info`: mark, text, an action or two; `errBox()` is the `.err` one | what happened, what is wrong | `.error` stays for a short error beside its field |
| Empty state | `empty()` | nothing to show: why, and one way forward | `note()` and muted text used for it |
| Loading | `loading()`, a skeleton: grey bars in the shape of what is coming, lines of text; `loading('rows')` the rows of a list or table (`fill(body, fn, 'rows')`, `block(…, 'rows')`); the last one of its scrolling area goes on down to the panel's visible bottom, into the room left only | a wait: nothing for 0.3 s, then the bars fade in and pulse | the "Loading…" text |
| Facts | `facts()`; `kv()` for plain values in the code font | names and their values | `.kv-line` |
| Section | `section()` (`ui/sections.ts`): a title line (title, a muted note) and a body, or a body alone; `part()` one that folds by its title line, its open state remembered (tools); `block()` that one with a body built on first opening | a titled part of a tab: a block on the narrow panel, a band on the wide one, a title line of 36px, its title in the accent; it folds where the tab asks (Record, View: what a tab is for is open the first time) | `card()`, Translations' blocks (`.tr-block`), a `title()` over a table |
| List and detail | `masterDetail()` for a list, `tablePane()` for a table (`fit`: a table of marks keeps its tracks) | see above | one of the two |
| Aside | `split()` (`ui/lists.ts`): a view's main column (its tables) and its aside; wide side by side while both fit, the aside's content sticky; narrow, one after the other. `asidePane()`: a pane in the aside for the rows of the main's table (wide) | what fixes or explains the answer, beside it (Security › Record, This model, System), the row of the main opened (Security › Record's rule), an index (Translations › Languages) | the sections that followed a table |
| Table of marks | `matrix()` (`ui/matrix.ts`; `MxRow.marks` before the name); on its tracks through `marksTable()` (Security) | permissions and memberships: a name, then a column of marks per operation or person | |
| Dialog | `confirmAction()`, `askText()` (`ui/dialog.ts`), a native `<dialog>` | confirming what cannot be undone; asking for a name | |
| Tooltip | `data-tip`, on hover and on focus; a `title` becomes one on first hover (`ui/tooltip.ts`); a manual popover, over a menu, a popover or the dialog open | the name of an icon, the full text of a cut one | |
| Popover button | `popoverButton()` (`ui/menu.ts`): a button opening under it a popover `role=dialog` of a few controls (a search, a list to tick); `aria-haspopup=dialog`, `aria-expanded`; Tab moves inside it, Esc, a click outside or the focus leaving it and its button close it, the focus back on its button; it takes the focus itself (tabindex -1): a click on its text keeps it inside | a value to change in place, in a bar ([Security's user bar](#securitys-user-bar)) | a form unfolding under the bar |
| Identity | `identity()`, `avatar()` (`ui/components.ts`): a person's initials in a disc, the name, its pills, a muted line of facts, ▾ | a user as a value to change (Security's user bar) | a name as a link |
| Help | `helpButton()` (`ui/menu.ts`): an icon button "?" (its tooltip and name say what it explains) opening under it a popover of a few lines, a dialog that takes the focus; Esc, Tab or a click outside close it, the focus back on the button | what a part is and how to read it, out of the flow: the flow keeps the answer and a short line where one is needed (Perf: how the tab works, beside Start Profiling; how to read a request, at the end of its name) | a note under a table that explains it every time |
| Disclosure | `details()`, the chevron at the start | more of the same thing, on demand | the chevron at the end |
| Code | `.code` to read (numbered lines), `.code-plain` a short expression (`.boxed`: quoted in a text), `.editor` to write (`ui/editor.ts`: numbers, indent guides, the caret's line; its long lines wrap, except the Code console's on the wide panel, which scroll sideways; RPC's body always wraps), `.json` a tree | | |
| Splitter | `splitter()` (`ui/splitter.ts`), `role=separator`: an 8px hit area over the panes' 1px rule, which turns `--accent` under the pointer and while dragged, `--focus` from the keyboard; ← → (↑ ↓) a step, Home End the bounds, Enter or a double click the default | two panes whose share the user sets (Code: editor, result, aside) | |
| File tabs | the Code console's strip: one tab per language (console.py, console.js), each keeping its own code; the open one the editor's colour, merged into it | the files of one editor; not a navigation (that is the sub-nav) | |

A component that is missing is added to `src/ui/` and to this table, not to a tab.

Sources: Primer segmented control · Primer UnderlineNav · VS Code views.

### Search field

One component, `searchField()` (`ui/search.ts`; its markup in `components.tpl.html`, `npm run check:markup` fails on an `input[type=search]` or a listbox built anywhere else), in three kinds:

| Kind | Does | Placeholder | Where |
|---|---|---|---|
| filter | filters the list in sight as you type; Enter may act on what it shows (View: inspects the field) | "Filter <things>": "Filter fields", "Filter calls" | every filter bar (`filterBar()`) |
| find | asks the server on Enter or its button; nothing happens while typing | "Find a text on the page" | Translations › Find a text |
| pick | a combobox (ARIA APG, list autocomplete): suggestions from a list or the server (asked 250 ms after the last key, an older answer never replacing a newer one), 20 at most, the part typed in 600, "No match for “x”" when none; ↑ ↓ move, Enter or a click picks, Tab and Esc close; it keeps no text. Inline (in a popover): the suggestions in the flow under it, staying while the focus moves on (an answer is drawn wherever the focus went), what it lists before typing under a caption (Recent), gone at the first key; Esc on it empty goes on to the popover, which closes | "Search a <thing>": "Search a user", "Search a user to compare", "Search a module to add" | Security's user bar (inline), Translations › Modules |

- **Look:** a wrapper draws the field (`.search`), a pill on `--surface`. Its edge is 1px of `--field-edge` at rest, light as Odoo's, `--border` under the pointer; while the focus is in it the edge turns `--focus` and 2px thick, inside the box (no ring around it). The magnifier at its start (muted), ✕ at its end (24px) while it holds text, the browser's own ✕ hidden; a faint "/" (muted text, no key cap) while a filter or a find is empty and the focus elsewhere. Narrow: 28px, its text 12px, the magnifier 14px; it fills the first line of its bar. Wide, as Odoo's search: 32px, its text `--fs-md` (14px, 15px from 1600px), the magnifier 16px, 600px at most; in a filter bar from 320px to 600px, as much as the line leaves, the count and the filters after it. Apps' ▾ is a segment at the pill's end, its facets inside it. A pick's suggestions open under it, over what follows (layer 20).
- **Words:** the placeholder says what it is for and is its name (`aria-label`); its tooltip (and `aria-description`) says what it matches ("Name, label or type"), on hover or focus over its text, and goes once typing starts.
- **Count and empty result:** a filter's count right after it, in `countOf()`'s wording; nothing left, the empty result of [A tab's skeleton](#a-tabs-skeleton) (`filterBar()` draws both).
- **Keys:** Esc closes the suggestions, else empties the field, else leaves it, and goes no further: an Esc on nothing leaves full screen. "/" (not while typing in a field) puts the focus in the open tab's first filter or find in sight, its text selected (`aria-keyshortcuts="/"`).
- **Memory:** a filter's text is kept, by its key, while the panel is open: the view drawn again (another tab and back, a record changed) filters as it was left. Reload Data forgets it. Apps keeps its text with its facets in its form (`keepForm()`), as before; a pick keeps nothing.

Sources: ARIA APG combobox · WCAG 1.4.11 · Odoo 20's search bar (`web/static/src/search/search_bar/`: the pill, its light edge, 600px at most).

## Actions and safety

- One primary action per view, at the end of the toolbar or of the form it sends.
- A destructive action is `.btn.danger` and stands apart from the safe ones: a gap, or under "⋯".
- Which database, and as whom, is always said: the header names the database and the user, and "as X" while Security simulates another.
- A mode that writes says so on the button that runs it: its label and colour change with the mode (Code: Run is a split button whose label names the mode and turns red when it writes; the status bar under the editor takes `--warn-soft` and says "Writes are saved", so a dry run and a commit do not share a look).
- Confirm only what the server cannot undo. The dialog names the thing and the outcome, its buttons say the outcome ("Uninstall sale_crm", "Cancel"), focus starts on Cancel, Esc cancels. The gravest (uninstalling) asks to type the name.
- Everything else is done at once: a confirmation asked every time is clicked through without reading.
- The same action has the same verb everywhere; where Odoo has a word for it, Odoo's word.

Sources: NN/g confirmation dialogs · ARIA APG dialog · NN/g heuristics (error prevention).

## States and feedback

- **Waiting:** under 0.3 s, nothing (a quick answer flashes nothing). Then a skeleton where the answer will be, in its shape (lines of text, or the rows of a list or table), the bars `aria-hidden` and pulsing gently; a screen reader hears "Loading…" (`role=status`). It is only drawn in the region that waits: the rest of the tab stays usable. Over 10 s, the steps or the progress, and a way to stop waiting. Never "nothing here" while loading.
- **Empty:** why ("No call recorded yet"), and one action or one instruction. Missing rights is an empty state too: it says which right is needed.
- **Error:** beside its cause, in words: what happened, what to do. What the user typed stays. Odoo's own message and traceback fold under it as the technical detail: this is a developer's tool, they are wanted there.
- **Result of an action:** an alert where the action was. No toasts: nothing to dismiss, nothing lost when it goes.

Sources: NN/g response times · NN/g empty states · NN/g error messages · JetBrains empty state · Primer loading · Carbon notification.

## Accessibility

- **Contrast** ✓: text 4.5:1; field borders, the focus ring and what marks a state 3:1. One exception, which WCAG 1.4.11 allows: a search field's edge at rest (`--field-edge`) is light, the field being identified by its magnifier (3:1 and more) and its placeholder; under the pointer and with the focus its edge passes.
- **Focus:** every interactive element shows `:focus-visible` as a 2px solid `--focus` outline. One exception: the open tab in the rail and the sidebar is filled with `--accent`, so its ring takes `--on-accent`, drawn 4px inside the fill. `outline: none` only with that replacement, or in a search field, whose edge turns `--focus` and 2px thick inside its box ([Search field](#search-field)), or in the Code editor, whose focus shows as the caret's line tinted and its number bright (the ring only when reached with Tab), or on a splitter, whose line turns 2px `--focus` (a ring around 8px would hide the rule). A sticky bar never covers the focused element.
- **Targets:** 24 × 24px at least, chips, segmented options, ✕ and a checkbox with its label included (padding counts); the IDE bars' buttons 28px, 32px on the wide panel ([Bars](#bars)). Two exceptions, as WCAG has them: a link or a value to copy inside a line of text is as tall as the line, and so is a line of a JSON tree or of code.
- **Keyboard:** everything by keyboard, each pattern as the ARIA Authoring Practices describe it: tab list (tabs, sub-nav), radio group (segmented), disclosure (`aria-expanded`, on a row that unfolds too), dialog (a confirmation; a help button's popover and a popover button's, not modal), menu button (the window mode, the run mode, Copy, the popup's language and theme: ↓ ↑ Enter or Space open it), switch (Space turns it on or off), combobox (a pick, [Search field](#search-field)), window splitter (Code's splitters); a list beside its pane: ↑ ↓ move the row opened ([A list and its detail](#a-list-and-its-detail)).
- **Names:** an icon-only control has an `aria-label`. A result that arrives later (a run's output, a sent call, the steps of an install) is in an `aria-live="polite"` region.
- **Motion:** see Foundations.

Sources: WCAG 1.4.3, 1.4.11, 2.5.8, 2.4.11, 2.4.13 · ARIA APG tabs, dialog, disclosure, combobox, window splitter.

## Words, marks, languages

- A button is in Title Case, as it is today; everything else in sentence case. Nothing in capitals.
- A section's title, a sub-nav item, a fold says what it holds, in words a developer and a business analyst both read ("View inheritance", "Who can see it"); no number before it, no data in it. An explanation of how to read a part goes behind a help button, not under the part each time.
- A section title is a few words (about 3 to 4), so that it fits on its line with its note and its tools on the narrow panel, in every language; longer explanations go behind a help button or in the note under it.
- A mark has one meaning in the whole panel: ✓ yes or allowed, ✗ no or refused, ● has it, ◐ has it through another, ○ has not, ⚠ needs a look, ★ the current one, ⟳ read again; "·" does not apply, "?" unknown. A matrix has its legend beside it. A mark stays a character in the page (copied, read aloud, written in a translated legend) and is drawn as the set's icon ([Icons](#icons-)), so the legend and the table show the same drawing.
- Ten languages. A label can be two to three times its English length: no fixed width on a labelled control, text wraps.
- Logical properties only (`inline-start`, never `left`). `dir="rtl"` is set on `<html>`; code and identifiers stay left to right (names in the code font too: "/mail/data", never "mail/data/"); a value, a time, a number and its unit take the direction of their own text ("159 ms", an Arabic value right to left); what points (▸, →, a selection stripe) flips.

Sources: W3C text size in translation · MDN logical properties · W3C declaring direction · Codex and Spectrum bidirectionality.

## The check

`npm run check:ui` (`scripts/check-ui.ts`) reads `src/ui/panel.css`:

- the contrast of every pair in the Colour table, in the light and dark themes and in each editor theme;
- every `padding`, `margin`, `gap`, `border-radius`, `font-size`, `font-weight` and `line-height` against its scale, and any colour written outside `:root`;
- every icon named in `src/` (`data-icon`, `dataset.icon`, `icon()`, a mark's icon) against the set.

It fails on a finding; `node scripts/check-ui.ts --list` prints every line and every note without failing. Not read by it: `launcher.css` (four colours, copied from the palette: it lives in the Odoo page, where the panel's variables do not reach).

## Sources

Read on 2026-12-04. Where two disagree, this page says which it follows: row separators over stripes (Pencil & Paper, against NN/g), row actions always in sight (NN/g and Carbon, against Pencil & Paper), a loading indicator by 1 s (NN/g; Primer agrees: the skeleton fades in from 0.3 s, so it is there by then), wrapping over cutting (Primer).

- Principles: [NN/g, 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) · [Laws of UX](https://lawsofux.com/) · [M. Ström-Awn, UI Density](https://mattstromawn.com/writing/ui-density/)
- Accessibility: WCAG 2.2 [1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) · [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) · [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) · [1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) · [2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) · [2.4.13](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html) · [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) · ARIA Authoring Practices: [tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) · [dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) · [combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) · [window splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/)
- Icons: [Lucide, licence](https://lucide.dev/license) · [Lucide, icon design guide](https://lucide.dev/guide/design/icon-design-guide) · [NN/g, icon usability](https://www.nngroup.com/articles/icon-usability/) · [MDN, vector-effect](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/vector-effect)
- Foundations: [Atlassian, spacing](https://atlassian.design/foundations/spacing) · [Carbon, spacing](https://carbondesignsystem.com/elements/spacing/overview/) · [Carbon, motion](https://carbondesignsystem.com/elements/motion/overview/) · [Radix Colors, the scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale) · [Primer, colour primitives](https://primer.style/product/primitives/color/) · [Material 2, dark theme](https://m2.material.io/design/color/dark-theme.html) · [MDN, font-variant-numeric](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric) · [MDN, prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- Navigation and layout: [NN/g, tabs](https://www.nngroup.com/articles/tabs-used-right/) · [NN/g, progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) · [Primer, navigation](https://primer.style/product/ui-patterns/navigation/) · [Primer, UnderlineNav](https://primer.style/product/components/underline-nav/guidelines/) · [Primer, segmented control](https://primer.style/product/components/segmented-control/guidelines/) · VS Code UX guidelines: [views](https://code.visualstudio.com/api/ux-guidelines/views) · [sidebars](https://code.visualstudio.com/api/ux-guidelines/sidebars)
- Tables and filters: [NN/g, data tables](https://www.nngroup.com/articles/data-tables/) · [Primer, data table](https://primer.style/product/components/data-table/guidelines/) · [Carbon, data table](https://carbondesignsystem.com/components/data-table/usage/) · Pencil & Paper: [data tables](https://www.pencilandpaper.io/articles/ux-pattern-analysis-enterprise-data-tables) · [filtering](https://www.pencilandpaper.io/articles/ux-pattern-analysis-enterprise-filtering)
- Actions, states: [NN/g, confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/) · [NN/g, error messages](https://www.nngroup.com/articles/error-message-guidelines/) · [NN/g, empty states](https://www.nngroup.com/articles/empty-state-interface-design/) · [NN/g, response times](https://www.nngroup.com/articles/response-times-3-important-limits/) · [JetBrains, empty state](https://plugins.jetbrains.com/docs/intellij/empty-state.html) · [Primer, loading](https://primer.style/product/ui-patterns/loading/) · [Carbon, notification](https://carbondesignsystem.com/components/notification/usage/)
- Languages: [W3C, text size in translation](https://www.w3.org/International/articles/article-text-size.en.html) · [W3C, declaring direction](https://www.w3.org/International/questions/qa-html-dir) · [MDN, logical properties](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values) · [Wikimedia Codex, bidirectionality](https://doc.wikimedia.org/codex/main/style-guide/bidirectionality.html) · [Adobe Spectrum, bidirectionality](https://spectrum.adobe.com/page/bi-directionality)
