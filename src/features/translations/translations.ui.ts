// Translations tab: the pieces its views share. Markup: translations.tpl.html. A view's parts are blocks as Menus'
// groups (block()), a table in each: ui/matrix.ts (wide: values in the columns); a missing translation is a ✗ that says
// so on hover.
import { N_, translateDom, plural, _t } from '../../i18n/i18n.ts';
import { errBox } from '../../ui/components.ts';
import { filterBox } from '../../ui/cards.ts';
import { filterMatrix, symbol, type MxRow } from '../../ui/matrix.ts';
import { templates } from '../../ui/template.ts';
import { cellText } from './translations.logic.ts';
import { tip } from '../../ui/tooltip.ts';
import html from './translations.tpl.html';
import { box, button, plainList, row, text as plain, title, toolbar } from '../../ui/parts.ts';
import { confirmAction } from '../../ui/dialog.ts';

export const tpl = templates(html, translateDom);

export { box, button, plainList, row, title };

/** A text in a cell: all of it, wrapped (the stylesheet shows four lines of it on the narrow panel: .clamp); a long one also on hover. */
export function text(value: string, cls = ''): HTMLSpanElement {
  const { flat, hint } = cellText(value);
  return plain(flat, `clamp ${cls}`.trim(), hint);
}

/** A translation in a table: its text, or ✗ when missing. */
export const valueCell = (v: string | null | undefined, lang: string): Node => (v == null ? symbol(false, false, _t('Not translated in %s', lang)) : text(v));

/**
 * The editor of a row: the source, then one input per language (prefilled), Save writes the ones changed (asked to
 * confirm). `save` gets language → new value ('' = remove the translation).
 */
export function editor(source: string, langs: readonly string[], values: ReadonlyMap<string, string | null>,
  save: (changed: Map<string, string>) => Promise<unknown>): HTMLElement {
  const r = tpl('editor', { form: HTMLFormElement, source: HTMLDivElement, fields: HTMLDivElement, save: HTMLButtonElement, error: HTMLSpanElement }).refs;
  r.source.append(plain(cellText(source).flat, 'mono')); // read whole: it is what is being translated
  const inputs = new Map<string, HTMLTextAreaElement>();
  for (const lang of langs) {
    const f = tpl('editor-field', { lang: HTMLSpanElement, input: HTMLTextAreaElement }).refs;
    f.lang.textContent = lang;
    f.input.value = values.get(lang) ?? '';
    f.input.rows = Math.min(6, Math.max(1, Math.ceil(f.input.value.length / 80)));
    if (lang === 'en_US') f.input.disabled = true; // the source language: change the record itself
    inputs.set(lang, f.input);
    r.fields.append(f.lang.parentElement!);
  }
  r.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const changed = new Map([...inputs].filter(([l, i]) => !i.disabled && i.value !== (values.get(l) ?? '')).map(([l, i]) => [l, i.value]));
    if (!changed.size) { r.error.textContent = _t('Nothing changed.'); return; }
    if (!await confirmAction(_t('Save the translations in %s?', [...changed.keys()].join(', ')), _t('Save Translations'))) return;
    r.save.disabled = true;
    r.error.textContent = '';
    try { await save(changed); } catch (err) { r.error.replaceChildren(errBox(err)); } finally { r.save.disabled = false; }
  });
  r.form.addEventListener('click', (e) => e.stopPropagation()); // typing in a row's detail doesn't fold it
  return r.form;
}

/** The rows of a field's translations (one per term, or one for the whole value): its cells, the languages; opened,
 * the editor. `save`: language → new value, for this row's source. */
export function translationMxRows(rows: { source: string; values: Map<string, string | null> }[], langs: readonly string[],
  label: (r: { source: string }) => (Node | string)[], sub: (r: { source: string }) => string | undefined,
  save: (source: string, changed: Map<string, string>) => Promise<unknown>): MxRow[] {
  return rows.map((r) => {
    const missing = langs.filter((l) => l !== 'en_US' && r.values.get(l) == null);
    return {
      label: label(r),
      sub: sub(r),
      q: [r.source, ...r.values.values()].filter(Boolean).join(' '),
      tags: missing.length ? ['missing'] : [],
      cells: langs.map((l) => valueCell(l === 'en_US' ? r.values.get(l) ?? r.source : r.values.get(l), l)),
      detail: () => editor(r.source, langs, new Map(langs.map((l) => [l, l === 'en_US' ? r.values.get(l) ?? r.source : r.values.get(l) ?? null])),
        (changed) => save(r.source, changed)),
    };
  });
}

/** A part of a view: a block as Menus' groups (ui/panel.css: .tr-block), its title and a muted note beside it over `nodes`. */
export function block(title: string, nodes: readonly (Node | null | undefined | false)[], note = ''): HTMLElement {
  const r = tpl('block', { block: HTMLElement, title: HTMLSpanElement, note: HTMLSpanElement, body: HTMLDivElement }).refs;
  r.title.textContent = title;
  r.note.textContent = note;
  r.body.append(...nodes.filter((n): n is Node => !!n));
  return r.block;
}

/** filterMatrix on each table of a view (one per block): the block of a table left without a row hides. → the rows shown in all. */
export function filterBlocks(tables: readonly HTMLTableElement[], q: string, keep?: (row: HTMLTableRowElement) => boolean): number {
  let shown = 0;
  for (const t of tables) {
    const n = filterMatrix(t, q, keep);
    const b = t.closest<HTMLElement>('.tr-block');
    if (b) b.hidden = !n;
    shown += n;
  }
  return shown;
}

/** The filter of a view's translation tables, over all its blocks: a text, and "only missing". → the toolbar. */
export function tableFilter(tables: readonly HTMLTableElement[], total: number): HTMLElement {
  const bar = toolbar();
  const { text: count } = tpl('count', { text: HTMLSpanElement }).refs;
  const f = filterBox([], _t('Filter the texts…'));
  let onlyMissing = false;
  const apply = () => {
    const n = filterBlocks(tables, f.input.value, (r) => !onlyMissing || (r.dataset.tags ?? '').includes('missing'));
    count.textContent = onlyMissing && !n ? _t('Everything is translated.') : n === total ? plural(total, N_('%s text'), N_('%s texts')) : _t('%s of %s texts', n, total);
  };
  const missing = button(_t('Only missing translations'), () => { onlyMissing = !onlyMissing; missing.setAttribute('aria-pressed', String(onlyMissing)); apply(); }, 'chip');
  missing.setAttribute('aria-pressed', 'false');
  f.input.addEventListener('input', apply);
  bar.append(f.input, missing, count);
  apply();
  return bar;
}
