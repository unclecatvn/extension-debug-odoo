// Translations tab, view "Record": the page's record, its translated fields (translate=True) × the active languages.
// The fields translated whole are a section, one row each; an html / xml field translated by terms
// (translate=html_translate…) has a section of its own, one row per term; one filter over them all. ✗: not translated in
// that language (Odoo shows the English value). A row opens its editor: update_field_translations, the record's write
// rights. get_field_translations needs only read rights.
import { _t } from '../../i18n/i18n.ts';
import { fill } from '../../ui/sections.ts';
import { empty } from '../../ui/components.ts';
import { matrix, type MxRow } from '../../ui/matrix.ts';
import { frag, note } from '../../ui/parts.ts';
import { fieldTranslations, translatableFields, updateTranslations } from './translations.data.ts';
import { translationRows } from './translations.logic.ts';
import type { TranslationsCtx } from './translations.state.ts';
import { block, tableFilter, translationMxRows } from './translations.ui.ts';

export function recordView(body: HTMLElement, c: TranslationsCtx) {
  const { model, resId } = c.page;
  if (!model || !resId) { body.append(empty(_t('Open a record to see its translations.'))); return; }
  fill(body, async () => {
    const [langs, fields] = await Promise.all([c.columns, translatableFields(model)]);
    if (!fields.length) return empty(_t('%s has no translatable field.', model));
    const all = await Promise.all(fields.map(async (f) => ({ f, ...(await fieldTranslations(model, resId, f.name, langs)) })));
    const save = (field: string, byTerm: boolean) => async (source: string, changed: Map<string, string>) => {
      const translations = Object.fromEntries([...changed].map(([l, v]) => [l, byTerm ? { [source]: v } : v || false]));
      await updateTranslations(model, resId, field, translations);
      c.rerender();
    };
    const whole = all.filter((x) => !x.byTerm);
    // a section each, its own table: the same columns, so they line up from one section to the next (.matrix.wide: fixed)
    const parts: { title: string; note?: string; first: string; rows: MxRow[] }[] = [];
    if (whole.length) {
      parts.push({ title: _t('Fields translated whole'), first: _t('Field'), rows: whole.flatMap((x) => translationMxRows(translationRows(x.list, false), langs,
        () => [x.f.string], () => x.f.name, save(x.f.name, false))) });
    }
    for (const x of all.filter((y) => y.byTerm)) {
      const rows = translationRows(x.list, true);
      parts.push({ title: x.f.string, note: _t('%s · translated term by term (%s terms)', x.f.name, rows.length), first: _t('Source'),
        rows: translationMxRows(rows, langs, (r) => [r.source], () => undefined, save(x.f.name, true)) });
    }
    const total = parts.reduce((n, p) => n + p.rows.length, 0);
    const tables = parts.map((p) => matrix(p.first, langs, [{ rows: p.rows }], -1, true));
    const blocks = parts.map((p, i) => block(p.title, [tables[i]], p.note));
    const legend = note(_t('✗ not translated: Odoo shows the English value. Click a row to edit.'));
    legend.classList.add('legend');
    return frag(tableFilter(tables, total, 'translations.record'), ...blocks, legend);
  }, 'rows');
}
