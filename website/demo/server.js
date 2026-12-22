// The Odoo of /demo/: answers the routes of an Odoo 18 from data.json, a snapshot of a real one (tools/demo-data.mjs).
//   ORM        search_read, read, web_read, read_group, write…: evaluated on the snapshot's rows, as odoo/models.py does
//   recorded   what only Odoo computes (views, profiles, a dry run in Python, an error): the answer the real one gave
//   refused    the rest: an Odoo error that says what the demo lacks. Never an invented value.
// No DOM, no import: the page and Node (tests/unit/website/demo-server.test.ts) run it as it is.
//
//   const server = createServer(data, saved)   saved: what save() gave before a reload of the page (optional)
//   await server.handle(url, { method, body })  → { status, type, body }, body a string
//   server.save()                               → the rows changed and the session, as JSON: keep it across a reload

const PANEL_MARK = 'odoo_debug_panel=1'; // src/odoo/rpc.ts
const LOG = ['create_uid', 'create_date', 'write_uid', 'write_date'];
const NEGATIVE = new Set(['!=', 'not in', 'not like', 'not ilike', 'not any', '<>']);
const OPERATORS = new Set(['=', '!=', '<', '<=', '>', '>=', '=?', '=like', '=ilike', 'like', 'not like', 'ilike', 'not ilike', 'in', 'not in', 'child_of', 'parent_of', 'any', 'not any']);
const MODES = { read: 'access', write: 'modify', create: 'create', unlink: 'delete' }; // ir_model.py → ACCESS_ERROR_HEADER

/** A server error as Odoo gives it: the Python exception, its message. */
class OdooError extends Error {
  constructor(name, message, code = 200) { super(message); this.name = name; this.code = code; }
}
const demo = (lacks) => new OdooError('odoo.exceptions.UserError', `This demo ${lacks} Install Odoo Debug and run it on your Odoo.`);
const valueError = (message) => new OdooError('builtins.ValueError', message);
const userError = (message) => new OdooError('odoo.exceptions.UserError', message);

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** A value as Python prints it, for the messages quoting one. */
function py(v) {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'string') return v.includes("'") && !v.includes('"') ? `"${v}"` : `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
  if (Array.isArray(v)) return `[${v.map(py).join(', ')}]`;
  if (isObject(v)) return `{${Object.entries(v).map(([k, x]) => `${py(k)}: ${py(x)}`).join(', ')}}`;
  return String(v);
}

/** SQL LIKE → a test. */
function like(pattern, insensitive) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '\\' && i + 1 < pattern.length) re += pattern[++i].replace(/[^\w\s]/g, '\\$&');
    else re += c === '%' ? '[^]*' : c === '_' ? '[^]' : c.replace(/[^\w\s]/g, '\\$&');
  }
  const x = new RegExp(`^${re}$`, insensitive ? 'iu' : 'u');
  return (s) => x.test(s);
}

/** A column's values: as they are, or numbers written as steps. */
export const openColumn = (c) => { if (!c.d) return c; let at = 0; return c.d.map((step) => (at += step)); };
/** A column few rows have a value in: [which row, its value]. */
const sparse = ({ i, v }) => { const values = openColumn(v); return openColumn({ d: i }).map((at, n) => [at, values[values.length === 1 ? 0 : n]]); };

export function createServer(data, saved = null) {
  if (typeof saved === 'string') saved = JSON.parse(saved);
  // ---------- the tables ----------

  const tables = new Map();
  const touched = new Set(); // "model,id" of the rows changed: what save() keeps
  let version = 0; // of the rows: the inverse index is built again after a change
  const session = { uid: data.session.uid, profile: null, collectors: null, params: null, warm: [], messages: [], ...saved?.session };

  /** The field descriptions, each once: its type's usual attributes, then what differs (a column per attribute; null:
   * the attribute is not there). */
  const defs = Array.from({ length: data.defs.length }, () => ({}));
  for (const [k, c] of Object.entries(data.defs.columns)) {
    if (Array.isArray(c)) c.forEach((v, i) => { if (v !== -1) defs[i][k] = v; }); // -1: as usual
    else for (const [i, v] of sparse(c)) defs[i][k] = v;
  }
  defs.forEach((d, i) => {
    const all = { ...data.attrs[d.type], ...d };
    if (typeof d.selection === 'number') all.selection = data.selections[d.selection];
    defs[i] = Object.fromEntries(Object.entries(all).filter(([, v]) => v !== null));
  });
  let fresh = 0; // a model's list gives 0 for a description used for the first time
  const fieldsOf = new Map(Object.entries(data.models).filter(([, m]) => m.f).map(([model, m]) => {
    const names = m.f.split(' ');
    return [model, Object.fromEntries(m.d.map((i, n) => [names[n], { ...defs[i ? i - 1 : fresh++], name: names[n] }]))];
  }));

  /** The table of `model`: its fields, and its rows by id (from columns: a list per row, one value for all, or the name
   * of a column it equals). */
  function table(model) {
    let t = tables.get(model);
    if (t) return t;
    const m = Object.hasOwn(data.models, model) ? data.models[model] : null;
    if (!m) throw new OdooError('werkzeug.exceptions.NotFound', '404 Not Found: The requested URL was not found on the server. If you entered the URL manually please check your spelling and try again.', 404);
    if (!m.f) throw demo(`leaves out the model ${model} (${labelOf(model)}).`);
    const fields = fieldsOf.get(model);
    t = { model, fields, order: null, rec: m.rec ?? ('name' in fields ? 'name' : null), search: m.search, parent: m.parent || 'parent_id',
      absent: m.absent, hidden: m.hidden ?? [], expand: m.expand ?? [], tr: clone(m.tr ?? {}), rows: new Map() };
    tables.set(model, t);
    const ids = expandIds(m.ids ?? []);
    const cols = Object.entries(m.cols ?? {}).map(([name, c]) => [name, openColumn(typeof c === 'string' ? m.cols[c] : c)]);
    ids.forEach((id, i) => {
      const row = { id };
      for (const [name, c] of cols) row[name] = c.length === ids.length ? c[i] : c[0];
      t.rows.set(id, row);
    });
    if (model === 'ir.model.fields') fieldRows(t);
    if (model === 'ir.model.fields.selection') choiceRows(t);
    if (model === 'ir.model.data') dataRows(t);
    if (model === 'ir.profile') profileRows(t);
    t.order = modelRow(model).order;
    for (const [id, row] of Object.entries(saved?.rows?.[model] ?? {})) {
      if (row) t.rows.set(Number(id), row); else t.rows.delete(Number(id));
      touched.add(`${model},${id}`);
    }
    if (saved?.tr?.[model]) t.tr = saved.tr[model];
    t.next = Math.max(0, ...t.rows.keys()) + 1;
    return t;
  }

  /** Ids: numbers, and [first, count] for a run of them. */
  function expandIds(ids) {
    return ids.flatMap((x) => (Array.isArray(x) ? Array.from({ length: x[1] }, (_, i) => x[0] + i) : [x]));
  }

  const change = (t, row) => { version++; touched.add(`${t.model},${row.id}`); };
  let modelRows = null; // ir.model by name
  const modelRow = (model) => (modelRows ??= new Map([...table('ir.model').rows.values()].map((r) => [r.model, r]))).get(model);
  const labelOf = (model) => modelRow(model)?.name ?? model;

  /** ir.model.fields: one row per field of every model, from what fields_get says of it, then what that doesn't say. */
  function fieldRows(t) {
    for (const [model, m] of Object.entries(data.models)) {
      if (!m.f) continue;
      let id = 0;
      const modules = m.m.flatMap((v, i) => (i % 2 ? [] : Array(m.m[i + 1]).fill(v)));
      Object.entries(fieldsOf.get(model)).forEach(([name, d], n) => {
        id += m.i[n];
        if (!m.i[n]) return; // no row of its own
        t.rows.set(id, {
          ...data.fieldRow.usual, id, name, model, model_id: modelRow(model).id, field_description: d.string, ttype: d.type, help: d.help ?? false,
          relation: d.relation ?? false, relation_field: d.relation_field ?? false, related: d.related ?? false, store: d.store, readonly: d.readonly, required: d.required,
          translate: !!d.translate, company_dependent: !!d.company_dependent, on_delete: d.type === 'many2one' && d.store && (d.required ? 'restrict' : 'set null'),
          currency_field: d.currency_field ?? false, size: d.size ?? 0, modules: data.modules[modules[n] >> 1], index: !!(modules[n] & 1), display_name: `${d.string} (${labelOf(model)})`,
        });
      });
    }
    for (const [name, c] of Object.entries(data.fieldRow.differs)) for (const [id, v] of sparse(c)) t.rows.get(id)[name] = v;
    t.rows = new Map([...t.rows].sort(([a], [b]) => a - b));
  }

  /** ir.model.fields.selection: the choices fields_get gives, their ids following each other. */
  function choiceRows(t) {
    for (const [field, first] of data.choices) {
      const f = table('ir.model.fields').rows.get(field);
      fieldsOf.get(f.model)[f.name].selection.forEach(([value, name], i) => t.rows.set(first + i, { id: first + i, field_id: field, value, name, sequence: i, create_uid: false, create_date: false, write_uid: false, write_date: false }));
    }
  }

  /** ir.model.data: the recorded rows, and the xmlids Odoo makes by itself: of each model and field (one per module of
   * it), choice and module (their own ids are not recorded: they come after the others). */
  function dataRows(t) {
    let id = Math.max(0, ...t.rows.keys());
    const add = (module, name, model, res_id, noupdate) => t.rows.set(++id, { id, module, name, model, res_id, noupdate, create_date: data.created[module], write_date: data.created[module], create_uid: false, write_uid: false });
    for (const [model, m] of Object.entries(data.models)) for (const module of m.by?.split(' ') ?? []) add(module, `model_${model.replace(/\./g, '_')}`, 'ir.model', modelRow(model).id, false);
    for (const m of table('ir.module.module').rows.values()) add('base', `module_${m.name}`, 'ir.module.module', m.id, true);
    for (const f of table('ir.model.fields').rows.values()) {
      for (const module of String(f.modules || '').split(', ').filter(Boolean)) {
        add(module, `field_${f.model.replace(/\./g, '_')}__${f.name}`, 'ir.model.fields', f.id, false);
      }
    }
    for (const [field, first, by] of data.choices) {
      const f = table('ir.model.fields').rows.get(field);
      fieldsOf.get(f.model)[f.name].selection.forEach(([v], i) => add(data.modules[typeof by === 'number' ? by : by[i]], `selection__${f.model.replace(/\./g, '_')}__${f.name}__${v.replace(/[. ]/g, '_').toLowerCase()}`, 'ir.model.fields.selection', first + i, false));
    }
  }

  let xmlids = null; // ir.model.data by "module.name" and by "model,id" (the oldest one)
  function xmlidIndex() {
    if (!xmlids) {
      xmlids = new Map();
      for (const r of table('ir.model.data').rows.values()) for (const key of [`${r.module}.${r.name}`, `${r.model},${r.res_id}`]) if (!xmlids.has(key)) xmlids.set(key, r);
    }
    return xmlids;
  }
  const dataOf = (model, id) => xmlidIndex().get(`${model},${id}`);
  const xmlidOf = (model, id) => { const r = dataOf(model, id); return r ? `${r.module}.${r.name}` : false; };
  /** The id of an xmlid. */
  const ref = (xmlid) => xmlidIndex().get(xmlid)?.res_id;

  // ---------- values ----------

  const inverses = new Map(); // "model,field" → { version, ids: value → the rows having it, in the model's order }
  function inverse(co, field) {
    const key = `${co.model},${field}`;
    let x = inverses.get(key);
    if (x?.version !== version) {
      x = { version, ids: new Map() };
      for (const row of sort(co, [...co.rows.values()], co.order, {})) {
        const v = row[field];
        if (v !== false && v !== undefined) x.ids.set(v, [...(x.ids.get(v) ?? []), row.id]);
      }
      inverses.set(key, x);
    }
    return x.ids;
  }

  /** A row's value as the ORM holds it: a many2one its id, an x2many ids; `ctx.lang` for a translated one. What a column
   * doesn't say follows from others: display_name, a related field, a one2many through its inverse. */
  function value(t, row, name, ctx = {}) {
    const f = t.fields[name];
    if (name === 'id') return row.id;
    if (ctx.lang && ctx.lang !== 'en_US') {
      const tr = t.tr[name]?.[ctx.lang]?.[row.id];
      if (tr !== undefined) return tr;
    }
    if (name === 'display_name' && t.model === 'res.partner' && (ctx.show_address || ctx.show_vat || ctx.show_email)) return partnerName(t, row, ctx);
    if (row[name] !== undefined) return row[name];
    const own = VALUES[t.model]?.[name];
    if (own) { const v = own(row, ctx); if (v !== undefined) return v; }
    if (name === 'display_name') return t.rec ? (t.fields[t.rec].type === 'many2one' ? nameOf(t.fields[t.rec].relation, value(t, row, t.rec, ctx), ctx) : value(t, row, t.rec, ctx) || false) : `${t.model},${row.id}`;
    if (f.related) {
      const [first, ...rest] = f.related.split('.');
      const id = value(t, row, first, ctx);
      const co = table(t.fields[first].relation);
      if (Array.isArray(id)) return id.flatMap((x) => value(co, co.rows.get(x), rest.join('.'), ctx));
      const target = id ? co.rows.get(id) : null;
      if (target) return rest.length > 1 ? value({ ...co, fields: { ...co.fields, [rest.join('.')]: { related: rest.join('.') } } }, target, rest.join('.'), ctx) : value(co, target, rest[0], ctx);
      if (!id) return ['one2many', 'many2many'].includes(f.type) ? [] : ['integer', 'float', 'monetary'].includes(f.type) ? 0 : false;
    }
    if (f.type === 'one2many' && f.relation_field) {
      const co = table(f.relation);
      if (!co.absent) return inverse(co, f.relation_field).get(row.id) ?? [];
    }
    throw demo(`has no value for the field ${name} of ${labelOf(t.model)} #${row.id} (${t.model}).`);
  }

  /** res.partner._compute_display_name with its address, its VAT number, its email. */
  function partnerName(t, row, { show_address: address, show_vat: vat, show_email: email, address_inline: inline, ...ctx }) {
    let name = value(t, row, 'display_name', ctx);
    if (address) name += `\n${value(t, row, 'contact_address', ctx).split('\n').slice(value(t, row, 'commercial_company_name', ctx) ? 1 : 0).join('\n')}`;
    name = name.replace(/\s+\n/g, '\n');
    if (inline) name = name.split('\n').filter((x) => x.trim()).join(', ');
    if (email && value(t, row, 'email', ctx)) name += ` <${value(t, row, 'email', ctx)}>`;
    if (vat && value(t, row, 'vat', ctx)) name += ` ‒ ${value(t, row, 'vat', ctx)}`;
    return name.trim();
  }

  const menuPath = (r, ctx) => { const t = table('ir.ui.menu'); const up = t.rows.get(r.parent_id); return `${r.parent_id ? `${up ? menuPath(up, ctx) : nameOf('ir.ui.menu', r.parent_id, ctx)}/` : ''}${value(t, r, 'name', ctx)}`; };
  const archOf = (r) => archs.get(r.id) ?? '<!-- This demo leaves out the arch of this view. -->';
  /** ir.module.module._get_views: the records of `model` an installed module brings, a line each. */
  const listed = (module, model, line) => (module.state === 'uninstalled' || module.state === 'uninstallable' ? '' : [...table('ir.model.data').rows.values()]
    .filter((x) => x.module === module.name && x.model === model).map((x) => table(model).rows.get(x.res_id)).filter((r) => r && r.active !== false).map(line).sort(lower).join('\n'));
  /** Computed fields the snapshot leaves out: they are elsewhere in it. */
  const VALUES = {
    'ir.ui.view': { arch_db: archOf, arch_base: archOf, arch: archOf, xml_id: (r) => xmlidOf('ir.ui.view', r.id) || '', model_data_id: (r) => dataOf('ir.ui.view', r.id)?.id ?? false, model_id: (r) => (r.model && modelRow(r.model)?.id) || false },
    ...Object.fromEntries(Object.keys(data.actionFields).map((m) => [m, { xml_id: (r) => xmlidOf(m, r.id) || '' }])),
    'ir.ui.menu': { complete_name: menuPath, display_name: menuPath },
    'ir.module.module': {
      views_by_module: (r) => listed(r, 'ir.ui.view', (v) => `${v.inherit_id ? '* INHERIT ' : ''}${v.name} (${v.type})`),
      menus_by_module: (r) => listed(r, 'ir.ui.menu', (m) => menuPath(m, {})),
      reports_by_module: (r) => listed(r, 'ir.actions.report', (x) => x.name),
    },
    'ir.model': {
      modules: (r) => (data.models[r.model].by ?? '').split(' ').sort().join(', '),
      field_id: (r) => { if (!data.models[r.model].f) throw demo(`leaves out the fields of ${r.model}.`); return undefined; },
      view_ids: (r) => { if (!data.models[r.model].f) throw demo(`leaves out the views of ${r.model}.`); return search(table('ir.ui.view'), [['model', '=', r.model]]).map((v) => v.id); },
    },
    'base.module.uninstall': {
      module_ids: (r) => { const list = downstream(r.module_id); return (r.show_all ? list : list.filter((m) => m.application)).map((m) => m.id); },
      model_ids: (r) => {
        const gone = new Set(downstream(r.module_id).map((m) => m.name));
        return search(table('ir.model'), [['transient', '=', false]], {}, { order: 'name' }).filter((m) => { const by = data.models[m.model].by?.split(' ') ?? []; return by.length && by.every((x) => gone.has(x)); }).map((m) => m.id);
      },
    },
    'ir.profile': { sql: (r) => profileSql(r.source), traces_async: (r) => profileStacks(r.source) },
    'ir.model.data': { complete_name: (r) => `${r.module}.${r.name}`, display_name: (r) => { try { return nameOf(r.model, r.res_id, {}) || `${r.module}.${r.name}`; } catch { return `${r.module}.${r.name}`; } }, reference: (r) => `${r.model},${r.res_id}` },
  };

  /** The installed modules depending on a module, itself first (downstream_dependencies), as the wizard sorts them. */
  function downstream(id) {
    const modules = table('ir.module.module').rows;
    const out = new Set([modules.get(id)]);
    for (const m of out) for (const d of table('ir.module.module.dependency').rows.values()) {
      const x = modules.get(d.module_id);
      if (d.name === m.name && !['uninstalled', 'uninstallable'].includes(x.state)) out.add(x);
    }
    return sort(table('ir.module.module'), [...out], 'application desc,sequence,name', {});
  }

  /** A record's display_name; of a record or a model left out, the name the snapshot kept for the fields naming it. */
  function nameOf(model, id, ctx) {
    if (!id) return false;
    const row = data.models[model].f && table(model).rows.get(id);
    if (row) return value(table(model), row, 'display_name', ctx);
    return data.models[model].names?.[id] ?? missing(model, id);
  }

  /** fields.convert_to_read. */
  function readValue(t, row, name, ctx, load) {
    const f = t.fields[name];
    const v = value(t, row, name, ctx);
    if (f.type === 'many2one') return v && load ? [v, nameOf(f.relation, v, ctx)] : v;
    if ((f.type === 'one2many' || f.type === 'many2many') && ctx.active_test !== false && data.models[f.relation].f && 'active' in table(f.relation).fields) {
      const co = table(f.relation);
      return v.filter((id) => co.rows.get(id)?.active !== false);
    }
    // a file is recorded by its size: what it reads as with bin_size
    if (f.type === 'binary' && typeof v === 'string' && !ctx.bin_size && t.model !== 'ir.profile') throw demo(`leaves out the files: ${name} of ${labelOf(t.model)} #${row.id} (${t.model}).`);
    return clone(v);
  }

  const fieldOf = (t, name) => t.fields[name] ?? (() => { throw valueError(`Invalid field ${py(name)} on model ${py(t.model)}`); })();

  /** Every field when none is named: those the demo has no value for are then not returned (`some`), as a field the user
   * may not read; named, they are an error. */
  function read(t, ids, names, ctx, load = true, some = !names?.length) {
    const fields = names?.length ? names : Object.keys(t.fields).filter((n) => !t.hidden.includes(n));
    for (const n of fields) fieldOf(t, n);
    return ids.filter((id) => t.rows.has(id)).map((id) => {
      const row = t.rows.get(id);
      const out = { id };
      for (const n of fields) {
        try { out[n] = readValue(t, row, n, ctx, load); } catch (e) { if (!some || !(e instanceof OdooError)) throw e; }
      }
      return out;
    });
  }

  // ---------- domains (odoo/osv/expression.py) ----------

  /** The rows of `t` a domain selects, as a test. */
  function compile(t, domain, ctx) {
    if (!Array.isArray(domain)) throw valueError(`Domains to normalize must have a 'domain' form: a list or tuple of domain components, not ${py(domain)}`);
    const items = [...domain];
    const term = () => {
      if (!items.length) throw valueError(`Domain ${py(domain)} is syntactically not correct.`);
      const it = items.shift();
      if (it === '!') { const a = term(); return (r) => !a(r); }
      if (it === '&' || it === '|') { const a = term(), b = term(); return it === '&' ? (r) => a(r) && b(r) : (r) => a(r) || b(r); }
      if (!Array.isArray(it) || it.length !== 3) throw valueError(`Invalid leaf ${py(it)}`);
      return leaf(t, it, ctx);
    };
    const all = [];
    while (items.length) all.push(term());
    return (r) => all.every((p) => p(r));
  }

  function leaf(t, [left, operator, right], ctx) {
    if (typeof left === 'number') { const yes = left === right; return () => (operator === '=' ? yes : !yes); }
    let op = String(operator).toLowerCase();
    if (op === '<>') op = '!=';
    if (!OPERATORS.has(op) || typeof left !== 'string') throw valueError(`Invalid leaf (${py(left)}, ${py(operator)}, ${py(right)})`);
    if (typeof right === 'boolean' && (op === 'in' || op === 'not in')) op = op === 'in' ? '=' : '!=';
    if (Array.isArray(right) && (op === '=' || op === '!=')) op = op === '=' ? 'in' : 'not in';
    const [first, ...rest] = left.split('.');
    const f = t.fields[first];
    if (!f) throw valueError(`Invalid field ${t.model}.${first} in leaf (${py(left)}, ${py(operator)}, ${py(right)})`);
    const neg = NEGATIVE.has(op);
    const get = (row) => value(t, row, first, { ...ctx, active_test: false });
    if (rest.length) {
      if (!f.relation) throw demo(`does not search inside the field ${first} (${left}).`);
      return leaf(t, [first, 'any', [[rest.join('.'), op, right]]], ctx);
    }
    if (op === '=?') return right === false || right === null ? () => true : leaf(t, [left, '=', right], ctx);

    if (op === 'child_of' || op === 'parent_of') {
      const co = first === 'id' ? t : table(f.relation);
      const set = hierarchy(co, op, idsLike(co, right, ctx));
      return (row) => [get(row)].flat().some((id) => set.has(id));
    }
    if (f.relation && (op === 'any' || op === 'not any')) {
      const co = table(f.relation);
      const test = compile(co, right, ctx);
      const archived = f.type === 'many2one' || ctx.active_test === false || uses(right, 'active');
      const hit = (id) => { const r = co.rows.get(id); return r ? (archived || r.active !== false) && test(r) : missing(co.model, id); };
      return (row) => [get(row)].flat().some((id) => id && hit(id)) !== neg;
    }
    if (f.relation && (typeof right === 'string' || (Array.isArray(right) && right.length && right.every((x) => typeof x === 'string')))) {
      const co = table(f.relation);
      const ids = new Set(search(co, [['display_name', neg ? { '!=': '=', 'not in': 'in', 'not like': 'like', 'not ilike': 'ilike' }[op] : op === 'in' ? 'in' : op, right]], { ...ctx, active_test: false }).map((r) => r.id));
      return (row) => [get(row)].flat().some((id) => ids.has(id)) !== neg;
    }
    if (first === 'display_name' && t.search !== false) return nameLeaf(t, op, right, ctx);
    if (f.type === 'one2many' || f.type === 'many2many') {
      if (right === false || right === null) return (row) => !!get(row).length === neg;
      const ids = new Set([right].flat());
      return (row) => get(row).some((id) => ids.has(id)) !== neg;
    }

    const numeric = ['integer', 'float', 'monetary'].includes(f.type) && first !== 'id';
    const text = ['char', 'text', 'html'].includes(f.type);
    const empty = (v) => v === false || v === null || (numeric && v === 0) || (text && v === '');
    if (op === 'in' || op === 'not in') {
      const list = new Set([right].flat().map((x) => (f.type === 'boolean' ? !!x : x)));
      const none = [right].flat().some(empty);
      return (row) => { const v = get(row); return (f.type === 'boolean' ? list.has(!!v) : empty(v) ? none : list.has(v)) !== neg; };
    }
    if (op === '=' || op === '!=') {
      if (f.type === 'boolean') return (row) => (!!get(row) === !!right) !== neg;
      if (empty(right) || (f.relation && !right)) return (row) => empty(get(row)) !== neg;
      const want = f.type === 'datetime' && String(right).length === 10 ? `${right} 00:00:00` : numeric ? Number(right) : right;
      return (row) => (get(row) === want) !== neg;
    }
    if (op.endsWith('like')) {
      if (!op.startsWith('=') && !right) return () => !neg;
      const test = like(op.startsWith('=') ? String(right) : `%${right}%`, op.endsWith('ilike'));
      return (row) => { const v = get(row); return v === false ? neg : test(typeof v === 'string' ? v : isObject(v) ? JSON.stringify(v) : String(v)) !== neg; };
    }
    const bound = f.type === 'datetime' && String(right).length === 10 ? `${right} ${op === '>' || op === '<=' ? '23:59:59' : '00:00:00'}` : f.type === 'date' ? String(right).slice(0, 10) : right;
    return (row) => {
      const v = get(row);
      if (v === false) return false;
      return op === '<' ? v < bound : op === '<=' ? v <= bound : op === '>' ? v > bound : v >= bound;
    };
  }

  const missing = (model, id) => { throw demo(`has no record ${model}(${id},).`); };
  const uses = (domain, name) => domain.some((x) => Array.isArray(x) && x[0] === name);

  /** _search_display_name: the fields the model's name is searched on (_rec_names_search, else its name). */
  function nameLeaf(t, op, right, ctx) {
    const names = t.search ?? (t.rec ? [t.rec] : null);
    if (!names) return (row) => leafOn(value(t, row, 'display_name', ctx), op, right);
    if (op.endsWith('like') && !op.startsWith('=') && !right) return () => !NEGATIVE.has(op);
    if (t.model === 'res.users' && ['=', 'ilike'].includes(op)) { // a login typed whole: that user alone
      const logged = [...t.rows.values()].filter((r) => r.active && r.login === right).map((r) => r.id);
      if (logged.length) return (row) => logged.includes(row.id);
    }
    const tests = names.filter((n) => typeof right !== 'string' || !['integer', 'float', 'monetary'].includes(t.fields[n.split('.')[0]].type) || !Number.isNaN(Number(right)))
      .map((n) => leaf(t, [n, op, right], ctx));
    return NEGATIVE.has(op) ? (row) => tests.every((x) => x(row)) : (row) => tests.some((x) => x(row));
  }
  function leafOn(v, op, right) {
    const neg = NEGATIVE.has(op);
    if (op.endsWith('like')) return like(op.startsWith('=') ? String(right) : `%${right}%`, op.endsWith('ilike'))(v) !== neg;
    return [right].flat().includes(v) !== neg;
  }

  /** expression.to_ids: the records a child_of / parent_of starts from: ids, or a name. */
  const idsLike = (co, right, ctx) => (typeof right === 'string' ? search(co, [['display_name', 'ilike', right]], { ...ctx, active_test: false }).map((r) => r.id) : [right].flat().filter(Boolean));
  function hierarchy(co, op, ids) {
    const out = new Set();
    const up = co.parent in co.fields ? (id) => { const r = co.rows.get(id); const p = r && r[co.parent]; return p ? [p] : []; } : () => [];
    const down = (id) => (co.parent in co.fields ? inverse(co, co.parent).get(id) ?? [] : []);
    for (let level = ids; level.length;) {
      for (const id of level) out.add(id);
      level = level.flatMap(op === 'child_of' ? down : up).filter((id) => !out.has(id));
    }
    return out;
  }

  // ---------- order, search ----------

  const lower = (x, y) => (x < y ? -1 : x > y ? 1 : 0); // the database sorts as C does

  /** The rows in the order of an ORDER BY: a many2one by its model's own order, nulls last (first when DESC). */
  function sort(t, rows, order, ctx) {
    const compare = comparer(t, order, ctx, new Set());
    return rows.sort((a, b) => compare(a, b));
  }
  function comparer(t, order, ctx, seen) {
    const parts = String(order || 'id').split(',').map((p) => {
      const m = /^\s*"?([\w.]+)"?(?:\s+(asc|desc))?(?:\s+nulls\s+(first|last))?\s*$/i.exec(p);
      if (!m) throw userError(`Invalid "order" specified (${order}). A valid "order" specification is a comma-separated list of valid field names (optionally followed by asc/desc for the direction)`);
      const [name, sub] = m[1].split('.');
      const f = fieldOf(t, name);
      const desc = /desc/i.test(m[2] || '');
      const last = m[3] ? /last/i.test(m[3]) : !desc;
      const nulls = (x, y) => (x === y ? 0 : x === last ? 1 : -1); // x, y: whether each is null
      if (f.type === 'many2one' && sub !== 'id') {
        const key = `${t.model}.${name}`;
        if (seen.has(key)) return () => 0;
        const co = data.models[f.relation].f ? table(f.relation) : { rows: new Map(), order: 'name' };
        const inner = co.order === 'id' ? null : co.rows.size ? comparer(co, co.order, ctx, new Set([...seen, key])) : () => 0;
        return (a, b) => {
          const x = value(t, a, name), y = value(t, b, name);
          if (!x || !y) return nulls(!x, !y);
          const [rx, ry] = [co.rows.get(x), co.rows.get(y)];
          return (inner && rx && ry ? inner(rx, ry) : inner ? lower(nameOf(f.relation, x, ctx), nameOf(f.relation, y, ctx)) : x - y) * (desc ? -1 : 1);
        };
      }
      const get = (row) => { const v = value(t, row, name, ctx); return f.type === 'boolean' ? Number(!!v) : v; };
      return (a, b) => {
        const x = get(a), y = get(b);
        return x === false || y === false ? nulls(x === false, y === false) : lower(x, y) * (desc ? -1 : 1);
      };
    });
    return (a, b) => { for (const p of parts) { const c = p(a, b); if (c) return c; } return 0; };
  }

  function search(t, domain, ctx = {}, { offset = 0, limit = null, order = null } = {}) {
    if (t.absent) throw demo(`has no ${labelOf(t.model)} records (${t.model}).`);
    const test = compile(t, domain ?? [], ctx);
    const archived = !('active' in t.fields) || ctx.active_test === false || uses(domain ?? [], 'active');
    const rows = [...t.rows.values()].filter((r) => (archived || r.active !== false) && test(r));
    return sort(t, rows, order || t.order, ctx).slice(offset || 0, limit ? (offset || 0) + limit : undefined);
  }

  // ---------- access rights (ir.model.access): the record rules hide none of the sample's rows from its user ----------

  const groupsOf = (uid) => new Set(value(table('res.users'), table('res.users').rows.get(uid), 'groups_id'));
  function allowed(model, mode) {
    if (session.uid === 1) return true;
    const id = modelRow(model)?.id;
    const mine = groupsOf(session.uid);
    return [...table('ir.model.access').rows.values()].some((a) => a.active !== false && a.model_id === id && a[`perm_${mode}`] && (!a.group_id || mine.has(a.group_id)));
  }
  function check(model, mode) {
    if (allowed(model, mode)) return;
    const id = modelRow(model)?.id;
    const acls = [...table('ir.model.access').rows.values()].filter((a) => a.active !== false && a.model_id === id && a[`perm_${mode}`] && a.group_id);
    const names = [...new Set(acls.map((a) => {
      const g = table('res.groups').rows.get(a.group_id);
      return [g.category_id && nameOf('ir.module.category', g.category_id, {}), g.name].filter(Boolean).join('/');
    }))].sort();
    throw new OdooError('odoo.exceptions.AccessError', `You are not allowed to ${MODES[mode]} '${labelOf(model)}' (${model}) records.\n\n`
      + `${names.length ? `This operation is allowed for the following groups:\n${names.map((n) => `\t- ${n}`).join('\n')}` : 'No group currently allows this operation.'}\n\n`
      + 'Contact your administrator to request access if necessary.');
  }

  // ---------- fields_get, get_views ----------

  function fieldsGet(t, names, attributes, ctx) {
    const out = {};
    const tr = data.labels[ctx.lang]?.[t.model]; // in the order of the model's fields: [label, then the selection's]
    const names0 = tr && Object.keys(t.fields);
    for (const [name, f] of Object.entries(t.fields)) {
      if (names?.length && !names.includes(name)) continue;
      const d = { ...f };
      if (d.selection === 'models') d.selection = search(table('ir.model'), []).map((r) => [r.model, r.name]);
      const x = tr?.[names0.indexOf(name)];
      if (x) { d.string = x[0] || d.string; if (d.selection && x.length > 1) d.selection = d.selection.map(([v, l], i) => [v, x[i + 1] || l]); }
      out[name] = Object.fromEntries(Object.keys(d).sort().filter((k) => !attributes?.length || attributes.includes(k)).map((k) => [k, clone(d[k])]));
    }
    return out;
  }

  /** The archs, unpacked in the order they were packed: text, or [where, how many characters] of what came before. */
  const archs = new Map();
  let pool = '';
  const unpack = (parts) => { const text = parts.map((p) => (typeof p === 'string' ? p : pool.slice(p[0], p[0] + p[1]))).join(''); pool += text; return text; };
  for (const [id, parts] of Object.entries(data.archs)) archs.set(Number(id), unpack(parts));
  for (const mine of Object.values(data.views)) for (const v of Object.values(mine)) if (v.arch) archs.set(v, unpack(v.arch));

  function getViews(t, views, options, ctx) {
    const known = data.views[t.model] ?? {};
    const out = { views: {}, models: {} };
    const names = {};
    for (const [id, type] of views) {
      const v = (id && known[`${type}:${id}`]) || (!id && known[type] && (typeof known[type] === 'string' ? known[known[type]] : known[type]));
      if (!v) throw demo(`has no ${type} view of ${labelOf(t.model)} (${t.model}${id ? `, view ${id}` : ''}).`);
      out.views[type] = { arch: archs.get(v), id: v.id, model: t.model };
      for (const [m, list] of Object.entries(v.models)) names[m] = new Set([...(names[m] ?? []), ...(list === '*' ? Object.keys(table(m).fields) : list.split(' '))]);
    }
    for (const [m, set] of Object.entries(names)) {
      out.models[m] = { fields: fieldsGet(table(m), [...set], data.viewAttributes, ctx) };
      if (out.views.form && m === t.model && 'activity_ids' in table(m).fields) out.models[m].has_activities = true;
    }
    const bars = data.toolbars[t.model];
    if (options.toolbar) for (const [type, v] of Object.entries(out.views)) {
      v.toolbar = Object.fromEntries(Object.entries(bars?.[type] ?? {}).map(([key, ids]) => [key, ids.map((id) => clone(bars.actions[id]))]));
    }
    if (options.load_filters && out.views.search) out.views.search.filters = clone(data.filters[t.model] ?? []);
    return out;
  }

  // ---------- web_read ----------

  function webRead(t, ids, spec, ctx) {
    const names = Object.keys(spec ?? {});
    if (!names.length || (names.length === 1 && names[0] === 'id')) return ids.map((id) => ({ id }));
    const rows = read(t, ids, names, ctx, false);
    for (const name of names) {
      const f = t.fields[name];
      const s = spec[name] ?? {};
      const cx = { ...ctx, ...s.context };
      if (f.type === 'many2one' && s.fields) {
        const { display_name: named, ...others } = s.fields;
        for (const r of rows) {
          if (r[name] === false) continue;
          const id = r[name];
          const v = Object.keys(others).length ? webRead(table(f.relation), [id], others, cx)[0] : { id };
          if (!v) missing(f.relation, id);
          if (named) v.display_name = nameOf(f.relation, id, cx);
          r[name] = v;
        }
      } else if ((f.type === 'one2many' || f.type === 'many2many') && (s.fields || s.order || s.context) && rows.some((r) => r[name].length)) {
        const co = table(f.relation);
        for (const r of rows) {
          if (s.order) r[name] = search(co, [['id', 'in', r[name]]], { ...cx, active_test: false }, { order: s.order }).map((x) => x.id);
          if (s.fields) {
            const some = webRead(co, s.limit ? r[name].slice(0, s.limit) : r[name], s.fields, cx);
            const byId = new Map(some.map((x) => [x.id, x]));
            r[name] = r[name].map((id) => byId.get(id) ?? { id });
          }
        }
      }
    }
    return rows;
  }

  function webSearchRead(t, domain, spec, ctx, { offset = 0, limit = null, order = null, count_limit = null } = {}) {
    const found = search(t, domain, ctx, { offset, limit, order });
    if (!found.length) return { length: 0, records: [] };
    const records = webRead(t, found.map((r) => r.id), spec, ctx);
    const seen = found.length + (offset || 0);
    const all = () => { const n = search(t, domain, ctx).length; return count_limit ? Math.min(n, count_limit) : n; };
    return { length: limit && ((found.length === limit && !(count_limit && count_limit <= seen)) || ctx.force_search_count) ? all() : seen, records };
  }

  // ---------- read_group ----------

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = (n) => String(n).padStart(2, '0');

  /** A date's group: its start and end (UTC), its label as babel writes it in English. */
  function period(v, granularity, isDate, weekStart) {
    const d = new Date(`${v.replace(' ', 'T')}${v.length === 10 ? 'T00:00:00' : ''}Z`);
    let [y, m, day, h] = [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0];
    const step = { hour: [0, 0, 0, 1], day: [0, 0, 1, 0], week: [0, 0, 7, 0], month: [0, 1, 0, 0], quarter: [0, 3, 0, 0], year: [1, 0, 0, 0] }[granularity];
    if (!step) throw demo(`does not group dates by ${granularity}.`);
    if (granularity === 'hour') h = d.getUTCHours();
    if (granularity === 'week') day -= (d.getUTCDay() + 7 - weekStart) % 7;
    if (['month', 'quarter', 'year'].includes(granularity)) day = 1;
    if (granularity === 'quarter') m -= m % 3;
    if (granularity === 'year') m = 0;
    const iso = (x) => x.toISOString().replace('T', ' ').slice(0, isDate ? 10 : 19);
    const from = new Date(Date.UTC(y, m, day, h));
    const to = new Date(Date.UTC(y + step[0], m + step[1], day + step[2], h + step[3]));
    [y, m, day] = [from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()];
    // the week holding January 1st is the first one, as babel counts in English
    const week1 = (year) => Date.UTC(year, 0, 1) - ((new Date(Date.UTC(year, 0, 1)).getUTCDay() + 7 - weekStart) % 7) * 864e5;
    const wy = from.getTime() >= week1(y + 1) ? y + 1 : y;
    const label = { hour: `${pad(h)}:00 ${pad(day)} ${MONTHS[m].slice(0, 3)}`, day: `${pad(day)} ${MONTHS[m].slice(0, 3)} ${y}`,
      week: `W${(from.getTime() - week1(wy)) / 6048e5 + 1} ${wy}`, month: `${MONTHS[m]} ${y}`, quarter: `Q${Math.floor(m / 3) + 1} ${y}`, year: `${y}` }[granularity];
    return { from: iso(from), to: iso(to), label };
  }

  const AGGREGATE = {
    sum: (v) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 1e6) / 1e6 : false),
    avg: (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : false),
    max: (v) => (v.length ? v.reduce((a, b) => (b > a ? b : a)) : false),
    min: (v) => (v.length ? v.reduce((a, b) => (b < a ? b : a)) : false),
    count: (v) => v.length, count_distinct: (v) => new Set(v).size, array_agg: (v) => v,
    bool_and: (v) => v.every(Boolean), bool_or: (v) => v.some(Boolean),
  };

  function readGroup(t, domain, fields, groupby, ctx, { offset = 0, limit = null, orderby = false, lazy = true } = {}) {
    const by = [groupby ?? []].flat();
    const keys = lazy ? by.slice(0, 1) : by;
    const count = lazy && keys.length === 1 ? `${keys[0].split(':')[0]}_count` : '__count';
    const specs = [];
    for (const spec of fields ?? []) {
      if (spec === '__count') continue;
      const m = /^(\w+)(?::(\w+)(?:\((\w+)\))?)?$/.exec(spec);
      if (!m) throw valueError(`Invalid field specification ${py(spec)}.`);
      const [, name, fn, source = name] = m;
      const f = t.fields[source];
      if (!f) throw valueError(`Invalid field ${py(name)} on model ${py(t.model)}`);
      if (fn || (f.store && f.aggregator && !by.some((k) => k.split(':')[0] === name))) specs.push([name, fn ?? f.aggregator, source]);
    }
    const weekStart = Number([...table('res.lang').rows.values()].find((l) => l.code === ctx.lang)?.week_start ?? 7) % 7;
    const groups = new Map();
    for (const row of search(t, domain, ctx, { order: 'id' })) {
      const parts = keys.map((k) => {
        const [name, granularity = 'month'] = k.split(':');
        const f = fieldOf(t, name);
        const v = value(t, row, name, ctx);
        if (f.type === 'date' || f.type === 'datetime') {
          const date = v && period(v, granularity, f.type === 'date', weekStart);
          return { raw: date && date.from, date };
        }
        return { raw: v };
      });
      const many = parts.map((p) => (Array.isArray(p.raw) ? (p.raw.length ? p.raw : [false]) : [p.raw])); // a many2many: the row is in each of its groups
      for (const combo of many.reduce((acc, vs) => acc.flatMap((a) => vs.map((v) => [...a, v])), [[]])) {
        const key = JSON.stringify(combo);
        if (!groups.has(key)) groups.set(key, { combo, dates: parts.map((p) => p.date), rows: [] });
        groups.get(key).rows.push(row);
      }
    }
    if (!keys.length && !groups.size) groups.set('[]', { combo: [], dates: [], rows: [] });
    const list = [...groups.values()].map((g) => {
      const out = { [count]: g.rows.length };
      for (const [name, fn, source] of specs) {
        if (!AGGREGATE[fn]) throw valueError(`Invalid aggregate function ${py(fn)}`);
        out[name] = AGGREGATE[fn](g.rows.map((r) => value(t, r, source, ctx)).filter((v) => v !== false || t.fields[source].type === 'boolean'));
      }
      return { ...g, out };
    });
    const terms = (orderby || keys.join(',')).split(',').filter((x) => x.trim()).map((term) => {
      const [name, dir = ''] = term.trim().split(/\s+/);
      const desc = /desc/i.test(dir);
      const i = keys.findIndex((k) => k === name || k.split(':')[0] === name.split(':')[0]);
      if (i < 0) { const n = name === '__count' ? count : name.split(':')[0]; return (a, b) => lower(a.out[n] ?? 0, b.out[n] ?? 0) * (desc ? -1 : 1); }
      const f = t.fields[keys[i].split(':')[0]];
      const co = f.relation && table(f.relation);
      const inner = co && comparer(co, co.order, ctx, new Set());
      return (a, b) => {
        const x = a.combo[i], y = b.combo[i];
        if (x === false || y === false) return f.type === 'boolean' ? lower(Number(x), Number(y)) * (desc ? -1 : 1) : (x === y ? 0 : (x === false) !== desc ? 1 : -1);
        return (inner && co.rows.has(x) && co.rows.has(y) ? inner(co.rows.get(x), co.rows.get(y)) : lower(x, y)) * (desc ? -1 : 1);
      };
    });
    list.sort((a, b) => { for (const c of terms) { const r = c(a, b); if (r) return r; } return 0; });
    // _read_group_fill_results: the groups without records a field asks for (group_expand), the folded columns
    const only = lazy && keys.length === 1 && t.fields[keys[0]];
    let all = list.slice(offset || 0, limit ? (offset || 0) + limit : undefined);
    if (only && t.expand.includes(keys[0])) {
      const found = new Map(all.map((g) => [g.combo[0], g]));
      const keysOf = only.relation ? sort(table(only.relation), [...table(only.relation).rows.values()], table(only.relation).order, ctx).map((r) => r.id) : only.selection.map(([k]) => k);
      if (/desc/i.test(orderby || '')) keysOf.reverse();
      const none = (id) => ({ empty: true, combo: [id], dates: [undefined], out: Object.fromEntries([[count, 0], ...specs.map(([n]) => [n, false])]) });
      all = [...keysOf.map((id) => found.get(id) ?? none(id)), ...all.filter((g) => !keysOf.includes(g.combo[0]))];
    }
    return all.map((g) => {
      const out = {}, range = {};
      let where = domain ?? [];
      keys.forEach((k, i) => {
        const name = k.split(':')[0];
        const f = t.fields[name];
        const raw = g.combo[i];
        let more = [[name, '=', raw]];
        if (g.dates[i] !== undefined) {
          range[k] = g.dates[i] && { from: g.dates[i].from, to: g.dates[i].to };
          if (g.dates[i]) more = ['&', [name, '>=', g.dates[i].from], [name, '<', g.dates[i].to]];
        } else if (f.type === 'many2many' && raw === false) more = [[name, 'not any', [[1, '=', 1]]]];
        out[k] = g.dates[i] ? g.dates[i].label : f.relation && raw ? [raw, nameOf(f.relation, raw, ctx)] : raw;
        where = and(where, more);
      });
      const row = g.empty ? { ...g.out, ...out } : { ...out, ...g.out };
      if (only && t.expand.includes(keys[0]) && only.relation && 'fold' in table(only.relation).fields) row.__fold = table(only.relation).rows.get(g.combo[0])?.fold ?? false;
      return { ...row, __domain: clone(where), ...(keys.length < by.length && { __context: { group_by: by.slice(keys.length) } }), ...(Object.keys(range).length && { __range: range }) };
    });
  }

  /** expression.AND: two domains, normalized. */
  function and(a, b) {
    const normal = (d) => { const terms = arity(d); return [...Array(Math.max(0, terms - 1)).fill('&'), ...d]; };
    const arity = (d) => { let need = 0; let n = 0; for (const x of d) { if (need === 0) { n++; need = 1; } need += x === '&' || x === '|' ? 1 : x === '!' ? 0 : -1; } return n; };
    return !a.length ? normal(b) : !b.length ? normal(a) : ['&', ...normal(a), ...normal(b)];
  }

  // ---------- writing ----------

  /** The x2many commands applied to a list of ids; the records created or changed on the way. */
  function commands(co, ids, list, inverseField, id, ctx) {
    let out = [...ids];
    for (const c of list) {
      const [op, x, vals] = Array.isArray(c) ? c : [4, c];
      if (op === 0) out.push(create(co, inverseField ? { ...vals, [inverseField]: id } : vals, ctx));
      else if (op === 1) write(co, [x], vals, ctx);
      else if (op === 2) { out = out.filter((i) => i !== x); unlink(co, [x]); }
      else if (op === 3) out = out.filter((i) => i !== x);
      else if (op === 4) { if (!out.includes(x)) out.push(x); }
      else if (op === 5) out = [];
      else if (op === 6) out = [...vals];
    }
    return out;
  }

  /** Sets the values given, converted as the ORM does. */
  function assign(t, row, vals, ctx) {
    for (const [name, v] of Object.entries(vals)) {
      const f = fieldOf(t, name);
      if (f.related && row[name] === undefined) { // the field of another record: written there
        const path = f.related.split('.');
        const last = path.pop();
        let at = t, target = row;
        for (const p of path) { const id = value(at, target, p); at = table(at.fields[p].relation); target = at.rows.get(id); }
        if (target) write(at, [target.id], { [last]: v }, ctx);
      } else if (f.type === 'one2many') {
        const before = value(t, row, name, { active_test: false });
        const co = table(f.relation);
        const after = commands(co, before, v, f.relation_field, row.id, ctx);
        if (row[name] !== undefined) row[name] = after;
        for (const id of before) if (!after.includes(id) && co.rows.has(id)) { co.rows.get(id)[f.relation_field] = false; change(co, co.rows.get(id)); }
        for (const id of after) if (co.rows.get(id)[f.relation_field] !== row.id) { co.rows.get(id)[f.relation_field] = row.id; change(co, co.rows.get(id)); }
      } else if (f.type === 'many2many') row[name] = commands(table(f.relation), value(t, row, name), v ?? [], null, row.id, ctx);
      else if (f.type === 'many2one') row[name] = (Array.isArray(v) ? v[0] : v) || false;
      else if (f.translate && ctx.lang && ctx.lang !== 'en_US') ((t.tr[name] ??= {})[ctx.lang] ??= {})[row.id] = v;
      else row[name] = ['integer', 'float', 'monetary'].includes(f.type) ? Number(v) || 0 : f.type === 'boolean' ? !!v : v === null || v === undefined ? false : v;
    }
  }

  /** The fields computed from the ones written, through any number of steps: what a write makes stale. */
  function dependents(t, names) {
    const out = new Set();
    const more = (list) => {
      for (const [name, f] of Object.entries(t.fields)) {
        if (!out.has(name) && !names.includes(name) && f.depends?.some((d) => list.includes(d.split('.')[0]))) { out.add(name); more([name]); }
      }
    };
    more(names);
    return out;
  }

  /** The rows of `ids`; one that isn't there: Odoo's MissingError. */
  function existing(t, ids) {
    const gone = ids.filter((id) => !t.rows.has(id));
    if (gone.length) throw new OdooError('odoo.exceptions.MissingError', `Record does not exist or has been deleted.\n(Record: ${t.model}(${gone.join(', ')}${gone.length === 1 ? ',' : ''}), User: ${session.uid})`);
    return ids.map((id) => t.rows.get(id));
  }

  function write(t, ids, vals, ctx) {
    const rows = existing(t, ids);
    const names = Object.keys(vals);
    for (const n of names) {
      const f = fieldOf(t, n);
      if (f.type === 'selection' && vals[n] && Array.isArray(f.selection) && !f.selection.some(([k]) => k === vals[n])) throw valueError(`Wrong value for ${t.model}.${n}: ${py(vals[n])}`);
    }
    const hook = COMPUTE[t.model];
    // a computed field the demo can't compute again would go on showing its old value: refused instead
    const stale = [...dependents(t, names)].filter((n) => n !== 'display_name' && !hook?.fields.includes(n) && (VALUES[t.model]?.[n] || rows.some((r) => r[n] !== undefined)));
    if (stale.length) throw demo(`has no Python to compute ${stale.slice(0, 3).join(', ')}${stale.length > 3 ? '…' : ''} again when ${names.join(', ')} changes on ${labelOf(t.model)}.`);
    const renamed = dependents(t, names).has('display_name') || names.includes(t.rec);
    if (renamed && rows.some((r) => r.display_name !== undefined && r.display_name !== r[t.rec])) throw demo(`has no Python to compute the name of a ${labelOf(t.model)} again.`);
    for (const row of rows) {
      assign(t, row, vals, ctx);
      if (renamed) delete row.display_name; // follows from the name
      Object.assign(row, { write_date: now(), write_uid: session.uid });
      change(t, row);
      hook?.run(row, names);
    }
    return true;
  }

  /** What a dialog of an order opens with, as its onchange gave it for each order. */
  function opening(model, order) {
    const w = data.wizards[model];
    const i = w?.ids.indexOf(order) ?? -1;
    return i < 0 ? null : Object.fromEntries(Object.entries(w.cols).map(([n, c]) => { const v = openColumn(c); return [n, clone(v.length === 1 ? v[0] : v[i])]; }));
  }

  function create(t, vals, ctx) {
    const given = Object.fromEntries(Object.entries(ctx).flatMap(([k, v]) => (k.startsWith('default_') && k.slice(8) in t.fields ? [[k.slice(8), v]] : [])));
    const own = opening(t.model, vals.order_id ?? ctx.default_order_id ?? ctx.active_id);
    const d = { ...(data.defaults[t.model] ?? own), ...given };
    if (!data.defaults[t.model] && !own) throw demo(`can't create ${labelOf(t.model)} records (${t.model}): their defaults need its Python.`);
    Object.keys(vals).forEach((n) => fieldOf(t, n));
    for (const [name, f] of Object.entries(t.fields)) {
      if (f.required && f.store && !LOG.includes(name) && name !== 'id' && (vals[name] ?? d[name] ?? false) === false && !['integer', 'float', 'monetary', 'boolean'].includes(f.type)) {
        throw new OdooError('odoo.exceptions.ValidationError', `The operation cannot be completed:\n- Create/update: a mandatory field is not set.\n- Delete: another model requires the record being deleted. If possible, archive it instead.\n\nModel: ${labelOf(t.model)} (${t.model})\nField: ${f.string} (${name})\n`);
      }
    }
    const row = { id: t.next++ };
    for (const [name, f] of Object.entries(t.fields)) {
      if (name === 'id' || name === 'display_name' || (f.type === 'one2many' && f.relation_field) || f.related) continue;
      row[name] = f.type === 'many2many' || f.type === 'one2many' ? [] : ['integer', 'float', 'monetary'].includes(f.type) ? 0 : false;
    }
    t.rows.set(row.id, row);
    assign(t, row, { ...d, ...vals }, ctx);
    Object.assign(row, { create_date: now(), create_uid: session.uid, write_date: now(), write_uid: session.uid });
    change(t, row);
    COMPUTE[t.model]?.run(row, Object.keys(vals));
    return row.id;
  }

  function unlink(t, ids) {
    if (!data.defaults[t.model] && t.model !== 'ir.profile') throw demo(`can't delete ${labelOf(t.model)} records (${t.model}): what goes with them needs its Python.`);
    for (const id of ids) { t.rows.delete(id); touched.add(`${t.model},${id}`); }
    version++;
    return true;
  }

  /** The computes the demo knows, by model: the fields they set, run after a write. */
  const COMPUTE = {
    'sale.order': {
      fields: ['duplicated_order_ids', 'team_id'],
      run(row, names) {
        if (names.includes('user_id') && !names.includes('team_id')) row.team_id = data.teams[row.user_id] ?? row.team_id;
        // _fetch_duplicate_orders: the same customer, date and reference
        const alike = ['company_id', 'partner_id', 'date_order', 'client_order_ref', 'origin'];
        row.duplicated_order_ids = [...table('sale.order').rows.values()].filter((o) => row.client_order_ref && o.id !== row.id && o.state !== 'cancel' && alike.every((n) => o[n] === row[n])).map((o) => o.id);
      },
    },
    'res.partner': { fields: ['active_lang_count'], run() {} }, // the languages installed: the same after any write
    'res.users': {
      fields: ['share', 'groups_count', 'accesses_count', 'rules_count', 'user_group_warning', 'notification_type', 'lang'],
      run(row, names) { // _apply_implied: the groups a group implies come with it
        if (!names.includes('groups_id')) return;
        const groups = table('res.groups');
        const all = new Set(row.groups_id);
        for (const id of row.groups_id) for (const g of value(groups, groups.rows.get(id), 'trans_implied_ids')) all.add(g);
        row.groups_id = [...all];
        for (const g of groups.rows.values()) {
          const has = g.users.includes(row.id);
          if (has !== all.has(g.id)) { g.users = has ? g.users.filter((u) => u !== row.id) : [...g.users, row.id]; change(groups, g); }
        }
        row.share = !all.has(ref('base.group_user'));
        row.groups_count = all.size;
        for (const [n, model] of [['accesses_count', 'ir.model.access'], ['rules_count', 'ir.rule']]) row[n] = [...table(model).rows.values()].filter((r) => (model === 'ir.rule' ? r.groups.some((g) => all.has(g)) : all.has(r.group_id))).length;
        if (all.has(ref('mail.group_mail_notification_type_inbox'))) row.notification_type = 'inbox';
      },
    },
  };

  // ---------- translations ----------

  const installed = () => [...table('res.lang').rows.values()].filter((l) => l.active).map((l) => l.code);

  // ---------- methods ----------

  /** An argument by position or by name. */
  const args = (names) => (a, k) => Object.fromEntries(names.map((n, i) => [n, i < a.length ? a[i] : k[n]]));
  const signature = {
    search: args(['domain', 'offset', 'limit', 'order']),
    search_read: args(['domain', 'fields', 'offset', 'limit', 'order']),
    web_search_read: args(['domain', 'specification', 'offset', 'limit', 'order', 'count_limit']),
    read_group: args(['domain', 'fields', 'groupby', 'offset', 'limit', 'orderby', 'lazy']),
    web_read_group: args(['domain', 'fields', 'groupby', 'limit', 'offset', 'orderby', 'lazy']),
    name_search: args(['name', 'args', 'operator', 'limit']),
    fields_get: args(['allfields', 'attributes']),
    get_views: args(['views', 'options']),
  };
  const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

  /** What a method needs of the user's access rights. */
  const NEEDS = { ...Object.fromEntries(['search', 'search_count', 'search_read', 'read', 'web_read', 'web_search_read', 'name_search', 'read_group', 'web_read_group', 'get_views', 'get_metadata', 'get_field_translations'].map((m) => [m, 'read'])),
    write: 'write', update_field_translations: 'write', create: 'create', unlink: 'unlink' };

  /** The ORM's methods on any model: (table, positional arguments, keyword arguments, context). */
  const ORM = {
    search: (t, a, k, ctx) => { const p = signature.search(a, k); return search(t, p.domain, ctx, p).map((r) => r.id); },
    search_count: (t, a, k, ctx) => { const [domain = k.domain, limit = k.limit] = a; const n = search(t, domain, ctx).length; return limit ? Math.min(n, limit) : n; },
    search_read(t, a, k, ctx) {
      const p = signature.search_read(a, k);
      return read(t, search(t, p.domain, ctx, p).map((r) => r.id), p.fields, ctx, k.load !== null && k.load !== false);
    },
    read: (t, [ids, fields], k, ctx) => { return read(t, [ids].flat(), fields ?? k.fields, ctx, k.load === undefined || k.load === '_classic_read'); },
    web_read: (t, [ids, spec], k, ctx) => { return webRead(t, [ids].flat().filter((id) => t.rows.has(id)), spec ?? k.specification, ctx); },
    web_search_read(t, a, k, ctx) { const p = signature.web_search_read(a, k); return webSearchRead(t, p.domain, p.specification, ctx, defined(p)); },
    name_search(t, a, k, ctx) {
      const { name = '', args: domain, operator = 'ilike', limit = 100 } = signature.name_search(a, k);
      return search(t, [...and([['display_name', operator, name]], domain ?? [])], ctx, { limit }).map((r) => [r.id, nameOf(t.model, r.id, ctx)]);
    },
    read_group(t, a, k, ctx) { const p = signature.read_group(a, k); return readGroup(t, p.domain ?? [], p.fields, p.groupby, ctx, defined(p)); },
    web_read_group(t, a, k, ctx) {
      const p = signature.web_read_group(a, k);
      const groups = readGroup(t, p.domain ?? [], p.fields, p.groupby, ctx, defined(p));
      const length = p.limit && groups.length === p.limit ? readGroup(t, p.domain ?? [], [], p.groupby, ctx, { lazy: p.lazy }).length : groups.length ? groups.length + (p.offset || 0) : 0;
      return { groups, length };
    },
    fields_get: (t, a, k, ctx) => { const p = signature.fields_get(a, k); return fieldsGet(t, p.allfields, p.attributes, ctx); },
    get_views: (t, a, k, ctx) => { const p = signature.get_views(a, k); return getViews(t, p.views, p.options ?? {}, ctx); },
    get_metadata(t, [ids], k, ctx) {
      const all = [...table('ir.model.data').rows.values()].filter((r) => r.model === t.model);
      return read(t, [ids].flat(), LOG, ctx).map((r) => {
        const mine = all.filter((x) => x.res_id === r.id).map((x) => ({ xmlid: `${x.module}.${x.name}`, noupdate: x.noupdate }));
        return { ...r, xmlid: mine[0]?.xmlid ?? false, noupdate: mine[0]?.noupdate ?? false, xmlids: mine };
      });
    },
    write: (t, [ids, vals], k, ctx) => { return write(t, [ids].flat(), vals ?? k.vals, ctx); },
    create(t, [vals = {}], k, ctx) { const v = vals ?? k.vals_list; return Array.isArray(v) ? v.map((x) => create(t, x, ctx)) : create(t, v, ctx); },
    unlink: (t, [ids]) => { return unlink(t, [ids].flat()); },
    onchange(t, [ids, vals = {}, changed = [], spec = {}], k, ctx) {
      if (!data.wizards[t.model]) throw demo(`can't start a new ${labelOf(t.model)}: its defaults need its Python.`);
      if ([ids].flat().length || changed.length) return { value: {} };
      const own = opening(t.model, vals.order_id ?? ctx.default_order_id ?? ctx.active_id);
      if (!own) throw demo('knows its own orders only.');
      return { value: Object.fromEntries(Object.entries(spec).map(([n, f]) => {
        const v = own[n] ?? false;
        const { type, relation } = t.fields[n];
        const full = (id) => (f.fields ? webRead(table(relation), [id], f.fields, { ...ctx, ...f.context })[0] : id);
        return [n, type === 'many2one' ? v && full(v) : type === 'one2many' || type === 'many2many' ? (v || []).map((id) => [4, id, f.fields ? full(id) : {}]) : v];
      })) };
    },
    web_save(t, [ids, vals, spec], k, ctx) {
      const list = [ids].flat();
      check(t.model, list.length ? 'write' : 'create');
      if (list.length) write(t, list, vals ?? k.vals, ctx);
      const done = list.length ? list : [create(t, vals ?? k.vals, ctx)];
      return webRead(t, k.next_id ? [k.next_id] : done, spec ?? k.specification, { ...ctx, bin_size: true });
    },
    has_access: (t, [, mode], k) => allowed(t.model, mode ?? k.operation),
    check_access: (t, [, mode], k) => { check(t.model, mode ?? k.operation); return null; },
    check_access_rights(t, a, k) { const [mode, raise = true] = [a[0] ?? k.operation, a[1] ?? k.raise_exception]; if (raise) check(t.model, mode); return allowed(t.model, mode); },
    check_access_rule: (t, [, mode], k) => { check(t.model, mode ?? k.operation); return null; },
    get_field_translations(t, [ids, name, langs], k) {
      const list = langs ?? k.langs ?? installed();
      const f = fieldOf(t, name ?? k.field_name);
      const row = t.rows.get([ids].flat()[0]);
      const byTerm = data.byTerm.includes(`${t.model}.${f.name}`);
      const meta = { translation_type: ['text', 'html'].includes(f.type) ? 'text' : 'char', translation_show_source: byTerm };
      if (!f.translate || (byTerm && !value(t, row, f.name))) return [[], meta];
      if (!byTerm && !f.related && !data.models[t.model].tr && !t.tr[f.name]) throw demo(`has no translations of ${labelOf(t.model)} records (${t.model}).`);
      if (!byTerm) return [[...new Set(list)].map((lang) => ({ lang, source: value(t, row, f.name), value: value(t, row, f.name, { lang }) })), meta];
      const terms = data.terms[t.model]?.[row.id];
      if (!terms) throw demo(`has no terms of ${labelOf(t.model)} #${row.id} (${t.model}).`);
      const own = t.tr[f.name] ?? {};
      return [Object.entries(terms).flatMap(([source, by]) => [...new Set(list)].map((lang) => ({ lang, source, value: own[lang]?.[row.id]?.[source] ?? (by[data.langs.indexOf(lang) - 1] || '') }))), meta];
    },
    update_field_translations(t, [ids, name, translations], k) {
      const f = fieldOf(t, name ?? k.field_name);
      const row = t.rows.get([ids].flat()[0]);
      const byTerm = data.byTerm.includes(`${t.model}.${f.name}`);
      for (const [lang, v] of Object.entries(translations ?? k.translations)) {
        if (!installed().includes(lang)) throw userError(`The following languages are not activated: ${lang}`);
        if (lang === 'en_US' && !byTerm) { if (v) row[f.name] = v; continue; }
        const own = ((t.tr[f.name] ??= {})[lang] ??= {});
        if (byTerm) own[row.id] = { ...own[row.id], ...Object.fromEntries(Object.entries(v).map(([s, x]) => [s, x || ''])) };
        else if (v) own[row.id] = v; else delete own[row.id];
      }
      change(t, row);
      return true;
    },
  };

  /** An order's button: what it changed on the real one, for this order (tools/demo-data.mjs → flow). */
  function order(step, from) {
    return (t, [ids], k, ctx) => {
      for (const row of existing(t, [ids].flat())) {
        const { id } = row;
        if (!from.includes(row.state)) {
          if (step === 2) throw userError('Some orders are not in a state requiring confirmation.');
          if (step === 1) continue;
        }
        if (step === 0 && row.state !== 'draft' && !ctx.disable_cancel_warning) return clone({ ...data.cancelWizard, context: { ...data.cancelWizard.context, default_order_id: id } });
        const changes = data.flow[id]?.[step];
        if (!changes) throw demo('knows the steps of its own orders only.');
        const before = row.state;
        for (const [model, all] of Object.entries(changes)) for (const [rid, diff] of Object.entries(all)) {
          const r = table(model).rows.get(Number(rid));
          for (const [n, v] of Object.entries(diff)) r[n] = v === '$now' ? now() : clone(v);
          Object.assign(r, { write_date: now(), write_uid: session.uid });
          change(table(model), r);
        }
        logState(t, row, before);
      }
      return true;
    };
  }

  const params = () => table('ir.config_parameter').rows;
  const param = (key) => [...params().values()].find((r) => r.key === key)?.value || false;

  /** Methods of one model. */
  const METHODS = {
    'sale.order.action_cancel': order(0, ['draft', 'sent', 'sale']),
    'sale.order.action_draft': order(1, ['cancel', 'sent']),
    'sale.order.action_confirm': order(2, ['draft', 'sent']),
    'sale.order.action_quotation_send': () => { throw demo('sends no email.'); },
    'sale.order.action_preview_sale_order': () => { throw demo('has no customer portal.'); },
    'sale.order.cancel.action_cancel': (t, [[id]], k, ctx) => METHODS['sale.order.action_cancel'](table('sale.order'), [[t.rows.get(id).order_id]], {}, { ...ctx, disable_cancel_warning: true }),
    'sale.order.cancel.action_send_mail_and_cancel': () => { throw demo('sends no email.'); },
    'sale.advance.payment.inv.create_invoices': () => { throw demo('has no Python to make an invoice.'); },
    'sale.order.unlink': (t, [ids]) => {
      if ([ids].flat().some((id) => !['draft', 'cancel'].includes(t.rows.get(id)?.state))) throw userError('You can not delete a sent quotation or a confirmed sales order. You must first cancel it.');
      return unlink(t, [ids].flat());
    },
    'ir.model.data.check_object_reference': (t, [module, name]) => {
      const r = xmlidIndex().get(`${module}.${name}`);
      if (!r) throw valueError(`External ID not found in the system: ${module}.${name}`);
      return [r.model, r.res_id];
    },
    'res.users.has_group': (t, a) => groupsOf(session.uid).has(ref(a.at(-1))),
    'res.users.name_search': (t, a, k, ctx) => { // yourself first
      const list = ORM.name_search(t, a, k, ctx);
      return [...list.filter(([id]) => id === session.uid), ...list.filter(([id]) => id !== session.uid)];
    },
    'ir.config_parameter.get_param': (t, [key, fallback = false]) => param(key) || fallback,
    'base.enable.profiling.wizard.submit': (t, [[id]]) => {
      const [unit, n] = t.rows.get(id).duration.split('_');
      const until = new Date(Date.now() + { minutes: 6e4, hours: 36e5, days: 864e5, months: 2592e6 }[unit] * n).toISOString().replace('T', ' ').slice(0, 19);
      const row = [...params().values()].find((r) => r.key === 'base.profiling_enabled_until');
      if (row) write(table('ir.config_parameter'), [row.id], { value: until }, {}); else create(table('ir.config_parameter'), { key: 'base.profiling_enabled_until', value: until }, {});
      session.warm = []; // the parameter written, the server's caches are empty: the next requests read the rules again
      return false;
    },
    'base.language.install.lang_install': (t, [[id]]) => {
      const langs = t.rows.get(id).lang_ids.map((x) => table('res.lang').rows.get(x));
      if (langs.some((l) => !l.active)) throw demo(`has the terms of the languages already active only (${data.langs.join(', ')}).`);
      return { type: 'ir.actions.act_window', res_model: 'base.language.install', res_id: id, view_mode: 'form', target: 'new', views: [[ref('base.language_install_view_form_lang_switch'), 'form']] };
    },
    'base.language.export.act_getfile': () => { throw demo('has no .po files to export: they are the modules\' own.'); },
    'base.language.import.import_lang': () => { throw demo('imports no .po file.'); },
    'base.module.upgrade.upgrade_module': () => { throw demo('installs, upgrades and uninstalls no module.'); },
    'base.module.upgrade.upgrade_module_cancel': () => ({ type: 'ir.actions.act_window_close' }),
    'ir.module.module.update_list': () => data.updateList,
    ...Object.fromEntries(['button_immediate_install', 'button_immediate_upgrade', 'button_immediate_uninstall', 'button_install', 'button_upgrade', 'button_uninstall'].map((m) =>
      [`ir.module.module.${m}`, () => { throw demo('installs, upgrades and uninstalls no module.'); }])),
    'ir.actions.server.run': (t, [[id]], k, ctx) => runPython(existing(t, [id])[0].code || '', ctx),
  };

  // ---------- Python: the console's examples ----------
  // The panel runs its console through a server action (src/features/code/code.logic.ts → pythonProgram). There is no
  // Python here: what is understood is one line reading a recordset (or an example of the panel), answered by the ORM
  // above; the rest is refused.

  /** A Python literal → its value; undefined when it isn't one. */
  function literal(src) {
    const s = src.trim();
    if (!/^(?:\s|[[\](){},:]|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|True|False|None|-?\d+(?:\.\d+)?)*$/.test(s)) return undefined;
    const json = s.replace(/'((?:[^'\\]|\\.)*)'|"(?:[^"\\]|\\.)*"|True|False|None|[()]|,(?=\s*[\])}])/g, (m, q) =>
      (q !== undefined ? JSON.stringify(q.replace(/\\'/g, "'")) : { True: 'true', False: 'false', None: 'null', '(': '[', ')': ']', ',': '' }[m] ?? m));
    try { return JSON.parse(json); } catch { return undefined; }
  }

  /** The arguments of a call: by position, by name. */
  function argumentsOf(src) {
    const parts = [];
    let depth = 0, from = 0;
    for (const m of `${src},`.matchAll(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|[[({]|[\])}]|,/g)) {
      if ('[({'.includes(m[0])) depth++; else if ('])}'.includes(m[0])) depth--;
      else if (m[0] === ',' && !depth) { parts.push(src.slice(from, m.index)); from = m.index + 1; }
    }
    const a = [], k = {};
    for (const p of parts.filter((x) => x.trim())) {
      const named = /^\s*(\w+)\s*=(?!=)([^]*)$/.exec(p);
      const v = literal(named ? named[2] : p);
      if (v === undefined) return null;
      if (named) k[named[1]] = v; else a.push(v);
    }
    return [a, k];
  }

  /** A value as the console's program gives it back: dates marked, a recordset by its ids and names. */
  const recordset = (t, ids, ctx) => ({ $recordset: t.model, ids, names: ids.slice(0, 50).map((id) => nameOf(t.model, id, ctx)), count: ids.length });
  const rowsOut = (t, list) => list.map((r) => Object.fromEntries(Object.entries(r).map(([n, v]) => {
    const type = t.fields[n]?.type;
    return [n, v && type === 'datetime' ? { $datetime: v } : v && type === 'date' ? { $date: v } : v];
  })));

  function runPython(program, ctx) {
    const no = () => demo('has no Python.');
    const body = /def _main\(\):\n([^]*?)\n {4}pass\n_value = _main\(\)/.exec(program);
    if (!body) throw no();
    const dry = program.includes("'dry': True");
    const code = body[1].replace(/^ {4}/gm, '').replace(/#[^\n'"]*$/gm, '').trim();
    const [t, ids] = [table(ctx.active_model || 'res.users'), ctx.active_ids ?? (ctx.active_id ? [ctx.active_id] : [])];
    const one = ids.slice(0, 1);
    const cx = contextOf({});
    const done = (value) => ({ type: 'ir.actions.client', tag: 'odoo_debug_console', params: { value, has_value: true, out: [], dry } });
    const known = data.python.find((x) => x.code === code.replace(/\s+/g, '') && (!x.model || (x.model === t.model && x.id === one[0] && dry && !touched.has(`${t.model},${x.id}`))));
    if (known) return done(clone(known.value));
    const counted = /^groups=model\._read_group\(\[\],\['(\w+)'\],\['__count'\]\)return\[\{'\1':\w+,'count':count\}for\w+,countingroups\]$/.exec(code.replace(/\s+/g, ''));
    if (counted) return done(readGroup(t, [], [], [counted[1]], cx, { lazy: false }).map((g) => ({ [counted[1]]: g[counted[1]], count: g.__count })));
    // return <recordset>[.method(arguments)][[0]] [if record else …]
    const m = /^return\s+(record|records|model|env\.user|env\.company|env\.ref\(\s*(['"])([\w.]+)\2\s*\)|env\[\s*(['"])([\w.]+)\4\s*\](?:\.browse\(\s*(\[?[\d,\s]*\]?)\s*\))?)(?:\.(\w+)\(([^]*)\))?(\[0\])?(?:\s+if\s+records?\s+else\s+(['"][^]*['"]))?$/.exec(code);
    if (!m) throw no();
    let [co, set] = [t, m[1] === 'records' ? ids : m[1] === 'record' ? one : []];
    if (m[1] === 'env.user') [co, set] = [table('res.users'), [session.uid]];
    if (m[1] === 'env.company') [co, set] = [table('res.company'), [value(table('res.users'), table('res.users').rows.get(session.uid), 'company_id')]];
    if (m[3]) {
      const r = xmlidIndex().get(m[3]);
      if (!r) throw valueError(`External ID not found in the system: ${m[3]}`);
      [co, set] = [table(r.model), [r.res_id]];
    }
    if (m[5]) [co, set] = [table(m[5]), m[6] ? [literal(m[6])].flat() : []];
    if (m[10] && !set.length) return done(literal(m[10]));
    if (!m[7]) return done(recordset(co, set, cx));
    const given = argumentsOf(m[8]);
    if (!given || !['read', 'search_read', 'search_count', 'search', 'has_access', 'name_search'].includes(m[7])) throw no();
    const [a, k] = given;
    const answer = ORM[m[7]](co, ['read', 'has_access'].includes(m[7]) ? [set, ...a] : a, k, cx);
    const out = m[7] === 'search' ? recordset(co, answer, cx) : ['read', 'search_read'].includes(m[7]) ? rowsOut(co, answer) : answer;
    return done(m[9] ? out[0] : out);
  }

  // ---------- the chatter ----------

  /** The records of /mail's answers, by kind; the keys one doesn't have are left out. */
  const kinds = {};
  const kindOf = (kind, i) => {
    const { n, cols } = data.chatter.kinds[kind];
    kinds[kind] ??= Object.entries(cols).map(([name, c]) => [name, openColumn(c)]);
    return Object.fromEntries(kinds[kind].map(([name, c]) => [name, c.length === n ? c[i] : c[0]]).filter(([, v]) => v !== null).map(([name, v]) => [name, clone(v)]));
  };
  const store = (o) => Object.fromEntries(Object.entries(o).map(([kind, list]) => [kind, list.map((i) => kindOf(kind, i))]));
  function thread(p) {
    const x = data.chatter.threads[`${p.thread_model},${p.thread_id}`];
    if (!x) throw demo(`has no chatter for ${p.thread_model} #${p.thread_id}.`);
    return x;
  }

  /** The line a change of state leaves in the order's chatter, made from the recorded ones. */
  function logState(t, row, before) {
    const label = (s) => t.fields.state.selection.find(([k]) => k === s)[1];
    const user = table('res.users').rows.get(session.uid);
    const at = now();
    session.messages.push({ ...clone(data.trackedState), id: 1000 + session.messages.length, author: { id: value(table('res.users'), user, 'partner_id'), type: 'partner' }, create_date: at, date: at, write_date: at,
      default_subject: row.name, record_name: row.name, res_id: row.id, thread: { id: row.id, model: t.model }, is_note: row.state !== 'sale', subtype_description: row.state === 'sale' ? 'Quotation confirmed' : false,
      trackingValues: [{ ...clone(data.trackedState.trackingValues[0]), id: 1000 + session.messages.length, oldValue: { currencyId: false, floatPrecision: null, value: label(before) }, newValue: { currencyId: false, floatPrecision: null, value: label(row.state) } }] });
  }

  // ---------- the profiler (ir.profile) ----------

  const P = data.profiles;
  const frames = [0, 1, 2, 3].map((i) => openColumn(P.frames[i]));
  const stackOf = (n) => { const out = []; for (let i = n; i >= 0; i = P.nodes[2 * i]) { const f = P.nodes[2 * i + 1]; out.unshift(frames.map((c) => c[f])); } return out; };
  const chunk = (list, n) => Array.from({ length: list.length / n }, (_, i) => list.slice(i * n, i * n + n));
  const profileSql = (i) => JSON.stringify(chunk(P.list[i].sql, 3).map(([q, us, stack]) => ({ query: P.queries[q], time: us / 1e6, stack: stackOf(stack) })));
  const profileStacks = (i) => JSON.stringify(chunk(P.list[i].py, 2).map(([us, stack]) => ({ start: us / 1e6, stack: stackOf(stack) })));

  /** ir.profile of the snapshot: S00007 opened, profiled. */
  function profileRows(t) {
    P.list.slice(0, P.opening).forEach((p, i) => profileRow(t, i + 1, p, i, P.session, p.duration, P.date));
  }
  function profileRow(t, id, p, source, name, duration, date) {
    t.rows.set(id, { id, source, name: p.name, session: name, duration, sql_count: p.sql_count, entry_count: p.sql.length / 3 + p.py.length / 2, create_date: date, init_stack_trace: '[]', display_name: p.name });
  }

  /** A request while profiling is on: a new ir.profile, the copy of the recorded profile of the same call, its time its
   * own. No profile recorded for that call: no row (this demo has no other SQL to show). */
  function profiled(path) {
    if (!session.profile || path.includes(PANEL_MARK) || !(param('base.profiling_enabled_until') > now())) return;
    const name = `${path.split('?')[0]}?`;
    const matches = P.list.map((p, i) => [p, i]).filter(([p]) => p.name === name);
    if (!matches.length) return;
    const first = !session.warm.includes(name); // the server's caches still empty: the recorded opening
    session.warm.push(name);
    const [p, i] = first ? matches[0] : matches.at(-1);
    const t = table('ir.profile');
    const collected = session.collectors ?? [];
    profileRow(t, t.next, p, i, session.profile, p.duration * (0.85 + Math.random() * 0.3), now());
    const row = t.rows.get(t.next++);
    if (!collected.includes('sql')) row.sql = false;
    if (!collected.includes('traces_async')) row.traces_async = false;
    change(t, row);
  }

  function setProfiling(q) {
    const on = q.get('profile');
    if (on && on !== '0') {
      const until = param('base.profiling_enabled_until');
      if (!until || until < now()) { session.profile = null; return { type: 'ir.actions.act_window', view_mode: 'form', res_model: 'base.enable.profiling.wizard', target: 'new', views: [[false, 'form']] }; }
      session.profile ??= `${now()} ${nameOf('res.users', session.uid, {})}`;
      session.params ??= {};
    } else if (on !== null) session.profile = null;
    session.collectors = q.get('collectors')?.split(',') ?? ['sql', 'traces_async'];
    session.params = {};
    return { session: session.profile, collectors: session.collectors, params: session.params };
  }

  /** The context of a request: the user's language unless it names one. */
  const contextOf = (context) => ({ lang: value(table('res.users'), table('res.users').rows.get(session.uid), 'lang') || 'en_US', ...context });

  function callKw(model, method, a, kwargs) {
    const { context, ...k } = kwargs ?? {};
    const ctx = contextOf(context);
    if (data.models[model] && Object.hasOwn(NEEDS, method)) check(model, NEEDS[method]); // before saying that a model is left out
    const t = table(model);
    if (method.startsWith('_')) throw new OdooError('odoo.exceptions.AccessError', `Private methods (such as '${model}.${method}') cannot be called remotely.`);
    const own = METHODS[`${model}.${method}`] ?? (Object.hasOwn(ORM, method) ? ORM[method] : null);
    if (!own) throw demo(`has no Python to run ${model}.${method}.`);
    return own(t, a, k, ctx);
  }

  // ---------- routes ----------

  function sessionInfo() {
    const users = table('res.users');
    const me = users.rows.get(session.uid);
    const groups = groupsOf(session.uid);
    const lang = value(users, me, 'lang') || 'en_US';
    return { ...clone(data.session), uid: session.uid, name: value(users, me, 'name'), username: me.login, partner_id: value(users, me, 'partner_id'),
      is_system: session.uid === 1 || groups.has(ref('base.group_system')), is_admin: session.uid === 1 || groups.has(ref('base.group_erp_manager')),
      user_context: { ...data.session.user_context, lang, uid: session.uid }, bundle_params: { ...data.session.bundle_params, lang },
      profile_session: session.profile, profile_collectors: session.collectors, profile_params: session.params };
  }

  /** /web/action/load: the action's row, the fields the webclient gets (_get_readable_fields). */
  function actionLoad(id, ctx) {
    const [type, row] = Object.keys(data.actionFields).flatMap((m) => [...table(m).rows.values()].map((r) => [m, r]))
      .find(([m, r]) => r.id === Number(id) || (r.path && r.path === id) || (String(id).includes('.') && value(table(m), r, 'xml_id') === id)) ?? [];
    if (!row) throw new OdooError('odoo.addons.web.controllers.action.MissingActionError', `The action “${id}” does not exist${Number(id) ? '' : '.'}`);
    const t = table(type);
    return read(t, [row.id], ['id', ...data.actionFields[type].split(' ')], ctx, true, true)[0];
  }

  /** /web/webclient/load_menus: the menus the user has, as data.menus lists them, their facts from their rows. */
  function loadMenus() {
    const t = table('ir.ui.menu');
    const app = (id) => { const p = value(t, t.rows.get(id), 'parent_id'); return p ? app(p) : id; };
    return Object.fromEntries(Object.entries(data.menus).map(([key, children]) => {
      if (key === 'root') return [key, { id: 'root', name: 'root', children, appID: false, xmlid: '', actionID: false, actionModel: false, actionPath: false, webIcon: null, webIconData: null, webIconDataMimetype: null, backgroundImage: null }];
      const row = t.rows.get(Number(key));
      const [model, id] = row.action ? row.action.split(',') : [];
      const action = model && data.models[model]?.f ? table(model).rows.get(Number(id)) : null;
      return [key, { id: row.id, name: value(t, row, 'name', contextOf({})), children, appID: app(row.id), xmlid: xmlidOf('ir.ui.menu', row.id) || '', actionID: id ? Number(id) : false, actionModel: model ?? false,
        actionPath: action?.path || false, webIcon: row.web_icon, webIconData: false, webIconDataMimetype: false }];
    }));
  }

  /** /web/webclient/translations: of the thousands of texts a language has, those of this demo's pages. */
  function webTranslations(lang) {
    const w = data.web[lang] ?? data.web.en_US;
    return { ...w, modules: Object.fromEntries(Object.entries(w.modules).map(([m, list]) => [m, { messages: list.map(([id, string]) => ({ id, string })) }])) };
  }

  const JSON_ROUTES = {
    '/web/session/get_session_info': sessionInfo,
    '/web/webclient/version_info': () => ({ server_version: data.session.server_version, server_version_info: data.session.server_version_info, server_serie: '18.0', protocol_version: 1 }),
    '/web/database/list': () => [data.session.db],
    '/web/action/load': (p) => actionLoad(p.action_id, contextOf(p.context)),
    '/mail/data': () => clone(data.chatter.data),
    '/mail/thread/data': (p) => store(thread(p)[0]),
    '/mail/thread/messages': (p) => {
      const [, all, ids] = thread(p);
      const own = session.messages.filter((m) => m.res_id === p.thread_id && m.model === p.thread_model).reverse();
      const out = store(all);
      return { data: { ...out, 'mail.message': [...clone(own), ...(out['mail.message'] ?? [])] }, messages: [...own.map((m) => m.id), ...ids] };
    },
    '/mail/message/post': () => { throw demo('posts no message.'); },
  };

  /** /jsonrpc, the external API of 18: common.version, object.execute_kw (any password: there is nothing to protect). */
  function jsonrpc({ service, method, args: a = [] }) {
    if (service === 'common' && method === 'version') return JSON_ROUTES['/web/webclient/version_info']();
    if (service === 'common') return [...table('res.users').rows.values()].find((u) => u.login === a[1])?.id ?? false;
    if (service === 'object' && method.startsWith('execute')) return callKw(a[3], a[4], a[5] ?? [], a[6] ?? {});
    throw demo(`has no ${service} service.`);
  }

  const reply = (status, type, body) => ({ status, type, body });
  const html = (status, title, text) => reply(status, 'text/html; charset=utf-8', `<!doctype html>\n<title>${title}</title>\n<h1>${title}</h1>\n<p>${text}</p>\n`);
  const json = (o) => reply(200, 'application/json', JSON.stringify(o));

  async function handle(url, { method = 'GET', body = null } = {}) {
    const u = new URL(url, 'http://localhost');
    const path = decodeURIComponent(u.pathname);
    if (method === 'POST' && (path.startsWith('/web/dataset/call_') || path in JSON_ROUTES || path === '/jsonrpc')) {
      let id = null;
      try {
        const q = JSON.parse(body || '{}');
        id = q.id ?? null;
        const p = q.params ?? {};
        const run = () => {
          if (path === '/jsonrpc') return jsonrpc(p);
          if (path in JSON_ROUTES) return JSON_ROUTES[path](p);
          const r = callKw(p.model, p.method, p.args ?? [], p.kwargs ?? {});
          return path.startsWith('/web/dataset/call_button') ? (isObject(r) && r.type ? r : false) : r;
        };
        return json({ jsonrpc: '2.0', id, result: run() ?? null });
      } catch (e) {
        return json({ jsonrpc: '2.0', id, error: failure(e) });
      } finally {
        profiled(path + u.search);
      }
    }
    if (path.startsWith('/web/webclient/load_menus')) return json(loadMenus());
    if (path.startsWith('/web/webclient/translations')) return json(webTranslations(u.searchParams.get('lang') ?? contextOf({}).lang));
    if (path === '/web/set_profiling') return json(setProfiling(u.searchParams));
    if (path === '/web/become') { if (groupsOf(session.uid).has(ref('base.group_system'))) session.uid = 1; return reply(303, 'text/html; charset=utf-8', ''); }
    if (path === '/web/database/manager') return reply(200, 'text/html; charset=utf-8', data.manager);
    if (path.startsWith('/web/speedscope')) {
      return param('base.profiling_enabled_until') > now() ? html(200, 'Flame graph', 'Odoo draws this profile with speedscope, which this demo does not have. Install Odoo Debug and open it on your Odoo.') : html(404, '404 Not Found', 'Profiling is not allowed on this database.');
    }
    const module = /^\/(\w+)\/static\/description\/index\.html$/.exec(path)?.[1];
    if (module && data.indexHtml.includes(module)) return html(200, module, 'This demo leaves out the page of this module.');
    return html(404, '404 Not Found', 'The requested URL was not found on the server.');
  }

  /** An exception as http.py serializes it. */
  function failure(e) {
    if (!(e instanceof OdooError)) { console.error(e); e = new OdooError('builtins.Exception', `This demo failed: ${e.message}`); }
    return { code: e.code, message: e.code === 404 ? '404: Not Found' : 'Odoo Server Error',
      data: { name: e.name, debug: e.debug ?? `${data.traceback}${e.name.replace('builtins.', '')}: ${e.message}\n`, message: e.message, arguments: e.code === 404 ? [] : [e.message], context: {} } };
  }

  return {
    handle,
    peek: (model, id, name) => value(table(model), table(model).rows.get(id), name, { active_test: false }), // tools/demo-data.mjs: what follows from the rest
    save() {
      const rows = {};
      for (const key of touched) { const [model, id] = key.split(','); (rows[model] ??= {})[id] = table(model).rows.get(Number(id)) ?? null; }
      const tr = Object.fromEntries([...tables.values()].filter((t) => t.model in rows).map((t) => [t.model, t.tr]));
      return JSON.stringify({ session, rows, tr });
    },
  };
}
