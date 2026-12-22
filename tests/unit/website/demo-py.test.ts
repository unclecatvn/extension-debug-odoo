import assert from 'node:assert/strict';
import { test } from 'node:test';

// by address: website/ is plain JavaScript, outside the TypeScript projects
type Py = { evaluateExpr(expr: string, context?: object): unknown; evaluateBooleanExpr(expr: string, context?: object): boolean };
const { evaluateExpr, evaluateBooleanExpr } = await import(new URL('../../../website/demo/py.js', import.meta.url).href) as Py;

const record = { id: 7, state: 'sale', locked: false, order_line: [], company_ids: [1], user: { id: 6 }, parent: { state: 'draft' }, invoice_status: 'to invoice' };

test('modifiers: what the views of a sales order ask', () => {
  assert.equal(evaluateBooleanExpr("state in ['cancel', 'sale']", record), true);
  assert.equal(evaluateBooleanExpr("state not in ['draft', 'sent', 'sale'] or not id or locked", record), false);
  assert.equal(evaluateBooleanExpr("not order_line and invoice_status == 'to invoice'", record), true); // an empty list is false
  assert.equal(evaluateBooleanExpr("parent.state != 'sale'", record), true);
  assert.equal(evaluateBooleanExpr('1 < id <= 7', record), true);
  assert.equal(evaluateBooleanExpr('', record), false);
});

test('domains and contexts: lists, tuples, dicts', () => {
  assert.deepEqual(evaluateExpr("['|', ('user_id', '=', user.id), ('company_id', 'in', company_ids + [False])]", record), ['|', ['user_id', '=', 6], ['company_id', 'in', [1, false]]]);
  assert.deepEqual(evaluateExpr("{'default_id': id, 'x': 'a' if locked else 'b',}", record), { default_id: 7, x: 'b' });
});

test('an unknown name or a broken expression is an error, as in py_js', () => {
  assert.throws(() => evaluateExpr('nope == 1', record), /Name 'nope' is not defined/);
  assert.throws(() => evaluateExpr("state in ['sale'", record), /Invalid expression/);
});
