// Code tab: an ORM console, in two languages, run as the logged-in user:
//   JavaScript  in the page, an ORM-like env over call_kw (code.injected.ts): every call with the user's rights
//   Python      on the server, a temporary server action (code.data.ts): safe_eval, Settings rights
// Both get the screen as a server action would — record (opened), records (selected), model — and a mode: read-only
// (JS: a writing call is refused), dry run (JS: listed, not sent; Python: run, then rolled back), or writes (committed;
// Auto Refresh then reloads the view). Laid out as an editor: a file tab per language, the status bar under the code,
// Run a split button whose menu is the mode. The result shows each value as what it is (code.result.ts). Snippets:
// built-in and saved per Odoo (code.snippets.ts). The editor colours, completes (models, fields, methods) and types smartly.
import { N_, _t } from '../../i18n/i18n.ts';
import type { PageState } from '../../injected/page-state.ts';
import type { OdooContext } from '../../odoo/detect.ts';
import { sessionInfo } from '../../odoo/reads.ts';
import { errBox, loading } from '../../ui/components.ts';
import { WIDE } from '../../ui/lists.ts';
import { menu, menuButton, type MenuEntry } from '../../ui/menu.ts';
import { subnav } from '../../ui/parts.ts';
import { splitter } from '../../ui/splitter.ts';
import { tip } from '../../ui/tooltip.ts';
import type { PanelContext, TabModule } from '../registry.ts';
import { runJs, runPython, screenOf, softReload, type Screen } from './code.data.ts';
import { docking } from './code.dock.ts';
import { codeEditor, replaceRange, smartKey, type Editor } from './code.editor.ts';
import { historyPane } from './code.history.ts';
import { captureRun, historyScope, restoreMode, sameRunPage } from './code.history.logic.ts';
import type { RunResult } from './code.injected.ts';
import { callStats, codeKey, lineCol, type Lang, type RunMode } from './code.logic.ts';
import { failureView, resultView, type Fmt } from './code.result.ts';
import { guide, saveSnippet, snippetList, type Snippet } from './code.snippets.ts';
import { forgetRun, history, keepAutoRefresh, keepLang, keepSplit, last, loadCode, saveCode, selectScope, split } from './code.state.ts';
import { suggester } from './code.suggest.ts';
import { text, tpl } from './code.ui.ts';
import { askText } from '../../ui/dialog.ts';

const PLACEHOLDER: Record<Lang, string> = {
  js: N_('// JavaScript with env, record, records, model, print, Command. ⌘/Ctrl+Enter runs it.'),
  python: N_('# Python with env, record, records, model, print, Command; return a value. ⌘/Ctrl+Enter runs it.'),
};
const MODES: Record<Lang, [RunMode, string][]> = {
  js: [['read', N_('Read-only')], ['dry', N_('Dry run')], ['write', N_('Allow writes')]],
  python: [['dry', N_('Dry run')], ['write', N_('Commit')]],
};

/** The wide panel's width (the tab's) from which the pane Snippets, History or Guide opens beside the result instead of
 * in its place: each of the three keeps a usable width (panel.css, the same number in its @container). */
const THREE_PANES = 1180;

/** The console on screen (a run that ends after a rebuild is shown in the new one). */
let view: { output: HTMLElement; run: HTMLButtonElement; ed: Editor; scope: string; drawAside(): void } | null = null;
let panel: PanelContext | null = null;
let renderVersion = 0;
let paintVersion = 0;

export const codeTab: TabModule = {
  mount(_section, context) { panel = context; },
  render(section, page, odoo) {
    const version = ++renderVersion;
    view = null;
    section.replaceChildren(loading());
    void build(section, page, odoo, version).catch((e: unknown) => {
      if (version === renderVersion) section.replaceChildren(errBox(e));
    });
  },
  reset: forgetRun,
};

async function build(section: HTMLElement, page: PageState, odoo: OdooContext, version: number) {
  const info = await sessionInfo();
  if (version !== renderVersion) return;
  const scope = historyScope(page.origin, info.db, info.uid);
  selectScope(scope);
  const cloned = tpl('console', { root: HTMLDivElement, strip: HTMLDivElement, acts: HTMLDivElement, editor: HTMLDivElement, status: HTMLDivElement,
    aside: HTMLDivElement, head: HTMLDivElement, pane: HTMLDivElement, output: HTMLDivElement, height: HTMLDivElement, width: HTMLDivElement,
    asideWidth: HTMLDivElement, below: HTMLDivElement });
  const r = cloned.refs;
  const lang = () => last.lang;
  const key = () => codeKey(page.origin, lang());
  const ed = codeEditor(loadCode(key()) ?? '', _t('Code'), lang());
  ed.ta.placeholder = _t(PLACEHOLDER[lang()]);
  const fmt: Fmt = { origin: page.origin, lang: String(info.user_context?.lang ?? navigator.language), tz: String(info.user_context?.tz ?? '') };
  const iconButton = (icon: string, label: string, hint: string, onClick: () => void) => {
    const { button } = tpl('icon-btn', { button: HTMLButtonElement }).refs;
    button.dataset.icon = icon;
    tip(button, hint);
    button.setAttribute('aria-label', label); // its name; the tooltip says more
    button.addEventListener('click', onClick);
    return button;
  };

  // ---------- the status bar: writing or not, where the caret is, what the code runs on and as whom, ⟳ ----------
  let screen: Screen = { model: page.model ?? null, resId: page.resId ?? null, ids: [] };
  const user = info.username || info.name;
  const runsAs = _t('Runs as %s (uid %s): their access rights, record rules and companies apply.', user, info.uid);
  const writes = text(_t('Writes are saved'), 'st writes');
  writes.dataset.icon = 'warning';
  const pos = text('', 'st pos', _t('Line and column of the caret'));
  const ctx = text('', 'st ctx');
  const drawScreen = () => {
    const selected = screen.ids.length ? _t('%s selected', screen.ids.length) : '';
    ctx.textContent = screen.model ? `${screen.model}${screen.resId ? ` #${screen.resId}` : ''}${selected ? ` · ${selected}` : ''}` : _t('no model on this screen');
    const on = screen.model
      ? [screen.model, screen.resId ? _t('record #%s', screen.resId) : _t('no record opened'), selected && `${selected}: ${screen.ids.slice(0, 40).join(', ')}${screen.ids.length > 40 ? '…' : ''}`].filter(Boolean).join(' · ')
      : _t('no model on this screen');
    tip(ctx, `${_t('Runs on:')} ${on}. ${runsAs}`); // the narrow panel has no room for who: it is said here
  };
  const readScreen = async () => { screen = await screenOf(page); drawScreen(); return screen; };
  const again = iconButton('refresh', _t('Read the selection again'), _t('Read the selection again'), () => {
    void readScreen().catch((error: unknown) => { last.error = error; void paint(); });
  });
  const drawPos = () => { const at = lineCol(ed.ta.value, ed.ta.selectionStart); pos.textContent = _t('Ln %s, Col %s', at.line, at.col); };
  for (const type of ['input', 'selectionchange', 'keyup', 'pointerup', 'focus']) ed.ta.addEventListener(type, drawPos);
  r.status.append(writes, pos, ctx, text(`${user} (uid ${info.uid})`, 'st who', runsAs), again);
  drawPos();
  drawScreen();
  void readScreen().catch(() => {}); // a failed initial selection read is reported if the user runs

  // ---------- Run: a split button, its label the mode, its menu the modes (and Auto Refresh when it writes) ----------
  const split = tpl('run-split', { root: HTMLDivElement, run: HTMLButtonElement, mode: HTMLButtonElement }).refs;
  const run = split.run;
  run.addEventListener('click', () => void go());
  tip(run, _t('Run (⌘/Ctrl+Enter)'));
  const modes = menu(_t('Mode'));
  split.root.append(modes);
  menuButton(split.mode, modes, (): MenuEntry[] => {
    const l = lang();
    const entries: MenuEntry[] = MODES[l].map(([v, label]) => ({ label: _t(label), checked: last.mode[l] === v, pick: () => { last.mode[l] = v; flag(); } }));
    if (last.mode[l] === 'write') entries.push(null, { label: _t('Auto Refresh'), check: true, checked: last.autoRefresh, pick: () => keepAutoRefresh(!last.autoRefresh),
      note: _t('After a run that writes, reload the view\'s data (soft_reload), not the whole page') });
    return entries;
  });
  const flag = () => {
    const l = lang();
    const w = last.mode[l] === 'write';
    // the button that runs says the mode it runs in, and turns red when it writes (docs/UI.md → Actions and safety); the
    // status bar says it too
    const mode = _t(MODES[l].find(([v]) => v === last.mode[l])![1]);
    r.root.classList.toggle('writes-on', w);
    writes.hidden = !w;
    tip(writes, _t('%s: what the code writes is saved', mode));
    run.textContent = `${_t('Run')} · ${mode}`;
    for (const b of [run, split.mode]) b.classList.toggle('danger', w);
    tip(split.mode, _t('Mode: %s', mode));
  };
  // wide: at the end of the editor's strip; narrow: at the end of the status bar, under the thumb
  const placeRun = () => {
    if (version !== renderVersion) { WIDE.removeEventListener('change', placeRun); return; }
    (WIDE.matches ? r.strip : r.status).append(split.root);
  };
  WIDE.addEventListener('change', placeRun);
  placeRun();

  // ---------- the strip: a file tab per language, then Snippets, History, Guide, and (wide) Result below the code ----------
  const changeLanguage = (l: Lang) => {
    saveCode(key(), ed.ta.value);
    keepLang(l);
    ed.ta.value = loadCode(key()) ?? '';
    ed.ta.placeholder = _t(PLACEHOLDER[l]);
    ed.setLang(l);
    flag();
    drawAside();
    drawPos();
    void paint();
  };
  // each keeps its own code (code.state.ts): switching is changing files, as in an editor
  const fileTabs = () => {
    const nav = subnav<Lang>([['python', 'console.py'], ['js', 'console.js']], lang(), changeLanguage);
    nav.className = 'ide-tabs';
    nav.setAttribute('aria-label', _t('Language'));
    tip(nav.children[0] as HTMLElement, _t('Python: on the server, as a server action'));
    tip(nav.children[1] as HTMLElement, _t('JavaScript: in the page, over call_kw'));
    return nav;
  };
  let tabs = fileTabs();
  r.strip.prepend(tabs);
  const drawLanguage = () => { const next = fileTabs(); tabs.replaceWith(next); tabs = next; };
  const toggle = (which: 'guide' | 'snippets' | 'history') => () => { last.aside = last.aside === which ? null : which; drawAside(); };
  const asides = {
    snippets: iconButton('snippets', _t('Snippets'), _t('Built-in snippets and the ones you saved for this Odoo'), toggle('snippets')),
    history: iconButton('history', _t('History'), _t('Inspect recent runs, restore code, or save a run as a snippet'), toggle('history')),
    guide: iconButton('help', _t('Guide'), _t('Guide: an example to try, what your code has, modes, keys'), toggle('guide')),
  };
  for (const [which, b] of Object.entries(asides)) b.dataset.aside = which;
  r.acts.append(asides.snippets, asides.history, asides.guide, docking(r, ed.root));
  flag();

  // ---------- the pane: the snippets, the history or the guide ----------
  const saveCurrent = iconButton('plus', _t('Save the code as a snippet…'), _t('Save the code as a snippet…'), () => void (async () => {
    const name = await askText(_t('Name of the snippet:'), _t('Save Snippet'));
    if (!name) return;
    saveSnippet(page.origin, { name, lang: lang(), code: ed.ta.value });
    drawAside();
  })());
  function drawAside() {
    for (const [which, b] of Object.entries(asides)) b.setAttribute('aria-pressed', String(last.aside === which));
    r.aside.hidden = !last.aside;
    if (!last.aside) { r.pane.replaceChildren(); return; }
    r.head.replaceChildren(text({ snippets: _t('Snippets'), history: _t('History'), guide: _t('Guide') }[last.aside], 'grow'));
    if (last.aside === 'history') {
      const h = historyPane(history.list(scope), last.historyId, {
        select: (id) => { last.historyId = id; drawAside(); },
        restore: (entry) => {
          last.mode[entry.lang] = restoreMode(entry.lang, entry.mode);
          changeLanguage(entry.lang);
          drawLanguage();
          replaceRange(ed.ta, 0, ed.ta.value.length, entry.code);
          ed.ta.setSelectionRange(entry.code.length, entry.code.length);
          void paint();
        },
        save: async (entry) => {
          const name = await askText(_t('Name of the snippet:'), _t('Save Snippet'));
          if (name) saveSnippet(page.origin, { name, lang: entry.lang, code: entry.code });
        },
        clear: () => { history.clear(scope); last.historyId = null; drawAside(); },
      });
      r.head.append(h.clear); // in the pane's title bar, as Snippets' +
      r.pane.replaceChildren(h.root);
    } else if (last.aside === 'guide') r.pane.replaceChildren(guide(lang(), insert));
    else {
      r.head.append(saveCurrent);
      r.pane.replaceChildren(snippetList(page.origin, lang(), (s: Snippet) => insert(s.code), drawAside));
    }
  }
  /** A snippet or the guide's example in the editor, in place of its code: one undo step, Ctrl+Z brings the code back. */
  function insert(code: string) {
    replaceRange(ed.ta, 0, ed.ta.value.length, code);
    ed.ta.setSelectionRange(code.length, code.length);
  }
  drawAside();

  // ---------- the editor ----------
  r.editor.replaceWith(ed.root);
  splitters(r, ed);
  const hints = suggester(ed, () => screen.model);
  ed.body.append(hints.box);
  ed.ta.addEventListener('input', () => {
    saveCode(key(), ed.ta.value);
    void hints.update();
    if (ed.flagged && last.result?.code !== ed.ta.value) { ed.flagged = null; ed.refresh(); } // the error's line: of the code that ran
  });
  let escaped = false; // Esc, then Tab: leaves the editor (the indenting Tab doesn't trap keyboard users)
  ed.ta.addEventListener('keydown', (ev) => {
    if (hints.key(ev)) { escaped = false; return; }
    const wasEscaped = escaped;
    escaped = ev.key === 'Escape';
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); void go(); }
    else if (ev.key === 'Tab' && !wasEscaped && !ev.shiftKey && !ev.altKey && !ev.metaKey && !ev.ctrlKey) {
      ev.preventDefault();
      replaceRange(ed.ta, ed.ta.selectionStart, ed.ta.selectionEnd, lang() === 'python' ? '    ' : '  ');
    } else if (smartKey(ed.ta, ev, lang())) void hints.update();
  });

  // ---------- running ----------
  async function go() {
    if (last.running || version !== renderVersion) return;
    const onOriginalPage = () => sameRunPage(page, panel?.state() ?? page);
    // Capture before readScreen(): typing, a language switch or a restored entry during that await must not change
    // what actually runs. The screen's selected IDs are copied as soon as its asynchronous read finishes.
    let snapshot = captureRun({ scope, code: ed.ta.value, lang: lang(), mode: last.mode[lang()], screen, fmt, startedAt: Date.now() });
    const { code, lang: l, mode } = snapshot;
    const autoRefresh = last.autoRefresh;
    const started = performance.now();
    // the pane in the result's place (a wide panel without room for three): a run shows its result, the pane closes
    if (last.aside && WIDE.matches && section.clientWidth < THREE_PANES) { last.aside = null; drawAside(); }
    saveCode(key(), code);
    Object.assign(last, { running: true, runningScope: scope, result: null, error: null });
    void paint();
    let result: RunResult | null = null;
    let error: unknown = null;
    let refreshed: { ok: true } | { error: string } | null = null;
    try {
      const sc = await readScreen();
      snapshot = captureRun({ ...snapshot, screen: sc });
      if (version !== renderVersion || last.scope !== scope || !onOriginalPage()) throw new Error(_t('The screen changed before the run. Run again.'));
      if (l === 'python' && !info.is_system) throw new Error(_t('Python runs as a server action: it needs Settings rights (base.group_system).'));
      result = l === 'python' ? await runPython(code, mode, sc, page)
        : await runJs(code, mode, odoo.adapter, sc, info.user_context ?? {}, info.uid, page);
      const finished: NonNullable<typeof last.result> = { r: result, lang: l, code, fmt, refreshed };
      if (last.scope === scope) last.result = finished;
      const wrote = mode === 'write' && (l === 'python' ? result.ok : callStats(result.calls).written > 0);
      // A completed run belongs to its original screen; do not refresh a different screen reached while it ran.
      if (wrote && autoRefresh && version === renderVersion && last.scope === scope && onOriginalPage()) {
        void paint();
        refreshed = await softReload(page);
        finished.refreshed = refreshed;
      }
    } catch (e) {
      error = e;
      if (last.scope === scope) last.error = e;
    } finally {
      history.add({ ...snapshot, completedAt: Date.now(), durationMs: result?.ms ?? Math.round(performance.now() - started),
        outcome: result ? { result } : { error }, refreshed });
      last.running = false;
      last.runningScope = null;
      view?.drawAside();
      void paint();
    }
  }

  section.replaceChildren(cloned.root);
  view = { output: r.output, run, ed, scope, drawAside };
  void paint(); // the last result, when the tab was rebuilt after (or during) a run
}

/** Shows `last` in the console on screen: Running…, then the result; the line of its error tinted in the editor. */
async function paint() {
  const v = view;
  const revision = ++paintVersion;
  if (!v || v.scope !== last.scope) return;
  v.run.disabled = last.running;
  const flag = (line: number | null) => { if (v.ed.flagged !== line) { v.ed.flagged = line; v.ed.refresh(); } };
  if (last.error) { v.output.replaceChildren(failureView(last.error)); flag(null); return; }
  const result = last.result;
  if (!result) { v.output.replaceChildren(...(last.running && last.runningScope === v.scope ? [loading()] : [])); flag(null); return; }
  const { r, lang, refreshed, code, fmt } = result;
  const matchesEditor = () => v.ed.lang === lang && v.ed.ta.value === code;
  flag(!r.ok && r.error?.line && matchesEditor() ? r.error.line : null);
  try {
    const panel = await resultView(r, fmt, { lang, refreshed,
      ...(matchesEditor() ? { goToLine: (n: number) => { if (matchesEditor()) goToLine(v.ed, n); } } : {}) });
    if (view === v && revision === paintVersion && last.result === result) v.output.replaceChildren(panel);
  } catch (error) {
    if (view === v && revision === paintVersion && last.result === result) v.output.replaceChildren(errBox(error));
  }
}

/** The least the result (or the pane in its place) and the pane as a third column keep, in px (panel.css: the same). */
const RESULT_MIN = 320;
const ASIDE_MIN = 280;

/** The least the editor and the result under it keep, in px (panel.css: the same). */
const ROW_MIN = 120;

/** The splitters (ui/splitter.ts, docs/UI.md → The Code console): narrow, the editor's height; wide, its width and the
 * pane's when it is a third column, or its height when the result is under it. Each sets a custom property of the
 * console's grid (panel.css does the layout and keeps the bounds when the window changes) and keeps its share
 * (code.state.ts → split). */
function splitters(r: { root: HTMLElement; strip: HTMLElement; acts: HTMLElement; status: HTMLElement; aside: HTMLElement; output: HTMLElement;
  height: HTMLElement; width: HTMLElement; asideWidth: HTMLElement; below: HTMLElement }, ed: Editor) {
  const ide = r.root;
  const draw = () => {
    const set = (name: string, v: string | null) => (v === null ? ide.style.removeProperty(name) : ide.style.setProperty(name, v));
    set('--ed-f', split.ed === null ? null : String(split.ed));
    set('--aside-w', split.aside === null ? null : `${split.aside * 100}%`);
    set('--ed-h', split.height === null ? null : `${split.height * 100}vh`);
    // the rows of the editor and the result under it, shares of the room between the strip and the status bar
    set('--ed-r', split.below === null ? null : `${split.below * 100}fr`);
    set('--res-r', split.below === null ? null : `${(1 - split.below) * 100}fr`);
  };
  draw();
  const rtl = () => getComputedStyle(ide).direction === 'rtl';
  const shown = (el: HTMLElement) => el.getBoundingClientRect().width > 0;
  const width = (el: Element) => el.getBoundingClientRect().width;
  const height = (el: Element) => el.getBoundingClientRect().height;
  // the editor's column is never narrower than its strip, which never wraps (its label changes with the language and the mode)
  const stripMin = () => [...r.strip.children].reduce((w, c) => {
    const s = getComputedStyle(c);
    return w + width(c) + (c === r.acts ? 0 : parseFloat(s.marginInlineStart) + parseFloat(s.marginInlineEnd)); // the actions' margin is auto
  }, 0);
  // the room the editor shares with its neighbour: the tab, less the pane when it is a third column
  const shared = () => width(ide) - (shown(r.aside) && shown(r.output) ? width(r.aside) : 0);
  const keep = (s: Partial<typeof split>, done: boolean) => { Object.assign(split, s); draw(); if (done) keepSplit(s); };

  r.height.replaceWith(Object.assign(splitter({
    label: _t('Resize the editor'), axis: 'y',
    measure: () => {
      const total = innerHeight;
      const min = parseFloat(getComputedStyle(ed.ta).minHeight) || 0;
      return { size: ed.ta.getBoundingClientRect().height, min, max: total * 0.7, total };
    },
    sign: () => 1,
    resize: (px, done) => keep({ height: px / innerHeight }, done),
    reset: () => keep({ height: null }, true),
  }), { className: 'splitter ide-sash-h' }));
  r.width.replaceWith(Object.assign(splitter({
    label: _t('Resize the editor'), axis: 'x',
    measure: () => {
      const total = shared();
      return { size: width(ed.root), min: Math.ceil(stripMin()), max: total - RESULT_MIN, total };
    },
    sign: () => (rtl() ? -1 : 1),
    resize: (px, done) => keep({ ed: px / shared() }, done),
    reset: () => keep({ ed: null }, true),
  }), { className: 'splitter ide-sash-ed' }));
  r.asideWidth.replaceWith(Object.assign(splitter({
    label: _t('Resize the pane'), axis: 'x',
    measure: () => {
      const total = width(ide);
      return { size: width(r.aside), min: ASIDE_MIN, max: total - Math.ceil(stripMin()) - RESULT_MIN, total };
    },
    sign: () => (rtl() ? 1 : -1),
    resize: (px, done) => keep({ aside: px / width(ide) }, done),
    reset: () => keep({ aside: null }, true),
  }), { className: 'splitter ide-sash-aside' }));
  const rows = () => height(ide) - height(r.strip) - height(r.status); // what the editor shares with the result (or the pane) under it
  r.below.replaceWith(Object.assign(splitter({
    label: _t('Resize the editor'), axis: 'y',
    measure: () => ({ size: height(ed.root), min: ROW_MIN, max: rows() - ROW_MIN, total: rows() }),
    sign: () => 1,
    resize: (px, done) => keep({ below: px / rows() }, done),
    reset: () => keep({ below: null }, true),
  }), { className: 'splitter ide-sash-b' }));
}

/** Selects line `n` (1-based) of the editor. */
function goToLine(ed: Editor, n: number) {
  const lines = ed.ta.value.split('\n');
  const start = lines.slice(0, n - 1).reduce((s, l) => s + l.length + 1, 0);
  ed.ta.focus();
  ed.ta.setSelectionRange(start, start + (lines[n - 1]?.length ?? 0));
}
