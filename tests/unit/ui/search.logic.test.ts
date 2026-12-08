import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstActive, hitPieces, stepActive, Typed } from '../../../src/ui/search.logic.ts';

test('the part of a suggestion matching what is typed', () => {
  assert.deepEqual(hitPieces('Marc Demo', 'dem'), [['Marc ', false], ['Dem', true], ['o', false]], 'case ignored, the text kept as written');
  assert.deepEqual(hitPieces('sale_stock', ' sale '), [['sale', true], ['_stock', false]], 'typed spaces around it ignored');
  assert.deepEqual(hitPieces('demo', 'demo'), [['demo', true]]);
  assert.deepEqual(hitPieces('a · b · a', 'a'), [['a', true], [' · b · a', false]], 'its first place only');
  assert.deepEqual(hitPieces('Marc Demo', 'xyz'), [['Marc Demo', false]], 'no match: plain');
  assert.deepEqual(hitPieces('Marc Demo', ''), [['Marc Demo', false]]);
  assert.deepEqual(hitPieces('', 'a'), []);
});

test('the option active when the suggestions open: the exact name typed, else the first', () => {
  const users = [['Marc Demo', 'demo'], ['Mitchell Admin', 'admin']];
  assert.equal(firstActive(users, 'ADMIN'), 1, 'any of its names, case ignored');
  assert.equal(firstActive(users, ' admin '), 1);
  assert.equal(firstActive(users, 'm'), 0, 'no exact name: the first');
  assert.equal(firstActive([], 'x'), -1, 'nothing to pick');
});

test('↑ ↓ among the options wrap; from none, the first or the last', () => {
  assert.deepEqual([stepActive(0, 1, 3), stepActive(2, 1, 3), stepActive(0, -1, 3), stepActive(1, -1, 3)], [1, 0, 2, 0]);
  assert.deepEqual([stepActive(-1, 1, 3), stepActive(-1, -1, 3)], [0, 2]);
  assert.equal(stepActive(0, 1, 0), -1, 'no option: none active');
});

test('what each filter holds while the panel is open, forgotten all at once', () => {
  const typed = new Typed();
  typed.set('record.fields', 'amount');
  typed.set('security.groups', 'sales');
  assert.equal(typed.get('record.fields'), 'amount');
  assert.equal(typed.get('view.fields'), '', 'never typed in: empty');
  typed.set('record.fields', '');
  assert.equal(typed.get('record.fields'), '', 'emptied: nothing kept');
  typed.forget();
  assert.equal(typed.get('security.groups'), '', 'Reload Data forgets them all');
});
