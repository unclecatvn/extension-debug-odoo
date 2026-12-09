# Security's views on the wide panel: no dead band, System's raw data as code

Status: implemented in `src/` on branch `fullscreen-workspace`; docs/UI.md is the reference now. Input: the owner's feedback ("Sửa lại các bảng Security › This model, By model, Groups: bị dư khoảng trống bên phải, xem thiết kế lại UI/UX"; "Chuyển raw data trong Security › System thành code, thiết kế lại phần này, kể cả nút Kiểm tra lại"), the built panel on the Odoo 18 of `tools/compose.yml` simulating Marc Demo, `src/features/security/*`, `src/ui/matrix.ts`, `lists.ts`, `code-view.ts`, `panel.css`.

Files here: `shots/before/` and `shots/after/`: the built panel on that Odoo as Marc Demo, `<view>-<width>-<theme>.png` for Record, This model, By model, Groups (Sales / User: Own Documents Only open, its ACL and rules unfolded) and System at 1920 (light, dark), 1440 and 420; `after/system-check-420-light.png` and `system-check-340-dark.png`, the server check's title line on the narrow panel. The website's demo (`website/panel/index.html?tab=security&view=models|model|groups|system`) has the four views now, taken from the built panel.

## 1. Findings

- A table of marks is as wide as its tracks (a name 400px, a mark 58px: 632px for four operations), on purpose: the marks stay within a glance of the name and the tables of a view line up. On a 1920 window (1712px of content) that leaves a band of nothing on the right of every column that holds one.
- This model: the main column is the tables' 632px, the aside the other 1080px; in the aside the fields' table stops at 496px, a 580px empty band beside it, and under the main column an empty field as tall as the fields' list (`shots/before/this-model-1920-light.png`).
- By model: the list keeps its 690px of tracks, the pane takes 1022px, and the pane's two tables stop at 632px: a 370px band on the window's right (`by-model-1920`).
- Groups: the list is two fifths (560px), the pane 1150px; a part opened (Access rights, Record rules) draws its table at 632px, half the pane empty (`groups-1920`).
- What the user scans: in This model, which group grants which operation and whether the user has it, then which rules limit the records and how (the domain, behind a click, opening under the row); in By model, a model's row, then why (the pane); in Groups, a group, then what it grants. The empty band holds none of it, and the domain, the one long thing, is the one thing hidden.
- System: `user_context` is a JSON tree in a grey box with a copy icon in its corner; the server check's raw data is a closed "Raw data" folding a plain `<pre>`; "Check Again" is a 24px chip under it, nothing saying when the check ran (`system-1920`). Code shows a JSON value as numbered, coloured code that folds, under a line saying what it is and how big, Copy at its end: the same data reads two ways in two tabs.

## 2. Principles

- A table of marks fills the column it stands in (a view's main column, its aside, a pane): its name column takes the room the marks leave, the marks keep their tracks (58px, 96px under a person) at the column's end. So every table in a column ends on the same edge and their marks line up, which fixed tracks only gave tables of the same count.
- A column is sized for what it holds, not left to its tables: a main column and its aside share the width half and half (the main never narrower than four marks' tracks, the aside never under 320px); By model's list and its pane half and half too (the list never narrower than its tracks); Groups' list stays two fifths (its rows are short), its pane the rest.
- What explains a row goes where the room is: This model opens a rule in the aside (as Record does), its name, whom it applies to and its domain, the first rule of the user open from the start; so the width the tables gave up shows the domain instead of nothing.
- Raw data is code: a value's JSON painted as Code paints it (numbers, the code colours, indent guides, folds), under a head line as Code's result line (its name, how many keys, Copy at the end), edge to edge in its section as a table is.
- A section's action sits at the end of its title line, a button of the IDE bars' size (`--ctl`: 28px, 32px wide) with its icon, its state just before it (Server check: "Checked at 10:42", "Checking…").
- Narrow (under 900px) stays as it is, except that System's raw data becomes the same code block (its nested values folded, so the block stays short).

## 3. Design per view

### This model (wide)

```
| Access rights (ACL)                        | Configuration check                          |
| Group                          R  W  C  D  | Low  ACL "sale.order.portal" grants read…    |
| ○ Sales / Administrator  …     ✓  ✓  ✓  ✓  | Low  Field "access_token" looks sensitive…   |
| ● Invoicing / Invoicing  …     ✓  ✓  ·  ·  |----------------------------------------------|
| Record rules                               | Rule                                         |
| Rule                           R  W  C  D  | Sales Order multi-company                    |
|>Sales Order multi-company …    ✓  ✓  ✓  ✓  | global: every user                           |
| ○ Portal Personal Quotations…  ✓  ✓  ·  ✓  | As written   [('company_id', 'in', …)]       |
| ● Personal Orders  …           ✓  ✓  ✓  ✓  | For the user company_id in [1]               |
| legend                                     |----------------------------------------------|
|                                            | Fields restricted to groups                  |
|                                            | Field                             Marc Demo  |
|                                            | activity_calendar_event_id  …          ✓     |
```

- Main and aside half each (856px at 1920); the tables fill them; ACL's and the rules' marks end on one edge.
- The rules open in a Rule section of the aside, under the configuration check and over the fields: the user's first rule open from the start, ↑ ↓ move it (as Record, `asidePane()`; the code shared). Rule stays there, not last: open from the start, it is in sight without scrolling the aside; when the user opens a rule with the aside scrolled down to the fields, the aside (it scrolls by itself) brings the Rule section to its top, the page does not move. Narrow, or with the aside under the main (1024px), a rule opens under its row as before.
- Why not move the fields into the main column: narrow would change order (fields before the check); the fields are a second answer (what the user sees), beside the first.

### By model (wide)

```
| [Filter models…] 200 models   Expand All  Collapse All                                   |
| Model                         R  W  C  D  Rules | Sales Order  sale.order                |
| › Analytic Accounting  analytic · 3 models …    | Marc Demo can read, write, create…     |
| ⌄ Sales  sale · 7 models …                      | Access rights (ACL): who grants what   |
|   Sales Order  sale.order     ✓  ✓  ✓  ·    2   | Granted by                 R  W  C  D  |
|   …                                             | Invoicing / Invoicing …    ✓  ✓  ·  ·  |
|                                                 | Record rules: which records            |
|                                                 | Rule                       R  W  C  D  |
```

- The list and its pane half each, the list never under its tracks (690px at 1920, so from about 1400px of content they part equally); the pane's tables fill it, their marks on the pane's end, under one another.
- Why not keep the list at its tracks and fill the pane: the pane's tables at 970px put the marks 700px from a group's name; half and half gives both sides about 560px of name.

### Groups (wide)

- The list stays two fifths, 560px at most (its rows are short names and four narrow numbers), the pane the rest; a part opened draws its table across the pane, the marks on its end. Nothing else changes.

### System (every width)

```
| Session                        [Become Superuser] | Server check     Checked at 10:42 [⟳ Check Again] |
| name      Mitchell Admin (#2)                     | High    Database manager has NO master password…  |
| …                                                 | Medium  list_db is on: database names are exposed |
|---------------------------------------------------| Info    Not served over HTTPS.                    |
| user_context   3 keys                        [⧉]  |---------------------------------------------------|
| 1 ⌄ {                                             | Raw data   7 keys                            [⧉]  |
| 2     "lang": "en_US",                            | 1 ⌄ {                                             |
| 3     "tz": "Europe/Brussels",                    | 2     "host": "localhost",                        |
| 4     "uid": 2                                    | 4 ›   "headers": { … } 7 keys                     |
| 5   }                                             | …                                                 |
|---------------------------------------------------|                                                   |
| Companies                                         |                                                   |
```

- `user_context`, the server check's raw data, and the companies when Odoo returns them in another shape: `jsonBlock()` (ui/code-view.ts), Code's JSON as code (`codeView()` with folds, the JSON shown as Code shows it: `jsonCode()`, shared now) under a head line of the Code result line's parts (`.ide-summary`, `.ide-sums`, `.value-tools`): the name, how many keys or items, Copy (an icon chip) at its end. A tool bar of 40px, a rule under it; the code edge to edge in the section, a rule under it.
- The raw data opens one level deep (its headers, the database manager and the cookie folded: their chevrons unfold them), so the block is about 10 lines; `user_context` is open.
- Server check: "Check Again" moves from under the raw data to the end of the title line, a button of `--ctl` with ⟳; "Checked at 10:42" (muted, `--fs-xs`) before it; while checking, "Checking…" and the button disabled. Become Superuser, Session's action, takes the same button.
- Main and aside half each, as This model; the companies' table fills Session's column.

## 4. Found on the way

- A view drawn one way per layout (Record, This model) was not drawn again when the panel went from wide to narrow: on the narrow panel the split has no box (`display: contents`), so its observer saw nothing; also when the panel crossed 900px while another tab was shown. Record kept its Rule section and Back bar under To allow it (`shots/before/record-420-light` scrolled). Now `whenAsideFlips()` watches the view's own box, which has one in both layouts, and draws again only while that split is in the page.
- Both views drew once for "beside" and again for "under" wherever the aside wraps (900–1160px): which one is now read on the split before it is filled. Empty, it wraps as it will full (no basis, explicit minimums), told by where the aside starts, not by its top.

## 5. Rejected

- Stretching the marks' tracks to fill: marks 150px apart read as a spreadsheet, not as a row's answer, and the legend's characters no longer sit under their column.
- Capping the tables and centring them: the band moves to both sides.
- Three columns in This model (ACL | Rules | aside): the answer order breaks (the rules beside, not under, the ACLs) and at 1440 it wraps.
- A Domain column in the rules' tables: a domain is several lines when it is not trivial; the aside shows it whole, evaluated for the user too.
- System's raw data in a dialog: it is read beside the findings it explains.
