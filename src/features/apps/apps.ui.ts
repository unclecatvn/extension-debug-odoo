// Apps tab: the pieces its views share. Markup: apps.tpl.html. Tables: ui/matrix.ts.
import { N_, translateDom, _t } from '../../i18n/i18n.ts';
import { fill, rememberedOpen } from '../../ui/cards.ts';
import { errBox, pill } from '../../ui/components.ts';
import { templates } from '../../ui/template.ts';
import { tip } from '../../ui/tooltip.ts';
import { stateKind, type Filters, type ModuleState } from './apps.logic.ts';
import html from './apps.tpl.html';
import { box, button, link, plainList, row, text, title } from '../../ui/parts.ts';
import { searchField, type SearchField } from '../../ui/search.ts';

export const tpl = templates(html, translateDom);

export { box, button, link, plainList, row, text, title };

/** A part of the module opened: folded unless the user left it open last time (remembered per part), built on the first
 * opening. `open`: its default. */
export function fold(key: string, name: string, count: string, build: () => Node | Promise<Node>, open = false): HTMLDetailsElement {
  const r = tpl('fold', { title: HTMLSpanElement, count: HTMLSpanElement, body: HTMLDivElement }).refs;
  const d = r.title.closest('details')!;
  r.title.textContent = name;
  r.count.textContent = count ? ` · ${count}` : '';
  const state = rememberedOpen(`apps:module-${key}`, open);
  let built = false;
  const load = () => { if (d.open && !built) { built = true; fill(r.body, build); } };
  d.addEventListener('toggle', () => { state.remember(d.open); load(); });
  d.open = state.open;
  load();
  return d;
}

/** A log of steps, each with its outcome on the right (Running… → ✓ or error). */
export function stepLog(log: HTMLUListElement) {
  return {
    clear: () => log.replaceChildren(),
    busy: (on: boolean) => log.setAttribute('aria-busy', String(on)), // an operation is running: Odoo answers when it is done
    step(label: string) {
      const r = tpl('step', { item: HTMLLIElement, text: HTMLSpanElement, outcome: HTMLSpanElement }).refs;
      r.text.textContent = label;
      log.append(r.item);
      r.item.scrollIntoView({ block: 'nearest' }); // a log far down a long pane (Uninstall's) shows where the run is
      return {
        done: (outcome = '✓', kind: 'ok' | 'med' = 'ok') => r.outcome.replaceWith(pill(outcome, kind)),
        fail: () => r.outcome.replaceWith(pill(_t('error'), 'err')),
      };
    },
    error(e: unknown) { log.append(...plainList([errBox(e)]).children); log.lastElementChild?.scrollIntoView({ block: 'nearest' }); },
  };
}
export type StepLog = ReturnType<typeof stepLog>;

/**
 * Odoo's search bar, the search field of the view's filter bar (ui/search.ts, a filter): the active filters as facets
 * inside it before the text (× or Backspace in an empty text removes one), ▾ at its end opening the filters (Installed /
 * Not Installed, Apps / Extra) and the categories. `f` is changed in place; onChange() after each change. `onEnter`:
 * what Enter does with the text (picks the names typed).
 */
export function searchBar(f: Filters, cats: readonly string[], onChange: () => void, onEnter: (q: string) => void): SearchField {
  const r = tpl('searchbar', { facets: HTMLSpanElement, toggle: HTMLButtonElement, panel: HTMLDivElement }).refs;
  const field = searchField({ placeholder: _t('Filter modules'), hint: _t('Name, title, summary or author. Names with ; then Enter pick them.'),
    inside: [r.facets], end: [r.toggle, r.panel], onEnter });
  const input = field.input;
  type Key = 'installed' | 'notInstalled' | 'apps' | 'extra';
  const GROUPS: [Key, string][][] = [ // a group is one facet, its ticked options joined by "or" (as in Odoo)
    [['installed', _t('Installed')], ['notInstalled', _t('Not Installed')]],
    [['apps', _t('Apps')], ['extra', _t('Extra')]],
  ];
  const open = (on: boolean) => { r.panel.hidden = !on; r.toggle.setAttribute('aria-expanded', String(on)); if (on) redraw(); };
  r.toggle.addEventListener('click', () => open(!!r.panel.hidden));
  const changed = () => { redraw(); onChange(); };

  const facet = (label: string, remove: () => void) => {
    const x = tpl('facet', { facet: HTMLSpanElement, label: HTMLSpanElement, x: HTMLButtonElement }).refs;
    x.label.textContent = label;
    x.x.addEventListener('click', () => { remove(); changed(); });
    return x.facet;
  };
  const item = (on: boolean, label: string, click: () => void) => {
    const { item: b } = tpl('search-item', { item: HTMLButtonElement }).refs;
    b.textContent = label;
    b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', () => { click(); changed(); });
    return b;
  };
  const column = (head: string, ...items: HTMLElement[]) => {
    const c = tpl('search-col', { col: HTMLDivElement, head: HTMLDivElement }).refs;
    c.head.textContent = head;
    c.col.append(...items);
    return c.col;
  };
  function redraw() {
    r.facets.replaceChildren(...GROUPS.flatMap((g) => {
      const on = g.filter(([k]) => f[k]);
      return on.length ? [facet(on.map(([, label]) => label).join(_t(' or ')), () => { for (const [k] of g) f[k] = false; })] : [];
    }), ...(f.category ? [facet(`${_t('Category')}: ${f.category}`, () => { f.category = null; })] : []));
    if (r.panel.hidden) return;
    const cats2 = column(_t('Category'), item(!f.category, _t('All Categories'), () => { f.category = null; }),
      ...cats.map((name) => item(f.category === name, name, () => { f.category = f.category === name ? null : name; })));
    cats2.classList.add('cats');
    r.panel.replaceChildren(
      column(_t('Filters'), ...GROUPS.flatMap((g, i) => [...(i ? [tpl('search-sep', { sep: HTMLHRElement }).refs.sep] : []),
        ...g.map(([k, label]) => item(!!f[k], label, () => { f[k] = !f[k]; }))])),
      cats2);
  }
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Backspace' && !input.value && r.facets.lastElementChild) { ev.preventDefault(); r.facets.lastElementChild.querySelector<HTMLButtonElement>('.facet-x')?.click(); }
  });
  // Esc closes the panel first (the field's own Esc, which clears the text, waits for the next one)
  field.root.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || r.panel.hidden) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (r.panel.contains(document.activeElement)) r.toggle.focus(); // from a filter in it: back on ▾
    open(false);
  }, true);
  const outside = (ev: PointerEvent) => {
    if (!field.root.isConnected) { document.removeEventListener('pointerdown', outside); return; } // re-rendered away
    if (!r.panel.hidden && !field.root.contains(ev.target as Node)) open(false);
  };
  document.addEventListener('pointerdown', outside);
  redraw();
  return field;
}

const STATE_LABEL: Record<ModuleState, string> = {
  uninstallable: N_('Not installable'), uninstalled: N_('Not installed'), installed: N_('Installed'),
  'to upgrade': N_('To upgrade'), 'to remove': N_('To uninstall'), 'to install': N_('To install'),
};
export const stateLabel = (s: ModuleState) => _t(STATE_LABEL[s]);
export const statePill = (s: ModuleState) => pill(stateLabel(s), stateKind(s));
