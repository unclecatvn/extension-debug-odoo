// Security tab, view "This model": the model's access table as Odoo configures it, a section each. ACLs (group ×
// operation, the user's — and the user compared's — mark before the group: has it or not), record rules (who they apply
// to, on which operations; a rule opens its domain), _inherits parents; beside them (wide; under them when narrow) an
// audit of risky configuration, the rule opened (while the aside is beside the tables: the user's first rule from the
// start; else a rule opens under its row) and the fields restricted to groups (visible or hidden for each user). ACLs
// and rules need Access Rights (base.group_erp_manager); fields don't.
import { _t } from '../../i18n/i18n.ts';
import { groupsLabel, parseGroups } from '../../odoo/groups.ts';
import { MODES } from '../../odoo/models.ts';
import { groupIds, groupNames } from '../../odoo/reads.ts';
import { fill, section } from '../../ui/sections.ts';
import { copyable } from '../../ui/components.ts';
import { besideMain, split, whenAsideFlips } from '../../ui/lists.ts';
import { frag, note } from '../../ui/parts.ts';
import { groupGraph, keyGroups, type Simulated } from './security.data.ts';
import { auditModel, groupsSpecAllows, type Rule } from './security.logic.ts';
import type { SecurityCtx } from './security.state.ts';
import type { MxRow, MxSection } from '../../ui/matrix.ts';
import { domainDetail, findings, mark, marksTable, modeHeads, rulePane } from './security.ui.ts';

/** Drawn for the aside beside the tables or not (read on the split before it is filled, and drawn again whenever that
 * changes): a rule opens there, else under its row. */
export function modelView(body: HTMLElement, c: SecurityCtx) {
  const sides = split([], []);
  body.append(sides.root);
  const beside = besideMain(sides);
  whenAsideFlips(sides, body, beside, () => { body.replaceChildren(); modelView(body, c); });
  fill(sides.main, async () => { // the main's sections returned, the aside's put in it
    const [sim, other, sec, x, graph, keys] = await Promise.all([c.sim, c.other, c.sec!, c.assessment!, groupGraph(c.a), keyGroups()]);
    const users = [sim, ...(other ? [other] : [])];
    // a user's relation to the row's group, as Record shows it: a mark before its name (none for every user)
    const marks = (groups: number[], global: boolean) => (global ? [] : users.map((u) => (groups.some((g) => u.groupIds.has(g))
      ? mark('has', _t('%s has this group', u.user.name)) : mark('no', _t('%s doesn\'t have this group', u.user.name)))));
    const main: Node[] = [];

    if (!sec.acls || !sec.rules) main.push(note(_t('Reading the ACLs and record rules needs Access Rights (base.group_erp_manager).')));
    else {
      main.push(section(_t('Access rights (ACL)'), [sec.acls.length ? marksTable(_t('Group'), modeHeads(), [{
        rows: sec.acls.map((a): MxRow => ({
          marks: marks(a.group_id ? [a.group_id[0]] : [], !a.group_id),
          label: [a.group_id ? a.group_id[1] : _t('every user')],
          sub: a.name,
          cells: MODES.map((m) => (a[`perm_${m}`] ? { v: true, title: _t('This ACL grants it') } : { v: 'na' as const, title: _t('This ACL doesn\'t grant it') })),
          kind: !a.group_id || sim.groupIds.has(a.group_id[0]) ? undefined : 'off',
        })),
      }]) : note(_t('No ACL: only the superuser can access this model.'))]).root);

      const ruleRow = (r: Rule): MxRow => ({
        marks: marks(r.groups, r.global),
        label: [r.name],
        sub: r.via ? _t('of %s, through %s', r.via.model, r.via.link) : r.global ? _t('global: every user') : r.groups.map((g) => graph.name(g)).join(', '),
        cells: MODES.map((m) => (r[`perm_${m}`] ? { v: true, title: _t('The rule covers this operation') } : { v: 'na' as const, title: _t('The rule doesn\'t cover this operation') })),
        kind: r.global || r.groups.some((g) => sim.groupIds.has(g)) ? undefined : 'off',
        detail: () => domainDetail(r.domain_force || '[]', x.evaluated.get(r.id), x.notes.get(r.id)),
      });
      // the answer of this view first in the aside: what looks risky; then the rule opened
      sides.inner.append(section(_t('Configuration check'), [findings(auditModel(sec.fields, sec.acls, sec.rules.filter((r) => !r.via), new Map([...keys].map(([xmlid, id]) => [id, xmlid]))))]).root);
      const rules: MxSection[] = [{ rows: sec.rules.map(ruleRow) }];
      const pane = beside ? rulePane(rules, sides) : undefined;
      const legend = note(`${_t('✓ the rule applies to this operation · ● the user has one of its groups · ○ not. Click a rule for its domain.')}${
        other ? ` ${_t('Marks: %s, then %s.', sim.user.name, other.user.name)}` : ''}`);
      legend.classList.add('legend');
      main.push(section(_t('Record rules'), [
        sec.rules.length ? marksTable(_t('Rule'), modeHeads(), rules, { pane }) : note(_t('This model has no record rule.')),
        ...sec.parents.map((p) => note(p.counted ? _t('Rules of %s (through %s) count as one more global rule.', p.model, p.link)
          : _t('Rules of %s are not counted: %s is not stored (Odoo %s).', p.model, p.link, c.a.major))),
        legend,
      ]).root);
    }
    sides.inner.append(section(_t('Fields restricted to groups'), [await fieldsTable(sec.fields, users)]).root);
    return frag(...main);
  }, 'rows');
}

/** The fields with groups="…", visible or hidden for each user (has_groups' rule on the simulated groups). */
async function fieldsTable(fields: Record<string, { string: string; groups?: string }>, users: Simulated[]): Promise<Node> {
  const restricted = Object.entries(fields).filter(([, f]) => f.groups).sort(([a], [b]) => a.localeCompare(b));
  if (!restricted.length) return note(_t('No field is restricted to groups.'));
  const xmlids = [...new Set(restricted.flatMap(([, f]) => parseGroups(f.groups!).map((g) => g.xmlid)))];
  const [ids, names] = await Promise.all([groupIds(xmlids), groupNames(xmlids)]);
  const idOf = new Map(xmlids.map((x, i) => [x, ids[i]]));
  const sees = (u: Simulated, spec: string) => groupsSpecAllows(spec, (xmlid) => { const id = idOf.get(xmlid); return id != null && u.groupIds.has(id); });
  return marksTable(_t('Field'), users.map((u) => u.user.name), [{
    rows: restricted.map(([name, f]): MxRow => ({
      label: [copyable(name)],
      sub: `${f.string} · ${groupsLabel(f.groups!, names)}`,
      cells: users.map((u) => ({ v: sees(u, f.groups!), title: sees(u, f.groups!) ? _t('%s sees this field', u.user.name) : _t('Hidden from %s', u.user.name) })),
    })),
  }], { people: true });
}
