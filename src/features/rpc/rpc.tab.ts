// RPC tab: the live log of the page's JSON-RPC calls (recorded by entrypoints/rpc-recorder from page load, relayed
// as they happen), any of them edited and sent again, a new one, or copied as a cURL command for the external API of
// the Odoo version (odoo/adapter.ts → api). Markup: rpc.tpl.html; pure part: rpc.logic.ts.
import type { ExtMessage } from '../../contracts/messages.ts';
import { exec, execOrError, isExecError, NO_ANSWER } from '../../extension/run-in-tab.ts';
import { N_, _t, translateDom } from '../../i18n/i18n.ts';
import { idsOfCall, modeOfCall, parseAccessError } from '../../odoo/access-error.ts';
import { odoo } from '../../odoo/detect.ts';
import { pageSend } from '../../injected/json-rpc.ts';
import { methodSignature } from '../../odoo/method-doc.ts';
import { sessionInfo } from '../../odoo/reads.ts';
import { copyFlash } from '../../ui/clipboard.ts';
import { errBox, listHead, loading, pill, pre } from '../../ui/components.ts';
import { editor } from '../../ui/editor.ts';
import { jsonTokens, openDepthFor } from '../../ui/json.logic.ts';
import { lineCol } from '../../ui/editor.logic.ts';
import { button, filterBar, segmented, subnav, text } from '../../ui/parts.ts';
import { tip } from '../../ui/tooltip.ts';
import { jsonView } from '../../ui/json.ts';
import { expandable, masterDetail, resetPane } from '../../ui/lists.ts';
import { templates } from '../../ui/template.ts';
import { reportAccessProblem, reportCallToProfile } from '../handoff.ts';
import type { PanelContext, TabModule } from '../registry.ts';
import { pageRpcLog } from './rpc.injected.ts';
import { callTarget, elapsedRpc, matchesRpc, parseRpc, parseRpcResponse, prettyJson, RpcLog, sizeText, toCurl, type RpcEntry, type RpcFilter } from './rpc.logic.ts';
import html from './rpc.tpl.html';

const tpl = templates(html, translateDom);
const log = new RpcLog();
const views = new Map<RpcEntry, { li: HTMLLIElement; update(now: number): void }>();

let panel: PanelContext;
let rows: HTMLUListElement;
let filter: ReturnType<typeof filterBar>;
let emptyLog: HTMLElement;
let status: RpcFilter = 'all';
let timer: ReturnType<typeof setInterval> | undefined;
let clearGeneration = 0;

export const rpcTab: TabModule = {
  async mount(section, ctx) {
    panel = ctx;
    // one status at a time: a segmented control, under the search box when narrow (panel.css)
    const statusSeg = segmented<RpcFilter>([['all', _t('All')], ['pending', _t('Pending')], ['slow', _t('Slow (≥ 1 s)')], ['errors', _t('Errors')]],
      status, (v) => { status = v; refreshFilters(); });
    statusSeg.setAttribute('aria-label', _t('RPC status'));
    const { root: acts, refs: act } = tpl('actions', { clear: HTMLButtonElement, compose: HTMLButtonElement });
    const bar = filterBar({ field: { placeholder: _t('Filter calls'), hint: _t('Model or method') }, count: [N_('%s call'), N_('%s calls'), N_('%s of %s calls')],
      oneOf: statusSeg, actions: [...acts.children] as HTMLElement[], head: listHead(_t('Method · model · duration'), _t('Time · route')) });
    filter = bar;
    bar.input.addEventListener('input', refreshFilters);
    act.clear.addEventListener('click', () => {
      clearGeneration++;
      log.clear();
      views.clear();
      rows.replaceChildren();
      resetPane(rows);
      count();
      clock();
    });
    const draft = tpl('draft-slot', { slot: HTMLDivElement }).refs.slot; // holds the New Request card while it is open
    act.compose.addEventListener('click', () => toggleDraft(draft, act.compose));

    rows = tpl('rows', { list: HTMLUListElement }).refs.list;
    emptyLog = tpl('empty-log').root;
    section.append(bar.bar, draft, bar.none, masterDetail(rows, _t('Select a call to edit it, resend it and see its result.')), emptyLog);
    await reload();
  },
  onMessage(msg: ExtMessage) {
    if (msg.type === 'odoo-rpc') add(msg.raw);
    return null;
  },
  pageObserved(_previous, next) {
    const now = Date.now();
    for (const e of log.observeDocument(next.loadedAt, next.observedAt ?? now)) views.get(e)?.update(now);
    count();
    clock();
  },
};

/** Merge the initial buffer with live events instead of resetting newer state received during the await. */
async function reload() {
  const generation = clearGeneration;
  const buf = await exec(pageRpcLog);
  if (generation !== clearGeneration) return; // Clear while the initial snapshot was in flight
  if (Array.isArray(buf)) for (const raw of buf) add(raw);
  count();
}

/** raw: an object from the page buffer or its JSON text from a live message. Malformed entries are skipped. */
function add(raw: unknown) {
  let e: RpcEntry | null;
  try { e = parseRpc(typeof raw === 'string' ? JSON.parse(raw) : raw); } catch { return; }
  if (!e || !(e = log.add(e))) return;
  if (e.error !== undefined) panel.flag('rpc', _t('New errors')); // a dot on the tab while another is open
  let view = views.get(e);
  if (!view) {
    view = row(e);
    views.set(e, view);
    const newer = log.entries[log.entries.indexOf(e) + 1];
    const before = newer && views.get(newer);
    if (before) before.li.after(view.li); else rows.prepend(view.li);
  }
  view.update(Date.now());
  for (const [entry, old] of views) if (!log.entries.includes(entry)) {
    if (old.li.classList.contains('open')) resetPane(rows);
    old.li.remove();
    views.delete(entry);
  }
  count();
  clock();
}

/** Nothing logged yet, or the calls the filters keep: counted. */
function count() {
  emptyLog.hidden = log.entries.length > 0;
  filter.count([...views.values()].filter((v) => !v.li.hidden).length, views.size);
}

function applyFilter(e: RpcEntry, li: HTMLElement, now = Date.now()) {
  li.hidden = !matchesRpc(e, filter.input.value, status, now);
}

function refreshFilters() { for (const [e, view] of views) applyFilter(e, view.li); count(); }

/** One clock for the bounded log, never a timer per request; no work remains after completion or Clear. */
function clock() {
  if (!log.entries.some((e) => e.phase === 'pending')) {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  } else if (timer === undefined) timer = setInterval(() => {
    if (!rows.isConnected) { clearInterval(timer); timer = undefined; return; }
    const now = Date.now();
    for (const [e, view] of views) if (e.phase === 'pending') view.update(now);
    if (status === 'slow') count(); // a call turning slow joins the list
  }, 250);
}

const isAccessDenied = (e: RpcEntry) => !!e.errorType?.endsWith('AccessError');
/** A failed call's error type; a refused access shows the lock. */
function errorPill(e: RpcEntry): HTMLSpanElement {
  const p = pill(e.errorType?.split('.').pop() || _t('error'), 'err');
  if (isAccessDenied(e)) p.dataset.icon = 'lock';
  return p;
}

function row(e: RpcEntry) {
  const { row: li, method, model, ms, meta, state } = tpl('call', {
    row: HTMLLIElement, method: HTMLSpanElement, model: HTMLSpanElement, ms: HTMLSpanElement, meta: HTMLDivElement, state: HTMLSpanElement,
  }).refs;
  method.textContent = e.method;
  model.textContent = e.model;
  meta.textContent = `${(e.at || '').slice(11, 19)} · ${e.path}`;
  let lastPhase: RpcEntry['phase'] | undefined;
  let opened: ReturnType<typeof detail> | undefined;
  expandable(li, () => { opened = detail(e); return opened.form; });
  return { li, update(now: number) {
    ms.textContent = `${elapsedRpc(e, now)} ms`;
    if (lastPhase !== e.phase) {
      lastPhase = e.phase;
      li.classList.toggle('is-err', e.error !== undefined);
      state.replaceChildren(...(e.phase !== 'complete' ? [pill(e.phase === 'pending' ? _t('Pending') : _t('Response unavailable'), 'med')] : e.error !== undefined
        ? [errorPill(e)] : []));
    }
    opened?.update(now);
    applyFilter(e, li, now);
  } };
}

/** Updating a completed recording touches only its answer/actions: edited route/body and a manual resend stay intact. */
function detail(e: RpcEntry) {
  const profile = iconButton('timer', _t('Profile → Perf'), _t('Resend with Odoo\'s profiler: SQL, the Python lines behind each query, N+1 suspects'), () => {
    reportCallToProfile({ route: e.route, body: e.body, label: `${e.method} ${e.model}`.trim() });
    panel.rerender('perf');
  });
  if (e.bodyCut) { profile.disabled = true; hintOf(profile, _t('Body cut at 200 KB by the recorder: it cannot be profiled.')); }
  const why = iconButton('lock', _t('Why was it blocked? → Security'), _t('Why was it blocked? → Security'), () => {
    const p = parseAccessError(e.error ?? '');
    reportAccessProblem({ kind: p?.kind ?? null, user: p?.user ?? null, rules: p?.rules ?? [], groups: p?.groups ?? [],
      model: e.model || p?.model || null, ids: p?.ids.length ? p.ids : idsOfCall(e.args), mode: modeOfCall(e.method, e.args) ?? p?.mode ?? null });
    panel.rerender('security');
  });
  const c = composer(e.route, e.body, [profile, why]);
  c.form.prepend(...cutNote(e.bodyCut));
  let lastPhase: RpcEntry['phase'] | undefined;
  let head: ReturnType<typeof answerHead>;
  const update = (now: number) => {
    why.hidden = !isAccessDenied(e);
    if (lastPhase !== e.phase) {
      lastPhase = e.phase;
      const value = e.phase === 'complete' && e.error === undefined ? readable(e.result) : null;
      head = answerHead(e.phase === 'pending' ? stateFact(_t('Pending'), '', 'timer') : e.phase === 'unavailable' ? stateFact(_t('Response unavailable'), 'warn', 'warning')
        : e.error !== undefined ? errorFact(e.errorType, isAccessDenied(e)) : stateFact(_t('ok'), 'ok', 'check'), value);
      let answer: Node[] = e.phase !== 'complete' ? [] : e.error !== undefined
        ? [errBox({ message: e.error, traceback: e.traceback })] : [...cutNote(e.answerCut), value!.node];
      if (e.phase === 'unavailable') {
        const note = tpl('cut-note', { text: HTMLDivElement });
        note.refs.text.textContent = _t('The page changed before the response arrived; the server result is unknown.');
        answer = [note.root];
      }
      c.recorded([head.root, ...answer]);
    }
    head.facts(e.phase === 'pending' ? [_t('Waiting for response · %s ms', elapsedRpc(e, now))]
      : e.phase === 'unavailable' ? [_t('Observed wait · %s ms', e.ms)] : [_t('%s ms', e.ms), _t('Recorded at %s', (e.at || '').slice(11, 19))]);
  };
  update(Date.now());
  return { form: c.form, update };
}

/** An icon button of the request's strip, as the Code console's (Snippets, History, Guide): `label` its name, `hint` its
 * tooltip. Its click does not reach the row it sits in. */
function iconButton(name: string, label: string, hint: string, onClick: () => void): HTMLButtonElement {
  const { button } = tpl('icon-btn', { button: HTMLButtonElement }).refs;
  button.dataset.icon = name;
  button.setAttribute('aria-label', label); // its name; the tooltip says more
  hintOf(button, hint);
  button.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
  return button;
}

/** Sets an icon button's tooltip, its name (aria-label) kept: tip() would make the tooltip its name. */
function hintOf(button: HTMLButtonElement, hint: string) {
  const name = button.getAttribute('aria-label');
  tip(button, hint);
  if (name) button.setAttribute('aria-label', name);
}

/** Over 200 KB, the recorder keeps the start of a body / an answer only: say so, and how to get it whole. */
function cutNote(cut: boolean): Node[] {
  if (!cut) return [];
  const { root, refs } = tpl('cut-note', { text: HTMLDivElement });
  refs.text.textContent = _t('Cut at 200 KB by the recorder: only its start is kept.');
  return [root];
}

/** A request's parameters or an answer, as fits it: a JSON tree (opening less for a big one), or text when it isn't
 * JSON (a body cut by the recorder, an HTML error page); `copy` what its Copy copies and its name. */
function readable(v: unknown): { node: Node; copy: [() => string, string] } {
  return typeof v === 'string' ? { node: pre(v), copy: [() => v, _t('Copy')] }
    : { node: jsonView(v, openDepthFor(v)), copy: [() => JSON.stringify(v, null, 2), _t('Copy JSON')] };
}

/** The answer's state, the first fact of its line as the Code result's "✓ 1 row": its icon, coloured by its kind. */
function stateFact(label: string, kind: '' | 'ok' | 'err' | 'warn', mark: string): HTMLSpanElement {
  const s = text(label, kind ? `sum ${kind}` : 'sum');
  s.dataset.icon = mark;
  return s;
}
/** A failed call's state: its error type; a refused access shows the lock. */
const errorFact = (type: string | undefined, denied: boolean) => stateFact(type?.split('.').pop() || _t('error'), 'err', denied ? 'lock' : 'error');

/** The answer's line (sent-head), as the Code result's: its tab, Response; its state, then its `facts` (how long, when;
 * set again as they change); Copy at its end when there is a value. */
function answerHead(state: HTMLElement, value: ReturnType<typeof readable> | null) {
  const { root, refs } = tpl('sent-head', { root: HTMLDivElement, sums: HTMLDivElement, tools: HTMLDivElement });
  const nav = subnav([['response', _t('Response')]], 'response', () => {});
  nav.classList.add('ide-ptabs'); // a sub-nav, in the answer's line
  nav.setAttribute('aria-label', _t('Response'));
  root.prepend(nav);
  if (value) {
    const copy = button('', () => { void copyFlash(copy, value.copy[0]()); }, 'chip', value.copy[1]);
    copy.dataset.icon = 'copy';
    copy.classList.add('icon');
    copy.setAttribute('aria-label', value.copy[1]);
    refs.tools.append(copy);
  } else refs.tools.remove();
  let shown = '';
  return { root, facts(list: string[]) {
    if (list.join('\n') === shown) return;
    shown = list.join('\n');
    refs.sums.replaceChildren(state, ...list.map((f) => text(f, 'sum')));
  } };
}

/** New Request: a band above the log, a search_read on the page's model to start from. */
function toggleDraft(slot: HTMLElement, button: HTMLButtonElement) {
  const on = !slot.firstChild;
  if (on) {
    const { root, refs } = tpl('draft', { close: HTMLButtonElement, body: HTMLDivElement });
    refs.close.addEventListener('click', () => toggleDraft(slot, button));
    refs.body.append(composer('/web/dataset/call_kw', JSON.stringify({ jsonrpc: '2.0', method: 'call', params: {
      model: panel.state().model || 'res.partner', method: 'search_read', args: [[]], kwargs: { fields: ['display_name'], limit: 5 } } })).form);
    slot.replaceChildren(root);
    slot.querySelector('textarea')?.focus();
  } else slot.replaceChildren();
  button.setAttribute('aria-expanded', String(on)); // it opens the card under the bar: a button, not a filter
}

/** A request as sent, editable (route, JSON body), laid out as the Code console: the strip (the route its file tab, Copy
 * as cURL and `extra`, the call's own actions, as icon buttons, then Send), the editor, the status bar (where the caret
 * is, the call, the body's size). Send (or Ctrl/⌘ + Enter) posts it with the page's session, the answer shows in place
 * of the recorded one (recorded(), if any). */
function composer(route: string, body: string, extra: HTMLElement[] = []) {
  const json = prettyJson(body);
  const { form, strip, route: path, acts, text: slot, status, out } = tpl('composer', {
    form: HTMLFormElement, strip: HTMLDivElement, route: HTMLInputElement, acts: HTMLDivElement, text: HTMLDivElement, status: HTMLDivElement, out: HTMLDivElement,
  }).refs;
  path.value = route;
  const field = editor(json, _t('Body (JSON)'), jsonTokens); // coloured like the answer beside it
  slot.replaceWith(field.root);
  const ta = field.ta;
  ta.rows = Math.min(18, Math.max(6, json.split('\n').length));
  acts.append(curlButton(() => ({ route: path.value.trim(), body: ta.value })), ...extra);
  const send = tpl('send', { button: HTMLButtonElement }).refs.button;
  tip(send, _t('Send (Ctrl/⌘ + Enter)'));
  strip.append(send);

  // the status bar, facts only: where the caret is, the call (its method and model), the body's size
  const pos = text('', 'st pos', _t('Line and column of the caret'));
  const call = text('', 'st call');
  const size = text('', 'st size', _t('Size of the body'));
  status.append(pos, call, size);
  const drawPos = () => { const at = lineCol(ta.value, ta.selectionStart); pos.textContent = _t('Ln %s, Col %s', at.line, at.col); };
  for (const type of ['input', 'selectionchange', 'keyup', 'pointerup', 'focus']) ta.addEventListener(type, drawPos);
  let later: ReturnType<typeof setTimeout> | undefined;
  const drawCall = () => {
    const target = callTarget(path.value.trim(), ta.value);
    call.textContent = target ? `${target.method} · ${target.model}` : '';
    call.hidden = !target;
    size.textContent = sizeText(new TextEncoder().encode(ta.value).length);
  };
  const soon = () => { clearTimeout(later); later = setTimeout(drawCall, 150); }; // a big body is not parsed at every key
  ta.addEventListener('input', soon);
  path.addEventListener('input', soon);
  drawPos();
  drawCall();

  let ownAnswer = false;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (send.disabled) return;
    ownAnswer = true;
    try { JSON.parse(ta.value); } catch (err) { out.replaceChildren(errBox({ message: _t('Invalid JSON: %s', (err as Error).message) })); return; }
    send.disabled = true;
    out.replaceChildren(loading());
    const r = await execOrError(pageSend, NO_ANSWER, path.value.trim(), ta.value);
    send.disabled = false;
    if (isExecError(r)) { out.replaceChildren(errBox({ message: r.error })); return; }
    const a = parseRpcResponse(r.text, r.status);
    const value = a.error ? null : readable(a.result);
    const head = answerHead(a.error ? errorFact(a.errorType, !!a.errorType?.endsWith('AccessError')) : stateFact(_t('ok'), 'ok', 'check'), value);
    head.facts([_t('%s ms', r.ms), `HTTP ${r.status}`]);
    out.replaceChildren(head.root, value ? value.node : errBox({ message: a.error, traceback: a.traceback }));
  });
  ta.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); form.requestSubmit(); }
  });
  return { form, recorded(nodes: Node[]) { if (!ownAnswer) out.replaceChildren(...nodes); } };
}

/** Copies the request `req()` as a cURL command for this Odoo's external API (rpc.logic.ts → toCurl). On 19, the
 * method's signature names its arguments (JSON-2); what can't be named is written as a warning in the command. */
function curlButton(req: () => { route: string; body: string }): HTMLButtonElement {
  const button = iconButton('code', _t('Copy as cURL'), _t('Copy as cURL'), () => void (async () => {
    try {
      const [{ adapter }, { db, uid }] = await Promise.all([odoo(), sessionInfo()]);
      const r = req();
      const target = callTarget(r.route, r.body);
      const signature = target ? await methodSignature(adapter, target.model, target.method) : null;
      const { text: command, warnings } = toCurl({ origin: panel.state().origin, ...r, db, uid, api: adapter.api, signature });
      button.classList.toggle('warn', warnings.length > 0);
      if (warnings.length) hintOf(button, warnings.join('\n'));
      await copyFlash(button, command);
    } catch (e) {
      hintOf(button, String((e as Error)?.message ?? e));
    }
  })());
  void odoo().then((c) => {
    hintOf(button, c.adapter.api.kind === 'json2'
      ? _t('call_kw: JSON-2 API (/json/2), this user\'s API key in $ODOO_API_KEY. Other routes: session_id cookie in $ODOO_SESSION.')
      : _t('call_kw: external API (execute_kw), this user\'s API key in $ODOO_API_KEY. Other routes: session_id cookie in $ODOO_SESSION.'));
  }, () => {});
  return button;
}
