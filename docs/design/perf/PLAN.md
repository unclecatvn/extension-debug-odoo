# Perf: the requests list and the recorder

## Compact revision (implemented)

- The recorder shows the state, the active collectors and Start / Stop. Open the collector summary to change Python stacks or QWeb and check the database deadline. The permission wizard, error and initial steps remain in the flow.
- The list keeps its search, grouping, static files, session and reload. Below 900px, the filters and bulk actions leave with the list; Back restores them. Delete profiles is a closed disclosure, not a row of red buttons.
- The request shows total time, query count and CPU when supplied, followed by one SQL/Python bar and the diagnosis. Expand the session line for the full route. The four tables start closed, remember later choices and defer the Python samples until needed.
- Browser coverage: `tests/browser/debug-workflows.mjs` uses the built extension with an isolated fixture. The screenshots in `shots/` compare the **earlier** layout pass below, not this revision.

## Earlier layout pass

Inputs: the owner's two screenshots of the narrow panel (Vietnamese, dark) and `shots/before-*.png` (the website demo, `?tab=perf`, at 420, 800, 1440 and 1920, light and dark, RTL at 1440). The narrow panel (under 900px) changes only where Perf itself changes; no other tab moves.

## What the owner reads

- The list is sorted slowest first, so the first question is "which request is slow, and is it slow because of SQL or because of Python?". The answer is the time, then the SQL count (a heavy count is the N+1 smell), then the CPU time (Odoo 19). The time of day is the least useful column: it only tells two requests apart.
- The name is the second question: which method on which model, or which route. It must be read whole, then the id to find it again. Nothing in the name column may be cut letter by letter (UI.md → Tables).

## What is wrong now (the owner's screenshots)

- Four number columns take about 55% of a 420px panel, because each carries 12px of padding on both sides (`.matrix :is(th, td).c.n`) and the Vietnamese head "Thời gian" and the time of day are wide. The name column is left with about 130px.
- The name cell is a no-wrap flex row (`.mx-label .row`), so the method and the model shrink against each other and break inside words: `web_r` / `ead`, `product.te` / `mplate`. A route has no break points but `anywhere`, so `/web/bundle/web.assets_emoji?lang=en_US` falls over three lines at arbitrary letters.
- The id sits alone on a third line, and "At" repeats a time that tells nothing about speed.
- The recorder is one wrapping `.row` of five loose parts: state, since, until (a long muted sentence), help, the button. At 420px the until-sentence pushes the help and the primary button to a second line, and the collectors sit under them at another edge.

## The row, at each width

One row layout everywhere; only the room differs. The columns are Time (the sort, 600, in `--fg`), SQL, CPU (Odoo 19 only), narrow tracks aligned to the end in tabular figures, 6px of padding each side instead of 12, the heavy SQL pill and the slow time pill kept. The At column goes; the time of day joins the id on the second line: `#176 · 14:08:21` (with the session when every session is shown).

- 340px: the name column is about 150px. Line 1: the method in 600 mono, the model after it in muted mono; they wrap as whole words (the model goes under the method when it does not fit, broken only after a `.` or `_`). A route is one piece, broken after `/`, `.`, `_`, `?`, `&`; its words are never cut. Line 2, muted: id · time.
- 420px: the same; most models fit beside the method.
- 800px (the rail, one column, no pane): the same row with the whole width; the numbers stay in their narrow tracks at the end, the name column takes the rest, one line for the name.
- 1440px: the list is 40% of the content (about 490px) beside its pane; method and model on one line, the second line under them; nothing else changes.
- 1920px: the list is 560px at most; the same.
- Grouped by method: the same row (the model under the method, as now), its four columns (Calls, Sum of times, Median, SQL) on the narrow tracks too.
- RTL: names stay left to right in their own isolate (already so for `.name`), the numbers take the direction of their text; nothing new.

## The recorder

A grid, not a wrapping row, so the pieces keep their places at every width:

- Narrow: line 1, the state (the pill and "since 14:08:11") at the start and help + the button at the end, never wrapping apart; line 2, "profiling allowed until 14:13:11" muted and quiet; line 3, "Collect:" and the chips. Everything on the content's edge.
- Wide: line 1, the state, the until-fact beside it (muted), help and the button at the end; line 2, "Collect:" and the chips.
- The help and the button stay together at the end (`.perf-acts`); nothing in the band is right-aligned except them.

## Files

- `src/features/perf/perf.tpl.html`: the recorder's parts as grid items (`state`, `until`, `actions`, `collectors`).
- `src/features/perf/perf.tab.ts`: the request table's columns (Time, SQL, CPU), the time of day into `sub`, the `perf-reqs` class on the tables; the recorder's refs.
- `src/features/perf/perf.request.ts`: `nameNodes()` breaks a method after `_`, a route after `/ . _ ? &`, the model in muted mono.
- `src/ui/panel.css` (the Perf block and its wide rules): the recorder grid, `.perf-reqs` paddings, wrap and emphasis.
- `website/panel/index.html`: the Perf demo's markup follows the new DOM, plus a long route row to show the wrap; `npm run website` copies the CSS.
- `src/i18n`: `npm run i18n`; the "At" string goes unused, all locales stay translated.
- `docs/UI.md`: one line in Status for the Perf row and recorder.
- Not touched: `ui/lists.ts` and `ui/matrix.ts` (the class and the cell content are enough), the other tabs, the tokens.

## Verification

`npm run check`; `npm run website`; `docs/design/perf/shots/after-*` from the same script as `before-*`, at 420, 800, 1440 and 1920 in light and dark and RTL at 1440; a look at both sets; Security, RPC and Apps at 420 and 1440 compared with `main` for no change.
