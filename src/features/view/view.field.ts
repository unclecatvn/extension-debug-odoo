// View tab, Inspect a field: the question asked most while debugging a screen, "why does this field look like that".
// Who it is; its current state (each modifier with the values its expression read, form views); what each view does to
// it, in the order Odoo applies them (each step links to its line in View inheritance); who can see it
// (the groups it is limited to). Below, the fields of the view, to find and pick one (or pick it on the page).
import { endPick, startPick } from '../pick.ts';
import { exec, isExecError } from '../../extension/run-in-tab.ts';
import { _t } from '../../i18n/i18n.ts';
import { groupsLabel, parseGroups } from '../../odoo/groups.ts';
import type { FieldsGet } from '../../odoo/models.ts';
import { fieldsOf, groupNames } from '../../odoo/reads.ts';
import { fill, part } from '../../ui/sections.ts';
import { WIDE, closePane, masterDetail, paneOf, setPane } from '../../ui/lists.ts';
import { xmlInline } from '../../ui/code-view.ts';
import { copyable, empty, pill } from '../../ui/components.ts';
import { archFields, fieldSteps, moduleOf, type Step } from './arch.logic.ts';
import type { Composition } from './view.data.ts';
import { pagePick, type FormField, type FormFields, type Modifier } from './view.injected.ts';
import { inspect, inspectedField, onInspect, revealLine, followersEnd } from './view.state.ts';
import { FIELDS, filterBar, frag, note, text } from '../../ui/parts.ts';
import { shortName, tpl } from './view.ui.ts';

const MODIFIERS = ['invisible', 'readonly', 'required'] as const;

/** → its Pick on Page button (gone when the view has no form fields to pick). */
export function fieldPart(parent: HTMLElement, model: string, comps: { type: string; promise: Promise<Composition | null> }[], form: Promise<FormFields | null> | null) {
  const p = part(parent, 'field', _t('Inspect a field'));
  const tools = tpl('field-tools', { pick: HTMLButtonElement }).refs;
  p.tools.append(tools.pick.parentElement!);
  tools.pick.addEventListener('click', () => {
    tools.pick.textContent = _t('Picking… (Esc to cancel)');
    startPick('view');
    void exec(pagePick).then((r) => { // not started (an error, or another pick is running): nothing to wait for
      if (isExecError(r) || r === false) { endPick('view'); tools.pick.textContent = _t('Pick on Page'); }
    });
  });
  if (!form) tools.pick.remove(); // the page picker reads form fields

  const loaded = Promise.all([fieldsOf(model).catch(() => ({}) as FieldsGet), form?.catch(() => null) ?? null,
    ...comps.map((c) => c.promise.catch(() => null))]) as Promise<[FieldsGet, FormFields | null, ...(Composition | null)[]]>;

  // the inspection: narrow, over the fields of the view; wide, in a pane beside them (a list and its detail, docs/UI.md),
  // the next field one click or ↑ ↓ away. Drawn again when the width crosses the wide panel's.
  const slot = () => tpl(WIDE.matches ? 'slot' : 'padded-slot', { slot: HTMLDivElement }).refs.slot; // in the pane: the pane's padding
  let holder: HTMLElement;
  let pane: HTMLElement | undefined;
  const show = (field: string) => {
    if (pane && !field) { closePane(pane); return; } // nothing inspected yet: the pane's hint
    const next = slot(); // one holder per inspection: a slower one, drawn later, fills a node no longer shown
    if (pane) setPane(pane, next, field); else holder.replaceWith(next);
    holder = next;
    fill(holder, async () => {
      if (!field) return null; // nothing inspected yet: the list below says it all
      const [fields, formFields, ...composed] = await loaded;
      return inspectionOf(field, fields, formFields && 'fields' in formFields ? formFields.fields : null,
        composed.map((c, i) => ({ type: comps[i]!.type, comp: c })));
    });
  };
  // a field inspected from the list or the filter: this section unfolds to tell its story (narrow: its top in sight, the
  // story being over the list; wide: it shows in the pane beside the row)
  onInspect((f) => {
    if (p.part.open) show(f); else p.open(); // unfolding builds it, with the field
    if (!pane) p.part.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  // the fields of the view, to pick one
  const draw = () => {
    const wide = WIDE.matches;
    holder = slot();
    pane = undefined;
    const listHolder = wide ? p.body : tpl('slot', { slot: HTMLDivElement }).refs.slot; // wide: its bands in the section's body
    if (!wide) { p.body.replaceChildren(holder, listHolder); show(inspectedField()); }
    fill(listHolder, async () => {
      const [fields, formFields, first] = await loaded;
      const nodes = formFields && 'fields' in formFields ? formFields.fields : null;
      const names = nodes ? nodes.map((f) => f.name) : first ? archFields(first.view.arch) : [];
      return fieldList(nodes, [...new Set(names)], fields, wide ? (list) => {
        const md = masterDetail(list, _t('Select a field to see its current state, what each view does to it and who can see it.'));
        pane = paneOf(list);
        show(inspectedField());
        return md;
      } : (list) => list);
    }, 'rows');
  };
  p.lazy(() => { draw(); WIDE.addEventListener('change', draw, { signal: followersEnd() }); }); // last: show and draw are defined by now
  return tools.pick;
}

/** The inspected field: who it is, its current state, what each view does to it, who can see it. */
async function inspectionOf(field: string, fields: FieldsGet, nodes: FormField[] | null, composed: { type: string; comp: Composition | null }[]) {
  const r = tpl('inspection', { id: HTMLDivElement, nowTitle: HTMLElement, now: HTMLDivElement, story: HTMLOListElement, groupsTitle: HTMLElement, groups: HTMLDivElement }).refs;
  const def = fields[field];
  const node = nodes?.find((n) => n.name === field) ?? null;
  r.id.append(copyable(field), ...(def ? [pill(def.type), text(def.string)] : [pill(_t('not a field of this model'), 'med')]),
    ...(def?.relation ? [text(`→ ${def.relation}`)] : []), ...(node?.widget ? [pill(node.widget)] : []));

  // its current state: the modifiers as the webclient evaluates them, on this record
  if (node) {
    const notShown = !node.invisible.value && !node.inDom;
    r.now.append(...MODIFIERS.map((k) => modifierRow(k, node[k], node.vars)));
    if (notShown) r.now.append(note(_t('Not on screen: it is on another notebook page, or a parent (group/page/div) is invisible.')));
  } else {
    r.nowTitle.remove();
    if (nodes) r.now.append(note(_t('Not on this form.')));
  }

  // what each view does to it, in the order Odoo applies them
  const restricts: { who: string; spec: string }[] = [];
  let no = 0;
  const unreadable = composed.some(({ comp }) => comp && !comp.views); // ir.ui.view: Settings only
  if (unreadable) r.story.replaceWith(note(_t('Changes by view need Settings rights (base.group_system).')));
  for (const { type, comp } of composed) {
    if (!comp?.views) continue;
    for (const cv of comp.views) {
      const steps = fieldSteps(cv.arch, field);
      if (!steps.length) continue;
      const v = tpl('story-view', { no: HTMLSpanElement, who: HTMLSpanElement, steps: HTMLUListElement }).refs;
      v.no.textContent = String(++no);
      v.who.append(pill(moduleOf(cv.view.xml_id) ?? '—'), shortName(cv.view.xml_id, cv.view.id), ...(type !== composed[0]!.type ? [pill(type)] : []),
        ...(cv.view.active ? [] : [pill(_t('inactive'))]));
      for (const s of steps) {
        const st = tpl('story-step', { line: HTMLButtonElement, text: HTMLSpanElement }).refs;
        st.line.textContent = `L${s.line}`;
        st.line.addEventListener('click', () => revealLine(type, cv.view.id, s.line));
        st.text.append(...sentence(s));
        v.steps.append(st.line.parentElement!);
        if (s.kind === 'restricts') restricts.push({ who: `${shortName(cv.view.xml_id, cv.view.id)} L${s.line}`, spec: s.detail });
      }
      r.story.append(v.no.closest('li')!);
    }
  }
  if (!unreadable && !no) r.story.replaceWith(note(_t('No view of this screen places or changes it.')));

  // who can see it: the groups on the field itself (Python), and from the views
  const specs = [...(def?.groups ? [def.groups] : []), ...restricts.map((x) => x.spec)];
  const names = await groupNames([...new Set(specs.flatMap((s) => parseGroups(s).map((g) => g.xmlid)))]);
  if (def?.groups) r.groups.append(groupRow(_t('on the field'), def.groups, names));
  for (const x of restricts) r.groups.append(groupRow(x.who, x.spec, names));
  if (unreadable) r.groups.append(note(_t('Needs Settings rights (base.group_system) to see the groups set by the views.')));
  else if (!r.groups.childElementCount) r.groups.append(note(_t('None: every user who sees the view sees it.')));
  return r.id.parentElement!;
}

function modifierRow(name: (typeof MODIFIERS)[number], m: Modifier, vars: Record<string, unknown>) {
  const r = tpl('modifier', { name: HTMLSpanElement, expr: HTMLSpanElement, value: HTMLSpanElement }).refs;
  r.name.replaceWith(pill(name));
  if (m.expr) {
    r.expr.append(xmlInline(m.expr));
    const read = Object.entries(vars).filter(([k]) => new RegExp(`\\b${k}\\b`).test(m.expr!));
    if (read.length) r.expr.append('  ', ...read.map(([k, v]) => pill(`${k} = ${JSON.stringify(v)}`)));
  } else r.expr.textContent = _t('never');
  r.value.replaceWith(m.error ? pill(_t('error: %s', m.error), 'med') : m.value ? pill(_t('yes'), name === 'invisible' ? 'err' : 'info') : pill(_t('no')));
  return r.expr.parentElement!;
}

function groupRow(where: string, spec: string, names: ReadonlyMap<string, string>) {
  const { root, refs } = tpl('story-step', { line: HTMLButtonElement, text: HTMLSpanElement });
  refs.line.replaceWith(pill(where));
  const p = pill(groupsLabel(spec, names), 'info');
  p.classList.add('lock');
  p.title = `groups ${spec}`;
  refs.text.append(p);
  return root;
}

/** A step of the story as a sentence. */
function sentence(s: Step): (Node | string)[] {
  const code = (t: string) => xmlInline(t);
  switch (s.kind) {
    case 'places': return [_t('placed'), ...(s.detail ? [' ', _t('in'), ' ', code(s.detail)] : [])];
    case 'adds': return [_t('added'), ' ', code(s.detail)];
    case 'moves': return [_t('moved'), ' ', code(s.detail)];
    case 'changes': return [_t('attributes changed:'), ' ', code(s.detail)];
    case 'restricts': return [_t('restricted to groups'), ' ', code(s.detail)];
    case 'neighbour': { // "after: team_id, state"
      const [position = '', names = ''] = s.detail.split(': ');
      const where: Record<string, string> = { after: _t('right after it'), before: _t('right before it'), inside: _t('inside it') };
      return [_t('adds'), ' ', code(names), ' ', where[position] ?? position];
    }
    case 'replaces': return [_t('replaced by'), ' ', code(s.detail)];
    case 'removes': return [_t('removed')];
    case 'reads': { // "invisible of field ref"
      const [attrs = '', of = ''] = s.detail.split(' of ');
      return [_t('used in'), ' ', code(attrs), ' ', _t('of'), ' ', code(of)];
    }
  }
}

type FieldFilter = 'hidden' | 'notShown' | 'readonly' | 'required' | 'error';
const FILTERS: Record<FieldFilter, (f: FormField) => boolean> = {
  hidden: (f) => !!f.invisible.value,
  notShown: (f) => !f.invisible.value && !f.inDom,
  readonly: (f) => !!f.readonly.value,
  required: (f) => !!f.required.value,
  error: (f) => !!(f.invisible.error || f.readonly.error || f.required.error),
};

/** The fields of the view (with their state on a form), filterable; a click inspects one. `around`: what holds the list. */
function fieldList(nodes: FormField[] | null, names: string[], fields: FieldsGet, around: (list: HTMLUListElement) => Node) {
  if (!names.length) return empty(_t('No field in this view.'));
  const byName = new Map(nodes?.map((n) => [n.name, n]));
  const items = names.map((name) => {
    const r = tpl('field-row', { row: HTMLLIElement, line: HTMLDivElement, meta: HTMLDivElement }).refs;
    const n = byName.get(name);
    const { label } = tpl('field-label', { label: HTMLSpanElement }).refs;
    label.textContent = fields[name]?.string ?? n?.string ?? '';
    const flag = (m: Modifier | undefined, text: string, kind: 'err' | 'info') => (m?.error ? pill(`${text}?`, 'med') : m?.value ? pill(text, kind) : null);
    r.line.append(copyable(name), ...(n?.widget ? [pill(n.widget)] : []), label,
      ...[flag(n?.invisible, _t('hidden'), 'err'), n && !n.invisible.value && !n.inDom && pill(_t('not shown'), 'med'),
        flag(n?.readonly, 'readonly', 'info'), flag(n?.required, 'required', 'info')].filter((x): x is HTMLSpanElement => !!x));
    if (n) r.meta.textContent = MODIFIERS.filter((k) => n[k].expr).map((k) => `${k}="${n[k].expr}"`).join(' · ');
    r.row.dataset.q = `${name} ${label.textContent} ${n?.widget ?? ''}`.toLowerCase();
    r.row.dataset.name = name;
    r.row.tabIndex = 0;
    r.row.addEventListener('click', (e) => { if (!(e.target as Element).closest('button')) inspect(name); });
    r.row.addEventListener('keydown', (e) => { if (e.key === 'Enter') inspect(name); });
    return r.row;
  });
  const on = new Set<FieldFilter>();
  const chips = nodes ? [...tpl('field-filters').root.querySelectorAll<HTMLButtonElement>('[data-filter]')] : []; // states: form views only
  // Enter inspects: the row named exactly as typed, else the first one left, else the text itself (any field of the model)
  const enter = (q: string) => {
    const typed = q.trim();
    if (!typed) return;
    const shown = items.filter((li) => !li.hidden);
    const row = shown.find((li) => li.dataset.name!.toLowerCase() === typed.toLowerCase()) ?? shown[0];
    inspect(row ? row.dataset.name! : typed);
  };
  const search = filterBar({ field: { placeholder: _t('Filter fields'), hint: _t('Name, label or widget. Enter inspects the field.'), key: 'view.fields', onEnter: enter },
    items, count: FIELDS, chips, on, keep: (li) => {
      const n = byName.get(li.dataset.name!);
      return !on.size || (!!n && [...on].every((k) => FILTERS[k](n)));
    } });
  // the inspected field's row is the current one, now and after each inspect
  const mark = (field: string) => { for (const li of items) { if (li.dataset.name === field) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current'); } };
  mark(inspectedField());
  onInspect(mark);
  const { list } = tpl('list', { list: HTMLUListElement }).refs;
  list.append(...items);
  return frag(search.bar, search.none, around(list));
}

