import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GROUPS, MENUS, actionDomain, actionPath, availableMenus, byGroup } from '../../../../src/features/menus/menus.logic.ts';

test('every menu opens an action named by its xmlid, once', () => {
  for (const m of MENUS) assert.match(m.action, /^[a-z_]+\.[a-z_]+$/, m.label);
  assert.equal(new Set(MENUS.map((m) => m.action)).size, MENUS.length);
  assert.equal(new Set(MENUS.map((m) => m.label)).size, MENUS.length);
});

test('actionPath, actionDomain', () => {
  assert.equal(actionPath('base.action_rule'), 'action-base.action_rule');
  const menus = [{ label: 'Rules', action: 'base.action_rule', model: 'ir.rule', group: 'security', icon: 'lock' },
    { label: 'Views', action: 'base.action_ui_view', model: 'ir.ui.view', group: 'ui', icon: 'view' },
    { label: 'Templates', action: 'mail.action_tmpl', model: 'mail.template', group: 'automation', icon: 'mail' }] as const;
  assert.deepEqual(actionDomain(menus), [['module', 'in', ['base', 'mail']], ['name', 'in', ['action_rule', 'action_ui_view', 'action_tmpl']]]);
  // without the mail module its menu goes; an xmlid of the same name in another module is not the action
  const rows = [{ module: 'base', name: 'action_ui_view' }, { module: 'base', name: 'action_rule' }, { module: 'base', name: 'action_tmpl' }];
  assert.deepEqual(availableMenus(menus, rows).map((m) => m.label), ['Rules', 'Views'], "in the menus' order");
  assert.deepEqual(availableMenus(menus, []), []);
});

test('Record Rules until 19, Access Rights (ir.access) on 20: each shows where its action exists', () => {
  const on = (names: string[]) => availableMenus(MENUS, names.map((name) => ({ module: 'base', name }))).map((m) => m.model);
  assert.deepEqual(on(['action_rule']), ['ir.rule']);
  assert.deepEqual(on(['ir_access_action']), ['ir.access']);
});

test('every menu is in a group, with an icon panel.css draws (check:ui cannot see a name held in data)', () => {
  const css = readFileSync(new URL('../../../../src/ui/panel.css', import.meta.url), 'utf8');
  const groups = new Set(GROUPS.map((g) => g.id));
  for (const m of MENUS) {
    assert.ok(groups.has(m.group), m.label);
    assert.ok(css.includes(`[data-icon=${m.icon}]`), `${m.label}: icon ${m.icon}`);
  }
  for (const g of GROUPS) assert.ok(MENUS.some((m) => m.group === g.id), `${g.title}: no menu`);
});

test('byGroup: the groups in their order, the menus in theirs, an empty group left out', () => {
  const all = byGroup(MENUS);
  assert.deepEqual(all.map((g) => g.id), GROUPS.map((g) => g.id));
  assert.equal(all.flatMap((g) => g.menus).length, MENUS.length);
  assert.deepEqual(all[0]!.menus.map((m) => m.model), ['ir.model', 'ir.model.fields', 'ir.model.data']);
  const noSecurity = byGroup(MENUS.filter((m) => m.group !== 'security'));
  assert.deepEqual(noSecurity.map((g) => g.id), ['data', 'ui', 'automation']);
});
