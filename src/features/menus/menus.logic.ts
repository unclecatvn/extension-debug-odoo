// Pure part of the Menus tab (no chrome.*, no DOM): unit-tested.
import { N_ } from '../../i18n/i18n.ts';

/** What a developer looks for, the screens of each kind together (the Menus tab's columns, wide). */
export type MenuGroup = 'data' | 'ui' | 'security' | 'automation';

export interface TechMenu { label: string; action: string; model: string; group: MenuGroup; icon: string }

/** The groups' titles, in the order the tab shows them. */
export const GROUPS: readonly { id: MenuGroup; title: string }[] = [
  { id: 'data', title: N_('Database Structure') }, // Odoo's word (Settings › Technical)
  { id: 'ui', title: N_('Views and actions') },
  { id: 'security', title: N_('Security') },
  { id: 'automation', title: N_('Automation and settings') },
];

/** The technical screens of OCA's developer_menu, in its order: its label, the action it opens (xmlid), that action's
 *  model; the group it is shown in and its icon (one of panel.css's [data-icon]). */
export const MENUS: readonly TechMenu[] = [
  { label: N_('Models'), action: 'base.action_model_model', model: 'ir.model', group: 'data', icon: 'database' },
  { label: N_('Fields'), action: 'base.action_model_fields', model: 'ir.model.fields', group: 'data', icon: 'field' },
  { label: N_('Record Rules'), action: 'base.action_rule', model: 'ir.rule', group: 'security', icon: 'security' },
  { label: N_('Access Rights'), action: 'base.ir_access_action', model: 'ir.access', group: 'security', icon: 'lock' }, // 20: ir.access replaces ir.model.access and ir.rule
  { label: N_('Views'), action: 'base.action_ui_view', model: 'ir.ui.view', group: 'ui', icon: 'view' },
  { label: N_('Menus'), action: 'base.grant_menu_access', model: 'ir.ui.menu', group: 'ui', icon: 'menus' },
  { label: N_('Model Data'), action: 'base.action_model_data', model: 'ir.model.data', group: 'data', icon: 'tag' },
  { label: N_('Crons'), action: 'base.ir_cron_act', model: 'ir.cron', group: 'automation', icon: 'cron' },
  { label: N_('Actions Window'), action: 'base.ir_action_window', model: 'ir.actions.act_window', group: 'ui', icon: 'window' },
  { label: N_('Actions Server'), action: 'base.action_server_action', model: 'ir.actions.server', group: 'ui', icon: 'server' },
  { label: N_('Reports'), action: 'base.ir_action_report', model: 'ir.actions.report', group: 'ui', icon: 'printer' },
  { label: N_('Parameters'), action: 'base.ir_config_list_action', model: 'ir.config_parameter', group: 'automation', icon: 'sliders' },
  { label: N_('Sequences'), action: 'base.ir_sequence_form', model: 'ir.sequence', group: 'automation', icon: 'hash' },
  { label: N_('Mail Templates'), action: 'mail.action_email_template_tree_all', model: 'mail.template', group: 'automation', icon: 'mail' },
];

/** /odoo/<path> of an action, by xmlid. */
export const actionPath = (xmlid: string) => `action-${xmlid}`;

/** ir.model.data domain finding the actions of `menus` (and any other module's xmlid of the same name: availableMenus() sorts them out). */
export function actionDomain(menus: readonly TechMenu[]): [string, string, string[]][] {
  const ids = menus.map((m) => m.action.split('.') as [string, string]);
  return [['module', 'in', [...new Set(ids.map(([module]) => module))]], ['name', 'in', ids.map(([, name]) => name)]];
}

/** The `menus` whose action is among `rows` (ir.model.data: module, name): Mail Templates goes without the mail module. */
export function availableMenus<M extends TechMenu>(menus: readonly M[], rows: readonly { module: string; name: string }[]): M[] {
  const known = new Set(rows.map((r) => `${r.module}.${r.name}`));
  return menus.filter((m) => known.has(m.action));
}

/** `menus` by group, in GROUPS' order and the menus' own within each; a group with none left (Mail Templates without mail) is not listed. */
export function byGroup<M extends TechMenu>(menus: readonly M[]): { id: MenuGroup; title: string; menus: M[] }[] {
  return GROUPS.map((g) => ({ ...g, menus: menus.filter((m) => m.group === g.id) })).filter((g) => g.menus.length);
}
