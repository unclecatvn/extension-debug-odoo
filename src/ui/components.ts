// The panel's small components: markup in components.tpl.html, styles in panel.css. Odoo data only ever goes through
// textContent. List widgets: lists.ts.
import { _t, translateDom } from '../i18n/i18n.ts';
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

export function pill(text: string, kind: PillKind = ''): HTMLSpanElement {
  const { pill: p } = tpl('pill', { pill: HTMLSpanElement }).refs;
  p.append(...marks(text));
  if (kind) p.classList.add(kind);
  return p;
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

type PolicyDoc = Document & { permissionsPolicy?: { allowsFeature(f: string): boolean }; featurePolicy?: { allowsFeature(f: string): boolean } };

/** Whether this document may use the Clipboard API. The panel is a frame of the Odoo page (it asks for clipboard-write,
 * entrypoints/launcher), but the page — or a proxy in front of Odoo — can forbid it to its frames with a
 * Permissions-Policy header: calling the API then fails and Chrome reports a "permissions policy violation". */
export function clipboardAllowed(doc: PolicyDoc = document): boolean {
  const policy = doc.permissionsPolicy ?? doc.featurePolicy;
  try { return policy ? policy.allowsFeature('clipboard-write') : true; } catch { return true; }
}

/** Copies `text`: the Clipboard API when the page allows it, else (or when it refuses: focus) execCommand('copy'),
 * which no permissions policy governs. → whether it was copied. */
export async function copyText(text: string): Promise<boolean> {
  if (clipboardAllowed() && navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* not focused: the old way */ }
  }
  const ta = document.createElement('textarea'); // markup-ok: off-screen copy helper, not UI
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'; // selecting it must not scroll the panel
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

/** `text` with a place to break after each _ and . : a long identifier wraps there, not in the middle of a word. */
export const breakable = (text: string): (string | Node)[] => text.split(/(?<=[_.])/).flatMap((piece, i) => (i ? [tpl('wbr', { wbr: HTMLElement }).refs.wbr, piece] : [piece]));

/** `text` (a field name, xmlid…) as a button copying it to the clipboard; ✓ for a second after. `label`: shown instead (e.g. masked). */
export function copyable(text: string, cls = 'name', label = text): HTMLButtonElement {
  const { button } = tpl('copy', { button: HTMLButtonElement }).refs;
  button.classList.add(...cls.split(/\s+/).filter(Boolean));
  button.append(...breakable(label));
  button.addEventListener('click', async () => {
    await copyText(text);
    button.classList.add('copied');
    setTimeout(() => button.classList.remove('copied'), 1000);
  });
  return button;
}

/** An icon button copying `text()` (a block: an SQL query…), ✓ for a second after; `hint` names it (tooltip, aria-label).
 * Placed at the top right of a relative block (panel.css: .example). */
export function copyButton(text: () => string, hint: string): HTMLButtonElement {
  const { button } = tpl('copy-btn', { button: HTMLButtonElement }).refs;
  button.dataset.tip = hint; // tooltip.ts
  button.setAttribute('aria-label', hint);
  button.addEventListener('click', async (e) => {
    e.stopPropagation();
    await copyText(text());
    button.classList.add('copied');
    setTimeout(() => button.classList.remove('copied'), 1000);
  });
  return button;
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
