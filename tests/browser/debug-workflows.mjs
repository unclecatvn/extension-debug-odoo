// Real built extension + headless Chrome against an isolated, in-memory Odoo-shaped HTTP fixture.
// No real Odoo database, credentials or writes. Run after npm run build: npm run test:browser.
import assert from 'node:assert/strict';
import http from 'node:http';
import puppeteer from 'puppeteer';
import { EXT, isPanel, openPanel, settingsOf } from '../../tools/odoo.mjs';

const session = '2026-10-08 09:00:00 Fixture User';
let profiling = null;
let collected = '';
const fields = {
  id: { type: 'integer', string: 'ID', store: true },
  name: { type: 'char', string: 'Name', store: true },
  active: { type: 'boolean', string: 'Active', store: true },
  amount: { type: 'float', string: 'Amount', store: true },
  tag_ids: { type: 'many2many', string: 'Tags', relation: 'fixture.tag', store: true },
  same: { type: 'char', string: 'Same', store: true },
};
const records = {
  1: { id: 1, name: 'Record A', active: true, amount: 100, tag_ids: [1, 2], same: 'equal' },
  2: { id: 2, name: 'Record B', active: false, amount: 200, tag_ids: [2, 1], same: 'equal' },
};
// Separate from the records under comparison: one form with dependencies, relations and an omitted value.
const orderFields = {
  amount_total: { type: 'monetary', string: 'Total', store: true, readonly: true, depends: ['line_ids.price_subtotal'] },
  line_ids: { type: 'one2many', string: 'Lines', store: true, relation: 'fixture.order.line' },
  history_ids: { type: 'one2many', string: 'History', store: true, relation: 'fixture.order.history' },
  partner_id: { type: 'many2one', string: 'Customer', store: true, relation: 'res.partner', required: true },
  partner_city: { type: 'char', string: 'City', store: true, readonly: true, related: 'partner_id.city' },
  margin: { type: 'float', string: 'Margin', store: false, readonly: true, depends: ['amount_total'] },
  warning: { type: 'char', string: 'Warning', store: false, readonly: true, depends: ['margin'] },
  balance: { type: 'float', string: 'Balance', store: false, depends: ['amount_total'] },
  commission: { type: 'float', string: 'Commission', store: false, groups: 'base.group_system', depends: ['amount_total'] },
  note: { type: 'html', string: 'Terms', store: true },
  reference: { type: 'char', string: 'Reference', store: true },
  locked: { type: 'boolean', string: 'Locked', store: true },
  ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['extra_' + i, { type: 'integer', string: 'Extra ' + i, store: true }])),
};
const order = {
  id: 7, amount_total: 1706, line_ids: [18, 19, 9843], partner_id: [14, 'Azure'], partner_city: 'Paris',
  note: '<p>Delivery in <strong>7 days</strong></p>', balance: 0, reference: false, locked: false,
  history_ids: Array.from({ length: 350 }, (_, i) => 70000 + i),
  ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['extra_' + i, i])),
};
const profiles = [
  { id: 3, name: '/web/dataset/call_kw/fixture.record/read?x=1', duration: 0.9, sql_count: 8 },
  { id: 2, name: '/web/dataset/call_kw/fixture.record/read?x=2', duration: 0.3, sql_count: 4 },
  { id: 1, name: '/web/dataset/call_kw/fixture.record/search', duration: 0.2, sql_count: 2 },
].map((r) => ({ ...r, session, create_date: '2026-10-08 09:01:00' }));
const fixtureSql = JSON.stringify(Array(8).fill({ query: 'SELECT 1', time: 0.00375, stack: [['/srv/addons/fixture/models/record.py', 12, 'read']] }));
const requests = [];
const pendingResponses = [];
async function waitForPending(count = 1) {
  const deadline = Date.now() + 5000;
  while (pendingResponses.length < count && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(pendingResponses.length >= count, 'pending request reached fixture');
}
async function releaseResponse() {
  await waitForPending();
  pendingResponses.shift()();
}
const html = `<!doctype html><html><head><title>Debug workflow fixture</title></head><body class="o_web_client"><div class="o_form_view">Fixture only</div><script>
const props = {resModel:'fixture.record', resId:1, context:{lang:'en_US'}};
const controller = {props, currentState:{resId:1}, view:{type:'form'}, action:{res_model:'fixture.record',name:'Fixture',views:[[1,'form']]}};
const model = {root:{resModel:'fixture.record',selection:[]}};
window.odoo = {csrf_token:'fixture-only',debug:'1',__WOWL_DEBUG__:{root:{env:{services:{action:{currentController:controller},user:{context:{lang:'en_US'},userId:2}}},__owl__:{component:{props,model},children:{}}}}};
window.fixtureForm = (id, name='fixture.record') => {
  props.resModel=controller.action.res_model=model.root.resModel=name;
  controller.view.type='form';controller.currentState.resId=id;props.resId=id;history.pushState({},'', '/odoo/'+name+'/'+id);
};
window.fixtureSelect = (ids) => {controller.view.type='list';props.resId=null;model.root.selection=ids.map(resId=>({resId}));history.pushState({},'', '/odoo/fixture.record');};
</script></body></html>`;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://fixture');
  if (url.pathname === '/web/set_profiling') {
    if (url.searchParams.has('profile')) profiling = url.searchParams.get('profile') === '1' ? session : null;
    collected = url.searchParams.get('collectors');
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ session: profiling })); return;
  }
  if (req.method !== 'POST') {
    res.setHeader('Content-Type', 'text/html'); res.end(html); return;
  }
  let raw = ''; for await (const c of req) raw += c;
  const p = JSON.parse(raw).params ?? {};
  requests.push({ route: url.pathname, ...p });
  let result;
  if (url.pathname === '/web/session/get_session_info') result = {
    db: 'fixture', uid: 2, name: 'Fixture User', username: 'fixture', is_system: true,
    server_version: '19.0', server_version_info: [19, 0, 0, 'final', 0], user_context: { lang: 'en_US', tz: 'UTC' }, profile_session: profiling,
  };
  else if (url.pathname === '/fixture/slow') {
    await new Promise((resolve) => pendingResponses.push(resolve)); result = { done: true };
  } else if (url.pathname === '/fixture/error') {
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ jsonrpc: '2.0', error: { message: 'Fixture failure' } })); return;
  } else if (p.model === 'fixture.order' && p.method === 'fields_get') result = orderFields;
  else if (p.model === 'fixture.order' && p.method === 'read') result = [order];
  else if (p.model === 'ir.model.fields' && p.method === 'search_read' && p.args[0][0][2] === 'fixture.order') {
    result = [{ name: 'amount_total', modules: 'fixture_sale', index: false }];
  } else if (p.method === 'fields_get') result = p.model === 'fixture.record' ? fields
    : Object.fromEntries((p.kwargs?.allfields ?? []).map((f) => [f, { type: 'char' }]));
  else if (p.model === 'ir.config_parameter') result = '2099-01-01 00:00:00';
  else if (p.model === 'ir.profile') {
    if (p.method === 'read_group') result = [{ session, session_count: profiles.length }];
    else if (p.method === 'search_read') result = profiles;
    else if (p.method === 'read') result = p.args[0].map((id) => ({ id, sql: id === 3 ? fixtureSql : '[]', traces_async: '[]' }));
    else result = [];
  } else if (p.model === 'fixture.record' && p.method === 'get_metadata') result = [{ xmlids: [] }];
  else if (p.model === 'fixture.record' && p.method === 'read') result = p.args[0].flatMap((id) => records[id] ? [records[id]] : []);
  else result = [];
  res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ jsonrpc: '2.0', result }));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await puppeteer.launch({ enableExtensions: [EXT], pipe: true, defaultViewport: { width: 1440, height: 1000 } });
  const errors = [];
  const page = await browser.newPage();
  page.on('pageerror', (e) => { errors.push(String(e)); console.error('PAGE ERROR', String(e)); });
  const settings = await settingsOf(browser);
  await settings({ lang: 'en', theme: 'light' });
  await page.goto(`http://127.0.0.1:${server.address().port}/odoo/fixture.record/1`);
  console.log('Fixture loaded', await page.evaluate(() => ({odoo:!!window.odoo, hook:!!window.__odooDebugHook})));
  const panel = await openPanel(page);
  assert.ok(isPanel(panel));
  const click = (selector) => panel.$eval(selector, (n) => n.click());
  const clickText = async (selector, label) => {
    await panel.waitForFunction((selector, label) => [...document.querySelectorAll(selector)].some((n) => n.textContent.trim() === label), {}, selector, label);
    await panel.$$eval(selector, (ns, label) => ns.find((n) => n.textContent.trim() === label).click(), label);
  };
  const includes = (selector, value) => panel.waitForFunction((selector, value) => document.querySelector(selector)?.textContent.includes(value), {}, selector, value);
  await includes('#status', 'fixture.record');
  // The window mode: one button, its menu picks floating, docked, full screen (or its own window); the button says the mode.
  const pickMode = async (mode) => {
    await panel.waitForFunction(() => !document.querySelector('#win-mode').disabled); // enabled once the panel knows its tab
    await click('#win-mode');
    await panel.waitForFunction(() => document.querySelector('#win-menu').matches(':popover-open') && document.activeElement?.closest('#win-menu'));
    await click(`#win-menu [data-mode="${mode}"]`);
    if (mode !== 'window') await panel.waitForFunction((mode) => document.querySelector('#win-mode').dataset.mode === mode, {}, mode);
  };
  await pickMode('full');

  // The compact recorder sends the collector choice. Esc returns to the summary.
  await click('[data-tab="perf"]');
  await includes('#perf .perf-config', 'SQL · Python');
  await click('#perf .perf-config');
  await panel.waitForSelector('#perf .perf-options:popover-open:focus');
  assert.ok(await panel.$('#perf .perf-collectors button[disabled][aria-pressed=true]'));
  await clickText('#perf .perf-collectors button', 'QWeb');
  await includes('#perf .perf-config', 'SQL · Python · QWeb');
  await page.keyboard.press('Escape');
  await panel.waitForSelector('#perf .perf-config[aria-expanded=false]:focus');
  await clickText('#perf button', 'Start Profiling');
  await includes('#perf .perf-state', 'Recording');
  assert.equal(collected, 'sql,traces_async,qweb');
  await clickText('#perf button', 'Stop Profiling');
  await includes('#perf .perf-state', 'Off');
  assert.ok(await panel.$('#perf .perf-cleanup:not([open])'));
  await click('#perf .perf-cleanup summary');
  assert.equal(await panel.$$eval('#perf .perf-cleanup[open] .danger', (ns) => ns.length), 3);
  console.log('PASS Perf: collector picker, Escape, start and stop');

  // Aggregates and drilldown use the existing request details, including the baseline action.
  await clickText('#perf button', 'Group by method');
  // the filter bar counts the requests; the groups are the rows
  await includes('#perf', '3 requests');
  assert.equal(await panel.$$eval('#perf tr[data-id^="method:"]', (ns) => ns.length), 2, 'two groups');
  const values = await panel.$eval('#perf tr[data-id="method:fixture.record/read"]', (r) => [...r.cells].slice(1).map((c) => c.textContent));
  assert.deepEqual(values, ['2', '1.20 s', '600 ms', '12']);
  await click('#perf tr[data-id="method:fixture.record/read"]');
  await panel.waitForSelector('#perf tr[data-id="3"]');
  await click('#perf tr[data-id="3"]');
  await panel.waitForSelector('#perf .perf-diag');
  assert.equal(await panel.$$eval('#perf .fold:not([open])', (ns) => ns.length), 4);
  await click('#perf .perf-meta summary');
  assert.equal(await panel.$eval('#perf .perf-meta[open] code', (n) => n.textContent), profiles[0].name);
  assert.equal(await panel.$$eval('#perf .perf-totals .perf-total', (ns) => ns.length), 2);
  await includes('#perf .perf-time', 'SQL 30 ms');
  const samplesRead = () => requests.filter((r) => r.model === 'ir.profile' && r.method === 'read' && r.args[1].includes('traces_async')).length;
  assert.equal(samplesRead(), 0, 'no Python samples read for a collapsed table');
  await click('#perf .fold summary');
  await panel.waitForSelector('#perf .fold[open] .matrix');
  assert.equal(samplesRead(), 1);
  await clickText('#perf button', 'Set as Baseline');
  await includes('#perf', 'Baseline ✓');
  console.log('PASS Perf: grouped count/sum/median/SQL, drilldown, baseline');

  // A pending request stays one row on completion and preserves the edited body.
  await click('[data-tab="rpc"]');
  await clickText('#rpc button', 'Clear');
  const startRequest = () => page.evaluate(() => {
    void fetch('/fixture/slow', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', params: {} }) });
  });
  await startRequest();
  await includes('#rpc .list', 'Pending');
  await click('#rpc .list > li');
  await panel.waitForSelector('#rpc textarea');
  await panel.$eval('#rpc textarea', (n) => { n.value = '{"edited":true}'; });
  await panel.waitForFunction(() => parseInt(document.querySelector('#rpc .ms').textContent) >= 1000);
  await clickText('#rpc .seg button', 'Slow (≥ 1 s)');
  assert.equal(await panel.$$eval('#rpc .list > li:not([hidden])', (ns) => ns.length), 1);
  await releaseResponse();
  await includes('#rpc .answer', 'Recorded at');
  assert.equal(await panel.$$eval('#rpc .list > li', (ns) => ns.length), 1);
  assert.equal(await panel.$eval('#rpc textarea', (n) => n.value), '{"edited":true}');
  await clickText('#rpc .seg button', 'Pending');
  assert.equal(await panel.$$eval('#rpc .list > li:not([hidden])', (ns) => ns.length), 0);
  await startRequest();
  await includes('#rpc .list', 'Pending');
  await clickText('#rpc button', 'Clear');
  await releaseResponse();
  await page.evaluate(() => fetch('/fixture/error', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', params: {} }) }).then((r) => r.text()));
  await clickText('#rpc .seg button', 'Errors');
  await panel.waitForSelector('#rpc .list > li.is-err:not([hidden])');
  assert.equal(await panel.$$eval('#rpc .list > li', (ns) => ns.length), 1, 'Clear does not resurrect completed requests');
  console.log('PASS RPC: live pending/elapsed, status filters, completion merge, preserved edits, clear');

  // Fields: a three-column table when wide and two lines per summary in the floating panel.
  await click('[data-tab="record"]');
  await page.evaluate(() => window.fixtureForm(7, 'fixture.order'));
  const field = (name) => `#record .field-table > li[data-name="${name}"]`;
  const fieldBar = '#record [data-key="fields"] .filter-bar';
  const headings = () => panel.$$eval(`${fieldBar} .list-head > *`, (ns) => ns.filter((n) => n.offsetWidth).map((n) => n.textContent));
  const shownFields = () => panel.$$eval('#record .field-table > li:not([hidden])', (ns) => ns.map((n) => n.dataset.name));
  const total = field('amount_total');
  await panel.waitForSelector(total, { visible: true });
  const beforeFields = requests.length;
  const fieldLayout = () => panel.$eval(total, (li) => {
    const rect = (selector) => li.querySelector(selector).getBoundingClientRect();
    const name = rect('.row > .name'), value = rect('.value-cell .val'), label = rect('.fx-label'), def = rect('.fx-def');
    return {
      nameAndValue: value.left >= name.right && value.top < name.bottom,
      labelBelow: label.width > 0 && label.top >= name.bottom,
      definition: !def.width ? 'hidden' : def.left >= value.right ? 'column' : def.top >= name.bottom ? 'below' : 'overlap',
      fits: li.scrollWidth <= li.clientWidth,
    };
  });
  assert.deepEqual(await headings(), ['Field', 'Value', 'Definition']);
  assert.deepEqual(await fieldLayout(), { nameAndValue: true, labelBelow: true, definition: 'column', fits: true });
  await includes(`${total} .fx-def`, 'computed');
  await includes(`${field('partner_id')} .fx-def`, 'res.partner');
  assert.ok(await panel.$(`${field('partner_id')} a[href$="/odoo/res.partner/14"]`));
  await includes(`${field('partner_city')} .fx-def`, 'related');
  await includes(`${field('locked')} .value-cell`, 'false');
  await includes(`${field('reference')} .value-cell`, 'Empty');
  await includes(`${field('margin')} .value-cell`, 'Not read');
  await click(field('margin'));
  await includes(`${field('margin')} .detail`, 'Not returned');
  await click(field('commission'));
  await includes(`${field('commission')} .detail`, 'Restricted / not returned');
  await includes(`${field('commission')} .detail`, 'base.group_system');
  assert.ok(await panel.$(`${field('commission')} .fx-lock[aria-label*="base.group_system"]`));
  await click(field('note'));
  await includes(`${field('note')} .val`, 'Delivery in 7 days');
  await includes(`${field('note')} .detail .code`, '<strong>7 days</strong>');
  assert.equal(await panel.$(`${field('note')} strong`), null, 'markup remains text');

  await panel.$eval(total, (li) => li.focus());
  await page.keyboard.press('Enter');
  await includes(`${total} .detail`, 'line_ids.price_subtotal');
  await includes(`${total} .detail`, 'margin');
  await includes(`${total} .detail`, 'fixture_sale');
  assert.equal(await panel.$eval(total, (li) => li.innerText.match(/1706/g)?.length), 1, 'short value shown only once');
  assert.ok(!await panel.$eval(total, (li) => li.innerText.includes('warning')), 'first three only');
  await click(`${total} .fx-more summary`);
  assert.ok(await panel.$eval(total, (li) => li.innerText.includes('warning')), 'remaining transitive dependency');
  await panel.$eval(total, (li) => li.focus());
  await page.keyboard.press('Space');
  assert.ok(await panel.$(`${total}[aria-expanded=false]`));

  await pickMode('floating');
  await panel.waitForFunction(() => innerWidth < 760);
  assert.deepEqual(await fieldLayout(), { nameAndValue: true, labelBelow: true, definition: 'below', fits: true });
  const lines = field('line_ids');
  await includes(`${lines} .val`, '3 records');
  // Intercept clipboard writes inside the test frame, not the machine's real clipboard.
  const copied = await panel.evaluate((lines) => {
    const li = document.querySelector(lines);
    const texts = [], write = navigator.clipboard.writeText, exec = document.execCommand;
    navigator.clipboard.writeText = async (value) => { texts.push(value); };
    // A frame can also use the selected textarea fallback (clipboard-write policy).
    document.execCommand = (cmd) => {
      if (cmd !== 'copy') return false;
      texts.push(document.activeElement.value);
      return true;
    };
    try {
      li.querySelector('.name').click();
      li.querySelector('.val').click();
      document.querySelector('#record .fx-copy-json').click();
    } finally {
      navigator.clipboard.writeText = write;
      document.execCommand = exec;
    }
    return texts;
  }, lines);
  assert.equal(copied[0], 'line_ids');
  assert.deepEqual(JSON.parse(copied[1]), order.line_ids);
  assert.deepEqual(JSON.parse(copied[2]).partner_id, order.partner_id);
  assert.ok(await panel.$(`${lines}[aria-expanded=false]`), 'copying does not open the row');
  await click(`${lines} .fx-toggle`);
  await includes(`${lines} .detail`, '[18, 19, 9843]');
  const history = field('history_ids');
  await click(history);
  await panel.waitForSelector(`${history} .fx-more summary`);
  assert.ok(await panel.$eval(history, (li) => li.offsetHeight < 300 && !li.innerText.includes('70349')));
  await click(`${history} .fx-more summary`);
  assert.equal(await panel.$eval(`${history} .fx-more > div`, (n) => n.innerText), '[' + order.history_ids.join(', ') + ']');
  await click(`${history} .fx-more summary`);
  for (const [query, expected] of [['9843', 'line_ids'], ['res.partner', 'partner_id'], ['fixture_sale', 'amount_total'], ['false', 'locked'], ['70349', 'history_ids']]) {
    await panel.type(`${fieldBar} input`, query);
    assert.deepEqual(await shownFields(), [expected]);
    await page.keyboard.press('Escape');
  }
  const scrollDown = () => panel.$eval('main', (m) => { m.scrollTop = m.scrollHeight / 2; });
  const firstInView = () => panel.$eval(fieldBar, (bar) => {
    const first = document.querySelector('#record .field-table > li:not([hidden])');
    return Math.abs(first.getBoundingClientRect().top - bar.getBoundingClientRect().bottom) < 2;
  });
  await scrollDown();
  assert.equal(await firstInView(), false);
  await panel.type(`${fieldBar} input`, 'extra');
  assert.ok(await firstInView(), 'a search made halfway down the list starts at the first result');
  await page.keyboard.press('Escape');
  await scrollDown();
  await click(`${fieldBar} [data-filter="stored"]`);
  assert.ok(await firstInView(), 'a quick filter also reveals the first result');
  await click(`${fieldBar} [data-filter="computed"]`);
  assert.deepEqual(await shownFields(), ['amount_total', 'partner_city']);
  assert.ok(!requests.slice(beforeFields).some((r) => r.model), 'expansion and filtering perform no additional model reads');
  await pickMode('full');
  assert.deepEqual(await shownFields(), ['amount_total', 'partner_city']);
  await click(`${fieldBar} [data-filter="required"]`);
  assert.deepEqual(await shownFields(), []);
  await click('#record .filter-none [data-ref="clear"]');
  assert.deepEqual(await shownFields(), Object.keys(orderFields).sort());
  assert.ok(await panel.$(`${lines}[aria-expanded=true]`), 'filtering and resizing preserve expanded fields');
  await page.evaluate(() => window.fixtureForm(1));
  await includes('#status', 'fixture.record');
  console.log('PASS Record Fields: wide/narrow layout, values, dependency detail, raw copy, search and AND filters');

  // Saved record comparison, pin across navigation, and order-insensitive many2many values.
  const openCompare = async () => {
    await panel.waitForSelector('#record [data-key="compare"]');
    await panel.$eval('#record [data-key="compare"]', (n) => { n.open = true; n.dispatchEvent(new Event('toggle')); });
    await panel.waitForSelector('#record [data-key="compare"] [data-ref="pin"]');
  };
  await openCompare();
  await clickText('#record button', 'Pin current record');
  await includes('#record [data-key="compare"]', 'Pinned: fixture.record (#1)');
  await page.evaluate(() => window.fixtureForm(2));
  await includes('#status', '#2');
  await openCompare();
  await clickText('#record button', 'Compare with pinned');
  await includes('#record [data-key="compare"] table', 'Record B');
  assert.equal(await panel.$$eval('#record [data-key="compare"] tbody tr[data-status="same"]', (ns) => ns.length), 2);
  await click('#record [data-key="compare"] [data-ref="differences"]');
  assert.equal(await panel.$$eval('#record [data-key="compare"] tbody tr', (ns) => ns.length), 4);
  await page.evaluate(() => window.fixtureSelect([1, 2]));
  await includes('#status', 'list');
  await panel.waitForSelector('#record .field-table.no-values');
  assert.deepEqual(await headings(), ['Field', 'Definition']);
  assert.equal(await panel.$(`${fieldBar} [data-ref="copyJson"]`), null);
  await openCompare();
  await clickText('#record button', 'Compare selected');
  await includes('#record [data-key="compare"] table', 'Record B');
  await page.evaluate(() => window.fixtureSelect([1, 2, 3, 4, 5, 6]));
  await clickText('#record button', 'Compare selected');
  await includes('#record [data-key="compare"]', 'Select 2–5 different saved records');
  console.log('PASS Record: pin/navigation, list selection, differences-only, many2many order, >5 rejected');

  // Run two snippets, inspect the old immutable result, restore without executing, and save it.
  await click('[data-tab="code"]');
  await panel.waitForSelector('#code textarea.code');
  const setCode = (code) => panel.$eval('#code textarea.code', (n, code) => { n.value = code; n.dispatchEvent(new Event('input', {bubbles:true})); }, code);
  await setCode('return 11');
  await click('#code .run-split > .btn.primary'); // Run: its label also says the mode it runs in
  await includes('#code .ide-panel', '11');
  await setCode('return 22');
  await click('#code .run-split > .btn.primary');
  await includes('#code .ide-panel', '22');
  await click('#code [data-aside="history"]');
  await panel.waitForSelector('#code .history [data-ref="pick"]');
  const picks = await panel.$$('#code .history [data-ref="pick"]');
  assert.equal(picks.length, 2);
  await picks[1].evaluate((n) => n.click());
  await includes('#code [data-ref="detail"]', '11');
  // the run's code always in sight, painted as the editor paints it (numbered lines), no fold to open
  assert.equal(await panel.$eval('#code .history .code-view pre.hl', (n) => [...n.children].map((l) => l.textContent).join('\n')), 'return 11');
  assert.equal(await panel.$$eval('#code .history details', (ns) => ns.length), 0);
  await clickText('#code button', 'Restore code');
  assert.equal(await panel.$eval('#code textarea.code', (n) => n.value), 'return 11');
  await includes('#code .ide-panel', '22');
  assert.equal(await panel.$$eval('#code .history [data-ref="pick"]', (ns) => ns.length), 2, 'Restore does not run code');
  await clickText('#code button', 'Save as snippet…');
  // the panel's own dialog (ui/dialog.ts), not the browser's prompt(): the button works once a name is typed
  await panel.waitForSelector('dialog[open] input');
  assert.equal(await panel.$eval('dialog[open] button[value=ok]', (n) => n.disabled), true, 'Save Snippet waits for a name');
  await panel.$eval('dialog[open] input', (n) => { n.value = 'Fixture snippet'; n.dispatchEvent(new Event('input', { bubbles: true })); });
  await panel.$eval('dialog[open] button[value=ok]', (n) => n.click());
  await click('#code [data-aside="snippets"]');
  await includes('#code .snippets', 'Fixture snippet');
  await click('#code [data-aside="history"]');
  await clickText('#code button', 'Clear history');
  await includes('#code', 'No completed runs yet.');
  // the guide: Try it first, its example painted as the editor paints it; Insert into editor replaces the code in one
  // undo step
  await click('#code [data-aside="guide"]');
  await includes('#code .guide', 'Try it');
  const example = await panel.$eval('#code .guide .code-view pre.hl', (n) => [...n.children].map((l) => l.textContent).join('\n'));
  assert.match(example, /^return env\['res\.users'\]\.search_read\(/);
  const before = await panel.$eval('#code textarea.code', (n) => n.value);
  await clickText('#code .guide button', 'Insert into editor');
  assert.equal(await panel.$eval('#code textarea.code', (n) => n.value), example);
  assert.equal(await panel.$eval('#code textarea.code', (n) => { n.focus(); document.execCommand('undo'); return n.value; }), before, 'one undo step brings the code back');
  // The mode is a menu under Run's ▾ (ui/menu.ts, as the window mode's): picking Allow writes turns Run red and the
  // status bar says it; Esc closes the menu alone, its button focused again.
  await click('#code .run-mode');
  await panel.waitForFunction(() => document.activeElement?.closest('#code .menu') && document.activeElement.getAttribute('aria-checked') === 'true');
  await clickText('#code .menu [role=menuitemradio]', 'Allow writes');
  await panel.waitForFunction(() => document.querySelector('#code .run-split > .btn').textContent === 'Run · Allow writes'
    && document.querySelector('#code .run-split > .btn').classList.contains('danger') && !document.querySelector('#code .ide-status > .writes').hidden);
  await click('#code .run-mode');
  await panel.waitForFunction(() => document.activeElement?.closest('#code .menu'));
  assert.ok(await panel.$('#code .menu [role=menuitemcheckbox]'), 'Auto Refresh is offered in a writing mode');
  await page.keyboard.press('Escape');
  await panel.waitForFunction(() => !document.querySelector('#code .menu:popover-open') && document.activeElement?.classList.contains('run-mode'));
  assert.equal(await panel.$eval('#win-mode', (n) => n.dataset.mode), 'full', 'Esc in the mode menu leaves full screen alone');
  await click('#code .run-mode');
  await clickText('#code .menu [role=menuitemradio]', 'Read-only');
  // the file tabs: each language keeps its own code
  await clickText('#code .ide-tabs button', 'console.py');
  await panel.waitForFunction(() => document.querySelector('#code .ide-tabs [aria-selected=true]').textContent === 'console.py');
  await clickText('#code .ide-tabs button', 'console.js');
  assert.equal(await panel.$eval('#code textarea.code', (n) => n.value), 'return 11');
  console.log('PASS Code: snapshots, inspect/restore without rerun, save snippet, clear, the guide example inserted');

  // The editor's splitter (ui/splitter.ts): dragged, the editor is as much wider; ← moves it a step back; Enter resets it.
  if (await panel.$eval('#code .ide-aside', (n) => !n.hidden)) await click('#code [data-aside][aria-pressed=true]');
  const edWidth = () => panel.$eval('#code .ide-editor > .editor', (n) => Math.round(n.getBoundingClientRect().width));
  assert.equal(await panel.$eval('#code .ide-sash-ed', (n) => `${n.getAttribute('role')} ${n.getAttribute('aria-orientation')} ${n.tabIndex}`), 'separator vertical 0');
  const sash = await panel.$eval('#code .ide-sash-ed', (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const frameBox = await (await panel.frameElement()).boundingBox();
  const width0 = await edWidth();
  await page.mouse.move(frameBox.x + sash.x, frameBox.y + sash.y);
  await page.mouse.down();
  await page.mouse.move(frameBox.x + sash.x + 120, frameBox.y + sash.y, { steps: 4 });
  await page.mouse.up();
  assert.equal(await edWidth(), width0 + 120, 'dragging the splitter widens the editor');
  await panel.$eval('#code .ide-sash-ed', (n) => n.focus());
  await page.keyboard.press('ArrowLeft');
  assert.equal(await edWidth(), width0 + 104, '← moves the splitter one step');
  await page.keyboard.press('Enter');
  await panel.waitForFunction((w) => Math.round(document.querySelector('#code .ide-editor > .editor').getBoundingClientRect().width) === w, {}, width0);
  console.log('PASS Code: the editor\'s splitter dragged, moved with ←, reset with Enter');

  // The result under the code (code.dock.ts): the strip's toggle moves it there, its splitter sets the editor's height;
  // dragged by its tab bar to the top of the end half, it goes back beside the code, the tab pressed not opened.
  const box = (sel) => panel.$eval(sel, (n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const dockIs = (d) => panel.waitForFunction((d) => document.querySelector('#code .ide').dataset.dock === d && !document.querySelector('.ide-drop'), {}, d);
  await click('#code .ide-dock');
  await dockIs('bottom');
  const [edBox, resBox] = [await box('#code .ide-editor > .editor'), await box('#code .ide-panel')];
  assert.ok(resBox.y >= edBox.y + edBox.h - 1 && Math.abs(resBox.x - edBox.x) < 1 && Math.abs(resBox.w - edBox.w) < 1, 'the result under the editor, as wide');
  assert.equal(await panel.$eval('#code .ide-dock', (n) => n.getAttribute('aria-pressed')), 'true');
  await panel.$eval('#code .ide-sash-b', (n) => n.focus());
  await page.keyboard.press('ArrowUp');
  assert.equal(Math.round((await box('#code .ide-editor > .editor')).h), Math.round(edBox.h) - 16, '↑ moves the splitter over the result one step');
  await page.keyboard.press('Enter');
  const opened = await panel.$eval('#code .ide-panel .ide-ptabs [aria-selected=true]', (n) => n.textContent);
  const [tabBox, ideBox] = [await box('#code .ide-panel .ide-ptabs button:last-child'), await box('#code .ide')];
  await page.mouse.move(frameBox.x + tabBox.x + 8, frameBox.y + tabBox.y + 8);
  await page.mouse.down();
  await page.mouse.move(frameBox.x + ideBox.x + ideBox.w * 0.9, frameBox.y + ideBox.y + ideBox.h * 0.2, { steps: 6 });
  assert.ok(await panel.$('.ide-drop .ide-drop-zone:not([hidden])'), 'dragging: where the result will land is shown');
  await page.mouse.up();
  await dockIs('side');
  assert.equal(await panel.$eval('#code .ide-panel .ide-ptabs [aria-selected=true]', (n) => n.textContent), opened, 'the drag opened no tab');
  console.log('PASS Code: the result moved under the code (toggle), its splitter, dragged back beside it by its tab bar');

  // Docked to the side: the page makes room (its root's right margin is the frame's width) and gives it back when undocked.
  const dockState = async () => ({ mode: await panel.$eval('#win-mode', (n) => n.dataset.mode), margin: await page.evaluate(() => document.documentElement.style.marginRight), width: (await (await panel.frameElement()).boundingBox()).width });
  await pickMode('docked');
  const docked = await dockState();
  assert.equal(docked.margin, `${docked.width}px`);
  assert.equal(await panel.$eval('#win-menu [data-mode="docked"]', (n) => n.getAttribute('aria-checked')), 'true');
  // Esc closes the menu alone, its button focused again: full screen is left by a second Esc only.
  await pickMode('full');
  await click('#win-mode');
  await panel.waitForFunction(() => document.activeElement?.closest('#win-menu'));
  await page.keyboard.press('Escape');
  await panel.waitForFunction(() => !document.querySelector('#win-menu').matches(':popover-open') && document.activeElement?.id === 'win-mode');
  assert.equal(await panel.$eval('#win-mode', (n) => n.dataset.mode), 'full');
  await page.keyboard.press('Escape');
  await panel.waitForFunction(() => document.querySelector('#win-mode').dataset.mode === 'docked'); // back to where it was
  await pickMode('floating');
  assert.deepEqual({ ...(await dockState()), width: 0 }, { mode: 'floating', margin: '', width: 0 });
  console.log('PASS window mode: docked (page margin = frame width), full screen, Esc closes the menu only, floating');
  // Drills into the grouped request UI (the panel full screen here, narrow below).
  await pickMode('full');
  await click('[data-tab="perf"]');
  await includes('#perf', '3 requests');
  assert.equal(await panel.$$eval('#perf tr[data-id^="method:"]', (ns) => ns.length), 2, 'two groups');
  await panel.waitForSelector('#perf tr[data-id="method:fixture.record/search"]');
  await click('#perf tr[data-id="method:fixture.record/search"]');
  await panel.waitForSelector('#perf tr[data-id="1"]');
  await click('#perf tr[data-id="1"]');
  await includes('#perf', 'Set as Baseline');
  // The panel made narrow again: the group opened stays opened, in place of the list under a back bar; Back returns to the list, its row focused.
  await pickMode('floating');
  await panel.waitForFunction(() => !matchMedia('(min-width: 900px)').matches);
  assert.deepEqual(await panel.$eval('#perf .groups-md', (n) => [n.classList.contains('showing-detail'), n.querySelector('.groups-list').getBoundingClientRect().height, n.querySelector('.pane-back button').textContent]), [true, 0, 'Back']);
  assert.equal(await panel.$eval('#perf .filter-bar', (n) => n.offsetHeight), 0, 'filters leave room for the detail');
  await click('#perf .pane-back button');
  assert.ok(await panel.$eval('#perf .filter-bar', (n) => n.offsetHeight), 'Back restores the filters');
  assert.deepEqual(await panel.evaluate(() => [document.querySelector('#perf .groups-md').classList.contains('showing-detail'), document.querySelector('#perf .groups-list').getBoundingClientRect().height > 0, document.activeElement.dataset.id]), [false, true, 'method:fixture.record/search']);
  await pickMode('full'); // and full screen again for what follows
  if (process.env.SMOKE_SCREENSHOT) await page.screenshot({path: process.env.SMOKE_SCREENSHOT});
  console.log('PASS narrow-panel Perf drilldown');
  // The newly added template labels and dynamic strings also render in Vietnamese.
  await settings({lang:'vi'});
  await panel.waitForFunction(() => document.documentElement.lang === 'vi');
  await clickText('#perf button', 'Nhóm theo phương thức');
  await includes('#perf', '3 request');
  assert.equal(await panel.$$eval('#perf tr[data-id^="method:"]', (ns) => ns.length), 2, 'two groups');
  await click('[data-tab="code"]');
  await panel.waitForSelector('#code [data-aside="history"]');
  assert.equal(await panel.$eval('#code [data-aside="history"]', (n) => n.getAttribute('aria-label')), 'Lịch sử');
  await click('#code [data-aside="history"]');
  await includes('#code .aside-head', 'Xoá lịch sử');
  await includes('#code', 'Chưa có lần chạy nào hoàn tất.');
  console.log('PASS Vietnamese labels and memory-only history after panel reload');
  // The detached panel survives document replacement: old pending calls become unknown/interrupted,
  // while calls from the new document (arriving before the debounced refresh) remain pending.
  await settings({lang:'en'});
  await panel.waitForFunction(() => document.documentElement.lang === 'en');
  const detachedTarget = browser.waitForTarget((t) => t.type() === 'page' && /\/panel\/index.html\?tab=/.test(t.url()));
  await pickMode('window'); // once the (reloaded) panel knows its tab
  const detached = await (await detachedTarget).page();
  detached.on('pageerror', (e) => errors.push(String(e)));
  await detached.waitForSelector('#rpc .seg');
  await detached.$eval('[data-tab="rpc"]', (n) => n.click());
  // the Clear chip (the search box has its own small data-ref="clear" button)
  await detached.$$eval('#rpc button', (ns) => ns.find((n) => n.textContent.trim() === 'Clear').click());
  await startRequest();
  await detached.waitForSelector('#rpc .list > li [data-ref="state"] .pill');
  await waitForPending();
  await page.reload();
  await startRequest();
  await detached.waitForFunction(() => document.querySelector('#rpc .list')?.textContent.includes('Response unavailable'));
  assert.equal(await detached.$$eval('#rpc .list > li', (ns) => ns.length), 2);
  assert.equal(await detached.$$eval('#rpc .list > li [data-ref="state"]', (ns) => ns.filter((n) => n.textContent === 'Pending').length), 1, 'new document pending call is not interrupted');
  assert.equal(await detached.$$eval('#rpc .list > li.is-err', (ns) => ns.length), 0, 'unavailable does not claim a server error');
  await releaseResponse(); // old document: response no longer observed
  await releaseResponse(); // new document: normal completion
  await detached.waitForFunction(() => [...document.querySelectorAll('#rpc .list > li [data-ref="state"]')].every((n) => n.textContent !== 'Pending'));
  console.log('PASS detached RPC document replacement and new-document pending isolation');
  // A Back/Forward Cache restore reuses an older timeOrigin. New requests on the restored page stay live.
  const beforeBack = await page.evaluate(() => performance.timeOrigin);
  await page.goto(`http://127.0.0.1:${server.address().port}/odoo/fixture.record/back`);
  await startRequest();
  await waitForPending();
  await page.goBack();
  const restored = await page.evaluate((before) => performance.timeOrigin === before, beforeBack);
  await startRequest();
  await detached.waitForFunction(() => {
    const states = [...document.querySelectorAll('#rpc .list > li [data-ref="state"]')];
    return states[0]?.textContent === 'Pending' && states.filter((n) => n.textContent === 'Pending').length === 1;
  });
  await releaseResponse();
  await releaseResponse();
  await detached.waitForFunction(() => [...document.querySelectorAll('#rpc .list > li [data-ref="state"]')].every((n) => n.textContent !== 'Pending'));
  console.log(`PASS detached RPC Back navigation (${restored ? 'BFCache restored older document' : 'fresh document; older-origin case covered by unit test'})`);
  assert.deepEqual(errors, [], 'no browser runtime errors');
  assert.equal(requests.some((r) => ['create', 'write', 'unlink'].includes(r.method)), false, 'fixture smoke never writes data');
  console.log('PASS built-extension browser smoke (isolated fixture, not live Odoo)');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
