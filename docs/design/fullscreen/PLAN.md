# Full screen as a workspace: refactor plan

Status: plan, not code (revision 2, after an independent critique). Inputs: the wide-layout audit and the behaviour analysis (personas, jobs, glance/work/watch), plus screenshots of all nine tabs at 1440 and 1920 rendered from `website/panel/index.html?tab=<id>`. File:line references are to `main` at 2f7a2f4.

The problem in one line: at 1440 and 1920 the panel is the docked panel stretched sideways. Text stays 11/12/13px on a 1232–1712px surface, code boxes stop at 60vh or 260px, the work tabs end halfway down the window, and every tab gets the same treatment whatever its job.

The answer has two layers. **The base layer** (every tab) is larger type, code that fills the window's height, and prose at a readable measure, done with token overrides and a few caps. **The shape layer** (work and watch tabs only) re-composes the tabs whose job behaviour.md describes as "scan, open one, read it, the next" or "request beside response": View › Inspect a field becomes a list and its detail, RPC puts request and response side by side at XL, the list-and-detail tabs fill the window and move with ↑/↓, and Record gives its width to values. Glance tabs (Record's list, Translations › Find, Menus) keep their shape on purpose, and §4.0 says so with numbers.

## 1. Goals and non-goals

### Goals
- Readable at desktop distance: wide text one or two px larger than today, meta text no longer 11px, code as large as the text around it.
- Work tabs read as workspaces: their panes run to the window's bottom, the detail gets the width, the next item is one key away.
- Each content type gets the room it can use: code, JSON, XML and SQL fill the pane and the window's height; prose stops at a readable measure; lists in a list-and-detail stop at a natural width at XL.
- The wide header says the safety facts the page no longer shows: which database, which user, and who Security is simulating.
- Pick on Page works in full screen.
- The owner sees and signs off the result as pictures (Phase 0) before any code.

### Non-goals
- No change below 900px. The docked panel (420px default, 340px minimum), the rail (480–899px) and the popup (which loads the same `panel.css`, `src/entrypoints/popup/index.html:6`) render pixel-identical. Every new rule sits inside `@media (min-width: 900px)` or a container query that cannot fire below it; every TS layout switch is keyed on `WIDE` (`src/ui/lists.ts:9`).
- No reorder of the tabs. Keys 1–9 are bound to positions (`registry.ts:16-17`, `docs/UI.md` Shell → Keyboard); a per-mode order would break "3 is RPC".
- No combined multi-tab views and no persistent RPC drawer (behaviour.md §4: hand-offs are one-way jumps; the red dot already signals errors).
- No new dependencies. New components only where named below; everything else reuses `masterDetail()`, `tablePane()`, `split()` and `roving()`.

### Rejected, and why
- **A global `max-width` on `main`, centred.** Breaks "one surface, as in an editor" (`docs/UI.md` The wide panel) and wastes the width that code, compared users and language columns can use. Caps go on content types instead (§2.4).
- **Fluid type with `clamp()`/`vw`.** Fractional font sizes and screenshots that differ at every width. Whole-pixel steps instead.
- **An explicit full-screen flag for CSS** (§2.2).
- **Sidebar 208 → 192px** (revision 1). Its only reason was the 900–967px band where the content is under the 760px container threshold. The own window's new default (§5.2) sits above that band, so the change would move three literals and every screenshot for hand-sized windows of 900–967px only.
- **`em`/`ch` tracks for matrices and the Record type column.** Touches every track rule and Security's alignment; the tracks hold the larger type (§3.3), and one token covers XL.
- **Record as a list and its detail.** Record is a glance tab; the inline open row works at every width and keeps docked parity.
- **View as two columns of sections** (e.g. Inspect a field beside a pinned Final XML). The drill-down order "answer first, then why, then the source" is the tab's design (`docs/UI.md` Principles). Not rejected: inside the Inspect section, the field list beside the inspection (pattern A), as View inheritance already does (§4.1).
- **Leaving full screen for a pick** (revision 1). It re-lays out the whole panel to docked width and back (`WIDE` flips, `lists.ts:51-96`) and depends on the timing of a relayed event. Stepping the panel aside, as Translations already does, needs neither (§5.3).
- **A draggable list/detail split (`splitter.ts`) now.** It would make the list cap the user's choice, but it adds state per tab. Ship the fixed cap first; see decision 5.
- **Different type in a list and its detail** (behaviour.md pattern A). The opened row and the head of its detail name the same thing; two sizes for it would read as two things. The detail already gets the width, which is what makes it the reading surface.
- **A text-size setting.** Browser zoom already scales px and re-evaluates the media queries.
- **Filling the empty height under a short result in a glance tab.** A filtered list of one row should end there.

## 2. The responsive model

### 2.1 Tiers

| Tier | Viewport | Shell | Type xs/sm/md | Test width (content = width − 208) |
|---|---|---|---|---|
| Strip | < 480 | as today | 11/12/13 | 340, 420 (parity) |
| Rail | 480–899 | as today | 11/12/13 | 800 (parity) |
| Wide L | 900–1599 | sidebar 208px | 12/13/14 | 960 (752), 1280 (1072), 1440 (1232) |
| Wide XL | ≥ 1600 | sidebar 208px | 12/14/15 | 1920 (1712) |

Component container queries stay: `@container (min-width: 760px)` (lists gain columns, a list and its detail side by side) and `@container (min-width: 1180px)` (Code's three panes). One new container, on a list-and-detail pane, for RPC at XL (§4.2). At 960 (752px of content) container-760 components stay in one column, as today; `.groups-md` (Perf, Apps, Security › Groups) is a viewport rule from 900px and is already two panes there.

### 2.2 How the shell switches: width, not a mode flag

The viewport width alone drives layout and type. The panel is its own document (an iframe when docked or full screen, a window in its own window), so its viewport is the panel's width.

- A docked panel dragged to 1100px (`launcher.css:26` allows up to `100vw - 320px`) and a full-screen panel on a 1100px laptop show the same content at the same reading distance; a flag would make them differ for no reader's benefit.
- The own window widened by hand gets the wide layout for free.
- `website/panel/index.html` and the puppeteer shots work by width alone.
- Width is already the rule (`docs/UI.md` Widths; `WIDE` in `src/ui/lists.ts:9`).

The mode (full screen, own window) is used in TypeScript only, for behaviour that depends on whether the page is visible: Pick on Page (§5.3), Esc, and the own window's default size (§5.2). Type never decides layout: the 1600px type tier is a viewport rule, components stay on their containers.

### 2.3 Sidebar, gutters, header
- Sidebar stays 208px (`--rail`, `panel.css:785`). While Phase 2 edits `.dep-graph.full` (`panel.css:1709`) for `--head-h`, its `inset-inline: 208px 0` becomes `var(--rail) 0`; `.brand` (`panel.css:788`) is left alone.
- Gutters stay 24px (`--in: 24px` in a section).
- Header stays one line, 52px. Introduce `--head-h: 52px` and use it in the four `calc(100vh - 52px …)` rules (`panel.css:846, 1110, 1125, 1699`), in `.dep-graph.full { inset-block: 52px 0 }` (`panel.css:1709`), and in the new height caps (§5.4).

### 2.4 What caps and what fills

| Content | Rule at ≥ 900 | Mechanism |
|---|---|---|
| Prose: `.note`, `.alert` bodies, `.legend`, help, Perf's diagnosis, Security's sentences | `max-inline-size: 72ch` | one selector list in the wide block |
| Search field | 600px, as today (`panel.css:805`) | unchanged; so are Apps' install log (`:1653`) and Security's bar facts (`:1666`) |
| Tables of marks | natural width from tracks; the aside takes the rest | unchanged; `--mx-first` 360 → 400px at XL |
| Tables of text | fill; a prose column is capped by its track | per-table rule (Record, Translations › Find) |
| List and detail | list `min(40%, 560px)` (`.groups-md`: with its 352px floor), detail the rest | two grid rules (§4.3) |
| Code, JSON, XML, SQL | fill width; height to the window's bottom | §5.4 |
| Menus index | 1376px, as today | unchanged |
| Code console | fills (IDE) | unchanged |

`min(40%, 560px)` equals today's 2fr:3fr below a 1400px container (a 1608px viewport), so the list cap is an XL change; at L the list keeps today's share.

## 3. Type scale for wide

### 3.1 Values

| Token | Role | Narrow (unchanged) | Wide L (900–1599) | Wide XL (≥ 1600) |
|---|---|---|---|---|
| `--fs-xs` | meta, pills, column titles, tags | 11px | **12px** | **12px** |
| `--fs-sm` | text, values, controls, code | 12px | **13px** | **14px** |
| `--fs-md` | titles, sidebar names, search field | 13px | **14px** | **15px** |
| `--lh` / `--lh-code` | text / code | 1.55 / 1.6 | same | same |
| `--mx-first` | matrix name track | 360px | 360px | **400px** |

Why: the page full screen covers is Odoo's backend at 14px body (`addons/web/static/src/scss/primary_variables.scss:17`); XL reaches parity, L stops one step short because a 960–1440px window is often a widened own window or a laptop. Meta goes to 12px on both tiers because 11px is the smallest text on screen and it carries Record's values (`.val`, `panel.css:502`). Line heights stay unitless (`docs/UI.md` Type). Code stays on `--fs-sm`: at 14px RPC's request and response at XL hold about 60 columns each side by side, and the Code editor at 55% about 110.

### 3.2 Mechanism

Token overrides, in the wide block at the end of `src/ui/panel.css` (`--head-h: 52px` goes with the other tokens in `:root`, `panel.css:3-34`):

```css
@media (min-width: 900px)  { :root { --fs-xs: 12px; --fs-sm: 13px; --fs-md: 14px; --ide-fixed: 850px; } }
@media (min-width: 1600px) { :root { --fs-sm: 14px; --fs-md: 15px; --mx-first: 400px; --ide-fixed: 890px; } }
```

Every `font-size` in the file is already a token (`scripts/check-ui.ts:95` enforces it), so no rule changes for type. Two rules move to the larger step where the content is what the user reads: Record's value cell (`.field-table .val`) and Code's result table (`table.result-table`, `panel.css:1381`) use `--fs-sm` on wide instead of `--fs-xs`.

### 3.3 Fixed px under the larger type (decided, not "re-measure")
- `.kv` value track `minmax(264px, 1fr)` (`panel.css:831`): "OdooBot (#1) · 2026-12-03 18:21:51" in mono is about 265px at 13px and 286px at 14px. Set 288px at L, 312px at XL.
- `.langs { max-height: 58px }` (`panel.css:740`): two rows of chips. Write it as `calc(2lh + 12px)` with the chip's line height, so it follows the type at every width (narrow computes the same 58px; confirmed by the parity shot).
- Code's aside bound `clamp(280px, var(--aside-w, 320px), 100% - 810px)` (`panel.css:1424`): 810 is the editor's strip at 12px (490px in English) plus the result's 320px. The strip grows with the type: 531px at 13px, 572px at 14px. Replace 810px with `var(--ide-fixed, 810px)` (850 at L, 890 at XL; the fallback keeps narrow as it is). `THREE_PANES = 1180` (`code.tab.ts:45`) stays: at L a 1180px container still leaves the aside 330px, and XL starts at a 1392px container.
- Fixed heights with text: tab rows 34px, title lines 36px, toolbars 40px, fields 28/32px. Fields, bars and title lines use `min-height`; 15px × 1.55 = 23px fits 34px. Verified in the Arabic and Japanese shots.
- Record's type column 88px and matrix marks 58px hold their texts at 12px. Leave.

## 4. Per tab

### 4.0 After this plan, at 1920

The share of the 1712×1028 content surface that holds work (panes, tables, code), estimated from the 1920 shots and the mock; ±10%.

| Tab (mode) | Today | After | What fills it after / why it stays small |
|---|---|---|---|
| View (work) | ~35% | ~90% | Inspect: field list 560px + inspection pane to the bottom; Final XML to the bottom when open |
| RPC (watch) | ~60% | ~100% | list + pane to the bottom; request and response side by side, the response above the fold |
| Perf (work) | ~45% | ~100% | list + pane to the bottom; SQL scrolls with the pane, no 260px box |
| Apps (work) | ~80% | ~95% | list + module pane to the bottom; description capped as prose |
| Code (work) | ~100% | ~100% | already an IDE; result table compact, numbers by their heads |
| Security (work) | ~50% | ~60% | larger type and a 400px name track; the right ~450px stays empty until a user is compared (pattern C: width goes to more columns, never wider cells) |
| Record (glance) | ~30% | ~35% | stays small: a filtered list of a few fields ends where it ends; the width goes to values, not to empty Definition cells |
| Translations › Find (glance) | ~25% | ~25% | stays small: a handful of hits per search; Record, View and Modules fill with one column per language |
| Menus (glance) | ~45% | ~55% | stays an index: used for seconds and leaves full screen itself (`menus.tab.ts:36`) |

Wireframes below are at 1440 (content 1232) unless marked XL. Work tabs first.

### 4.1 View (key 2): pattern A inside F
The Inspect section becomes a list and its detail on wide. The question asked most (`view.field.ts:1`) is "scan the fields, open one, read it, the next"; today the inspection (`holder`) sits above the field list (`listHolder`, `view.field.ts:28-30`), so each next field is a scroll down and back up.

```
| Screen summary                                                                     > |
| View inheritance  4 views · 4 modules                            [form] [search]  > |
| Inspect a field                                                [Pick on Page]  v   |
| [Filter fields      ] 48 fields  Hidden ...  | partner_id  many2one  Customer -> res. |
| locked       BooleanField  hidden            | Current state                          |
| authorized_transaction_ids  X2Many  hidden   |  readonly  yes  state in ['cancel',..] |
|>partner_id   Many2One  Customer              | Changes by view                        |
| ...  (list min(40%,560px), ↑/↓ moves)        |  1 sale  view_order_form  L53 placed.. |
|                                              | Who can see it   (pane to the bottom)  |
| Opening action                                                                     > |
| Final XML                                                                          v |
|  1 <form ...>     (fills the width; height to the window's bottom, scrolls inside)  |
```
- On wide, `fieldPart` builds the field list with `masterDetail(list, hint)` (`src/ui/lists.ts:187`, as `view.composition.ts:93` does) and shows the inspection in its pane (`setPane`); narrow keeps today's order, inspection over list. On a `WIDE` change the section body is rebuilt; the inspected field lives in `view.state.ts`, so nothing is lost. The field inspected when the section opens is opened in the pane, as inheritance opens the screen's own view (`view.composition.ts:94`).
- The section order is unchanged (the drill-down stays); Final XML and arch boxes reach the window's bottom (§5.4).
- Files: `src/features/view/view.field.ts`, `src/ui/panel.css`.

### 4.2 RPC (key 3): patterns A + B; at XL request | response
```
XL (1920): list 560 | pane 1152
| [Filter calls        ] 6 calls  All Pending Slow Errors   Clear  New Request             |
|------------------------+----------------------------------------------------------------|
| • /mail/thread/messages | /web/dataset/call_kw/sale.order/web_read                       |
|   11:55:39  23 ms       | 1 {                        | ok  HTTP 200 · 62 ms              |
|>• web_read  sale.order  | 2  "id": 3,                | [ 1 item                          |
|   11:55:39  62 ms       | 3  "jsonrpc": "2.0", ...   |   { 50 keys  "id": 7, ...         |
| (↑/↓ moves, new rows    | [Send] [cURL] [Profile]    |   (scrolls by itself)             |
|  do not take focus)     | (scrolls by itself)        |                                   |
```
- The pane becomes a container (`container-type: inline-size`). From a 960px pane (XL only), `.composer` (`panel.css:386`, markup `rpc.tpl.html:64-74`) is a grid `"route route" "text out" "actions out" / 1fr 1fr`, as tall as the pane, the editor and the answer each scrolling by themselves. Below 960px it stays stacked, as today. CSS only.
- The list-and-detail band runs to the window's bottom (§5.4); rows keep `--row-y` 8px (scanned, density beats air); ↑/↓ (§4.3).
- Files: `src/ui/panel.css`.

### 4.3 Perf (key 8), Apps (key 6), Security › Groups: pattern A with `tablePane()`
These use `tablePane()` → `.groups-md` (`perf.tab.ts:110`, `components.tpl.html:88`), `minmax(352px, 2fr) minmax(0, 3fr)` (`panel.css:1107`), a viewport rule from 900px. RPC and View use `masterDetail()` → `.master-detail` (`panel.css:837`), a container-760 rule.

```
Perf at 1440
| Off  profiling allowed until 11:57   Collect: [SQL] [Python stacks] [QWeb]  ?  [Start] |
| [Filter requests          ] 7 requests  Group by method  Static files  11:56:40 v  R  |
|-------------------------------+-----------------------------------------------------|
| Request          SQL Time  At | web_read  sale.order   #1394 · /web/dataset/call_kw  |
| get_views         90  96ms .. | 70 queries  20 ms SQL  42 ms total  ~22 ms Python   |
|>web_read          70  42ms .. | ! N+1: one query runs 10x  (prose 72ch)             |
| (↑/↓ moves the open row)      |   SELECT ...  (no 260px box: scrolls with the pane)  |
|                               | (pane and the line between panes to the bottom)     |
| Delete profiles:  This session (7)  Mine  All                                        |
```
- List caps: `.master-detail { grid-template-columns: minmax(0, min(40%, 560px)) minmax(0, 1fr) }`; `.groups-md { grid-template-columns: minmax(352px, min(40%, 560px)) minmax(0, 1fr) }`, keeping the 352px floor; `.groups-md.fit` (Security › By model) unchanged. Both equal today's split below a 1400px container.
- ↑/↓ in a list beside its pane moves the open row and the pane follows, as in the devtools Network panel. Built once in `src/ui/lists.ts` for `masterDetail()` and `tablePane()` lists, with `roving()` (`src/ui/dom.ts:28`): wide only (narrow, a row opens by drilling in, so arrows only move focus); a row arriving at the top of RPC's live log never takes focus or the open row. Applies to RPC, View inheritance, View › Inspect, Perf, Apps, Security › Groups.
- Perf: `.perf-query pre` (`panel.css:1215`) uncapped in the pane (one scroll region). The recorder's Start button stays at the bar's end, as every bar's action (`docs/UI.md` Bars).
- Apps: the module description frame capped at 900px (Odoo's HTML is prose); the action bar unchanged (pattern H).
- Files: `src/ui/panel.css` (`.master-detail` :837, `.groups-md` :1107, `.perf-query pre` :1215, `#apps` rules), `src/ui/lists.ts` (↑/↓).

### 4.4 Code (key 9): pattern G
```
| console.py  console.js                    [] (h) ? [] | Result  v 1 row  41 ms  Table JSON |
|  1 record.order_line.write({'discount': 10})           | id   amount_untaxed   amount_total |
|  2 return record.read([...])                            | 7          1,535.4        1,535.4 |
|  (editor 55%, 13px)                                     | (table as wide as its columns)    |
| Ln 2, Col 55   sale.order #7   admin (uid 2)                              [Run · Dry run v] |
```
- Result table `width: max-content` on wide, its rules ending with it, `--fs-sm`; editor and gutter follow `--fs-sm` (the gutter is in `ch`). The aside bound uses `--ide-fixed` (§3.3). Three panes stay at a 1180px container: available at 1440 (1232), not at 1280 (1072).
- Files: `src/ui/panel.css` (`table.result-table` :1381, `#code .value-box` :1373, `#code .ide` :1424).

### 4.5 Security (key 4): pattern C + F with aside
Already the most wide-tuned tab (`split()`, tracks). Gets the type step and `--mx-first: 400px` at XL; its shape stays (see §4.0).
- Files: `src/ui/panel.css` (tokens; prose cap on the legend and notes). No TS.

### 4.6 Record (key 1, default): glance; Compare is pattern C
```
| About this record                                                                  v |
|  Model  sale.order     Id  7      Xmlid  sale.sale_order_7 (noupdate)                |
| Fields                                                                             v |
|  [amount_total         x] 1 of 100 fields  Stored Computed Relational ... Copy JSON  |
|  Field         Type      Value (13px, takes the rest)          Definition (≤72ch)    |
|  amount_total  monetary  1706                                  Total · stored · f .. |
| Compare saved records    (table to the window's bottom, not 60vh)                  v |
```
- Field table tracks `min(25%, 280px) 88px minmax(0, 1fr) minmax(0, 72ch)` (`panel.css:533`): the Definition is capped by its track, so the freed width goes to values (JSON, HTML, long chars), not to empty space inside the Definition cell. Values at `--fs-sm`; `.compare-wrap` to the window's bottom (§5.4); `.kv` per §3.3.
- "About this record" as an aside beside Fields at XL was considered (it would put the field table at the top) and left for the Phase 0 review; see decision 4.
- Files: `src/ui/panel.css`.

### 4.7 Translations (key 5): Find is a glance; Record, View, Modules are pattern C
```
| Find a text  Record  View  Modules (.po)  Languages                                    |
| [Order Date          x] [Pick on Page] [Find]                                          |
| Field label                                                                            |
|  Source (≤320px)        English (source)              Where to change it (≤480px)      |
|  sale.order.date_order  Order Date                    Field date_order: its module's ..|
```
- `.matrix.wide` is shared by all four views (`matrix(…, true)` in `translations.find.ts:82`, `.record.ts:41`, `.view.ts:34`, `.modules.ts:114`), so Find gets its own class from `translations.find.ts:82` (e.g. `find`), and only that class gets the tracks: first column `min(28%, 320px)`, last `min(36%, 480px)`, the middle the rest. No table cap: `.subview-body table.matrix.wide { width: calc(100% + 48px) }` (`panel.css:1671`) keeps the tinted head band to band. The term × language tables are unchanged: languages already share the width.
- Pick on Page: already steps the panel aside (§5.3).
- Files: `src/features/translations/translations.find.ts`, `src/ui/panel.css`.

### 4.8 Menus (key 7): pattern E
- The type step only. Columns are `columns: 256px`, a minimum: under the 1376px cap they are about 320px (`panel.css:1680`), which holds 14px rows and 15px titles in four columns.

## 5. Shell items

### 5.1 Header context (wide only)
```
| [logo] Odoo Debug | sale.order  #7  form  Sale Orders · prod_acme · Mitchell Admin  as Marc Demo   Odoo 18.0   ⟳  ▢v  − |
```
- Database and logged-in user after the action name, muted, at ≥900px only (`display: none` below; there they go in the version pill's tooltip). Both are in `SessionInfo` (`src/odoo/models.ts:13-17`), which detection fetches (`sessionInfo()`, `src/odoo/detect.ts:31`) but does not keep: `OdooContext` gains `db` and `user`. The own window's title gains the database.
- "as Marc Demo" in `--warn` when Security simulates a user, through a two-function shell hook in the style of `src/ui/window-mode.ts`: `setActingAs(name | null)` in a new `src/ui/context.ts`, called by `security.bar.ts`, read by the header. Security's own user bar keeps its line.
- db and user ellipsise before the model does.
- Files: `src/odoo/detect.ts`, `src/entrypoints/panel/index.ts` (`statusParts()` :148-161), `src/entrypoints/panel/panel.tpl.html`, new `src/ui/context.ts`, `src/features/security/security.bar.ts`, `src/ui/panel.css`, the static header in `website/panel/index.html`.

### 5.2 Own window default size
- `DEFAULT_BOUNDS` (`src/entrypoints/background/detached-panel.ts:9`) 560×860 → **976×860**. The own window is for watching beside the page (behaviour.md §0), so it should be the smallest width that is the wide layout with a list and its detail side by side: 976 − 208 = 768px ≥ 760. 960 would give 752px, under the threshold, and RPC would open its calls by drilling in. On a 1440 laptop 976 leaves the page about 460px; on a second screen it is a third of a 1920 display. The remembered bounds (read at :37, saved at :96) still win, so existing users keep their window.

### 5.3 Pick on Page in full screen
- Today: Translations' pick already steps the panel aside: `pagePickText` hides `odoo-debug-root` while picking and restores it on click or Esc (`translations.injected.ts:16-19`, "the panel (in the page, maybe full screen) steps aside"). View's `pagePick` does not (`view.injected.ts:81-108`), so in full screen it asks for a click on a page the panel covers.
- Change: `pagePick` steps the panel aside the same way: hide `odoo-debug-root` at start, restore it in `done()`. Full screen is never left, so nothing re-lays out, and the result still comes back by the relayed `odoo-pick` message (`rpc-relay/index.ts:18`, `view.tab.ts:52`); the panel waits for nothing.
- Esc without assuming where focus is: both page pickers take focus to the page when they start (`window.focus()` after hiding the frame), so their capture listeners see Esc; and the panel cancels a pending pick on Esc too, through a small injected `pageCancelPick` that calls the picker's `done` (View already keeps it on `window.__odooDebugPick`; Translations gets the same). That covers focus left in the panel, and the own window, where focus is in another window.
- Files: `src/features/view/view.injected.ts`, `src/features/translations/translations.injected.ts`, `src/features/view/view.field.ts`, `src/features/translations/translations.find.ts` (Esc while picking).

### 5.4 Heights
One principle: **inside a pane that scrolls, no inner cap; a box outside one stops at the window's bottom; a list and its detail that end a tab fill it.**

| Today | Where | Wide rule |
|---|---|---|
| a list-and-detail band ends with its list | `.master-detail`, `.groups-md` | the tab (and any `.subview-body` between) is a flex column `min-height: 100%`; the band `flex: 1 0 auto`. The list's `align-self: stretch` (`panel.css:839`) draws the line to the bottom; no calc, so `main` never scrolls by the bars above (the case `panel.css:1660-1663` guards) |
| `.code, .json { max-height: 60vh }` | `panel.css:863` | in a pane, `:is(.pane, .groups-pane, .split-inner) :where(.code, .json):not(textarea)`: `none`; elsewhere `:where(.code, .json):not(textarea)`: `calc(100vh - var(--head-h) - var(--subnav-h, 0px) - 48px)` |
| `.compare-wrap { max-height: 60vh }` | `panel.css:1582` | `calc(100vh - var(--head-h) - var(--subnav-h, 0px) - 48px)` |
| `.perf-query pre { max-height: 260px }` | `panel.css:1215` | `none` (it is in Perf's pane) |

- `:where()` and `:not(textarea)` keep the specificity low and leave every editor textarea alone: the Code editor and RPC's composer both use `textarea.code` (`panel.css:390, 1486`).
- `--subnav-h` is set on a sub-view's root (`parts.ts:146`) and inherits down; outside a sub-view it is 0. The 48px leaves the next title line in sight. The "elsewhere" cap is approximate when a filter bar also sticks; that is acceptable for a box that scrolls by itself.
- Popovers keep their caps (`.search > .suggest` :434, `.search-col.cats` :754).

## 6. Phased rollout

Each phase is one PR. Common acceptance for Phases 1–4:
- Screenshots with the existing method (`website/panel/index.html?tab=<id>`, puppeteer from `node_modules`, the scratchpad `shoot.cjs`): all nine tabs at 960×860, 1280×800, 1440×900, 1920×1080, dark and light (`?theme=`), plus View, Security and Record at 1440 with `document.documentElement.dir = 'rtl'` (Arabic is supported: `src/i18n/i18n.ts`; logical properties only).
- Narrow parity: all tabs at 420×800 and 800×800, and the popup (the built `dist` popup page or the `docs/design/popup` mocks, which load `panel.css`), identical before and after, compared on decoded pixels.
- `npm run check` green (includes `check:ui`); `npm run website` so `website/panel/panel.css` matches.
- Keyboard: Tab order, 1–9, the tablist's arrows, Esc leaving full screen; focus visible at the new sizes. Browser zoom 200% at 1440 falls back to the rail; nothing scrolls sideways at 340px.

### Phase 0: mock for sign-off (no product code)
- `docs/design/fullscreen/redesign.css` (token tiers, heights, list caps, RPC's composer grid, Record's tracks, Find's tracks) and `docs/design/fullscreen/mock.html`, a copy of `website/panel/index.html` linking it, with the few DOM changes the CSS cannot make: View › Inspect as a list and its detail, the header's db/user/"as", Find's class. `?tab=` works as on the demo, as in `docs/design/record-fields/`.
- Shots of all nine tabs at 1440 and 1920, today's beside the mock's, plus §4.0's table re-measured on them.
- Accept: the owner signs off, or answers decisions 1, 4 and 5 on the pictures.

### Phase 1: Pick on Page (a bug, shipped alone)
- §5.3.
- Accept, by hand in a real Odoo (the demo cannot pick): in full screen, View › Pick on Page hides the panel, a click on a field brings the panel back with that field inspected, still in full screen; Esc cancels with focus in the panel and with focus on the page; Translations unchanged except the panel-side Esc; the same in docked, floating and the own window.

### Phase 2: type and heights together (the first visible PR)
- §3 in full (tokens, `.val` and result table, `.kv`, `.langs`, `--ide-fixed`), §5.4 in full, `--head-h` in the five literals.
- Accept: body text 13px at 960/1280/1440 and 14px at 1920 (computed style in the shot script); no clipped text in tab rows, title lines, fields (Arabic, Japanese, French); at 1440×900 the `sale.order` form's Final XML fills to the bottom with one scrollbar; Perf's SQL scrolls with its pane; RPC's, Perf's and Apps' panes and their line reach the window's bottom and `main` does not scroll on a short list; the Code aside opens beside the result at 1440 and the strip does not wrap at 14px.
- Regenerate `website/screenshots/*.png` (`npm run screenshots`) in the release that ships this phase.
- `docs/UI.md`: Type (sizes per tier), Widths ("three layout breakpoints; one type step at 1600px"), The wide panel (heights), Code console (aside bound).

### Phase 3: re-composition of the work and watch tabs
In this order, each a commit, the PR shippable after any of them:
1. View › Inspect as a list and its detail (§4.1).
2. ↑/↓ in lists beside a pane (§4.3).
3. RPC request | response at XL (§4.2).
4. List caps with the 352px floor (§4.3), Perf's SQL, Apps' description.
5. Record's tracks (§4.6), Code's result table (§4.4), Translations › Find's class and tracks (§4.7), prose 72ch, `--mx-first` at XL.
- Accept: at 1920 View's Inspect pane runs to the bottom beside the field list, and ↓ from a field opens the next one with the pane following; RPC at 1920 shows the response beside the request with no page scroll; RPC's new rows never move focus or the open row; at 960 Perf's list is still 352px; no prose line over 72ch (`getBoundingClientRect().width` against `1ch`); Code's numbers within one column gap of their heads; Find's sections keep aligned columns and the head tint runs band to band; Translations › Record, View and Modules unchanged.
- `docs/UI.md`: A list and its detail (cap, ↑/↓), Tables (caps and fills), The wide panel, Keyboard.

### Phase 4: header context and own window
- §5.1 and §5.2.
- Accept: the header shows db and user at ≥900 and not at 420; Security's simulated user appears in the header and clears when reset; a fresh own window opens at 976px with the sidebar and RPC's list beside its pane; `website/panel/index.html`'s header updated.
- `docs/UI.md`: Shell (header line, own window), Actions and safety ("which database" is said).

Phase 2 is CSS only. Phases 1, 3 (items 1–3 and Find's class) and 4 touch TS.

## 7. Open decisions for the owner

1. **Where the 14px step starts, and the breakpoint rule.** 1600 or 1440: a 1440 viewport is the default MacBook full screen, where Odoo is 14px; at 1600 it gets 13px. The tier is a fourth width, which `docs/UI.md` ("three breakpoints, no more") must allow. Recommendation: 1600, look at the Phase 0 shots at 1440, lower it if 13px reads small next to Odoo; amend the rule to "three layout breakpoints, one type-only step", so type never becomes a precedent for layout.
2. **The simulated user in the header.** It needs a small shell hook that Security writes to, the first piece of tab state the shell shows. Recommendation: do it; writing as another user is the riskiest state in the panel and the header is the one place every tab shares.
3. **Own window 976×860.** It is wide enough for the wide layout with list and detail, and it takes about two thirds of a 1440 laptop. Recommendation: 976; remembered bounds keep any user's own choice. The alternative is 560×860 (today) with the wide layout only on demand.
4. **Glance tabs keep their shape.** At 1920 Record, Translations › Find and Menus still show mostly empty space under short content (§4.0), by design. One cheap re-composition exists: Record's "About this record" as an aside beside Fields at XL. Recommendation: keep them as they are unless the Phase 0 shots make the owner want the Record aside.
5. **A draggable list/detail split.** `splitter.ts` could let the user size the list in RPC, Perf, Apps and View, remembered per tab, replacing the fixed `min(40%, 560px)`. Recommendation: not now; ship the fixed cap and add the splitter only if users ask to resize.
