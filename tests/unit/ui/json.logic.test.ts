import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jsonCount, jsonEntries, jsonKind, jsonScalar, jsonToRead, jsonTokens } from '../../../src/ui/json.logic.ts';

test('kinds, scalars, counts, entries', () => {
  assert.deepEqual([null, [1], {}, 'a', 1, false, undefined].map(jsonKind), ['null', 'array', 'object', 'string', 'number', 'boolean', 'other']);
  assert.equal(jsonScalar('say "hi"\n'), '"say \\"hi\\"\\n"');
  assert.equal(jsonScalar(1.5), '1.5');
  assert.equal(jsonScalar(false), 'false');
  assert.equal(jsonScalar(null), 'null');
  assert.equal(jsonScalar(NaN), 'NaN');
  assert.deepEqual(jsonCount([1, 2, 3]), { n: 3, unit: 'items' });
  assert.deepEqual(jsonCount({ a: 1 }), { n: 1, unit: 'keys' });
  assert.deepEqual(jsonEntries([7, 'Azure']), [[null, 7], [null, 'Azure']]);
  assert.deepEqual(jsonEntries({ id: 7 }), [['id', 7]]);
});

test('long strings clipped, big values open less', async () => {
  const { clipString, openDepthFor } = await import('../../../src/ui/json.logic.ts');
  assert.deepEqual(clipString('abc', 5), { head: 'abc', rest: 0 });
  assert.deepEqual(clipString('abcdefgh', 5), { head: 'abcde', rest: 3 });
  assert.equal(openDepthFor([{ a: 1 }]), 2);
  assert.equal(openDepthFor(Array.from({ length: 2000 }, (_, i) => ({ id: i, name: `Partner ${i}` }))), 1);
});

test('a folded object previews what tells it apart', async () => {
  const { jsonPreview } = await import('../../../src/ui/json.logic.ts');
  assert.equal(jsonPreview({ image_128: 'x', name: 'Partner 2', country_id: { id: 1 }, id: 2 }), 'id: 2, name: "Partner 2", image_128: "x"');
  assert.equal(jsonPreview({ display_name: 'Vietnam', id: 233 }), 'id: 233, display_name: "Vietnam"');
  assert.equal(jsonPreview({ a: [1], b: {} }), '');
  const long = jsonPreview({ note: 'x'.repeat(100) }, 20);
  assert.equal(long.length, 20);
  assert.ok(long.startsWith('note: "x') && long.endsWith('…'));
});

test('JSON text coloured: keys apart from string values, the whole text covered, half-typed text too', () => {
  const text = '{\n  "model": "res.partner", "ids": [7, -1.5e2], "ok": true, "x": null, "half": "unclo';
  const tokens = jsonTokens(text);
  assert.equal(tokens.map(([, t]) => t).join(''), text);
  assert.deepEqual(tokens.filter(([type]) => type === 'fn').map(([, t]) => t), ['"model"', '"ids"', '"ok"', '"x"', '"half"']);
  assert.deepEqual(tokens.filter(([type]) => type === 'string').map(([, t]) => t), ['"res.partner"', '"unclo']);
  assert.deepEqual(tokens.filter(([type]) => type === 'number').map(([, t]) => t), ['7', '-1.5e2']);
  assert.deepEqual(tokens.filter(([type]) => type === 'kw').map(([, t]) => t), ['true', 'null']);
});


test('folds: each opening line\'s close, the lines shown with nested folds, the entries a fold holds', async () => {
  const { jsonFolds, shownLines, jsonEntryCount } = await import('../../../src/ui/json.logic.ts');
  const value = { rows: [{ id: 1, tags: [1, 2] }, { id: 2, tags: [] }], ok: true, empty: {} };
  const lines = JSON.stringify(value, null, 2).split('\n');
  // 0 {  1 "rows": [  2 {  3 "id": 1,  4 "tags": [  5 1,  6 2  7 ]  8 },  9 {  10 "id": 2,  11 "tags": []  12 }  13 ],  14 "ok": true,  15 "empty": {}  16 }
  const close = jsonFolds(lines);
  assert.deepEqual([...close].map((c, i) => (c >= 0 ? `${i}→${c}` : '')).filter(Boolean), ['0→16', '1→13', '2→8', '4→7', '9→12'], 'an empty [] or {} does not fold');
  assert.deepEqual([0, 1, 2, 4, 9].map((i) => jsonEntryCount(i, close)), [3, 2, 2, 2, 2]);
  const all = (folded: number[], from = 0, count = 99) => shownLines(from, count, close, new Set(folded));
  assert.deepEqual(all([]).lines, lines.map((_, i) => i));
  assert.deepEqual(all([4, 1]).lines, [0, 1, 14, 15, 16], 'rows folded, the fold inside it kept and not shown');
  assert.deepEqual(all([4]).lines, [0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.deepEqual(all([4], 2, 4), { lines: [2, 3, 4, 8], next: 9 }, 'a page counts the lines shown: a fold is one');
  assert.deepEqual(all([0]), { lines: [0], next: 17 }, 'the whole value folded: one line, nothing left to paint');
});

test('jsonToRead: a value\'s JSON as code (Code\'s result, Security › System), a long text cut; painted a page at a time, coloured as painted whole', () => {
  const rows = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `Partner ${i}`, tags: [1, i], ok: i % 2 === 0, note: null, image: i === 7 ? 'A'.repeat(5000) : false }));
  const text = jsonToRead(rows);
  assert.equal(text.split('\n').length, JSON.stringify(rows, null, 2).split('\n').length, 'one line for one line: the numbers are Copy\'s');
  assert.ok(text.includes(`"image": "${'A'.repeat(1000)}…"`) && !text.includes('A'.repeat(1001)), 'cut to 1000 characters and …');
  assert.equal(jsonToRead({ a: 'short' }), JSON.stringify({ a: 'short' }, null, 2));
  // ui/code-view.ts → codeView tokenizes each page apart: a JSON token never spans lines, so the pages' colours are the whole's
  const typed = (tokens: readonly (readonly [string, string])[]) => tokens.filter(([type]) => type).map(([type, t]) => `${type}:${t}`);
  const lines = text.split('\n');
  const paged = Array.from({ length: Math.ceil(lines.length / 7) }, (_, p) => typed(jsonTokens(lines.slice(p * 7, p * 7 + 7).join('\n')))).flat();
  assert.deepEqual(paged, typed(jsonTokens(text)));
});
