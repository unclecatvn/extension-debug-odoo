// The panel's small components: markup in components.tpl.html, styles in panel.css. Odoo data only ever goes through
// textContent. List widgets: lists.ts.
import { _t, translateDom } from '../i18n/i18n.ts';
import { copyFlash } from './clipboard.ts';
import { markPieces } from './dom.ts';
import { templates } from './template.ts';
import html from './components.tpl.html';

/** The templates of components.tpl.html (lists.ts uses them too). */
export const tpl = templates(html, translateDom);

export type PillKind = '' | 'ok' | 'err' | 'med' | 'low' | 'high' | 'info' | 'accent';

/** An icon of the panel's set (panel.css → Icons), alone in the content. `char`: the character it stands for, kept in
 * the page unseen (what is copied and read aloud). An icon before a button's or a tag's text is its data-icon. */
export function icon(name: string, char = ''): HTMLSpanElement {
  const { ic } = tpl('icon', { ic: HTMLSpanElement }).refs;
  ic.dataset.icon = name;
  ic.textContent = char;
  return ic;
}

/** `text` as nodes, the marks in it (✓ ✗ ● ◐ ○ ⚠ ★ ⟳) drawn as icons of the set: a legend, a table's cell, a sentence
 * starting with one. The same mark is the same drawing everywhere, whatever the system's fonts. */
export const marks = (text: string): (string | HTMLSpanElement)[] => markPieces(text).map(([piece, name]) => (name ? icon(name, piece) : piece));

/** `text` in a code colour (`cls`: a tok-* class of panel.css, they follow the theme); no class: plain text. */
export function tok(cls: string | null, text: string): Node {
  if (!cls) return document.createTextNode(text);
  const { tok: t } = tpl('tok', { tok: HTMLSpanElement }).refs;
  t.className = cls;
  t.textContent = text;
  return t;
}

export function pill(text: string, kind: PillKind = ''): HTMLSpanElement {
  const { pill: p } = tpl('pill', { pill: HTMLSpanElement }).refs;
  p.append(...marks(text));
  if (kind) p.classList.add(kind);
  return p;
}

/** A person's initials in a disc (as Odoo's default avatar; no image asked of the page): the first letter of their
 * first two words. Hidden from assistive tech: the name is beside it. */
export function avatar(name: string): HTMLSpanElement {
  const { avatar: a } = tpl('avatar', { avatar: HTMLSpanElement }).refs;
  a.textContent = name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toLocaleUpperCase();
  return a;
}

/** A person as a button (its popover opened by the caller): initials, the name, `tags` (pills), `meta` muted (cut
 * first when short of room, and dropped on the narrow panel: whole in the tooltip), ▾. `say`: its accessible name from
 * what it shows (the name, the pills, the facts), e.g. "User: %s". */
export function identity(name: string, meta: string, tags: readonly Node[], say: (shown: string) => string): HTMLButtonElement {
  const r = tpl('identity', { button: HTMLButtonElement, avatar: HTMLSpanElement, name: HTMLSpanElement, meta: HTMLSpanElement }).refs;
  r.avatar.replaceWith(avatar(name));
  r.name.textContent = name;
  r.meta.textContent = meta;
  r.meta.before(...tags);
  r.button.title = [name, meta].filter(Boolean).join(' · ');
  r.button.setAttribute('aria-label', say([name, ...tags.map((t) => t.textContent), meta].filter(Boolean).join(', ')));
  return r.button;
}

/** true / false / anything else (unknown) → green / red / `unknownKind` pill with the matching label. */
export const triPill = (v: unknown, [yes, no, unknown]: [string, string, string] = ['✓', '✗', '?'], unknownKind: PillKind = '') =>
  v === true ? pill(yes, 'ok') : v === false ? pill(no, 'err') : pill(unknown, unknownKind);

export function empty(msg: string): HTMLElement {
  const { root, refs } = tpl('empty', { text: HTMLDivElement });
  refs.text.textContent = msg;
  return root;
}

export function pre(o: unknown): HTMLPreElement {
  const { text } = tpl('pre', { text: HTMLPreElement }).refs;
  text.textContent = typeof o === 'string' ? o : JSON.stringify(o, null, 2) ?? String(o);
  return text;
}

/** Collapsible section, closed until its summary is clicked (every one in the panel starts closed). */
export function details(summary: string | Node, ...body: Node[]): HTMLDetailsElement {
  const { details: d, summary: s } = tpl('details', { details: HTMLDetailsElement, summary: HTMLElement }).refs;
  s.append(summary);
  d.append(...body);
  return d;
}

/** An error (Error, RpcError with its traceback, or anything thrown) as the panel shows it. */
export function errBox(e: unknown): HTMLElement {
  const { message, traceback } = (e ?? {}) as { message?: string; traceback?: string };
  const { root, refs } = tpl('error', { message: HTMLSpanElement, trace: HTMLDetailsElement, traceback: HTMLPreElement });
  refs.message.textContent = message ?? String(e);
  if (traceback) refs.traceback.textContent = traceback;
  else refs.trace.remove();
  return root;
}


/** `text` with a place to break after each _ and . : a long identifier wraps there, not in the middle of a word. */
export const breakable = (text: string): (string | Node)[] => text.split(/(?<=[_.])/).flatMap((piece, i) => (i ? [tpl('wbr', { wbr: HTMLElement }).refs.wbr, piece] : [piece]));

/** `text` (a field name, xmlid…) as a button copying it to the clipboard; ✓ for a second after. `label`: shown instead (e.g. masked). */
export function copyable(text: string, cls = 'name', label = text): HTMLButtonElement {
  const { button } = tpl('copy', { button: HTMLButtonElement }).refs;
  button.classList.add(...cls.split(/\s+/).filter(Boolean));
  button.append(...breakable(label));
  button.addEventListener('click', () => { void copyFlash(button, text); });
  return button;
}

/** An icon button copying `text()` (a block: an SQL query…), ✓ for a second after; `hint` names it (tooltip, aria-label).
 * Placed at the top right of a relative block (panel.css: .example). */
export function copyButton(text: () => string, hint: string): HTMLButtonElement {
  const { button } = tpl('copy-btn', { button: HTMLButtonElement }).refs;
  button.dataset.tip = hint; // tooltip.ts
  button.setAttribute('aria-label', hint);
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    void copyFlash(button, text());
  });
  return button;
}

/** `block` (code, JSON, text to read) with copyButton at its top right: copying `text()`, `hint` its name. */
export function withCopy(block: HTMLElement, text: () => string, hint = _t('Copy')): HTMLElement {
  const { box } = tpl('copy-wrap', { box: HTMLDivElement }).refs;
  box.append(block, copyButton(text, hint));
  return box;
}

/** What a wait looks like (docs/UI.md → States and feedback): lines of text, or the rows of a list or table. */
export type Wait = 'text' | 'rows';
/** A skeleton in the shape of what is coming, shown only once the wait passes 0.3 s; "Loading…" to a screen reader. */
export function loading(shape: Wait = 'text'): HTMLElement {
  const { root } = tpl('loading');
  root.classList.toggle('rows', shape === 'rows');
  requestAnimationFrame(() => { const area = scrollArea(root); if (area) reach(area); }); // once the caller has placed it
  return root;
}

/** The nearest ancestor of `n` that scrolls (<main>, a pane, Code's result…). */
function scrollArea(n: Element): Element | null {
  for (let p = n.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  return null;
}

/** The last skeleton shown in `area` goes on down to the panel's visible bottom: a page about to fill, not a stub. It
 * grows into the room left only, so no scrollbar appears or grows and what follows it stays in sight; the others in
 * `area` keep their size. Drawn in one go (panel.css repeats the bars), measured once, again when the panel resizes. */
function reach(area: Element) {
  const all = [...area.querySelectorAll<HTMLElement>('.loading')].filter((l) => scrollArea(l) === area);
  for (const l of all) l.querySelector<HTMLElement>('.skel')!.style.height = '';
  const skel = all.filter((l) => l.checkVisibility()).at(-1)?.querySelector<HTMLElement>('.skel');
  if (!skel) return;
  const areas = [area];
  for (let a = scrollArea(area); a; a = scrollArea(a)) areas.push(a);
  const overflow = () => areas.map((a) => a.scrollHeight - a.clientHeight);
  const before = overflow();
  const natural = skel.getBoundingClientRect().height;
  const tall = Math.floor(Math.min(innerHeight, areas.at(-1)!.getBoundingClientRect().bottom) - skel.getBoundingClientRect().top);
  skel.style.height = `${tall}px`;
  const grown = Math.max(0, ...overflow().map((o, i) => o - before[i]!));
  skel.style.height = tall - grown > natural ? `${tall - grown}px` : '';
}
addEventListener('resize', () => new Set([...document.querySelectorAll('.loading')].map(scrollArea)).forEach((a) => a && reach(a)));

/** Column names of a .list, shown only when the list is laid out as a table (wide panel). */
export function listHead(...columns: string[]): HTMLElement {
  const { head } = tpl('list-head', { head: HTMLDivElement }).refs;
  head.append(...columns.map((name) => {
    const { col } = tpl('list-col', { col: HTMLSpanElement }).refs;
    col.textContent = name;
    return col;
  }));
  return head;
}

/** Opens /odoo/<path> (e.g. res.partner/7) of the inspected Odoo in a new tab (the inspected tab stays put): `text`,
 * or the new-tab arrow alone (panel.css draws it after every link that opens a tab). */
export function odooLink(origin: string, path: string, text = ''): HTMLAnchorElement {
  const { link } = tpl('odoo-link', { link: HTMLAnchorElement }).refs;
  link.href = `${origin}/odoo/${path}`;
  link.title = _t('Open /odoo/%s', path);
  if (!text) link.setAttribute('aria-label', link.title);
  link.textContent = text;
  return link;
}
