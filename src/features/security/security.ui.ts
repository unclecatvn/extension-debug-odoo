// Security tab: the pieces its views share. Markup: security.tpl.html. Every table is a matrix(): one symbol language
// everywhere: ✓ allowed / matches, ✗ refused / no match, · does not apply, ? unknown; +✓ what a tried group adds.
import { N_, plural, translateDom, _t } from '../../i18n/i18n.ts';
import type { OdooAdapter } from '../../odoo/adapter.ts';
import { MODES, type Mode } from '../../odoo/models.ts';
import { avatar, errBox, marks, pill, type PillKind } from '../../ui/components.ts';
import { domainView, pyCode } from '../../ui/domain.ts';
import { templates } from '../../ui/template.ts';
import { matrix, symbol, type MxSection } from '../../ui/matrix.ts';
import { asidePane } from '../../ui/lists.ts';
import { section } from '../../ui/sections.ts';
import { tip } from '../../ui/tooltip.ts';
import { keyGroups, searchUsers } from './security.data.ts';
import { shortError, type Finding, type Level } from './security.logic.ts';
import html from './security.tpl.html';
import { facts as factList, frag } from '../../ui/parts.ts';
import { searchField, type SearchField } from '../../ui/search.ts';
import type { Person } from './security.state.ts';

export const tpl = templates(html, translateDom);

const MODE_LABEL: Record<Mode, string> = { read: N_('Read'), write: N_('Write'), create: N_('Create'), unlink: N_('Delete') };
export const modeLabel = (m: Mode) => _t(MODE_LABEL[m]);
export const modeHeads = () => MODES.map(modeLabel);

const LEVEL: Record<Level, string> = { high: N_('High'), med: N_('Medium'), low: N_('Low'), info: N_('Info') };

export function findings(list: readonly Finding[]): HTMLElement {
  if (!list.length) return tpl('okline').root;
  const { list: ul } = tpl('findings', { list: HTMLUListElement }).refs;
  for (const f of list) {
    const r = tpl('finding', { item: HTMLLIElement, pill: HTMLSpanElement, text: HTMLSpanElement }).refs;
    r.item.classList.add(f.level);
    r.pill.replaceWith(pill(_t(LEVEL[f.level]), f.level as PillKind));
    r.text.textContent = f.msg;
    ul.append(r.item);
  }
  return ul;
}

/** Shows an error in `out` (a refused write: Access Rights needed). */
export const errBoxTo = (out: HTMLElement, e: unknown) => out.replaceChildren(errBox(e));

const MARK_TIP = {
  has: N_('Has this group: set on the user'),
  implied: N_('Has this group through another one (implied)'),
  no: N_('Doesn\'t have this group'),
  tried: N_('Being tried: simulated, nothing written'),
} as const;

/** A membership mark: ● has it, ◐ through another group, ○ hasn't, + being tried; its meaning on hover (`text`:
 * a more precise one). */
export function mark(kind: 'has' | 'implied' | 'no' | 'tried', text = ''): HTMLSpanElement {
  const { mark: m } = tpl('mark', { mark: HTMLSpanElement }).refs;
  m.append(...marks({ has: '●', implied: '◐', no: '○', tried: '+' }[kind]));
  m.classList.add(kind);
  return tip(m, text || _t(MARK_TIP[kind]));
}

/** A rule opened: its domain as written, as evaluated for the user, why it couldn't be checked. */
export function domainDetail(domain: string, ev: { domain: unknown } | { error: string } | undefined, why?: string): Node {
  const d = tpl('rule-detail', { box: HTMLDivElement, domain: HTMLElement, evRow: HTMLDivElement, evaluated: HTMLElement, note: HTMLDivElement }).refs;
  d.domain.replaceWith(pyCode(domain));
  if (ev && 'domain' in ev) d.evaluated.replaceWith(domainView(ev.domain));
  else d.evRow.remove();
  const text = why ? _t(why) : ev && 'error' in ev ? _t('cannot evaluate: %s', shortError(_t(ev.error))) : '';
  if (text) d.note.textContent = text;
  else d.note.remove();
  return d.box;
}

/** A table of marks (matrix.ts) on the tracks every table of the tab shares (panel.css, .tracks): its name column 360px,
 * a mark 58px, 96px when `people` name the columns. Wide, the tables of a view line up, and filtering or folding moves
 * no column. */
export function marksTable(first: string, heads: readonly string[], sections: readonly MxSection[],
  o: { focus?: number; pane?: HTMLElement; numeric?: readonly number[]; people?: boolean } = {}): HTMLTableElement {
  const t = matrix(first, heads, sections, o.focus ?? -1, false, o.pane, o.numeric);
  t.classList.add('tracks');
  if (o.people) t.style.setProperty('--mx-c', '96px');
  return t;
}

/** Beside a view's table of rules (Record, This model): a section Rule at the end of the aside (split()) where a rule of
 * the table opens (its name and whom it applies to, over its domain); open from the start, the row marked `open` (Record:
 * the rule that refuses the record), else the first of the user's. None without a rule (ACLs only). */
export function rulePane(secs: readonly MxSection[], sides: { main: HTMLElement; inner: HTMLElement }) {
  const rules = secs.flatMap((s) => s.rows).filter((r) => r.detail);
  if (!rules.length) return undefined;
  const pane = asidePane(sides.main, _t('Pick a rule to see its domain.'));
  sides.inner.append(section(_t('Rule'), [pane]).root);
  const mine = rules.filter((r) => r.kind !== 'off');
  const first = rules.find((r) => r.open) ?? mine[0];
  if (first) first.open = 'default';
  for (const r of rules) {
    const domain = r.detail!;
    r.detail = async () => {
      const h = tpl('group-head', { box: HTMLDivElement, name: HTMLHeadingElement, meta: HTMLDivElement, comment: HTMLDivElement, status: HTMLDivElement, actions: HTMLDivElement }).refs;
      h.name.textContent = String(r.label[0]);
      h.comment.textContent = r.sub ?? '';
      for (const unused of [h.meta, h.status, h.actions]) unused.remove();
      return frag(h.box, await domain());
    };
  }
  return pane;
}

/** Key / value lines, each value as its type reads best: a boolean as ✓ / ✗, a number or identifier in code font.
 * `codeKeys`: the keys are identifiers (session_info's): as written, in the code font. */
export function facts(entries: [string, unknown][], codeKeys = false): HTMLElement {
  const { list, fact } = factList(codeKeys ? 'value-facts' : '');
  for (const [k, v] of entries) {
    if (typeof v === 'boolean') fact(k, symbol(v));
    else if (v instanceof Node) fact(k, v);
    else fact(k, v == null || v === '' ? '—' : String(v)).classList.add('mono');
  }
  return list;
}

// ---------- users ----------

/** A user as the pickers list them (Person): portal or public from their groups. */
function person(u: Awaited<ReturnType<typeof searchUsers>>[number], groupsField: string, publicId: number | undefined): Person {
  const groups = (u[groupsField] as number[] | undefined) ?? [];
  return { id: u.id, name: u.name, login: u.login, active: u.active, groups: groups.length,
    kind: u.share ? (publicId != null && groups.includes(publicId) ? 'public' : 'portal') : '' };
}

/** What a person is, as pills: portal or public, archived. */
export const personTags = (p: { kind: Person['kind']; active: boolean }) => [
  p.kind && pill(p.kind === 'public' ? _t('public') : _t('portal')),
  !p.active && pill(_t('archived'), 'med'),
].filter((x): x is HTMLSpanElement => !!x);

/**
 * A user search for a popover (ui/search.ts, an inline pick): typing searches res.users on the server (name or login,
 * 20 matches, archived too while `archived.value`); before typing, `recent()` under "Recent". User #`hide` is in
 * neither (Compare with: the user simulated). A line: initials, the name, portal / archived, login · #id, the groups.
 * ↑ ↓ Enter or a click picks one; Esc on it empty closes the popover.
 */
export function userSearch(a: OdooAdapter, archived: { readonly value: boolean }, placeholder: string,
  recent: () => readonly Person[], onPick: (p: Person) => void, hide: number | null): SearchField {
  return searchField<Person>({
    kind: 'pick', placeholder, hint: _t('Name or login'), server: true, inline: true, escapes: true,
    initial: { label: _t('Recent'), items: () => recent().filter((p) => p.id !== hide) },
    source: async (q) => {
      const [users, keys] = await Promise.all([searchUsers(q, archived.value, a), keyGroups()]);
      return users.filter((u) => u.id !== hide).map((u) => person(u, a.users.allGroupsField, keys.get('base.group_public')));
    },
    show: (p) => ({ name: p.name, meta: `${p.login} · #${p.id}`, names: [p.name, p.login], lead: avatar(p.name), tags: personTags(p),
      end: plural(p.groups, N_('%s group'), N_('%s groups')) }),
    onPick,
  });
}

/** Logs in as `login` in an incognito window (its own cookies: your session here stays), on Odoo's login page with
 * their login filled in, back to `url` after; the password (2FA too) is typed there. Through /web/session/logout: an
 * incognito window still logged in as someone else would skip the login page. → an icon button (↗) named for it. */
export function loginAs(name: string, login: string, db: string, url: string, out: HTMLElement): HTMLButtonElement {
  const { origin, pathname, search, hash } = new URL(url);
  const target = `/web/login?${new URLSearchParams({ db, login, redirect: pathname + search + hash })}`;
  const { button: b } = tpl('ctx-icon', { button: HTMLButtonElement }).refs;
  b.dataset.icon = 'external';
  tip(b, _t('Log in as %s in an incognito window', name));
  b.addEventListener('click', () => {
    chrome.windows.create({ incognito: true, url: `${origin}/web/session/logout?redirect=${encodeURIComponent(target)}` })
      .catch((e: unknown) => out.replaceChildren(errBox(e)));
  });
  return b;
}
