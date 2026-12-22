import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  binarySizes, copyValue, fieldAttributes, fieldKind, fieldPreview, fieldSearch, fmtValue, humanSize,
  linkedRecord, matchesAll, recordJson, relatedPath, reverseDeps, type QuickFilter,
} from '../../../../src/features/record/record.logic.ts';
import type { FieldInfo, FieldsGet } from '../../../../src/odoo/models.ts';

test('values as text', () => {
  assert.equal(fmtValue([7, 'Azure'], { type: 'many2one' }), 'Azure (#7)');
  assert.equal(fmtValue(false, { type: 'char' }), '');
  assert.equal(fmtValue(false, { type: 'boolean' }), 'false');
  assert.equal(fmtValue([1, 2], { type: 'many2many' }), '[1, 2]');
  assert.equal(fmtValue(Array.from({ length: 25 }, (_, i) => i), { type: 'one2many' }), '[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, …] (25)');
  assert.equal(fmtValue({ a: 1 }, { type: 'json' }), '{"a":1}');
  // selection: value and its label
  const state = { type: 'selection', selection: [['draft', 'Quotation'], ['sale', 'Sales Order']] as [string, string][] };
  assert.equal(fmtValue('draft', state), 'draft · Quotation');
  assert.equal(fmtValue('gone', state), 'gone'); // not in the list (anymore)
  assert.equal(fmtValue('x', { type: 'selection', selection: [['x', 'x']] }), 'x'); // label = value: once
});

test('values to copy', () => {
  assert.equal(copyValue('Azure'), 'Azure');
  assert.equal(copyValue([7, 'Azure']), '[\n  7,\n  "Azure"\n]');
  assert.equal(copyValue(false), 'false');
});

const fields: FieldsGet = {
  name: { string: 'Name', type: 'char', store: true, required: true },
  display_name: { string: 'Display Name', type: 'char', depends: ['name'] },
  label: { string: 'Label', type: 'char', depends: ['display_name'] },
  country_id: { string: 'Country', type: 'many2one', relation: 'res.country', store: true },
  country_code: { string: 'Code', type: 'char', related: 'country_id.code' },
  secret: { string: 'Secret', type: 'char', store: true, groups: 'base.group_system' },
  tag_ids: { string: 'Tags', type: 'many2many', relation: 'res.partner.category', store: true },
  // A compute without @api.depends (message_needaction: on the context only).
  needaction: { string: 'Action Needed', type: 'boolean', depends: [], readonly: true, store: false },
  helper: { string: 'Helper', type: 'char' },
};

test('what a change recomputes: transitively, in the same model', () => {
  const r = reverseDeps(fields);
  assert.deepEqual(r.get('name'), ['display_name', 'label']);
  assert.deepEqual(r.get('display_name'), ['label']);
  assert.equal(r.get('country_id'), undefined); // related: not a depends
});

test('affected fields: follow dotted dependencies once, stop at cycles and keep the full list', () => {
  const r = reverseDeps({
    order_line: { string: 'Lines', type: 'one2many', relation: 'sale.order.line' },
    total: { string: 'Total', type: 'monetary', depends: ['order_line.subtotal', 'order_line.tax', 'unknown.amount', 'total', 'tax'] },
    tax: { string: 'Tax', type: 'monetary', depends: ['total'] },
    balance: { string: 'Balance', type: 'monetary', depends: ['total', 'tax'] },
    warning: { string: 'Warning', type: 'char', depends: ['balance'] },
  });
  assert.deepEqual(r.get('order_line'), ['balance', 'tax', 'total', 'warning']);
  assert.deepEqual(r.get('total'), ['balance', 'tax', 'warning']);
  assert.deepEqual(r.get('tax'), ['balance', 'total', 'warning']);
  assert.equal(r.has('unknown'), false);
});

test('field definition: a related path takes precedence over depends, including stored related fields', () => {
  const related = { ...fields.country_code!, related: ['country_id', 'code'], depends: ['country_id'], store: true };
  assert.equal(relatedPath(fields.country_code!), 'country_id.code');
  assert.equal(relatedPath(related), 'country_id.code');
  assert.equal(relatedPath(fields.name!), '');
  assert.equal(fieldKind(related), 'related');
  assert.ok(matchesAll(related, new Set(['stored', 'computed'])));
  assert.equal(fieldKind({ ...fields.display_name!, store: true }), 'computed');
  assert.equal(fieldKind(fields.needaction!), 'computed'); // context only, no depends
  assert.equal(fieldKind({ ...fields.name!, readonly: true }), '');
  assert.equal(fieldKind({ ...fields.helper!, readonly: true }), ''); // missing store is not store=False
  assert.equal(fieldKind({ ...fields.helper!, store: false }), ''); // editable, non-stored helper
});

test('attributes: explicit flags only, with no inferred defaults if ir.model.fields is missing', () => {
  assert.deepEqual(fieldAttributes(fields.helper!), []);
  assert.deepEqual(fieldAttributes(fields.secret!), ['store=True']); // groups shown separately
  assert.deepEqual(fieldAttributes({ ...fields.name!, readonly: false }, { index: true }),
    ['store=True', 'readonly=False', 'required=True', 'index=True']);
  assert.deepEqual(fieldAttributes(fields.needaction!, { index: false }), ['store=False', 'readonly=True']);
});

test('short saved values stay inline; false and zero are not missing', () => {
  assert.deepEqual(fieldPreview(false, fields.country_id!), { kind: 'empty', label: 'Empty' });
  assert.deepEqual(fieldPreview('', fields.name!), { kind: 'empty', label: 'Empty' });
  assert.deepEqual(fieldPreview(false, fields.needaction!), { kind: 'inline', label: 'false' });
  assert.deepEqual(fieldPreview(0, { string: 'Total', type: 'monetary' }), { kind: 'inline', label: '0' });
  assert.deepEqual(fieldPreview([233, 'Vietnam'], fields.country_id!), { kind: 'inline', label: 'Vietnam (#233)' });
  assert.deepEqual(fieldPreview('sale', { string: 'State', type: 'selection', selection: [['sale', 'Sales Order']] }),
    { kind: 'inline', label: 'sale · Sales Order' });
  const long = 'Example '.repeat(12).trim();
  assert.deepEqual(fieldPreview([233, long], fields.country_id!), { kind: 'inline', label: long + ' (#233)' });
  assert.equal(fieldPreview(0, { string: 'State', type: 'selection', selection: [[0, long]] }).label, '0 · ' + long);
  assert.deepEqual(fieldPreview('2.00 Kb', { string: 'Photo', type: 'binary' }), { kind: 'inline', label: '2.00 Kb' });
});

test('x2many: summarize the count, keeping the IDs for copy and comparison', () => {
  const ids = [18, 19, 20];
  assert.deepEqual(fieldPreview([], fields.tag_ids!), { kind: 'inline', label: '[]' });
  assert.deepEqual(fieldPreview([18], { string: 'Lines', type: 'one2many' }), { kind: 'ids', label: '1 record' });
  assert.deepEqual(fieldPreview(ids, fields.tag_ids!), { kind: 'ids', label: '3 records' });
  assert.equal(copyValue(ids), '[\n  18,\n  19,\n  20\n]');
  assert.equal(fmtValue(ids, fields.tag_ids!), '[18, 19, 20]');
});

test('long text, HTML and structured values: a one-line preview with a separate full value', () => {
  const line = 'x'.repeat(80);
  assert.deepEqual(fieldPreview(line, fields.name!), { kind: 'inline', label: line });
  assert.deepEqual(fieldPreview(line + 'y', fields.name!), { kind: 'block', label: line + '…' });
  assert.deepEqual(fieldPreview('line 1\nline 2', { string: 'Note', type: 'text' }), { kind: 'block', label: 'line 1 line 2' });
  const html = { string: 'Terms', type: 'html' };
  assert.deepEqual(fieldPreview('<p>Sale&nbsp;<strong>Order</strong></p>', html), { kind: 'block', label: 'Sale Order' });
  assert.deepEqual(fieldPreview('<p><br></p>', html), { kind: 'block', label: 'HTML' });
  const json = { string: 'Properties', type: 'json' };
  assert.deepEqual(fieldPreview({ a: [1] }, json), { kind: 'block', label: '{"a":[1]}' });
  assert.deepEqual(fieldPreview([{ a: 1 }], json), { kind: 'block', label: '[{"a":1}]' });
});

test('search includes field metadata, labels and values beyond the preview', () => {
  const search = (name: string, f: FieldInfo, value: unknown, modules?: string | false) =>
    fieldSearch(name, f, modules, value, fieldPreview(value, f).label);
  const tags = search('tag_ids', fields.tag_ids!, Array.from({ length: 40 }, (_, i) => i + 1), 'base, sale');
  for (const term of ['tag_ids', 'tags', 'many2many', 'res.partner.category', 'sale', '39']) assert.ok(tags.includes(term), term);
  assert.ok(search('state', { string: 'State', type: 'selection', selection: [['sale', 'Sales Order']] }, 'sale').includes('sales order'));
  assert.ok(search('country_code', { ...fields.country_code!, related: ['country_id', 'code'] }, 'VN').includes('country_id.code'));
  assert.ok(search('name', fields.name!, 'x'.repeat(90) + 'Needle').includes('needle'));
  assert.ok(search('props', { string: 'Properties', type: 'json' }, [{ a: 'x'.repeat(90) }, { b: 'Needle' }]).includes('needle'));
  assert.ok(!search('name', fields.name!, 'Azure', false).includes('false'));
  assert.ok(search('locked', fields.needaction!, false).includes('false'));
  assert.ok(!search('country_id', fields.country_id!, false).includes('false'));
  assert.ok(search('name', fields.name!, false).includes('empty'));
});

test('quick filters, combined', () => {
  const pick = (...on: QuickFilter[]) => Object.keys(fields).filter((n) => matchesAll(fields[n]!, new Set(on)));
  assert.deepEqual(pick('stored'), ['name', 'country_id', 'secret', 'tag_ids']);
  assert.deepEqual(pick('computed'), ['display_name', 'label', 'country_code', 'needaction']);
  assert.deepEqual(pick('relational'), ['country_id', 'tag_ids']);
  assert.deepEqual(pick('required'), ['name']);
  assert.deepEqual(pick('groups'), ['secret']);
  assert.deepEqual(pick('stored', 'relational'), ['country_id', 'tag_ids']);
  assert.deepEqual(pick(), Object.keys(fields)); // none: everything
});

test('the record a value opens', () => {
  assert.equal(linkedRecord(fields.country_id!, [233, 'Vietnam']), 'res.country/233');
  assert.equal(linkedRecord(fields.country_id!, false), null);
  assert.equal(linkedRecord(fields.tag_ids!, [1, 2]), null);
});

test('the record as JSON: values read, fields in order', () => {
  assert.equal(recordJson({ name: 'A', country_id: [1, 'X'], unknown: 1 }, fields), '{\n  "country_id": [\n    1,\n    "X"\n  ],\n  "name": "A"\n}');
});


test('how a value shows, by field type', async () => {
  const { valueDisplay } = await import('../../../../src/features/record/record.logic.ts');
  assert.equal(valueDisplay('char', 'Azure'), 'text');
  assert.equal(valueDisplay('text', 'line 1\nline 2'), 'text');
  assert.equal(valueDisplay('binary', '12.40 Kb'), 'text'); // bin_size: the size, as text
  assert.equal(valueDisplay('html', '<p>Hi</p>'), 'code');
  assert.equal(valueDisplay('many2one', [7, 'Azure']), 'json');
  assert.equal(valueDisplay('many2many', [1, 2]), 'json');
  assert.equal(valueDisplay('json', { a: [1] }), 'json');
  assert.equal(valueDisplay('char', false), 'json'); // an empty char is false in Odoo: shown as the JSON false it is
  assert.equal(valueDisplay('float', 1.5), 'json');
});

test('binaries read with load=web (20) shown as bin_size would', () => {
  assert.deepEqual([humanSize(512), humanSize(12636), humanSize(5 * 1024 * 1024)], ['512.00 bytes', '12.34 Kb', '5.00 Mb']);
  assert.deepEqual(binarySizes({ image_1920: { size: 2048, checksum: 'x' }, datas: false }, ['image_1920', 'datas', 'missing']), { image_1920: '2.00 Kb', datas: false });
});
