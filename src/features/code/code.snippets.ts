// Code tab: snippets — the built-in ones, per language (each runs on 18.0 and 19.0: only the API both have), and the
// ones saved for this Odoo (localStorage of the panel, per origin: a per-viewer convenience); and the guide.
import { N_, _t } from '../../i18n/i18n.ts';
import type { Lang } from './code.logic.ts';
import { tpl } from './code.ui.ts';
import { button } from '../../ui/parts.ts';
import { readCode } from './code.editor.ts';
import { confirmAction } from '../../ui/dialog.ts';
import { readJson, writeJson } from '../../ui/form-state.ts';

export interface Snippet { name: string; lang: Lang; code: string; desc?: string; builtin?: boolean }

const BUILTIN: Snippet[] = [
  { lang: 'js', name: N_('This record'), desc: N_('every field of the record opened'), code: 'return record.read()' },
  { lang: 'js', name: N_('Selected records'), desc: N_('the records ticked in the list, else the one opened'), code: "return records.read(['display_name'])" },
  { lang: 'js', name: N_('Count by a field'), desc: N_('records per state on this model (swap state for any field)'), code: [
    "const rows = await model.search_read([], ['state'])",
    'const count = {}',
    'for (const r of rows) count[r.state] = (count[r.state] || 0) + 1',
    'return count'].join('\n') },
  { lang: 'js', name: N_('Empty field'), desc: N_('records missing a value'), code: "return env['res.partner'].search_read([['email', '=', false]], ['display_name', 'email'], { limit: 50 })" },
  { lang: 'js', name: N_('My access to this record'), desc: N_('read / write / create / unlink: allowed or not'), code: [
    'const ops = {}',
    "for (const op of ['read', 'write', 'create', 'unlink']) ops[op] = await record.call('has_access', [op])",
    'return ops'].join('\n') },
  { lang: 'js', name: N_('Record of an xmlid'), desc: 'env.ref', code: "return env.ref('base.main_company')" },
  { lang: 'js', name: N_('Change a field (dry run first)'), desc: N_('rec.field = value writes it, like in Python'), code: [
    "record.name = (await record.name) + ' (test)'",
    "return record.read(['name'])"].join('\n') },
  { lang: 'python', name: N_('This record'), desc: N_('every field of the record opened'), code: "return record.read()[0] if record else 'Open a record first'" },
  { lang: 'python', name: N_('Selected records'), desc: N_('the records ticked in the list, else the one opened'), code: 'return records' },
  { lang: 'python', name: N_('Count by a field'), desc: N_('records per state on this model (swap state for any field)'), code: [
    "groups = model._read_group([], ['state'], ['__count'])",
    "return [{'state': state, 'count': count} for state, count in groups]"].join('\n') },
  { lang: 'python', name: N_('Empty field'), desc: N_('records missing a value'), code: "return env['res.partner'].search_read([('email', '=', False)], ['display_name', 'email'], limit=50)" },
  { lang: 'python', name: N_('My access to this record'), desc: N_('read / write / create / unlink: allowed or not'), code: [
    'ops = {}',
    "for op in ('read', 'write', 'create', 'unlink'):",
    '    ops[op] = record.has_access(op)',
    'return ops'].join('\n') },
  { lang: 'python', name: N_('Record of an xmlid'), desc: 'env.ref', code: "return env.ref('base.main_company')" },
  { lang: 'python', name: N_('Change a field (dry run first)'), desc: N_('a dry run rolls it back: see what it would do'), code: [
    "record.write({'name': record.name + ' (test)'})",
    "return record.read(['name'])"].join('\n') },
  { lang: 'python', name: N_('Time a piece of code'), desc: N_('how long a call takes on the server'), code: [
    't = time.time()',
    "env['res.partner'].search([]).mapped('display_name')",
    "return {'seconds': round(time.time() - t, 3)}"].join('\n') },
];

const KEY = (origin: string) => `odoo-debug-snippets:${origin}`;
export function savedSnippets(origin: string): Snippet[] {
  const list = readJson<Snippet[]>(KEY(origin), []);
  return Array.isArray(list) ? list.filter((s) => s && typeof s.code === 'string') : [];
}
const writeSaved = (origin: string, list: readonly Snippet[]) => writeJson(KEY(origin), list);
export function saveSnippet(origin: string, s: Snippet) {
  writeSaved(origin, [...savedSnippets(origin).filter((x) => !(x.name === s.name && x.lang === s.lang)), s]);
}
export function deleteSnippet(origin: string, s: Snippet) {
  writeSaved(origin, savedSnippets(origin).filter((x) => !(x.name === s.name && x.lang === s.lang)));
}

/** The snippets of `lang`: saved ones first, then the built-in ones; a click loads one, its bin deletes a saved one (saving
 * the code as one: the pane's +, code.tab.ts). */
export function snippetList(origin: string, lang: Lang, load: (s: Snippet) => void, redraw: () => void): HTMLElement {
  const r = tpl('snippets', { root: HTMLDivElement, list: HTMLDivElement }).refs;
  const line = (s: Snippet) => {
    const x = tpl('snippet', { row: HTMLDivElement, pick: HTMLButtonElement, desc: HTMLSpanElement }).refs;
    x.pick.textContent = s.builtin ? _t(s.name) : s.name;
    x.pick.addEventListener('click', () => load(s));
    x.desc.textContent = s.desc ? (s.builtin ? _t(s.desc) : s.desc) : s.code.split('\n')[0]!.slice(0, 80);
    if (!s.builtin) {
      const del = button('', async () => { if (await confirmAction(_t('Delete the snippet "%s"?', s.name), _t('Delete'), { danger: true })) { deleteSnippet(origin, s); redraw(); } }, 'chip', _t('Delete this snippet'));
      del.dataset.icon = 'trash';
      x.row.append(del);
    }
    return x.row;
  };
  const saved = savedSnippets(origin).filter((s) => s.lang === lang);
  r.list.append(...saved.map(line),
    ...BUILTIN.filter((s) => s.lang === lang).map((s) => line({ ...s, builtin: true })));
  return r.root;
}

// ---------- the guide ----------
// Task first: an example to run (any database, any internal user: res.users is readable by every internal user,
// base/security/ir.model.access.csv; search_read only reads, so Read-only and Dry run let it through; its rows come out
// as a table, code.result.ts), then what the code has, the modes, the keys. Each line is true of code.injected.ts (JS)
// and code.logic.ts → pythonProgram / the server action's eval context (Python).

/** [name, what it is, how the name is shown: code (default), a mode's name (words to translate) or keys] */
type GuideItem = [string, string, ('code' | 'mode' | 'keys')?];

const EXAMPLE: Record<Lang, string> = {
  python: ["return env['res.users'].search_read(", '    [],', "    ['name', 'login', 'login_date'],", '    limit=5,', ')'].join('\n'),
  js: ["return env['res.users'].search_read(", '  [],', "  ['name', 'login', 'login_date'],", '  { limit: 5 },', ')'].join('\n'),
};
const WHERE: Record<Lang, string> = {
  python: N_('Python runs on the server as a server action, as you: it needs Settings rights.'),
  js: N_('JavaScript runs in this page as you: Odoo checks your rights on every call.'),
};
const HAS: Record<Lang, GuideItem[]> = {
  js: [
    ['env', N_("the ORM, as you: `env['res.partner']`, `env.user`, `env.company`, `env.ref('module.xmlid')`")],
    ['record', N_('the record open on the page')],
    ['records', N_('the records ticked in the list, else the one open')],
    ['model', N_("the page's model, without records")],
    ['await', N_('a call to the server answers later: `await` it before using its value (`return` awaits for you)')],
    ['print(…)', N_('adds a line to the Output tab')],
    ['return …', N_('the value to show: rows and recordsets come out as a table')],
    ['Command', N_('x2many commands: `Command.create(vals)`, `link(id)`, `set(ids)`…')],
  ],
  python: [
    ['env', N_("the ORM, as you (call `sudo()` yourself): `env['res.partner']`, `env.user`, `env.ref('module.xmlid')`")],
    ['record', N_('the record open on the page')],
    ['records', N_('the records ticked in the list, else the one open')],
    ['model', N_("the page's model, without records")],
    ['print(…)', N_('adds a line to the Output tab')],
    ['return …', N_('the value to show: rows and recordsets come out as a table')],
    ['Command', N_('x2many commands: `Command.create(vals)`, `link(id)`, `set(ids)`…')],
    ['UserError, datetime, dateutil, time, log', N_('as in a server action')],
    ['safe_eval', N_("Odoo's sandbox: no `import`, no `__dunder__` names")],
  ],
};
const MODES: Record<Lang, GuideItem[]> = {
  js: [
    [N_('Read-only'), N_('a call that writes is refused before it is sent'), 'mode'],
    [N_('Dry run'), N_('writes are listed under Calls, not sent: later reads show the old values'), 'mode'],
    [N_('Allow writes'), N_('each write is sent and saved at once'), 'mode'],
  ],
  python: [
    [N_('Dry run'), N_('runs for real, then everything is rolled back: try a write and see'), 'mode'],
    [N_('Commit'), N_('saved when the run ends; an error saves nothing'), 'mode'],
  ],
};
const KEYS: GuideItem[] = [
  ['⌘/Ctrl+Enter', N_('run'), 'keys'],
  ['Ctrl+Space', N_("suggestions; they open by themselves after `env['`, a quote, a dot"), 'keys'],
  ['↑ ↓ Enter', N_('pick a suggestion (Tab too); Esc closes them'), 'keys'],
  ['Tab', N_('indent; Enter keeps the indent'), 'keys'],
  ['Esc, Tab', N_('leave the editor'), 'keys'],
];

/** `text` with its `backticked` parts as <code>: a description's code in the code font. */
function quoted(text: string): Node[] {
  return text.split('`').map((s, i) => {
    if (i % 2 === 0) return document.createTextNode(s);
    const c = tpl('guide-code', { root: HTMLElement }).refs.root;
    c.textContent = s;
    return c;
  });
}

function part(title: string, items: readonly GuideItem[]): HTMLElement {
  const r = tpl('guide-part', { root: HTMLElement, title: HTMLHeadingElement, list: HTMLDListElement }).refs;
  r.title.textContent = _t(title);
  for (const [name, desc, kind = 'code'] of items) {
    const it = tpl('guide-item', { item: HTMLDivElement, name: HTMLElement, desc: HTMLElement }).refs;
    it.name.textContent = kind === 'mode' ? _t(name) : name;
    if (kind !== 'mode') it.name.className = 'mono'; // code and keys in the code font, a mode's name in words
    it.desc.replaceChildren(...quoted(_t(desc)));
    r.list.append(it.item);
  }
  return r.root;
}

/** The guide of `lang`: Try it (its example, Insert into editor: `insert` puts code in the editor), what the code has,
 * the modes, the keys. */
export function guide(lang: Lang, insert: (code: string) => void): HTMLElement {
  const r = tpl('guide', { root: HTMLDivElement, what: HTMLParagraphElement, where: HTMLParagraphElement, code: HTMLDivElement, acts: HTMLDivElement }).refs;
  r.what.textContent = _t('Five users, as a table. It only reads, so it runs on any database.');
  r.where.textContent = _t(WHERE[lang]);
  r.code.replaceWith(readCode(EXAMPLE[lang], _t('Example code'), lang));
  r.acts.prepend(button(_t('Insert into editor'), () => insert(EXAMPLE[lang]), 'btn', _t('Replaces the code in the editor; ⌘/Ctrl+Z brings it back')));
  r.root.append(part(N_('What your code has'), HAS[lang]), part(N_('Modes'), MODES[lang]), part(N_('Keys'), KEYS));
  return r.root;
}
