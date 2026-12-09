// Tables of the panel (Security, Translations…): a first column naming each row, then narrow columns of symbols —
// ✓ allowed / matches, ✗ refused / no match, · does not apply, ? unknown, +✓ brought by something being tried — or,
// `wide`, columns of text. Rows group under section titles (folding when asked), open a detail below them, and filter.
// Every symbol explains itself on hover (tooltip.ts). Markup: components.tpl.html (matrix, mx-*, sym).
import { N_, _t } from '../i18n/i18n.ts';
import { breakable, errBox, loading, marks, tpl } from './components.ts';
import { WIDE, barsOver, closePane, openIn, opensOn, reveal, setPane, whenFlips } from './lists.ts';
import { tip } from './tooltip.ts';

/** true / false / null: could not be told. */
export type Tri = boolean | null;

/** A cell: a result (✓ ✗ · ?) with a second user's beside it, `plus` when a tried group brings it; or text, or a node. */
export type Cell = { v: Tri | 'na'; b?: Tri | 'na'; plus?: boolean; /** what it means here, on hover */ title?: string; titleB?: string } | string | Node;
export interface MxRow {
  label: (Node | string)[];
  /** before the name, in a slot of their own (a user's relation to the row's group): its second line starts under it */
  marks?: Node[];
  sub?: string;
  cells: Cell[];
  /** off: doesn't apply to the user (muted); sum: the line concluding a section; result: the answer */
  kind?: 'off' | 'sum' | 'result';
  /** built under the row on its first click */
  detail?: () => Node | Promise<Node>;
  /** the text a filter finds it by */
  q?: string;
  /** what a filter can keep it by (filterMatrix's `keep`) */
  tags?: string[];
  /** its detail open from the start: `true` when the user chose it (it stays open when the tab is drawn again, and
   * replaces the list on the narrow panel), 'default' when it is only there to fill the pane (wide panel) */
  open?: boolean | 'default';
  /** called when the user opens this row's detail in the pane (true) or leaves it (false) */
  choose?: (on: boolean) => void;
  /** found again by it: tr[data-id] */
  id?: string;
}
export interface MxSection { title?: string; note?: string; rows: MxRow[]; /** set: the section folds by its title */ folded?: boolean }

const SYMBOL = (v: Tri | 'na') => (v === true ? '✓' : v === false ? '✗' : v === 'na' ? '·' : '?');
const CLASS = (v: Tri | 'na') => (v === true ? 'yes' : v === false ? 'no' : v === 'na' ? 'na' : 'unk');

const SYMBOL_TIP = { yes: N_('Allowed / matches'), no: N_('Refused / doesn\'t match'), na: N_('Does not apply'), unk: N_('Unknown: could not be checked') } as const;

/** ✓ ✗ · ? (+✓: brought by a tried group), its meaning on hover (`text`: a more precise one). */
export function symbol(v: Tri | 'na', plus = false, text = ''): HTMLSpanElement {
  const { sym: s } = tpl('sym', { sym: HTMLSpanElement }).refs;
  s.className = `sym ${CLASS(v)}${plus ? ' plus' : ''}`;
  s.append(...marks(`${plus && v === true ? '+' : ''}${SYMBOL(v)}`));
  return tip(s, text || (plus && v === true ? _t('Added by the groups being tried') : _t(SYMBOL_TIP[CLASS(v)])));
}

function fillCell(td: HTMLTableCellElement, c: Cell) {
  if (typeof c === 'string') { td.textContent = c; return; }
  if (c instanceof Node) { td.append(c); td.classList.add('act'); return; }
  td.append(symbol(c.v, c.plus, c.title));
  if (c.b !== undefined) { td.append(symbol(c.b, false, c.titleB)); td.classList.add('two'); if (c.b !== c.v) td.classList.add('diff'); }
}

/**
 * A table: `heads` name the columns after the first; `sections` group the rows under a title line (folding by it when
 * asked). `focus`: a column to underline (the operation an error named). A row with a detail opens it below on click.
 * With a `pane` (lists.ts → tablePane) it opens there instead: beside the table, or in its place when narrow.
 * `numeric`: the indexes (in `heads`) of the columns of numbers, aligned to the end, head and cells alike.
 */
export function matrix(first: string, heads: readonly string[], sections: readonly MxSection[], focus = -1, wide = false,
  /** a pane for the row's detail (one at a time) instead of under the row */
  pane?: HTMLElement, numeric: readonly number[] = []): HTMLTableElement {
  const t = tpl('matrix', { head: HTMLTableRowElement, first: HTMLTableCellElement }).refs;
  const table = t.head.closest('table')!;
  if (wide) table.classList.add('wide'); // text in the columns: they share the width, left aligned
  table.style.setProperty('--mx-n', String(heads.length)); // its tracks' width, when it has them (panel.css: .tracks)
  t.first.textContent = first;
  heads.forEach((h, i) => {
    const { cell } = tpl('mx-th', { cell: HTMLTableCellElement }).refs;
    cell.textContent = h;
    if (i === focus) cell.classList.add('focus');
    if (numeric.includes(i)) cell.classList.add('n');
    t.head.append(cell);
  });
  const span = heads.length + 1;
  for (const s of sections) {
    const sec = tpl('mx-section', { body: HTMLTableSectionElement, row: HTMLTableRowElement, title: HTMLTableCellElement, text: HTMLSpanElement, note: HTMLSpanElement }).refs;
    if (s.title) {
      sec.title.colSpan = span;
      sec.text.textContent = s.title;
      sec.note.textContent = s.note ?? '';
      if (s.folded !== undefined) {
        sec.body.classList.add('foldable');
        sec.body.classList.toggle('folded', s.folded);
        sec.row.addEventListener('click', () => sec.body.classList.toggle('folded'));
      }
    } else sec.row.remove();
    for (const r of s.rows) sec.body.append(...row(r, span, focus, table, pane, numeric));
    table.append(sec.body);
  }
  stickHead(table);
  return table;
}

/** The column names stay in sight while the table scrolls by: under the sticky bars above the table if there are (a
 * filter bar, Apps' search bar, a section's title line), else at the top (panel.css: --mx-sticky-top; --mx-head-h for
 * the section titles sticking under them). Measured once the table is laid out, again whenever a bar changes height (it
 * wraps) or the tab's height changes (the sub-nav moved up into the header line or back). */
function stickHead(table: HTMLTableElement) {
  const bars = new Set<Element>();
  let tab: Element | null = null;
  const ro = new ResizeObserver(() => {
    if (!table.isConnected) return;
    // the bars looked for at each measure, as stickUnder's (lists.ts); their real heights (not offsetHeight, rounded),
    // 1px under them: no sliver of the rows between the two at any zoom
    const top = Math.max(0, barsOver(table, (bar) => { if (!bars.has(bar)) { bars.add(bar); ro.observe(bar); } }) - 1);
    if (!tab && (tab = table.closest('.tab'))) ro.observe(tab);
    table.style.setProperty('--mx-sticky-top', `${top}px`);
    table.style.setProperty('--mx-head-h', `${table.tHead?.offsetHeight ?? 0}px`);
  });
  ro.observe(table);
}

function row(r: MxRow, span: number, focus: number, table: HTMLTableElement, pane: HTMLElement | undefined, numeric: readonly number[]): HTMLTableRowElement[] {
  const x = tpl('mx-row', { row: HTMLTableRowElement, marks: HTMLSpanElement, main: HTMLDivElement, sub: HTMLDivElement }).refs;
  if (r.marks?.length) x.marks.append(...r.marks);
  else x.marks.remove();
  x.main.append(...r.label);
  if (r.sub) x.sub.append(...breakable(r.sub)); // often an identifier (a field, a technical name): it wraps after a _ or a .
  else x.sub.remove();
  if (r.kind) x.row.classList.add(r.kind);
  if (r.q) x.row.dataset.q = r.q.toLowerCase();
  if (r.id) x.row.dataset.id = r.id;
  if (r.tags?.length) x.row.dataset.tags = r.tags.join(' ');
  r.cells.forEach((c, i) => {
    const { cell } = tpl('mx-cell', { cell: HTMLTableCellElement }).refs;
    fillCell(cell, c);
    if (i === focus) cell.classList.add('focus');
    if (numeric.includes(i)) cell.classList.add('n');
    x.row.append(cell);
  });
  if (!r.detail) return [x.row];
  const build = r.detail;
  x.row.classList.add('opens');
  x.row.tabIndex = 0;
  x.row.setAttribute('aria-expanded', 'false');
  let d: HTMLTableRowElement | null = null;
  const toggle = (user = true, scroll = user) => {
    if (pane) { // master / detail: the row selected, its detail in the pane
      const own = x.row.classList.contains('selected');
      for (const o of table.querySelectorAll('tr.selected')) { o.classList.remove('selected'); o.setAttribute('aria-expanded', 'false'); }
      if (!opensOn(pane, own)) { r.choose?.(false); closePane(pane); return; }
      x.row.classList.add('selected');
      x.row.setAttribute('aria-expanded', 'true');
      const back = () => { x.row.classList.remove('selected'); x.row.setAttribute('aria-expanded', 'false'); r.choose?.(false); closePane(pane); };
      openIn(pane, loading(), x.row, back, user, scroll);
      if (user) r.choose?.(true);
      const show = (n: Node) => { if (!x.row.classList.contains('selected')) return; setPane(pane, n, x.main.textContent ?? ''); if (user) reveal(pane); };
      Promise.resolve().then(build).then(show, (e: unknown) => show(errBox(e)));
      return;
    }
    if (!d) {
      const dt = tpl('mx-detail', { row: HTMLTableRowElement, cell: HTMLTableCellElement }).refs;
      dt.cell.colSpan = span;
      dt.cell.append(loading());
      Promise.resolve().then(build).then((n) => dt.cell.replaceChildren(n), (e: unknown) => dt.cell.replaceChildren(errBox(e)));
      d = dt.row;
      x.row.after(d);
    } else d.hidden = !d.hidden;
    x.row.classList.toggle('open', !d.hidden);
    x.row.setAttribute('aria-expanded', String(!d.hidden));
  };
  x.row.addEventListener('click', (e) => { if (!(e.target as Element).closest('button, a, input, label')) toggle(); });
  x.row.addEventListener('keydown', (e) => { if (e.target === x.row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
  if (r.open === true) queueMicrotask(() => toggle(true, false)); // once the row is in its table
  else if (r.open && pane) { // only there to fill the pane: wide, not narrow (where it would replace the list)
    queueMicrotask(() => { if (WIDE.matches) toggle(false); });
    whenFlips(table, WIDE.matches, () => WIDE.matches, (wide) => { if (wide && !table.querySelector('tr.selected')) toggle(false); });
  }
  return [x.row];
}

/** Hides the rows (with a data-q) not matching `q` or `keep`, and the sections left empty; → the rows shown. */
export function filterMatrix(table: HTMLTableElement, q: string, keep: (row: HTMLTableRowElement) => boolean = () => true): number {
  const needle = q.trim().toLowerCase();
  let shown = 0;
  for (const body of table.tBodies) {
    const rows = [...body.querySelectorAll<HTMLTableRowElement>('tr[data-q]')];
    if (!rows.length) continue;
    let any = false;
    for (const r of rows) {
      const ok = r.dataset.q!.includes(needle) && keep(r);
      r.hidden = !ok;
      const next = r.nextElementSibling;
      if (!ok && next instanceof HTMLTableRowElement && next.classList.contains('mx-detail')) next.hidden = true;
      if (ok) { any = true; shown++; }
    }
    body.hidden = !any;
    if (needle && any) body.classList.remove('folded');
  }
  return shown;
}
