// node tools/demo-data.mjs: records website/demo/data.json, the snapshot website/demo/server.js answers from, on the Odoo
// of tools/compose.yml (Sales + CRM with demo data, a throwaway: it installs languages, runs orders through their states
// and turns the profiler on), then checks it: the real extension (dist/: npm run build first) is driven through its nine
// tabs on that Odoo, and every answer it got is compared with the demo's. The pairs worth keeping go to
// tests/unit/website/demo-server.fixture.json.
//   ODOO_VERSION=18 docker compose -f tools/compose.yml up -d --wait && node tools/demo-data.mjs
// What was recorded stays in $DEMO_RAW (default: a folder of the system's temp) and is not asked again: the next run only
// packs and checks. A new recording needs a fresh database and an empty $DEMO_RAW. $EXT: another build than dist/.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { isDeepStrictEqual as same } from 'node:util';
import puppeteer from 'puppeteer';
import { createServer, openColumn } from '../website/demo/server.js';
import { EXT, ODOO, isPanel, openForm, openPanel, settingsOf } from './odoo.mjs';
import { pythonProgram } from '../src/features/code/code.logic.ts';

const RAW = process.env.DEMO_RAW || join(tmpdir(), 'odoo-demo-data');
const OUT = new URL('../website/demo/data.json', import.meta.url);
const FIXTURE = new URL('../tests/unit/website/demo-server.fixture.json', import.meta.url);
const LANGS = ['en_US', 'vi_VN', 'fr_FR', 'de_DE', 'es_ES', 'ja_JP', 'ar_001'];
mkdirSync(RAW, { recursive: true });

// ---------- the real Odoo ----------

let cookie = '';
/** fetch, again while Odoo restarts (it does so by itself at its memory limit). */
async function ask(url, options, tries = 30) {
  try { return await fetch(ODOO + url, options); } catch (e) { if (!tries) throw e; await new Promise((ok) => setTimeout(ok, 2000)); return ask(url, options, tries - 1); }
}
async function send(route, params) {
  const r = await ask(route, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ jsonrpc: '2.0', method: 'call', id: 1, params }) });
  cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
  return r.json();
}
async function rpc(route, params) {
  const r = await send(route, params);
  if (r.error) throw Object.assign(new Error(r.error.data?.message || r.error.message), { data: r.error.data });
  return r.result;
}
const call = (model, method, args = [], kwargs = {}) => rpc(`/web/dataset/call_kw/${model}/${method}`, { model, method, args, kwargs });

/** Python on the server, as the panel's console runs it: a server action, deleted after; a dry run, rolled back. */
async function python(code, context = {}) {
  const [model] = await call('ir.model', 'search', [[['model', '=', context.active_model ?? 'res.users']]]);
  const id = await call('ir.actions.server', 'create', [{ name: 'demo-data', model_id: model, state: 'code', code: pythonProgram(code, true) }]);
  try { return (await call('ir.actions.server', 'run', [[id]], { context })).params.value; } finally { await call('ir.actions.server', 'unlink', [[id]]); }
}

/** `fn`'s answer, kept in RAW: recorded once. */
async function raw(name, fn) {
  const file = join(RAW, `${name}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  console.log(`recording ${name}`);
  const v = await fn();
  writeFileSync(file, JSON.stringify(v));
  return v;
}

// ---------- what is recorded ----------

/** Models left out of the snapshot though they have rows: technical ones nobody opens, or big ones. */
const ABSENT = ['ir.attachment', 'ir.model.constraint', 'ir.model.relation', 'ir.model.fields.selection', 'ir.actions.actions', 'ir.actions.act_window_close',
  'res.country.state', 'mail.mail', 'mail.tracking.value', 'ir.cron.progress', 'ir.cron.trigger', 'res.device', 'res.device.log', 'res.users.log', 'ir.profile', 'base.language.install',
  'account.bank.statement.line', 'account.bank.statement', 'digest.tip', 'spreadsheet.dashboard', 'crm.lead.scoring.frequency', 'payment.method', 'mail.message', 'mail.notification', 'mail.followers'];

await rpc('/web/session/authenticate', { db: 'e2e', login: 'admin', password: 'admin' });
const get = async (path) => { const r = await ask(path, { headers: { cookie } }); return { status: r.status, text: await r.text() }; };

// Once, on the fresh database: the languages, and a change of S00007 its chatter tells (Marc Demo sold it before
// Mitchell Admin took it over: why Marc can't open it any more).
await raw('prepared', async () => {
  const ids = await call('res.lang', 'search', [[['code', 'in', LANGS]]], { context: { active_test: false } });
  await call('base.language.install', 'lang_install', [[await call('base.language.install', 'create', [{ lang_ids: [[6, 0, ids]], overwrite: false }])]]);
  const quiet = { context: { mail_auto_subscribe_no_notify: true, mail_create_nosubscribe: true } };
  const [before] = await call('sale.order', 'read', [[7], ['team_id', 'message_follower_ids']]);
  for (const user_id of [6, 2]) await call('sale.order', 'write', [[7], { user_id }], quiet);
  const [extra] = await call('mail.message', 'search', [[['model', '=', 'sale.order'], ['res_id', '=', 7], ['tracking_value_ids', '!=', false]]], { order: 'id' });
  await call('mail.message', 'unlink', [[extra]]);
  await call('mail.followers', 'unlink', [await call('mail.followers', 'search', [[['res_model', '=', 'sale.order'], ['res_id', '=', 7], ['id', 'not in', before.message_follower_ids]]])]);
  const [after] = await call('sale.order', 'read', [[7], ['team_id', 'message_follower_ids', 'user_id']]);
  return { before, after };
});

const meta = await raw('meta', () => python(`out = {}
for name in env.registry:
    m = env[name]
    out[name] = {'rec': m._rec_name, 'search': list(m._rec_names_search or []), 'parent': m._parent_name, 'inherits': dict(m._inherits), 'order': m._order, 'abstract': m._abstract,
        'transient': m._transient, 'expand': [f.name for f in m._fields.values() if f.group_expand], 'by_term': [f.name for f in m._fields.values() if f.translate and f.translate is not True], 'label': m._description, 'count': 0 if m._abstract or m._transient or not m._auto else env[name].sudo().with_context(active_test=False).search_count([])}
return out`));
const fields = await raw('fields', async () => {
  const out = {};
  for (const m of Object.keys(meta)) out[m] = await call(m, 'fields_get');
  return out;
});
const fieldRows = await raw('ir.model.fields', () => call('ir.model.fields', 'search_read', [[]], { order: 'id' }));
const selectionRows = await raw('ir.model.fields.selection', () => call('ir.model.fields.selection', 'search_read', [[]], { order: 'id' }));
const rows = await raw('rows', async () => {
  const out = {};
  for (const [m, { count }] of Object.entries(meta)) {
    if (!count || ABSENT.includes(m) || ['ir.model.fields', 'ir.model.data'].includes(m)) continue;
    const context = { active_test: false, bin_size: true };
    try {
      const ids = await call(m, 'search', [[]], { order: 'id', context });
      // what read() gives when no field is named: a few virtual ones are left out
      const names = await call(m, 'read', [ids], { context }).then((r) => Object.keys(r[0]), async () => {
        const ok = []; // a field that fails (a sales team's graph): left out
        for (const f of Object.keys(fields[m])) if (await call(m, 'read', [ids, [f]], { context }).then(() => true, () => false)) ok.push(f);
        return ok;
      });
      out[m] = { names, rows: await call(m, 'read', [ids, names], { context }) };
    } catch (e) { console.log(`  ${m}: ${e.message.split('\n')[0]}`); }
  }
  return out;
});
const xmlids = await raw('ir.model.data', () => call('ir.model.data', 'search_read', [[]], { fields: ['module', 'name', 'model', 'res_id', 'noupdate', 'create_date', 'write_date', 'create_uid', 'write_uid'], order: 'id' }));
/** An answer without the tokens Odoo signs its pictures with. */
const untold = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'avatar_128_access_token' ? undefined : x)));
const session = { ...untold(await raw('session', () => rpc('/web/session/get_session_info', {}))), iap_company_enrich: false }; // asked once per database


/** The screens the demo opens: actions (xmlid), with every view the webclient asks for. */
const SCREENS = ['sale.action_orders', 'sale.action_quotations_with_onboarding', 'contacts.action_contacts', 'sale.product_template_action',
  'crm.crm_lead_action_pipeline', 'base.action_res_users', 'base.action_res_groups', 'base.action_res_company_form',
  'base.open_module_tree', 'base.res_lang_act_window', 'base.action_model_model', 'base.action_model_fields', 'base.action_rule', 'base.ir_access_act', 'base.action_ui_view', 'base.grant_menu_access',
  'base.action_model_data', 'base.ir_cron_act', 'base.ir_action_window', 'base.action_server_action', 'base.ir_action_report', 'base.ir_config_list_action', 'base.ir_sequence_form', 'mail.action_email_template_tree_all'];
/** The dialogs of an order's buttons (Cancel, Create Invoice), and what they open with for each order. */
const WIZARDS = { 'sale.order.cancel': 'sale.sale_order_cancel_view_form', 'sale.advance.payment.inv': 'sale.view_sale_advance_payment_inv' };
const DRAWN = ['list', 'form', 'kanban', 'search'];
const views = await raw('views', async () => {
  const out = [];
  for (const xmlid of SCREENS) {
    const action = await rpc('/web/action/load', { action_id: xmlid });
    const list = [...action.views, [action.search_view_id?.[0] ?? false, 'search']];
    const kwargs = (l) => ({ views: l, options: { toolbar: true, load_filters: true, action_id: action.id } });
    out.push({ model: action.res_model, asked: list, one: Object.fromEntries(await Promise.all(list.map(async (v) => [v[1], await call(action.res_model, 'get_views', [], kwargs([v]))]))) });
    if (list.some(([id]) => id)) { // each type's default view too: what a screen opened without an action shows
      const plain = list.map(([, t]) => [false, t]);
      out.push({ model: action.res_model, asked: plain, one: Object.fromEntries(await Promise.all(plain.map(async (v) => [v[1], await call(action.res_model, 'get_views', [], kwargs([v]))]))) });
    }
  }
  for (const [model, xmlid] of Object.entries(WIZARDS)) { // a dialog: its form alone
    const [, id] = await call('ir.model.data', 'check_object_reference', xmlid.split('.'));
    for (const v of [[id, 'form'], [false, 'form']]) out.push({ model, asked: [v], one: { form: await call(model, 'get_views', [], { views: [v], options: { toolbar: true } }) } });
  }
  return out;
});

const other = await raw('other', async () => ({
  manager: (await get('/web/database/manager')).text, menus: JSON.parse((await get('/web/webclient/load_menus/1')).text),
  updateList: await call('ir.module.module', 'update_list'),
  cancelWizard: await rpc('/web/dataset/call_button/sale.order/action_cancel', { model: 'sale.order', method: 'action_cancel', args: [[7]], kwargs: {} }),
  // the traceback every call_kw begins with
  traceback: (await send('/web/dataset/call_kw/sale.order/search', { model: 'sale.order', method: 'search', args: [[]], kwargs: { order: 'nothing' } })).error.data.debug,
  indexHtml: await rows['ir.module.module'].rows.reduce(async (list, { name }) => [...await list, ...((await ask(`/${name}/static/description/index.html`, { method: 'HEAD', headers: { cookie } })).ok ? [name] : [])], []),
}));

/** The sales team an order takes with its salesperson. */
const teams = await raw('teams', () => python("return {str(u.id): env['crm.team']._get_default_team_id(user_id=u.id).id for u in env['res.users'].with_context(active_test=False).search([])}"));

const wizards = await raw('wizards', async () => {
  const out = {};
  for (const model of Object.keys(WIZARDS)) {
    const names = Object.keys(views.find((v) => v.model === model).one.form.models[model].fields).filter((n) => !['id', 'write_date'].includes(n));
    for (const { id } of rows['sale.order'].rows) {
      const context = { active_model: 'sale.order', active_id: id, active_ids: [id], default_order_id: id, ...(model === 'sale.order.cancel' && { default_template_id: other.cancelWizard.context.default_template_id }) };
      (out[model] ??= {})[id] = (await call(model, 'onchange', [[], {}, [], Object.fromEntries(names.map((n) => [n, {}]))], { context })).value;
    }
  }
  return out;
});

// ---------- translations ----------

/** Models whose texts are recorded in every language: the field labels, the translated fields. */
const TRANSLATED = ['sale.order', 'sale.order.line'];
const labels = await raw('labels', async () => {
  const out = {};
  for (const lang of LANGS.slice(1)) for (const m of TRANSLATED) (out[lang] ??= {})[m] = await call(m, 'fields_get', [], { attributes: ['string', 'selection'], context: { lang } });
  return out;
});
const translations = await raw('translations', async () => {
  const out = {};
  for (const m of [...TRANSLATED, 'product.template', 'ir.ui.menu', 'crm.stage', 'uom.uom']) {
    const names = rows[m].names.filter((n) => fields[m][n].translate === true && fields[m][n].store && n !== 'help');
    if (names.length) out[m] = Object.fromEntries(await Promise.all(LANGS.slice(1).map(async (lang) => [lang, await call(m, 'read', [rows[m].rows.map((r) => r.id), names], { context: { lang } })])));
  }
  return out;
});
/** The views' terms, for the screens a visitor starts from. */
const terms = await raw('terms', async () => {
  const out = {};
  for (const v of rows['ir.ui.view'].rows) {
    if (v.model !== 'sale.order' || !DRAWN.includes(v.type)) continue;
    out[v.id] = (await call('ir.ui.view', 'get_field_translations', [[v.id], 'arch_db'], { langs: LANGS.slice(1) }))[0];
  }
  return out;
});
/** The webclient's own texts on the demo's pages: their translations, of the thousands a language has. */
const UI = ['New', 'Save', 'Discard', 'Cancel', 'Delete', 'Duplicate', 'Archive', 'Action', 'Actions', 'Print', 'Search...', 'Filters', 'Group By', 'Favorites', 'Close', 'Ok', 'Edit', 'Add a line', 'Loading', 'Send message',
  'Log note', 'Activities', 'Log an internal note…', 'Yes', 'No', 'Total', 'Open', 'Settings', 'Preferences', 'Log out', 'My Preferences', 'Discuss', 'Invalid Operation', 'Access Error', 'Follow', 'Following', 'Today', 'Untaxed Amount', 'Terms and conditions...'];
const webTerms = await raw('webTerms', async () => Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, JSON.parse((await get(`/web/webclient/translations/1?lang=${l}`)).text)]))));

// ---------- the chatter, the profiler, the order's states ----------

const CHATTER = ['sale.order', 'res.partner'];
const chatter = untold(await raw('chatter', async () => {
  const out = { data: await rpc('/mail/data', { init_messaging: {}, failures: true, systray_get_activities: true, context: session.user_context }), threads: {} };
  for (const m of CHATTER) for (const { id } of rows[m].rows) {
    out.threads[`${m},${id}`] = [
      await rpc('/mail/thread/data', { thread_model: m, thread_id: id, request_list: ['activities', 'attachments', 'followers', 'scheduledMessages', 'suggestedRecipients'] }),
      await rpc('/mail/thread/messages', { thread_model: m, thread_id: id, limit: 30 }),
    ];
  }
  return out;
}));
/** What the console answers to code only Python can run, on each order: dry runs, rolled back as the panel's are. */
const PYTHON = {
  discount: "record.order_line.write({'discount': 10})\nreturn record.read(['amount_untaxed', 'amount_total'])",
  name: "record.write({'name': record.name + ' (test)'})\nreturn record.read(['name'])",
};
const ACCESS = "ops = {}\nfor op in ('read', 'write', 'create', 'unlink'):\n    ops[op] = record.has_access(op)\nreturn ops";
const TIMED = "t = time.time()\nenv['res.partner'].search([]).mapped('display_name')\nreturn {'seconds': round(time.time() - t, 3)}";
/** The panel's own snippets and examples (src/features/code/code.snippets.ts), and a few lines of the same kind. */
const CONSOLE = {
  js: ['return record.read()', "return records.read(['display_name'])", "const rows = await model.search_read([], ['state'])\nconst count = {}\nfor (const r of rows) count[r.state] = (count[r.state] || 0) + 1\nreturn count",
    "return env['res.partner'].search_read([['email', '=', false]], ['display_name', 'email'], { limit: 50 })", "const ops = {}\nfor (const op of ['read', 'write', 'create', 'unlink']) ops[op] = await record.call('has_access', [op])\nreturn ops",
    "return env.ref('base.main_company')", "return env['res.users'].search_read([], ['name', 'login', 'login_date'], { limit: 5 })", "const p = await record.partner_id\nprint(await p.name)\nreturn env['sale.order'].read_group([], ['amount_total'], ['state'])"],
  python: ["return record.read()[0] if record else 'Open a record first'", 'return records', "groups = model._read_group([], ['state'], ['__count'])\nreturn [{'state': state, 'count': count} for state, count in groups]",
    "return env['res.partner'].search_read([('email', '=', False)], ['display_name', 'email'], limit=50)", "return env.ref('base.main_company')", "return env['res.users'].search_read(\n    [],\n    ['name', 'login', 'login_date'],\n    limit=5,\n)",
    "return record.read(['name', 'partner_id', 'date_order'])", "return env['sale.order'].search([('state', '=', 'sale')], limit=3)", "return env['sale.order'].search_count([])"],
};

// ---------- the real extension, driven ----------

/** Every tab, its views, users, modules, code runs and searches, on S00007, a customer and the list of orders: each
 * request with its answer. */
const pairs = await raw('pairs', async () => {
  const browser = await puppeteer.launch({ enableExtensions: [process.env.EXT || EXT], pipe: true, defaultViewport: { width: 1440, height: 900 } });
  const out = [];
  try {
    const page = await browser.newPage();
    page.on('dialog', (d) => d.accept());
    await (await settingsOf(browser))({ lang: 'en', theme: 'light' });
    let step = '', panel;
    const live = new Set();
    page.on('request', (r) => { if (['xhr', 'fetch'].includes(r.resourceType()) && !/websocket|longpolling|bus/.test(r.url())) live.add(r); });
    page.on('requestfailed', (r) => { live.delete(r); });
    page.on('requestfinished', async (req) => {
      live.delete(req);
      const u = new URL(req.url());
      if (!['xhr', 'fetch'].includes(req.resourceType()) || !/^\/(web|mail)\/|static\/description/.test(u.pathname) || /\.(png|ico|js|css)$|authenticate/.test(u.pathname)) return;
      const r = req.response();
      const answer = req.method() === 'HEAD' ? '' : await r.text().catch(() => null);
      if (answer !== null) out.push({ step, url: u.pathname + u.search, method: req.method(), body: req.postData() ?? null, status: r.status(), answer });
    });
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const idle = async () => {
      for (let calm = 0, i = 0; calm < 4 && i < 200; i++) {
        await wait(50);
        calm = live.size || await panel.evaluate(() => !!document.querySelector('main .tab.active .loading')).catch(() => true) ? 0 : calm + 1;
      }
    };
    const click = async (sel, text = '') => { // element.click(): Puppeteer misplaces the mouse in a closed shadow root's frame
      const found = await panel.$$eval(sel, (ns, text) => { const n = ns.find((x) => !x.closest('[hidden]') && x.textContent.includes(text)); n?.click(); return !!n; }, text);
      if (!found) console.log(`  ${step}: no ${sel} "${text}"`);
      await idle();
    };
    const type = async (sel, v, enter = false) => {
      await panel.$eval(sel, (i, v, enter) => { i.focus(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); if (enter) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, v, enter);
      await wait(400);
      await idle();
    };
    const unfold = async (sel) => { await panel.$$eval(sel, (ds) => ds.forEach((d) => { if (!d.open) { d.open = true; d.dispatchEvent(new Event('toggle')); } })); await idle(); };
    const tab = async (t) => { step = t; await click(`.tabs [data-tab="${t}"]`); await unfold(`#${t} details.section, #${t} details.fold`); };
    const view = (t, name) => click(`#${t} .subnav [role=tab], #top-subnav [role=tab]`, name);
    const open = async (path) => {
      step = path;
      await page.goto(`${ODOO}/odoo/${path}`);
      await page.waitForSelector('.o_view_controller', { timeout: 60_000 });
      panel = page.frames().find(isPanel) ?? await openPanel(page);
      await panel.waitForSelector('main .tab.active');
      await wait(1500);
      await idle();
    };
    const user = async (slot, name) => {
      await panel.$$eval('#security .sec-ctx .ctx-slot', (l, i) => l[i].querySelector('button').click(), slot);
      await panel.waitForSelector('#security .ctx-pop:popover-open input');
      await type('#security .ctx-pop:popover-open input', name);
      await panel.$eval('#security .ctx-pop:popover-open .suggest li:not(.none)', (n) => { n.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); n.click(); });
      await wait(500);
      await idle();
    };
    const run = async (file, code) => {
      await click('#code .ide-tabs button', file);
      await click('#code .run-mode');
      await click('#code .menu [role=menuitemradio]', 'Dry run');
      await panel.$eval('#code textarea.code', (t, c) => { t.value = c; t.dispatchEvent(new Event('input')); }, code);
      await click('#code .run-split > .btn.primary');
      await wait(300);
      await idle();
    };

    await openForm(browser, page, 'action-base.action_res_users/2');
    await open('action-sale.action_orders/7');
    await tab('record');
    await tab('view');
    for (const f of ['partner_id', 'date_order']) await click('#view details.section[data-key=field] li, #view details.section[data-key=field] tr', f);
    await tab('rpc');
    await click('#rpc button', 'New Request');
    await panel.$eval('#rpc form.composer', (f) => f.requestSubmit());
    await tab('security');
    for (const v of ['By model', 'This model', 'Groups', 'System']) await view('security', v);
    await view('security', 'Groups');
    await click('#security table.matrix tr', 'User: All Documents');
    await view('security', 'Record');
    await user(0, 'marc');
    for (const v of ['By model', 'This model', 'Groups', 'Record']) await view('security', v);
    await user(2, 'joel');
    await view('security', 'By model');
    await tab('translations');
    for (const v of ['Record', 'View', 'Languages', 'Modules (.po)', 'Find a text']) await view('translations', v);
    for (const q of ['Order Date', 'Sales Orders', 'Customer', 'Quotation Sent']) await type('#translations input[type=search]', q, true);
    await tab('apps');
    for (const name of ['website_sale', 'sale_management', 'crm']) {
      for (const x of await panel.$$('#apps .search .facet-x')) await x.evaluate((b) => b.click());
      await type('#apps .search input', `${name};`);
      await panel.$$eval('#apps table.matrix tr[data-id]', (rs) => rs.find((r) => !r.hidden)?.querySelector('.mx-label').click());
      await idle();
      await unfold('#apps .groups-pane details.fold');
    }
    await view('apps', 'Pending');
    await tab('menus');
    await tab('code');
    for (const code of CONSOLE.js) await run('console.js', code);
    for (const code of [...CONSOLE.python, ...Object.values(PYTHON), ACCESS, TIMED]) await run('console.py', code);
    await tab('perf');
    await open('action-sale.action_orders');
    for (const t of ['record', 'view', 'security', 'translations']) await tab(t);
    await open('action-contacts.action_contacts/11');
    for (const t of ['record', 'view', 'security', 'translations', 'apps']) await tab(t);
  } finally { await browser.close(); }
  return out;
});

// ---------- the ORM, asked on purpose ----------

/** Requests the panel's tour does not make: domains, orders, groups, reads, errors, as a visitor may type them in the
 * console or in Edit & Resend. */
function ormCalls() {
  const domains = [[], [['state', '!=', 'sale']], [['state', 'in', ['draft', 'sent']]], [['state', 'not in', ['draft']]], [['name', 'ilike', '0001']], [['name', 'like', 's']], [['name', '=like', 'S0000_']], [['name', 'not ilike', '1']],
    [['partner_id', 'ilike', 'gemini']], [['partner_id', '=', 'Gemini Furniture']], [['partner_id', 'not ilike', 'gemini']], [['partner_id', 'in', [11, 12]]], [['partner_id', 'child_of', 11]], [['partner_id', 'parent_of', 24]], [['partner_id.country_id.code', '=', 'US']], [['partner_id.name', 'ilike', 'ready']],
    ['|', ['user_id', '=', 6], ['amount_total', '>', 2000]], ['&', '|', ['user_id', '=', 6], ['amount_total', '>', 2000], ['state', '=', 'draft']], ['!', '|', ['state', '=', 'sale'], ['user_id', '=', 6]], [['date_order', '>=', '2026-12-01']], [['date_order', '<=', '2026-12-31']],
    [['client_order_ref', '=', false]], [['client_order_ref', '!=', 'x']], [['order_line', '=', false]], [['order_line', '!=', false]], [['order_line.product_id', 'ilike', 'desk']], [['order_line', 'any', [['price_unit', '>', 500]]]], [['order_line', 'not any', [['price_unit', '>', 500]]]], [['order_line.product_id.name', 'ilike', 'lamp']],
    [['opportunity_id', '!=', false]], [['tag_ids', '=', false]], [['tag_ids', 'in', [1]]], [['tag_ids', 'not in', [1]]], [['tag_ids', 'ilike', 'product']], [['amount_total', 'in', [1706, 462]]], [['id', 'in', [1, 2, 99]]], [['id', '>', 15]], [['user_id', '=?', false]], [['user_id', '=?', 6]], [['user_id', 'ilike', 'demo']], [['company_id', 'child_of', 1]],
    [[1, '=', 1]], [[0, '=', 1]], [['locked', '=', false]], [['foo', '=', 1]], [['partner_id.foo', '=', 1]], [['display_name', 'ilike', '7']]];
  const orders = ['name', 'amount_total desc, id', 'partner_id, id', 'partner_id desc, name', 'user_id, amount_total, id', 'state, id', 'opportunity_id, id', 'opportunity_id desc, id', 'client_order_ref desc, id', 'team_id desc, id desc', 'locked, id', 'foo'];
  const groups = [[['amount_total'], ['state'], {}], [['amount_total'], ['partner_id'], {}], [['amount_total:avg'], ['user_id'], {}], [['amount_total', 'amount_untaxed:max', 'n:count(id)'], ['state', 'user_id'], { lazy: false }], [[], ['date_order'], {}], [['amount_total'], ['date_order:day'], {}], [[], ['date_order:quarter'], {}], [[], ['date_order:year'], {}], [[], ['date_order:week'], {}],
    [['amount_total'], ['partner_id', 'state'], {}], [['amount_total'], [], {}], [['amount_total'], ['partner_id'], { orderby: 'amount_total desc', limit: 3 }], [['name'], ['tag_ids'], {}], [['amount_total'], ['partner_id'], { orderby: 'partner_id desc' }], [['foo'], ['state'], {}]];
  const models = ['res.partner', 'sale.order.line', 'product.template', 'product.product', 'crm.lead', 'res.users', 'ir.ui.menu', 'ir.rule', 'ir.module.module', 'res.company', 'ir.cron', 'ir.model.access', 'ir.model', 'crm.stage', 'product.category', 'uom.uom', 'mail.template', 'ir.actions.report', 'res.lang'];
  const S = 'sale.order', P = 'res.partner';
  return [
    ...domains.flatMap((d) => [[S, 'search', [d]], [S, 'search_count', [d]]]),
    ...orders.map((order) => [S, 'search_read', [[]], { fields: ['name', 'partner_id', 'tag_ids', 'date_order'], order, limit: 8, offset: 3 }]),
    ...groups.flatMap(([f, g, k]) => [[S, 'read_group', [[], f, g], k], [S, 'web_read_group', [[['state', '!=', 'cancel']], f, g], k]]),
    ['crm.lead', 'read_group', [[['type', '=', 'opportunity']], ['expected_revenue'], ['stage_id']]], ['crm.lead', 'read_group', [[], ['expected_revenue'], ['team_id']]], ['crm.lead', 'read_group', [[], [], ['active']]], [P, 'read_group', [[], [], ['is_company']]], [P, 'read_group', [[], ['id:count_distinct'], ['country_id']]],
    ...models.flatMap((m) => [[m, 'search', [[]], { limit: 40 }], [m, 'name_search', ['a'], { limit: 10 }], [m, 'search_count', [[]]], [m, 'search_count', [[]], { context: { active_test: false } }]]),
    ...[[S, 7], [S, 4], ['sale.order.line', 14], [P, 11], [P, 21], ['product.template', 1], ['product.product', 5], ['crm.lead', 1], ['res.users', 6], ['res.company', 1], ['ir.rule', 1], ['ir.ui.menu', 82], ['ir.ui.view', 1043], ['ir.model', 100], ['ir.actions.act_window', 375], ['res.groups', 23], ['mail.template', 17]]
      .flatMap(([m, id]) => [[m, 'read', [[id]], { context: { bin_size: true } }], [m, 'get_metadata', [[id]]], [m, 'read', [[id], ['display_name']], { load: false }]]),
    [P, 'search', [[['id', 'child_of', 11]]]], [P, 'search', [[['id', 'parent_of', [24]]]]], [P, 'search', [[['active', '=', false]]]], [P, 'search', [['|', ['active', '=', true], ['active', '=', false]]]], [P, 'search', [[['category_id', 'child_of', 'Vendor']]]], [P, 'search', [[['email', 'ilike', '%example%']]]], [P, 'search', [[['child_ids', '=', false]]]], [P, 'search', [[['child_ids.name', 'ilike', 'a']]]], [P, 'search', [[['user_ids', '!=', false]]]],
    [P, 'web_read', [[11], { name: {}, child_ids: { fields: { name: {}, email: {} }, limit: 2, order: 'name desc' }, country_id: { fields: { display_name: {}, code: {} } }, category_id: { fields: { display_name: {}, color: {} } } }]],
    [S, 'web_search_read', [], { domain: [['partner_id', '=', 11]], specification: { name: {}, partner_id: { fields: { display_name: {} }, context: { show_address: 1, show_vat: true } }, tag_ids: { fields: { display_name: {} } } }, limit: 3, count_limit: 5 }],
    ['ir.model.fields', 'search_count', [[['model', '=', S]]]], ['ir.model.fields', 'search_read', [[['model', '=', S]]], { fields: ['name', 'field_description', 'relation', 'modules', 'index', 'model_id', 'help', 'copied', 'on_delete', 'selection_ids', 'groups', 'selectable'] }],
    ['ir.model.data', 'search_count', [[['module', '=', 'sale'], ['model', '=', 'ir.model']]]],
    [S, 'write', [[7], { foo: 1 }]], [S, 'write', [[7], { state: 'zzz' }]], [S, 'write', [[7777], { client_order_ref: 'x' }]], [S, 'unlink', [[7]]], [S, 'action_confirm', [[7]]], ['mail.thread', 'search', [[]]], ['account.analytic.plan', 'search', [[]]], ['nope', 'search', [[]]],
    [S, 'fields_get', []], [S, 'fields_get', [['state', 'partner_id']]], [P, 'fields_get', [], { attributes: ['string', 'type', 'relation', 'store', 'depends', 'related', 'readonly', 'required', 'groups', 'selection'] }], [S, 'fields_get', [], { attributes: ['string', 'selection'], context: { lang: 'vi_VN' } }],
    ['ir.ui.menu', 'search_read', [[['name', '=', 'Đơn bán hàng']]], { fields: ['complete_name'], context: { lang: 'vi_VN' } }],
  ].map(([model, method, args, kwargs = {}]) => ({ url: `/web/dataset/call_kw/${model}/${method}`, method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', params: { model, method, args, kwargs } }) }));
}
const asked = await raw('calls', async () => {
  const out = [];
  for (const c of ormCalls()) out.push({ ...c, step: 'orm', status: 200, answer: JSON.stringify(await send(c.url, JSON.parse(c.body).params)) });
  return out;
});

/** Requests as the webclient sends them, profiled: what a page's request while profiling is on is a copy of. */
const profiles = await raw('profiles', async () => {
  const ctx = { ...session.user_context, allowed_company_ids: [1] };
  const requests = [];
  for (const { model, asked: list, one } of views) {
    if (!list.some(([id]) => id) || requests.some((x) => x.params.model === model)) continue;
    const kw = (method, args, kwargs) => requests.push({ route: `/web/dataset/call_kw/${model}/${method}`, params: { model, method, args, kwargs: { ...kwargs, context: ctx } } });
    const spec = (type) => Object.fromEntries(Object.keys(one[type]?.models[model]?.fields ?? {}).filter((n) => n !== 'id').map((n) => { const f = fields[model][n]; return [n, f.type === 'many2one' ? { fields: { display_name: {} } } : f.type === 'one2many' && one[type].models[f.relation] ? { fields: Object.fromEntries(Object.keys(one[type].models[f.relation].fields).slice(0, 12).map((x) => [x, {}])), limit: 40 } : {}]; }));
    kw('get_views', [], { views: list, options: { action_id: false, load_filters: true, toolbar: true } });
    kw('web_search_read', [], { specification: spec('list'), offset: 0, order: '', limit: 80, count_limit: 10001, domain: [] });
    if (one.form) kw('web_read', [[model === 'sale.order' ? 7 : model === 'res.partner' ? 11 : (rows[model]?.rows ?? [{ id: fieldRows[0].id }])[0].id]], { specification: spec('form') });
  }
  requests.push({ route: '/web/action/load', params: { action_id: 'sale.action_orders', context: ctx } },
    { route: '/mail/data', params: { init_messaging: {}, failures: true, systray_get_activities: true, context: ctx } },
    { route: '/mail/thread/data', params: { thread_model: 'sale.order', thread_id: 7, request_list: ['activities', 'attachments', 'followers', 'scheduledMessages', 'suggestedRecipients'] } },
    { route: '/mail/thread/messages', params: { thread_model: 'sale.order', thread_id: 7, limit: 30 } },
    { route: '/web/dataset/call_kw/res.partner/name_search', params: { model: 'res.partner', method: 'name_search', args: [], kwargs: { name: 'ge', limit: 8, context: ctx } } },
    { route: '/web/dataset/call_kw/product.product/name_search', params: { model: 'product.product', method: 'name_search', args: [], kwargs: { name: 'desk', limit: 8, context: ctx } } },
    { route: '/web/dataset/call_kw/sale.order/web_save', params: { model: 'sale.order', method: 'web_save', args: [[7], { client_order_ref: false }], kwargs: { specification: { name: {}, client_order_ref: {} }, context: ctx } } });
  const run = async (list, collect = true) => {
    if (collect) await get('/web/set_profiling?profile=1&collectors=sql,traces_async');
    for (const a of list) { const r = await send(a.route, a.params); if (r.error) console.log(`  ${a.route}: ${r.error.data.message.split('\n')[0]}`); }
    if (collect) await get('/web/set_profiling?profile=0');
  };
  const [last] = await call('ir.profile', 'search', [[]], { limit: 1, order: 'id desc' });
  // S00007 opened just after profiling was allowed: writing that parameter empties the server's caches, so the rules
  // are read again for each model (the query repeated 10 times); then every request, the caches filled
  const opening = ['/web/action/load', '/mail/data', '/web/dataset/call_kw/sale.order/get_views', '/web/dataset/call_kw/sale.order/web_read', '/mail/thread/messages', '/mail/thread/data'];
  // as the webclient sent them: the whole form's web_read
  const sent = (route) => pairs.find((p) => p.url === route && !/res\.users/.test(p.body) && (!route.startsWith('/mail/thread') || /"thread_id":7\b/.test(p.body)));
  await call('base.enable.profiling.wizard', 'submit', [[await call('base.enable.profiling.wizard', 'create', [{ duration: 'hours_1' }])]]);
  await run(opening.map((route) => ({ route, params: JSON.parse(sent(route).body).params })));
  await run(requests, false);
  await run(requests);
  const ids = await call('ir.profile', 'search', [[['id', '>', last ?? 0]]], { order: 'id' });
  const out = await call('ir.profile', 'read', [ids, ['name', 'session', 'duration', 'sql_count', 'create_date', 'sql', 'traces_async', 'entry_count']]);
  await call('ir.profile', 'unlink', [ids]);
  await call('ir.config_parameter', 'unlink', [await call('ir.config_parameter', 'search', [[['key', '=', 'base.profiling_enabled_until']]])]);
  return out.filter((p) => !p.name.includes('/web/set_profiling'));
});

const pythonAnswers = await raw('python', async () => {
  const out = [];
  for (const code of Object.values(PYTHON)) for (const { id } of rows['sale.order'].rows) out.push({ code, model: 'sale.order', id, value: await python(code, { active_model: 'sale.order', active_id: id, active_ids: [id] }) });
  return [...out, { code: ACCESS, value: await python(ACCESS, { active_model: 'sale.order', active_id: 7 }) }, { code: TIMED, value: await python(TIMED) }];
});

/** Last, as it changes the database: every order cancelled, set back to a quotation, confirmed. What changed each time
 * (on it and its lines; a date set to now as '$now'), and the line the chatter tells it with. */
const flow = await raw('flow', async () => {
  const out = { orders: {}, message: null };
  const skip = (n) => /^(message_|activity_|website_message|write_|access_)/.test(n) || n === 'has_message';
  const names = { 'sale.order': rows['sale.order'].names.filter((n) => !skip(n)), 'sale.order.line': rows['sale.order.line'].names.filter((n) => !skip(n)) };
  const started = Date.now();
  const read = async (id, lines) => Object.fromEntries(await Promise.all([['sale.order', [id]], ['sale.order.line', lines]].map(async ([m, ids]) => [m, new Map((await call(m, 'read', [ids, names[m]], { context: { active_test: false, bin_size: true } })).map((r) => [r.id, r]))])));
  const isNow = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v) && Math.abs(Date.parse(`${v.replace(' ', 'T')}Z`) - Date.now()) < Date.now() - started + 60e3;
  for (const { id, order_line } of rows['sale.order'].rows) {
    let before = await read(id, order_line);
    const steps = (out.orders[id] = {});
    for (const method of ['action_cancel', 'action_draft', 'action_confirm']) {
      await call('sale.order', method, [[id]], { context: { disable_cancel_warning: true } });
      const after = await read(id, order_line);
      steps[method] = Object.fromEntries(Object.entries(after).map(([m, all]) => [m, Object.fromEntries([...all].flatMap(([rid, r]) => {
        const diff = Object.fromEntries(Object.entries(r).filter(([n, v]) => !same(v, before[m].get(rid)[n])).map(([n, v]) => [n, isNow(v) ? '$now' : fields[m][n].type === 'many2one' && v ? v[0] : v]));
        return Object.keys(diff).length ? [[rid, diff]] : [];
      }))]));
      before = after;
    }
  }
  const { data: d } = await rpc('/mail/thread/messages', { thread_model: 'sale.order', thread_id: 7, limit: 30 });
  out.messages = d['mail.message'];
  return out;
});

// ---------- packing ----------

/** The models the snapshot knows, fields and rows: the screens', what they show, what the panel reads. Of the others,
 * their name, access rights and xmlids only. */
const KEPT = new Set(`sale.order sale.order.line sale.order.option sale.order.template sale.order.template.line sale.order.template.option sale.order.cancel sale.advance.payment.inv
  product.template product.product product.category product.attribute product.attribute.value product.attribute.custom.value product.template.attribute.line product.template.attribute.value product.supplierinfo product.document product.tag product.combo
  quotation.document uom.uom uom.category res.partner res.partner.category res.partner.title res.partner.industry res.partner.bank res.bank res.users res.users.settings res.groups res.company res.country res.currency res.lang
  crm.lead crm.stage crm.team crm.tag crm.lost.reason crm.recurring.plan utm.campaign utm.medium utm.source utm.stage utm.tag mail.activity mail.activity.type mail.template mail.message.subtype
  account.tax account.tax.group account.payment.term account.fiscal.position
  ir.model ir.model.fields ir.model.access ir.model.data ir.rule ir.ui.view ir.ui.menu ir.actions.act_window ir.actions.act_window.view ir.actions.server ir.actions.client ir.actions.act_url ir.actions.report ir.cron ir.config_parameter
  ir.sequence ir.filters ir.default ir.profile ir.module.module ir.module.module.dependency ir.module.category report.paperformat
  base.module.uninstall base.module.upgrade base.language.install base.language.export base.language.import base.enable.profiling.wizard`.split(/\s+/));
for (const v of views) for (const o of Object.values(v.one)) for (const m of Object.keys(o.models)) KEPT.add(m);
/** The models whose fields keep their help texts. */
const REACHED = ['sale.order', 'sale.order.line', 'sale.order.option'];
const count = (list) => { const n = new Map(); for (const x of list) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };

/** Field descriptions: what is usual for a type once (attrs), then each distinct description (defs) as a column per
 * attribute, of what differs. */
function packFields(data) {
  for (const m of Object.keys(fields)) if (!KEPT.has(m)) { delete fields[m]; delete rows[m]; data.models[m] = {}; }
  const all = Object.entries(fields).flatMap(([m, fs]) => Object.entries(fs).map(([name, d]) => ({ m, name, d })));
  for (const type of new Set(all.map((x) => x.d.type))) {
    const mine = all.filter((x) => x.d.type === type);
    const usual = {};
    for (const k of new Set(mine.flatMap((x) => Object.keys(x.d)))) {
      if (['name', 'type', 'string', 'help', 'selection', 'relation'].includes(k)) continue;
      const [v, n] = count(mine.map((x) => JSON.stringify(x.d[k])))[0];
      if (v !== undefined && n > mine.length / 2) usual[k] = JSON.parse(v);
    }
    data.attrs[type] = usual;
  }
  const defs = new Map();
  const selections = new Map();
  for (const [m, fs] of Object.entries(fields)) {
    const d = [];
    for (const [name, f] of Object.entries(fs)) {
      const def = {};
      const usual = data.attrs[f.type];
      for (const k of new Set([...Object.keys(f), ...Object.keys(usual)])) {
        if (k === 'name' || (k === 'help' && !REACHED.includes(m))) continue;
        if (!same(f[k], usual[k])) def[k] = f[k] ?? null;
      }
      if (def.selection) {
        const key = JSON.stringify(def.selection);
        if (!selections.has(key)) selections.set(key, selections.size);
        def.selection = selections.get(key);
      }
      const key = JSON.stringify(def);
      d.push(defs.has(key) ? defs.get(key) + 1 : 0); // 0: the next new one
      if (!defs.has(key)) defs.set(key, defs.size);
    }
    data.models[m] = { f: Object.keys(fs).join(' '), d };
  }
  // a choice among every model: written once, in ir.model
  const models = new Map(rows['ir.model'].rows.map((r) => [r.model, r.name]));
  data.selections = [...selections.keys()].map((x) => JSON.parse(x)).map((l) => (l.length === models.size && l.every(([m, n]) => models.get(m) === n) ? 'models' : l));
  const list = [...defs.keys()].map((x) => JSON.parse(x));
  data.defs = { length: list.length, columns: {} };
  for (const k of new Set(list.flatMap((x) => Object.keys(x)))) {
    const having = list.flatMap((x, i) => (k in x ? [i] : []));
    data.defs.columns[k] = having.length > list.length / 2 ? list.map((x) => (k in x ? x[k] : -1)) // -1: as usual
      : sparse(having.map((i) => [i, list[i][k]]));
  }
}

const runs = (ids) => { const out = []; for (const id of ids) { const l = out.at(-1); if (l && id === l[0] + l[1]) l[1]++; else out.push([id, 1]); } return out.map((r) => (r[1] === 1 ? r[0] : r)); };

/** Rows as columns: a list, or [value] when every row has it; numbers as the step from the one before when that is
 * shorter ({ d: steps }). */
function columns(rows, names, plain = (_, v) => v) {
  return Object.fromEntries(names.map((n) => {
    const c = rows.map((r) => plain(n, r[n]));
    const first = JSON.stringify(c[0]);
    if (rows.length > 1 && c.every((v) => JSON.stringify(v) === first)) return [n, [c[0]]];
    const steps = c.length > 8 && c.every(Number.isInteger) ? c.map((v, i) => v - (c[i - 1] ?? 0)) : null;
    return [n, steps && gzipSync(JSON.stringify(steps)).length < gzipSync(JSON.stringify(c)).length ? { d: steps } : c];
  }));
}

/** A column few rows have a value in: which ones (each from the one before), their values. */
const sparse = (list) => ({ i: list.map(([i], n) => i - (list[n - 1]?.[0] ?? 0)), v: columns(list.map(([, v]) => ({ v })), ['v']).v });

/** A column equal to another one: its name instead. */
function shareColumns(data) {
  for (const { cols } of Object.values(data.models)) {
    const seen = new Map();
    for (const [n, c] of Object.entries(cols ?? {})) {
      const key = JSON.stringify(c);
      if (key.length < 20) continue;
      if (seen.has(key)) cols[n] = seen.get(key); else seen.set(key, n);
    }
  }
}

/** The modules whose description is kept: those a visitor is likely to open. */
const DESCRIBED = new Set('sale sale_management sale_crm crm contacts product base web mail portal payment account website_sale'.split(' '));

/** Columns nobody reads and too big to keep, and what the server finds elsewhere. */
const LEFT_OUT = { 'sale.order': ['access_token'], 'ir.ui.view': ['arch', 'arch_base', 'arch_db', 'arch_prev', 'xml_id', 'model_data_id', 'model_id'], 'ir.module.module': ['description', 'account_templates', 'views_by_module', 'menus_by_module', 'reports_by_module'], 'ir.model': ['modules', 'view_ids', 'field_id'], 'res.country': ['state_ids', 'image_url'], 'ir.ui.menu': ['complete_name', 'display_name'], 'ir.actions.act_window': ['xml_id'], 'ir.actions.server': ['xml_id'], 'ir.actions.client': ['xml_id'], 'ir.actions.act_url': ['xml_id'], 'ir.actions.report': ['xml_id'] };

/** Rows left out with the models they are about: views and actions of the others, the currencies not in use. */
const KEEP = {
  'ir.ui.view': (r) => KEPT.has(r.model) || r.type === 'qweb' && /^(web|sale|portal)\./.test(r.xml_id || ''),
  'ir.actions.act_window': (r) => KEPT.has(r.res_model),
  'res.currency': (r) => r.active || ['EUR', 'GBP'].includes(r.name),
};

function packRows(data) {
  for (const m of ABSENT) delete rows[m];
  for (const [m, keep] of Object.entries(KEEP)) rows[m].rows = rows[m].rows.filter(keep);
  for (const [m, t] of Object.entries(rows)) {
    const plain = (n, v) => {
      if (fields[m][n].type !== 'many2one' || !v) return v;
      const co = fields[m][n].relation;
      if (!rows[co]?.rows.some((r) => r.id === v[0])) (data.models[co].names ??= {})[v[0]] = v[1];
      return v[0];
    };
    if (m === 'ir.module.module') for (const r of t.rows) if (!DESCRIBED.has(r.name)) r.description_html = '<p>This demo leaves out the description of this module.</p>';
    if (m === 'mail.template') for (const r of t.rows) r.body_html = '<p>This demo leaves out the body of this template.</p>';
    if (m === 'ir.actions.act_window') for (const r of t.rows) if (r.help && !views.some((v) => v.model === r.res_model)) r.help = '<p>This demo leaves out this text.</p>';
    if (m === 'ir.model') for (const r of t.rows) if (!KEPT.has(r.model) && r.info) r.info = 'This demo leaves out this text.';
    if (m === 'ir.config_parameter') t.rows = t.rows.filter((r) => !/secret|uuid/.test(r.key)); // the throwaway's own, but still
    Object.assign(data.models[m], { ids: runs(t.rows.map((r) => r.id)), cols: columns(t.rows, t.names.filter((n) => n !== 'id' && !LEFT_OUT[m]?.includes(n)), plain) });
    const hidden = Object.keys(fields[m]).filter((f) => !t.names.includes(f));
    if (hidden.length) data.models[m].hidden = hidden;
  }
  for (const m of KEPT) {
    const x = meta[m], out = data.models[m];
    if (x.rec !== ('name' in fields[m] ? 'name' : null)) out.rec = x.rec;
    if (x.search.length) out.search = x.search;
    if (x.expand.length && m !== 'product.template') out.expand = x.expand; // its categories: only when the context asks
    if (x.count && !rows[m] && !['ir.model.fields', 'ir.model.fields.selection', 'ir.model.data'].includes(m)) out.absent = 1;
  }
}

/** ir.model.fields: ids (each from the one before) and modules, in the order of the model's fields. */
function packFieldRows(data) {
  const byName = new Map(fieldRows.map((r) => [`${r.model},${r.name}`, r]));
  const modules = new Map();
  for (const m of KEPT) {
    const x = data.models[m];
    let last = 0;
    const mod = [];
    x.i = [];
    for (const name of x.f.split(' ')) {
      const r = byName.get(`${m},${name}`);
      x.i.push(r ? r.id - last : 0);
      if (r) last = r.id;
      const mods = r?.modules || '';
      if (!modules.has(mods)) modules.set(mods, modules.size);
      mod.push(modules.get(mods) * 2 + (r?.index ? 1 : 0));
    }
    x.m = runLength(mod);
  }
  data.modules = [...modules.keys()];

  // the choices of a selection field: Odoo numbers them one after the other
  const byId = new Map(fieldRows.map((r) => [r.id, r]));
  const xmlid = new Map(xmlids.filter((r) => r.model === 'ir.model.fields.selection').map((r) => [r.res_id, modules.get(r.module) ?? modules.set(r.module, modules.size).size - 1]));
  data.choices = [...Map.groupBy(selectionRows, (r) => r.field_id[0])].flatMap(([field, list]) => {
    const f = byId.get(field);
    const shown = fields[f.model]?.[f.name]?.selection;
    if (!Array.isArray(shown)) return [];
    const ids = shown.map(([v]) => list.find((r) => r.value === v)?.id);
    if (ids.length !== list.length || ids.some((id, i) => id !== ids[0] + i)) return []; // a few, extended by a later module
    const by = ids.map((id) => xmlid.get(id));
    return [[field, ids[0], by.every((m) => m === by[0]) ? by[0] : by]];
  });
  data.modules = [...modules.keys()];

  // what a row says that fields_get doesn't: the usual value of a column, then the rows where the server's differs
  const kept = fieldRows.filter((r) => fields[r.model]?.[r.name]);
  const unread = ['id', 'selection', 'selection_ids', 'model_id'];
  data.fieldRow = { usual: {}, differs: {} };
  for (const n of Object.keys(kept[0])) if (!unread.includes(n)) data.fieldRow.usual[n] = JSON.parse(count(kept.map((r) => JSON.stringify(r[n])))[0][0]);
  const { peek } = createServer(data);
  for (const n of Object.keys(data.fieldRow.usual)) {
    const off = kept.filter((r) => !same(peek('ir.model.fields', r.id, n), r[n]));
    if (off.length) data.fieldRow.differs[n] = sparse(off.map((r) => [r.id, n === 'help' ? 'This demo leaves out this help text.' : r[n]]));
  }
}

/** [value, how many times in a row, …] */
const runLength = (list) => { const out = []; for (const v of list) { if (out.at(-2) === v) out[out.length - 1]++; else out.push(v, 1); } return out; };

/** ir.model.data without what the demo writes itself: the xmlid of a field, a module, a view. */
function packXmlids(data) {
  const known = Object.fromEntries(Object.entries(rows).map(([m, t]) => [m, new Set(t.rows.map((r) => r.id))]));
  const kept = xmlids.filter((r) => !['ir.module.module', 'ir.model'].includes(r.model) && known[r.model]?.has(r.res_id));
  // a model's: model_<name>, one per module defining or extending it, the one creating it first
  const models = new Map(rows['ir.model'].rows.map((r) => [r.id, r.model]));
  for (const r of xmlids) if (r.model === 'ir.model') (data.models[models.get(r.res_id)].by ??= []).push(r.module);
  for (const m of Object.values(data.models)) if (m.by) m.by = m.by.join(' ');
  Object.assign(data.models['ir.model.data'], { ids: runs(kept.map((r) => r.id)), cols: columns(kept, ['module', 'name', 'model', 'res_id', 'noupdate', 'create_date', 'write_date', 'create_uid', 'write_uid'], (n, v) => (n.endsWith('_uid') && v ? v[0] : v)) });
  data.created = {}; // when each module's models and fields were written
  for (const r of xmlids) if (r.model === 'ir.model.fields' || r.model === 'ir.model') data.created[r.module] = r.create_date;
  for (const r of xmlids) data.created[r.module] ??= r.create_date;
}

/** Drops the columns the server finds by itself (a display_name, a related field, a one2many by its inverse): those
 * whose every value it gives back. */
function dropDerived(data) {
  const candidates = [];
  for (const [m, t] of Object.entries(rows)) {
    for (const n of t.names) {
      const f = fields[m][n];
      if (n !== 'id' && data.models[m].cols[n] && (n === 'display_name' || (f.related && !f.store) || (f.type === 'one2many' && f.relation_field))) candidates.push([m, n, data.models[m].cols[n]]);
    }
  }
  const without = structuredClone(data);
  for (const [m, n] of candidates) delete without.models[m].cols[n];
  const { peek } = createServer(without);
  let dropped = 0;
  for (const [m, n, col] of candidates) {
    const { cols } = data.models[m];
    const all = openColumn(col);
    const list = all.length === rows[m].rows.length ? all : Array(rows[m].rows.length).fill(all[0]);
    const ok = rows[m].rows.every((r, i) => { try { return same(peek(m, r.id, n), list[i]); } catch { return false; } });
    if (ok) { delete cols[n]; dropped++; }
  }
  console.log(`${dropped} of ${candidates.length} derived columns dropped`);
}

/** The views: their combined arch and the fields they need; the arch of every view they are made of. An arch is written
 * as pieces of the ones before it ([where, how many characters]) and what is new. */
function packViews(data) {
  let pool = '';
  const at = new Map(); // 24 characters → where they last were in the pool
  const K = 24;
  const press = (text) => {
    const out = [];
    let fresh = 0;
    for (let i = 0; i < text.length;) {
      let from = at.get(text.slice(i, i + K)), n = 0;
      if (from !== undefined) while (i + n < text.length && from + n < pool.length && pool[from + n] === text[i + n]) n++;
      if (n >= K) { if (fresh < i) out.push(text.slice(fresh, i)); out.push([from, n]); i += n; fresh = i; } else i++;
    }
    if (fresh < text.length) out.push(text.slice(fresh));
    const start = Math.max(0, pool.length - K);
    pool += text;
    for (let i = start; i + K <= pool.length; i++) at.set(pool.slice(i, i + K), i);
    return out;
  };
  data.archs = {}; data.views = {}; data.toolbars = {}; data.filters = {};
  const byId = new Map(rows['ir.ui.view'].rows.map((r) => [r.id, r]));
  const wanted = new Set();
  const tree = (id) => {
    if (wanted.has(id)) return;
    wanted.add(id);
    for (const r of byId.values()) if (r.inherit_id && r.inherit_id[0] === id && r.mode === 'extension') tree(r.id);
    if (byId.get(id).inherit_id) tree(byId.get(id).inherit_id[0]);
  };
  // the panel reads them for the screen shown and its search view: no kanban, calendar…
  for (const { one } of views) for (const { views: v } of Object.values(one)) for (const [type, { id }] of Object.entries(v)) if (id && ['list', 'form', 'search'].includes(type)) tree(id);
  for (const id of [...wanted].sort((x, y) => x - y)) data.archs[id] = press(byId.get(id).arch_db);
  for (const { model, asked, one } of views) {
    const mine = (data.views[model] ??= {});
    for (const [id, type] of asked) {
      const { views: { [type]: v }, models } = one[type];
      const key = `${type}:${v.id || 0}`;
      if (!id) mine[type] = key;
      mine[key] ??= { id: v.id, arch: v.arch, models: Object.fromEntries(Object.entries(models).map(([m, x]) => { const n = Object.keys(x.fields); return [m, n.length === Object.keys(fields[m]).length ? '*' : n.join(' ')]; })) };
      const bar = (data.toolbars[model] ??= { actions: {} }); // the actions once, then their ids per view
      bar[type] ??= Object.fromEntries(Object.entries(v.toolbar ?? {}).map(([k, list]) => [k, list.map((x) => { bar.actions[x.id] = x; return x.id; })]));
      if (v.filters?.length) data.filters[model] = v.filters;
    }
  }
  for (const mine of Object.values(data.views)) for (const v of Object.values(mine)) if (v.arch) v.arch = press(v.arch);
  data.viewAttributes = [...new Set(views.filter((x) => x.model !== 'res.users').flatMap((x) => Object.values(x.one).flatMap((o) => Object.values(o.models).flatMap((m) => Object.values(m.fields).flatMap((f) => Object.keys(f))))))];
}

/** A list of objects as columns; an object without a key: null there. */
const pool = (list) => { const names = [...new Set(list.flatMap((x) => Object.keys(x)))]; return { n: list.length, cols: columns(list, names, (_, v) => (v === undefined ? null : v)) }; };

function packTranslations(data) {
  data.labels = {};
  for (const [lang, all] of Object.entries(labels)) for (const [m, fs] of Object.entries(all)) {
    // per field, in the model's order: 0 when nothing differs from the English, else [label, then the selection's]
    ((data.labels[lang] ??= {})[m] = Object.entries(fields[m]).map(([n, en]) => {
      const f = fs[n];
      const said = [f.string === en.string ? 0 : f.string, ...(f.selection && f.selection.length < 40 ? f.selection.map(([, v], i) => (v === en.selection[i]?.[1] ? 0 : v)) : [])];
      while (said.at(-1) === 0) said.pop();
      return said.length ? said : 0;
    }));
  }
  for (const [m, langs] of Object.entries(translations)) {
    const en = new Map(rows[m].rows.map((r) => [r.id, r]));
    const tr = (data.models[m].tr = {});
    for (const [lang, list] of Object.entries(langs)) for (const r of list) for (const [n, v] of Object.entries(r)) if (n !== 'id' && v !== en.get(r.id)[n] && !(m === 'ir.ui.menu' && !other.menus[r.id])) ((tr[n] ??= {})[lang] ??= {})[r.id] = v;
  }
  data.terms = { 'ir.ui.view': {} }; // view → its terms → their translations, in the order of LANGS (0: none)
  for (const [id, list] of Object.entries(terms)) {
    const mine = (data.terms['ir.ui.view'][id] = {});
    for (const t of list) (mine[t.source] ??= Array(LANGS.length - 1).fill(0))[LANGS.indexOf(t.lang) - 1] = t.value || 0;
  }
  data.web = Object.fromEntries(Object.entries(webTerms).map(([lang, w]) => [lang, { ...w, modules: Object.fromEntries(Object.entries(w.modules).flatMap(([m, x]) => {
    const kept = x.messages.filter((t) => UI.includes(t.id)).map((t) => [t.id, t.string]);
    return kept.length ? [[m, kept]] : [];
  })) }]));
}

/** The chatter: what /mail/thread/data and /messages gave, each kind of record once. */
function packChatter(data) {
  const kinds = {};
  const keep = (kind, x) => {
    const k = (kinds[kind] ??= new Map());
    const key = JSON.stringify(x);
    if (!k.has(key)) k.set(key, k.size);
    return k.get(key);
  };
  const store = (o) => Object.fromEntries(Object.entries(o).map(([kind, list]) => [kind, Array.isArray(list) ? list.map((x) => keep(kind, x)) : list]));
  data.chatter = { data: chatter.data, threads: Object.fromEntries(Object.entries(chatter.threads).map(([key, [d, m]]) => [key, [store(d), store(m.data), m.messages]])) };
  data.chatter.kinds = Object.fromEntries(Object.entries(kinds).map(([kind, k]) => [kind, pool([...k.keys()].map((x) => JSON.parse(x)))]));
  data.trackedState = flow.messages[0];
  data.cancelWizard = other.cancelWizard;
  data.wizards = Object.fromEntries(Object.entries(wizards).map(([m, all]) => [m, { ids: Object.keys(all).map(Number), cols: columns(Object.values(all), Object.keys(Object.values(all)[0]), (n, v) => (Array.isArray(v) ? v.map((c) => c[1]) : v)) }]));
  data.flow = Object.fromEntries(Object.entries(flow.orders).map(([id, steps]) => [id, Object.values(steps)])); // cancel, draft, confirm
}

/** The profiles: their stacks as one tree of frames, [parent, frame] (a frame's source line: the addons' only); a query
 * [text, µs, stack], a sample [µs, stack]. */
function packProfiles(data) {
  const frames = new Map(), nodes = new Map(), queries = new Map();
  const index = (map, key) => { if (!map.has(key)) map.set(key, map.size); return map.get(key); };
  const node = (stack) => stack.reduce((at, f) => index(nodes, `${at} ${index(frames, JSON.stringify(f))}`), -1);
  const opening = 6; // the first ones: S00007 opened, the caches empty; then the same calls with the caches filled
  const known = profiles.filter((p, i) => i < opening || /\/sale\.order\/(get_views|web_read|web_search_read)/.test(p.name));
  data.profiles = { list: known.map((p) => {
    const sql = JSON.parse(p.sql || '[]'), traces = JSON.parse(p.traces_async || '[]');
    const start = Math.min(...traces.map((t) => t.start));
    const us = (x) => Math.round(x * 1e6);
    return { name: p.name, duration: p.duration, sql_count: p.sql_count, sql: sql.flatMap((q) => [index(queries, q.query), us(q.time), node(q.stack)]), py: traces.flatMap((t) => [us(t.start - start), node(t.stack)]) };
  }) };
  const code = [...frames.keys()].map((f) => JSON.parse(f)).map((f) => (/\/odoo\/addons\//.test(f[0]) ? f : f.slice(0, 3)));
  Object.assign(data.profiles, { opening, session: profiles[0].session, date: profiles[0].create_date, frames: columns(code, [0, 1, 2, 3], (_, v) => v ?? ''), nodes: [...nodes.keys()].flatMap((n) => n.split(' ').map(Number)), queries: [...queries.keys()] });
}

/** The menus as load_menus gives them: what their rows don't say (which show, in which order). */
function packMenus(data) {
  data.menus = Object.fromEntries(Object.values(other.menus).map((m) => [m.id, m.children]));
}

/** What /web/action/load gives of an action (_get_readable_fields), as the real one ordered it. */
const actionFields = await raw('actionFields', async () => Object.fromEntries(await Promise.all(['act_window', 'client', 'act_url', 'server', 'report'].map(async (t) => {
  const [id] = await call(`ir.actions.${t}`, 'search', [[]], { limit: 1 });
  return [`ir.actions.${t}`, Object.keys(await rpc('/web/action/load', { action_id: id })).filter((k) => k !== 'id').join(' ')];
}))));

/** The models a record can be made of: the wizards of the panel and a few simple ones; their defaults. */
const CREATED = ['base.module.uninstall', 'base.module.upgrade', 'base.language.install', 'base.language.export', 'base.language.import', 'base.enable.profiling.wizard', 'ir.actions.server', 'ir.config_parameter', 'crm.tag', 'crm.lost.reason', 'res.partner.category', 'utm.tag'];
const defaults = await raw('defaults', async () => Object.fromEntries(await Promise.all(CREATED.map(async (m) => [m, await call(m, 'default_get', [Object.keys(fields[m]).filter((n) => fields[m][n].store && !fields[m][n].related)])]))));

const data = { session, attrs: {}, models: {}, choices: [], created: {}, archs: {}, views: {}, chatter: {}, profiles: { list: [], frames: [[], [], [], []] }, traceback: other.traceback.slice(0, other.traceback.indexOf('  File "/usr/lib/python3/dist-packages/odoo/models.py"')), manager: other.manager.replace(/(<option [^>]*>[^<]*<\/option>\s*)+/g, '').replace(/\n\s+/g, '\n'), indexHtml: other.indexHtml, updateList: other.updateList, teams, defaults, python: pythonAnswers.map((x) => ({ ...x, code: x.code.replace(/\s+/g, '') })), byTerm: [...KEPT].flatMap((m) => meta[m].by_term.map((f) => `${m}.${f}`)), langs: LANGS, actionFields };
packFields(data);
packRows(data);
packFieldRows(data);
packXmlids(data);
packViews(data);
packTranslations(data);
packChatter(data);
packProfiles(data);
packMenus(data);
dropDerived(data);
shareColumns(data);

/** The demo's address, whatever port was recorded. */
const named = (t) => t.replaceAll(ODOO, 'http://localhost:8069');
const size = (v) => { const t = typeof v === 'string' ? v : JSON.stringify(v); return `${(t.length / 1024).toFixed(0)} KB, ${(gzipSync(t, { level: 9 }).length / 1024).toFixed(1)} KB gzipped`; };
for (const [k, v] of Object.entries({ fields: [data.attrs, data.defs, data.selections, Object.values(data.models).map((m) => [m.f, m.d, m.i, m.m])], rows: Object.values(data.models).map((m) => [m.ids, m.cols]), views: [data.views, data.archs], translations: [data.labels, data.terms, data.web, Object.values(data.models).map((m) => m.tr)], profiles: data.profiles, chatter: data.chatter })) console.log(`  ${k}: ${size(v)}`);
const text = named(JSON.stringify(data));
writeFileSync(OUT, text);
console.log(`data.json: ${size(text)}`);

// ---------- the demo's answers against the real ones ----------

/** An answer without what Odoo itself doesn't fix: the order of a set of languages. */
const settled = (v) => (Array.isArray(v) && Array.isArray(v[0]) && v[0][0]?.lang ? [v[0].map((x) => JSON.stringify(x)).sort(), v[1]] : v);
const sha = (v) => createHash('sha1').update(v).digest('hex');
const server = createServer(JSON.parse(text));
const kept = new Map();
const differ = new Map();
for (const p of [...pairs, ...asked]) {
  const { params } = p.body ? JSON.parse(p.body) : {};
  const name = params?.method ? `${params.model}.${params.method}` : `${p.method} ${p.url.split('?')[0].replace(/\d+/g, 'N')}`;
  // what changes a state, and ids of records made on the way: tested by hand
  if (/\.(create|unlink|run|submit)$|^ir\.profile\.|set_profiling|ir\.actions\.server\.search|base\.module\.uninstall\.read/.test(name) && p.step !== 'orm') continue;
  const got = await server.handle(p.url, { method: p.method, body: p.body });
  let a = got.body, b = named(p.answer);
  if (b.startsWith('{')) [a, b] = [a, b].map((t) => { const { result, error } = JSON.parse(t); return JSON.stringify(error ? { error: [error.data.name, error.data.message] } : settled(result ?? null)); });
  if (got.status === p.status && a === b) kept.set(`${p.url} ${JSON.stringify(params)}`, { url: p.url, method: p.method, params, ...(b.length > 1500 ? { sha: sha(b), length: b.length } : { answer: b }) });
  else {
    let i = 0;
    while (a[i] === b[i] && i < a.length) i++;
    differ.set(name, [...(differ.get(name) ?? []), `[${p.step}] ${(JSON.stringify(params?.args ?? params) ?? '').slice(0, 90)}: …${a.slice(Math.max(0, i - 40), i + 70)} ≠ …${b.slice(Math.max(0, i - 40), i + 70)}`]);
  }
}
writeFileSync(FIXTURE, `[\n${[...kept.values()].map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);
console.log(`${kept.size} requests answered as the real Odoo did (${size([...kept.values()])}); the others:`);
for (const [name, list] of differ) console.log(`${list.length}× ${name}\n    ${list.slice(0, process.env.ALL ? 99 : 2).join('\n    ')}`);
