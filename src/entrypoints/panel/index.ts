// Panel shell: header (status, the open tab's views, Odoo version, who), tab switching, binding to its tab. Two homes: an iframe inside the Odoo
// page (entrypoints/launcher), bound to the tab it is in; or its own window (?tab=<id>, opened by
// entrypoints/background/detached-panel.ts), bound to that tab from anywhere, e.g. on a second screen.
// The debug mode switch and the settings live in the toolbar popup (entrypoints/popup); each tab's content in
// features/<tab>/, listed in features/registry.ts.
import { isExtMessage, type ExtMessage } from '../../contracts/messages.ts';
import { clearCache } from '../../extension/page-cache.ts';
import { exec, isExecError, setTab, tabId } from '../../extension/run-in-tab.ts';
import { bootPage } from '../../extension/settings.ts';
import { TABS, TAB_NAMES, isTabName, type PanelContext, type TabName } from '../../features/registry.ts';
import { _t, translateDom } from '../../i18n/i18n.ts';
import { pageState, type PageState } from '../../injected/page-state.ts';
import { odoo, type OdooContext } from '../../odoo/detect.ts';
import { copyable, empty, pill } from '../../ui/components.ts';
import { actingAs, onActingAs, onViewsShown, setActingAs } from '../../ui/context.ts';
import { $, roving } from '../../ui/dom.ts';
import { clearForms, readJson, writeJson } from '../../ui/form-state.ts';
import { forgetSearches, slashToSearch } from '../../ui/search.ts';
import { WIDE } from '../../ui/lists.ts';
import { templates } from '../../ui/template.ts';
import { startTooltips, tip } from '../../ui/tooltip.ts';
import { menuButton } from '../../ui/menu.ts';
import { onLeaveFullScreen } from '../../ui/window-mode.ts';
import html from './panel.tpl.html';

// the rail's toggle: pressed, the icons alone (the names in the tooltips); kept for every panel (localStorage).
// Read before the first await: the rail is drawn in its kept state, the names never flash in.
const RAIL_KEY = 'odoo-debug-rail';
const railBtn = $('#rail-toggle');
const iconsOnly = (on: boolean) => railBtn.setAttribute('aria-pressed', String(on));
try { iconsOnly(localStorage.getItem(RAIL_KEY) === 'icons'); } catch { /* storage off: the names */ }
await bootPage(); // before anything renders: every _t() below needs the catalog
startTooltips();
const tpl = templates(html, translateDom);
/** In its own window: the tab it inspects (?tab=), else null (in the page; a page framing it never picks the tab: web-accessible). */
const ownWindowOf = (window.top === window && Number(new URLSearchParams(location.search).get('tab'))) || null;
// each tab's tooltip: its whole name (cut or hidden on the narrow panel; a soft hyphen breaks it in the rail) and its key, 1–9
for (const [i, b] of document.querySelectorAll<HTMLButtonElement>('.tabs button').entries()) {
  const name = b.firstChild?.textContent?.replace(/\u00ad/g, '').trim() || '';
  if (name !== b.firstChild?.textContent?.trim()) b.setAttribute('aria-label', name); // read whole, not as the rail breaks it
  b.dataset.tip = `${name} (${i + 1})`;
  b.setAttribute('aria-keyshortcuts', String(i + 1));
}
// a strip of tabs under 480px (← →), a column from there, the rail and the wide sidebar (↑ ↓); Enter opens the tab the focus is on
const STRIP = matchMedia('(max-width: 479.98px)');
const tablist = $('.tabs');
const orient = () => tablist.setAttribute('aria-orientation', STRIP.matches ? 'horizontal' : 'vertical');
orient();
STRIP.addEventListener('change', orient);
WIDE.addEventListener('change', showVersion);
onActingAs(() => { showWho(); hoist(); }); // refresh() draws it once the context is read
roving(tablist, '[role=tab]', () => (STRIP.matches ? 'x' : 'y'));
railBtn.addEventListener('click', () => {
  const on = railBtn.getAttribute('aria-pressed') !== 'true';
  iconsOnly(on);
  try { if (on) localStorage.setItem(RAIL_KEY, 'icons'); else localStorage.removeItem(RAIL_KEY); } catch { /* storage off */ }
});

let state: PageState = { url: '', origin: '', loadedAt: 0, odoo: false, debug: '' };
let ctx: OdooContext | null = null;
let ctxError: unknown = null;
const TAB_KEY = 'odoo-debug-tab'; // sessionStorage (one per browser tab): the panel comes back on this tab after a reload
let active: TabName = 'record';
const rendered = new Set<TabName>(); // tabs are rendered lazily, once per refresh
const section = (name: TabName) => $(`#${name}`);

function renderActive() {
  if (rendered.has(active)) return;
  rendered.add(active);
  const s = section(active);
  const tab = TABS[active];
  if (!tab?.render) {
    if (!tab?.mount) s.replaceChildren(tpl('not-ported').root);
    return;
  }
  s.replaceChildren();
  if (!state.odoo) return s.append(empty(state.error ? _t('Cannot read this page: %s', state.error) : _t('The current tab is not an Odoo page.')));
  if (!ctx) return s.append(empty(_t('Cannot read this page: %s', (ctxError as Error)?.message ?? ctxError)));
  const why = tab.supports?.(ctx);
  if (why) return s.append(empty(_t('Not available on Odoo %s: %s', ctx.version.label, why)));
  tab.render(s, state, ctx);
}

// ---------- each tab's scroll position, back after a reload / re-render (sessionStorage, like the tab) ----------
const SCROLL_KEY = 'odoo-debug-scroll';
const main = $('main');
const scrolls = readJson<Partial<Record<TabName, number>>>(SCROLL_KEY, {}, true);
let restoring: { tab: TabName; y: number; until: number } | null = null; // cards load async: the target is re-applied as the content grows
function restoreScroll(tab: TabName) {
  restoring = { tab, y: scrolls[tab] || 0, until: Date.now() + 10_000 };
  applyScroll();
}
function applyScroll() {
  if (!restoring) return;
  if (restoring.tab !== active || Date.now() > restoring.until) { restoring = null; return; }
  main.scrollTop = restoring.y; // clamped by the browser until the content is tall enough
}
const grows = new ResizeObserver(applyScroll); // a card loaded / opened: the content got taller
for (const sec of document.querySelectorAll('.tab')) grows.observe(sec);
for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) main.addEventListener(type, () => { restoring = null; }, { passive: true });
main.addEventListener('scroll', () => {
  if (restoring) return; // our own scrolling (or the content shrinking during a re-render) is not a position to keep
  scrolls[active] = main.scrollTop;
  writeJson(SCROLL_KEY, scrolls, true);
}, { passive: true });

/** render = false: only select it (at startup, before the first refresh() has anything to render). */
function showTab(name: TabName, render = true) {
  active = name;
  try { sessionStorage.setItem(TAB_KEY, name); } catch { /* storage off: back to Record after a reload */ }
  for (const b of document.querySelectorAll<HTMLElement>('.tabs button')) {
    b.classList.toggle('active', b.dataset.tab === name);
    b.setAttribute('aria-selected', String(b.dataset.tab === name));
    b.tabIndex = b.dataset.tab === name ? 0 : -1; // one Tab stop: the open tab (arrow keys reach the others, roving())
  }
  for (const s of document.querySelectorAll('.tab')) s.classList.toggle('active', s.id === name);
  flag(name, '');
  restoreScroll(name);
  if (render) renderActive();
  hoist();
}

/** A dot on the tab `name` while it is not the open one, `why` its description (RPC: "New errors"); opening it, or no `why`, clears it. */
function flag(name: TabName, why: string) {
  const b = $(`#tab-${name}`);
  const on = !!why && name !== active;
  b.toggleAttribute('data-new', on);
  if (on) b.setAttribute('aria-description', why); else b.removeAttribute('aria-description');
}

/** The Odoo version in the header, flagged when the panel can't vouch for it (see odoo/version.ts → Support); wide, only
 * the flag (who's tooltip says the version). */
function showVersion() {
  const box = $('#odoo-version');
  if (!ctx) return box.replaceChildren();
  const { version, support, adapter, mismatches, db, user } = ctx;
  const warnings = [
    support === 'untested' && _t('Odoo %s is untested: using the Odoo %s support, some cards may fail.', version.label, adapter.major),
    support === 'unsupported' && _t('Odoo %s is older than every supported version: some cards may fail.', version.label),
    mismatches.length && _t('This database lacks fields the panel expects for Odoo %s: %s', adapter.major,
      mismatches.map((m) => `${m.model}.${m.field} (${m.usedBy})`).join(', ')),
  ].filter((w): w is string => !!w);
  if (WIDE.matches && !warnings.length) return box.replaceChildren(); // wide: the version is in who's tooltip, only a warning stays
  const short = `${version.saas ? 'saas~' : ''}${version.major}.${version.minor}`; // the build date in the tooltip: the header stays short
  // narrow: the number alone, the header line is short of room (its tooltip says Odoo, the database and the user)
  const p = pill(`${WIDE.matches ? 'Odoo ' : ''}${short}`, warnings.length ? 'med' : '');
  if (warnings.length) p.dataset.icon = 'warning';
  p.title = [warnings.join('\n') || _t('Odoo %s, supported', version.label), ...(WIDE.matches ? [] : [`${db} · ${user}`])].join('\n');
  box.replaceChildren(p);
}

/** The database of the page's Odoo, once detected (a function: refresh() assigns ctx across an await, which narrows a direct read to never). */
const database = () => ctx?.db;

/** The header status: model (click to copy), record id, view type, action name. */
function statusParts(): HTMLElement[] {
  if (!state.odoo) return [tpl('status-not-odoo').root];
  const { model, resId, viewType, action } = state;
  const parts: HTMLElement[] = [model ? copyable(model, 'model') : tpl('status-no-model').root];
  if (model) parts[0]!.title = `${model} · ${parts[0]!.title}`; // a long name is cut on the narrow panel: whole here, and when copied
  if (resId) parts.push(pill(`#${resId}`, 'accent'));
  if (viewType) parts.push(pill(viewType));
  if (typeof action?.name === 'string') {
    const { root, refs } = tpl('status-text', { text: HTMLSpanElement });
    refs.text.textContent = action.name;
    parts.push(root);
  }
  return parts;
}

/** Who and where, at the wide header line's end (narrow: the version's tooltip): the user, "as X" while Security
 * simulates someone, over the database. Their full text in their tooltips: they ellipsise. */
function showWho() {
  $('#who').hidden = !ctx;
  if (!ctx) return;
  const as = actingAs(), user = $('#who-user'), acting = $('#who-acting'), db = $('#who-db');
  user.textContent = ctx.user;
  user.title = _t('User: %s', ctx.user);
  acting.hidden = !as;
  acting.textContent = as ? _t('as %s', as) : '';
  acting.title = as ? _t('Security is simulating %s', as) : '';
  db.textContent = ctx.db;
  db.title = [_t('Database: %s', ctx.db), ...(ctx.support === 'tested' ? [_t('Odoo %s, supported', ctx.version.label)] : [])].join('\n');
}

// ---------- wide: the open tab's views up in the header line (docs/UI.md → Shell) ----------
// The sub-nav of the open tab (ui/parts.ts → viewShell) moves into #top-subnav, after the context, while the line has
// room for it with the model whole; else it keeps its band in the tab. A comment keeps its place there. Only the open
// tab's views as drawn now are up there: its tab closed, they go back; drawn again, they are let go. Up, they are
// measured where they are; in their band, a copy of them is tried in the line (nothing in the tab moves to measure).
// Moved while it holds the focus, the focus stays on the same view (on the tab opened when they closed or went).
const topViews = $('#top-subnav');
const brandRow = $('.brand-row');
let up: { head: HTMLElement; mark: Comment } | null = null;
const cut = (el: Element) => el.scrollWidth > el.clientWidth + 1;
/** Does the line hold the views up there (`head`: a copy of them tried there) with nothing cut? While views are up the
 * model doesn't shrink (panel.css): what is cut once the action's name gave way is the model. */
function fits(head?: HTMLElement) {
  const copy = head?.cloneNode(true) as HTMLElement | undefined;
  if (copy) topViews.append(copy);
  const ok = !cut(brandRow) && !cut($('#status'));
  copy?.remove();
  return ok;
}
function hoist() {
  const focused = document.activeElement instanceof HTMLElement && document.activeElement.closest('.subview-head') ? document.activeElement : null;
  if (up && !(WIDE.matches && section(active).contains(up.mark) && fits())) {
    if (up.mark.isConnected) up.mark.replaceWith(up.head); // into its band (its tab maybe closed)
    else up.head.remove(); // its tab drawn again: these views are gone
    up.head.querySelector('[role=tablist]')?.removeAttribute('aria-label');
    up = null;
  }
  const head = !up && WIDE.matches ? section(active).querySelector<HTMLElement>('.subview-head') : null;
  if (head && fits(head)) { // else its band, as narrow
    const mark = document.createComment('views'); // where it goes back
    head.replaceWith(mark);
    topViews.append(head);
    up = { head, mark };
    const tab = $(`#tab-${active}`);
    head.querySelector('[role=tablist]')?.setAttribute('aria-label', _t('Views of %s', tab.getAttribute('aria-label') ?? tab.textContent?.trim() ?? ''));
  }
  // moved, it lost the focus: back on it, or on the tab opened when it closed or went; not taken from the Odoo page
  if (focused && document.activeElement !== focused && document.hasFocus()) {
    if (topViews.contains(focused) || section(active).contains(focused)) focused.focus({ preventScroll: true });
    else $(`#tab-${active}`).focus();
  }
}
onViewsShown(() => requestAnimationFrame(hoist)); // the tab's views are drawn before it puts them in its section
WIDE.addEventListener('change', hoist);
new ResizeObserver(hoist).observe(brandRow);

let seq = 0; // a slow refresh must not overwrite a newer one (fast navigation, ⟳)
let observedPage = state; // observations advance before slow Odoo detection commits the rendered state (BFCache too)
async function refresh() {
  const n = ++seq;
  $('#refresh').classList.add('spin');
  const r = await exec(pageState);
  if (n !== seq) return;
  const next: PageState = r && !isExecError(r) ? r : { ...state, odoo: false, error: r?.error };
  if (next.origin !== observedPage.origin) setActingAs(null); // Security's user belongs to its Odoo: its tab says it again when opened
  if (next.loadedAt !== observedPage.loadedAt) {
    clearCache(); // another page load: cached reads are stale
  }
  for (const name of TAB_NAMES) TABS[name]?.pageObserved?.(observedPage, next);
  observedPage = next;
  ctx = null;
  ctxError = null;
  if (next.odoo) await odoo().then((c) => { ctx = c; }, (e: unknown) => { ctxError = e; });
  if (n !== seq) return;
  $('#refresh').classList.remove('spin');
  state = next;
  if (ownWindowOf != null) document.title = state.url ? `Odoo Debug · ${[new URL(state.url).host, database()].filter(Boolean).join(' · ')}` : 'Odoo Debug'; // its window's title
  $('#status').replaceChildren(...statusParts());
  showVersion();
  showWho();
  rendered.clear();
  restoreScroll(active); // the re-render empties the tab first: keep where it was
  renderActive();
  hoist(); // the views of the tab drawn again (those drawn later say so: onViewsShown)
}

// ---------- tabs ----------
const panel: PanelContext = { state: () => state, odoo: () => ctx, showTab, rerender: (name) => { rendered.delete(name); showTab(name); }, flag };
// before mounting: the RPC log reads what the page recorded already
setTab(ownWindowOf != null ? await chrome.tabs.get(ownWindowOf).catch(() => undefined) : await chrome.tabs.getCurrent());
// Mount prologues initialize DOM synchronously. Listen before awaiting the RPC snapshot: a completion arriving
// between snapshot capture and delivery must update its pending row, not disappear during panel startup.
const mounting = TAB_NAMES.map((name) => TABS[name]?.mount?.(section(name), panel));
let mounted = false;
chrome.runtime.onMessage.addListener((msg: unknown, sender) => {
  if (sender.tab?.id !== tabId || !isExtMessage(msg)) return;
  if (!mounted) {
    if (msg.type === 'odoo-rpc') TABS.rpc?.onMessage?.(msg);
    return; // other tabs keep their startup behaviour until mounting is finished
  }
  for (const name of TAB_NAMES) {
    const show = TABS[name]?.onMessage?.(msg);
    if (show) {
      rendered.delete(show);
      showTab(show);
    }
  }
});
await Promise.all(mounting);
mounted = true;
let saved: string | null = null;
try { saved = sessionStorage.getItem(TAB_KEY); } catch { /* storage off */ }
if (isTabName(saved)) showTab(saved, false);
for (const b of document.querySelectorAll<HTMLElement>('.tabs button')) {
  b.addEventListener('click', () => { if (isTabName(b.dataset.tab)) showTab(b.dataset.tab); });
}
$('#refresh').addEventListener('click', () => { // every tab re-renders, forms (and what tabs keep) empty
  clearCache();
  clearForms();
  forgetSearches();
  for (const name of TAB_NAMES) TABS[name]?.reset?.();
  void refresh();
});

// ---------- bound to the tab it is embedded in (iframe from entrypoints/launcher; a page reload recreates it) ----------
let timer: ReturnType<typeof setTimeout> | undefined;
const scheduleRefresh = () => { clearTimeout(timer); timer = setTimeout(refresh, 500); };

chrome.tabs.onUpdated.addListener((id, change) => {
  if (id === tabId && (change.url || change.status === 'complete')) scheduleRefresh(); // Odoo's pushState navigation
});

// ---------- minimize: back to the Odoo Debug button (the launcher hides the frame; the panel keeps its state) ----------
$('#minimize').addEventListener('click', () => {
  if (tabId != null) chrome.tabs.sendMessage(tabId, { type: 'odoo-toggle', open: false } satisfies ExtMessage).catch(() => {});
});

// ---------- the window mode: one button, its icon where the panel is, its menu where it can go ----------
// Floating, docked to the side and full screen are the launcher's (it owns the frame and answers each change with the
// resulting state); its own window is the background's. The launcher keeps docked under full screen (full screen is
// per tab, docked per Odoo): what is seen is full screen, and leaving it goes back to docked.
const modeBtn = $<HTMLButtonElement>('#win-mode');
const menu = $('#win-menu');
const attachBtn = $<HTMLButtonElement>('#attach');
let full = false;
let docked = false;
function showMode() {
  const mode = full ? 'full' : docked ? 'docked' : 'floating';
  modeBtn.dataset.mode = mode;
  modeBtn.dataset.icon = { floating: 'floating', docked: 'dock', full: 'expand' }[mode];
  for (const item of menu.querySelectorAll<HTMLElement>('[role=menuitemradio]')) item.setAttribute('aria-checked', String(item.dataset.mode === mode));
  tip(modeBtn, _t('Window Mode: %s', menu.querySelector(`[data-mode=${mode}] > span`)?.textContent?.trim() ?? ''));
}
const setFull = (on?: boolean) => {
  if (tabId == null) return;
  chrome.tabs.sendMessage<ExtMessage, boolean>(tabId, { type: 'odoo-full', on }).then((now) => { full = !!now; showMode(); }, () => {});
};
const setDock = (on?: boolean) => {
  if (tabId == null) return;
  chrome.tabs.sendMessage<ExtMessage, boolean>(tabId, { type: 'odoo-dock', on }).then((now) => {
    docked = !!now;
    if (now && on) full = false; // docking leaves full screen
    showMode();
  }, () => {});
};
onLeaveFullScreen(() => { if (full) setFull(false); });
// Esc leaves full screen, unless closing a menu or a popover (wherever the focus is: the browser closes it) or in a
// field holding text; a search field keeps its own Esc (closes its suggestions, clears it, leaves it: ui/search.ts), so
// the Esc after it, on nothing, leaves full screen
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && full && !e.defaultPrevented && !document.querySelector(':popover-open:not([popover=manual])') && !(e.target as HTMLInputElement | null)?.value) setFull(false);
});
slashToSearch(() => section(active)); // "/" goes to the open tab's first filter
// 1–9 open the tab in that place (no Ctrl, Alt or ⌘; not while typing in a field, a select or the Code editor), as "/" does
addEventListener('keydown', (e) => {
  const name = TAB_NAMES[Number(e.key) - 1];
  if (!name || !/^[1-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return;
  if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable=false]), dialog, [role=menu]')) return; // nor under a dialog or a menu
  e.preventDefault();
  showTab(name);
  if (document.activeElement?.closest('.tabs')) $(`#tab-${name}`).focus(); // the focus on a tab follows the one opened
});

menuButton(modeBtn, menu); // ui/menu.ts: opens on the mode chosen, Esc closes the menu only (full screen stays)
menu.addEventListener('click', (e) => {
  const mode = (e.target as Element).closest<HTMLElement>('[data-mode]')?.dataset.mode;
  if (!mode) return;
  if (menu.matches(':popover-open')) menu.hidePopover();
  if (mode === 'floating') { setDock(false); setFull(false); } // undocked first: full screen does not come down onto the docked panel
  else if (mode === 'docked') setDock(true);
  else if (mode === 'full') setFull(true);
  else if (tabId != null) chrome.runtime.sendMessage({ type: 'odoo-detach', tabId } satisfies ExtMessage).catch(() => {});
});
showMode();

// ---------- its own window: back into the page ----------
// disabled in the markup: a click before the tab is known would do nothing, silently
if (tabId != null) for (const b of [modeBtn, attachBtn, $<HTMLButtonElement>('#minimize')]) b.disabled = false;
// removed, not hidden: .icon-btn's display would win over [hidden]
if (ownWindowOf != null) { modeBtn.remove(); menu.remove(); $('#minimize').remove(); } else attachBtn.remove();
attachBtn.addEventListener('click', () => { if (tabId != null) chrome.runtime.sendMessage({ type: 'odoo-attach', tabId } satisfies ExtMessage).catch(() => {}); });
if (ownWindowOf != null) chrome.tabs.onRemoved.addListener((id) => { if (id === ownWindowOf) window.close(); }); // nothing left to inspect

if (ownWindowOf == null) { setFull(); setDock(); } // no argument: just read the state (full screen survives a reload, docked is kept per Odoo)
void refresh();
