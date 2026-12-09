// Translations tab, view "Languages": the languages in two sections by state, as Menus groups its screens. Active: yours,
// how many internal users use it, Update (base.language.install with "overwrite": the terms changed in the database
// replaced by the modules' .po) and Use (your own language, to see the screens in it; the page reloads, "Back to …"
// switches back). Not active: Activate (its terms loaded for every installed module); narrow only while the filter
// searches, wide always, an index of names beside the active ones (an aside). Activating and updating need Settings rights.
import { exec } from '../../extension/run-in-tab.ts';
import { N_, _t } from '../../i18n/i18n.ts';
import { pageReload } from '../../injected/navigation.ts';
import { fill } from '../../ui/sections.ts';
import { errBox } from '../../ui/components.ts';
import { WIDE, split, whenFlips } from '../../ui/lists.ts';
import { matrix, type MxRow } from '../../ui/matrix.ts';
import { box, button, filterBar, frag, note, row } from '../../ui/parts.ts';
import { installLang, myLang, setMyLang, usersPerLang, type Lang } from './translations.data.ts';
import type { TranslationsCtx } from './translations.state.ts';
import { block, filterBlocks } from './translations.ui.ts';
import { confirmAction } from '../../ui/dialog.ts';

const PREVIOUS = 'odoo-debug-previous-lang'; // sessionStorage: survives the page reload "Use" causes

const previous = () => { try { return sessionStorage.getItem(PREVIOUS); } catch { return null; } };
const remember = (code: string | null) => { try { if (code) sessionStorage.setItem(PREVIOUS, code); else sessionStorage.removeItem(PREVIOUS); } catch { /* storage off */ } };

/** What the view shows: every language, yours, the internal users of each active one. */
const langsRead = (c: TranslationsCtx) => Promise.all([c.langs, myLang()])
  .then(async ([langs, mine]) => ({ langs, mine, users: await usersPerLang(langs.filter((l) => l.active).map((l) => l.code)) }));

/** Drawn for the width it has when called (wide: the ones not active in an aside), again when it crosses 900px with
 * the same reads (`read`). */
export function langsView(body: HTMLElement, c: TranslationsCtx, read = langsRead(c)) {
  const wide = WIDE.matches;
  const f = filterBar({ field: { placeholder: _t('Filter languages'), hint: _t('Name or code. The languages not active show too.'), key: 'translations.langs' },
    count: [N_('%s language'), N_('%s languages'), N_('%s of %s languages')] });
  whenFlips(f.bar, wide, () => WIDE.matches, () => langsView(body, c, read));
  fill(body, async () => {
    const { langs, mine, users } = await read;
    const active = langs.filter((l) => l.active);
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
    // each section says the state, so no column for it; a language not active has no user and is nobody's: what is left is Activate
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
    off.classList.add('langs-off');
    const apply = () => {
      const q = f.input.value.trim();
      const n = filterBlocks([on], q) + filterBlocks([off], q, () => !!q || wide); // narrow, the ones not active only when searched
      f.count(n, q ? langs.length : n); // no text: those shown (narrow, the active ones); a text: among them all
    };
    f.input.addEventListener('input', apply);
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
    const [actives, offs] = [block(_t('Active'), [on]), block(_t('Not active'), [off])];
    const sides = wide ? split([actives, legend], [offs]) : null;
    sides?.root.classList.add('langs-split');
    apply(); // once the tables are in their sections: a section left empty hides
    return frag(banner, f.bar, f.none, ...(sides ? [sides.root] : [actives, offs, legend]), out);
  }, 'rows');
}
