// Translations tab, view "View": the terms of the views building the screen (the view shown, what it inherits from,
// its active extensions) × the active languages, a section per view (its xmlid), one filter over them all. ✗: not
// translated. A row opens its editor (update_field_translations on ir.ui.view.arch_db). Reading and writing views needs
// Settings (base.group_system).
import { _t } from '../../i18n/i18n.ts';
import { isAccessError } from '../../odoo/rpc.ts';
import { fill } from '../../ui/sections.ts';
import { matrix } from '../../ui/matrix.ts';
import { frag, note } from '../../ui/parts.ts';
import { updateTranslations, viewsOf, viewTerms } from './translations.data.ts';
import { translationRows } from './translations.logic.ts';
import type { TranslationsCtx } from './translations.state.ts';
import { block, tableFilter, translationMxRows } from './translations.ui.ts';

export function viewView(body: HTMLElement, c: TranslationsCtx) {
  const { model, viewType, viewId } = c.page;
  if (!model || !viewType) { body.append(note(_t('This screen has no view.'))); return; }
  fill(body, async () => {
    const langs = await c.columns;
    const views = await viewsOf(model, viewType, viewId || false).catch((e: unknown) => { if (isAccessError(e)) return null; throw e; });
    if (!views) return note(_t('Reading the views needs Settings rights (base.group_system).'));
    const terms = await Promise.all(views.map(async (v) => ({ v, rows: translationRows(await viewTerms(v.id, langs), true) })));
    // a section each, its own table: the same columns, so they line up from one section to the next (.matrix.wide: fixed)
    const parts = terms.filter((t) => t.rows.length).map(({ v, rows }) => ({
      title: v.xml_id || v.name,
      note: _t('%s · %s terms', v.mode === 'primary' ? _t('view') : _t('extension'), rows.length),
      rows: translationMxRows(rows, langs, (r) => [r.source], () => undefined, async (source, changed) => {
        await updateTranslations('ir.ui.view', v.id, 'arch_db', Object.fromEntries([...changed].map(([l, val]) => [l, { [source]: val }])));
        c.rerender();
      }),
    }));
    if (!parts.length) return note(_t('The views of this screen have no translatable text.'));
    const total = parts.reduce((n, p) => n + p.rows.length, 0);
    const tables = parts.map((p) => matrix(_t('Source'), langs, [{ rows: p.rows }], -1, true));
    const blocks = parts.map((p, i) => block(p.title, [tables[i]], p.note));
    const legend = note(_t('✗ not translated: the screen shows the English text. Click a row to edit.'));
    legend.classList.add('legend');
    return frag(tableFilter(tables, total, 'translations.view'), ...blocks, legend);
  }, 'rows');
}
