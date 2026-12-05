import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrowTarget, markPieces } from '../../../src/ui/dom.ts';

test('arrow keys among the options of a tab list or a radio group', () => {
  assert.equal(arrowTarget('ArrowRight', 0, 3, 'x'), 1);
  assert.equal(arrowTarget('ArrowRight', 2, 3, 'x'), 0, 'wraps to the first');
  assert.equal(arrowTarget('ArrowLeft', 0, 3, 'x'), 2, 'wraps to the last');
  assert.equal(arrowTarget('ArrowLeft', 0, 3, 'x', true), 1, 'right to left: the arrows swap');
  assert.equal(arrowTarget('ArrowDown', 0, 3, 'x'), -1, 'a row leaves the vertical arrows to the page');
  assert.equal(arrowTarget('ArrowDown', 0, 3, 'y'), 1);
  assert.equal(arrowTarget('ArrowUp', 1, 3, 'y', true), 0, 'right to left changes nothing in a column');
  assert.equal(arrowTarget('ArrowRight', 1, 3, 'y'), -1);
  assert.deepEqual(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].map((k) => arrowTarget(k, 1, 3, 'xy')), [2, 2, 0, 0]);
  assert.deepEqual([arrowTarget('Home', 2, 3, 'x'), arrowTarget('End', 0, 3, 'y')], [0, 2]);
  assert.deepEqual([arrowTarget('Enter', 0, 3, 'xy'), arrowTarget('ArrowRight', -1, 3, 'x'), arrowTarget('End', 0, 0, 'x')], [-1, -1, -1]);
});

test('the marks of a text, each with the icon that draws it', () => {
  assert.deepEqual(markPieces('✓ allowed · ✗ refused'), [['✓', 'check'], [' allowed · ', ''], ['✗', 'close'], [' refused', '']]);
  assert.deepEqual(markPieces('+✓'), [['+', ''], ['✓', 'check']]);
  assert.deepEqual(markPieces('●○'), [['●', 'dot'], ['○', 'ring']]);
  assert.deepEqual(markPieces('no mark → here'), [['no mark → here', '']]);
  assert.deepEqual(markPieces(''), []);
});
