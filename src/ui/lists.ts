// List widgets of the panel: rows that unfold (expandable), and a list with a detail pane beside it on a wide panel
// (masterDetail), like the Network tab of the devtools; narrow, the detail takes the list's place under a back bar.
// Markup in components.tpl.html, layout in panel.css (.list, .detail, .master-detail, .pane, .showing-detail).
import { _t } from '../i18n/i18n.ts';
import { empty, errBox, loading, tpl } from './components.ts';
import { roving } from './dom.ts';
import { button } from './parts.ts';

/** The full-screen layout of panel.css: wide enough for a pane beside the list. */
export const WIDE = matchMedia('(min-width: 900px)');

const details = new WeakMap<HTMLElement, HTMLElement>(); // row → its detail, once built
const panes = new WeakMap<Element, HTMLElement>(); // list → the pane beside it

/** What a pane holds: the row it shows (null: its hint), the hint, its back bar and how to close that row (Back). */
interface Slot { row: HTMLElement | null; hint: Node; bar: HTMLElement; back: () => void }
const slots = new WeakMap<HTMLElement, Slot>();
const tops = new WeakMap<Element, number>(); // tab → where its list was scrolled to when a row was opened (Back returns there), kept while the tab is drawn again

/** What a row shows when opened: built on the first opening; may be async; a failure shows its error there. */
export type DetailBuilder = () => Node | null | undefined | Promise<Node | null | undefined>;

const showing = (pane: HTMLElement) => !!pane.parentElement?.classList.contains('showing-detail');
const labelOf = (row: HTMLElement) => (row.querySelector('.row, td')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);

/** A pane's slot: `hint` shows until a row is opened. The pane sits beside its list (wide) or, with the class
 * `showing-detail` on its wrapper, in its place under a back bar (narrow, panel.css). */
function initPane(pane: HTMLElement, hint: Node) {
  const bar = tpl('pane-back', { bar: HTMLDivElement }).refs.bar;
  const back = button(_t('Back'), () => {
    const s = slots.get(pane)!, row = s.row;
    s.back();
    if (row?.isConnected) row.focus({ preventScroll: true }); // the row it came from
  });
  back.dataset.icon = 'back';
  bar.append(back);
  slots.set(pane, { row: null, hint, bar, back: () => {} });
  pane.setAttribute('role', 'region');
  pane.replaceChildren(bar, hint);
}

/** Replaces the pane's content, its back bar kept; `label` names what it shows. */
export function setPane(pane: HTMLElement, node: Node, label?: string) {
  const s = slots.get(pane)!;
  while (s.bar.nextSibling) s.bar.nextSibling.remove(); // the bar stays: it may hold the focus
  pane.append(node);
  pane.setAttribute('aria-label', label ?? ((s.hint as HTMLElement).textContent || ''));
}

/** Does a click on a row (open if `isOpen`) open it? An open row closes when clicked, except on the narrow panel
 * with the list in sight: a row opened there by default (not by the user) shows its detail. */
export const opensOn = (pane: HTMLElement, isOpen: boolean) => !isOpen || (!WIDE.matches && !showing(pane));

/** `row` opens in `pane` with `node`; `back` closes the row. `user`: the user chose it (not a default): narrow, the
 * detail then replaces the list, `scroll` brings its top in sight. */
export function openIn(pane: HTMLElement, node: Node, row: HTMLElement, back: () => void, user = true, scroll = user) {
  const s = slots.get(pane)!;
  const wrap = pane.parentElement!, main = pane.closest('main');
  const tab = pane.closest('.tab');
  if (scroll && tab && main && (WIDE.matches || !showing(pane))) tops.set(tab, main.scrollTop); // by a click, in the list
  setPane(pane, node, labelOf(row));
  Object.assign(s, { row, back });
  if (!user) return;
  wrap.classList.add('showing-detail');
  if (!WIDE.matches) {
    reveal(pane);
    s.bar.querySelector('button')?.focus({ preventScroll: true });
  } else if (scroll) asideInSight(pane);
  if (tab && !pane.dataset.typing) { // typing in a filter (outside the pane) shows the list again, with the result
    pane.dataset.typing = '1';
    const typed = (ev: Event) => {
      if (!pane.isConnected) { tab.removeEventListener('input', typed); return; }
      const t = ev.target as Element;
      if (showing(pane) && t.closest('.search') && !pane.parentElement!.contains(t)) slots.get(pane)?.back();
    };
    tab.addEventListener('input', typed);
  }
}

/** Narrow, the detail shown: its top comes in sight under the sticky bars (again once it is built: it grows). */
export function reveal(pane: HTMLElement) {
  if (WIDE.matches || !showing(pane)) return;
  if (pane.style.getPropertyValue('--stick-top')) pane.scrollIntoView({ block: 'start' }); // its margin: the bars' height, measured by stickUnder()
  else new ResizeObserver((_, ro) => { if (pane.style.getPropertyValue('--stick-top')) { ro.disconnect(); reveal(pane); } }).observe(pane); // not on screen yet (the tab was drawn again)
}

/** Wide, a pane in a view's aside (asidePane) opened by the user: the aside scrolls by itself (.split-inner), so its
 * section's top comes in sight there when it was out of it; the page doesn't move. */
function asideInSight(pane: HTMLElement) {
  const inner = pane.closest('.split-inner');
  if (!inner) return;
  const top = (pane.closest('.section') ?? pane).getBoundingClientRect().top, box = inner.getBoundingClientRect();
  if (top < box.top || top > box.bottom - 64) inner.scrollTop += top - box.top; // 64: its title line and a line of it
}

/** The pane shows its hint again; narrow, the list comes back as it was (its scroll). */
export function closePane(pane: HTMLElement) {
  const s = slots.get(pane)!;
  const wrap = pane.parentElement!;
  setPane(pane, s.hint);
  s.row = null;
  if (!wrap.classList.contains('showing-detail')) return;
  wrap.classList.remove('showing-detail');
  const main = pane.closest('main'), tab = pane.closest('.tab'), top = tab ? tops.get(tab) : undefined;
  if (tab) tops.delete(tab);
  if (!WIDE.matches && main && top !== undefined) main.scrollTop = top;
}

/** A new hint (a note about what the pane will show), shown at once. */
export function setHint(pane: HTMLElement, hint: Node) {
  slots.get(pane)!.hint = hint;
  closePane(pane);
}

const toggles = new WeakMap<HTMLElement, (user: boolean) => void>(); // row → its opening, for a default

/** A row opened by default, not by the user: in the pane (it is there when wide, and never replaces the list). */
export const openByDefault = (li: HTMLElement) => toggles.get(li)?.(false);

/**
 * `li` toggles open on click / Enter / Space (open shows everything below its .row, see panel.css) and builds its
 * detail the first time. In a masterDetail() list the detail shows in the pane instead, one row at a time.
 */
export function expandable<E extends HTMLElement>(li: E, detail?: DetailBuilder): E {
  li.tabIndex = 0;
  // ponytail: the row itself says whether it is open. A list item is not among the roles aria-expanded is defined
  // for (screen readers read it on what has the focus all the same); a button of its own in each row when one is added.
  li.setAttribute('aria-expanded', 'false');
  li.addEventListener('keydown', (ev) => {
    if (ev.target === li && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); li.click(); }
  });
  const shut = (o: Element) => { o.classList.remove('open'); o.setAttribute('aria-expanded', 'false'); };
  const toggle = (user: boolean) => {
    const list = li.parentElement;
    const pane = list && panes.get(list);
    const open = pane ? opensOn(pane, li.classList.contains('open')) : !li.classList.contains('open');
    if (pane && list) for (const o of list.children) if (o !== li) shut(o);
    li.classList.toggle('open', open);
    li.setAttribute('aria-expanded', String(open));
    if (detail && open && !details.has(li)) {
      const { detail: d } = tpl('row-detail', { detail: HTMLDivElement }).refs;
      d.append(loading());
      details.set(li, d);
      const built = () => { const p = list && panes.get(list); if (p && user && li.classList.contains('open')) reveal(p); };
      Promise.resolve().then(detail).then((x) => d.replaceChildren(...(x ? [x] : [])), (e: unknown) => d.replaceChildren(errBox(e))).then(built);
    }
    const d = details.get(li);
    if (pane) {
      if (open && d) openIn(pane, d, li, () => { shut(li); closePane(pane); }, user);
      else if (!open) closePane(pane);
    } else if (d && d.parentNode !== li) li.append(d);
  };
  toggles.set(li, toggle);
  li.addEventListener('click', (ev) => {
    const own = (ev.target as Element | null)?.closest('.detail, details, a, button, input, select, textarea');
    if (own && li.contains(own)) return; // not an ancestor: a row nested in another row's .detail still toggles
    toggle(true);
  });
  return li;
}

/** The nearest element sticking above `el`: a sticky earlier sibling of it or of one of its ancestors, within its tab
 * and its scrolling box (a bar outside a pane that scrolls by itself does not cover the pane's top). */
function stickyAbove(el: Element): HTMLElement | null {
  for (let n: Element | null = el; n && !n.classList.contains('tab'); n = n.parentElement) {
    for (let s = n.previousElementSibling; s; s = s.previousElementSibling) {
      if (s instanceof HTMLElement && getComputedStyle(s).position === 'sticky') return s;
    }
    if (n.parentElement && /auto|scroll/.test(getComputedStyle(n.parentElement).overflowY)) return null;
  }
  return null;
}

/** How far down `el` sticks: the sticky bars over it (stickyAbove), each under the one above it (its rule over the one
 * above's: one line), their heights summed, from the first one's own top (-1px: its rule under the header's); not read
 * from the others' tops, which their own measure may not have set yet this frame (the sub-nav moved up into the header
 * line or back). `found` gets each bar, to watch its height. */
export function barsOver(el: Element, found: (bar: HTMLElement) => void): number {
  let top = 0;
  for (let bar = stickyAbove(el), above; bar; bar = above) {
    above = stickyAbove(bar);
    const style = getComputedStyle(bar);
    top += bar.getBoundingClientRect().height + (above ? -parseFloat(style.borderTopWidth) : parseFloat(style.top) || 0);
    found(bar);
  }
  return top;
}

/** A pane that stays in sight under the sticky bars above it, whatever their height (a filter bar wraps): sets
 * --stick-top on the pane (barsOver; panel.css turns it into the pane's top and max-height), measured when the pane is
 * laid out and again whenever a bar or the tab changes height (a bar moved). Also --after-h, how far the page still
 * scrolls past the pane's block (a legend, a line of actions under it; 0 when nothing follows): at the end of the scroll
 * the pane rests on the block's end, so it is that much shorter, else its top would slide under the bar. */
export function stickUnder(pane: HTMLElement) {
  const bars = new Set<Element>();
  let tab: Element | null = null;
  const ro = new ResizeObserver(() => {
    if (!pane.isConnected) return;
    // looked for at each measure: a bar may turn sticky after the pane, or leave the tab (the sub-nav up in the header
    // line); one found stays observed, so it is measured again when it comes back
    const top = barsOver(pane, (bar) => { if (!bars.has(bar)) { bars.add(bar); ro.observe(bar); } });
    if (!tab && (tab = pane.closest('.tab'))) ro.observe(tab); // what follows the block loads, folds and unfolds: the tab's height says so
    pane.style.setProperty('--stick-top', `${top}px`);
    const main = pane.closest('main'), block = pane.parentElement;
    const after = main && block ? main.scrollHeight - (block.getBoundingClientRect().bottom - main.getBoundingClientRect().top + main.scrollTop) : 0;
    pane.style.setProperty('--after-h', `${Math.max(0, Math.round(after))}px`);
  });
  ro.observe(pane);
  if (pane.parentElement) ro.observe(pane.parentElement);
}

/** ↑ ↓ (Home, End) on a row of a list beside its pane move to the next row (`rows`: the rows of `list`). Wide, it opens
 * there and the pane follows, as in the devtools' Network panel; narrow, a row opens in the list's place, so they move
 * the focus alone. Only a key on the row itself: not one typed in a field, nor a row added (RPC's log) taking the focus. */
const arrows = (list: HTMLElement, rows: string) => roving(list, rows, () => 'y', () => WIDE.matches);

/** `list` (of expandable rows) with a pane for the row opened: beside the list on a wide panel, in its place (under a
 * back bar) on a narrow one. → the wrapper to put where `list` was. */
export function masterDetail(list: HTMLElement, hint: string): HTMLElement {
  const { wrap, pane } = tpl('master-detail', { wrap: HTMLDivElement, pane: HTMLElement }).refs;
  initPane(pane, empty(hint));
  stickUnder(pane);
  arrows(list, ':scope > li');
  panes.set(list, pane);
  wrap.prepend(list);
  return wrap;
}

/** A table (matrix.ts) and the pane its opened row shows in: `list` takes the table, `pane` goes to matrix() and shows
 * `hint` until a row is opened. Wide, the table has two fifths of the width; `marks`, a table of marks on its tracks
 * (panel.css, .tracks) with that many columns of marks: half the width, never narrower than its tracks while the pane
 * keeps 440px. */
export function tablePane(hint: string, marks = 0) {
  const r = tpl('table-pane', { root: HTMLDivElement, list: HTMLDivElement, pane: HTMLElement }).refs;
  if (marks) { r.root.classList.add('fit'); r.root.style.setProperty('--mx-n', String(marks)); }
  initPane(r.pane, empty(hint));
  stickUnder(r.pane);
  arrows(r.list, 'tbody:not(.folded) > tr.opens'); // a folded section's rows are out of sight
  return r;
}

type Child = Node | null | undefined | false;

/** A view's main column and its aside (docs/UI.md → The wide panel): wide, side by side while both fit, half the width
 * each, their tables filling them, the aside's content sticking under the bars (scrolling by itself when taller than the
 * window); the aside under the main when they don't fit; narrow, their sections one after the other (panel.css). */
export function split(main: readonly Child[], aside: readonly Child[]) {
  const r = tpl('split', { root: HTMLDivElement, main: HTMLDivElement, inner: HTMLDivElement }).refs;
  r.main.append(...main.filter((n): n is Node => !!n));
  r.inner.append(...aside.filter((n): n is Node => !!n));
  stickUnder(r.inner);
  return r;
}

type Split = ReturnType<typeof split>;

/** `split()`'s aside beside its main column, not under it (they wrap by their widths; narrow, one after the other). Read
 * on the split still empty too: they wrap by their minimums alone (no basis), so as they will once filled; told by where
 * they start, not by their tops (an empty main has no height): under it, the aside starts where the main does (1px
 * before, its line over the main's edge); beside, a column away. */
export const besideMain = (r: Split) => WIDE.matches && Math.abs(r.inner.parentElement!.offsetLeft - r.main.offsetLeft) > 1;

/** `then(now)` when split() `r`'s aside goes beside its main or leaves it (besideMain), `was` how the view was drawn.
 * Watched on `view`, the box holding the split: the split has no box on the narrow panel (display: contents), so a
 * change made while its tab was hidden is seen when it shows again. Once the split has left the page, nothing. */
export const whenAsideFlips = (r: Split, view: Element, was: boolean, then: (now: boolean) => void) =>
  whenFlips(view, was, () => besideMain(r), (now) => { if (r.root.isConnected) then(now); });

/** A pane in a view's aside (split()) beside its main column, for the rows of the table in it, `main` (matrix.ts's
 * `pane`), under what fixes the answer: ↑ ↓ on a row open the next there. It shows `hint` until a row is opened. Where
 * the aside is not beside the main (narrow, or under it), a view opens its rows under them instead (whenFlips). */
export function asidePane(main: HTMLElement, hint: string): HTMLElement {
  const { pane } = tpl('aside-pane', { pane: HTMLElement }).refs;
  initPane(pane, empty(hint));
  arrows(main, 'tbody:not(.folded) > tr.opens');
  return pane;
}

// What a layout test of an element was when it was drawn, for whenFlips. One observer for them all, which doesn't keep
// what it observes alive: an element drawn again goes with its entry. One not laid out (not in the page yet, or in a tab
// not shown) is read once it is.
const flips = new WeakMap<Element, { was: boolean; test: () => boolean; then: (now: boolean) => void }>();
const layouts = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const f = flips.get(target);
    if (!f || !target.getClientRects().length) continue;
    const now = f.test();
    if (now !== f.was) { f.was = now; f.then(now); }
  }
});

/** `then(now)` each time `test()` turns while `el` is in the page, `was` its value when `el` was drawn: read once `el` is
 * laid out and whenever it resizes, as it does when the panel crosses 900px or the block it is in wraps. A view drawn one
 * way per layout (wide or narrow, an aside beside or under) draws itself again there. */
export function whenFlips(el: Element, was: boolean, test: () => boolean, then: (now: boolean) => void) {
  flips.set(el, { was, test, then });
  layouts.observe(el);
}

/** The pane's hint of the masterDetail() list `list` (to show again after the list is cleared). */
export const resetPane = (list: HTMLElement) => { const pane = panes.get(list); if (pane) closePane(pane); };

/** The pane of the masterDetail() list `list`, for a list whose rows don't open by expandable() (setPane, closePane). */
export const paneOf = (list: HTMLElement) => panes.get(list);
