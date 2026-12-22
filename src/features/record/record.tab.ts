// Record tab: the identity of the current record (xmlids, who created / changed it) and every field of its model with
// its definition and value: filter, quick filters, copy a name or a value, open the record a many2one points to, copy
// the whole record as JSON. Same on 18.0, 19.0 and 20.0 (get_metadata, fields_get, ir.model.fields: checked in the
// sources) but how a binary is read without its content (adapter: orm.binaryRead). Markup: record.tpl.html; pure part:
// record.logic.ts.
import { _t, translateDom } from '../../i18n/i18n.ts';
import { cached } from '../../extension/page-cache.ts';
import type { FieldInfo, IrModelField } from '../../odoo/models.ts';
import { groupsLabel, parseGroups } from '../../odoo/groups.ts';
import { odoo } from '../../odoo/detect.ts';
import { fieldsOf, groupNames } from '../../odoo/reads.ts';
import { call, isAccessError } from '../../odoo/rpc.ts';
import { block } from '../../ui/sections.ts';
import { copyFlash } from '../../ui/clipboard.ts';
import { copyable, empty, errBox, listHead, odooLink, pill, pre, withCopy } from '../../ui/components.ts';
import { xmlCode } from '../../ui/code-view.ts';
import { jsonView } from '../../ui/json.ts';
import { expandable } from '../../ui/lists.ts';
import { templates } from '../../ui/template.ts';
import type { PanelContext, TabModule } from '../registry.ts';
import {
  copyValue, fieldAttributes, fieldKind, fieldPreview, fieldSearch, linkedRecord, matchesAll, recordJson, relatedPath, reverseDeps,
  valueDisplay, QUICK_FILTERS, type FieldPreview, type QuickFilter,
} from './record.logic.ts';
import html from './record.tpl.html';
import { comparisonCell } from './record.compare.logic.ts';
import { cellLabel, clearRecordPin, comparisonPanel } from './record.comparison.ts';
import { readValues, type RecordValues } from './record.data.ts';
import { FIELDS, facts, filterBar, frag, kv, text } from '../../ui/parts.ts';

const tpl = templates(html, translateDom);
let panel: PanelContext | null = null;
let generation = 0;

export const recordTab: TabModule = {
  mount(_section, context) { panel = context; },
  reset() { ++generation; clearRecordPin(); },
  render(section, state, context) {
    const view = ++generation;
    const current = () => view === generation && (!panel || panel.state() === state);
    const { model, resId, origin } = state;
    if (!model) { section.append(empty(_t('No model on this screen.'))); return; }
    let values: Promise<RecordValues> | undefined; // read once for both blocks, by the first one open: its name, every value
    const read = resId ? () => (values ??= fieldsOf(model).then((fields) => odoo().then((c) => readValues(model, resId, fields, c.adapter.orm.binaryRead)))) : null;
    block(section, 'identity', _t('About this record'), () => identity(model, resId ?? null, read), true);
    block(section, 'fields', _t('Fields'), () => fieldList(model, resId ?? null, origin, read), true, 'rows');
    block(section, 'compare', _t('Compare saved records'), () => comparisonPanel(state, context, current)); // an occasional task: last
  },
};

interface Metadata {
  xmlids?: { xmlid: string; noupdate: boolean }[];
  create_uid?: [number, string] | false;
  create_date?: string;
  write_uid?: [number, string] | false;
  write_date?: string;
}

/** The record's values (the Fields block's read), for its name. */
type ReadRecord = (() => Promise<RecordValues>) | null;

/** get_metadata reads ir.model.data with sudo: the xmlids show even without access to ir.model.data. Narrow, the
 * facts as kv(); wide, one line of what the header does not say (it says the model and the id): the record's name (from
 * `read`, not read again), its external ID (the first; the others in a tooltip), when and by whom it was created and
 * last updated (panel.css: .rec-sum, the kv() after it hidden). */
async function identity(model: string, resId: number | null, read: ReadRecord) {
  const [[m], named] = resId && read ? await Promise.all([
    call<Metadata[]>(model, 'get_metadata', [[resId]]),
    read().then((r) => r.values.display_name, () => null), // not read (access denied, a failed compute): no Name
  ]) : [[], null];
  const who = (uid: [number, string] | false | undefined, date: string | undefined) => (uid ? `${uid[1]} (#${uid[0]}) · ${date ?? ''}` : '—');
  const narrow = kv({
    model, id: resId || _t('(none / several records)'),
    xmlid: m?.xmlids?.map((x) => `${x.xmlid}${x.noupdate ? ' (noupdate)' : ''}`).join(', ') || '—',
    ...(m && 'create_uid' in m ? { [_t('created by')]: who(m.create_uid, m.create_date), [_t('last updated by')]: who(m.write_uid, m.write_date) } : {}),
  });
  if (!m) return narrow;
  const wide = facts('rec-sum');
  const when = (uid: [number, string] | false | undefined, date: string | undefined) => (uid ? [text(date ?? ''), text(`· ${uid[1]} #${uid[0]}`, 'muted')] : ['—']);
  if (typeof named === 'string' && named) wide.fact(_t('Name'), copyable(named, ''));
  const [x, ...more] = m.xmlids ?? [];
  wide.fact(_t('External ID'), ...(x ? [copyable(x.xmlid, ''), x.noupdate && pill('noupdate'), more.length > 0 && text(`+${more.length}`, 'muted', m.xmlids!.map((y) => y.xmlid).join('\n'))] : ['—']));
  if ('create_uid' in m) {
    wide.fact(_t('Created'), ...when(m.create_uid, m.create_date));
    wide.fact(_t('Last updated'), ...when(m.write_uid, m.write_date));
  }
  return frag(wide.list, narrow);
}

/** ir.model.fields: the modules defining a field, and whether it is indexed. Access Rights only (both versions). */
const irFields = (model: string): Promise<{ rows: IrModelField[]; error?: unknown }> => cached(`ir fields ${model}`, () =>
  call<IrModelField[]>('ir.model.fields', 'search_read', [[['model', '=', model]]], { fields: ['name', 'modules', 'index'] }))
  .then((rows) => ({ rows }), (error: unknown) => ({ rows: [], error }));

/** A field's value once its row opens, as fits its type (record.logic.ts → valueDisplay). */
function valueView(type: string, v: unknown): Node {
  const how = valueDisplay(type, v);
  if (how === 'code') return withCopy(xmlCode(v as string).root, () => v as string, _t('Copy XML'));
  if (how === 'text') return withCopy(pre(v as string), () => v as string);
  return withCopy(jsonView(v), () => JSON.stringify(v, null, 2), _t('Copy JSON'));
}

function note(text: string) {
  const { root, refs } = tpl('note', { text: HTMLDivElement });
  refs.text.textContent = text;
  return root;
}

/** No record, a saved value (including false), or an explanation of why the value is missing. */
type FieldCell = null | { preview: FieldPreview; value: unknown } | { preview: null; reason: string; error?: unknown };
function fieldCell(name: string, f: FieldInfo, read: RecordValues | null): FieldCell {
  if (!read) return null;
  const cell = comparisonCell(name, f, read);
  if (cell.status === 'value') return { preview: fieldPreview(cell.value, f), value: cell.value };
  const reason = read.partial && !f.store ? _t('Partial: stored values only') : cellLabel(cell.status);
  return { preview: null, reason, error: read.fieldErrors?.[name] };
}

/** Keep a long list from pushing the other facts off-screen. Expanding shows the complete, contiguous list. */
function fieldItems(items: readonly unknown[], limit: number, format: 'paths' | 'ids' | 'modules' = 'paths') {
  const render = (xs: readonly unknown[]) => format === 'ids' ? '[' + xs.join(', ') + ']' : xs.join(format === 'paths' ? '\n' : ', ');
  if (items.length <= limit) return render(items);
  const { root, refs } = tpl('more-fields', { label: HTMLSpanElement, names: HTMLDivElement });
  refs.label.textContent = _t('… and %s more', items.length - limit);
  refs.names.textContent = render(items);
  const head = items.slice(0, limit);
  if (format === 'ids') head.push('…');
  return frag(text(render(head), 'fx-preview'), root);
}

/** The detail is built on first open, entirely from the same reads as the summary. */
function fieldDetail(f: FieldInfo, cell: FieldCell, ir: IrModelField | undefined, affected: string[] = []) {
  const source = facts('fx-facts'), props = facts('fx-facts');
  let full: Node | null = null;
  if (cell?.preview) {
    if (cell.preview.kind === 'block') full = valueView(f.type, cell.value);
    if (cell.preview.kind === 'ids' && Array.isArray(cell.value)) source.fact('ID', fieldItems(cell.value, 8, 'ids'));
  } else if (cell) {
    source.fact(_t('Reason'), cell.error ? errBox(cell.error) : text(cell.reason));
  }
  const related = relatedPath(f);
  if (related) source.fact('related', related);
  const depends = f.depends?.filter((path) => path !== related);
  if (depends?.length) source.fact('depends', fieldItems(depends, 4));
  if (affected.length) source.fact(_t('Affects (same model)'), fieldItems(affected, 3));
  if (ir?.modules) props.fact(_t('Module'), fieldItems(ir.modules.split(/,\s*/), 3, 'modules'));
  const flags = fieldAttributes(f, ir);
  if (flags.length) props.fact(_t('Attributes'), flags.join(' · '));
  if (f.groups) props.fact('groups', f.groups);
  return frag(full, source.list, props.list);
}

async function fieldList(model: string, resId: number | null, origin: string, readRecord: ReadRecord) {
  const fields = await fieldsOf(model);
  const restricted = [...new Set(Object.values(fields).flatMap((f) => (f.groups ? parseGroups(f.groups).map((g) => g.xmlid) : [])))];
  const [ir, read, names] = await Promise.all([irFields(model), readRecord?.() ?? null, groupNames(restricted)]);
  const values = read?.values ?? {};
  const irByName = new Map(ir.rows.map((f) => [f.name, f]));
  const recompute = reverseDeps(fields);

  const items = Object.keys(fields).sort().map((name) => {
    const f = fields[name]!;
    const ir = irByName.get(name);
    const cell = fieldCell(name, f, read);
    const r = tpl('field', {
      row: HTMLLIElement, cell: HTMLSpanElement, label: HTMLSpanElement, type: HTMLSpanElement,
      rel: HTMLSpanElement, kind: HTMLSpanElement, lock: HTMLSpanElement,
    }).refs;
    r.cell.before(copyable(name));
    if (!cell) r.cell.remove(); // list / kanban, no single record
    else if (!cell.preview) r.cell.append(text(_t('Not read'), 'val fx-unread'));
    else {
      const { preview } = cell;
      const value = copyable(copyValue(cell.value), 'val', preview.label);
      value.title = _t('Click to copy the value');
      if (preview.kind === 'empty' || preview.kind === 'block') value.classList.add('fx-' + preview.kind);
      r.cell.append(value);
      const target = linkedRecord(f, cell.value);
      if (target) r.cell.append(odooLink(origin, target));
    }
    r.label.textContent = f.string;
    r.type.textContent = f.type;
    if (f.relation) r.rel.textContent = f.relation; else r.rel.remove();
    const kind = fieldKind(f);
    if (kind) r.kind.textContent = kind; else r.kind.remove();
    if (f.groups) {
      r.lock.title = groupsLabel(f.groups, names) + '\ngroups ' + f.groups;
      r.lock.setAttribute('aria-label', r.lock.title);
    } else r.lock.remove();
    r.row.dataset.q = fieldSearch(name, f, ir?.modules, cell?.preview ? cell.value : undefined, cell?.preview?.label ?? '');
    r.row.dataset.name = name;
    return expandable(r.row, () => fieldDetail(f, cell, ir, recompute.get(name)));
  });

  // search box + quick filters (AND), one count
  const { root: filters, refs: { copyJson } } = tpl('fields-filters', { copyJson: HTMLButtonElement });
  const on = new Set<QuickFilter>();
  const chips = [...filters.querySelectorAll<HTMLButtonElement>('[data-filter]')].filter((chip) => chip.dataset.filter! in QUICK_FILTERS);
  const search = filterBar({ field: { placeholder: _t('Filter fields'), hint: _t('Name, label, value, type, model or module'), key: 'record.fields' }, items,
    keep: (li) => matchesAll(fields[li.dataset.name!]!, on), count: FIELDS, chips, on, clearChips: true, actions: [resId ? copyJson : null], // no record: no values
    head: resId ? listHead(_t('Field'), _t('Value'), _t('Definition')) : listHead(_t('Field'), _t('Definition')) });

  search.bar.classList.add('fx-filters');
  // A sticky search bar may be hundreds of rows down. Bring the first match under it without scrolling
  // the inspected page or hiding the identity block when it is still in sight.
  const firstResult = () => {
    const main = search.bar.closest('main'), section = search.bar.closest('.section');
    if (!main || !section) return;
    const offset = section.getBoundingClientRect().top - main.getBoundingClientRect().top;
    if (offset < 0) main.scrollTop += offset;
  };
  search.input.addEventListener('input', firstResult);
  for (const chip of chips) chip.addEventListener('click', firstResult);
  copyJson.addEventListener('click', () => { void copyFlash(copyJson, recordJson(values, fields)); });

  const notes: HTMLElement[] = [];
  if (read?.error) {
    notes.push(...(read.partial ? [note(_t('A computed field failed: only stored values are shown.'))] : []));
    notes.push(errBox(read.error));
  }
  if (ir.error) {
    notes.push(note(isAccessError(ir.error)
      ? _t('Modules and indexes need Access Rights (base.group_erp_manager).')
      : _t('Modules and indexes unavailable: %s', (ir.error as Error)?.message ?? ir.error)));
  }
  const { list } = tpl('fields', { list: HTMLUListElement }).refs;
  list.classList.toggle('no-values', !resId); // a list or kanban: no column of values
  list.append(...items);
  const out = document.createDocumentFragment();
  out.append(search.bar, ...notes, search.none, list); // a filter hiding every field: said in the list's place
  return out;
}
