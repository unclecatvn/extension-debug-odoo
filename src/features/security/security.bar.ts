// Security tab, the bar under the sub-nav whatever the view (docs/UI.md → Security's user bar): who the answers are
// about, one line of three slots read as a sentence: the user simulated (searched on the server, yourself by default),
// the companies their switcher has on (record rules read them), the user compared. Each value is a button opening a
// popover under it; ↗ logs in as a user, ✕ goes back to yourself or stops comparing. Under it: the groups being tried
// (simulated until applied) and what the last write changed.
import { N_, plural, _t } from '../../i18n/i18n.ts';
import { MODES } from '../../odoo/models.ts';
import { sessionInfo } from '../../odoo/reads.ts';
import { identity, marks, pill } from '../../ui/components.ts';
import { setActingAs } from '../../ui/context.ts';
import { roving } from '../../ui/dom.ts';
import { popoverButton } from '../../ui/menu.ts';
import { searchField } from '../../ui/search.ts';
import { tip } from '../../ui/tooltip.ts';
import { groupGraph, writeGroups, type Simulated } from './security.data.ts';
import { afterWrite, stopTrying, type Person, type SecurityCtx } from './security.state.ts';
import { errBoxTo, loginAs, modeLabel, personTags, tpl, userSearch } from './security.ui.ts';
import { confirmAction } from '../../ui/dialog.ts';
import { box } from '../../ui/parts.ts';

type Slot = 'user' | 'companies' | 'compare';
/** The slot whose value a pick changed: the bar is drawn again, and the focus goes back on its new button. */
let refocus: Slot | null = null;

export function securityBar(parent: HTMLElement, c: SecurityCtx) {
  const { s } = c;
  const r = tpl('bar', { bar: HTMLDivElement, user: HTMLDivElement, wait: HTMLSpanElement, companies: HTMLDivElement, compare: HTMLDivElement }).refs;
  const out = box();
  const focusOn = (slot: Slot, el: HTMLElement) => { if (refocus === slot && r.bar.isConnected) { refocus = null; el.focus(); } };
  const remember = (p: Person) => { s.recent = [p, ...s.recent.filter((x) => x.id !== p.id)].slice(0, 5); };
  const fresh = () => { s.tried.clear(); s.baseline = null; s.companies = null; }; // another user: nothing tried, their own companies

  // the user
  const pickUser = (p: Person) => {
    remember(p);
    s.uid = p.id;
    if (s.compare === p.id) s.compare = null; // not compared with themselves
    fresh(); s.before = null;
    refocus = 'user';
    c.rerender();
  };
  void c.sim.then(async (sim) => {
    if (r.bar.isConnected) setActingAs(sim.isMe ? null : sim.user.name); // the header says it too, whatever the tab; not for a draw already replaced
    const u = sim.user;
    const meta = plural(sim.groupIds.size, N_('%s · #%s · %s group'), N_('%s · #%s · %s groups'), u.login, u.id, sim.groupIds.size);
    const tags = [
      sim.isMe && pill(_t('me'), 'accent'),
      sim.superuser && pill(_t('superuser'), 'err'),
      ...personTags({ kind: u.share ? (sim.has('base.group_public') ? 'public' : 'portal') : '', active: u.active }),
    ].filter((x): x is HTMLSpanElement => !!x);
    const who = identity(u.name, meta, tags, _t('User: %s', `${u.name}, ${meta}`));
    if (!sim.isMe) who.classList.add('acting'); // someone else: the colour of the header's "as X"
    const pop = userPop(c, _t('Simulate a user'), _t('Search a user'), () => s.recent.filter((p) => p.id !== u.id), pickUser);
    popoverButton(who, pop.pop, pop.focus);
    r.wait.replaceWith(who, pop.pop);
    if (!sim.isMe && u.active) r.user.append(loginAs(u.name, u.login, (await sessionInfo()).db, c.page.url, out));
    if (!sim.isMe) r.user.append(iconButton('close', _t('Back to my user'), () => {
      s.uid = null;
      if (s.compare === sim.user.id) s.compare = null;
      fresh();
      refocus = 'user';
      c.rerender();
    }));
    companies(r.companies, sim, c, focusOn);
    focusOn('user', who);
  }, () => { if (r.bar.isConnected) setActingAs(null); });

  // the user compared
  const pickOther = (p: Person) => {
    void c.sim.then((sim) => {
      if (p.id === sim.user.id) return; // not compared with themselves
      remember(p);
      s.compare = p.id;
      refocus = 'compare';
      c.rerender();
    });
  };
  const comparePop = () => userPop(c, _t('Compare with a user'), _t('Search a user to compare'), () => s.recent.filter((p) => p.id !== s.compare && p.id !== (s.uid ?? -1)), pickOther);
  if (c.other) {
    void c.other.then(async (o) => {
      const u = o.user;
      const meta = plural(o.groupIds.size, N_('%s · #%s · %s group'), N_('%s · #%s · %s groups'), u.login, u.id, o.groupIds.size);
      const tags = [o.isMe && pill(_t('me'), 'accent'), o.superuser && pill(_t('superuser'), 'err'),
        ...personTags({ kind: u.share ? (o.has('base.group_public') ? 'public' : 'portal') : '', active: u.active })].filter((x): x is HTMLSpanElement => !!x);
      const who = identity(u.name, meta, tags, _t('Compare with: %s', `${u.name}, ${meta}`));
      const pop = comparePop();
      popoverButton(who, pop.pop, pop.focus);
      r.compare.append(who, pop.pop);
      if (!o.isMe && u.active) r.compare.append(loginAs(u.name, u.login, (await sessionInfo()).db, c.page.url, out));
      r.compare.append(iconButton('close', _t('Stop comparing'), () => { s.compare = null; refocus = 'compare'; c.rerender(); }));
      focusOn('compare', who);
    }, () => {});
  } else {
    const { button: choose } = tpl('ctx-choose', { button: HTMLButtonElement }).refs;
    choose.setAttribute('aria-label', _t('Compare with: choose a user'));
    const pop = comparePop();
    popoverButton(choose, pop.pop, pop.focus);
    r.compare.append(choose, pop.pop);
    queueMicrotask(() => focusOn('compare', choose)); // once the bar is in the tab (drawn now, in it right after)
  }

  parent.append(r.bar);
  void c.sim.then(async (sim) => {
    if (sim.tried.size) r.bar.append(await tryBar(sim, c, out));
    const applied = appliedLine(c, sim);
    if (applied) r.bar.append(applied);
    r.bar.append(out);
  }, () => {});
}

function iconButton(icon: string, label: string, onClick: () => void): HTMLButtonElement {
  const { button: b } = tpl('ctx-icon', { button: HTMLButtonElement }).refs;
  b.dataset.icon = icon;
  tip(b, label);
  b.addEventListener('click', onClick);
  return b;
}

/** A user's picker, a popover: the search (Recent before typing), archived users too. → the popover, and what takes
 * the focus once it is open (the search). */
function userPop(c: SecurityCtx, label: string, placeholder: string, recent: () => readonly Person[], onPick: (p: Person) => void) {
  const r = tpl('user-pop', { pop: HTMLDivElement, search: HTMLSpanElement, archived: HTMLInputElement }).refs;
  r.pop.setAttribute('aria-label', label);
  const field = userSearch(c.a, { get value() { return c.s.archived; } }, placeholder, recent, onPick);
  r.search.replaceWith(field.root, ...(field.list ? [field.list] : []));
  r.archived.addEventListener('change', () => {
    c.s.archived = r.archived.checked; // both pickers: one setting
    if (field.input.value.trim()) field.set(field.input.value); // asked again with it
  });
  r.pop.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') r.archived.checked = c.s.archived; });
  return { pop: r.pop, focus: () => field.input.focus() };
}

/** The companies on, as in the user's switcher: ★ the current one (the first on), +N the others. Their picker as
 * Odoo's: a box puts one on or off, a name switches to it at once (it becomes the current one); the ticks apply when the
 * picker closes, one redraw for all of them. The last one on stays. One company: its name, no button. */
function companies(slot: HTMLElement, sim: Simulated, c: SecurityCtx, focusOn: (slot: Slot, el: HTMLElement) => void) {
  const ids = sim.user.company_ids;
  if (!ids.length) return;
  slot.hidden = false;
  const name = (id: number) => sim.companyNames.get(id) ?? `#${id}`;
  if (ids.length === 1) {
    const { name: one } = tpl('companies-one', { name: HTMLSpanElement }).refs;
    one.textContent = name(ids[0]!);
    slot.append(one);
    return;
  }
  const on = sim.companies;
  const b = tpl('companies-btn', { button: HTMLButtonElement, name: HTMLSpanElement, count: HTMLSpanElement }).refs;
  b.name.textContent = name(on[0]!);
  if (on.length > 1) b.count.textContent = `+${on.length - 1}`; else b.count.remove();
  b.button.title = _t('On: %s (%s of %s). ★ the current one', on.map(name).join(', '), on.length, ids.length);
  b.button.setAttribute('aria-label', _t('Companies: %s of %s on, the current one %s', on.length, ids.length, name(on[0]!)));

  const p = tpl('companies-pop', { pop: HTMLDivElement, count: HTMLSpanElement, all: HTMLButtonElement, only: HTMLButtonElement, filter: HTMLSpanElement, list: HTMLUListElement }).refs;
  p.pop.setAttribute('aria-label', _t('Companies of %s', sim.user.name));
  p.list.setAttribute('aria-label', _t('Companies'));
  let staged = [...on]; // the current one first
  const rows = ids.map((id) => {
    const row = tpl('company-row', { row: HTMLLIElement, box: HTMLInputElement, name: HTMLButtonElement, star: HTMLSpanElement }).refs;
    const n = name(id);
    row.name.textContent = n;
    row.box.setAttribute('aria-label', n);
    tip(row.name, _t('Switch to %s', n));
    row.star.title = _t('The current company');
    row.box.addEventListener('change', () => {
      if (staged.includes(id)) {
        if (staged.length === 1) { row.box.checked = true; return; } // one stays on
        staged = staged.filter((x) => x !== id); // the current one off: the next becomes it
      } else staged = [...staged, id];
      draw();
    });
    const switchTo = () => { staged = [id, ...staged.filter((x) => x !== id)]; p.pop.hidePopover(); };
    row.name.addEventListener('click', switchTo);
    row.box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); switchTo(); } });
    p.list.append(row.row);
    return { id, n, ...row };
  });
  const draw = () => {
    p.count.textContent = _t('%s of %s on', staged.length, ids.length);
    for (const row of rows) {
      const isOn = staged.includes(row.id), current = staged[0] === row.id;
      row.box.checked = isOn;
      row.row.classList.toggle('on', isOn);
      row.row.classList.toggle('current', current);
      row.name.setAttribute('aria-pressed', String(current));
      row.star.hidden = !current;
      row.box.tabIndex = current ? 0 : -1; // one stop in the list: ↑ ↓ move in it
    }
  };
  roving(p.list, 'input.co-check', () => 'y');
  p.all.addEventListener('click', () => { staged = [staged[0]!, ...ids.filter((x) => x !== staged[0])]; draw(); });
  p.only.addEventListener('click', () => { staged = [staged[0]!]; draw(); });
  let filter: HTMLInputElement | null = null;
  if (ids.length > 9) { // as Odoo's switcher: a filter from 10 companies
    const f = searchField({ kind: 'filter', placeholder: _t('Filter companies'), hint: _t('Company name'), escapes: true });
    f.input.addEventListener('input', () => {
      const q = f.input.value.trim().toLocaleLowerCase();
      for (const row of rows) row.row.hidden = row.box.hidden = !!q && !row.n.toLocaleLowerCase().includes(q);
    });
    p.filter.replaceWith(f.root);
    filter = f.input;
  } else p.filter.remove();

  p.pop.addEventListener('beforetoggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') return;
    staged = [...sim.companies];
    draw();
  });
  p.pop.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState !== 'closed' || staged.join() === sim.companies.join()) return;
    c.s.companies = staged;
    refocus = 'companies';
    c.rerender();
  });
  popoverButton(b.button, p.pop, () => (filter ?? rows.find((row) => row.id === staged[0])?.box)?.focus());
  slot.append(b.button, p.pop);
  focusOn('companies', b.button);
}

async function tryBar(sim: Simulated, c: SecurityCtx, out: HTMLElement) {
  const graph = await groupGraph(c.a);
  const r = tpl('trybar', { text: HTMLSpanElement, apply: HTMLButtonElement, discard: HTMLButtonElement }).refs;
  const names = [...sim.tried].map((g) => graph.name(g)).join(', ');
  r.text.textContent = _t('Trying %s in every view: simulated, nothing is written.', names);
  r.apply.addEventListener('click', async () => {
    if (await confirmAction(_t('Add %s to %s?', names, sim.user.name), _t('Add to %s', sim.user.name))) {
      afterWrite(c, sim.user.id, () => writeGroups(sim.user.id, [...sim.tried].map((g) => [4, g]), c.a)).catch((e: unknown) => errBoxTo(out, e));
    }
  });
  r.discard.addEventListener('click', () => stopTrying(c));
  return r.text.parentElement!;
}

/** After a write: what it changed on the record, said once. */
function appliedLine(c: SecurityCtx, sim: Simulated) {
  const before = c.s.before;
  if (!before || before.uid !== sim.user.id || !c.subject || before.model !== c.subject.model || before.resId !== c.subject.resId) return null;
  c.s.before = null;
  const r = tpl('applied', { text: HTMLSpanElement, close: HTMLButtonElement }).refs;
  r.text.textContent = _t('Applied…');
  void c.assessment?.then((x) => {
    const now = x.verdicts.length ? x.verdicts.map((v) => v.ok) : x.server ?? [];
    const sym = (v: boolean | null | undefined) => (v === true ? '✓' : v === false ? '✗' : '?');
    const changes = MODES.flatMap((m, i) => (before.verdicts[i] !== now[i] ? [`${modeLabel(m)} ${sym(before.verdicts[i])} → ${sym(now[i])}`] : []));
    r.text.replaceChildren(...marks(changes.length ? _t('Applied on %s: %s', `${before.model}${before.resId ? ` #${before.resId}` : ''}`, changes.join(' · '))
      : _t('Applied: access to this record didn\'t change.')));
  });
  r.close.addEventListener('click', () => r.text.parentElement!.remove());
  return r.text.parentElement!;
}
