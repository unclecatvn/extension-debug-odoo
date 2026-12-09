# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [Semantic Versioning](https://semver.org/). Each release on GitHub uses its section below as release notes.

## [3.0.1] - 2026-12-10

### Changed

- **Full screen reads at desktop distance**: from 900px wide the type is a step larger, 13px, and Odoo's own 14px from 1600px; the narrow panel is unchanged. Code, JSON, XML and SQL run to the window's bottom instead of stopping at 60% of it (Perf's SQL at 260px), a list and its detail fill the tab, the list stops at 560px and the detail takes the rest, and text to read stops at about 72 characters a line.
- **Top bar**: on the wide panel the open tab's views (Security's Record · By model · This model · Groups · System, Translations' views) sit on the top line beside the model, the id and the view type; who you are sits on the right, the user over the database, with "as Marc Demo" in the warning colour while Security simulates someone. When the views don't fit they go back to their band. The Odoo version shows only when it warns (untested or unsupported); otherwise it is in the database's tooltip.
- **RPC, as the Code console**: the call's route is a file tab in a strip, with Copy as cURL, Profile → Perf and Why was it blocked? as icons and ▷ Send where Code has ▷ Run (Ctrl/⌘ + Enter in its tooltip); the body is a flush editor with a status bar of facts under it (Ln and Col, the call, the body's size); the answer is a Response panel as Code's Result (the state, the time, Copy). On the wide panel the request and the response sit side by side, no boxes inside boxes. New Request uses the same layout.
- **Buttons in Code's and RPC's bars**: 28px tall on the narrow panel and 32px on the wide one, with readable labels; Send and Run are filled, the other actions are buttons at rest, not bare text.
- **Security, who the tab is about**: one line, User · Companies · Compare with, on every width. Each opens a picker: the user with a search, the last five chosen and archived users on demand; the companies as Odoo's switcher (a box per company, a click on a name switches to it, the ticks apply on close, a filter above 9 companies); the user to compare with. Simulating someone else tints the user, with ↗ to log in as them and ✕ to come back to yourself. The form and its wall of company chips are gone.
- **Security › Record, full screen**: the rule opened sits beside the table, its domain as written and as evaluated for the user, the first rule that refuses the record opened by default; where there is no room beside the table it opens under its row.
- **Security's tables, full screen**: a table of marks fills its column: the names take the room and Read, Write, Create and Delete stay at the end, lined up from table to table, so no empty band is left on the right (This model, By model, Groups). This model's rule opens beside the tables, as Record's does, ↑ and ↓ moving between rules.
- **Security › System**: `user_context` and the server check's raw data are shown as code, as Code shows JSON (numbered, coloured, folds, Copy). Check Again is a button at the end of the Server check's title, with the time it last checked.
- **Record, full screen**: the record is one line of facts (Name, External ID, Created, Last updated; the header already says the model and the id), the fields a table of Field, Value and Definition with values on one line, the quick filters quiet after "Show only", Copy as JSON at the bar's end.
- **View, full screen**: Inspect a field is the field list with the inspection beside it.
- **↑ and ↓** open the next row of any list beside its detail (RPC, Perf, Apps, View, Security › Groups and By model).
- **Perf's requests**: a request's name is whole (the method, its model beside or under it, a route broken at `/ . _ ? &`), its id and time of day on a second line; the numbers sit in narrow tracks, Time first, the heavy-SQL pill kept. The recorder is one grid: the state at the start, help and the button together at the end.
- **Translations › Languages, full screen**: the active languages fill their column, the languages not active are listed beside them with Activate, and the legend under the table is gone.
- **Own window**: it opens 1024×860, wide enough for a list beside its detail; the size you gave it before still wins.

### Fixed

- **Pick on Page in full screen** (View › Inspect a field): the panel steps aside while you pick, so the page can be clicked, and comes back with the field inspected; Esc in the panel cancels the pick instead of leaving full screen, and the focus returns to the panel.
- **A section's title** no longer slides over the filter bar above it when its section scrolls away (Translations › View showed it most).
- **Record**: a computed field without `@api.depends` is shown as computed.
- **Security › Record and This model** are drawn again for the narrow panel when the panel was narrowed while another tab was open.

### Accessibility

- Tooltips show above an open picker. Esc closes a picker without leaving full screen and gives the focus back to its button; a picker's search is a combobox. The identity buttons say their tags (me, superuser, archived) to screen readers.

### For contributors

- The design records are in the repository: [docs/design/fullscreen](docs/design/fullscreen/PLAN.md), [wide-shell](docs/design/wide-shell/PLAN.md), [perf](docs/design/perf/PLAN.md) and [security-user](docs/design/security-user/PLAN.md), each with its plan, mock and before/after shots. Shared pieces added: `popoverButton()` in `src/ui/menu.ts`, `identity()` and `avatar()` in `src/ui/components.ts`, an inline list and Recent for the search field, `src/ui/context.ts` for what a tab hands the header, and `src/features/pick.ts` for the page pickers.

## [3.0.0] - 2026-12-04

### Added

- **Dock to the Side**: chosen in the menu of the panel's window button, it puts the panel on the window's right edge, top to bottom, and the Odoo page makes room beside it instead of lying under it: its dialogs and menus stay in the page's part. Drag the panel's edge to resize; the page keeps at least 768px. Remembered per Odoo. It works on the backend and on website pages (there the page scrolls as a whole beside the panel, and a header that Odoo fixes on scroll scrolls away with it).
- **Code, as an IDE console**: two file tabs, console.py and console.js, each keeping its own code, then Snippets, History and the Guide as icons. The editor has small line numbers, the caret's line tinted, indent guides and VS Code's Light+ and Dark+ colours; a status bar under it says Ln and Col, what the code runs on and as whom, and warns "Writes are saved" in a mode that writes. Splitters between the editor, the result and the aside move by pointer or keyboard and are remembered; History and the Guide open in the aside (the Guide starts with an example any user can run, with Insert into editor). Loading shows a skeleton in the shape of what comes.
- **Code, the result beside or below the code**: on the wide panel the result sits beside the code or under it, as VS Code's panel; drag its tab bar to move it (a guide shows where it will land, Esc cancels) or press Result below the code in the strip. The place and the height are remembered; the narrow panel keeps the result under the editor. Below 1180px, History, Snippets and the Guide take the result's place.
- **Code, the result's JSON as code**: Table | JSON shows the value numbered and coloured like the editor, an indent guide per level, long lines wrapped under their key. An array or object folds with a chevron (folded, its line says how many entries it holds; Alt+click folds or unfolds all inside it). A big value opens at once and paints the next lines as you scroll, "Lines 1–400 of 5,000"; a text over 1,000 characters is cut with an ellipsis, and Copy > JSON still gives it whole.
- **Code, the result's tabs, facts and tools on one row**: Result, Output and Calls, the facts of the run, Table | JSON, Copy and download share a row that stays in sight over the scrolling result and rearranges itself to the pane's width. A Python run no longer says it was rolled back.
- **One search field**: the fifteen searches of the panel are one component in three kinds: a filter (as you type), a find (on Enter) and a pick (suggestions). The same look (a pill whose edge darkens under the pointer, the accent inside it when focused), the count right after the field, one empty result ("Nothing matches …" and Clear Filter), Esc and <kbd>/</kbd> in every tab, a filter's text kept until Reload Data.
- **Popup, copy a value of This page**: a double click on the host, the Odoo version or the database copies it, and its row shows ✓ for a second; a single click copies nothing. <kbd>Tab</kbd> reaches each value and <kbd>Enter</kbd> copies it; its tooltip is the whole value, then "Double-click to copy".

### Changed

- **One look for the whole panel**: its interface now follows a written standard, [docs/UI.md](docs/UI.md) (colour roles, type, one spacing scale, one of each component, risky actions, states, accessibility), each rule with the published guidance it rests on. `npm run check:ui`, part of `npm run check`, measures the stylesheet against it.
- **Icons**: one set, drawn the same on every system. The characters that stood for icons (● ○ ✓ ✗ ⚠ ▶ ↗ and an emoji lock among them) were drawn by whatever font the system had; every icon is now the set's, in the text's colour, with one stroke at every size. A legend and its table show the same drawing.
- **Tabs by the panel's width**: under 480px (420px by default) the tabs are a strip of nine icons filling the row, the open one tinted over an accent line, each name in its tooltip, and the content keeps the whole width. A panel dragged wider than 480px shows a rail at its side, each icon over its name; Hide Tab Names collapses it to icons (remembered). From 900px wide (full screen too) the tabs are a sidebar. In the rail and the sidebar the open tab is a solid row in the accent (Odoo's purple in the light theme), with no tint or stripe, and its name no longer pushes the tabs below it in the rail in Spanish, Indonesian and Portuguese. Keys <kbd>1</kbd> to <kbd>9</kbd> open the tab in that place (not while typing), said in each tab's tooltip. A red dot on RPC tells when a call fails while another tab is open; opening RPC clears it. Under 480px the header and the strip take two rows above the content, where there were three.
- **Window mode**: one button in the header, its icon saying where the panel is (floating, docked to the side, full screen), opens a menu that moves it to any of them or to its own window, the mode in use ticked; Minimize stays beside it. The header has three buttons where it had five. <kbd>Esc</kbd> closes the menu only; a second <kbd>Esc</kbd> leaves full screen.
- **Buttons, filters and tags no longer look alike**: a button is a rectangle and each view has one main button; a filter that is on or off is a pill, ticked when on; a tag is a small grey label. What deletes is red and stands apart.
- **Confirming**: the panel asks in its own dialog, not the browser's: it names what will happen, its button says the outcome ("Uninstall", "Delete"), Cancel has the focus. Uninstalling a module asks for its name to be typed.
- **A row's detail on the narrow panel**: a module, a profiled request, a call, a view or a group opened takes the list's place, under a Back button that returns to the same row at the same place, instead of unfolding in the middle of the list (View, RPC, Apps, Perf, Security › Groups). Rows with a few short facts (a field, a rule) still unfold in place.
- **Record, full screen**: the fields are a table: Field, Type, Value and Definition are columns that line up down the list under titles that stick, a restricted field's groups under its name, so a value or a type is found by looking down a column. The narrow panel keeps its rows.
- **Menus**: an index of the technical screens in four groups (Database Structure, Views and actions, Security, Automation and settings). On the wide panel the groups are columns, up to four, a group never split, each screen with its icon, its name, its model and its action's xmlid; the narrow panel keeps one list, a title over each group.
- **Copy on a block of code**: every block of code, JSON or text to read has a Copy icon at its top corner, as a query in Perf had, ✓ once copied: View's own and final XML (the own XML had a Copy button above it, the final XML none), Record's values, RPC's parameters and answers, Security's user_context, Code's History and Guide.
- **Views of a tab**: Security, Translations and Apps show their views as a band of names under the tabs, the open one in bold over an accent line, which stays in sight while the view scrolls, its filter bar under it. Every tab's filter bar reads the same: field, count ("12 fields", or "3 of 12 fields" when some are filtered out), toggles, a choice, then the actions with the main one last. Translations' views are blocks, a table in each with the same columns from block to block.
- **Security**: the result comes first, the reasons under it; who the tab is about is one line, its searches under Change. Full screen uses the width: tables of marks have fixed columns that line up from table to table, and what explains or fixes the answer sits beside it (Record: "To allow it" beside the Result; This model: ACL, rules, membership and the configuration check on one screen; System: Session beside Server check). The box to paste an access error is gone (see Removed).
- **Perf**: what the profiler is and its three steps show only while nothing is profiled; the explanations moved behind two "?" buttons ("How Perf works", "How to read a request"). **View**: the page's own view opens beside the list on the wide panel; one search field finds a field and Enter inspects it, with no note before one is inspected; its sections lose their numbers and are named Screen summary, View inheritance, Inspect a field, Opening action and Final XML. **Code**: the Run button says the mode it runs in and turns red when it writes.
- **Full screen**: it is the whole window now, with no gap around it, and its layout is flat: one surface, the sections edge to edge with a line between them, a list and its detail divided by one line, instead of rounded cards on a grey canvas. Every tab starts at the same left edge; a table of marks is as wide as its columns need, a row's name and its marks within one glance; a search field no longer stretches across the screen.
- **Sections**: every tab is made of the same section: a band on the wide panel, a block of its own on the narrow one (edge to edge, a rule over and under, 12px apart, the first text 12px in). Its title, a few words in the accent colour, stays in sight under the bars above while the section scrolls; the filter bars and column names in it stick under it. Titles are clearer: About this record, Server check, Time by function, Repeated queries (N+1?).
- **Tooltips**: one kind, shown at once, for every button and mark.
- **Words**: a count of one reads as one ("1 group", "1 user", "1 row"); the three search fields whose hint was longer than the field say it in two words ("Filter fields", "Text on the page", "Search modules"), the rest in their tooltip; Security's summing rows say "Result for the user"; Install is the filled button of a module that is not installed.
- **Popup**: a short settings sheet in three blocks, drawn as the narrow panel's blocks (edge to edge, no rounded cards). This page: Host, Version and Database a row each, named, the value in the code font, cut with … and whole on hover (a long database no longer pushes the host out; Database is hidden on the login page), then the debug mode, and Keep it on for this Odoo as a switch. Settings: Language and Theme open a menu drawn in the theme instead of the system's list, the themes grouped as Odoo's, the light ones, the dark ones. Shortcuts: one per line, its keys as caps, "Not set" when it has none, Change opens chrome://extensions/shortcuts, the ⌥/Alt + click tip at the end. The chosen option of a segmented control has an edge in every theme (it nearly vanished in One Dark Pro and Solarized Dark).

### Removed

- **Security**: the box to paste an access error. The RPC tab hands a refused call to Security by itself; another user's error is checked by opening the record and choosing the user.

### Fixed

- **Apps, on the narrow panel**: "Uninstall…" opened its preview below what was in sight, behind the bar of actions, so the click seemed to do nothing; and once confirmed, the steps ran hidden behind that bar. The preview is scrolled to when it has loaded, and each step comes into sight as it starts. The steps are read out as they arrive (a live region).
- **Apps › Pending**: with modules waiting, the warning is a warning (its mark, how many wait, what Odoo will do), Cancel All is red and stands apart from Apply Now, and the dialog before applying uses the table's words and a red button when a module is to be uninstalled. The Modules view said on Odoo 19 that Odoo would run the waiting modules at its next operation: 19 refuses, and the line now says so.
- **Tables**: a column of numbers is aligned to the end, in tabular figures, its title over its numbers (Perf, Security › Groups, Apps); in Translations a long text is shown whole on the wide panel and on four lines on the narrow one, where it was cut at 90 characters.
- **Perf**: a request opened said its time twice. **Translations › Modules**: the import form is not shown when English is the only language (there is none to import into). **Apps**: a row's checkbox is a 24px target.
- **Translations › Record** no longer fails on a record with an empty translatable field (a product without a purchase description): Odoo answers `false` for it, and the view now shows no row for a field with nothing to translate.
- **A detail pane beside a list** stays right under the bar above it when that bar takes two lines (a narrower window): it slid under the bar while scrolling.
- **Apps › Dependency diagram**, expanded on the wide panel, no longer covers the header and the sidebar. A module opened beside the list ends above the action bar however many picked modules that bar shows, and its Manifest shows one name and its value per line (three abreast left each value two letters wide).
- The panel's window buttons (the window mode and Minimize) wait until the panel knows its tab: a click in the first moment was lost.

### Accessibility

- Text, field borders and the focus ring meet WCAG 2.2 AA contrast in the eleven themes; one visible focus ring for everything the keyboard reaches; the tabs, a tab's views and the segmented controls move with the arrow keys; chips and checkboxes are 24px targets; nothing moves under "reduce motion". Keys <kbd>1</kbd> to <kbd>9</kbd> are announced on the tabs (`aria-keyshortcuts`); a tab keeps its accessible name when its name is hidden; the dot on RPC is read as "New errors"; a code line's fold chevron is a button (Fold / Unfold, expanded or not) reached with <kbd>Tab</kbd>; the help "?" buttons open a popover that takes the focus, closes on <kbd>Esc</kbd> and gives the focus back.

### For contributors

Nothing here changes what the panel does.

- **One helper for each piece the tabs had copied**: copy feedback (`copyFlash`), folds (`fold`), the wiring of a tab's views (`viewShell`), a tab's state per Odoo (`perOrigin`), quick-filter chips (`filterBar`), running a page function with its "no response" error (`execOrError`, `NO_ANSWER`), JSON kept in storage (`readJson`, `writeJson`), and a few smaller ones. Tabs import the shared widgets from `src/ui`, not through their own files.
- **Files named for what they hold**: in `src/ui` a DOM-free module is `<x>.logic.ts` beside its renderer `<x>.ts` (`json.logic.ts` and `json.ts`, `domain.logic.ts`, `xml.logic.ts`), `cards.ts` is `sections.ts` and `code.ts` is `code-view.ts`; no import cycle is left.
- **Imports**: what one tab hands another (RPC's call to profile, its access error) goes through `src/features/handoff.ts`. `npm run check:imports` also holds the order between the libraries: `injected` imports only `contracts`, `extension` also `i18n`, `odoo` also `extension`, `injected` and `i18n`, `ui` only `i18n`.
- **Website and docs**: `npm run website` copies the panel's stylesheet to `website/panel/panel.css` for the site's demo; [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes the layout, the file names and the import order as they are now.

## [2.3.1] - 2026-11-26

### Changed

- **Icon**: Bọ Đô, the extension's new logo: a round bug with two teal-tipped antennae, white on the purple tile. In the toolbar, on the extensions page and in the stores.

## [2.3.0] - 2026-11-10

### Added

- **Security policy**: [SECURITY.md](SECURITY.md) says how to report a vulnerability privately and what it covers.

### Changed

- **License: the Apache License 2.0**, in place of the Sustainable Use License: free to use, modify and share, commercially too. Releases before this change keep the license they came with.
- **Package**: the English catalog and the translation template are no longer shipped (English is the source text, read from the code); Chrome 120 or later is asked for, what the build targets.

### Security

- **Panel**: only the panel in its own window takes the tab it inspects from its address; embedded in a page, it is bound to that page's tab whatever the address says.

## [2.2.0] - 2026-10-09

### Added

- **Languages**: Arabic, German, Spanish, French, Indonesian, Japanese, Brazilian Portuguese and Simplified Chinese, besides English and Vietnamese. Chrome's language picks one, the popup changes it. Arabic lays the panel and the popup out right to left; code, technical names and keys stay left to right.

### Changed

- **Popup**: the language is a list, like the theme.

### Fixed

- **Security**: the Read / Write / Create column names, the HIGH / MEDIUM / LOW / INFO pills and the sentences that name an operation ("This group may read") are translated, no longer English in Vietnamese.
- **Translations**: the "%s texts" count of a record's or a view's texts is translated.

## [2.1.0] - 2026-10-08

### Added

- **RPC pending requests**: elapsed waiting time and All / Pending / Slow (≥ 1 s) / Errors filters. Completion updates the original row without replacing edited request parameters; Clear does not bring back an in-flight call when it finishes. Detached panels mark requests from a replaced page as response unavailable rather than leaving them pending forever.
- **Code history**: the last 20 completed runs per Odoo origin, database and user, in panel memory only. Inspect saved output, restore code without executing or enabling writes, save as a snippet, or clear history. Oversized outputs are explicitly omitted; historical inspection does not refetch record names or field metadata.
- **Record comparison**: select 2–5 saved records in a list/kanban, or pin one and open another of the same model. Compare fields side by side with search and Differences only, preserving unknown/unreadable cells. Unsaved form changes are excluded; binary values compare sizes, not contents.
- **Perf groups**: aggregate the loaded requests by model/method (or route), with count, sum, median and SQL count; drill down to existing request details and baseline tools. Aggregates cover the latest 200 fetched profiles after exclusions, not the whole database; summed duration is not page load time.
- **Perf › copy a query**: an icon at the top right of a query opened (repeated, slowest, by line of code) copies it as run, with its values.
- **Browser regression smoke**: `npm run build && npm run test:browser` drives the built extension in Chrome against an isolated in-memory fixture. This is not new live-Odoo version coverage.

### Changed

- **RPC**: Errors Only becomes a status filter (All / Pending / Slow / Errors), one at a time, under the search box on the narrow panel. A request's JSON body is edited in the code editor of the Code tab (now shared, `ui/editor.ts`): coloured like the answer, with line numbers.
- **Wording**: notes, hints, tooltips and messages say one thing, shorter (174 strings, English and Vietnamese); Vietnamese terms made consistent (field, user, bản ghi, nhóm, Xoá).
- **Layout**: Record's comparison card comes after Fields and shows only the actions the screen allows (Compare selected on a list / kanban, the pin on a form), differing values tinted, field names kept in sight while the table scrolls sideways. Code's Snippets, History and Guide buttons carry an icon and keep only it on the narrow panel, so the bar stays on two lines; the ⟳ buttons (Code, Perf) use the reload icon.
- **Folds** (a Perf request's parts, a Security group's, an Apps module's): sections of one plane under a title line, their tables without a frame of their own: no more cards inside cards.
- **Popup**: no more Open the Panel in Its Own Window button; the panel's ⧉ button and the shortcut (chrome://extensions/shortcuts) still do it.

### Fixed

- **Perf**: a request opened on the narrow panel no longer shows twice (under its row and in the pane) after switching to full screen, and back; the column names of a table in the pane stick to the pane's top while it scrolls, no rows showing above them.
- **Code**: line numbers from 10 on no longer break digit by digit in the gutter.
- **Tables in tables** (a Perf request opened on the narrow panel): only the outer column names stick while scrolling, no longer covered by the inner ones.
- **Security › System**: its sub-titles (user_context, Companies) spaced like the section titles; the views bar, when it wraps (a long model name), fills each line.
- **Selects** (popup theme, Perf session, Translations import): the arrow is as far from the right edge as the text from the left one, the same on every OS, instead of the browser's against the border.

## [2.0.0]

The TypeScript rewrite of Odoo Debug, for Odoo 18.0, 19.0 and 20.0: every difference between them in one adapter per
version, checked against the database on each page.

- **Record**: every field of the record (definition, value by type, what recomputes it), quick filters, copy as JSON.
- **View**: the view told as a story: which views from which modules build it, in Odoo's order; one field through them; the combined arch.
- **RPC**: the page's JSON-RPC calls; a call opens as its request, edited and sent again right there (the recorded answer below it until then); a new request; Copy as cURL for the external API (18: /jsonrpc, 19: /json/2); ⏱ Profile a call (Perf).
- **Security**: rights as tables (ACLs and rules × operations, domains evaluated for the user); rights on every model; groups, what each grants, who has it; try a group; compare users.
- **Translations**: where a text comes from and where to change it; a record's and a view's translations; .po coverage, export, import; languages.
- **Apps**: modules as in Odoo's Apps menu; Activate / Upgrade / Open Forms; ⚠ code newer than the database; a module's description, manifest, dependencies both ways (what an install brings, auto-install included, as Odoo computes it) and as a diagram, its data and models; uninstall previewed by Odoo's wizard; operations left pending.
- **Menus**: the technical screens a developer opens all day (Models, Fields, Record Rules, Views, Crons, Actions, Parameters…), one click away without debug mode; opened in the Odoo page, ↗ in a new tab.
- **Perf**: Odoo's profiler read back, the requests slowest first (static files apart): each request's diagnosis (what to look at first: an N+1 and the line running it, the database, Python, or nothing), its time split SQL / Python and by function of the modules (from the Python samples), its SQL in words ("Reads res_partner"), code as code (function() module/path.py:line, copied on click); the lines of code sending it, N+1 suspects, the slowest queries; a baseline to compare with; flame graph; clean up.
- **Code**: an ORM console as the logged-in user on the screen's record / records / model: JavaScript in the page (read-only, dry run, writes) or Python on the server (a dry run rolled back for real); results shown by type; snippets.
- **⌥/Alt + click on the Odoo page** copies a field's technical name: a field, its label (a readonly one too), a list cell or column header, or a tracked change in the chatter (*Draft → Sent (Status)*: `state`).

Odoo 20.0: an adapter of its own, every server call, route and webclient internal the panel uses checked against the 20.0 sources (not yet run against a live 20 database).

- **Security**: 20's ir.access (permissions OR-ed, restrictions AND-ed) read as ACLs and record rules: the same tables and simulation; no permission refuses, every _inherits parent checked, `time` back in domains, the new 'access' operator flagged as uncertain when simulating another user; an AccessError saying 'delete' read as unlink.
- **Apps**: the uninstall preview on 20 (no show_all, applications listed apart); the modules left waiting run along with the next operation again, said per version.
- **Perf**: profiling allowed or not read with get_str; sessions counted with formatted_read_group.
- **Translations**: .po export with 20's binary read format.
- **Record**: binaries shown as their size on 20 (no bin_size: read with load='web').
- **Code**: JavaScript read_group on 20 calls formatted_read_group; exists() works (it is private on the server: checked with a search).
- **RPC**: Copy as cURL for /json/2 knows 20's read_group, web_unlink, no exists.
- **Menus**: Access Rights (ir.access) on 20, where Record Rules is gone.

## [1.4.0] - 2026-10-02

### Added

- **Releases go to the Chrome Web Store by themselves**: a new version pushed to `main` is uploaded to the store and submitted for review by the same CI run that makes the GitHub release (three repository secrets to set once, see README › Releasing).

### Changed

- **Installed from the [Chrome Web Store](https://chromewebstore.google.com/detail/odoo-debug/mfmamdbagelffoedimmjpolhalmngcjk)**: the README and the website point there, no more zip to download and load unpacked.
- **License: the Sustainable Use License**: free to use and modify for personal or non-commercial use or a company's own internal work, free to share only free of charge and for non-commercial purposes, not to sell; a commercial license can be asked for. Pull requests come with [CONTRIBUTING.md](CONTRIBUTING.md)'s one-sentence Contributor License Agreement: UncleCat may license a contribution on any terms.
- **Perf tells what to look at.** Off, the tab explains what it is for in three steps (start, do the slow action in Odoo, come back), the previous session folded under them. The requests come slowest first, one line each (name, SQL count, duration) over a bar against the slowest one, the static files (scripts, images, manifest…) behind a *Static Files* chip; *⟳ Refresh List* sits next to *Stop Profiling*. A request's detail starts with a plain diagnosis and what to do: N+1 (one query run 5× or more, with the code calling it and its source line), most time in the database, most time in Python, or fast, nothing to optimise; then its time split between SQL and Python, the Flame Graph a labelled button beside it. Three views below, the one the diagnosis points to shown first: **By Code**, from the profiler's Python samples (the Flame Graph's data), the functions of the modules the time went to, with their source line and callers; **Repeated Queries** and **Slowest Queries** in words ("Reads `res_partner` · 10×", the code that ran it, its time), the SQL one click away, with a verdict on top (no slow query: the database is not the problem). Code shows as code everywhere: `function()` then `module/path.py:line`, which a click copies.
- **RPC: a call is edited right in its detail.** No more *Edit & Resend*: the route and JSON body are the editor straight away, the recorded answer below them; *Send* (or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Enter</kbd>) replaces it with the new one.
- **"Open source" becomes "source available"** on the website, the README and the intro film, the project being restricted from selling.

## 1.3.0 - 2026-10-01

Thanks to [@anhbtit](https://github.com/anhbtit) (AnhBT) for the Menus tab, i18n › Languages and the many improvements and fixes of [#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10), marked (#10) below.

### Added

- **RPC: edit a call and send it again, or send a new one.** *Edit & Resend* on a logged call opens its route and JSON body for editing; *Send* (or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Enter</kbd>) posts it with the page's session and shows the result or the error with its traceback below. *New Request* starts from a `search_read` on the current model, for any route of the JSON-RPC API. *Copy as cURL* (on a logged call, or of what is being edited) replays it outside the browser: a `call_kw` becomes the external API's `execute_kw` on `/jsonrpc` with an API key from `$ODOO_API_KEY`, any other route keeps the session cookie from `$ODOO_SESSION`. A call's detail now reads actions, parameters, then the result (the error first when it failed), and editing turns the parameters into the editor in place.
- **Security: log in as the picked user, in an incognito window.** Clicking their name (next to the search box) opens Odoo's login page in a private window with their login filled in and brings you back to the current page once logged in: you type their password there (2FA included), your own session stays as it is. The extension never sees the password. Incognito windows share their cookies, so one other user at a time per Odoo.
- **Menus tab**: the technical screens a developer opens all day, one click away without debug mode or the Technical menu: Models, Fields, Record Rules, Views, Menus, Model Data, Crons, Actions Window, Actions Server, Reports, Parameters, Sequences, Mail Templates (the list of OCA's `developer_menu`, with nothing to install). A click opens the screen in the Odoo page, as its menu would (leaving full screen, so it shows); ↗ opens it in a new tab. Each row gives the model and, in full screen, the action's xmlid, both copied on click. For Access Rights managers; Mail Templates only shows with the mail module. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **i18n › Languages**: activates one or more languages and loads, or reloads, their terms for every installed app, with Odoo's Add Languages wizard (Overwrite Existing Terms optional). Needs Settings rights; the active languages are chips that toggle their code in the field. The export below lists the new languages right away. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Apps › ⟳ Update Apps List** beside the count: Odoo's Update Apps List on its own, the new modules join the list at once (no page reload), the typed modules and the filters kept. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Keyboard shortcuts**: <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> shows / hides the panel, <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> turns debug mode on / off. The toolbar popup lists them, and *Change* opens Chrome's shortcut settings.
- **Debug mode kept on per Odoo**: *Keep it on for this Odoo* in the toolbar popup reopens every page of that instance in debug (or assets), after a module upgrade or from a bookmark too. A URL with `?debug=0` is left alone, and picking *off* stops keeping it.
- **⌥ Alt + click a tracked change in the chatter copies the field's technical name**: on *Draft → Sent (Status)*, `state`. The chatter only shows the label: the name comes from the model's fields with that label (both are named when two share it, the first is copied).
- **Security › Groups as a tree**: the groups given to the user at the top, each with *Remove* (shown on the row under the pointer) and a `+N` of the groups it implies; a click on the group (anywhere on its row) opens them, nested under it, so it reads why a group is there; *Expand all* opens every branch. A group implied by several opens under each of them. Typing turns it into the flat list of every matching group, with *Try* on the ones the user doesn't have. Buttons share one small style: *Apply* filled, *Remove* red on hover.
- **The panel can be resized**: drag its corner away from the Odoo Debug button to any width and height, kept per Odoo; double-click that corner for the default size. Wide enough (900 px), it takes the full-screen layout.
- **The panel in its own window**: <kbd>⧉</kbd> in the panel header (also in the toolbar popup, and a shortcut to set in `chrome://extensions/shortcuts`) opens it in a separate window, beside the page or on another screen, while you stay on the Odoo page: it follows that tab (navigation, reloads, RPCs, picks) and the page keeps only the round button, which brings the window to the front. <kbd>⧉</kbd> there puts it back into the page. The header's buttons are regrouped: ⟳, then the panel's own ⧉ ⤢ −.
- **MIT License**: the project is now released under the [MIT License](LICENSE).

### Changed

- **Toolbar popup**: "This page" shows the Odoo version and database next to the host (one line, an icon each), and the debug mode switch reads Off / Debug / Assets. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Apps › search bar like Odoo's**: each facet has a coloured label (a funnel for a filter, the field name for the category), its values joined by an italic *or*, and ×; when they fill a line the input goes to the next one and ▾ stays as tall as the bar. The filters start at Installed each time the panel opens (they used to be remembered, so a cleared filter stayed cleared). ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Apps / i18n lists**: a module's name and title are one line, cut with a single … at its end (the title goes first, the row never overflows); hovering the row shows it whole, drawn over the version, ↗ staying on top. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **The Translations tab is titled i18n**: shorter in the tab strip, and what the folder it exports to is called. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Card titles stay short**; what they used to spell out goes in an ⓘ after the title, shown on hover or keyboard focus: ACL (`ir.model.access`, the rows in green apply to the user), System parameters (`ir.config_parameter`, secrets masked), View › Form fields (invisible / readonly / required, evaluated on the record shown), Perf › Repeated queries (N+1 suspects). Long titles are shorter, their detail in the ⓘ: Identity (was Identity & metadata), Hidden fields (Fields hidden from the user), Model audit (Model configuration audit), Inherited views (Inherited views — <type>), i18n › Languages (Activate / Update Languages). Titles are in Title Case, like Odoo's labels (Context & Domain, User Risks, Why Allowed / Blocked…). ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Security**: plainer labels than `groups=` in the model part ("Hidden fields", "Allowed groups", "not restricted to any group"). ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **RPC and Perf: times are on the browser's clock** (its timezone), no longer in UTC: the time of a call, of a profiled request, and the "since" of the recording. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Filter counts on their own line** under their input, on the right (Apps, i18n, Record › Fields, Security › Groups and System Parameters, Perf): the input gets the whole width. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- Text fields show focus with their border only, no ring around them. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **README and website**: a 87-second intro film of the extension used on Odoo replaces the overview image (`npm run intro` records, edits and scores it); the RPC tab's text and screenshot show Edit & Resend, New Request and Copy as cURL.

### Removed

- The Show / Hide Panel button of the toolbar popup: the round button on the page does it (and <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd>). ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- The call counter on the RPC tab: the tab itself lists the calls. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))

### Fixed

- **The panel and the Odoo Debug button stopped answering after the extension was updated** (Chrome Web Store update or a reload while developing): the tabs already open kept the old content scripts, the panel hung on *Connecting…* and neither − nor the button worked until the page was reloaded. The extension now injects its scripts again into the open tabs when it is installed or updated.
- **RPC tab in an incognito window** (where Security logs in as the picked user): the calls the page made after the panel opened never showed, e.g. the `name_search` of a many2one being typed in; the tab kept what the page had recorded before, nothing when the panel reopened with the page. ⌖ Pick on Page (View) never came back either. Chrome sends an incognito tab's extension messages to the regular profile, not to the panel in that tab: the page now hands them to its own panel directly. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **Errors from non-Odoo sites listed under Odoo Debug** in chrome://extensions, e.g. "Connecting to 'https://ad.doubleclick.net/…' violates the following Content Security Policy directive": the RPC recorder wrapped `fetch` and XHR on every site, so a request the site's own CSP blocked was blamed on the extension. It now hooks them only on Odoo pages, once `odoo` is defined; elsewhere the page is left untouched. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- **⌥ Alt + click on the label of a readonly field copied nothing** (e.g. *Customer* on a confirmed sales order): a readonly field has no input for the label to point at, the name now comes from the label itself.
- Rows with buttons on the right (Security › Groups and System parameters, View › inherited views) keep the buttons in their own column again, top-aligned, instead of wrapping under a long name: the style had been renamed away in 1.2.0. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))
- The Code editor, the RPC editor and the module inputs of Apps / i18n no longer underline JSON and code as misspelled.
- Code tab › Guide: suggestions take the fields of the variable's model (the last `env[…]` model only when the variable isn't understood), as they have for a while. ([#10](https://github.com/unclecatvn/extension-debug-odoo/pull/10))

## [1.2.0] - 2026-09-30

### Added

- **Color themes, like an editor's**: besides Odoo's system / light / dark, the toolbar popup offers GitHub Light, Solarized Light, GitHub Dark, Dracula, Monokai, One Dark Pro, Nord, Solarized Dark and Catppuccin Mocha. The whole panel follows, syntax colours of the Code tab included, in every open panel at once.
- **RPC and Perf in full screen: list on the left, detail on the right**, like the Network tab of the devtools. The selected row is highlighted and its detail (parameters and result, or the SQL analysis) stays in sight while the list scrolls. Beside the page, rows still unfold in place; switching between the two keeps the open row.
- **Security: which group would allow it?** A blocked operation in *Why allowed / blocked* lists the groups that would allow it (from the model's ACLs and record rules), the ones adding the fewest groups first, with what else they imply.
- **Security: try a group before adding it.** *Try* simulates a group on the user without writing anything: every card below (why allowed / blocked, ACLs, risks) is recomputed with it, then *Apply* adds the tried groups in one write or *Discard* drops them. It replaces *+ Add*.

### Changed

- **A modern, minimal look**: neutral greys with Odoo's purple as the only accent, a line icon on every tab, rounded cards with a chevron, segmented controls and softer focus rings. Beside the page, the tabs become one bar of icons (the active one shows its name, the others on hover). In full screen, the sidebar runs from the top and holds the brand, with icon + name tabs, and the content sits on a grey canvas: each block a white panel, lists with a tinted header row and roomier rows, row actions (↗) quiet until hovered.
- **Full screen layout**: the tabs move to a sidebar on the left, the header fits on one line (brand, model, id, view, buttons), and the content sits on one plane without card frames, only rows keep a line between them. Short blocks sit side by side (View: Action | Context; Security: Groups | User risks, ACL | Fields hidden, Session | System parameters), key / value blocks show three pairs per line, and the Code editor sits beside its result.
- **The panel follows the round button** while it is dragged: beside it, aligned on its top in the upper half of the window and on its bottom in the lower half (it used to stay on the bottom edge).
- **The round button hides in full screen**: it covered the panel's bottom right corner (Open Forms, Export & Download). <kbd>−</kbd> brings it back.

### Fixed

- **Record › Fields**: a long value (JSON, HTML…) no longer spills over the rows below it; it stops at three lines with an ellipsis, the full value opens with a click on the row.

## [1.1.0] - 2026-09-29

### Added

- **Security › user search**: find any user by name or login in a search box (matches listed under it, ↑ ↓ Enter or a click), instead of a long select. **My User** comes back to yours.
- **Security › Groups**: the picked user's groups, with one filter box that also lists the groups they don't have while typing, each with **+ Add**. **Remove** shows on the groups nothing else implies; an implied group is marked as such and says which group implies it (Odoo would add it back). Writing needs Access Rights and asks first.

### Changed

- **Access and Security are one tab (Security)**, in three parts: **User** (search, groups, risks), the current **model** for that user (why allowed / blocked, ACLs, fields hidden by `groups=`, configuration audit) and the **Instance** (session with Become Superuser, system parameters, checks). Another user's groups, ACLs and record rules can be read, not only yours.
- **Why allowed / blocked** shows the server's exact `has_access` answer next to each simulated verdict when the picked user is you (the separate Effective access card is gone). The Access tab's record rules table is gone too: this card lists every rule for the picked user.

### Removed

- **Account switching** in the Security tab: Switch to This User (incognito login) and Impersonate in This Session (OCA `impersonate_login`). **Become Superuser** stays, in the Session card (Settings users only).

### Fixed

- **Security › Why allowed / blocked**: the four verdict boxes no longer overflow the panel when an ACL or model name is long.

## [1.0.0] - 2026-09-29

### Added

- **Code tab › ORM Console**: JavaScript with an ORM-like `env` (`env['sale.order'].search(…)`, `.read()`, `.mapped()`, `.write()`, any public method…) run in the Odoo page with the logged-in session, so the server applies that user's access rights, record rules and active companies. Fields read like in Python (`return rec.state`, `rec.partner_id.name`, prefetched when iterating a recordset) and written by assignment (`rec.state = 'sent'`, a `write` sent in order with the other calls). Suggestions while typing: the models of the installed modules after `env['`, their fields in strings and after a dot (following relations: `partner_id.country_id.`), the recordset methods. Read-only by default (writes are blocked before they are sent); **Allow Writes** lets them through, each committed at once. Results as a table, prints, errors with line and server traceback, and the list of calls made. The code is kept per Odoo server (origin). With **Auto Refresh** ticked (offered once Allow Writes is), the view on screen reloads its data after writes (Odoo's `soft_reload`, like web_refresher).
- **Minimize** (− in the panel header): hides the panel back to the round button, which reopens it as it was.

- **Code editor** instead of a plain textarea: syntax colours, line numbers, the suggestions open under the caret, and typing is smarter: `(`, `[`, `{` and quotes come in pairs (typing the closer skips it, Backspace between a pair deletes both, a selection is wrapped), Enter keeps the indent and puts the closer of `{ }` on its own line, Tab indents. Undo (⌘/Ctrl+Z) works through all of it.
- **Code tab layout**: the editor fills the tab, under one bar (▶ Run, Allow Writes, Auto Refresh, the user it runs as, Guide). The result has its own scrolling area below it, headed by a sticky status line (ok / error, read-only, ms, calls). The guide (available variables, recordset API, examples) is hidden until Guide is pressed. Long lines wrap instead of scrolling sideways, each keeping its line number.

### Changed

- Every tab in sight, nothing to scroll: beside the page the 9 tabs are laid out 5 + 4, in full screen on one row.
- The debug mode switch (`off` / `debug` / `assets`) moves from the panel header to the toolbar popup, which shows the page's current mode.
- Tabs have no side padding (cards edge to edge), and a tab with a single card shows it without a title to click.
- **Perf tab** in one card: status and Start / Stop on one line, a one-line note, then the requests with a filter and a count. Rows read like the RPC tab (method + model), with id · time · CPU below; the panel's own requests (ir.profile reads, session info) are left out.
- **Apps tab** in one card: the modules to act on are typed or ticked in the list below an Odoo-like search bar. Its filters are Odoo's own (Installed / Not Installed, Apps / Extra, and the category), shown as facets inside the bar (× or Backspace removes one) and picked from ▾; Installed by default, remembered.
- **Translations tab**: one input for the apps to export: the word being typed searches the installed modules (name or title) listed below it, ticking one puts its name in the input, Enter picks the match; typing the names still works. Languages are toggles (the active ones, the chosen first, two rows that scroll when there are many, the choice remembered), next to a locked Template (.pot) chip; the list takes the panel's height and a full-width button at the bottom says how many files it will download.

### Fixed

- **Code tab suggestions** follow the variable: after `partners = env['res.partner']…` and `orders = env['sale.order']…`, `partners.` offers res.partner fields (it used the last `env[…]` written). Also understood: `const x = rec.partner_id`, `for (const l of order.order_line)`, `env.user.` / `env.company.`, and `orders.mapped('…')` / `partners.filtered_domain([['…` (the fields of that variable). Dragging the scrollbar of a long list no longer closes it. Picking a suggestion with Tab / Enter while a Vietnamese input method (Telex) is composing the word no longer types it twice (`search_readsearch`), and skipping a closing `']` no longer leaves the list of models open for Enter to pick from.

## [0.1.1] - 2026-09-29

### Added

- **Translations tab**: exports the translation template (`.pot`) and the `.po` of each language for several apps (`;`-separated), and downloads every file to `Downloads/<module>/i18n/`. Needs the new `downloads` permission.
- **Switch to This User** (Security › View as user): opens an incognito window on the current page, at Odoo's login of the picked user (their password is typed there); the current session is untouched. With the OCA module `impersonate_login`, "Impersonate in This Session" and "Back to My User" are offered too.
- **Apps tab**: for a `;`-separated list of modules, Activate (Update Apps List, then install them all with their dependencies), Upgrade, or Open Forms (one new tab per module); each module's state is listed below. The Installed modules card moved there from the Access tab.

### Changed

- Lists in every tab show one line per row: the details below it (label, storage, module, domain, query…) open on a click on the row and close on the next one. Clicking a name still copies it. The wide 2-column table (760px+) keeps them in its second column.
- Every collapsible section (user_context, Companies, combined arch, parameters / result, queries…) starts closed.
- Every card of every tab starts closed and loads its data only once opened; the cards left open (or closed) stay so after ⟳ Reload Data, a reload of the page or the panel.
- Rows with an action button (↗) keep it in a right-hand column, lined up on every row.
- Button labels and tooltips capitalised like Odoo's ("Export & Download", "Reload Data"…). ⟳ Reload Data also empties the Translations form.
- Icon without the green dot.
- The Perf tab is now the last one.
- The panel is pinned to the bottom of the window (beside the button), so its header never goes off screen. The button sits on the bottom edge too until dragged elsewhere; dropped back near that edge, it sticks to it again.
- After a reload, the panel comes back on the tab you were on, scrolled where you left it (each tab keeps its own position).

## [0.1.0] - 2026-09-28

First public release. Chrome extension (Manifest V3) for Odoo 18 / 19 developers, no build step.

### Added

- **In-page panel**: a draggable round button on Odoo pages opens the panel next to it (shadow DOM + iframe, so Odoo's CSS and the panel's never mix). Position kept per Odoo instance; open state and full screen kept across reloads.
- **Full screen** (⤢, Esc to leave). From 760px wide, every list becomes a 2-column table with sticky column names.
- **Record tab**: identity & metadata (xmlids, noupdate, create/write user), every field with its definition, value, module, index, groups, and which fields it triggers a recompute of.
- **View tab**: inheritance tree of the current view (primary + extensions, priority, file), combined arch, action details, form field modifiers (invisible / readonly / required) evaluated like the webclient, "Pick on page".
- **RPC tab**: live log of JSON-RPC and JSON-2 calls, recorded from page load; errors with tracebacks, "why was it blocked?" jump to the Security tab for AccessErrors.
- **Access tab**: session (db, version, web.base.url, test_mode), effective rights, ACLs, record rules, groups, system parameters (secret-looking values masked) and installed modules.
- **Security tab**: simulate another user's rights, explain why an operation is allowed or blocked rule by rule, fields hidden by `groups=`, model configuration audit, instance checks (HTTPS, cookie flags, security headers, database manager, list_db).
- **Perf tab**: Odoo's built-in server profiler: start/stop, profiled requests, SQL summary with repeated queries (N+1 suspects), slowest queries, speedscope link.
- **Copy anywhere**: click a field name, model, xmlid or parameter value in the panel; ⌥/Alt + click a field, label, list cell or column header on the Odoo page to copy its technical name.
- **Toolbar popup** (also the options page): language (English, Tiếng Việt), theme (system / light / dark), show / hide the panel. The toolbar icon is only enabled on Odoo pages.
- **i18n**: gettext `.po` catalogs read at runtime, `npm run i18n` to extract and merge.
- **CI / release**: GitHub Actions run syntax checks, tests and the i18n check; bumping the manifest version on `main` tags and publishes a release zip.

### Security

- Odoo data only reaches the DOM through `textContent`; the session cookie value is never read (flags only).
- The panel page is a `use_dynamic_url` web-accessible resource, so other sites can't frame it.
- `odoo.conf` is not readable from a browser by design; nothing in the extension tries to.

[1.4.0]: https://github.com/unclecatvn/extension-debug-odoo/releases/tag/v1.4.0
[1.2.0]: https://github.com/unclecatvn/extension-debug-odoo/releases/tag/v1.2.0
[1.1.0]: https://github.com/unclecatvn/extension-debug-odoo/releases/tag/v1.1.0
[1.0.0]: https://github.com/unclecatvn/extension-debug-odoo/releases/tag/v1.0.0
[0.1.1]: https://github.com/unclecatvn/extension-debug-odoo/releases/tag/v0.1.1
[0.1.0]: https://github.com/unclecatvn/extension-debug-odoo/releases/tag/v0.1.0
