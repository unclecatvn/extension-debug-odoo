// List widgets of the panel: rows that unfold (expandable), and a list with a detail pane beside it on a wide panel
// (masterDetail), like the Network tab of the devtools. Markup in components.tpl.html, layout in panel.css (.list,
// .detail, .master-detail, .pane).
import { empty, errBox, loading, tpl } from './components.ts';

/** The full-screen layout of panel.css: wide enough for a pane beside the list. */
export const WIDE = matchMedia('(min-width: 900px)');

const details = new WeakMap<HTMLElement, HTMLElement>(); // row → its detail, once built
const panes = new WeakMap<Element, { pane: HTMLElement; hint: HTMLElement }>(); // list → the pane beside it

/** What a row shows when opened: built on the first opening; may be async; a failure shows its error there. */
export type DetailBuilder = () => Node | null | undefined | Promise<Node | null | undefined>;

/**
 * `li` toggles open on click / Enter / Space (open shows everything below its .row, see panel.css) and builds its
 * detail the first time. In a masterDetail() list on a wide panel the detail shows in the pane instead, one row at a time.
 */
export function expandable<E extends HTMLElement>(li: E, detail?: DetailBuilder): E {
  li.tabIndex = 0;
  // ponytail: the row itself says whether it is open. A list item is not among the roles aria-expanded is defined
  // for (screen readers read it on what has the focus all the same); a button of its own in each row when one is added.
  li.setAttribute('aria-expanded', 'false');
  li.addEventListener('keydown', (ev) => {
    if (ev.target === li && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); li.click(); }
  });
  li.addEventListener('click', (ev) => {
    const own = (ev.target as Element | null)?.closest('.detail, details, a, button, input, select, textarea');
    if (own && li.contains(own)) return; // not an ancestor: a row nested in another row's .detail still toggles
    const list = li.parentElement;
    const md = WIDE.matches && list ? panes.get(list) : undefined;
    if (md && list) for (const o of list.children) if (o !== li) { o.classList.remove('open'); o.setAttribute('aria-expanded', 'false'); }
    const open = li.classList.toggle('open');
    li.setAttribute('aria-expanded', String(open));
    if (detail && !details.has(li)) {
      const { detail: d } = tpl('row-detail', { detail: HTMLDivElement }).refs;
      d.append(loading());
      details.set(li, d);
      Promise.resolve().then(detail).then((x) => d.replaceChildren(...(x ? [x] : [])), (e: unknown) => d.replaceChildren(errBox(e)));
    }
    const d = details.get(li);
    if (md) md.pane.replaceChildren(open && d ? d : md.hint);
    else if (d && d.parentNode !== li) li.append(d);
  });
  return li;
}

/** The nearest element sticking above `el`: a sticky earlier sibling of it or of one of its ancestors, within its tab
 * and its scrolling box (a bar outside a pane that scrolls by itself does not cover the pane's top). */
export function stickyAbove(el: Element): HTMLElement | null {
  for (let n: Element | null = el; n && !n.classList.contains('tab'); n = n.parentElement) {
    for (let s = n.previousElementSibling; s; s = s.previousElementSibling) {
      if (s instanceof HTMLElement && getComputedStyle(s).position === 'sticky') return s;
    }
    if (n.parentElement && /auto|scroll/.test(getComputedStyle(n.parentElement).overflowY)) return null;
  }
  return null;
}

/** A pane that stays in sight under the sticky bar above it, whatever that bar's height (a filter bar wraps): sets
 * --stick-top on the pane (the bar's height plus its own top; panel.css turns it into the pane's top and max-height),
 * measured when the pane is laid out and again whenever the bar changes height. Also --after-h, how far the page still
 * scrolls past the pane's block (a legend, a line of actions under it; 0 when nothing follows): at the end of the scroll
 * the pane rests on the block's end, so it is that much shorter, else its top would slide under the bar. */
export function stickUnder(pane: HTMLElement) {
  let bar: HTMLElement | null = null, tab: Element | null = null;
  const ro = new ResizeObserver(() => {
    if (!pane.isConnected) return;
    if (!bar && (bar = stickyAbove(pane))) ro.observe(bar); // looked for again until found: it may turn sticky after the pane
    if (!tab && (tab = pane.closest('.tab'))) ro.observe(tab); // what follows the block loads, folds and unfolds: the tab's height says so
    const top = bar ? bar.getBoundingClientRect().height + (parseFloat(getComputedStyle(bar).top) || 0) : 0;
    pane.style.setProperty('--stick-top', `${top}px`);
    const main = pane.closest('main'), block = pane.parentElement;
    const after = main && block ? main.scrollHeight - (block.getBoundingClientRect().bottom - main.getBoundingClientRect().top + main.scrollTop) : 0;
    pane.style.setProperty('--after-h', `${Math.max(0, Math.round(after))}px`);
  });
  ro.observe(pane);
  if (pane.parentElement) ro.observe(pane.parentElement);
}

/** `list` (of expandable rows) with a pane beside it, showing `hint` until a row is selected. Narrow panel: the pane
 * hides and rows unfold in place. → the wrapper to put where `list` was. */
export function masterDetail(list: HTMLElement, hint: string): HTMLElement {
  const { wrap, pane } = tpl('master-detail', { wrap: HTMLDivElement, pane: HTMLElement }).refs;
  const md = { pane, hint: empty(hint) };
  stickUnder(pane);
  panes.set(list, md);
  wrap.prepend(list);
  const sync = () => { // the layout changed (full screen on / off): the open detail moves between its row and the pane
    if (!wrap.isConnected && ran) { WIDE.removeEventListener('change', sync); return; } // re-rendered away
    ran = true;
    const open = [...list.children].filter((li) => li.classList.contains('open')) as HTMLElement[];
    if (WIDE.matches) {
      for (const li of open.slice(1)) li.classList.remove('open');
      pane.replaceChildren((open[0] && details.get(open[0])) || md.hint);
    } else for (const li of open) { const d = details.get(li); if (d) li.append(d); }
  };
  let ran = false;
  WIDE.addEventListener('change', sync);
  sync();
  return wrap;
}

/** A table (matrix.ts) and the pane its opened row shows in on the wide panel: `list` takes the table, `pane` goes to
 * matrix() and shows `hint` until a row is opened. */
export function tablePane(hint: string) {
  const r = tpl('table-pane', { root: HTMLDivElement, list: HTMLDivElement, pane: HTMLElement }).refs;
  r.pane.append(empty(hint));
  stickUnder(r.pane);
  return r;
}

/** The pane's hint of the masterDetail() list `list` (to show again after the list is cleared). */
export const resetPane = (list: HTMLElement) => { const md = panes.get(list); md?.pane.replaceChildren(md.hint); };
