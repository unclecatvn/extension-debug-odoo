# Website, the live demo (2026-12-21)

The owner, on the page of PLAN-2.md: better now, but

1. the light / dark choice must be the extension's own (System, Light, Dark and the nine editor themes);
2. a visitor must be able to use Odoo Debug on the page as if it were installed.

## The idea

The panel on the page was static markup (`website/panel/index.html`, 1,100 lines kept in step by hand). It goes. The page runs **the extension's own built code** (panel, launcher button, RPC recorder, toolbar popup) in an iframe, on a small Odoo that answers in the browser. What the visitor clicks is the product, and a change to the panel reaches the page with the next `npm run website`.

It works because the extension touches the outside in few places: `chrome.*`, functions it runs in the page (`chrome.scripting.executeScript`), and `fetch` to Odoo's routes.

```
landing page (index.html)            the window drawn round it: question tabs, URL bar, toolbar icon → popup
└─ iframe /demo/                     "the browser tab": a small Odoo webclient on a sample order
   ├─ server.js + data.json          answers Odoo's routes (fetch), from a snapshot of a real Odoo 18
   ├─ chrome.js                      chrome.* for the extension's scripts
   ├─ ext/rpc-recorder.js, ext/rpc-relay.js, ext/launcher.js      the extension's content scripts, unchanged
   └─ launcher's frame → iframe /demo/ext/panel/index.html         the real panel
popup: iframe /demo/ext/popup/index.html, under the toolbar icon
```

`/demo/` also works alone, opened in its own tab at full size.

## Files and who owns them

| File | What | Owner |
|---|---|---|
| `tools/demo-data.mjs` | records `data.json` from a real Odoo 18 (tools/compose.yml) with the real extension driven on it | A |
| `website/demo/data.json` | the snapshot, committed | A |
| `website/demo/server.js` | ES module, `export function createServer(data)` → `{ handle(url, { method, body }) → Promise<{ status, type, body }> }`; pure, runs in Node too | A |
| `tests/unit/website/demo-server.test.ts` | the server gives the answers the real Odoo gave | A |
| `website/demo/index.html`, `odoo.css`, `odoo.js`, `chrome.js` | the page, the webclient, the shim | B |
| `scripts/build.ts`, `scripts/website.ts`, `.github/workflows/pages.yml`, `.gitignore` | the extension built, minified, into `website/demo/ext/` (git-ignored) by `npm run website` | B |
| `website/index.html`, `site.css`, `site.js`, `scenes.css`, `i18n/`, `debug-mode/`, `themes.css` | themes; the first screen on the live demo | C |

Nothing in `src/` changes. `dist/` is not written by the website build (it may be loaded in a browser).

## Contracts

**Server.** `index.html` replaces `window.fetch` before anything else runs: same-origin `/web/…`, `/jsonrpc`, `/json/2/…`, `/doc/…` and module files go to `createServer(data).handle` (awaiting the import and the data), with 30–120 ms of latency; everything else goes to the network. `rpc-recorder.js` comes after it and wraps that fetch, so the RPC log records the webclient's calls as it does in Odoo.

A small generic ORM over the snapshot's rows does `search_read`, `web_search_read`, `read`, `web_read`, `search`, `search_count`, `name_search`, `read_group`, `fields_get`, `write`, `create`, `unlink` on rows it has, with real domain evaluation, order and limit. What needs Odoo itself (`get_views`, access checks, profiles, module files, Python) is replayed from recorded answers. What the sample cannot do answers as an Odoo error whose message says so plainly ("This demo has no Python. Install Odoo Debug and run it on your Odoo."), never silently wrong data.

**Webclient** (`window.demo` in `/demo/`, same origin, used by the landing page):

- `demo.ready`: promise, the panel is open and drawn.
- `demo.ask(tab)`: promise; shows, in the real panel, the answer to that tab's question (`view`: partner_id inspected; `security`: Marc Demo on this order; `record`: `amount_total` open; `perf`: the profile with the repeated query open; `rpc`: the form's `web_read` open). Asked twice, the last one wins.
- `demo.target(tab)`: the element of the Odoo page the question is about.
- `demo.panel()`: the panel's window.
- Messages to `parent`, only for what the visitor does (`event.isTrusted`): `{ demo: 'touch' }` on a pointerdown or a key in the page or the panel; `{ demo: 'tab', tab }` when they open a tab of the panel. Always: `{ demo: 'url', url }` when the Odoo page moves, as `localhost:8069/odoo/sales/7`; `{ demo: 'theme', theme }` when the popup changes it; `{ demo: 'popup-close' }` when the popup closes itself.

**Settings.** One key for the site and the extension: `localStorage.theme` (an id of `src/extension/settings.ts → THEMES`; absent = `auto`). `chrome.storage.local.theme` reads and writes it; the `storage` event carries a change to the other frames. The panel's language is the page's (`<html lang>` of the parent, `pt-BR` → `pt`, `zh-CN` → `zh`) until the visitor picks one in the popup.

**URLs.** GitHub Pages serves files only: the page stays on `/demo/` and keeps its place in the query (`?model=sale.order&id=7`, `&debug=1`), so a reload (debug mode, `/web/become`) works.

## Themes on the page

The header's button opens the extension's own list, same names, order and groups. The choice colours the whole page: the neutral parts (calm sections, top bar, window, the Odoo page) take the palette; the scenes keep their own grounds. The palettes are written into `website/themes.css` from `src/ui/panel.css` by `npm run website`, not copied by hand.

## As built (2026-12-22)

- Two more files in `website/demo/`: `py.js` (the Python expressions of views and rules) and `demo.js` (`window.demo`). The contract gained `demo.stop()`, `demo.open(url)` and `demo.changed()`; `/demo/?fresh` drops what the visitor changed. The page and the tour start from the sample's own order; "Start over" in the window's bar keeps the changes, as a reload in Odoo would.
- `website/panel/` is gone. `tools/demo-data.mjs` records the snapshot again; S00007 was handed from Marc Demo to Mitchell Admin before recording, so its chatter has a real tracked change.
- As in the extension itself, the panel does not read a form again when one of its buttons is pressed: ⟳, or picking the field again.
- What the sample refuses, saying so: installing modules, sending mail, invoices, the portal, new orders, prices and quantities, Python other than one-line reads and the recorded discount.

### "Web lag" (the owner, 2026-12-22)

Measured at 2550×1210 @2x with the browser's battery limiter off, before → after: from Install to the end of the page 29 → 59 fps (the film loop ran at 30 fps and held the whole page there); the Menus drum's band 4.5 → 2.6 ms of main thread a frame; the first screen at rest 121 → 1 frames drawn in 2 s. No frame over 34 ms in two passes of the whole page. Below 20 % of battery Chrome holds every page at 30 fps, a blank one too.

Shots: `shots/v4-*.jpg`.
