// A tab's sections and filtered lists. Markup in components.tpl.html, styles in panel.css (.section, .toolbar).
import { N_, _t, plural } from '../i18n/i18n.ts';
import { errBox, loading, tpl, type Wait } from './components.ts';

/** What a section shows: built when it opens (may be async); a failure shows its error in that section only. */
export type Builder = () => Node | null | undefined | Promise<Node | null | undefined>;

// A section that folds starts open or closed (its default); the state the user leaves it in is kept across re-renders
// and reloads (localStorage of the panel, every instance): a per-viewer convenience. Two lists: the sections opened
// against a closed default, the sections closed against an open one. (The keys keep their first name: what a user
// left open stays open.)
const OPENED = 'odoo-debug-open-cards';
const CLOSED = 'odoo-debug-closed-cards';
const readIds = (key: string): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]') as string[]); } catch { return new Set(); } };
const writeIds = (key: string, ids: Set<string>) => { try { localStorage.setItem(key, JSON.stringify([...ids])); } catch { /* storage off: defaults */ } };

/** Whether the section or fold `id` is open (its default unless the user changed it), and how to remember a change. */
export function rememberedOpen(id: string, openByDefault: boolean): { open: boolean; remember(open: boolean): void } {
  const key = openByDefault ? CLOSED : OPENED; // the list of the exceptions to the default
  return {
    open: readIds(key).has(id) !== openByDefault,
    remember(open) {
      const ids = readIds(key);
      if (open === openByDefault) ids.delete(id); else ids.add(id);
      writeIds(key, ids);
    },
  };
}

/** `body` shows a skeleton in the shape `wait` (lines of text, or the rows of a list or table), then what `fn` builds,
 * or its error (a failure stays in `body`). */
export function fill(body: HTMLElement, fn: Builder, wait: Wait = 'text') {
  body.replaceChildren(loading(wait));
  Promise.resolve().then(fn).then((n) => body.replaceChildren(...(n ? [n] : [])), (e: unknown) => body.replaceChildren(errBox(e)));
}

type Child = Node | null | undefined | false;

/**
 * A section (docs/UI.md → Components, Section): its title line (the title in the accent, a muted `note` beside it), a
 * rule, its body holding `nodes`. Without a title, its body alone (an answer, a list heading a view of sections). A
 * block on the narrow panel, a band on the wide one (panel.css). It doesn't fold: part() does.
 */
export function section(title: string, nodes: readonly Child[] = [], note = '') {
  const r = tpl('section', { root: HTMLElement, head: HTMLDivElement, title: HTMLHeadingElement, note: HTMLSpanElement, body: HTMLDivElement }).refs;
  if (title) r.title.textContent = title; else r.head.remove();
  if (note) r.note.textContent = note; else r.note.remove();
  r.body.append(...nodes.filter((n): n is Node => !!n));
  return r;
}

/**
 * A section of the tab `parent` that folds by its title line (docs/UI.md → Components, Section): the state the user
 * leaves it in is remembered as `<tab>:<key>` (key: stable; the title is translated). `no`: its number in a tab told
 * as numbered parts (View), before its title. Its body is built by `lazy(build)` when first open, so a folded section
 * costs nothing; `open()` unfolds it from code (a link from another section). Its tools (a segmented control, a search)
 * stay usable folded, and using them doesn't fold or unfold it.
 */
export function part(parent: HTMLElement, key: string, no: string, title: string, openAtFirst = true) {
  const r = tpl('part', { part: HTMLDetailsElement, no: HTMLSpanElement, title: HTMLHeadingElement, note: HTMLSpanElement, tools: HTMLSpanElement, body: HTMLDivElement }).refs;
  r.no.textContent = no;
  r.no.hidden = !no;
  r.title.textContent = title;
  r.part.dataset.key = key; // found again by it (a link from another section, the screenshots)
  r.tools.addEventListener('click', (e) => { if (!(e.target as Element).closest('button')) e.preventDefault(); }); // an input in a <summary> would toggle it
  const state = rememberedOpen(`${parent.id}:${key}`, openAtFirst);
  let build: (() => void) | null = null;
  let built = false;
  const ensure = () => { if (!built && build && r.part.open) { built = true; build(); } };
  r.part.addEventListener('toggle', () => { state.remember(r.part.open); ensure(); });
  r.part.open = state.open;
  parent.append(r.part);
  return {
    ...r,
    /** what fills the body, on first opening */
    lazy(fn: () => void) { build = fn; ensure(); },
    open() { r.part.open = true; ensure(); },
  };
}

/** A section that folds, whose body `fn` builds when it first opens (may be async; a failure shows in that section
 * only). Closed the first time unless `openAtFirst`: what a tab is for is open, what the user folds stays folded. */
export function block(parent: HTMLElement, key: string, title: string, fn: Builder, no = '', openAtFirst = false, wait: Wait = 'text'): HTMLDetailsElement {
  const p = part(parent, key, no, title, openAtFirst);
  p.lazy(() => fill(p.body, fn, wait));
  return p.part;
}

/** A search box hiding the `items` (with a data-q text) not matching it, and those `keep` rejects; `onCount(visible)`
 * after each change. `refresh()` re-applies it (when `keep` changed). */
export function filterBox(items: readonly HTMLElement[], placeholder: string, onCount?: (visible: number) => void,
  keep: (item: HTMLElement) => boolean = () => true, hint?: string): { input: HTMLInputElement; refresh: () => void } {
  const { input } = tpl('filter', { input: HTMLInputElement }).refs;
  input.placeholder = placeholder;
  input.setAttribute('aria-label', placeholder);
  if (hint) input.title = hint; // what the placeholder is too short to say
  const refresh = () => {
    const q = input.value.toLowerCase();
    for (const li of items) li.hidden = !(li.dataset.q || '').includes(q) || !keep(li);
    onCount?.(items.filter((li) => !li.hidden).length);
  };
  input.addEventListener('input', refresh);
  return { input, refresh };
}

/** What a filter bar counts, as N_() literals: one, many, and some of many ("%s of %s fields"). */
export type Count = readonly [one: string, many: string, some: string];
export const FIELDS: Count = [N_('%s field'), N_('%s fields'), N_('%s of %s fields')];

/** A count's one wording (docs/UI.md → A tab's skeleton): "12 fields", or "3 of 12 fields" while some are filtered out. */
export const countOf = (shown: number, total: number, [one, many, some]: Count) =>
  shown === total ? plural(total, one, many) : _t(some, shown, total);
