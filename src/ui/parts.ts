// What the tabs are built with: buttons, boxes and rows, text, links, names and their values, notes, segmented
// controls, the sub-nav (a tab's cards: cards.ts). Markup in components.tpl.html, styles in panel.css.
import { marks, tpl } from './components.ts';
import { roving } from './dom.ts';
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

/** The title of a block inside a card. */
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
  // it sticks; what sticks under it (a filter bar, a pane) starts at its height, which changes when it wraps (panel.css)
  new ResizeObserver(() => nav.closest<HTMLElement>('.subview')?.style.setProperty('--subnav-h', `${nav.offsetHeight}px`)).observe(nav);
  return nav;
}

export function frag(...nodes: (Node | null | undefined | false)[]): DocumentFragment {
  const f = document.createDocumentFragment();
  f.append(...nodes.filter((n): n is Node => !!n));
  return f;
}

