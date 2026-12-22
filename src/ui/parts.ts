// What the tabs are built with: buttons, boxes and rows, text, links, names and their values, notes, segmented
// controls, the sub-nav and the view it shows, the filter bar (a tab's sections: sections.ts; the search field:
// search.ts). Markup in components.tpl.html, styles in panel.css.
import { N_, _t, plural } from '../i18n/i18n.ts';
import { marks, tpl } from './components.ts';
import { viewsShown } from './context.ts';
import { roving } from './dom.ts';
import { searchField, type SearchField, type TextSearch } from './search.ts';
import { tip } from './tooltip.ts';

type Child = Node | string | null | undefined | false;
const fill = <E extends HTMLElement>(el: E, nodes: Child[]): E => { el.append(...nodes.filter((n): n is Node | string => !!n)); return el; };

/** A button (docs/UI.md → Components): `btn`, or `chip`, its small size for a row or a filter bar. Its click does not
 * reach the row it sits in. An icon before its text is its `dataset.icon`. */
export function button(text: string, onClick: () => void, kind: 'btn' | 'chip' = 'btn', title = ''): HTMLButtonElement {
  const { button: b } = tpl(kind, { button: HTMLButtonElement }).refs;
  b.append(...marks(text));
  tip(b, title);
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  return b;
}

/** A plain block, a wrapping row and a toolbar, each holding `nodes` (the missing ones left out). */
export const box = (...nodes: Child[]) => fill(tpl('box', { box: HTMLDivElement }).refs.box, nodes);
export const row = (...nodes: Child[]) => fill(tpl('row', { row: HTMLDivElement }).refs.row, nodes);
export const toolbar = (...nodes: Child[]) => fill(tpl('toolbar', { bar: HTMLDivElement }).refs.bar, nodes);

/** A piece of text with a class and a tooltip, its marks drawn (components.ts → marks). */
export function text(value: string, cls = '', hint = ''): HTMLSpanElement {
  const { text: t } = tpl('text', { text: HTMLSpanElement }).refs;
  t.append(...marks(value));
  if (cls) t.className = cls;
  return tip(t, hint);
}

/** A link opening `href` (on the inspected Odoo, or a tool's page) in a new tab. */
export function link(label: string, href: string, hint = '', cls = ''): HTMLAnchorElement {
  const { link: a } = tpl('link', { link: HTMLAnchorElement }).refs;
  a.href = href;
  a.textContent = label;
  if (cls) a.className = cls;
  return tip(a, hint);
}

/** A sub-title inside a section or a pane (docs/UI.md → Type: `--fs-sm`, the text's colour; a section's own title is
 * its title line, sections.ts → section). */
export function title(value: string): HTMLHeadingElement {
  const { title: t } = tpl('sub-title', { title: HTMLHeadingElement }).refs;
  t.textContent = value;
  return t;
}

/** Names and their values (docs/UI.md → Components, Facts): `fact(label, ...value)` adds a line and returns the value's
 * box, to fill later. */
export function facts(cls = '') {
  const { list } = tpl('facts', { list: HTMLDListElement }).refs;
  if (cls) list.classList.add(cls);
  const fact = (label: string, ...value: Child[]): HTMLElement => {
    const r = tpl('fact', { label: HTMLElement, value: HTMLElement }).refs;
    r.label.textContent = label;
    list.append(r.label.parentElement!);
    return fill(r.value, value);
  };
  return { list, fact };
}

/** The entries of `obj` as facts, each value as text in the code font (an object as its JSON). */
export function kv(obj: Record<string, unknown>): HTMLElement {
  const f = facts('kv');
  for (const [k, v] of Object.entries(obj)) f.fact(k, v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''));
  return f.list;
}

export function plainList(items: readonly (string | Node)[]): HTMLUListElement {
  const { list } = tpl('plain-list', { list: HTMLUListElement }).refs;
  for (const x of items) { const { item } = tpl('plain-item', { item: HTMLLIElement }).refs; item.append(x); list.append(item); }
  return list;
}

/** Why something is missing, a hint, or a table's legend: its marks drawn as the table draws them. */
export function note(text: string): HTMLElement {
  const { root, refs } = tpl('note', { text: HTMLDivElement });
  refs.text.append(...marks(text));
  return root;
}

/** Segmented control: one button per [value, label], `current` on; `onPick` when another is chosen. */
export function segmented<V extends string>(options: readonly [V, string][], current: V, onPick: (v: V) => void): HTMLElement {
  const { seg } = tpl('seg', { seg: HTMLDivElement }).refs;
  const draw = (on: V) => {
    const focused = seg.contains(document.activeElement); // the buttons are drawn again: the focus stays on the chosen one
    seg.replaceChildren(...options.map(([value, label]) => {
      const { button } = tpl('seg-option', { button: HTMLButtonElement }).refs;
      button.textContent = label;
      button.classList.toggle('on', value === on);
      button.setAttribute('aria-checked', String(value === on));
      button.tabIndex = value === on ? 0 : -1;
      button.addEventListener('click', () => { if (value !== on) { draw(value); onPick(value); } });
      return button;
    }));
    if (focused) seg.querySelector<HTMLElement>('.on')?.focus();
  };
  draw(current);
  roving(seg, 'button', () => 'xy', true);
  return seg;
}

/**
 * Sub-nav (docs/UI.md → A tab's skeleton): the views of a tab, a tab list under the tabs; `onPick` when another view is
 * chosen. The arrow keys move the focus, Enter or Space opens the view (a view reads the server: not on every arrow).
 */
export function subnav<V extends string>(views: readonly [V, string][], current: V, onPick: (v: V) => void): HTMLElement {
  const { nav } = tpl('subnav', { nav: HTMLDivElement }).refs;
  const buttons = views.map(([value, label]) => {
    const { button } = tpl('subnav-item', { button: HTMLButtonElement }).refs;
    button.textContent = label;
    button.addEventListener('click', () => { if (button.getAttribute('aria-selected') !== 'true') { mark(value); onPick(value); } });
    return [value, button] as const;
  });
  const mark = (on: V) => {
    for (const [value, button] of buttons) {
      button.setAttribute('aria-selected', String(value === on));
      button.tabIndex = value === on ? 0 : -1;
    }
  };
  mark(current);
  nav.append(...buttons.map(([, b]) => b));
  roving(nav, 'button', () => 'x');
  return nav;
}

/**
 * A tab's views (docs/UI.md → A tab's skeleton): the sub-nav first (none without `views`), then `bars`, the tool bars that
 * stay whatever the view (Security's user bar), then `body`, the view, emptied before another is drawn: `o.render[v]`
 * with `o.ctx`, the view kept in `o.state.view`. `show()` draws the view kept, or `o.fallback` when it isn't one of
 * `views`. The sub-nav sticks; what sticks under it (a filter bar, a pane) starts at its height, which changes when it
 * wraps (--subnav-h, panel.css), and is 0 while the shell holds it in the header line (wide: ui/context.ts → viewsShown).
 */
export function viewShell<V extends string, C>(views: readonly [V, string][],
  o?: { state: { view: V | null }; render: Record<V, (body: HTMLElement, c: C) => void>; ctx: C; fallback: V }) {
  const r = tpl('view-shell', { root: HTMLDivElement, head: HTMLDivElement, bars: HTMLDivElement, body: HTMLDivElement }).refs;
  const shown = o && views.some(([v]) => v === o.state.view) ? o.state.view! : o?.fallback;
  const show = (v: V) => { o!.state.view = v; o!.render[v](r.body, o!.ctx); };
  if (views.length && shown) {
    r.head.append(subnav(views, shown, (v) => { r.body.replaceChildren(); show(v); }));
    new ResizeObserver(() => r.root.style.setProperty('--subnav-h', `${r.root.contains(r.head) ? r.head.offsetHeight : 0}px`)).observe(r.head);
    viewsShown();
  } else r.head.remove();
  return { root: r.root, bars: r.bars, body: r.body, show: () => { if (shown) show(shown); } };
}

/**
 * A view's filter bar (docs/UI.md → A tab's skeleton, step 2), in one order: the field (`field`: a search field's
 * words, or one built by the tab: Apps' holds its filters), the count (`count`: what it counts, "3 of 12 fields"), the
 * toggle chips, a filter of one value at a time (`oneOf`: a segmented control, a select), the actions (the primary
 * last), and a table's column names (`head`), which stick with it. Given `items`, the bar hides those whose data-q
 * doesn't hold the text, and those `keep` rejects; else the tab filters on the field's input events and calls `count`.
 * → the bar, its field, `count(shown, total)` (the count, and `none` when every row is hidden), `refresh()` (the items
 * again), `none`: what the list's place says when the filter hides every row (“Nothing matches “abc”.” and Clear
 * Filter; with no text typed, `noneText()`, else "Nothing matches these filters."), placed by the tab after its list.
 * Given `on`, the chips are quick filters: a click adds or takes the chip's data-filter from `on` (aria-pressed with it)
 * and filters again. With clearChips, Clear Filter in the empty state also resets those quick filters.
 */
export function filterBar(o: {
  field: TextSearch | SearchField; items?: readonly HTMLElement[]; keep?: (item: HTMLElement) => boolean;
  count?: Count; noneText?: () => string; chips?: readonly HTMLElement[]; on?: Set<string>; clearChips?: boolean; oneOf?: HTMLElement | null; actions?: readonly Child[]; head?: HTMLElement;
}) {
  const field = 'root' in o.field ? o.field : searchField(o.field);
  const counted = text('', 'muted');
  const n = tpl('filter-none', { root: HTMLDivElement, text: HTMLSpanElement, clear: HTMLButtonElement }).refs;
  n.clear.addEventListener('click', () => {
    if (o.clearChips && o.on) {
      o.on.clear();
      for (const chip of o.chips ?? []) chip.setAttribute('aria-pressed', 'false');
    }
    field.clear();
  });
  const count = (shown: number, total: number) => {
    if (o.count) counted.textContent = countOf(shown, total, o.count);
    const q = field.input.value.trim();
    const why = !total || shown ? '' : q ? _t('Nothing matches “%s”.', q) : o.noneText?.() || _t('Nothing matches these filters.');
    n.root.hidden = !why;
    n.text.textContent = why;
    n.clear.hidden = !q && !(o.clearChips && o.on?.size);
  };
  const items = o.items;
  const keep = o.keep ?? (() => true);
  const refresh = () => {
    if (!items) return;
    const q = field.input.value.trim().toLowerCase();
    for (const li of items) li.hidden = !(li.dataset.q || '').includes(q) || !keep(li);
    count(items.filter((li) => !li.hidden).length, items.length);
  };
  if (items) field.input.addEventListener('input', refresh);
  const on = o.on;
  if (on) for (const chip of o.chips ?? []) {
    const key = chip.dataset.filter!;
    chip.addEventListener('click', () => {
      if (on.has(key)) on.delete(key); else on.add(key);
      chip.setAttribute('aria-pressed', String(on.has(key)));
      refresh();
    });
  }
  const bar = toolbar(field.root, counted, ...(o.chips ?? []), o.oneOf, ...(o.actions ?? []), o.head);
  bar.classList.add('filter-bar');
  refresh(); // a filter kept from before (search.ts → key) applies at once
  return { bar, field, input: field.input, refresh, count, none: n.root };
}

export function frag(...nodes: (Node | null | undefined | false)[]): DocumentFragment {
  const f = document.createDocumentFragment();
  f.append(...nodes.filter((n): n is Node => !!n));
  return f;
}

/** What a filter bar counts, as N_() literals: one, many, and some of many ("%s of %s fields"). */
export type Count = readonly [one: string, many: string, some: string];
export const FIELDS: Count = [N_('%s field'), N_('%s fields'), N_('%s of %s fields')];

/** A count's one wording (docs/UI.md → A tab's skeleton): "12 fields", or "3 of 12 fields" while some are filtered out. */
export const countOf = (shown: number, total: number, [one, many, some]: Count) =>
  shown === total ? plural(total, one, many) : _t(some, shown, total);
