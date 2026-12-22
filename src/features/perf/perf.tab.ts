// Perf tab: Odoo's own profiler (ir.profile), read back per request.
//   Recorder   on / off for this session, what it collects (SQL; Python stacks; QWeb), until when the database allows it
//              (Odoo's "enable profiling" wizard when it doesn't)
//   A call     handed by the RPC tab ("Profile"): sent again with the profiler on just for it, its profile opened
//   Requests   of the session recording (or another one, or all), the panel's own left out; the one opened beside them
//              (perf.request.ts): totals, the lines sending queries, N+1 suspects, the slowest, against a baseline
//   Clean up   delete the profiles of the session shown, yours, or all
// What the tab is and how to read its list sits behind the recorder's "?" (tabHelp), not in its flow: the flow keeps the
// three steps while nothing is profiled, and a short line where one is needed.
// perf.data.ts reads and writes, perf.logic.ts is pure. Settings rights (base.group_system). 18.0 / 19.0: the CPU column
// and speedscope (odoo/adapter.ts → profiler).
import type { Json } from '../../contracts/json.ts';
import { exec, isExecError } from '../../extension/run-in-tab.ts';
import { N_, plural, _t } from '../../i18n/i18n.ts';
import type { PageState } from '../../injected/page-state.ts';
import type { OdooContext } from '../../odoo/detect.ts';
import { sessionInfo } from '../../odoo/reads.ts';
import { fill } from '../../ui/sections.ts';
import { errBox, marks, pill } from '../../ui/components.ts';
import { filterMatrix, matrix, type MxRow } from '../../ui/matrix.ts';
import { box, button, facts, filterBar, frag, note, row, text, title, viewShell } from '../../ui/parts.ts';
import { helpButton, popoverButton } from '../../ui/menu.ts';
import { takeCallToProfile, type CallToProfile } from '../handoff.ts';
import type { TabModule } from '../registry.ts';
import {
  allowProfiling, deleteProfiles, NotAllowedError, enabledUntil, PROFILE_LIMIT, profileCall, profileIdsOf, profilingState, readProfiles, readSessions, setProfiling, type Collector,
} from './perf.data.ts';
import { pageGet } from './perf.injected.ts';
import { groupProfiles, isAsset, isOwnRequest, isSessionOf, ms, requestName, sessionLabel, type ProfileRow } from './perf.logic.ts';
import { MANY_SQL, nameNodes, requestDetail, type RequestEnv } from './perf.request.ts';
import { collectors, forgetAll, keepCollectors, stateOf, type PerfState } from './perf.state.ts';
import { select, tpl } from './perf.ui.ts';
import { confirmAction } from '../../ui/dialog.ts';
import { setHint, tablePane } from '../../ui/lists.ts';

export const perfTab: TabModule = {
  render(section, page, odoo) {
    const s = stateOf(page.origin);
    const handed = takeCallToProfile();
    const draw = (call: CallToProfile | null = null) => {
      const shell = viewShell([]); // no views: the recorder first
      section.replaceChildren(shell.root);
      fill(shell.body, () => build(page, odoo, s, call, () => draw()), 'rows');
    };
    draw(handed);
  },
  reset: forgetAll,
};

async function build(page: PageState, odoo: OdooContext, s: PerfState, handed: CallToProfile | null, redraw: () => void): Promise<Node> {
  const info = await sessionInfo();
  if (!info.is_system) return note(_t('The Perf tab needs Settings rights (base.group_system) to read ir.profile.'));
  const a = odoo.adapter;
  const [recording, until] = await Promise.all([profilingState(), enabledUntil(a).catch(() => null)]);
  const out = frag();
  const rec = recorder(recording, until, redraw);
  out.append(rec.root);

  if (handed) {
    const slot = box();
    out.append(slot);
    await profileHanded(handed, s, slot, redraw);
  } else if (s.profiled) { // profiled after allowing profiling, the tab drawn again: what came of it
    out.append(profiledLine(s.profiled.label, s.profiled.text));
    s.profiled = null;
  }

  // ---------- which session ----------
  const sessions = await readSessions(a).catch(() => []);
  const today = new Date().toISOString().slice(0, 10);
  const mine = sessions.filter((x) => isSessionOf(x.session, info.name));
  rec.howto.hidden = !!recording || sessions.length > 0; // nothing profiled yet: what this is and how to go about it
  const chosen = s.session === 'all' ? 'all'
    : s.session && sessions.some((x) => x.session === s.session) ? s.session
      : recording ?? mine[0]?.session ?? sessions[0]?.session ?? null;
  const options: [string, string][] = sessions.map((x) => [x.session,
    `${x.session === recording ? '● ' : ''}${sessionLabel(x.session, today)} · ${x.session.split(' ').slice(2).join(' ')} (${x.count})`]);
  if (recording && !sessions.some((x) => x.session === recording)) options.unshift([recording, `● ${sessionLabel(recording, today)} (0)`]);
  options.push(['all', _t('Every session')]);

  const loaded = chosen ? await readProfiles(a, chosen === 'all' ? null : chosen) : [];
  const read = loaded.filter((r) => !isOwnRequest(r.name));
  // the slowest first; static files (scripts, images…: nothing to optimise in a module) only when asked
  const assets = read.filter((r) => isAsset(r.name)).length;
  const rows = (s.assets ? read : read.filter((r) => !isAsset(r.name))).sort((x, y) => y.duration - x.duration);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const env: RequestEnv = { s, a, origin: page.origin, allowed: !!until, rows: byId, rerender: redraw };

  // the filters, then which session (one at a time), then reading them again
  const again = button('', redraw, 'chip', _t('Read the profiles again'));
  again.classList.add('reload'); // an icon alone (panel.css)
  again.dataset.icon = 'refresh';
  const grouped = button(_t('Group by method'), () => { s.grouped = !s.grouped; redraw(); }, 'chip',
    _t('Group requests by model and method, or by route when there is none'));
  grouped.setAttribute('aria-pressed', String(s.grouped));
  const toggle = assets ? button(_t('Static files (%s)', assets), () => { s.assets = !s.assets; redraw(); }, 'chip', _t('Scripts, images, manifest…: nothing to optimise in a module')) : null;
  toggle?.setAttribute('aria-pressed', String(s.assets));
  const f = filterBar({ field: { placeholder: _t('Filter requests'), hint: _t('Route, model, method or id'), key: 'perf.requests' },
    count: [N_('%s request'), N_('%s requests'), N_('%s of %s requests')], chips: [grouped, ...(toggle ? [toggle] : [])],
    oneOf: options.length > 1 ? select(options, chosen ?? 'all', (v) => { s.session = v; s.selected = null; s.group = null; redraw(); }, _t('Profile session')) : null,
    actions: [again] });

  if (!rows.length) {
    // nothing profiled at all: the recorder's steps are the empty state, with nothing to filter or to delete
    if (recording || sessions.length) out.append(f.bar, note(recording ? _t('Recording: do the slow action on the Odoo page, then ⟳.') : _t('No request in this session.')));
    return frag(out, sessions.length ? cleanup(chosen, info.name, rows, s, redraw) : null);
  }

  // ---------- the requests, the one opened beside them ----------
  const md = tablePane(_t('Click a request to see where its time goes.'));
  const cpu = rows.some((r) => r.cpu_duration !== undefined);
  const tableRows = (requests: readonly ProfileRow[]): MxRow[] => requests.map((r) => ({
    id: String(r.id),
    label: [...(s.baseline === r.id ? [pill(_t('baseline'), 'accent')] : []), ...nameNodes(r.name)],
    sub: [`#${r.id}`, r.create_date ? r.create_date.slice(11, 19) : '', chosen === 'all' ? r.session : ''].filter(Boolean).join(' · '),
    q: `${r.name} ${r.id}`,
    cells: [r.duration >= 0.3 ? pill(ms(r.duration), r.duration >= 1 ? 'err' : 'med') : ms(r.duration), // slow: ≥ 300 ms, very: ≥ 1 s
      r.sql_count > MANY_SQL ? pill(String(r.sql_count), 'err') : String(r.sql_count),
      ...(cpu ? [ms(r.cpu_duration)] : [])],
    open: r.id === s.selected,
    detail: () => { s.selected = r.id; return requestDetail(r, env); },
    choose: (on) => { if (!on) s.selected = null; }, // Back to the list: nothing is opened any more
  }));
  const heads = [_t('Time'), 'SQL', ...(cpu ? ['CPU'] : [])]; // the sort first, then what explains it
  const numeric = heads.map((_, i) => i); // all of them: durations and counts
  const requests = (list: readonly ProfileRow[], pane?: HTMLElement) => {
    const table = matrix(_t('Request'), heads, [{ rows: tableRows(list) }], -1, false, pane, numeric);
    table.classList.add('perf-reqs'); // its own paddings, wrapping and emphasis (panel.css)
    return table;
  };
  if (s.grouped) {
    const apply = () => {
      const q = f.input.value.trim().toLowerCase();
      const matches = rows.filter((r) => `${r.name} ${r.id}`.toLowerCase().includes(q));
      const groups = groupProfiles(matches);
      f.count(matches.length, rows.length); // the requests, grouped or not
      setHint(md.pane, note(_t('Open a group, then one of its requests.')));
      const table = matrix(_t('Method / route'), [_t('Calls'), _t('Sum of times'), _t('Median'), 'SQL'], [{ rows: groups.map((g): MxRow => ({
        id: g.key,
        ...groupLabel(g.name),
        cells: [String(g.count), ms(g.duration), ms(g.median), String(g.sql)],
        open: s.group === g.key || (s.group === null && g.rows.some((r) => r.id === s.selected)),
        choose: (on) => { if (!on) { s.group = null; s.selected = null; } },
        detail: () => {
          s.group = g.key;
          return box(row(...nameNodes(g.name), text(plural(g.count, N_('%s request'), N_('%s requests')), 'muted')), requests(g.rows));
        },
      })) }], -1, false, md.pane, [0, 1, 2, 3]);
      table.classList.add('perf-groups');
      md.list.replaceChildren(table);
    };
    f.input.addEventListener('input', apply);
    apply();
  } else {
    const table = requests(rows, md.pane);
    md.list.append(table);
    const apply = () => f.count(filterMatrix(table, f.input.value), rows.length);
    f.input.addEventListener('input', apply);
    apply();
  }
  out.append(f.bar, f.none, md.root);
  if (loaded.length >= PROFILE_LIMIT) out.append(note(_t('Only the latest %s profiles are read.', PROFILE_LIMIT))); // older ones are left out of the list and its sums
  return frag(out, cleanup(chosen, info.name, rows, s, redraw));
}

/** Five aggregate columns leave little room beside the page: keep the model below the method, not competing for it. */
function groupLabel(name: string): Pick<MxRow, 'label' | 'sub'> {
  const n = requestName(name);
  return 'method' in n ? { label: nameNodes(name).slice(0, 1), sub: n.model } : { label: nameNodes(name) };
}

/** How to profile, step by step: the empty state, and the tab's help. */
const STEPS = [N_('Press Start Profiling.'), N_('Do the slow action on the Odoo page: open the record, save, confirm…'),
  N_('Come back and press ⟳: the slowest request is on top. Open it to see why.')];
function steps(): HTMLOListElement {
  const { list } = tpl('steps', { list: HTMLOListElement }).refs;
  for (const s of STEPS) {
    const { step } = tpl('step', { step: HTMLLIElement }).refs;
    step.append(...marks(_t(s))); // ⟳ drawn as the button is
    list.append(step);
  }
  return list;
}

/** What the tab is, how to use it and how to read its list: behind the recorder's "?", out of the flow. */
function tabHelp(): HTMLElement {
  const terms = facts();
  terms.fact('SQL', _t('How many queries the request ran.'));
  terms.fact(_t('Time'), _t('How long the server took to answer it.'));
  terms.fact('CPU', _t('Processor time on the server (Odoo 19).'));
  terms.fact(_t('Group by method'), _t('Requests of the same model and method together; a route without them, by its path.'));
  terms.fact(_t('Sum of times'), _t('A group\'s requests added up. Not the page\'s load time: requests run side by side.'));
  return helpButton(_t('How Perf works'), title(_t('How Perf works')),
    text(_t('Perf reads Odoo\'s own profiler. While it records, Odoo saves each request your browser sends (an ir.profile record): its SQL queries and, if you collect them, its Python stacks.')),
    steps(), terms.list,
    text(_t('Needs Settings rights, and the database must allow profiling: Start Profiling asks for how long. Not listed: the panel\'s own requests, and static files unless you show them.'), 'muted'));
}

/** On / off, what it collects, until when the database allows it; how the tab works behind "?". */
function recorder(recording: string | null, until: string | null, redraw: () => void) {
  const r = tpl('recorder', {
    root: HTMLDivElement, pill: HTMLSpanElement, since: HTMLSpanElement, actions: HTMLSpanElement,
    config: HTMLButtonElement, summary: HTMLSpanElement, options: HTMLDivElement, collectors: HTMLDivElement,
    until: HTMLSpanElement, howto: HTMLDivElement, out: HTMLDivElement,
  }).refs;
  r.howto.append(steps());
  r.pill.replaceWith(pill(recording ? _t('Recording') : _t('Off'), recording ? 'ok' : ''));
  r.since.textContent = recording ? _t('since %s', recording.slice(11, 19)) : '';
  r.until.textContent = until ? _t('profiling allowed until %s', sessionLabel(until, new Date().toISOString().slice(0, 10))) : '';
  const fail = (e: unknown) => r.out.replaceChildren(errBox(e));
  const start = async () => {
    const st = await setProfiling(true, collectors());
    if (st === 'not-allowed') { r.out.replaceChildren(allowRow(async () => { await setProfiling(true, collectors()); redraw(); }, fail)); return; }
    redraw();
  };
  const toggle = button(recording ? _t('Stop Profiling') : _t('Start Profiling'), () => {
    toggle.disabled = true;
    (recording ? setProfiling(false).then(redraw) : start()).catch((e: unknown) => { toggle.disabled = false; fail(e); });
  });
  toggle.classList.add('primary'); // the main action of the tab (docs/UI.md → Actions and safety)
  r.actions.append(tabHelp(), toggle);

  // what it collects: SQL always; the rest saved, and applied at once while recording
  const chosen = new Set<Collector>(collectors());
  const collect = _t('Collect:');
  const summary = () => {
    const names = ['SQL', chosen.has('traces_async') && _t('Python'), chosen.has('qweb') && 'QWeb'].filter(Boolean).join(' · ');
    r.summary.textContent = names;
    r.config.setAttribute('aria-label', `${collect} ${names}`);
  };
  const chip = (c: Collector, label: string, hint: string) => {
    const b = button(label, () => {
      if (c === 'sql') return;
      if (chosen.has(c)) chosen.delete(c); else chosen.add(c);
      b.setAttribute('aria-pressed', String(chosen.has(c)));
      summary();
      keepCollectors([...chosen]);
      if (recording) void setCollectors([...chosen]).catch(fail);
    }, 'chip', hint);
    b.setAttribute('aria-pressed', String(chosen.has(c)));
    if (c === 'sql') b.disabled = true;
    return b;
  };
  r.collectors.append(text(collect, 'muted'),
    chip('sql', 'SQL', _t('Every query, its time and the code that sent it. Always on.')),
    chip('traces_async', _t('Python stacks'), _t('Where Python spends its time, sampled about every 10 ms: for Time by function and the flame graph.')),
    chip('qweb', 'QWeb', _t('Time spent rendering QWeb templates (reports, website pages).')));
  summary();
  r.options.setAttribute('aria-label', collect);
  popoverButton(r.config, r.options, () => r.options.focus());
  return r;
}

/** The collectors of the session recording, changed without stopping it. */
async function setCollectors(cs: readonly Collector[]) {
  const r = await exec(pageGet, `/web/set_profiling?collectors=${cs.join(',')}`);
  if (!r || isExecError(r) || r.status !== 200) throw new Error(_t('Cannot change what the profiler collects.'));
}

/** Profiling not allowed on the database: for how long to allow it (Odoo's wizard, base.profiling_enabled_until). */
function allowRow(then: () => Promise<void>, fail: (e: unknown) => void): HTMLElement {
  const go = (d: 'minutes_5' | 'hours_1' | 'days_1') => () => { void allowProfiling(d).then(then).catch(fail); };
  const writes = _t('Writes base.profiling_enabled_until, as Odoo\'s own "Enable profiling" does');
  return row(text(_t('Profiling is not allowed on this database. Allow it for:'), 'muted'),
    button(_t('5 minutes'), go('minutes_5'), 'chip', writes), button(_t('1 hour'), go('hours_1'), 'chip', writes), button(_t('1 day'), go('days_1'), 'chip', writes));
}

/** The call handed by the RPC tab: sent again with the profiler on, its profile opened in the list. */
async function profileHanded(c: CallToProfile, s: PerfState, slot: HTMLElement, redraw: () => void) {
  const head = row(pill(_t('Profiling'), 'accent'), text(c.label, 'name'));
  slot.replaceChildren(head);
  const fail = (e: unknown) => slot.replaceChildren(head, errBox(e));
  const run = async () => {
    const r = await profileCall(c.route, c.body, collectors());
    if (!r.row) throw new Error(_t('Sent (HTTP %s), but no profile of it was found.', r.status));
    s.session = r.session;
    s.selected = r.row.id;
    s.group = null;
    s.profiled = { label: c.label, text: plural(r.row.sql_count, N_('HTTP %s · %s · %s query · opened below'), N_('HTTP %s · %s · %s queries · opened below'), r.status, ms(r.row.duration), r.row.sql_count) };
    slot.replaceChildren(profiledLine(s.profiled.label, s.profiled.text));
  };
  try {
    await run();
    s.profiled = null; // shown in the slot already
  } catch (e) {
    if (e instanceof NotAllowedError) slot.replaceChildren(head, allowRow(async () => { await run(); redraw(); }, fail));
    else fail(e);
  }
}

const profiledLine = (label: string, what: string) => row(pill(_t('Profiled'), 'ok'), text(label, 'name'), text(what, 'muted'));

/** Deleting profiles: of the session shown, yours, all. Each counted and confirmed. */
function cleanup(chosen: string | null, userName: string, rows: readonly ProfileRow[], s: PerfState, redraw: () => void): HTMLElement {
  const { root, actions, out } = tpl('cleanup', { root: HTMLDetailsElement, actions: HTMLDivElement, out: HTMLDivElement }).refs;
  const del = (label: string, domain: Json[]) => async () => {
    const ids = await profileIdsOf(domain);
    if (!ids.length) { out.replaceChildren(note(_t('Nothing to delete.'))); return; }
    if (!await confirmAction(_t('%s: delete %s profiles (ir.profile)? This includes the panel\'s own, which are not listed.', label, ids.length), _t('Delete'), { danger: true })) return;
    await deleteProfiles(ids);
    if (s.selected && ids.includes(s.selected)) s.selected = null;
    if (s.baseline && ids.includes(s.baseline)) s.baseline = null;
    redraw();
  };
  const wrap = (fn: () => Promise<void>) => () => { void fn().catch((e: unknown) => out.replaceChildren(errBox(e))); };
  if (chosen && chosen !== 'all' && rows.length > 0) {
    actions.append(button(_t('This session (%s)', rows.length), wrap(del(_t('This session'), [['session', '=', chosen]])), 'chip'));
  }
  actions.append(
    button(_t('Mine'), wrap(del(_t('Your sessions'), [['session', '=like', `% ${userName}`]])), 'chip', _t('Every session of %s', userName)),
    button(_t('All'), wrap(del(_t('Every session'), [])), 'chip', _t('Every profile of the database (Odoo deletes them after 30 days anyway)')));
  for (const b of actions.querySelectorAll('button')) b.classList.add('danger');
  return root;
}
