// The search field (docs/UI.md → Components, Search field): every search, filter and lookup of the panel, one look and
// one behaviour, three kinds.
//   filter  filters the list in sight as you type (filterBar() puts one at the start of a view's filter bar)
//   find    asks the server on Enter (or its button, beside it); nothing happens while typing
//   pick    a combobox (ARIA APG): suggestions from a list or the server, ↑ ↓ Enter Esc, a click picks one
// The magnifier at its start, ✕ at its end while it holds text, "/" hinted while a filter or a find is empty. Esc closes
// the suggestions, else clears the text, else leaves the field, and goes no further (not the panel's Esc). Markup in
// components.tpl.html, styles in panel.css (Search field); what it decides without the page: search.logic.ts.
import { _t } from '../i18n/i18n.ts';
import { tpl } from './components.ts';
import { firstActive, hitPieces, stepActive, Typed } from './search.logic.ts';

const typed = new Typed();
/** Reload Data: every filter forgets what was typed in it. */
export const forgetSearches = () => typed.forget();

interface Common {
  /** what it is for, in one pattern per kind ("Filter fields", "Find a text on the page", "Search a user"): its name too */
  placeholder: string;
  /** what it matches ("Name, label or type"): its tooltip */
  hint: string;
  /** Esc on it empty goes on to what holds it (a popover closes) instead of leaving the field */
  escapes?: boolean;
}

/** A filter or a find. */
export interface TextSearch extends Common {
  kind?: 'filter' | 'find';
  /** a filter: its text kept while the panel is open ("record.fields"), back when the view is drawn again */
  key?: string;
  /** Enter: a filter's action on what it shows (View: inspect the field), a find's search */
  onEnter?: (q: string, e: KeyboardEvent) => void;
  /** after ✕ or Esc emptied it (a filter filters again by itself: its input event) */
  onClear?: () => void;
  /** held inside the field before its text (Apps: the filters as facets), and after ✕ (Apps: ▾ and its panel) */
  inside?: readonly Node[];
  end?: readonly Node[];
}

/** A pick: what it suggests and what a pick does. */
export interface PickSearch<T> extends Common {
  kind: 'pick';
  /** the suggestions for `q` (20 shown at most): a list's, or the server's when `server` */
  source: (q: string) => readonly T[] | Promise<readonly T[]>;
  /** the server answers: asked 250 ms after the last key, an older answer never replaces a newer one */
  server?: boolean;
  /** a suggestion's line: its name, a muted meta after it, the names Enter matches exactly (default: its name); `lead`
   * before the name (a person's initials), `tags` after it, `end` muted at the line's end */
  show: (item: T) => { name: string; meta?: string; names?: readonly string[]; lead?: Node; tags?: readonly Node[]; end?: string };
  onPick: (item: T) => void;
  /** the suggestions in the flow under the field, not over what follows (a popover's list: SearchField.list, placed by
   * the caller); they stay while the focus moves on */
  inline?: boolean;
  /** inline: what it lists while nothing is typed (Recent), under its caption */
  initial?: { label: string; items: () => readonly T[] };
}

export interface SearchField {
  root: HTMLElement;
  input: HTMLInputElement;
  /** writes `q` as if it was typed: the list filters, a filter keeps it */
  set(q: string): void;
  /** empties it, as ✕ does, the focus in it */
  clear(): void;
  /** an inline pick's suggestions (their caption and list), to place under the field */
  list?: HTMLElement;
}

let lists = 0;

export function searchField<T>(o: TextSearch | PickSearch<T>): SearchField {
  const r = tpl('search', { root: HTMLSpanElement, input: HTMLInputElement, key: HTMLElement, clear: HTMLButtonElement }).refs;
  const { root, input } = r;
  root.dataset.kind = o.kind ?? 'filter';
  input.placeholder = o.placeholder;
  input.setAttribute('aria-label', o.placeholder);
  input.dataset.tip = o.hint; // ui/tooltip.ts: over its text, gone once typing starts; not over the suggestions under it
  input.setAttribute('aria-description', o.hint);
  const text = o.kind === 'pick' ? null : o;
  if (text) {
    input.setAttribute('aria-keyshortcuts', '/'); // slashToSearch()
    input.before(...(text.inside ?? []));
    root.append(...(text.end ?? []));
    if (text.key) {
      const key = text.key;
      input.value = typed.get(key);
      input.addEventListener('input', () => typed.set(key, input.value));
    }
  } else r.key.remove();

  const set = (q: string) => {
    input.value = q;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const clear = () => {
    set('');
    text?.onClear?.();
    input.focus();
  };
  r.clear.addEventListener('mousedown', (e) => e.preventDefault()); // the focus stays in the text
  r.clear.addEventListener('click', clear);
  root.addEventListener('mousedown', (e) => { if (e.target === root) { e.preventDefault(); input.focus(); } }); // the magnifier, the edge
  const pick = o.kind === 'pick' ? combobox(o, root, input) : null;
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && text?.onEnter) { e.preventDefault(); text.onEnter(input.value, e); }
    if (e.key !== 'Escape' || e.defaultPrevented) return; // handled by what the field holds (Apps: its panel of filters)
    if (o.escapes && !input.value && !pick?.open()) return; // on to what holds it: a popover closes
    e.preventDefault();
    e.stopPropagation(); // the panel's Esc (leaving full screen) waits for an Esc on nothing
    if (pick?.close()) return;
    if (input.value) clear();
    else input.blur();
  });
  return { root, input, set, clear, ...(pick?.inline ? { list: pick.inline } : {}) };
}

/** A pick's suggestions (ARIA APG combobox, list autocomplete): open over what follows; the exact name typed, else the
 * first, is active; ↑ ↓ move (wrapping), Enter or a click picks, Tab and Esc close. → open(): whether it shows
 * suggestions it can close, close(): closes them, whether it did; inline: their caption and list, to place. */
function combobox<T>(o: PickSearch<T>, root: HTMLElement, input: HTMLInputElement) {
  const { list } = tpl('search-list', { list: HTMLUListElement }).refs;
  list.id = `search-list-${++lists}`;
  // inline: under the field in the flow, its caption over it (what is listed before typing); else over what follows
  const inline = o.inline ? tpl('search-inline', { root: HTMLDivElement, caption: HTMLDivElement }).refs : null;
  if (inline) {
    list.classList.add('inline');
    inline.caption.id = `${list.id}-caption`;
    inline.caption.textContent = o.initial?.label ?? '';
    inline.root.append(list);
  } else root.append(list);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  let items: readonly T[] = [];
  let options: HTMLLIElement[] = [];
  let active = -1;
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const show = (on: boolean) => {
    list.hidden = !on;
    input.setAttribute('aria-expanded', String(on));
    mark(active);
  };
  const mark = (i: number) => {
    active = i;
    options.forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    const li = options[i];
    if (!li || list.hidden) { input.removeAttribute('aria-activedescendant'); return; }
    input.setAttribute('aria-activedescendant', li.id);
    // kept in sight by hand: scrollIntoView could scroll the Odoo page around the panel
    if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight;
  };
  const hits = (value: string, q: string) => hitPieces(value, q).map(([piece, hit]) => {
    if (!hit) return piece;
    const { hit: b } = tpl('search-hit', { hit: HTMLElement }).refs;
    b.textContent = piece;
    return b;
  });
  const draw = (q: string, found: readonly T[], first = true) => {
    items = found.slice(0, 20);
    const lines = items.map(o.show);
    if (inline) {
      inline.caption.hidden = !!q;
      if (q) list.removeAttribute('aria-labelledby'); else list.setAttribute('aria-labelledby', inline.caption.id);
    }
    options = lines.map((line, i) => {
      const it = tpl('search-option', { item: HTMLLIElement, name: HTMLSpanElement, meta: HTMLSpanElement, end: HTMLSpanElement }).refs;
      it.item.id = `${list.id}-${i}`;
      it.name.append(...hits(line.name, q));
      if (line.lead) it.name.before(line.lead);
      it.name.after(...line.tags ?? []);
      if (line.meta) it.meta.append(...hits(line.meta, q)); else it.meta.remove();
      if (line.end) it.end.textContent = line.end; else it.end.remove();
      it.item.addEventListener('mousedown', (e) => { e.preventDefault(); choose(i); }); // before the field's blur closes the list
      return it.item;
    });
    if (options.length) list.replaceChildren(...options);
    else {
      const { item } = tpl('search-nothing', { item: HTMLLIElement }).refs;
      item.textContent = _t('No match for “%s”', q.trim());
      list.replaceChildren(item);
    }
    active = first ? firstActive(lines.map((l) => l.names ?? [l.name]), q) : -1;
    show(true);
  };
  const none = () => { items = []; options = []; list.replaceChildren(); show(false); };
  // inline, nothing typed: what it lists then (Recent), none active (↓ goes to the first); nothing: no list
  const initial = () => {
    const found = o.initial?.items() ?? [];
    if (inline) inline.caption.hidden = !found.length;
    if (found.length) draw('', found, false); else none();
  };
  const choose = (i: number) => {
    const item = items[i];
    if (item === undefined) return;
    seq++;
    input.value = ''; // a pick keeps no text
    items = [];
    options = [];
    list.replaceChildren();
    show(false);
    o.onPick(item);
    if (inline) initial();
  };
  const ask = async () => {
    const q = input.value.trim();
    const n = ++seq;
    if (!q) { if (inline) initial(); else none(); return; }
    const found = await Promise.resolve(o.source(q)).catch(() => [] as readonly T[]);
    if (n === seq && (inline || document.activeElement === input)) draw(q, found); // typed again meanwhile, or left (inline: they stay)
  };

  list.addEventListener('mousedown', (e) => e.preventDefault()); // its scrollbar keeps the focus in the field
  input.addEventListener('input', () => {
    clearTimeout(timer);
    if (!o.server || !input.value.trim()) { void ask(); return; }
    if (inline && !inline.caption.hidden) { inline.caption.hidden = true; none(); } // Recent goes at the first key: not picked by Enter while the server is asked
    timer = setTimeout(ask, 250);
  });
  input.addEventListener('focus', () => { if (options.length && input.value.trim()) show(true); });
  if (inline) initial(); // inline, the list stays: it is drawn now, and a blur doesn't hide it
  else input.addEventListener('blur', () => show(false));
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { if (options.length) show(true); else void ask(); return; }
      mark(stepActive(active, e.key === 'ArrowDown' ? 1 : -1, options.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!list.hidden) { choose(active); return; }
      const q = input.value.trim(); // not asked yet: a list's exact name is picked at once
      const found = q && !o.server ? o.source(q) : null;
      if (Array.isArray(found)) {
        const i = found.findIndex((item) => (o.show(item).names ?? [o.show(item).name]).some((n) => n.toLowerCase() === q.toLowerCase()));
        if (i >= 0) { items = found; choose(i); }
      }
    } else if (e.key === 'Tab' && !inline) show(false);
  });
  return {
    /** whether it has suggestions to close (inline: none, they are part of what holds them) */
    open: () => !inline && !list.hidden,
    close: () => { if (inline || list.hidden) return false; seq++; show(false); return true; },
    inline: inline?.root,
  };
}

/** "/" (no Ctrl, Alt or ⌘; not while typing in a field, a select or the Code editor) puts the focus in the first filter
 * or find in sight in `scope()` (the open tab), its text selected. Nothing when the tab has none. */
export function slashToSearch(scope: () => ParentNode): void {
  addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('input, textarea, select, [contenteditable]:not([contenteditable=false])')) return;
    const field = [...scope().querySelectorAll<HTMLInputElement>('input[aria-keyshortcuts="/"]')].find((i) => i.checkVisibility());
    if (!field) return;
    e.preventDefault();
    field.focus();
    field.select();
  });
}
