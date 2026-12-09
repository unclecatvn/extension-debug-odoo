// Translations tab, view "Find a text": a text typed or clicked on the page, and where it comes from: a section per kind
// of source (as Menus groups its screens by kind), in this order, each a table — what it is, its English source, where
// to change it. Looked for in your language among:
//   code       the webclient's code translations (_t), per module      → <module>/i18n/<lang>.po
//   field      the labels and selection values of the screen's model     → ir.model.fields (the module's .po); a section each
//   menu       menus named so                                            → the menu's translated name
//   action     the action the screen was opened with
//   record     the translated fields of the page's record                → view "Record"
//   view       the terms of the views building the screen (Settings)     → view "View"
// Nothing found: said, with what it may be (a code text without translation shows in English).
import { endPick, focusBack, startPick } from '../pick.ts';
import { exec } from '../../extension/run-in-tab.ts';
import { _t } from '../../i18n/i18n.ts';
import { call } from '../../odoo/rpc.ts';
import { fill } from '../../ui/sections.ts';
import { empty } from '../../ui/components.ts';
import { matrix, type MxRow } from '../../ui/matrix.ts';
import { filterBar, frag, note } from '../../ui/parts.ts';
import { fieldLabels, menusNamed, myLang, translatableFields, viewsOf, viewTerms, webTerms } from './translations.data.ts';
import { pagePickText } from './translations.injected.ts';
import { findWebTerms, normalize } from './translations.logic.ts';
import type { TranslationsCtx } from './translations.state.ts';
import { block, text, tpl } from './translations.ui.ts';

export function findView(body: HTMLElement, c: TranslationsCtx) {
  const { root: acts, refs: r } = tpl('find-actions', { pick: HTMLButtonElement, go: HTMLButtonElement });
  const bar = filterBar({ field: { kind: 'find', placeholder: _t('Find a text on the page'), hint: _t('A text shown on the page, e.g. Confirm Order'),
    onEnter: (q) => run(q), onClear: () => run('') }, actions: [...acts.children] as HTMLElement[] });
  const input = bar.input;
  const results = tpl('blocks', { box: HTMLDivElement }).refs.box;
  const run = (q: string) => {
    c.s.query = q;
    if (!normalize(q)) { results.replaceChildren(empty(_t('Type or pick a text on the page to find its source and where to change it.'))); return; }
    fill(results, () => search(normalize(q), c), 'rows');
  };
  input.value = c.s.query;
  r.go.addEventListener('click', () => run(input.value));
  r.pick.addEventListener('click', async () => {
    r.pick.disabled = true;
    r.pick.textContent = _t('Click a text on the page… (Esc to cancel)');
    startPick('translations');
    const got = await exec(pagePickText);
    endPick('translations');
    r.pick.disabled = false;
    r.pick.textContent = _t('Pick on Page');
    focusBack(r.pick);
    if (typeof got === 'string' && got) { input.value = got; run(got); }
  });
  body.append(bar.bar, results);
  run(c.s.query);
}

async function search(q: string, c: TranslationsCtx): Promise<Node> {
  const lang = await myLang();
  const { model, resId, viewType, viewId, action } = c.page;
  const safe = <T>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
  const [code, labels, menus, record, views] = await Promise.all([
    safe(webTerms(c.a, lang).then((m) => findWebTerms(m, q)), []),
    model ? safe(labelsMatching(model, lang, q), []) : [],
    safe(menusNamed(q), []),
    model && resId ? safe(recordMatching(model, resId, lang, q), []) : [],
    model && viewType ? safe(viewsMatching(model, viewType, viewId || false, lang, q), null) : [],
  ]);
  const labelRow = (l: { field: string; en: string }): MxRow => ({ label: [`${model}.${l.field}`],
    cells: [text(l.en), text(_t('Field %s: its module\'s .po (model:ir.model.fields…), or Settings › Technical › Fields', l.field))] });
  let actionRows: MxRow[] = [];
  if (action && typeof action.name === 'string' && normalize(action.name) === q) {
    const en = typeof action.id === 'number' && typeof action.type === 'string'
      ? await call<{ name: string }[]>(action.type, 'read', [[action.id], ['name']], { context: { lang: 'en_US' } }).then((r) => r[0]?.name ?? '', () => '') : '';
    actionRows = [{ label: [String(action.xml_id || action.id || '')], cells: [text(en || '—'), text(_t('Translate the action\'s name in Odoo or in the module\'s .po'))] }];
  }
  // a section per kind, its title saying what the rows are (no tag of the kind in a row): the same columns in each, lined up
  const kinds: [string, MxRow[]][] = [
    [_t('Code'), code.map((t) => ({ label: [t.module], sub: t.exact ? undefined : _t('contains the text'),
      cells: [text(t.msgid, 'mono'), text(`${t.module}/i18n/${lang}.po`, 'mono')] }))],
    [_t('Field label'), labels.filter((l) => !l.selection).map(labelRow)],
    [_t('Selection'), labels.filter((l) => l.selection).map(labelRow)],
    [_t('Menu'), menus.map((m) => ({ label: [m.complete_name], cells: [text(m.en), text(_t('Translate the menu\'s name in Odoo or in the module\'s .po'))] }))],
    [_t('Action'), actionRows],
    [_t('Record'), record.map((f) => ({ label: [`${model} #${resId}`], sub: f.field, cells: [text(f.en || '—'), text(_t('Edit it in Translations › Record'))] }))],
    [_t('View'), (views ?? []).map((v) => ({ label: [v.view], cells: [text(v.source), text(_t('Edit it in Translations › View'))] }))],
  ];
  const found = kinds.filter(([, rows]) => rows.length);

  const out: (Node | null)[] = found.length
    ? found.map(([title, rows]) => block(title, [findTable(rows)]))
    : [note(_t('Not found in %s: maybe untranslated code text, another record\'s data, or joined texts (pick a smaller piece).', lang))];
  if (views === null) out.push(note(_t('Views not searched: reading them needs Settings rights (base.group_system).')));
  if (lang === 'en_US') out.push(note(_t('Your language is English: code texts have no translation. Switch it in Translations › Languages.')));
  return frag(...out);
}

/** A kind's rows: Find's own tracks on the wide panel (panel.css: table.find), the same in every kind's section. */
function findTable(rows: MxRow[]) {
  const table = matrix(_t('Source'), [_t('English (source)'), _t('Where to change it')], [{ rows }], -1, true);
  table.classList.add('find');
  return table;
}

/** The model's field labels and selection values that read `q` in your language, with their English text. */
async function labelsMatching(model: string, lang: string, q: string) {
  const [mine, en] = await Promise.all([fieldLabels(model, lang), fieldLabels(model, 'en_US')]);
  const out: { field: string; en: string; selection: boolean }[] = [];
  for (const [name, f] of Object.entries(mine)) {
    if (normalize(f.string) === q) out.push({ field: name, en: en[name]?.string ?? '', selection: false });
    for (const [value, label] of f.selection ?? []) {
      if (normalize(label) === q) out.push({ field: `${name} = ${value}`, en: en[name]?.selection?.find(([v]) => v === value)?.[1] ?? '', selection: true });
    }
  }
  return out;
}

/** The record's translated fields whose value (in your language) is `q`, with their English value. */
async function recordMatching(model: string, id: number, lang: string, q: string) {
  const fields = (await translatableFields(model)).map((f) => f.name);
  if (!fields.length) return [];
  const read = (l: string) => call<Record<string, unknown>[]>(model, 'read', [[id], fields], { context: { lang: l } }).then((r) => r[0] ?? {});
  const [mine, en] = await Promise.all([read(lang), read('en_US')]);
  return fields.filter((f) => typeof mine[f] === 'string' && normalize(mine[f] as string).includes(q)).map((f) => ({ field: f, en: String(en[f] ?? '') }));
}

/** The terms of the screen's views that read `q` in your language (or are it, in English). */
async function viewsMatching(model: string, viewType: string, viewId: number | false, lang: string, q: string) {
  const views = await viewsOf(model, viewType, viewId);
  const found: { view: string; source: string }[] = [];
  await Promise.all(views.map(async (v) => {
    for (const t of await viewTerms(v.id, [lang])) {
      if (t.source !== false && (normalize(String(t.value || '')) === q || normalize(t.source) === q)) found.push({ view: v.xml_id || v.name, source: t.source });
    }
  }));
  return found;
}
