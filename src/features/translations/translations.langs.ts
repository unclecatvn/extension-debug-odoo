// Translations tab, view "Languages": the languages in two blocks by state, as Menus groups its screens. Active: yours,
// how many internal users use it, Update (base.language.install with "overwrite": the terms changed in the database
// replaced by the modules' .po) and Use (your own language, to see the screens in it; the page reloads, "Back to …"
// switches back). Not active, only while the filter searches: Activate (its terms loaded for every installed module).
// Activating and updating need Settings rights.
import { exec } from '../../extension/run-in-tab.ts';
import { N_, plural, _t } from '../../i18n/i18n.ts';
import { pageReload } from '../../injected/navigation.ts';
import { fill, filterBox } from '../../ui/cards.ts';
import { errBox } from '../../ui/components.ts';
import { matrix, type MxRow } from '../../ui/matrix.ts';
import { frag, note, toolbar } from '../../ui/parts.ts';
import { installLang, myLang, setMyLang, usersPerLang, type Lang } from './translations.data.ts';
import type { TranslationsCtx } from './translations.state.ts';
import { block, box, button, filterBlocks, row, tpl } from './translations.ui.ts';
import { confirmAction } from '../../ui/dialog.ts';

const PREVIOUS = 'odoo-debug-previous-lang'; // sessionStorage: survives the page reload "Use" causes

const previous = () => { try { return sessionStorage.getItem(PREVIOUS); } catch { return null; } };
const remember = (code: string | null) => { try { if (code) sessionStorage.setItem(PREVIOUS, code); else sessionStorage.removeItem(PREVIOUS); } catch { /* storage off */ } };

export function langsView(body: HTMLElement, c: TranslationsCtx) {
  fill(body, async () => {
    const [langs, mine] = await Promise.all([c.langs, myLang()]);
    const active = langs.filter((l) => l.active);
    const users = await usersPerLang(active.map((l) => l.code));
    const count = new Map(active.map((l, i) => [l.code, users[i]]));
    const out = box();
    const act = async (what: () => Promise<unknown>, then: () => void) => {
      out.replaceChildren(note(_t('Working… (loading terms can take a minute)')));
      try { await what(); then(); } catch (e) { out.replaceChildren(errBox(e)); }
    };
    const use = async (l: Lang) => {
      if (!await confirmAction(_t('Switch your language to %s? The page reloads.', l.name), _t('Use'))) return;
      remember(previous() ?? mine);
      void act(() => setMyLang(l.code), () => void exec(pageReload));
    };
    // each block says the state, so no column for it; a language not active has no user and is nobody's: what is left is Activate
    const name = (l: Lang) => ({ label: [l.name], sub: l.code, q: `${l.name} ${l.code}` });
    const activeRow = (l: Lang): MxRow => ({ ...name(l), cells: [
      { v: l.code === mine ? true : 'na', title: l.code === mine ? _t('Your language') : _t('Not your language') },
      String(count.get(l.code) ?? '?'),
      row(button(_t('Update'), async () => { if (await confirmAction(_t('Reload the translations of %s from the modules\' .po, replacing the ones changed in the database?', l.name), _t('Update'))) void act(() => installLang(l.id, true), c.rerender); }, 'chip',
        _t('Load the modules\' translations again, replacing the ones changed in the database')),
      ...(l.code === mine ? [] : [button(_t('Use'), () => use(l), 'chip', _t('Make it your language and reload the page'))])),
    ] });
    const offRow = (l: Lang): MxRow => ({ ...name(l), cells: [
      row(button(_t('Activate'), async () => { if (await confirmAction(_t('Activate %s and load its translations for every installed module?', l.name), _t('Activate'))) void act(() => installLang(l.id, false), c.rerender); }, 'chip')),
    ] });
    const on = matrix(_t('Language'), [_t('Yours'), _t('Users'), ''], [{ rows: active.map(activeRow) }], -1, false, undefined, [1]);
    const off = matrix(_t('Language'), [''], [{ rows: langs.filter((l) => !l.active).map(offRow) }]);
    const bar = toolbar();
    const { text: shown } = tpl('count', { text: HTMLSpanElement }).refs;
    const f = filterBox([], _t('Find a language to activate…'));
    const apply = () => {
      const q = f.input.value.trim();
      const n = filterBlocks([on], q) + filterBlocks([off], q, () => !!q); // the ones not active only when searched
      shown.textContent = q ? plural(n, N_('%s language found'), N_('%s languages found')) : plural(n, N_('%s active language'), N_('%s active languages'));
    };
    f.input.addEventListener('input', apply);
    bar.append(f.input, shown);
    const back = previous();
    const banner = back && back !== mine
      ? row(note(_t('You are seeing Odoo in %s.', mine)), button(_t('Back to %s', back), () => {
        remember(null);
        void act(() => setMyLang(back), () => void exec(pageReload));
      }, 'chip'))
      : null;
    if (back === mine) remember(null);
    const legend = note(_t('Users: internal users with this language. Update reloads the terms from the modules, like a module upgrade.'));
    legend.classList.add('legend');
    const blocks = [block(_t('Active'), [on]), block(_t('Not active'), [off])];
    apply(); // once the tables are in their blocks: a block left empty hides
    return frag(banner, bar, ...blocks, legend, out);
  }, 'rows');
}
