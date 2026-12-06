// Code tab: a run's result, each value shown as what it is. Recordsets as their records (id ↗, name); rows of a model
// (a read, a search_read) as a table typed by the model's fields (fields_get): many2one as a link, selection as its
// label, numbers right aligned in the user's locale, dates and datetimes (UTC on the server) in the user's time zone,
// booleans as ✓ ✗, html as its text; rows without a model typed by their values; a number, a text, a date shown big
// with their kind; a dict as key → typed value; anything else as a JSON tree; or the value's JSON. Tables copy as CSV,
// Markdown, JSON or download as CSV. A panel of tabs: Result (the value, or the error: its line, the server traceback),
// Output (the prints), Calls (made by JavaScript); a summary line over them.
import { N_, plural, _t } from '../../i18n/i18n.ts';
import { fieldsOf } from '../../odoo/reads.ts';
import { call } from '../../odoo/rpc.ts';
import type { FieldInfo, FieldsGet } from '../../odoo/models.ts';
import { copyText, errBox, icon, marks, pill, pre } from '../../ui/components.ts';
import { menu, menuButton } from '../../ui/menu.ts';
import { codeView } from '../../ui/editor.ts';
import { jsonTokens } from '../../ui/json.ts';
import { jsonView } from '../../ui/json-view.ts';
import { tip } from '../../ui/tooltip.ts';
import type { RunResult } from './code.injected.ts';
import {
  callStats, columnType, columnsOf, shownType, isRecordset, jsonToRead, kindOf, summaryFit, toCsv, toJson, toMarkdown, type ColumnType, type Lang, type RecordsetValue,
} from './code.logic.ts';
import { box, button, link, row, text, tpl } from './code.ui.ts';
import { facts, segmented, subnav } from '../../ui/parts.ts';

export const MAX_ROWS = 500;

/** What formatting needs: where records open, the user's language and time zone. */
export interface Fmt { origin: string; lang: string; tz: string }

const locale = (f: Fmt) => f.lang.replace('_', '-');
const num = (f: Fmt, v: number, digits?: number) => new Intl.NumberFormat(locale(f), digits === undefined ? {} : { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
function dateText(f: Fmt, iso: string, withTime: boolean): string {
  try {
    if (!withTime) return new Intl.DateTimeFormat(locale(f), { dateStyle: 'medium' }).format(new Date(`${iso}T00:00:00`));
    const utc = new Date(`${iso.replace(' ', 'T').slice(0, 19)}Z`); // the server stores datetimes in UTC
    return new Intl.DateTimeFormat(locale(f), { dateStyle: 'medium', timeStyle: 'medium', timeZone: f.tz || undefined }).format(utc);
  } catch { return iso; }
}
const recordUrl = (f: Fmt, model: string, id: number) => `${f.origin}/odoo/${model}/${id}`;
const empty = () => text('—', 'muted');

/** A cell, typed by its field when the model is known, else by its column's guessed type. */
function cell(v: unknown, f: Fmt, type: ColumnType, field?: FieldInfo): Node {
  const ftype = field?.type;
  if (v === null || v === undefined || (v === false && ftype !== 'boolean' && type !== 'boolean')) return empty();
  if (ftype === 'boolean' || type === 'boolean' || typeof v === 'boolean') return v ? text('✓', 'sym yes', _t('true')) : text('✗', 'sym no', _t('false'));
  if (Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && typeof v[1] === 'string') { // many2one [id, name]
    const model = field?.relation;
    return model ? link(v[1], recordUrl(f, model, v[0] as number), `${model} #${v[0]}`) : row(text(v[1]), text(` #${v[0]}`, 'muted'));
  }
  if (Array.isArray(v) && v.every((x) => Number.isInteger(x))) { // x2many ids
    if (!v.length) return empty();
    return text(plural(v.length, N_('%s record'), N_('%s records')), 'chip-text', `${field?.relation ?? ''} ${v.slice(0, 50).join(', ')}${v.length > 50 ? '…' : ''}`.trim());
  }
  if (isRecordset(v)) return recordsetChip(v, f);
  if (typeof v === 'object' && v && '$date' in v) return text(dateText(f, String((v as { $date: string }).$date), false), '', String((v as { $date: string }).$date));
  if (typeof v === 'object' && v && '$datetime' in v) { const iso = String((v as { $datetime: string }).$datetime); return text(dateText(f, iso, true), '', `${iso} UTC`); }
  if (typeof v === 'number') {
    const digits = ftype === 'monetary' ? 2 : ftype === 'integer' || type === 'integer' || type === 'id' ? 0 : undefined;
    return text(type === 'id' ? String(v) : num(f, v, digits), 'num');
  }
  if (typeof v === 'string') {
    if (ftype === 'selection' && field?.selection) { const label = field.selection.find(([k]) => k === v)?.[1]; return text(label ?? v, '', v); }
    if (ftype === 'date' || (!ftype && type === 'date')) return text(dateText(f, v, false), '', v);
    if (ftype === 'datetime' || (!ftype && type === 'datetime')) return text(dateText(f, v, true), '', `${v} UTC`);
    if (ftype === 'html') { const t = v.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); return clipped(t); }
    if (ftype === 'binary') return text(_t('binary · %s', sizeText(v.length * 0.75)), 'muted');
    return clipped(v);
  }
  if (typeof v === 'object' && v && '$repr' in v) return text(String((v as { $repr: string }).$repr), 'mono');
  return jsonView(v, 0);
}

function clipped(s: string, max = 160): HTMLSpanElement {
  const t = text(s.length > max ? `${s.slice(0, max)}…` : s);
  if (s.length > max) tip(t, s.slice(0, 1500));
  return t;
}
const sizeText = (bytes: number) => (bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : bytes > 1e3 ? `${Math.round(bytes / 1e3)} kB` : `${Math.round(bytes)} B`);

function recordsetChip(v: RecordsetValue, f: Fmt): Node {
  const n = v.count ?? v.ids.length;
  if (v.ids.some((id) => id <= 0)) return text(`${v.$recordset}(${v.ids.join(', ')})`, 'mono', _t('Not created: in a dry run, create() returns a fake id'));
  if (n === 1) return link(v.names?.[0] ?? `${v.$recordset}(${v.ids[0]})`, recordUrl(f, v.$recordset, v.ids[0]!), `${v.$recordset} #${v.ids[0]}`);
  return text(`${v.$recordset}(${v.ids.slice(0, 8).join(', ')}${n > 8 ? ', …' : ''})`, 'mono', plural(n, N_('%s record'), N_('%s records')));
}

const TYPE_LABEL: Record<ColumnType, string> = {
  id: 'id', many2one: 'many2one', ids: 'ids', boolean: 'bool', integer: 'int', float: 'float', date: 'date', datetime: 'datetime',
  recordset: 'records', text: 'text', json: 'json', empty: '',
};

/** Rows as a table: typed by `fields` (a model's) when given, else by their values. */
function table(rows: readonly Record<string, unknown>[], f: Fmt, fields: FieldsGet | null): HTMLElement {
  const cols = columnsOf(rows);
  const types = new Map(cols.map((c) => [c, columnType(c, rows.map((r) => r[c]))]));
  const t = tpl('table', { table: HTMLTableElement, head: HTMLTableRowElement, body: HTMLTableSectionElement }).refs;
  for (const c of cols) {
    const h = tpl('th', { cell: HTMLTableCellElement, name: HTMLSpanElement, type: HTMLSpanElement }).refs;
    const fi = fields?.[c];
    h.name.textContent = fi?.string && fi.string !== c ? fi.string : c;
    const type = c === 'id' ? 'id' : fi ? fi.type : TYPE_LABEL[types.get(c)!];
    h.type.textContent = shownType(type, c, h.name.textContent); // its type when it says more than its name
    tip(h.cell, fi ? `${c} · ${fi.type}${fi.relation ? ` → ${fi.relation}` : ''}` : c);
    if (isNumeric(fi?.type, types.get(c)!, c)) h.cell.classList.add('num');
    t.head.append(h.cell);
  }
  for (const r of rows.slice(0, MAX_ROWS)) {
    const tr = tpl('tr', { row: HTMLTableRowElement }).refs.row;
    for (const c of cols) {
      const td = tpl('td', { cell: HTMLTableCellElement }).refs.cell;
      const fi = fields?.[c];
      if (c === 'id' && fields && typeof r.id === 'number' && r.id > 0) td.append(link(String(r.id), recordUrl(f, fieldsModel(fields) ?? '', r.id)));
      else td.append(cell(r[c], f, types.get(c)!, fi));
      if (isNumeric(fi?.type, types.get(c)!, c)) td.classList.add('num');
      tr.append(td);
    }
    t.body.append(tr);
  }
  return t.table.parentElement!;
}
/** A column of numbers, aligned to the end: not `id`, an identifier (a link to its record) at the start, as in History. */
const isNumeric = (ftype: string | undefined, type: ColumnType, col = '') => col !== 'id' && (['integer', 'float', 'monetary'].includes(ftype ?? '') || type === 'integer' || type === 'float');
const MODEL_OF = new WeakMap<FieldsGet, string>();
const fieldsModel = (fields: FieldsGet) => MODEL_OF.get(fields);
async function modelFields(model: string): Promise<FieldsGet | null> {
  const fg = await fieldsOf(model).catch(() => null);
  if (fg) MODEL_OF.set(fg, model);
  return fg;
}

/** How a value is shown: typed (a table…) or its JSON; kept from one run to the next. */
let showAs: 'value' | 'json' = 'value';

/** The value's tools, at the end of the summary line: Table (or Value) | JSON, Copy ▾ (CSV, Markdown, JSON: what the
 * value is), the download of the CSV. `rows`: the rows its table shows, if it is one. */
function valueTools(value: unknown, typed: HTMLElement, json: HTMLElement, rows: readonly Record<string, unknown>[] | null): HTMLElement[] {
  const show = (as: typeof showAs) => { showAs = as; typed.hidden = as === 'json'; json.hidden = as !== 'json'; };
  show(showAs);
  const seg = segmented<typeof showAs>([['value', rows ? _t('Table') : _t('Value')], ['json', 'JSON']], showAs, show);
  seg.setAttribute('aria-label', _t('Show as'));
  const copy = button('', () => {}, 'chip', rows ? _t('Copy as CSV, Markdown or JSON') : _t('Copy JSON'));
  copy.append(icon('copy'), icon('chevron-down')); // icon only: the tooltip and the name say what it copies
  const copied = (make: () => string) => () => { void copyText(make()).then(() => { copy.classList.add('copied'); setTimeout(() => copy.classList.remove('copied'), 1000); }); };
  const list = menu(_t('Copy'));
  menuButton(copy, list, () => [
    ...(rows ? [{ label: 'CSV', pick: copied(() => toCsv(rows)) }, { label: 'Markdown', pick: copied(() => toMarkdown(rows)) }] : []),
    { label: 'JSON', pick: copied(() => toJson(value)) },
  ]);
  const tools: HTMLElement[] = [seg, copy, list];
  if (rows) {
    const download = button('', () => {
      const url = URL.createObjectURL(new Blob([`\uFEFF${toCsv(rows)}`], { type: 'text/csv;charset=utf-8' }));
      const a = link('', url);
      a.download = `odoo-debug-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'chip', _t('Download CSV'));
    download.dataset.icon = 'download';
    download.classList.add('icon');
    download.setAttribute('aria-label', _t('Download CSV'));
    tools.push(download);
  }
  return tools;
}

/** A value shown as what it is (see the header): its body, what it is in a few words (`what`: "3 records", its model),
 * its tools (valueTools). */
export interface ValueView { body: HTMLElement; what: string; model: string; tools: HTMLElement[] }

export async function valueView(v: unknown, f: Fmt, snapshot = false): Promise<ValueView> {
  const r = tpl('value-box', { box: HTMLDivElement, body: HTMLDivElement }).refs;
  const kind = kindOf(v);
  let what = '';
  let model = '';
  let rows: Record<string, unknown>[] | null = null;
  if (kind === 'recordset') {
    const rs = v as RecordsetValue;
    const n = rs.count ?? rs.ids.length;
    let names = rs.names;
    if (!snapshot && !names && rs.ids.length) names = (await call<{ id: number; display_name: string }[]>(rs.$recordset, 'read', [rs.ids.slice(0, MAX_ROWS), ['display_name']]).catch(() => []))
      .map((x) => x.display_name);
    const shown = rs.ids.slice(0, MAX_ROWS).map((id, i) => ({ id, display_name: names?.[i] ?? '' }));
    what = plural(n, N_('%s record'), N_('%s records'));
    model = rs.$recordset;
    const fields = snapshot ? null : await modelFields(rs.$recordset);
    if (shown.length) { r.body.append(table(shown, f, fields)); rows = shown; }
    if (n > shown.length) r.body.append(text(_t('… and %s more', n - shown.length), 'muted'));
  } else if (kind === 'rows' || kind === 'table') {
    model = kind === 'rows' ? (v as { $rows: string }).$rows : '';
    rows = kind === 'rows' ? (v as { rows: Record<string, unknown>[] }).rows : (v as Record<string, unknown>[]);
    what = rows.length > MAX_ROWS ? _t('%s rows (first %s shown)', rows.length, MAX_ROWS) : plural(rows.length, N_('%s row'), N_('%s rows'));
    r.body.append(table(rows, f, model && !snapshot ? await modelFields(model) : null));
  } else if (kind === 'number' || kind === 'string' || kind === 'boolean' || kind === 'null' || kind === 'date' || kind === 'datetime') {
    r.body.append(big(v, kind, f));
  } else if (kind === 'list') {
    const list = v as unknown[];
    what = plural(list.length, N_('%s item'), N_('%s items'));
    const scalars = list.every((x) => x === null || ['string', 'number', 'boolean'].includes(typeof x));
    if (scalars && list.length) {
      rows = list.map((x) => ({ value: x }));
      r.body.append(table(rows, f, null));
    } else r.body.append(jsonView(v, 2));
  } else if (kind === 'dict') {
    const obj = v as Record<string, unknown>;
    what = plural(Object.keys(obj).length, N_('%s key'), N_('%s keys'));
    const { list, fact } = facts('value-facts');
    for (const [k, x] of Object.entries(obj)) {
      const xk = kindOf(x);
      fact(k, xk === 'dict' || xk === 'list' || xk === 'table' || xk === 'rows' ? jsonView(x, 1) : cell(x, f, columnType(k, [x])));
    }
    r.body.append(list);
  } else if (kind === 'bytes') {
    r.body.append(big(_t('%s bytes', (v as { $bytes: number }).$bytes), 'bytes', f));
  } else {
    r.body.append(pre(String((v as { $repr?: string }).$repr ?? JSON.stringify(v))));
  }
  const json = jsonCode(v);
  r.box.append(json);
  return { body: r.box, what, model, tools: valueTools(v, r.body, json, rows) };
}

/** The value's JSON as code to read (ui/editor.ts → codeView): numbered, coloured as the editor colours code (a key as
 * a property), its indent guides, its arrays and objects folding; painted PAGE lines at a time as the pane scrolls
 * down, so a big value opens at once. */
const jsonCode = (v: unknown) => codeView(jsonToRead(v), 'JSON', (t) => jsonTokens(t).map(([type, s]) => [type === 'fn' ? 'prop' : type, s] as const), null, { page: PAGE, fold: true });
const PAGE = 400;

/** A single value, big, with its kind under it. */
function big(v: unknown, kind: string, f: Fmt): HTMLElement {
  const r = tpl('big', { box: HTMLDivElement, value: HTMLSpanElement, kind: HTMLSpanElement }).refs;
  if (kind === 'number') { r.value.textContent = num(f, v as number); r.kind.textContent = Number.isInteger(v) ? 'int' : 'float'; }
  else if (kind === 'boolean') { r.value.append(...marks(v ? '✓ true' : '✗ false')); r.value.className = v ? 'sym yes' : 'sym no'; r.kind.textContent = 'bool'; }
  else if (kind === 'null') { r.value.textContent = 'null'; r.value.className = 'muted'; r.kind.textContent = _t('nothing'); }
  else if (kind === 'date') { const iso = (v as { $date: string }).$date; r.value.textContent = dateText(f, iso, false); r.kind.textContent = `date · ${iso}`; }
  else if (kind === 'datetime') { const iso = (v as { $datetime: string }).$datetime; r.value.textContent = dateText(f, iso, true); r.kind.textContent = `datetime · ${iso} UTC`; }
  else if (kind === 'string') {
    const s = v as string;
    if (s.includes('\n') || s.length > 120) { const { text: t } = tpl('text-block', { text: HTMLPreElement }).refs; t.textContent = s; r.value.append(t); }
    else r.value.textContent = s;
    r.kind.textContent = _t('text · %s characters', s.length);
  } else { r.value.textContent = String(v); r.kind.textContent = kind; }
  return r.box;
}

/** One print(…) line: its values side by side, each as what it is (a text as it is, like Python's print). */
function printLine(values: readonly unknown[], f: Fmt): HTMLElement {
  const { line } = tpl('print-line', { line: HTMLDivElement }).refs;
  for (const [i, v] of values.entries()) {
    if (i) line.append(' ');
    const k = kindOf(v);
    line.append(typeof v === 'string' ? text(v) : k === 'dict' || k === 'list' || k === 'table' || k === 'rows' ? jsonView(v, 0) : cell(v, f, columnType('', [v])));
  }
  return line;
}

export interface ResultOptions { lang: Lang; refreshed?: { ok: true } | { error: string } | null; goToLine?(line: number): void; snapshot?: boolean }

type View = 'result' | 'output' | 'calls';

/** The row's layout from what it holds (panel.css `[data-fit]`): measured by the parts' own widths, which the layout does
 * not change, so it never flips back and forth; again whenever the row's width does, and when a tab shows or hides the tools. */
function fitSummary(summary: HTMLElement, nav: HTMLElement, sums: HTMLElement, tools?: HTMLElement): () => void {
  const fit = () => {
    if (!summary.isConnected) return;
    const w = (e: Element) => (e as HTMLElement).offsetWidth;
    const style = getComputedStyle(summary);
    const room = summary.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd);
    const tabs = [...nav.children].reduce((n, b) => n + w(b), 0) + 16 * (nav.childElementCount - 1) + 4;
    const facts = [...sums.children].reduce((n, b) => n + w(b), 0) + parseFloat(getComputedStyle(sums).columnGap) * (sums.childElementCount - 1);
    summary.dataset.fit = summaryFit(tabs, facts, tools && !tools.hidden ? w(tools) : 0, room);
  };
  summary.dataset.fit = 'line';
  new ResizeObserver(fit).observe(summary); // fires when it is first shown too, before it is painted
  return fit;
}

/** The whole result of a run, as a panel: one line of its tabs (Result; Output when it printed; Calls when it called the
 * server, in JavaScript), its summary (✓ what came back · how long · what became of its writes) and the value's tools at
 * its end, then the tab open. */
export async function resultView(r: RunResult, f: Fmt, o: ResultOptions): Promise<HTMLElement> {
  const stats = callStats(r.calls);
  const t = tpl('result', { root: HTMLDivElement, summary: HTMLDivElement, facts: HTMLDivElement, sums: HTMLDivElement, value: HTMLDivElement, prints: HTMLDivElement, calls: HTMLDivElement }).refs;
  const sum = (value: string, cls = '', hint = '') => { const s = text(value, `sum${cls ? ` ${cls}` : ''}`, hint); t.sums.append(s); return s; };
  let value: ValueView | null = null;
  if (!r.ok && r.error) t.value.append(errorView(r, o));
  else if (r.hasValue) { value = await valueView(r.value, f, o.snapshot); t.value.append(value.body); }
  else t.value.append(text(_t('No return value: end with return … to see one.'), 'muted'));
  if (r.ok) sum(value?.what || _t('ok'), 'ok').dataset.icon = 'check';
  else sum(_t('error'), 'err').dataset.icon = 'error';
  if (value?.model) sum(value.model, 'mono');
  sum(_t('%s ms', r.ms));
  if (r.mode === 'read') sum(_t('read-only'));
  else if (r.mode === 'dry') { if (o.lang === 'js') sum(_t('dry run')); } // Python's rollback is not said: the run's mode says it
  else if (o.lang === 'js') sum(_t('writes committed'));
  else if (r.ok) sum(_t('saved')); // failed: the error's box says nothing was saved
  if (o.lang === 'js') sum(plural(stats.total, N_('%s call'), N_('%s calls')));
  if (stats.held) sum(_t('%s writes not sent', stats.held), '', _t('Dry run: the writes below were not sent; later reads show the old values.'));
  else if (stats.writes) sum(plural(stats.writes, N_('%s write call'), N_('%s write calls')));
  if (o.refreshed) sum('ok' in o.refreshed ? _t('page refreshed') : _t('page not refreshed'), '', 'ok' in o.refreshed ? '' : _t(o.refreshed.error));
  const tools = row(...value?.tools ?? []);
  tools.classList.add('value-tools');
  if (value) t.facts.append(tools);
  for (const line of r.out) t.prints.append(printLine(line, f));
  t.calls.append(...callList(r.calls));
  // the tabs: Output and Calls only when there is something in them, a count beside each
  const views: [View, string][] = [['result', _t('Result')]];
  if (r.out.length) views.push(['output', _t('Output')]);
  if (r.calls.length) views.push(['calls', _t('Calls')]);
  let refit = () => {};
  const open = (v: View) => { t.value.hidden = v !== 'result'; t.prints.hidden = v !== 'output'; t.calls.hidden = v !== 'calls'; tools.hidden = v !== 'result'; refit(); };
  const first: View = r.ok && !r.hasValue && r.out.length ? 'output' : 'result'; // nothing returned: what it printed
  const nav = subnav(views, first, open);
  nav.classList.add('ide-ptabs'); // a sub-nav, in the result's line
  nav.setAttribute('aria-label', _t('Result'));
  const counts: Record<View, number> = { result: 0, output: r.out.length, calls: r.calls.length };
  views.forEach(([v], i) => { if (counts[v]) nav.children[i]!.append(pill(String(counts[v]))); });
  open(first);
  t.summary.prepend(nav); // the tabs and the summary: one line
  refit = fitSummary(t.summary, nav, t.sums, value ? tools : undefined);
  refit();
  return t.root;
}

/** A run with no value to show (it failed before giving one, or its value was not kept), as a result's panel all the
 * same: the tab Result, a summary line (✓ ok or ✗ error, then `facts`: how long, how it ran), then `body`. */
export function plainView(ok: boolean, facts: readonly string[], body: readonly Node[]): HTMLElement {
  const t = tpl('result', { root: HTMLDivElement, summary: HTMLDivElement, facts: HTMLDivElement, sums: HTMLDivElement, value: HTMLDivElement, prints: HTMLDivElement, calls: HTMLDivElement }).refs;
  const nav = subnav<View>([['result', _t('Result')]], 'result', () => {});
  nav.classList.add('ide-ptabs'); // a sub-nav, in the result's line
  nav.setAttribute('aria-label', _t('Result'));
  const head = text(ok ? _t('ok') : _t('error'), ok ? 'sum ok' : 'sum err');
  head.dataset.icon = ok ? 'check' : 'error';
  t.sums.append(head, ...facts.map((f) => text(f, 'sum')));
  t.value.append(...body);
  t.prints.hidden = t.calls.hidden = true;
  t.summary.prepend(nav); // the tabs and the summary: one line
  fitSummary(t.summary, nav, t.sums)();
  return t.root;
}

/** What failed before a run could give a result (the screen changed, the server refused…), as a result's panel. */
export const failureView = (e: unknown): HTMLElement => plainView(false, [], [errBox(e)]);

function errorView(r: RunResult, o: ResultOptions): HTMLElement {
  const e = r.error!;
  const message = e.msgid ? _t(e.msgid, ...e.args) : e.message;
  const alert = errBox({ message: `${e.type ? `${e.type.split('.').pop()}: ` : ''}${message}`, traceback: e.traceback || undefined });
  // the line it names: a click selects it in the editor while the editor holds the code that ran
  if (e.line) alert.firstElementChild!.after(o.goToLine ? button(_t('Line %s', e.line), () => o.goToLine!(e.line!), 'chip', _t('Go to Line')) : text(_t('Line %s', e.line), 'muted'));
  const out = box(alert);
  if (e.name === 'EvalError') out.append(text(_t('Blocked by this page\'s Content-Security-Policy: check script-src on the proxy in front of Odoo.'), 'muted'));
  if (o.lang === 'python' && r.mode === 'write') out.append(text(_t('Nothing was saved: the error rolled back all changes.'), 'muted'));
  return out;
}

function callList(calls: RunResult['calls']): HTMLElement[] {
  return calls.map((c) => {
    const l = row(text(`${c.model}.${c.method}`, 'name grow'), c.dry ? pill(_t('not sent'), 'info') : c.write ? pill(_t('write'), 'med') : null,
      c.error ? pill(_t('error'), 'err') : null, text(_t('%s ms', c.ms), 'ms'));
    return box(l, text(`args ${c.args} · kwargs ${c.kwargs}`, 'meta mono'), c.error ? text(c.error, 'meta error') : null);
  });
}
