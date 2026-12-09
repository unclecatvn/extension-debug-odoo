# Security's user bar, redesigned for the wide panel

Status: approved by the owner (one bar at every width, narrow wrapping) and implemented in `src/` (security.bar.ts and the ui widgets of §4); docs/UI.md → Security's user bar is the reference now. Branch `fullscreen-workspace`. Input: the owner's feedback ("Trong tab security có mục thông tin người dùng UI UX chưa ổn, thiết kế lại cho anh dạng full màn hình") and two shots (folded line; unfolded form), `src/features/security/security.bar.ts`, `security.ui.ts`, `security.tpl.html`, `security.state.ts`, `security.data.ts`, `src/ui/panel.css` (Security tab, `.sec-bar`, `.facts`), `docs/UI.md`, `docs/design/wide-shell/PLAN.md`.

Files here:

- `make.py` builds `today.html` and `mock.html` from `website/panel/index.html` (Security › Record of the demo). `?state=` picks the bar's state; the view under it is the demo's in every state. `redesign.css` is the only style added over `website/panel/panel.css`.
- `shoot.mjs` (puppeteer from the repo's `node_modules`) writes `shots/today/`, `shots/mock/` (1440×900, 1920×1080, 420×800; light and dark) and `shots/compare/` (today beside the mock, the window's top 600px).
- States. Today: `collapsed`, `open` (the unfolded form, 12 companies), `compare`, `acting` (Marc Demo). Mock: `collapsed`, `user` (the user picker open), `companies` (12 companies, the picker open), `compare`, `acting`.

Rebuild: `python3 docs/design/security-user/make.py && node docs/design/security-user/shoot.mjs`.

## 1. Findings

What the bar is for: it says who Security's answers are about and lets you change that. Three facts to scan (who is simulated, with which companies, compared to whom) and five actions (switch user, back to me, switch or tick companies, set or clear the compared user, log in as them). The archived toggle only widens the two searches.

- Folded, the line hides one of the three facts: the companies are not on it at all (`shots/today/collapsed-1440-light.png`), though record rules read them and they change the verdicts. With 3 of 12 companies on, the line reads the same as with 1.
- Unfolding is all or nothing. To change one thing (the compared user, one company) the whole form opens, about 290px tall, pushing the answer (the table) down; the line that said who it was disappears and comes back only after Close (`shots/compare/user-1440-light.png`, left).
- The form is a narrow-panel form on a wide screen: its fields stop at 600px (`.sec-bar .facts { max-width: 600px }`), the right 60% of a 1920 window is empty, the companies wrap into a wall of chips (3 lines for 12, `shots/today/open-1920-dark.png`), and nothing in the wall says how many are on or that ★ means current. It breaks docs/UI.md → Bars: a tool bar is 40px and nothing in it taller.
- A chip toggles a company, and the current one is "the first on": there is no way to choose the current company except untoggling the ones before it. Odoo's own switcher has two clear actions per row (tick it on, click the name to switch to it).
- Log in as is hidden: the simulated user's name is a link that opens an incognito window, with nothing saying so but a tooltip. The compared user's name does the same.
- "Change" is a small link at the line's end; "My User" (back to yourself) is a chip inside the open form only. Back to yourself is the most common move after a simulation and takes two clicks plus Close.
- The compare state shows as "↔ Marc Demo" at the end of the line, in the same weight as the rest; clearing it needs the form.
- Narrow (420px) has the same hidden companies and the same all-or-nothing form; the fold earns its keep there only by saving height.

## 2. How comparable tools present "as whom, in which scope"

- Odoo 18's company switcher (`addons/web/static/src/webclient/switch_company_menu/`): a navbar button naming the current company; its dropdown lists companies with a checkbox each (`menuitemcheckbox`, "Show/Hide X content") and the name as a separate button ("Switch to X", `aria-pressed` on the current one); a filter field appears above 9 companies; "Select all / Deselect all" at the top; ticks are staged and applied when the dropdown closes (`handleDropdownChange` → `apply()`), a name applies at once and closes. Odoo users already know this, so the mock copies it.
- Odoo's user menu and "as X" in this panel's header (wide-shell): identity is a person (initials or avatar, name) with details on a second level, not a form.
- Sentry's page filters and Grafana's org/data-source pickers: a row of compact dropdown buttons, each showing its current value ("project-a +2"), each opening a searchable, multi-select popover; the bar never grows.
- GitHub's context switcher and "View as": a single button with an avatar and name, a popover with a filter and recent entries.
- Chrome DevTools' device toolbar: one line of dropdowns ("Dimensions: Responsive ▾") above the page, the scope of the emulation in sight while you work under it.

The common pattern: one line of labelled value-buttons, each a popover; the value itself is the button; ✕ beside a value that can be cleared; nothing is an always-open form.

## 3. Design

### 3.1 Chosen: one context bar of three slots (not two columns)

```
wide, one 40px tool bar under the sub-nav (the sub-nav is up in the header)
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ User (MA) Mitchell Admin [me] admin · #2 · 157 groups ▾ │ Companies ★ My Company (San Francisco) [+2] ▾ │ Compare with ┆Choose a user ▾┆ │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
 compare set:   … │ Compare with (MD) Marc Demo demo · #6 · 10 groups ▾  ↗  ✕
 someone else:  User ▓(MD) Marc Demo demo · #6 · 10 groups ▾▓  ↗  ✕ │ Companies My Company (San Francisco) │ …
                     ▓ = --warn-soft, as the header's "as Marc Demo"      ↗ log in as (incognito)  ✕ back to my user

user picker (popover under the user button, 360px)        companies picker (popover under its button)
┌──────────────────────────────────────────┐              ┌──────────────────────────────────────────┐
│ (🔍 Search a user                      ) │              │ Companies  3 of 12 on      [All][Current only]│
│ Recent                                   │              │ (🔍 Filter companies                  / )│  ← above 9, as Odoo
│ ▌(MD) Marc Demo  demo · #6     10 groups │              │ ☐ AE                                     │
│  (JW) Joel Willis [portal] portal · #7  2│              │ ☑ My Company (Chicago)                   │
│──────────────────────────────────────────│              │ ☑ My Company (San Francisco)          ☆ │  ← current: tint, 600
│ ☐ Archived too        Name or login ↑↓ ⏎ │              │ ☑ My US Company                          │
└──────────────────────────────────────────┘              │ Ticked: on in their switcher… applies on close │
 typing replaces Recent with the matches                  └──────────────────────────────────────────┘
```

Why one bar rather than two columns (Simulated user | Compared with):

- The bar is context, the answer is under it (docs/UI.md → Principles: the answer first). A two-column card would be ~100px tall on every view, all the time, and half empty whenever nothing is compared, which is most of the time. One line costs 40px, as today folded.
- The compared user's data already has its own columns in the tables (Groups, By model: a mark per person); the bar only needs to say who it is.
- Three slots read left to right as one sentence: this user, in these companies, compared with that one. The companies sit right after the user because they are the user's.
- It matches the rest of the wide shell: the header line, the sub-nav, the filter bars are all one line of controls.

### 3.2 The slots

- A person is an identity button: initials in a 20px disc (accent tint; Odoo's default avatar is initials too, and no image request to the page), the name in 600, "me" pill for yourself, `login · #id · N groups` muted and cut first when short of room, ▾. Its tooltip carries the whole line. 32px high wide, 28px narrow, borderless at rest like the IDE bars' buttons, an edge while its popover is open.
- Someone else simulated: the identity button takes `--warn-soft` and the name `--warn`, the colour of the header's "as Marc Demo", so the bar and the header say the same thing the same way. After it, ↗ (log in as them, incognito: today's `loginAs()`, now its own button named "Log in as Marc Demo in an incognito window"; only for an active user) and ✕ ("Back to my user", one click).
- Companies: a value-button "★ current" plus a "+N" count of the others on; tooltip "On: A, B, C (3 of 12). ★ the current one". A user with one company gets the name as plain text, no button (today the row disappears; saying it costs nothing and the rules read it).
- Compare with: empty, a quiet dashed "Choose a user ▾"; set, an identity button (opens the same picker to change it), ↗ and ✕ ("Stop comparing").
- Labels ("User", "Companies", "Compare with") stay, `--fs-xs` muted as today's `dt`: they make the line readable as a sentence and cost ~150px on a 1440 screen that has 900 to spare.

### 3.3 The popovers

- User picker (dialog "Simulate a user"; also used for "Compare with" as "Compare with a user"): the existing pick search at the top, focused on open; under it, while empty, "Recent" (up to 5 users picked in this Odoo, yourself excluded); typing replaces it with the server's matches in the same rows (initials, name, a portal/public/archived pill, login · #id, groups at the end). Footer: "Archived too" (one setting for both pickers, as today) and the keys hint. Enter or a click picks and closes; Esc closes and the focus goes back to the button.
- Companies picker (dialog "Companies of <user>"): head "Companies", "3 of 12 on", All / Current only; a filter field above 9 companies (Odoo's threshold); rows as Odoo's: a checkbox (on or off) and the name (switch to it: it becomes current and is applied at once, the popover closes); the current row tinted with ★. Ticks are staged and applied when the popover closes, as Odoo's switcher, so ticking four companies redraws the view once, not four times. The last one on cannot be unticked (today's rule). A one-line note says what the ticks mean (`company_ids`, read by record rules).
- Both are popovers in the top layer (Esc, a click outside), anchored under their button from its start, 360px, flipping when short of room; nothing in the bar grows.

### 3.4 Narrow (420px): changes too, argued

The same DOM at every width; narrow the slots wrap (user; companies; compare), the meta and the separators go (the tooltip keeps the meta). Reasons: one implementation instead of a fold plus a form (the `<details>`, `barOpen`, the focus juggling of Change/Close all go); the companies become visible on narrow too; editing one thing no longer opens a 300px form in a 420px panel. Cost: the folded bar is 1 line today and 2–3 lines in the mock (`shots/mock/compare-420-light.png`): about 60px more. If that is judged too much, the narrow-only fallback is to show "Compare with" as an icon button on the user's line while nothing is compared (two lines then); not mocked.

## 4. Implementation plan

Layering (scripts/check-imports.ts): features → ui → i18n; the popover helpers go in `src/ui/`, the Security specifics stay in `src/features/security/`; no tab imports another.

1. `src/ui/menu.ts`: export a `popoverButton(btn, pop, focus)` (today's private `anchor()`, plus `aria-haspopup="dialog"`), used by `helpButton()` as now and by the bar's three slots. One popover pattern for the panel (UI.md → Components).
2. `src/ui/search.ts`: a pick option `inline: true`: the suggestions list is always shown under the field in the flow (not floating), and an `empty: () => T[]` source for what it lists before typing (Recent). Same keys and ARIA (combobox, listbox, `aria-activedescendant` as now).
3. `src/ui/components.ts`: `avatar(name)` (initials, the disc) and `identity(u, {me, acting})` → the identity button's content; used by the bar and the picker rows. Initials from the name's first two words, `aria-hidden`.
4. `src/features/security/security.tpl.html`: replace the `bar` template (no `<details>`): `.sec-bar > .sec-ctx[role=group]` with three `.ctx-slot`s; add `user-pop`, `companies-pop`, `company-row` templates. Remove `archived` (now in the picker's footer).
5. `src/features/security/security.bar.ts`: rewrite `securityBar()` around the slots: `userSlot()` (identity + ↗ + ✕ back to me), `companiesSlot()` (value-button or plain text; picker with staged ticks applied on `toggle` closed, a name sets `s.companies = [id, ...rest]` and closes), `compareSlot()`. Keep `who()`'s pills (me, superuser, portal/public, archived) in the identity. `tryBar()` and `appliedLine()` unchanged, still under the line.
6. `src/features/security/security.ui.ts`: `userSearch()` gains `recent` and `inline`; `loginAs()` returns an icon button (`data-icon=external`) instead of the name.
7. `src/features/security/security.state.ts`: drop `barOpen`; add `recent: number[]` (per origin, 5 at most, kept as `{id, name, login}` so Recent draws without a read); `pick()` pushes to it.
8. `src/ui/panel.css`: replace the `.sec-who`, `.who-line`, `.sec-change`, `.sec-close`, `.sec-bar .facts`, `.sec-bar dd`, `.archived-box` rules and the wide `.sec-bar .facts { max-width }` by `redesign.css`'s rules; `.sec-bar:has(> div:not(:empty))` must skip `.sec-ctx` (see the last rule of `redesign.css`). Remove `.sec-who` from the `details:not(...)` selectors.
9. i18n: new strings ("Choose a user", "Back to my user", "Stop comparing", "Log in as %s in an incognito window", "Recent", "Filter companies", "%s of %s on", "All", "Current only", "Simulate a user", "Compare with a user", the companies note); removed: "Change", "Close" (in this bar), "My User". `npm run i18n` (or the repo's check) for every locale.
10. docs/UI.md: Shell (header) unchanged; A tab's skeleton and Bars: Security's user bar is one line of three slots with popovers, no fold; Components: Popover button, Identity.

## 5. Acceptance checks

- Wide (≥ 900px), every Security view: the bar is one line, 40px, whatever is set; the three facts (user, companies with +N, compared user) are on it without opening anything; at 1440 nothing is cut for the demo's names, at 1100 the meta is cut first, the names never.
- Changing one thing never moves the table: every edit happens in a popover over the content.
- Keyboard: Tab reaches User, (↗, ✕), Companies, Compare (↗, ✕) in order; Enter, Space or ↓ opens a popover with the focus in its search or on its first row; ↑ ↓ move, Enter picks, Esc closes and returns the focus to its button; in the companies picker Space ticks, Enter on a name switches to it.
- ARIA: each slot button has `aria-haspopup="dialog"` and `aria-expanded`; each popover is a named dialog; the pick is the existing combobox; each company row is a checkbox named "On: X" and a button "Switch to X" with `aria-pressed` on the current one; ✕ and ↗ have names.
- Companies: ticks apply once on close (one re-render, checked by counting `c.rerender()` calls); a name applies at once; the last company cannot be unticked; a one-company user shows the name as text; ★ and +N match `sim.companies`.
- Someone else simulated: the identity is tinted `--warn-soft` like the header's "as X"; ✕ returns to yourself in one click and clears "as X" in the header; ↗ opens the incognito login (active users only).
- Recent lists up to 5 users picked in this Odoo, not yourself, forgotten with Reload Data.
- Narrow (420): the same controls wrap to two or three lines, no horizontal scroll, the popovers fit (`max-width: 100vw - 16px`).
- `npm run check` (imports, i18n, `check:ui` icon names and contrast) passes; light, dark and an editor theme shot at 1440, 1920 and 420.

## 6. Shots

- `shots/compare/{collapsed,user,companies,compare,acting}-{1440,1920}-{light,dark}.png`: today (left) beside the mock (right); `user` and `companies` are compared with today's open form.
- `shots/mock/<state>-<1440|1920|420>-<theme>.png`, `shots/today/<state>-<1440|1920|420>-<theme>.png`.
- Not mocked: the matches while typing (same rows as Recent), the 1024–1100 widths where the meta is cut, a superuser or portal user's pills in the bar, the narrow fallback of §3.4.
