// The webclient of the live demo: Odoo 18's screens drawn from its own views (get_views), with the same calls, the same
// class names and the internals Odoo Debug reads (__WOWL_DEBUG__, odoo.loader). List and form only, no other view.
import { evaluateBooleanExpr, evaluateExpr } from './py.js';

const START = { action: 'sales', id: 7 }; // sale.sale_order_7, as localhost:8069/odoo/sales/7
const X2M = ['one2many', 'many2many'], NUMBER = ['integer', 'float', 'monetary'];

// ---------- DOM ----------

/** An element: attributes (on…: a listener, class, else as they are; null or false: left out), then its children. */
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(9).filter((k) => k != null && k !== false && k !== ''));
  return el;
}
const icon = (name, title) => h('i', { class: `icon icon-${name}`, ...(title && { role: 'img', 'aria-label': title }) });
/** Initials for a picture: the demo ships none. */
const avatar = (name) => h('span', { class: 'o_avatar', style: `--hue:${[...String(name)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7)}` }, String(name).split(', ').at(-1)[0] ?? '');

/** `button` opens a menu under it; `items`: [label, pick], a heading as a string, null a line. */
function dropdown(button, items) {
  const box = h('div', { class: 'dropdown' }, button);
  const close = () => { box.querySelector('.dropdown-menu')?.remove(); button.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (!box.contains(e.composedPath()[0])) close(); };
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    if (box.querySelector('.dropdown-menu')) return close();
    box.append(h('div', { class: 'dropdown-menu', role: 'menu' }, items().map((it) => (it === null ? h('hr') : typeof it === 'string' ? h('div', { class: 'dropdown-header' }, it)
      : h('button', { type: 'button', class: `dropdown-item${it[2] ? ' selected' : ''}`, role: 'menuitem', onclick: () => { close(); it[1](); } }, it[0])))));
    button.setAttribute('aria-expanded', 'true');
    addEventListener('pointerdown', outside, true);
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); button.focus(); } });
  return box;
}

// ---------- calls ----------

class RpcError extends Error { constructor({ message, data }) { super(data?.message || message); this.data = data; } }
let calls = 0, running = 0;
const loading = h('span', { class: 'o_loading_indicator', hidden: '' }, 'Loading');
async function rpc(route, params, send = window.fetch) {
  running++;
  const slow = setTimeout(() => { loading.hidden = false; }, 250);
  try {
    const r = await send(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: calls++, jsonrpc: '2.0', method: 'call', params }) });
    const { result, error } = await r.json().catch(() => ({ error: { message: `HTTP ${r.status}`, data: { name: 'HTTPError', message: `${route}: HTTP ${r.status}` } } }));
    if (error) throw new RpcError(error);
    return result;
  } finally {
    clearTimeout(slow);
    loading.hidden = !--running || loading.hidden;
  }
}
const quietly = window.__odooDebugHook.fetch; // what Odoo writes into the page: not in the RPC log
const session = await rpc('/web/session/get_session_info', {}, quietly);
const company = session.user_companies.allowed_companies[session.user_companies.current_company];
const user = { userId: session.uid, name: session.name, context: { ...session.user_context, allowed_company_ids: [company.id] } };
const call = (model, method, args = [], kwargs = {}, kind = 'kw') =>
  rpc(`/web/dataset/call_${kind}/${model}/${method}`, { model, method, args, kwargs: { ...kwargs, context: { ...user.context, ...kwargs.context } } });

/** What the visitor starts: an error of the server shows in Odoo's dialog. */
const guard = (f) => async (...args) => { try { return await f(...args); } catch (e) { showError(e); } };
const TITLES = { UserError: 'Invalid Operation', AccessError: 'Access Error', ValidationError: 'Validation Error', MissingError: 'Missing Record', RedirectWarning: 'Warning' };
function showError(e) {
  if (!(e instanceof RpcError)) { console.error(e); return dialog('Odoo Client Error', String(e?.message || e)); }
  const title = TITLES[e.data?.name?.split('.').at(-1)];
  const trace = !title && e.data?.debug && h('details', {}, h('summary', {}, 'See technical details'), h('pre', {}, e.data.debug));
  dialog(title ?? 'Odoo Server Error', e.message, trace);
}
/** A dialog over the page; Escape and ✕ close it, `closed` after. → close() */
function modal(title, body, footer, closed) {
  const before = document.activeElement;
  const close = () => { box.remove(); before?.focus?.({ preventScroll: true }); closed?.(); };
  const box = h('div', { class: 'o_dialog modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, onkeydown: (e) => { if (e.key === 'Escape') close(); } },
    h('div', { class: 'modal-content' },
      h('header', { class: 'modal-header' }, h('h4', { class: 'modal-title' }, title), h('button', { type: 'button', class: 'btn-close', 'aria-label': 'Close', onclick: close }, icon('times'))),
      h('main', { class: 'modal-body' }, body), h('footer', { class: 'modal-footer' }, footer)));
  document.body.append(box);
  if (document.hasFocus()) box.querySelector('.modal-footer button')?.focus({ preventScroll: true });
  return close;
}
function dialog(title, text, more, buttons = [['Close', () => {}, true]]) {
  const close = modal(title, [h('p', {}, text), more], buttons.map(([label, pick, primary]) => h('button', { type: 'button', class: `btn btn-${primary ? 'primary' : 'secondary'}`, onclick: () => { close(); pick(); } }, label)));
}

// ---------- values ----------

const pad = (n) => String(n).padStart(2, '0');
const toDate = (v) => new Date(v.length > 10 ? `${v.replace(' ', 'T')}Z` : `${v}T00:00:00`); // a datetime is UTC, a date has no zone
const day = (d) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
const number = (v, digits) => v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const money = (v, currency = 1) => {
  const c = session.currencies[currency] ?? { symbol: '', position: 'before', digits: [0, 2] };
  return c.position === 'before' ? `${c.symbol} ${number(v, c.digits[1])}` : `${number(v, c.digits[1])} ${c.symbol}`;
};
function format(f, v, rec, widget) {
  if (v === false || v == null) return NUMBER.includes(f.type) && v === 0 ? '0' : '';
  if (widget === 'percentage') return `${number(v * 100, 2).replace(/\.00$/, '')}%`;
  if (widget === 'float_time') return `${pad(Math.trunc(v))}:${pad(Math.round((v % 1) * 60))}`;
  if (f.type === 'monetary' || widget === 'monetary') return money(v, rec?.data[f.currency_field ?? 'currency_id']?.id);
  if (f.type === 'integer') return number(v, 0);
  if (f.type === 'float') return number(v, f.digits?.[1] ?? 2);
  if (f.type === 'datetime') { const d = toDate(v); return `${day(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }
  if (f.type === 'date') return day(toDate(v));
  if (f.type === 'selection') return f.selection.find(([k]) => k === v)?.[1] ?? '';
  if (f.type === 'many2one') return String(v.display_name ?? '').split('\n')[0];
  if (X2M.includes(f.type)) return v.length ? `${v.length} record${v.length > 1 ? 's' : ''}` : 'No records';
  return typeof v === 'object' ? '' : String(v);
}

/** A record on screen: its values, and what its views' expressions see (Odoo: record.evalContextWithVirtualIds). */
class Rec {
  constructor(model, fields, data, parent = null) { Object.assign(this, { model, fields, data, parent, changes: {} }); }
  get ctx() {
    const raw = (f, v) => (f?.type === 'many2one' ? v?.id ?? v ?? false : X2M.includes(f?.type) ? (v || []).map((x) => x.id ?? x) : v);
    const id = this.data.id ?? false;
    return { ...user.context, context: user.context, active_id: id, active_ids: id ? [id] : [], active_model: this.model, current_company_id: company.id,
      ...Object.fromEntries(Object.entries(this.data).map(([k, v]) => [k, raw(this.fields[k], v)])), ...(this.parent && { parent: this.parent.ctx }) };
  }
  test(expr) { try { return evaluateBooleanExpr(expr, this.ctx); } catch { return false; } }
}

// ---------- views ----------

const parseArch = (arch) => new DOMParser().parseFromString(arch, 'text/xml').documentElement;
const viewCache = new Map(); // as the view service keeps them
function getViews(model, views, context, { id: actionId = false, target }) {
  const key = JSON.stringify([model, views, actionId]);
  if (!viewCache.has(key)) {
    const p = call(model, 'get_views', [], { context, views, options: { action_id: actionId, embedded_action_id: false, embedded_parent_res_id: false, load_filters: true, toolbar: true } })
      .catch((e) => { if (target === 'new') throw e; return plainViews(model, views, e); }) // a wizard is nothing without its own
      .then((r) => ({ ...r, archs: Object.fromEntries(Object.entries(r.views).map(([type, v]) => [type, parseArch(v.arch)])) }));
    p.catch(() => viewCache.delete(key));
    viewCache.set(key, p);
  }
  return viewCache.get(key);
}
/** A model whose views the sample lacks: Odoo's default views, from its fields. */
async function plainViews(model, views, error) {
  const fields = await call(model, 'fields_get', [], {}).catch(() => { throw error; });
  const shown = Object.values(fields).filter((f) => f.store !== false && !/^(id|create_|write_|message_|activity_|access_|parent_path|sequence$)/.test(f.name) && !['binary', 'html', 'json', 'properties', 'properties_definition', 'many2one_reference', 'reference'].includes(f.type));
  const name = ['name', 'display_name'].find((n) => n in fields);
  const of = (list, max) => list.filter((f) => f.name !== name).slice(0, max).map((f) => `<field name="${f.name}"/>`).join('');
  const simple = shown.filter((f) => !X2M.includes(f.type) && f.type !== 'text');
  const archs = {
    list: `<list><field name="${name}"/>${of(simple, 5)}</list>`,
    form: `<form><sheet><div class="oe_title"><h1><field name="${name}"/></h1></div><group><group>${of(simple, 9)}</group><group>${of(simple.slice(9), 9)}</group></group></sheet></form>`,
    search: `<search><field name="${name}"/></search>`,
  };
  return { views: Object.fromEntries(views.filter(([, t]) => archs[t]).map(([, t]) => [t, { arch: archs[t], id: false }])), models: { [model]: { fields } } };
}

const ALWAYS = ['True', '1'];
const subViews = (el) => Object.fromEntries([...el.children].filter((c) => ['list', 'kanban', 'form'].includes(c.tagName)).map((c) => [c.tagName, c]));
/** The arch's own <field> elements, not those of a field's own views. */
function fieldsIn(el, found = []) {
  for (const c of el.children) if (c.tagName === 'field') found.push(c); else fieldsIn(c, found);
  return found;
}
const ACTIVITY = ['activity_exception_decoration', 'activity_exception_icon', 'activity_state', 'activity_summary', 'activity_type_icon', 'activity_type_id'];
/** What web_read is asked for (Odoo: relational_model/utils.js → getFieldsSpec). */
function specOf(arch, model, models, ctx) {
  const nodes = Map.groupBy(fieldsIn(arch), (el) => el.getAttribute('name'));
  const { fields } = models[model], spec = {};
  for (const [name, els] of nodes) {
    const f = fields[name], s = (spec[name] = {});
    if (!f) { delete spec[name]; continue; }
    const hidden = els.every((el) => ALWAYS.includes(el.getAttribute('invisible')) || ALWAYS.includes(el.getAttribute('column_invisible')));
    const context = () => { for (const el of els) try { const c = evaluateExpr(el.getAttribute('context') || '{}', ctx); if (Object.keys(c).length) s.context = c; } catch { /* names a parent */ } };
    if (f.type === 'many2one' || f.type === 'reference') { s.fields = hidden ? {} : { display_name: {} }; if (!hidden) context(); }
    if (!X2M.includes(f.type) || hidden) continue;
    const el = els[0], { list, kanban } = subViews(el);
    const sub = list ?? kanban;
    context();
    if (sub) {
      s.fields = specOf(sub, f.relation, models, ctx);
      s.limit = 40;
      if (sub.querySelector(':scope > [widget=handle]')) s.order = 'sequence ASC, id ASC';
    } else {
      const color = /color_field':\s*'(\w+)'/.exec(el.getAttribute('options') ?? '')?.[1];
      s.fields = el.getAttribute('widget') === 'list_activity' ? {} : { display_name: {}, ...(color && { [color]: {} }) };
      if (el.getAttribute('widget') === 'list_activity') for (const n of ACTIVITY) if (fields[n]) spec[n] = fields[n].type === 'many2one' ? { fields: { display_name: {} } } : {};
    }
  }
  return spec;
}

// ---------- fields ----------

const link = (url, text, cls = 'o_form_uri') => h('a', { class: cls, href: url, onclick: (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); e.stopPropagation(); demoOpen(url); } }, text);
const recordUrl = (model, id) => `?${new URLSearchParams({ model, id })}`;
const decoration = (el, rec, kinds) => kinds.find((k) => el.hasAttribute(`decoration-${k}`) && rec.test(el.getAttribute(`decoration-${k}`)));
const KINDS = ['success', 'info', 'primary', 'warning', 'danger', 'muted'];
const tags = (f, list) => h('div', { class: 'o_field_tags' }, list.map((x) => h('span', { class: `o_tag o_tag_color_${x.color ?? 0}` }, x.display_name ?? `#${x.id}`)));

/** The value of a field, not editable: in a cell or on a form. */
function shown(el, f, rec, cell) {
  const v = rec.data[f.name], w = el.getAttribute('widget') ?? '';
  if (w === 'handle') return h('span', { class: 'o_row_handle' }, icon('handle'));
  if (w === 'badge') return v ? h('span', { class: `badge text-bg-${decoration(el, rec, KINDS) ?? 'secondary'}` }, format(f, v, rec)) : '';
  if (w === 'list_activity') return h('span', { class: 'o_activity' }, icon(rec.data.activity_state ? 'check' : 'clock'), rec.data.activity_summary || rec.data.activity_type_id?.display_name || '');
  if (w === 'account-tax-totals-field') return totals(v);
  if (w === 'image' || f.type === 'binary') return cell ? '' : avatar(rec.data.display_name ?? rec.data.name ?? '');
  if (w === 'boolean_favorite') return h('span', { class: 'o_priority' }, icon(v ? 'star' : 'star-o', f.string));
  if (f.type === 'boolean') return h('input', { type: 'checkbox', class: /toggle/.test(w) ? 'o_switch' : null, checked: !!v, disabled: true, 'aria-label': f.string });
  if (w.includes('many2many_tags') || (f.type === 'many2many' && !subViews(el).list && v?.[0]?.display_name)) return tags(f, v || []);
  if (f.type === 'many2one' && v) {
    const lines = String(v.display_name ?? '').split('\n');
    if (w.includes('avatar')) return h('span', { class: 'o_m2o_avatar' }, avatar(lines[0]), h('span', {}, lines[0]));
    if (cell || /no_open'?:\s*True/.test(el.getAttribute('options'))) return lines[0];
    return link(recordUrl(f.relation, v.id), lines.flatMap((l, i) => (i ? [h('br'), h('span', {}, l)] : [h('span', {}, l)])));
  }
  if (f.type === 'html' && v) { const box = h('div', { class: 'o_readonly' }); box.innerHTML = v; return box; } // the snapshot's own
  if (w === 'priority') return h('span', { class: 'o_priority' }, f.selection.slice(1).map(([k]) => icon(k <= v ? 'star' : 'star-o')));
  if (v && w === 'url') return h('a', { class: 'o_form_uri', href: v, target: '_blank', rel: 'noopener' }, v);
  if (v && (w === 'email' || w === 'phone')) return h('a', { class: 'o_form_uri', href: `${w === 'email' ? 'mailto' : 'tel'}:${v}` }, v);
  if (f.name === 'name' && w === 'sol_text') return '';
  return format(f, v, rec, w);
}

/** The order's totals, from tax_totals. */
function totals(v) {
  if (!v) return '';
  const line = (label, amount, cls = '') => h('tr', { class: cls }, h('td', { class: 'o_td_label' }, h('label', { class: 'o_form_label o_tax_total_label' }, label)), h('td', { class: 'o_list_monetary' }, h('span', {}, money(amount, v.currency_id))));
  return h('table', { class: 'o_tax_totals' }, h('tbody', {}, v.subtotals.flatMap((s) => [line(s.name, s.base_amount_currency), ...s.tax_groups.map((g) => line(g.group_name, g.tax_amount_currency))]),
    line('Total', v.total_amount_currency, 'o_total')));
}

/** The same, to edit; `change(value)` once the visitor is done with it. */
function edited(el, f, rec, id, change) {
  const v = rec.data[f.name], w = el.getAttribute('widget') ?? '';
  const common = { id, class: 'o_input', placeholder: el.getAttribute('placeholder'), autocomplete: 'off' };
  if (w === 'boolean_favorite') return h('button', { type: 'button', id, class: 'o_priority', 'aria-pressed': String(!!v), onclick: () => change(!v) }, icon(v ? 'star' : 'star-o', f.string));
  if (f.type === 'boolean') return h('input', { id, type: 'checkbox', class: /toggle/.test(w) ? 'o_switch' : null, checked: !!v, onchange: (e) => change(e.target.checked) });
  if (f.type === 'selection' && w === 'radio') return h('span', { class: 'o_radio' }, f.selection.map(([k, label]) => h('label', {}, h('input', { type: 'radio', name: `radio_${f.name}`, checked: k === v, onchange: () => change(k) }), label)));
  if (f.type === 'selection' && !w.includes('priority')) return h('select', { ...common, onchange: (e) => change(e.target.value || false) }, v && f.required ? '' : h('option', { value: '' }), f.selection.map(([k, label]) => h('option', { value: k, ...(k === v && { selected: '' }) }, label)));
  if (f.type === 'text') return h('textarea', { ...common, rows: Math.min(6, String(v || '').split('\n').length), value: v || '', onchange: (e) => change(e.target.value || false) });
  if (NUMBER.includes(f.type)) return h('input', { ...common, inputmode: 'decimal', value: format(f, v || 0, rec, w), onchange: (e) => change((parseFloat(e.target.value.replace(/[^\d.-]/g, '')) || 0) / (w === 'percentage' ? 100 : 1)) });
  if (f.type === 'date' || f.type === 'datetime') {
    const d = v && toDate(v);
    const own = d && `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return h('input', { ...common, class: `o_input${v ? '' : ' o_empty'}`, type: f.type === 'date' ? 'date' : 'datetime-local', step: 1, value: d ? (f.type === 'date' ? own : `${own}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`) : '',
      onchange: ({ target: { value } }) => change(value && (f.type === 'date' ? value : new Date(value).toISOString().replace('T', ' ').slice(0, 19))) });
  }
  if (f.type === 'many2one') return many2one(el, f, rec, common, change);
  if (f.type === 'char') return h('input', { ...common, value: v || '', onchange: (e) => change(e.target.value || false) });
  return shown(el, f, rec);
}
function many2one(el, f, rec, common, change) {
  const v = rec.data[f.name], name = String(v?.display_name ?? '').split('\n');
  const list = h('ul', { class: 'o-autocomplete--dropdown-menu dropdown-menu', role: 'listbox', hidden: '' });
  let asked = 0;
  const search = guard(async (text) => {
    const n = ++asked;
    let domain = [];
    try { domain = evaluateExpr(el.getAttribute('domain') || '[]', rec.ctx); } catch { /* a parent's value */ }
    const found = await call(f.relation, 'name_search', [], { name: text, operator: 'ilike', args: domain, limit: 8 });
    if (n !== asked) return;
    list.replaceChildren(...found.map(([id, label]) => h('li', { role: 'option', class: 'dropdown-item', onmousedown: (e) => { e.preventDefault(); list.hidden = true; change({ id, display_name: label }); } }, String(label).split('\n')[0])),
      ...(found.length ? [] : [h('li', { class: 'dropdown-header' }, 'No records')]));
    list.hidden = false;
  });
  const input = h('input', { ...common, class: 'o_input o-autocomplete--input', role: 'combobox', 'aria-expanded': 'false', value: name[0],
    onclick: () => search(''), oninput: (e) => search(e.target.value), onkeydown: (e) => { if (e.key === 'Escape') list.hidden = true; },
    onblur: (e) => { list.hidden = true; asked++; if (!e.target.value && v) change(false); else e.target.value = name[0]; } });
  return h('div', { class: 'o_field_many2one_selection' }, h('div', { class: 'o-autocomplete' }, input, list),
    v && !/no_open'?:\s*True/.test(el.getAttribute('options')) && link(recordUrl(f.relation, v.id), icon('external', 'Internal link'), 'o_external_button'),
    name.length > 1 && h('div', { class: 'o_field_many2one_extra' }, name.slice(1).map((l) => h('div', {}, l))));
}

// ---------- list, of a view or of an x2many field ----------

/** The columns of a <list>: fields and buttons not hidden, for these records' parent. */
function columnsOf(arch, fields, parent) {
  const at = parent ?? new Rec('', {}, {});
  const ctx = parent ? new Rec('', {}, {}, parent) : at;
  return [...arch.children].filter((el) => el.tagName === 'field' && fields[el.getAttribute('name')] && el.getAttribute('optional') !== 'hide' && el.getAttribute('widget') !== 'activity_exception' && !ctx.test(el.getAttribute('column_invisible')))
    .filter((el) => !(el.getAttribute('name') === 'product_id' && arch.querySelector(':scope > [name=product_template_id]')) && el.getAttribute('widget') !== 'sol_text'); // sale's line: one Product column, the description under it
}
function table(arch, fields, records, parent, { select, open, sort } = {}) {
  const cols = columnsOf(arch, fields, parent);
  const cls = (el, f) => `${NUMBER.includes(f.type) && el.getAttribute('widget') !== 'handle' ? ' o_list_number' : ''}${el.getAttribute('widget') === 'handle' ? ' o_handle_cell' : ''}`;
  const head = h('tr', {}, select && h('th', { class: 'o_list_record_selector' }, h('input', { type: 'checkbox', 'aria-label': 'Select all', checked: select.ids.length === records.length && records.length > 0, onchange: (e) => select.all(e.target.checked) })),
    cols.map((el) => {
      const f = fields[el.getAttribute('name')];
      const label = el.getAttribute('widget') === 'handle' ? '' : el.getAttribute('string') || f.string;
      return h('th', { 'data-name': f.name, class: `align-middle${sort ? ' o_column_sortable' : ''}${cls(el, f)}`, onclick: sort && f.sortable !== false && f.store !== false ? () => sort.by(f.name) : null },
        h('span', {}, label), sort?.field === f.name && icon(sort.desc ? 'caret-up' : 'caret'));
    }));
  const rows = records.map((rec) => {
    const type = rec.data.display_type;
    const deco = decoration(arch, rec, KINDS);
    return h('tr', { class: `o_data_row${deco ? ` text-${deco}` : ''}${select?.ids.includes(rec.data.id) ? ' o_data_row_selected' : ''}${type ? ` o_is_${type}` : ''}`, 'data-id': rec.data.id, onclick: open && (() => open(rec.data.id)) },
      select && h('td', { class: 'o_list_record_selector', onclick: (e) => e.stopPropagation() }, h('input', { type: 'checkbox', 'aria-label': 'Select', checked: select.ids.includes(rec.data.id), onchange: () => select.one(rec.data.id) })),
      cols.map((el) => {
        const f = fields[el.getAttribute('name')], hidden = rec.test(el.getAttribute('invisible'));
        const kind = el.getAttribute('widget') === 'badge' ? '' : decoration(el, rec, KINDS);
        const bold = rec.test(el.getAttribute('decoration-bf'));
        const td = h('td', { name: f.name, class: `o_data_cell o_field_cell${cls(el, f)}${kind ? ` text-${kind}` : ''}${bold ? ' fw-bold' : ''}` }, hidden || (type && f.name !== 'product_template_id' && f.name !== 'sequence') ? '' : shown(el, f, rec, true));
        if (f.name === 'product_template_id' && rec.data.name) { // the line's name: the product, then its description
          const [first, ...rest] = rec.data.name.split('\n');
          td.replaceChildren(h('div', { name: f.name, class: 'o_field_widget' }, h('span', {}, type ? rec.data.name : first), !type && rest.length > 0 && h('small', {}, rest.join('\n'))));
        }
        return td;
      }));
  });
  const sums = cols.map((el) => el.getAttribute('sum') && records.length > 0 && format(fields[el.getAttribute('name')], records.reduce((n, r) => n + r.data[el.getAttribute('name')], 0), records[0], el.getAttribute('widget')));
  return h('div', { class: 'o_list_renderer table-responsive' }, h('table', { class: 'o_list_table table' }, h('thead', {}, head), h('tbody', {}, rows),
    sums.some(Boolean) && h('tfoot', { class: 'o_list_footer' }, h('tr', {}, select && h('td'), sums.map((s) => h('td', { class: 'o_list_number' }, s))))));
}

// ---------- form ----------

/** Draws a <form> arch for `rec`. `page`: the notebook tabs left open, kept while the record is drawn again. */
function formRenderer(ctl, rec) {
  const { fields } = rec, models = ctl.views.models;
  const seen = {}; // field name → how many of its nodes: Odoo's ids, name_0, name_1…
  const nodes = {}; // archInfo.fieldNodes
  const ids = new Map();
  for (const el of fieldsIn(ctl.arch)) {
    const name = el.getAttribute('name'), f = fields[name];
    if (!f) continue;
    const id = `${name}_${(seen[name] = (seen[name] ?? -1) + 1)}`;
    ids.set(el, id);
    const attr = (k) => el.getAttribute(k);
    const mod = (k) => attr(k) ?? (f[k] ? 'True' : null);
    let options = {};
    try { options = evaluateExpr(attr('options') || '{}'); } catch { /* shown as none */ }
    const own = ['name', 'widget', 'context', 'string', 'help', 'domain', 'options', 'on_change', 'force_save', 'invisible', 'column_invisible', 'readonly', 'required'];
    nodes[id] = { name, type: f.type, widget: attr('widget'), string: attr('string') ?? f.string, context: attr('context') || '{}', domain: attr('domain') ?? undefined, options,
      invisible: mod('invisible'), readonly: mod('readonly'), required: mod('required'), column_invisible: attr('column_invisible'),
      attrs: Object.fromEntries([...el.attributes].filter((a) => !own.includes(a.name) && !a.name.startsWith('decoration-')).map((a) => [a.name, a.value])), field: { component: { name: null } } };
  }
  const infoOf = (name) => Object.entries(nodes).find(([, n]) => n.name === name);
  const labelFor = (name, text, id) => {
    const n = nodes[id] ?? infoOf(name)?.[1];
    if (!n) return '';
    const readonly = rec.test(n.readonly), help = fields[name].help;
    return h('label', { class: `o_form_label${readonly ? ' o_form_label_readonly' : ''}${readonly && !rec.data[name] ? ' o_form_label_empty' : ''}`, for: id ?? infoOf(name)[0],
      title: odoo.debug ? `Field: ${name}\nType: ${fields[name].type}${n.widget ? `\nWidget: ${n.widget}` : ''}` : null }, text ?? n.string, help && h('sup', { title: help }, '?'));
  };
  const hidden = (el) => rec.test(el.getAttribute('invisible'));
  const kids = (el) => [...el.childNodes].map(draw);

  function widget(el) {
    const f = fields[el.getAttribute('name')], id = ids.get(el);
    if (!f) return '';
    const w = el.getAttribute('widget'), n = nodes[id];
    if (w === 'statusbar') return statusbar(el, f);
    if (w === 'statinfo') return h('div', { class: 'o_stat_info' }, el.getAttribute('nolabel') !== '1' && h('span', { class: 'o_stat_text' }, n.string), h('span', { class: 'o_stat_value' }, format(f, rec.data[f.name], rec)));
    const readonly = rec.test(n.readonly) || ['html', 'binary', 'json', 'monetary', ...X2M].includes(f.type);
    const box = h('div', { name: f.name, class: `o_field_widget o_field_${w ?? f.type}${rec.test(n.readonly) ? ' o_readonly_modifier' : ''}${rec.test(n.required) ? ' o_required_modifier' : ''}${el.getAttribute('class') ? ` ${el.getAttribute('class')}` : ''}`, style: el.getAttribute('style') });
    if (X2M.includes(f.type) && subViews(el).list) box.append(x2many(el, f));
    else if (X2M.includes(f.type) && subViews(el).kanban) box.append(cards(el, f));
    else box.append(...[readonly ? shown(el, f, rec) : edited(el, f, rec, id, (v) => ctl.change(f, v))].filter((x) => x !== ''));
    if (!box.childNodes.length) {
      box.classList.add('o_field_empty');
      if (!readonly || f.type === 'html') box.append(h('span', { class: 'o_placeholder' }, el.getAttribute('placeholder') ?? ''));
    }
    return box;
  }
  function statusbar(el, f) {
    const visible = el.getAttribute('statusbar_visible')?.split(',');
    const now = rec.data[f.name];
    return h('div', { name: f.name, class: 'o_field_widget o_readonly_modifier o_field_statusbar' }, h('div', { class: 'o_statusbar_status', role: 'radiogroup', 'aria-label': 'Statusbar' },
      f.selection.filter(([k]) => !visible || visible.includes(k) || k === now).map(([k, label]) => h('span', { class: `o_arrow_button${k === now ? ' o_arrow_button_current' : ''}`, role: 'radio', 'aria-checked': String(k === now), 'data-value': k }, label))));
  }
  const records = (f) => (rec.data[f.name] || []).filter((x) => typeof x === 'object').map((x) => new Rec(f.relation, models[f.relation]?.fields ?? {}, x, rec));
  function x2many(el, f) {
    const { list } = subViews(el), co = models[f.relation].fields;
    const editable = !rec.test(nodes[ids.get(el)].readonly);
    const add = editable && [...list.querySelectorAll(':scope > control > *')].map((c) => h('button', { type: 'button', class: 'btn btn-link', onclick: c.tagName === 'button' ? () => ctl.button(c) : guard(() => call(f.relation, 'onchange', [[], {}, [], specOf(list, f.relation, models, rec.ctx)])) }, c.getAttribute('string')));
    return h('div', { class: 'o_field_x2many o_field_x2many_list' }, table(list, co, records(f), rec), add && add.length > 0 && h('div', { class: 'o_field_x2many_list_row_add' }, add));
  }
  /** An x2many shown as kanban cards (a customer's contacts): the first values of each, not its template. */
  function cards(el, f) {
    const co = models[f.relation]?.fields ?? {};
    const names = [...new Set([...subViews(el).kanban.querySelectorAll('[t-name] field')].map((x) => x.getAttribute('name')))].filter((n) => ['char', 'selection', 'many2one'].includes(co[n]?.type) && !/^(name|display_name|type|lang|street2?|zip|city|state_id|country_id)$/.test(n));
    return h('div', { class: 'o_kanban_renderer' }, records(f).map((r) => h('button', { type: 'button', class: 'o_kanban_record', onclick: guard(() => openRecord(f.relation, r.data.id)) }, avatar(r.data.name || r.data.display_name || ''),
      h('span', {}, h('b', {}, r.data.name || r.data.display_name || format(co.type ?? { type: 'char' }, r.data.type, r)), names.map((n) => format(co[n], r.data[n], r)).filter(Boolean).slice(0, 3).map((t) => h('span', {}, t))))));
  }

  function group(el) {
    const inner = [...el.children].filter((c) => c.tagName === 'group');
    if (inner.length) return h('div', { class: `o_group${el.getAttribute('col') === '1' ? ' o_group_col_1' : ''}` }, [...el.children].filter((c) => !hidden(c)).map(draw));
    const cells = [];
    for (const c of el.children) {
      if (hidden(c)) continue;
      const nolabel = c.getAttribute('nolabel') === '1';
      if (c.tagName === 'field' && !nolabel) cells.push(h('div', { class: 'o_wrap_label' }, labelFor(c.getAttribute('name'), null, ids.get(c))), h('div', { class: 'o_wrap_input' }, draw(c)));
      else if (c.tagName === 'label' || c.classList.contains('o_td_label')) cells.push(h('div', { class: 'o_wrap_label' }, draw(c)));
      else {
        const wide = c.tagName === 'separator' || c.getAttribute('colspan') === '2' || !cells.length || !cells.at(-1).matches('.o_wrap_label');
        cells.push(h('div', { class: wide ? 'o_span' : 'o_wrap_input' }, draw(c)));
      }
    }
    return h('div', { class: `o_inner_group ${el.getAttribute('class') ?? ''}` }, el.getAttribute('string') && h('div', { class: 'o_horizontal_separator o_span' }, el.getAttribute('string')), cells);
  }
  function notebook(el) {
    const pages = [...el.children].filter((p) => p.tagName === 'page' && !hidden(p));
    const open = pages.find((p) => p.getAttribute('name') === ctl.page) ?? pages[0];
    if (!open) return '';
    const content = h('div', { class: 'o_notebook_content tab-content' }, h('div', { class: 'tab-pane active' }, kids(open)));
    const tabs = pages.map((p) => h('li', { class: 'nav-item' }, h('a', { class: `nav-link${p === open ? ' active' : ''}`, role: 'tab', name: p.getAttribute('name'), href: '#', 'aria-selected': String(p === open),
      onclick: (e) => { e.preventDefault(); ctl.page = p.getAttribute('name'); ctl.draw(); } }, p.getAttribute('string'))));
    return h('div', { class: 'o_notebook' }, h('div', { class: 'o_notebook_headers' }, h('ul', { class: 'nav nav-tabs', role: 'tablist' }, tabs)), content);
  }
  function button(el) {
    const special = /btn-|oe_highlight|oe_link|oe_stat_button/.exec(el.getAttribute('class') ?? '')?.[0];
    const cls = special === 'oe_stat_button' ? 'btn oe_stat_button' : special === 'oe_highlight' ? 'btn btn-primary' : special === 'oe_link' ? 'btn btn-link' : special ? `btn ${el.getAttribute('class')}` : 'btn btn-secondary';
    const ic = el.getAttribute('icon');
    return h('button', { type: 'button', name: el.getAttribute('name'), id: el.getAttribute('id'), class: cls, title: el.getAttribute('title') ?? el.getAttribute('help'), onclick: () => ctl.button(el) },
      ic && icon(ic.replace('fa-', '')), el.getAttribute('string') && h('span', {}, el.getAttribute('string').trim()), kids(el));
  }
  /** One node of the arch → DOM. */
  function draw(el) {
    if (el.nodeType === Node.TEXT_NODE) return el.data.replace(/\s+/g, ' ');
    if (el.nodeType !== Node.ELEMENT_NODE || hidden(el)) return '';
    switch (el.tagName) {
      case 'field': return widget(el);
      case 'button': return button(el);
      case 'group': return group(el);
      case 'notebook': return notebook(el);
      case 'label': return el.hasAttribute('for') ? labelFor(el.getAttribute('for'), el.getAttribute('string')) : h('label', {}, kids(el));
      case 'separator': return h('div', { class: 'o_horizontal_separator' }, el.getAttribute('string') ?? '');
      case 'widget': return el.getAttribute('name') === 'web_ribbon' ? h('div', { class: 'ribbon' }, h('span', { class: el.getAttribute('bg_color') }, el.getAttribute('title'))) : '';
      case 'header': case 'footer': case 'sheet': case 'chatter': case 'script': return '';
      default: {
        if (el.getAttribute('name') === 'button_box') return ''; // in the control panel
        const at = Object.fromEntries([...el.attributes].filter((a) => ['class', 'style', 'title', 'role', 'name', 'id'].includes(a.name)).map((a) => [a.name, a.value]));
        const fa = el.tagName === 'i' && /\bfa-([\w-]+)/.exec(at.class)?.[1];
        return fa ? icon(fa, at.title) : h(/^[a-z][a-z0-9]*$/.test(el.tagName) ? el.tagName : 'div', at, kids(el));
      }
    }
  }
  const top = (tag) => [...ctl.arch.children].find((c) => c.tagName === tag);
  const sheet = top('sheet') ?? ctl.arch;
  const outside = sheet === ctl.arch ? [] : [...ctl.arch.children].filter((c) => c !== sheet && !['header', 'field'].includes(c.tagName)); // the alerts over it
  const header = top('header');
  const bar = header && h('div', { class: 'o_form_statusbar' }, h('div', { class: 'o_statusbar_buttons' }, [...header.children].filter((c) => c.tagName === 'button').map(draw)), [...header.children].filter((c) => c.tagName === 'field').map(draw));
  const body = h('div', { class: `o_form_renderer o_form_editable ${ctl.arch.getAttribute('class') ?? ''}` }, bar, h('div', { class: 'o_form_sheet_bg' }, outside.map(draw), h('div', { class: 'o_form_sheet' }, kids(sheet))));
  const box = sheet.querySelector('[name=button_box]');
  return { body, nodes, statButtons: box ? [...box.children].map(draw) : [] };
}

/** The record's messages and what changed in them (o-mail-Message-tracking: ⌥+click copies the field's name). */
async function chatter(ctl, box) {
  const [thread, { data, messages }] = await Promise.all([
    rpc('/mail/thread/data', { request_list: ['activities', 'attachments', 'followers', 'scheduledMessages', 'suggestedRecipients'], thread_id: ctl.resId, thread_model: ctl.model }),
    rpc('/mail/thread/messages', { thread_id: ctl.resId, thread_model: ctl.model, limit: 30 }),
  ]);
  const person = (p) => data['res.partner']?.find((x) => x.id === p?.id)?.name ?? 'OdooBot';
  const post = (type) => guard(() => rpc('/mail/message/post', { thread_id: ctl.resId, thread_model: ctl.model, post_data: { body: '', message_type: 'comment', subtype_xmlid: type } }));
  const followers = thread['mail.thread']?.[0]?.followersCount ?? 0;
  const value = (t) => (t?.value === false || t?.value == null || t.value === '' ? 'None' : String(t.value));
  box.replaceChildren(
    h('div', { class: 'o-mail-Chatter-topbar' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: post('mail.mt_comment') }, 'Send message'), h('button', { type: 'button', class: 'btn btn-secondary', onclick: post('mail.mt_note') }, 'Log note'),
      h('span', { class: 'o-mail-Followers' }, icon('user', 'Followers'), String(followers))),
    ...(thread['mail.activity'] ?? []).map((a) => h('div', { class: 'o-mail-Activity' }, avatar(a.user_id[1]), h('div', {}, h('b', {}, `Due ${day(toDate(a.date_deadline))}: `), `“${a.summary || a.display_name}” for ${a.user_id[1]}`))),
    ...messages.map((id) => data['mail.message'].find((m) => m.id === id)).map((m) => {
      const body = h('div', { class: 'o-mail-Message-body' });
      body.innerHTML = m.body; // the snapshot's own
      return h('div', { class: 'o-mail-Message' }, avatar(person(m.author)), h('div', {}, h('div', { class: 'o-mail-Message-header' }, h('b', { class: 'o-mail-Message-author' }, person(m.author)), h('small', { class: 'o-mail-Message-date' }, format({ type: 'datetime' }, m.date))),
        m.body && body, m.subtype_description && m.subtype_description !== m.body && h('div', {}, m.subtype_description),
        m.trackingValues?.length > 0 && h('ul', {}, m.trackingValues.map((t) => h('li', { class: 'o-mail-Message-tracking' }, h('span', { class: 'o-mail-Message-trackingOld' }, value(t.oldValue)), icon('arrow-right', 'changed to'),
          h('span', { class: 'o-mail-Message-trackingNew' }, value(t.newValue)), h('span', { class: 'o-mail-Message-trackingField' }, `(${t.changedField ?? t.fieldName})`))))));
    }));
}

// ---------- the action service ----------

const manager = h('div', { class: 'o_action_manager' });
/** The controllers open, the breadcrumb's: the last one is on screen. */
let stack = [];
const top = () => stack.at(-1);
const root = { env: { services: {} }, __owl__: { component: null, children: {} } };

/** What Odoo Debug reads of the screen: the current controller, and its component in the webclient's tree. */
function publish(ctl, component) {
  const props = { resModel: ctl.model, ...(ctl.type === 'form' && { resId: ctl.resId }), context: { ...user.context, ...ctl.context }, domain: ctl.type === 'list' ? ctl.fullDomain() : ctl.domain };
  root.env.services.action.currentController = { jsId: `controller_${stack.length}`, displayName: ctl.name, action: ctl.action, view: { type: ctl.type }, props, currentState: { resId: ctl.resId || undefined } };
  root.__owl__.children = { view: { component: { ...component, props }, children: {} } };
}
/** The address: /demo/ is a file, so the place is in its query. `kind`: pushState, replaceState or nothing. */
function moved(ctl, kind) {
  const query = new URLSearchParams();
  const own = ctl.action.path || ctl.action.xml_id || ctl.action.id;
  if (own && !(own === START.action && ctl.type === 'form')) query.set('action', own);
  if (!own || ctl.type === 'form') query.set('model', ctl.model);
  if (ctl.type === 'form') query.set('id', ctl.resId ?? 'new');
  if (odoo.debug) query.set('debug', odoo.debug);
  if (kind) history[kind](null, '', `?${query}`);
  document.title = `${ctl.name || ctl.action.name || ctl.model} · Odoo`;
  const parts = stack.map((c, i) => (c.type === 'form' ? `${stack[i - 1]?.action === c.action ? '' : `${c.model}/`}${c.resId ?? 'new'}` : c.action.path || (c.action.id ? `action-${c.action.id}` : c.model)));
  if (parent !== window) parent.postMessage({ demo: 'url', url: `localhost:8069/odoo/${parts.join('/')}` }, location.origin);
}

/** Shows the last controller of `next`, the new stack: its views, its data, then the page. The screen before stays if a call fails. */
async function go(next, kind = 'pushState') {
  const before = manager.shown, ctl = next.at(-1);
  stack = next;
  try {
    if (before && before !== ctl && before.dirty()) await before.save();
    await ctl.load();
  } catch (e) { if (stack === next) stack = before?.stack ?? []; throw e; }
  if (stack !== next) return; // the visitor went elsewhere meanwhile
  ctl.stack = stack;
  ctl.draw(true);
  moved(ctl, kind);
}

const viewsOf = (action) => (action.target === 'new' ? action.views : [...action.views, [[action.search_view_id || false].flat()[0], 'search']]);
/** A record or a model opened by its address: no action of the database behind it. */
const plainAction = (model, extra) => ({ type: 'ir.actions.act_window', res_model: model, views: [[false, 'form']], ...extra });
const contextOf = (action) => (typeof action.context === 'string' ? evaluateExpr(action.context || '{}', { ...user.context, uid: user.userId }) : action.context ?? {});

async function doAction(request, options = {}) {
  if (request === 'soft_reload' || request?.tag === 'soft_reload' || request?.tag === 'reload') return top().reload();
  const extra = options.additionalContext;
  const action = typeof request === 'object' ? { ...request } : await rpc('/web/action/load', { action_id: /^\d+$/.test(request) ? Number(request) : request, context: { ...user.context, ...extra } });
  if (!action) return;
  if (action.type === 'ir.actions.act_window_close') return;
  if (action.type === 'ir.actions.act_url') return isOdoo(new URL(action.url, location.href)) ? demoOpen(action.url) : void window.open(action.url, '_blank', 'noopener');
  if (action.type !== 'ir.actions.act_window') return dialog('Not in this demo', `“${action.name ?? action.tag ?? action.type}” is not a list or a form. Install Odoo Debug and run it on your Odoo.`);
  action.views ??= [[false, 'list'], [false, 'form']];
  const all = { ...contextOf(action), ...extra };
  const context = Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith('search_default_')));
  if (action.target === 'new') {
    const wizard = new Wizard(action, action.res_model, action.res_id || null, { context, name: action.name });
    await wizard.load();
    return wizard.draw();
  }
  const model = action.res_model, id = options.resId ?? (action.res_id || null);
  const type = action.views.find(([, t]) => t === 'list' || t === 'form')?.[1];
  if (!type) return dialog('Not in this demo', `“${action.name}” has no list or form view. Install Odoo Debug and run it on your Odoo.`);
  const kept = options.clearBreadcrumbs || !stack.length ? [] : stack;
  const list = action.views.some(([, t]) => t === 'list') ? new List(action, context, all) : null;
  await go(id || type === 'form' || !list ? [...kept, ...(options.resId && list ? [list] : []), new Form(action, model, id, { context, name: action.name })] : [...kept, list], options.kind);
}
const openRecord = (model, id) => go([...stack, new Form(plainAction(model), model, id)]);

class Controller {
  constructor(action, model, context) { Object.assign(this, { action, model, context: context ?? {}, name: action.name, domain: [] }); }
  dirty() { return false; }
  async getViews() {
    this.views = await getViews(this.model, viewsOf(this.action), this.context, this.action);
    this.arch = this.views.archs[this.type];
    this.fields = this.views.models[this.model].fields;
    if (!this.arch) throw new Error(`No ${this.type} view for ${this.model}`);
  }
  breadcrumb(more) {
    const back = stack.slice(0, -1);
    return h('div', { class: 'o_breadcrumb' }, back.length > 0 && h('ol', { class: 'breadcrumb' }, back.slice(-2).map((c) => h('li', { class: 'breadcrumb-item o_back_button' }, h('a', { href: '#', onclick: guard((e) => { e.preventDefault(); return go(stack.slice(0, stack.indexOf(c) + 1)); }) }, c.name)))),
      h('div', { class: 'o_last_breadcrumb_item active' }, h('span', {}, this.name || 'New'), more));
  }
  /** Drawn in place of the one before; its content keeps its scroll while it is the same controller. */
  mount(cls, ...parts) {
    const old = manager.querySelector('.o_content')?.scrollTop ?? 0, same = this === manager.shown;
    manager.shown = this;
    manager.replaceChildren(h('div', { class: `${cls} o_view_controller o_action` }, ...parts));
    if (same) manager.querySelector('.o_content').scrollTop = old;
  }
  pager(at, total, move) {
    return h('nav', { class: 'o_pager', 'aria-label': 'Pager' }, h('span', { class: 'o_pager_counter' }, h('span', { class: 'o_pager_value' }, at), ' / ', h('span', { class: 'o_pager_limit' }, String(total))),
      h('button', { type: 'button', class: 'btn btn-secondary o_pager_previous', 'aria-label': 'Previous', disabled: !move, onclick: guard(() => move(-1)) }, icon('left')), h('button', { type: 'button', class: 'btn btn-secondary o_pager_next', 'aria-label': 'Next', disabled: !move, onclick: guard(() => move(1)) }, icon('right')));
  }
  create = guard(() => go([...(this.type === 'form' ? stack.slice(0, -1) : stack), new Form(this.action, this.model, null, { context: this.context })]));
}

class List extends Controller {
  type = 'list';
  selected = [];
  order = null;
  constructor(action, context, defaults) { super(action, action.res_model, context); this.defaults = defaults; }
  fullDomain() {
    let own = [];
    try { own = evaluateExpr(this.action.domain || '[]', { ...user.context, uid: user.userId }); } catch { /* the action's own error, in Odoo too */ }
    return [own, ...(this.facets ?? []).map((x) => x.domain)].filter((d) => d.length).flatMap((d, i, all) => [...(i < all.length - 1 ? ['&'] : []), ...(all.length > 1 ? normal(d) : d)]);
  }
  async load() {
    await this.getViews();
    if (!this.facets) { // the action's default filters
      this.facets = [];
      for (const f of this.filters()) if (this.defaults[`search_default_${f.getAttribute('name')}`]) this.facets.push(this.facet(f));
    }
    const spec = specOf(this.arch, this.model, this.views.models, { ...user.context, ...this.context });
    const { length, records } = await call(this.model, 'web_search_read', [], { specification: spec, offset: 0, order: this.order ? `${this.order.field} ${this.order.desc ? 'DESC' : 'ASC'}` : '', limit: this.action.limit || 80, context: { bin_size: true, ...this.context }, count_limit: 10001, domain: this.fullDomain() });
    this.length = length;
    this.records = records.map((r) => new Rec(this.model, this.fields, r));
    this.selected = this.selected.filter((id) => records.some((r) => r.id === id));
  }
  async reload() { await this.load(); this.draw(); }
  filters() { return [...(this.views.archs.search?.querySelectorAll('filter[domain]') ?? [])].filter((f) => f.getAttribute('domain') !== '[]' && !ALWAYS.includes(f.getAttribute('invisible'))); }
  facet(f) { return { key: f.getAttribute('name'), label: f.getAttribute('string'), domain: evaluateExpr(f.getAttribute('domain'), { ...user.context, uid: user.userId }) }; }
  /** Typed in the search box: the search view's first field, as Enter does in Odoo. */
  search(text) {
    const f = this.views.archs.search?.querySelector('field');
    const name = f?.getAttribute('name') ?? 'display_name';
    const domain = f?.hasAttribute('filter_domain') ? evaluateExpr(f.getAttribute('filter_domain'), { self: text }) : [[name, f?.getAttribute('operator') ?? 'ilike', text]];
    this.facets.push({ label: text, of: f?.getAttribute('string') ?? this.fields[name]?.string ?? 'Name', domain });
    return this.reload();
  }
  draw() {
    const { archs } = this.views;
    const ids = this.records.map((r) => r.data.id);
    const pick = (list) => { this.selected = list; this.draw(); };
    const remove = (x) => guard(() => { this.facets = this.facets.filter((y) => y !== x); return this.reload(); });
    const input = h('input', { type: 'text', class: 'o_searchview_input', placeholder: 'Search...', 'aria-label': 'Search...', onkeydown: guard((e) => {
      if (e.key === 'Enter' && e.target.value.trim()) return this.search(e.target.value.trim());
      if (e.key === 'Backspace' && !e.target.value && this.facets.length) return remove(this.facets.at(-1))();
    }) });
    const toggle = h('button', { type: 'button', class: 'o_searchview_dropdown_toggler', 'aria-label': 'Toggle Search Panel' }, icon('caret'));
    const menu = dropdown(toggle, () => ['Filters', ...this.filters().map((f) => {
      const on = this.facets.find((x) => x.key === f.getAttribute('name'));
      return [f.getAttribute('string'), guard(() => { if (on) return remove(on)(); this.facets.push(this.facet(f)); return this.reload(); }), on];
    })]);
    const chosen = this.selected.length > 0 && h('div', { class: 'o_list_selection_box' }, h('b', {}, String(this.selected.length)), ' selected', h('button', { type: 'button', class: 'btn-close', 'aria-label': 'Unselect All', onclick: () => pick([]) }, icon('times')));
    const headed = [...(this.arch.querySelectorAll(':scope > header > button') ?? [])].map((b) => h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => this.button(b) }, b.getAttribute('string')));
    const table_ = table(this.arch, this.fields, this.records, null, {
      select: { ids: this.selected, all: (on) => pick(on ? ids : []), one: (id) => pick(this.selected.includes(id) ? this.selected.filter((x) => x !== id) : [...this.selected, id]) },
      sort: { ...this.order, by: guard((field) => { this.order = { field, desc: this.order?.field === field && !this.order.desc }; return this.reload(); }) },
      open: archs.form || this.action.views.some(([, t]) => t === 'form') ? guard((id) => go([...stack, new Form(this.action, this.model, id, { context: this.context, ids })])) : null,
    });
    this.mount('o_list_view', h('div', { class: 'o_control_panel' },
      h('div', { class: 'o_control_panel_breadcrumbs' }, h('button', { type: 'button', class: 'btn btn-primary o_list_button_add', onclick: this.create }, 'New'), this.breadcrumb()),
      h('div', { class: 'o_control_panel_actions' }, chosen ? [chosen, headed] : h('div', { class: 'o_searchview', role: 'search' }, icon('search'), h('div', { class: 'o_searchview_input_container' },
        this.facets.map((x) => h('span', { class: 'o_searchview_facet' }, x.of ? h('span', { class: 'o_searchview_facet_label' }, x.of) : h('span', { class: 'o_searchview_facet_label' }, icon('filter')), h('span', { class: 'o_facet_values' }, x.label), h('button', { type: 'button', class: 'o_facet_remove', 'aria-label': 'Remove', onclick: remove(x) }, icon('times')))), input), menu)),
      h('div', { class: 'o_control_panel_navigation' }, this.pager(ids.length ? `1-${ids.length}` : '0', this.length))),
    h('div', { class: 'o_content' }, table_, !ids.length && h('p', { class: 'o_view_nocontent' }, 'No record found')));
    publish(this, { model: { root: { resModel: this.model, selection: this.selected.map((resId) => ({ resId })), isDomainSelected: false } } });
  }
  button = guard((el) => runButton(this, el, this.selected));
}
/** Every "and" of a domain written out, so that domains can be put together. */
function normal(domain) {
  let need = 1;
  const out = [];
  for (const x of domain) {
    if (need === 0) { out.unshift('&'); need = 1; }
    out.push(x);
    if (x === '&' || x === '|') need++; else if (x !== '!') need--;
  }
  return out;
}

class Form extends Controller {
  type = 'form';
  constructor(action, model, resId, { context, ids, name } = {}) {
    super(action, model, context);
    Object.assign(this, { resId, ids: ids ?? (resId ? [resId] : []), name });
  }
  dirty() { return !!this.rec && Object.keys(this.rec.changes).length > 0; }
  spec() { return specOf(this.arch, this.model, this.views.models, { ...user.context, ...this.context, id: this.resId, parent: {} }); }
  async load() {
    await this.getViews();
    if (!this.resId) { // a new one: the server's defaults, an x2many's as commands
      const spec = this.spec();
      const { value } = await call(this.model, 'onchange', [[], {}, [], { ...spec, display_name: {} }], { context: this.context });
      const start = (k) => (X2M.includes(this.fields[k].type) ? (value[k] || []).filter((c) => c[2]).map(([, id, v]) => ({ id, ...v })) : value[k] ?? (NUMBER.includes(this.fields[k].type) ? 0 : false));
      return this.set({ ...Object.fromEntries(Object.keys(spec).map((k) => [k, start(k)])), display_name: 'New' });
    }
    const [data] = await call(this.model, 'web_read', [[this.resId]], { context: { ...this.context, bin_size: true }, specification: { ...this.spec(), display_name: {} } });
    if (!data) throw new RpcError({ message: 'Missing Record', data: { name: 'odoo.exceptions.MissingError', message: `Record does not exist or has been deleted.\n(Record: ${this.model}(${this.resId},), User: ${user.userId})` } });
    this.set(data);
  }
  set(data) { this.rec = new Rec(this.model, this.fields, data); this.name = data.display_name; }
  async reload() { await this.load(); this.draw(true); }
  change(f, value) {
    this.rec.changes[f.name] = f.type === 'many2one' ? value && value.id : value;
    this.rec.data[f.name] = value;
    setTimeout(() => { // once the focus is where the visitor put it
      const at = document.activeElement?.closest?.('.o_form_renderer [name]')?.getAttribute('name');
      this.draw();
      if (at) manager.querySelector(`.o_form_renderer [name="${at}"] :is(input, select, textarea)`)?.focus({ preventScroll: true });
    });
  }
  async save() {
    const { data: all, changes } = this.rec;
    const own = (k) => k in this.fields && k !== 'display_name' && !this.fields[k].readonly;
    const plain = (k, v) => (X2M.includes(this.fields[k].type) ? v.filter((x) => x.id).map((x) => [4, x.id]) : v?.id ?? v);
    const values = { ...(this.resId ? {} : Object.fromEntries(Object.keys(all).filter(own).map((k) => [k, plain(k, all[k])]))), ...changes };
    const [data] = await call(this.model, 'web_save', [this.resId ? [this.resId] : [], values], { context: this.context, specification: { ...this.spec(), display_name: {} } });
    this.set(data);
    if (!this.resId) { this.resId = data.id; this.ids = [data.id]; this.saved(); }
    this.draw(true);
  }
  saved() { moved(this, 'replaceState'); }
  button = guard(async (el) => { if (this.dirty()) await this.save(); await runButton(this, el, [this.resId]); });
  draw(fresh = false) {
    const { body, nodes, statButtons } = formRenderer(this, this.rec);
    const at = this.ids.indexOf(this.resId);
    const move = this.ids.length > 1 && ((by) => { const next = new Form(this.action, this.model, this.ids.at((at + by) % this.ids.length), { context: this.context, ids: this.ids }); next.page = this.page; return go([...stack.slice(0, -1), next], 'replaceState'); });
    const dirty = this.dirty() || !this.resId;
    if (this.resId && this.views.archs.form.querySelector('chatter')) {
      this.chatter = fresh || !this.chatter ? h('div', { class: 'o-mail-Chatter' }) : this.chatter;
      if (fresh) chatter(this, this.chatter).catch((e) => this.chatter.replaceChildren(h('p', { class: 'text-muted' }, e.message)));
    }
    const more = h('button', { type: 'button', class: 'btn', 'aria-label': 'Actions' }, icon('cog'));
    const refused = (method) => guard(async () => { await call(this.model, method, [[this.resId]]); await go(stack.slice(0, -1)); });
    this.mount('o_form_view', h('div', { class: 'o_control_panel' },
      h('div', { class: 'o_control_panel_breadcrumbs' }, h('button', { type: 'button', class: 'btn btn-outline-primary o_form_button_create', onclick: this.create }, 'New'), this.breadcrumb(dropdown(more, () => [['Duplicate', refused('copy')], ['Delete', () => dialog('Bye-bye, record!', 'Ready to make your record disappear into thin air? Are you sure?', null, [['Delete', refused('unlink'), true], ['No, keep it', () => {}]])]])),
        dirty && h('div', { class: 'o_form_status_indicator_buttons' }, h('button', { type: 'button', class: 'btn o_form_button_save', 'aria-label': 'Save manually', title: 'Save manually', onclick: guard(() => this.save()) }, icon('save')),
          h('button', { type: 'button', class: 'btn o_form_button_cancel', 'aria-label': 'Discard all changes', title: 'Discard all changes', onclick: guard(() => { this.rec.changes = {}; return this.resId || stack.length < 2 ? this.reload() : go(stack.slice(0, -1)); }) }, icon('undo')))),
      statButtons.some((b) => b !== '') && h('div', { class: 'o_control_panel_actions' }, h('div', { class: 'o-form-buttonbox' }, statButtons)),
      h('div', { class: 'o_control_panel_navigation' }, this.resId ? this.pager(String(at + 1), this.ids.length, move) : '')),
    h('div', { class: 'o_content' }, body, this.chatter));
    publish(this, this.component(nodes));
  }
  component(nodes) {
    const { rec } = this;
    return { archInfo: { fieldNodes: nodes }, model: { root: { resModel: this.model, resId: this.resId, isInEdition: true, get evalContextWithVirtualIds() { return rec.ctx; } } } };
  }
}

/** An action with target "new": its form in a dialog, over the screen it acts on. */
class Wizard extends Form {
  saved() {}
  draw() {
    this.close?.();
    const { body, nodes } = formRenderer(this, this.rec);
    const footer = [...(this.arch.querySelector('footer')?.children ?? [])].filter((b) => !this.rec.test(b.getAttribute('invisible')));
    this.close = modal(this.action.name, body, footer.map((b) => h('button', { type: 'button', class: `btn ${/btn-primary|oe_highlight/.test(b.getAttribute('class')) ? 'btn-primary' : 'btn-secondary'}`, onclick: () => this.button(b) }, b.getAttribute('string'))), () => { delete root.__owl__.children.dialog; });
    root.__owl__.children.dialog = { component: this.component(nodes), children: {} };
  }
  button = guard(async (el) => {
    if (el.getAttribute('special') === 'cancel') return this.close();
    if (!this.resId || this.dirty()) await this.save();
    const next = await call(this.model, el.getAttribute('name'), [[this.resId]], { context: this.context }, 'button');
    this.close();
    await after(next);
  });
}

/** A view's button: its method or its action, then the screen again. */
async function runButton(ctl, el, ids) {
  const name = el.getAttribute('name');
  const ask = el.getAttribute('confirm');
  if (ask && !(await new Promise((ok) => dialog('Confirmation', ask, null, [['Ok', () => ok(true), true], ['Cancel', () => ok(false)]])))) return;
  let context = {};
  try { context = evaluateExpr(el.getAttribute('context') || '{}', ctl.rec?.ctx ?? user.context); } catch { /* names a field not read */ }
  const active = { active_id: ids[0], active_ids: ids, active_model: ctl.model };
  if (el.getAttribute('type') === 'action') return doAction(name, { additionalContext: { ...context, ...active } });
  const next = await call(ctl.model, name, [ids], { context }, 'button');
  await after(next);
}
/** What a button's method gave back: an action to go on with, else the screen again. */
const after = (next) => (next?.type && next.type !== 'ir.actions.act_window_close' ? doAction(next) : top().reload());

const fieldsOf = new Map(); // the field service: fields_get of a model, once
root.env.services = {
  action: { currentController: null, doAction },
  field: { loadFields: (model) => { if (!fieldsOf.has(model)) fieldsOf.set(model, call(model, 'fields_get', [])); return fieldsOf.get(model); } },
};
odoo.loader = { modules: new Map([['@web/core/py_js/py', { evaluateExpr, evaluateBooleanExpr }], ['@web/core/user', { user }]]) };
odoo.__WOWL_DEBUG__ = { root };

// ---------- the navbar ----------

async function navbar() {
  const menus = await quietly('/web/webclient/load_menus/1').then((r) => (r.ok ? r.json() : null)).catch(() => null) ?? { root: { children: [] } };
  const openMenu = guard((m) => doAction(m.actionPath || m.actionID, { clearBreadcrumbs: true }));
  const app = Object.values(menus).find((m) => m.xmlid === 'sale.sale_menu_root');
  const leaves = (id) => { const m = menus[id]; return m.children.length ? [m.name, ...m.children.flatMap(leaves)] : [[m.name, () => openMenu(m)]]; };
  const apps = dropdown(h('button', { type: 'button', class: 'o_navbar_apps_menu', title: 'Home Menu', 'aria-label': 'Home Menu' }, icon('apps')),
    () => menus.root.children.map((id) => [menus[id].name, () => openMenu(menus[id])]));
  const sections = (app?.children ?? []).map((id) => dropdown(h('button', { type: 'button' }, menus[id].name), () => menus[id].children.flatMap(leaves)));
  const count = (name, label) => h('span', { class: 'o_menu_systray_item' }, icon(name, label), h('span', { class: 'badge', hidden: '' }));
  const messages = count('comments', 'Messages'), activities = count('clock', 'Activities');
  guard(async () => { // as the mail store starts
    const { Store } = await rpc('/mail/data', { init_messaging: {}, failures: true, systray_get_activities: true, context: user.context });
    for (const [el, n] of [[messages, Store?.inbox?.counter], [activities, Store?.activityCounter]]) if (n) Object.assign(el.lastChild, { textContent: n, hidden: false });
  })();
  return h('header', { class: 'o_navbar' }, h('nav', { class: 'o_main_navbar' }, apps, h('button', { type: 'button', class: 'o_menu_brand', onclick: () => app && openMenu(app) }, app?.name ?? 'Sales'), h('div', { class: 'o_menu_sections' }, sections),
    h('div', { class: 'o_menu_systray' },
      odoo.debug && dropdown(h('button', { type: 'button', class: 'o_debug_manager', title: 'Open Developer Tools', 'aria-label': 'Open Developer Tools' }, icon('bug')), () => [['Leave Debug Mode', () => { location.search = new URLSearchParams([...new URLSearchParams(location.search), ['debug', '0']].filter(([k, v]) => k !== 'debug' || v === '0')); }]]),
      messages, activities, h('span', { class: 'oe_topbar_name' }, company.name), avatar(user.name))));
}

/** A place of the webclient, from an address of /demo/ or of Odoo (/odoo/sales/7, /odoo/action-…, /odoo/res.partner/11). */
function place(href) {
  const url = new URL(href, location.href);
  const path = url.pathname.match(/^\/odoo\/(?:.*\/)?(?:action-([\w.]+)|([a-z][\w-]*(?:\.\w+)*))(?:\/(\d+))?$/);
  const q = path ? { action: path[1] ?? (path[2].includes('.') ? null : path[2]), model: path[2]?.includes('.') ? path[2] : null, id: path[3] } : Object.fromEntries(url.searchParams);
  if (!q.action && !q.model) return START;
  return { action: q.action || (q.model === 'sale.order' ? START.action : null), model: q.model, id: Number(q.id) || null };
}
async function openPlace({ action, model, id }, kind, clearBreadcrumbs = true) {
  if (action) return doAction(action, { resId: id, clearBreadcrumbs, kind });
  return doAction(plainAction(model, id ? {} : { name: model, views: [[false, 'list'], [false, 'form']] }), { resId: id, clearBreadcrumbs, kind });
}
const demoOpen = guard(async (href) => {
  const url = new URL(href, location.href);
  const to = place(href);
  if (url.pathname.startsWith('/odoo/') || !isOdoo(url)) return to.id && !to.action ? openRecord(to.model, to.id) : openPlace(to);
  const r = await quietly(url.pathname + url.search);
  if (r.status >= 400) return dialog('Not in this demo', `This demo has no ${url.pathname}. Install Odoo Debug and run it on your Odoo.`);
  if (url.pathname === '/web/become') location.reload(); // another user in the session
  else window.open(URL.createObjectURL(await r.blob()));
});
addEventListener('popstate', guard(() => openPlace(place(location.href), null)));

// Odoo's own addresses, followed by a link or by a function of the panel (/web/become): not pages of this site.
const isOdoo = (url) => url.origin === location.origin && !url.href.startsWith(new URL('.', location.href).href);
window.navigation?.addEventListener('navigate', (e) => {
  const url = new URL(e.destination.url);
  if (!e.cancelable || !isOdoo(url)) return;
  e.preventDefault();
  demoOpen(url.href);
});

const bar = h('header', { class: 'o_navbar' });
document.body.append(bar, manager, loading);
navbar().then((el) => bar.replaceWith(el));
export const drawn = guard(() => openPlace(place(location.href), 'replaceState'))();
export { demoOpen as open, START, top as shownNow };
