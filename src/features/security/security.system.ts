// Security tab, view "System": the logged-in session (whoever is simulated above), Become Superuser, beside it (wide) a
// check of what the instance exposes on the web: HTTPS, the session cookie's flags, security headers, the database
// manager (read from its markup: the same in every language), list_db, the version; then the system parameters (secrets
// masked).
// odoo.conf itself is never served over HTTP: it holds admin_passwd and db_password.
import { cookieFlags } from '../../extension/cookies.ts';
import { cached, uncache } from '../../extension/page-cache.ts';
import { exec, execOrThrow } from '../../extension/run-in-tab.ts';
import { N_, _t } from '../../i18n/i18n.ts';
import { pageGo } from '../../injected/navigation.ts';
import { sessionInfo } from '../../odoo/reads.ts';
import { call } from '../../odoo/rpc.ts';
import { fill, section } from '../../ui/cards.ts';
import { copyable, details, empty, odooLink, pre, withCopy } from '../../ui/components.ts';
import { jsonView } from '../../ui/json-view.ts';
import { split } from '../../ui/lists.ts';
import { box, button, filterBar, frag, note, text, title } from '../../ui/parts.ts';
import { pageCompanies, pageProbe } from './security.injected.ts';
import { checkInstance, companyTree, managerState, type UserCompanies } from './security.logic.ts';
import type { SecurityCtx } from './security.state.ts';
import { filterMatrix, matrix, type MxRow } from '../../ui/matrix.ts';
import { facts, findings, marksTable } from './security.ui.ts';
import { confirmAction } from '../../ui/dialog.ts';

const SECRET = /secret|passw|token|api_?key|private_?key/i; // a key-name heuristic: the value still shows when the row opens

export function systemView(body: HTMLElement, c: SecurityCtx) {
  body.append(
    // the session, and beside it (wide) what the instance exposes: the answer of this view in sight at once
    split([built(_t('Session'), (_, s) => session(s))], [built(_t('Server check'), (again) => instanceCheck(c, again))]).root,
    built(_t('System parameters (ir.config_parameter)'), () => params(c.page.origin)),
  );
}

type Section = ReturnType<typeof section>;

/** A section whose body is built at once (each its own wait); `again` builds it anew. */
function built(name: string, build: (again: () => void, s: Section) => Promise<Node>): Node {
  const s = section(name);
  const run = () => fill(s.body, () => build(run, s));
  run();
  return s.root;
}

async function session(s: Section): Promise<Node> {
  const i = await sessionInfo();
  if (i.is_system) { // apart from what only reads: at the end of the section's title line
    const tools = box(button(_t('Become Superuser'), async () => {
      if (await confirmAction(_t('Switch the current session to superuser (bypasses every rule)?'), _t('Become Superuser'))) void exec(pageGo, '/web/become');
    }, 'chip', _t('Odoo\'s built-in /web/become route, base.group_system only')));
    tools.className = 'section-tools';
    s.head.append(tools);
  }
  return frag(
    facts([ // session_info's keys: identifiers, as written
      ['name', `${i.name} (#${i.uid})`], ['login', i.username], ['db', i.db], ['version', i.server_version],
      ['is_admin', i.is_admin], ['is_system', i.is_system],
      ['web.base.url', i['web.base.url']], ['test_mode', !!i.test_mode], // test_mode = odoo.conf test_enable
    ], true),
    title('user_context'), withCopy(jsonView(i.user_context, 1), () => JSON.stringify(i.user_context, null, 2), _t('Copy JSON')),
    await companies(i.user_companies),
  );
}

/** The user's companies (get_session_info → user_companies) as a tree: default ★, on in the page's switcher, and the
 * parents shown only because a child is allowed. */
async function companies(uc: unknown): Promise<Node> {
  const data = uc as UserCompanies | undefined;
  if (!data?.allowed_companies) return frag(title(_t('Companies')), uc == null ? note(_t('Not in the session info.')) : jsonView(uc, 1));
  const on = new Set(await exec(pageCompanies).then((r) => (Array.isArray(r) ? r : []), () => []));
  const rows = companyTree(data).map(({ company: co, depth, allowed }): MxRow => ({
    label: [`${depth ? `${'\u00a0\u00a0\u00a0'.repeat(depth - 1)}└ ` : ''}${co.name}`],
    sub: allowed ? undefined : _t('parent only: the user is not in it'),
    kind: allowed ? undefined : 'off',
    cells: [String(co.id), co.id === data.current_company ? { v: true, title: _t('The user\'s default company') } : { v: 'na', title: _t('Not the default company') },
      allowed && on.has(co.id) ? { v: true, title: _t('On in the page\'s company switcher') } : { v: 'na', title: allowed ? _t('Off in the page\'s company switcher') : _t('The user is not in this company') }],
  }));
  const legend = note(_t('Default: the company the user starts in. On: enabled in the page\'s switcher, read by record rules.'));
  legend.classList.add('legend');
  return frag(title(_t('Companies')), marksTable(_t('Company'), ['ID', _t('Default'), _t('On')], [{ rows }], { numeric: [0] }), legend);
}

/** base.group_system only: said instead of an AccessError. Not cached: edited while debugging. */
async function params(origin: string): Promise<Node> {
  if (!(await sessionInfo()).is_system) return empty(_t('Needs Settings rights (base.group_system).'));
  const rows = await call<{ id: number; key: string; value: string }[]>('ir.config_parameter', 'search_read', [[]], { fields: ['key', 'value'], order: 'key' });
  if (!rows.length) return empty(_t('No parameter.'));
  // a table of texts, the width of the view: the key, the value in a column of its own, the record ↗ (panel.css: a
  // column without a title is narrow)
  const table = matrix(_t('Key'), [_t('Value'), ''], [{
    rows: rows.map((pr): MxRow => {
      const secret = SECRET.test(pr.key);
      return {
        label: [copyable(pr.key)],
        q: `${pr.key} ${secret ? '' : pr.value}`,
        cells: [text(secret ? '••••••' : pr.value || '—', 'mono'), odooLink(origin, `ir.config_parameter/${pr.id}`)], // the full value (a secret too) when the row opens
        detail: () => box(copyable(pr.value, 'mono', _t('Copy the value')), pre(pr.value)),
      };
    }),
  }], -1, true);
  const f = filterBar({ field: { placeholder: _t('Filter parameters'), hint: _t('Key or value'), key: 'security.system' }, count: [N_('%s parameter'), N_('%s parameters'), N_('%s of %s parameters')] });
  const apply = () => f.count(filterMatrix(table, f.input.value), rows.length);
  f.input.addEventListener('input', apply);
  apply();
  return frag(f.bar, f.none, table);
}

async function instanceCheck(c: SecurityCtx, again: () => void): Promise<Node> {
  const [probe, cookie] = await cached('security probe', () => Promise.all([execOrThrow(pageProbe, 'Check failed'), cookieFlags(c.page.url)]));
  const checked = { ...probe, manager: probe.manager && managerState(probe.manager.status, probe.manager.html) };
  return frag(findings(checkInstance(checked, cookie ?? null)),
    details(_t('Raw data'), pre({ ...checked, manager: probe.manager && { ...checked.manager, html: `${probe.manager.html.length} chars` }, cookie })),
    button(_t('Check Again'), () => { uncache('security probe'); again(); }, 'chip'));
}
