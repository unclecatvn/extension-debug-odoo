# The wide shell: top bar, Record, and the empty right side

Status: design and static mock, no product code. Branch `fullscreen-workspace` (after 7468333). Wide panel only (≥ 900px); the narrow panel is unchanged except one argued exception (Record's summary content, §2.1). Inputs: the owner's three points after trying full screen, `docs/UI.md`, `docs/design/fullscreen/PLAN.md`, the code named below, and the shots in `shots/`.

The owner's points, in short:
1. Record: the record's information is laid out badly and Fields is far too cluttered.
2. A tab's sub-tabs should move up into the top bar; the user and database should go to the right; "survey other systems to make it tidy".
3. Security › Record and Translations › Languages leave the right side empty.

Files here:
- `mock.html`: the website demo (`website/panel/index.html`) with `redesign.css` over the extension's `panel.css`, and the few DOM changes CSS cannot make. `?tab=<id>` works as on the demo; `?view=langs` opens Translations › Languages; `?acting=1` shows "as Marc Demo" in the header.
- `today.html`: the same demo with the same extra data drawn as the panel draws it today (Record unfiltered, 19 fields of sale.order 7; Translations › Languages), so today and the mock compare like for like.
- `make.py`: builds both pages from the demo (re-run when the demo changes). `redesign.css`: every proposed rule, all inside the wide media query or a 760px container query.
- `shots/today/`, `shots/mock/`: 1440×900 and 1920×1080, light and dark. `shots/compare/`: today beside the mock, per affected view. `shots/*/narrow-*`: 420px parity shots. `shots/mock/fallback-*`: 1024px, where the sub-nav does not fit the line.

What the demo cannot show: Security's other views (By model, This model, Groups, System) and Translations › Record, View, Modules are not in the demo; they get the header change only and are not shot. Security with nothing refused (no "To allow it") is described in §3.1 but not mocked. The real fit of the header in German or Arabic was not shot.

## 0. Survey: how comparable tools lay out a top bar

| Tool | Left | Middle | Right | Sections when they don't fit |
|---|---|---|---|---|
| Odoo 18/19 navbar (our users' own frame) | apps menu, the app's name, breadcrumbs | the app's sections (menus), one row | systray: debug, chat, activities, company, user menu; in debug mode the user's name over the database name, the database in mono | measured; the last sections go into a "More" dropdown (`navbar.js` `adapt()`) |
| Chrome DevTools | the panels' tabs (Elements, Console…) | the same strip | settings, ⋮, close | measured; the tabs that do not fit go into a "More tabs" chevron menu, the selected tab always kept visible |
| VS Code | menu, layout controls | command center (the workspace's name, search) | layout controls, account, window buttons | the title bar carries context and identity; views are in the activity bar and panel tabs, not the title bar |
| JetBrains new UI | main menu, project widget, VCS (branch) widget | (free) | run widget, search, settings, window buttons | widgets are fixed; the toolbar holds context (project, branch), not section tabs |
| GitHub repository | owner / repo breadcrumb | the repo's tabs (Code, Issues…) on the line under it (UnderlineNav) | user menu, notifications | Primer UnderlineNav: icons drop first, then items move one by one into a "More" menu |
| Grafana 10+ | mega menu, breadcrumbs | search | profile, help | page tabs sit on the page, under the header, not in it |

Conventions that apply here:
- Left is "where am I": product, then the context as a breadcrumb (Odoo: app › breadcrumb; GitHub: owner/repo; JetBrains: project, branch). Ours: brand, then model, #id, view type, action.
- The current area's sections follow the context on the same line when the bar is a product's own frame (Odoo's sections menu right after the app's name; DevTools' panels). GitHub and Grafana keep them on a line under the header; both are web pages with a lot of chrome above.
- Right is "who and where": identity and environment, then global actions, then window controls (Odoo's systray ending in the user menu; VS Code and JetBrains ending in account/window buttons). Odoo in debug mode shows the user over the database, the database in mono, at the line's end: our users see that every day.
- Overflow is measured, not guessed: Odoo, DevTools and Primer all measure the sections and move the extra ones into a "More" menu, keeping the selected one visible. None scrolls the tabs sideways.
- A warning about who you act as belongs to the identity: Odoo marks the superuser with a striped border on the systray (`navbar.scss`, "SuperUser Design").

Sources:
- Odoo 19 source: `addons/web/static/src/webclient/navbar/navbar.xml` (AppsMenu, brand, breadcrumbs, SectionsMenu, systray `ms-auto`), `navbar.js` `adapt()` (sections measured, the rest into `o_menu_sections_more`), `navbar.scss` ("SuperUser Design"), `webclient/user_menu/user_menu.xml` (name over `dbName` in debug mode).
- Chrome DevTools: [Customize DevTools](https://developer.chrome.com/docs/devtools/customize) (moving panels and tabs; the Drawer); `front_end/ui/legacy/TabbedPane.ts` in [devtools-frontend](https://github.com/ChromeDevTools/devtools-frontend) (`UIStrings.moreTabs` "More tabs", `tabsToShowIndexes()` keeps the selected tab, a chevron drop-down for the rest).
- VS Code: [User interface](https://code.visualstudio.com/docs/getstarted/userinterface), [Custom Layout](https://code.visualstudio.com/docs/configure/custom-layout) (title bar, command center, layout controls).
- JetBrains: [IntelliJ IDEA new UI](https://www.jetbrains.com/help/idea/new-ui.html) (main toolbar: project widget, VCS widget, run widget).
- GitHub Primer: [UnderlineNav](https://primer.style/components/underline-nav) and its accessibility page (icons hidden first, then items into a More menu; a disclosure button with `aria-expanded`; no sideways scroll at 320px).
- Grafana: [Saga navigation pattern](https://grafana.com/developers/saga/patterns/navigation/) (breadcrumbs from the hierarchy; tabs on the page for the fourth level), [Grafana 10 release](https://grafana.com/blog/2023/06/13/grafana-10-release-all-the-new-features-to-know/) (header with search and breadcrumbs).
- Linear, Sentry and Datadog were not checked for this note; from memory they follow the same split (context left, account right), but nothing below rests on them.

## 1. The top bar (wide)

### 1.1 Today
```
| [logo] Odoo Debug | sale.order #7 form Sale Orders prod_acme · Mitchell Admin as Marc Demo [Odoo 18.0]          ⟳ | ▢v − |
|-------------------+---------------------------------------------------------------------------------------------------|
| Record            | Record  By model  This model  Groups  System          <- the sub-nav: a 36px band in the tab   |
| View              | User  Marc Demo · 10 groups  Change                                                               |
```
The identity sits in the middle of the context, so the line reads model, id, type, database, user, version; the right half of a 1440 or 1920 line is empty; the sub-nav costs a 36px band under it in Security, Translations and Apps.

### 1.2 Proposed
```
1440 (content 1232)
| [logo] Odoo Debug | sale.order #7 form | Record  By model  This model  Groups  System      [Odoo 18.0]  Mitchell Admin as Marc Demo  ⟳ | ▢v − |
|                   |                    | ‾‾‾‾‾‾                                                         ⛁ prod_acme                          |
|-------------------+--------------------------------------------------------------------------------------------------------------------|
| Record            | User  Marc Demo · 10 groups  Change                     <- Security's user bar is now the tab's first band        |

A tab without views (Record, View, RPC, Menus, Perf, Code): no rule, no slot; the context, then the right side.
| [logo] Odoo Debug | sale.order #7 form Sale Orders                                   [Odoo 18.0]  Mitchell Admin  ⟳ | ▢v − |
|                   |                                                                               ⛁ prod_acme             |

Not fitting (1024px, or long names): the sub-nav stays in its band, as today; the right side is the same.
| [logo] Odoo Debug | sale.order #7 form                     [Odoo 18.0]  Mitchell Admin as Marc Demo  ⟳ | ▢v − |
|-------------------| Record  By model  This model  Groups  System                                             |
```
- One line, 52px (`--head-h`), in this order: brand (heads the sidebar, as today) | context (model, #id, view type, the action's name) | a 1px rule and the open tab's sub-nav | spacer | Odoo version | identity | ⟳ | window buttons.
- The sub-nav in the header is the same element, moved: its names 20px apart, as tall as the line, the open one in 600 over an accent line that sits on the header's bottom rule (the GitHub/DevTools look the sidebar already speaks). Its view, bars and filter bars no longer need to stick under a band: `--subnav-h` is 0.
- Identity, as Odoo's own user menu in debug mode: the user (`--fs-sm`, `--fg`) over the database (`--fs-xs`, mono, the database icon from the set), right-aligned at the line's end before ⟳. While Security simulates someone, "as Marc Demo" in `--warn` on a light `--warn` tint on the user's line. Both ellipsise (full text in their tooltips) and keep 96px at least. The version pill moves next to it (environment, Odoo's systray side).
- What gives way, in order: the action's name (it already shrinks first), then the identity down to 96px, then the sub-nav goes back to its band. The model's name is never cut by the sub-nav.
- Why no "More" menu (unlike Odoo, DevTools, Primer): `docs/UI.md` says every view of a tab stays in sight ("a second line of 36px when narrow, nothing scrolls away"). Falling back to today's band keeps that rule, needs no new component, and only happens under about 1100px or with long translations. At 1440 every sub-nav we have fits in English and Vietnamese (Translations, the longest, is about 370px at 13px).
- Narrow (< 900px): nothing moves. The sub-nav stays in its block, the identity stays in the version's tooltip. Verified pixel-identical at 420px (`shots/*/narrow-*`: Security, Translations, RPC).
- Code's strip (console.py, console.js) is `subnav()` but not a view shell: file tabs of the editor, not a navigation (`docs/UI.md` Components, File tabs). It stays in the tab.

### 1.3 Keyboard and ARIA
- The sub-nav stays `role="tablist"` built by `subnav()`: ← → move, Enter or Space opens, one Tab stop (roving tabindex), unchanged.
- It leaves its tabpanel, so it needs its own name: the shell sets `aria-label` to "<Tab> views" (e.g. "Security views") when it moves it up, and removes it when it goes back.
- Tab order becomes: the context (model copy), the sub-nav, the version, ⟳, window buttons, then the sidebar's tabs, then the content. The sub-nav now precedes its parent tab in the order; that is how Odoo's navbar reads too (app sections before the page) and 1–9 still open a tab from anywhere. Accepted, said in `docs/UI.md`.
- Focus is not lost by the move: the shell moves the element only on a tab switch or a width change, never while it holds the focus (if `document.activeElement` is inside it, the move waits for blur).
- Esc, "/" and 1–9 are unchanged.

## 2. Record

### 2.1 About this record: one line of facts
Today: `kv()` in an auto-fill grid of key/value pairs (`.kv` with `minmax(96px, max-content) minmax(var(--kv-value), 1fr)`), so five facts land as a ragged 2+2+1 at 1440 and the model and id repeat what the header says.
```
| About this record                                                                                     v |
|  Name      External id                  Created                              Last updated              |
|  S00007    sale.sale_order_7 [noupdate] 2026-12-03 18:21:51 · OdooBot #1     2026-12-03 18:21:51 · OdooBot #1 |
```
- Facts: Name (the record's `display_name`), External id (with a `noupdate` tag), Created, Last updated (date first, then who, the user's id muted). Model and id are dropped: the header says them at every width ("Say it once", `docs/UI.md` Principles).
- Layout (wide): one line, each label (`--fs-xs`, muted) over its value (`--fs-sm`, mono), 48px apart, wrapping as a whole fact. Narrow: the same facts in today's two-column `kv`.
- Narrow exception, argued: the content change (Name in, model and id out) applies at both widths, because the narrow header also names model and id. This is the one narrow difference; it is reviewed on a shot, not compared on pixels.
- Several xmlids: the first, then "+2" with all of them in the tooltip (today they are joined with commas and wrap).

### 2.2 Fields: calmer
What makes it cluttered today (`shots/compare/record-1440-light.png`, left): a type pill on every row, a blue lock pill under some names, a 3-line value clamp, and a muted Definition paragraph on every row (label, storage, the whole depends list, module, the whole recompute list), so rows run from one to four lines and the eye cannot run down any column; plus five bordered chips and a Copy chip in the bar.

What a user scans for in this table, in order: the field (by name or by label), its value, then "what kind of field is it" (type, relation, computed/required), rarely why (depends, module, recomputes). The design gives one line to each of the first three and moves the fourth into the opened row.
```
| [Filter fields                 ] 100 fields  Show only  Stored Computed Relational Required groups     Copy as JSON |
| Field                      Value                                                 Definition                         |
| activity_ids               [22]                                                  one2many → mail.activity  🔒        |
|   Activities                                                                                                        |
| company_id                 My Company (San Francisco) (#1) ↗                     many2one → res.company  required  indexed |
|   Company                                                                                                           |
|▌note                       <p>Payment terms: 30 Days. Delivery within 15 wor…    html  computed                     |
|▌  Terms and conditions     [ <p>Payment terms: … the whole value, boxed ]        Terms and conditions · stored · ƒ partner_id · [sale] |
```
- Three columns, one track for every row and the head (sticky in the filter bar, as today): Field `minmax(200px, min(26%, 320px))` (the name, its label under it, muted) | Value `minmax(0, 1fr)` (one line, ellipsis; ↗ after a many2one) | Definition `minmax(240px, min(34%, 440px))`.
- Definition, one line, mono `--fs-xs`: the type in `--fg`, "→ model" for a relation, then only what differs from a plain stored field: `computed` or `related`, `store=False`, `required`, `readonly` (not for a computed field, which is readonly by default), `indexed`; a lock icon (`--info`, 12px) when `groups=` restricts it, the group names and the spec in its tooltip. No pills.
- An empty value is a muted "—", so the Value column reads as a column.
- The row opened (`expandable()`, as today) tints like an open list row; under Value the whole value (today's `valueView()`: text, XML or JSON), under Definition today's whole definition line (`describeField()`). Nothing else changes in how a row opens.
- The filter bar keeps its toggle chips (their state stays in sight; a menu would hide which filters are on), but quiet: no box, muted, after a muted "Show only"; pressed, today's tint and tick. Copy as JSON, the bar's only action, at its end. Narrow: unchanged.
- Rows are two lines (name over label) and even: about 54px each at 1440, against 37–75px today.
- Grouping: there is none today and none is added; filtering by the chips is enough for a glance tab.

## 3. The empty right side

### 3.1 Security › Record: the rule opened, in the aside
Today the aside holds "To allow it" (only when something is refused) and nothing else; at 1920 the 1080px aside is about 60% empty, and with nothing refused it is empty top to bottom. A rule's domain opens inline under its row, in the narrow table.
```
| This record          Read Write Create Delete | To allow it                                                    |
| Result                ✗    ✗     ✗      ✗    | Group to add            Read Write Create Delete               |
| Access rights (ACL)  one is enough            | Sales / User: All Documents [Try]  +✓ +✓ +✓ ·                  |
|  ...                                          | Sales / Administrator [Try]        +✓ +✓ +✓ +✓                 |
| Group rules  the record must match one…       | Rule                                                           |
|  ○ Portal Personal Quotations…  ✗ ✗ · ✗       |  Personal Orders                                               |
|▌ ● Personal Orders              ✗ ✗ ✗ ✗       |  group rule · Sales / User: Own Documents Only · r w c d        |
|  ○ All Orders                   ✓ ✓ ✓ ✓       |  As written    ['|', ('user_id', '=', user.id), …]             |
| Result for the user             ✗ ✗ ✗ ✗       |  For the user  ['|', ('user_id', '=', 6), …]                   |
| legend                                         |  This record   ✗ doesn't match it                              |
```
- Pick: a list and its detail inside the aside (pattern A), because the content is "scan the rules, open one, read its domain, the next". The aside becomes the reading surface for the answer's "why": first how to fix it (To allow it), then the rule opened.
- The rule opened by default is the first rule that refuses for the user (as View opens the screen's own view by default); with none refusing, the first rule of the user's groups; with no rule (ACLs only), the pane's hint. ↑ ↓ in the table move the rule opened (the list-and-detail keys of the fullscreen plan, §4.3).
- Rejected: two columns in the aside at XL (To allow it beside the rule). Its table is on the tab's tracks (632px at XL), so two columns need 1264px; the aside has 1080 at 1920. Rejected: a capped, centred main column (`docs/UI.md` rejects a centred measure for the wide panel).
- Narrow: unchanged (the domain opens under its row).
- Not mocked: which leaf of the domain failed. "This record ✗ doesn't match it" is what the panel knows today (the rule's pass/fail per operation).

### 3.2 Translations › Languages: the ones to activate, beside the active ones
Today: a table of the 2–5 active languages (about 600px) and nothing right of it; the 80-odd languages not active show only while the filter searches, so a user must guess a name to find one.
```
| [Filter languages            ] 45 languages                                                                         |
| Active                                       | Not active  Activate loads its terms for every installed module      |
| Language          Yours Users                | Arabic / الْعَرَبيّة      Activate | German / Deutsch      Activate |
| English (US)        ✓     3      [Update]    | Bulgarian / български    Activate | German (CH) / …       Activate |
| French / Français   ·     1  [Update] [Use]  | Catalan / Català         Activate | Greek / Ελληνικά      Activate |
| Vietnamese / …      ·     1  [Update] [Use]  | ... (columns of 280px, as many as fit; the aside scrolls by itself) |
| Users: internal users with this language…   |                                                                       |
```
- Pick: an aside, the `split()` every Security view already uses. The only content that can use the width is the list of languages to activate; shown as an index (as Menus shows its screens: names flowing down columns of 280px), it answers "what can I activate" without guessing a name, and the filter narrows both sides.
- The table of languages not active keeps its rows (so `filterMatrix()` keeps working); CSS lays its rows out in columns and hides its head. Activate is quiet (no box until pointed at): 42 bordered buttons in a grid would be the clutter of point 1 again.
- The active table's actions stay on one line (today Update and Use stack in a 1440 window: `shots/today/translations-view-langs-1440-light.png`).
- Count: with no text, the languages shown (active and not), "45 languages"; with a text, as today.
- Rejected: a capped centred measure (rule above); columns of the active table (there are 2–5 rows); leaving it as is (the owner's point).
- Narrow: unchanged (not active only while searched).

## 4. Implementation plan

Order: three PRs, each shippable alone. Layering (`scripts/check-imports.ts`): tabs never import the shell or another tab; `ui/` imports only `i18n`; the shell may import `ui/`. Everything below keeps that.

### 4.1 PR 1: the top bar
- `src/ui/context.ts`: add a second hook beside `setActingAs`: `viewsShown(head: HTMLElement)` (called by the view shell when it draws a sub-nav) and `onViewsShown(f)` (the shell's, once at startup). Same style as `ui/window-mode.ts`: a tab says it, the shell decides.
- `src/ui/parts.ts` `viewShell()` (about line 139): call `viewsShown(r.head)` after appending the sub-nav; its ResizeObserver writes `--subnav-h` as `r.root.contains(r.head) ? r.head.offsetHeight : 0`.
- `src/entrypoints/panel/index.html`: after `#status`, `<nav id="top-subnav" class="top-subnav"></nav>`; before `#refresh`, `<span id="who" class="who-stack"></span>`.
- `src/entrypoints/panel/panel.tpl.html`: `status-who` becomes the stack (`who-line1` with user and acting, `who-db` with `data-icon="database"`), drawn into `#who`, not into `#status`.
- `src/entrypoints/panel/index.ts`: `statusParts()` (line 153) stops pushing the who part; a `whoParts()` fills `#who` from `refresh()` and from `onActingAs` (line 51). A `hoist()` of about 20 lines, as in `mock.html`'s script: put back the sub-nav it holds (a comment node marks its place), then, if `WIDE.matches`, take the open tab's `.subview-head` (from `onViewsShown` or `section(active)`), move it into `#top-subnav`, and put it back if `.brand-row` overflows or the model is cut. Called from `showTab()`, `onViewsShown`, `WIDE`'s change, and a ResizeObserver on `.brand-row`; never while the sub-nav holds the focus. Sets and clears the tablist's `aria-label`.
- `src/ui/panel.css`: the header rules of `redesign.css` (wide block: `order` for version, identity, ⟳ and window buttons; `.top-subnav`; `#who`), `#who { display: none }` narrow, and the old `.status-who` rules removed (lines 173, 798–801).
- `website/panel/index.html` and its script: the static header as in `mock.html`; `npm run website`.
- Own window: nothing specific (it is the same shell); its title keeps the database.

### 4.2 PR 2: Record
- `src/features/record/record.logic.ts`: `fieldFlags(f, ir)` → the short definition (type, relation, the attributes that differ from a plain stored field, indexed), unit-tested in `tests/unit/features/record/record.logic.test.ts` beside `describeField()`.
- `src/features/record/record.tpl.html`, `record.tab.ts` (line 107): the row gets two more pieces, the label under the name and the short definition; the type pill and the lock pill stay in the DOM for the narrow panel and are hidden on the wide one (CSS), so narrow is untouched. The lock keeps today's tooltip (the spec) plus the group names.
- `record.tab.ts` `identity()` (line 54): Name from one `read` of `display_name` in parallel with `get_metadata` (one more call, cached by the page cache), model and id dropped, created and updated as "date · name #id"; `kv()` gets the class `rec-sum` for the wide layout.
- Filter bar: a muted "Show only" before the chips (a `text()` hidden narrow); Copy as JSON stays the bar's action.
- `src/ui/panel.css`: Record's block (`.field-table.calm` tracks or, simpler, replace today's four-track rules at lines 535–549 with the three-track ones; the `calm` class is only the mock's way to leave today's rules alone), `.rec-sum`, the quiet chips. `docs/UI.md`: Tables (Record's columns), Status line for Record.

### 4.3 PR 3: the right side
- Security › Record, `src/features/security/security.record.ts` (lines 28 and 43): on the wide panel `marksTable(..., { pane })` with a pane placed in the aside after "To allow it", and `open: 'default'` on the first refusing rule. The pane is `lists.ts`' own (`initPane`, `setPane`, `openIn` already serve `tablePane()`); add one export, `asidePane(hint)` or a `pane` option on `split()`, rather than a new component. A `WIDE` change re-renders the view (the tab's `rerender`), as the decision pane-or-inline is taken at render.
- Translations › Languages, `src/features/translations/translations.langs.ts` (lines 57, 71–73): on the wide panel `split([Active, legend], [Not active])` and `filterBlocks([off], q, () => !!q || WIDE.matches)`; the off table gets the class `langs-off`. A `WIDE` change re-renders the view.
- `src/ui/panel.css`: the rule pane's head, `.langs-off` columns, `td.c .row { flex-wrap: nowrap }` in the active table. `docs/UI.md`: The wide panel (aside with a pane; an index in an aside).

## 5. Risks
- Moving a live element between the header and its tab: a reference held elsewhere (viewShell's `r.head`) stays valid, but a selector that looks for `.subview-head` inside the tab will miss it while it is up. Checked at 7468333: `panel.css` sticky rules use `--subnav-h`, which becomes 0; outside `ui/parts.ts` no TS queries `.subview-head`.
- Flapping at the fit edge: the check runs with the sub-nav in place and the header's width does not depend on where the sub-nav is, so one pass decides; a resize re-decides.
- Tab order puts the sub-nav before the sidebar's tabs. Mitigated by 1–9 and by the sub-nav being one Tab stop; said in `docs/UI.md`.
- The header gets denser. At 900–1100px the sub-nav falls back to its band, so the smallest wide windows look as today.
- Record's narrow content change (model and id out of the summary) breaks pixel parity for that one section; reviewed by eye.
- The Languages aside lists 80-odd names; the aside scrolls by itself (`split-inner` is sticky with a max height), the page does not grow.
- Translation lengths: German and French sub-navs are longer; they fall back to the band where needed. Arabic: logical properties only, the identity aligns to the end.

## 6. Acceptance checks
- Shots with the demo method (`website/panel/index.html?tab=<id>`, puppeteer from `node_modules`) at 1024×768, 1440×900 and 1920×1080, light and dark: Record, Security › Record (with and without a simulated user), Translations › Find and Languages, Apps, plus one tab without views (RPC). Compare with `shots/mock/`.
- Narrow parity: every tab at 420×800 and 800×800, and the popup, identical before and after on decoded pixels, except Record's summary (PR 2). The mock already passes this for Security, Translations and RPC at 420.
- `npm run check` green (typecheck, unit tests incl. `fieldFlags`, build, `check:markup`, `check:imports`, `check:ui`); `npm run website`.
- Keyboard: Tab reaches the sub-nav once in the header; ← → and Enter switch views; focus stays on the sub-tab after the view re-renders; 1–9 open tabs; "/" still goes to the open view's filter; Esc leaves full screen; nothing moves while the sub-nav holds the focus; a screen reader names the tablist "Security views".
- Fit: at 1024 Security's sub-nav is in its band; at 1440 in the header; resizing across the edge moves it once, without flicker; the model's name is never cut by it.
- "as Marc Demo" appears on the user's line when Security simulates and clears on reset, on another Odoo, and on Refresh.
- Security › Record at 1920: the first refusing rule is open in the aside; ↑ ↓ move it; with nothing refused the aside still holds the rule opened.
- Languages at 1920: active beside not active; typing filters both; Activate and Update ask to confirm as today.

## 7. Decisions for the owner
1. Sub-nav that does not fit: back to its band (recommended, keeps "every view in sight") or a "More" menu as Odoo and DevTools do.
2. Record's summary: drop model and id at both widths (recommended) or wide only (keeps narrow pixel parity).
3. Record's quick filters: quiet chips (recommended, state in sight) or one "Show only" menu (calmer, but hides which filters are on).
4. Languages: always list the languages not active on the wide panel (recommended) or only while searching, as today.
