// The Odoo of the website's live demo (website/demo/server.js on website/demo/data.json) answers as the real one did.
// demo-server.fixture.json: requests the panel, the webclient and tools/demo-data.mjs made on a real Odoo 18, with its
// answers (a long one as the SHA-1 of its JSON). Written with data.json by the same run of tools/demo-data.mjs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanPythonError, pythonProgram } from '../../../src/features/code/code.logic.ts';
import { diagnose, isSessionOf, parseSamples, parseSql, sqlSummary } from '../../../src/features/perf/perf.logic.ts';

interface Server { handle(url: string, o?: { method?: string; body?: string | null }): Promise<{ status: number; type: string; body: string }>; save(): string }
interface Pair { url: string; method: string; params?: unknown; answer?: string; sha?: string; length?: number }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const at = (path: string) => new URL(path, import.meta.url);
const { createServer } = await import(at('../../../website/demo/server.js').href) as { createServer(data: unknown, saved?: string): Server };
const text = readFileSync(at('../../../website/demo/data.json'), 'utf8');
const data = JSON.parse(text);
const pairs = JSON.parse(readFileSync(at('demo-server.fixture.json'), 'utf8')) as Pair[];

const post = async (s: Server, url: string, params: unknown = {}) => JSON.parse((await s.handle(url, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, params }) })).body) as { result?: Any; error?: { data: { name: string; message: string; debug: string } } };
/** One call_kw: its result, or the server's error thrown with its Python class as name. */
async function call(s: Server, model: string, method: string, args: unknown[] = [], kwargs: object = {}, kind = 'kw'): Promise<Any> {
  const r = await post(s, `/web/dataset/call_${kind}/${model}/${method}`, { model, method, args, kwargs });
  if (r.error) throw Object.assign(new Error(r.error.data.message), { name: r.error.data.name });
  return r.result;
}
/** Sets of languages come back in no fixed order (tools/demo-data.mjs → settled). */
const settled = (v: Any) => (Array.isArray(v) && Array.isArray(v[0]) && v[0][0]?.lang ? [v[0].map((x: unknown) => JSON.stringify(x)).sort(), v[1]] : v);

test('answers what the real Odoo answered', async () => {
  const s = createServer(data);
  assert.ok(pairs.length > 400, `${pairs.length} pairs`);
  for (const p of pairs) {
    const r = await s.handle(p.url, { method: p.method, body: p.params === undefined ? null : JSON.stringify({ params: p.params }) });
    let got = r.body;
    if (got.startsWith('{')) {
      const { result, error } = JSON.parse(got);
      got = JSON.stringify(error ? { error: [error.data.name, error.data.message] } : settled(result ?? null));
    }
    const what = `${p.url} ${JSON.stringify(p.params)?.slice(0, 300)}`;
    if (p.sha) assert.equal(`${got.length} ${createHash('sha1').update(got).digest('hex')}`, `${p.length} ${p.sha}`, `${what}\n${got.slice(0, 300)}`);
    else assert.equal(got, p.answer, what);
  }
});

test('the snapshot stays small, and holds no secret', () => {
  assert.ok(text.length < 2.5 * 1024 * 1024, `${text.length} characters`);
  assert.ok(!/database\.(secret|uuid)|token":\[?"[0-9a-f-]{20}/.test(text), 'a secret or a token');
});

test("the order's buttons change it, and its chatter says so", async () => {
  const s = createServer(data);
  const state = async () => (await call(s, 'sale.order', 'read', [[7], ['state']]))[0].state;
  const wizard = await call(s, 'sale.order', 'action_cancel', [[7]], {}, 'button');
  assert.equal(wizard.res_model, 'sale.order.cancel'); // as Odoo: it asks first
  assert.equal(await state(), 'sale');
  const { value } = await call(s, 'sale.order.cancel', 'onchange', [[], {}, [], { order_id: { fields: { display_name: {} } }, subject: {} }], { context: wizard.context });
  assert.deepEqual(value, { order_id: { id: 7, display_name: 'S00007' }, subject: 'YourCompany Sales Order Cancelled (Ref S00007)' });
  const [{ id }] = await call(s, 'sale.order.cancel', 'web_save', [[], {}, { subject: {} }], { context: wizard.context });
  assert.equal(await call(s, 'sale.order.cancel', 'action_cancel', [[id]], {}, 'button'), false);
  assert.equal(await state(), 'cancel');
  assert.deepEqual((await call(s, 'sale.order.line', 'search_read', [[['order_id', '=', 7]], ['state']])).map((l: Any) => l.state), Array(4).fill('cancel'));
  await call(s, 'sale.order', 'action_draft', [[7]], {}, 'button');
  await call(s, 'sale.order', 'action_confirm', [[7]], {}, 'button');
  assert.equal(await state(), 'sale');
  await assert.rejects(call(s, 'sale.order', 'action_confirm', [[7]], {}, 'button'), { name: 'odoo.exceptions.UserError', message: 'Some orders are not in a state requiring confirmation.' });
  const { result } = await post(s, '/mail/thread/messages', { thread_model: 'sale.order', thread_id: 7, limit: 30 });
  const changes = result.data['mail.message'].map((m: Any) => m.trackingValues.map((v: Any) => `${v.changedField}: ${v.oldValue.value} → ${v.newValue.value}`).join());
  assert.deepEqual(changes, ['Status: Quotation → Sales Order', 'Status: Cancelled → Quotation', 'Status: Sales Order → Cancelled', 'Salesperson: Marc Demo → Mitchell Admin,Sales Team: Pre-Sales → Sales', '']);
  assert.deepEqual(result.messages, result.data['mail.message'].map((m: Any) => m.id));
});

test('profiling: allowed first, then a new ir.profile per request, the query repeated in the order\'s web_read', async () => {
  const s = createServer(data);
  const profiling = async (q: string) => JSON.parse((await s.handle(`/web/set_profiling?${q}`)).body);
  const newest = (domain: unknown[]) => call(s, 'ir.profile', 'search_read', [domain], { fields: ['name', 'session', 'sql_count', 'duration'], order: 'id desc' });
  const before = (await newest([])).length;
  assert.equal((await profiling('profile=1&collectors=sql,traces_async')).res_model, 'base.enable.profiling.wizard');
  const id = await call(s, 'base.enable.profiling.wizard', 'create', [{ duration: 'minutes_5' }]);
  await call(s, 'base.enable.profiling.wizard', 'submit', [[id]]);
  const { session } = await profiling('profile=1&collectors=sql,traces_async');
  assert.ok(isSessionOf(session, 'Mitchell Admin'), session);
  assert.equal((await post(s, '/web/session/get_session_info')).result.profile_session, session);
  const url = '/web/dataset/call_kw/sale.order/web_read';
  const params = { model: 'sale.order', method: 'web_read', args: [[7], { name: {} }], kwargs: {} };
  await post(s, url, params);
  await post(s, `${url}?odoo_debug_panel=1`, params); // the panel's own: not listed by it, not kept here
  const rows = await newest([['session', '=', session], ['name', '=like', `${url}%`]]);
  assert.equal(rows.length, 1);
  const [{ sql, traces_async: traces }] = await call(s, 'ir.profile', 'read', [[rows[0].id], ['sql', 'traces_async']]);
  const entries = parseSql(sql);
  assert.equal(entries.length, rows[0].sql_count);
  const sum = sqlSummary(entries);
  assert.equal(diagnose(rows[0].duration, sum), 'n1');
  assert.match(sum.repeated[0]!.callers.join(), /base\/models\/ir_rule\.py/);
  assert.ok(parseSamples(traces).length);
  await profiling('profile=0');
  await post(s, url, params);
  assert.equal((await newest([])).length, before + 1 + (await newest([['session', '=', session], ['name', 'not ilike', 'web_read']])).length);
});

test('the Python console: the lines it understands go through the ORM, the rest is refused plainly', async () => {
  const s = createServer(data);
  const run = async (code: string, dry = true, id = 7) => {
    const action = await call(s, 'ir.actions.server', 'create', [{ name: 'console', model_id: 1, state: 'code', code: pythonProgram(code, dry) }]);
    try { return (await call(s, 'ir.actions.server', 'run', [[action]], { context: { active_model: 'sale.order', active_id: id, active_ids: [id] } })).params.value; } finally { await call(s, 'ir.actions.server', 'unlink', [[action]]); }
  };
  assert.deepEqual(await run("record.order_line.write({'discount':   10})\n\nreturn record.read(['amount_untaxed', 'amount_total'])"), [{ id: 7, amount_untaxed: 1535.4, amount_total: 1535.4 }]);
  assert.deepEqual(await run("return record.read(['name', 'partner_id', 'date_order'])", true, 1), [{ id: 1, name: 'S00001', partner_id: [10, 'Acme Corporation'], date_order: { $datetime: (await call(s, 'sale.order', 'read', [[1], ['date_order']]))[0].date_order } }]);
  assert.deepEqual(await run("return env['sale.order'].search([('state', 'in', ('draft', 'sent'))], limit=2, order='name')"), { $recordset: 'sale.order', ids: [1, 2], names: ['S00001', 'S00002'], count: 2 });
  assert.equal(await run("return env['res.partner'].search_count([])"), await call(s, 'res.partner', 'search_count', [[]]));
  for (const code of ['return 6 * 7', "record.write({'name': 'x'})\nreturn record.name", 'return sum(records.mapped("amount_total"))']) {
    await assert.rejects(run(code), { message: 'This demo has no Python. Install Odoo Debug and run it on your Odoo.' });
  }
  await assert.rejects(run("record.order_line.write({'discount': 10})\nreturn record.read(['amount_untaxed', 'amount_total'])", false), /This demo has no Python/); // committed, it would have to change the order
  assert.equal(cleanPythonError('This demo has no Python.').wrapped, false);
  assert.deepEqual(await call(s, 'ir.actions.server', 'search', [[['name', '=', 'console']]]), []);
});

test('writes: what follows from them is kept up to date, or the write is refused', async () => {
  const s = createServer(data);
  await call(s, 'sale.order', 'write', [[7], { name: 'S7', client_order_ref: 'PO 1' }]);
  assert.deepEqual(await call(s, 'sale.order', 'read', [[7], ['display_name', 'client_order_ref']]), [{ id: 7, display_name: 'S7', client_order_ref: 'PO 1' }]);
  await assert.rejects(call(s, 'sale.order.line', 'write', [[14], { price_unit: 1 }]), /has no Python to compute .* again when price_unit changes/);
  // the rule that refuses S00007 to Marc Demo ("Personal Orders"), until he is its salesperson
  const personal = (id: number) => call(s, 'sale.order', 'search_count', [[['id', '=', 7], '|', ['user_id', '=', id], ['user_id', '=', false]]]);
  assert.equal(await personal(6), 0);
  await call(s, 'sale.order', 'write', [[7], { user_id: 6 }]);
  assert.equal(await personal(6), 1);
  assert.deepEqual((await call(s, 'sale.order', 'read', [[7], ['team_id']]))[0].team_id, [4, 'Pre-Sales']);
  // the group that opens every order to him, with what it implies
  const [, group] = await call(s, 'ir.model.data', 'check_object_reference', ['sales_team', 'group_sale_salesman_all_leads']);
  await call(s, 'res.users', 'write', [[6], { groups_id: [[4, group]] }]);
  assert.ok((await call(s, 'res.users', 'read', [[6], ['groups_id']]))[0].groups_id.includes(group));
  assert.ok((await call(s, 'res.groups', 'read', [[group], ['users']]))[0].users.includes(6));
  // a language of one's own, through the partner; a translation, given back
  await call(s, 'res.users', 'write', [[2], { lang: 'vi_VN' }]);
  assert.equal((await post(s, '/web/session/get_session_info')).result.user_context.lang, 'vi_VN');
  assert.equal((await call(s, 'sale.order', 'fields_get', [['date_order']], { attributes: ['string'] })).date_order.string, 'Ngày đặt hàng');
  await call(s, 'product.template', 'update_field_translations', [[1], 'name', { fr_FR: 'Essai' }]);
  assert.equal((await call(s, 'product.template', 'read', [[1], ['name']], { context: { lang: 'fr_FR' } }))[0].name, 'Essai');
  // a reload of the page: the changes come back
  const again = createServer(data, s.save());
  assert.equal((await call(again, 'sale.order', 'read', [[7], ['name']]))[0].name, 'S7');
  assert.equal((await post(again, '/web/session/get_session_info')).result.user_context.lang, 'vi_VN');
  assert.equal((await call(again, 'product.template', 'read', [[1], ['name']], { context: { lang: 'fr_FR' } }))[0].name, 'Essai');
});

test('what the demo lacks is said, as an Odoo error', async () => {
  const s = createServer(data);
  const lacks = async (model: string, method: string, args: unknown[], message: RegExp) => assert.rejects(call(s, model, method, args), (e: Error) => e.name === 'odoo.exceptions.UserError' && message.test(e.message) && /^This demo .* Install Odoo Debug and run it on your Odoo\.$/.test(e.message));
  await lacks('ir.module.module', 'button_immediate_install', [[5]], /installs, upgrades and uninstalls no module/);
  await lacks('sale.order', 'action_quotation_send', [[7]], /sends no email/);
  await lacks('sale.order', 'copy', [[7]], /has no Python to run sale\.order\.copy/);
  await lacks('sale.order', 'create', [{ partner_id: 11 }], /can't create Sales Order records/);
  await lacks('account.move', 'search', [[]], /leaves out the model account\.move \(Journal Entry\)/);
  await lacks('res.partner', 'read', [[11], ['name', 'image_1920']], /leaves out the files/);
  const r = await s.handle('/web/become');
  assert.equal(r.status, 303);
  assert.equal((await post(s, '/web/session/get_session_info')).result.uid, 1);
  assert.equal((await s.handle('/web/speedscope/1')).status, 404); // profiling not allowed: as Odoo
  assert.equal((await s.handle('/sale/static/description/index.html', { method: 'HEAD' })).status, 404);
});
