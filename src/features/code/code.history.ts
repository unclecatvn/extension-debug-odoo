// Automatic run history: inspect a saved result, restore its code without running, or save it as a named snippet.
// Historical rendering makes no server calls: older values must not be mixed with today's records or metadata.
import { _t } from '../../i18n/i18n.ts';
import { errBox, loading, marks } from '../../ui/components.ts';
import type { HistoryEntry } from './code.history.logic.ts';
import { readCode } from './code.editor.ts';
import { plainView, resultView } from './code.result.ts';
import { tpl } from './code.ui.ts';
import { button, text } from '../../ui/parts.ts';

export interface HistoryActions {
  select(id: number): void;
  restore(entry: HistoryEntry): void;
  save(entry: HistoryEntry): void;
  clear(): void;
}

/** The file the editor gives the language (code.tab.ts: its file tabs). */
const file = (entry: HistoryEntry) => entry.lang === 'python' ? 'console.py' : 'console.js';
/** How it ran, in the words of a result's summary (code.result.ts → resultView): what became of its writes. */
function ran(entry: HistoryEntry, ok: boolean): string {
  if (entry.mode === 'read') return _t('read-only');
  if (entry.mode === 'dry') return entry.lang === 'python' ? '' : _t('dry run'); // Python's rollback is not said, as in the summary
  if (entry.lang === 'python') return ok ? _t('saved') : '';
  return ok ? _t('writes committed') : ''; // JavaScript that failed: what it sent before is not known here
}
const ok = (entry: HistoryEntry) => entry.outcome.kind === 'error' ? false : entry.outcome.kind === 'result' ? entry.outcome.result.ok : entry.outcome.ok;
/** When it completed, in the user's language and time zone. */
function when(entry: HistoryEntry) {
  try {
    return new Intl.DateTimeFormat(entry.fmt.lang.replace('_', '-'), { timeStyle: 'medium', timeZone: entry.fmt.tz || undefined }).format(entry.completedAt);
  } catch { return new Date(entry.completedAt).toISOString(); }
}

export function historyPane(entries: readonly HistoryEntry[], selected: number | null, actions: HistoryActions): { root: HTMLElement; clear: HTMLButtonElement } {
  const r = tpl('history', { root: HTMLDivElement, clear: HTMLButtonElement, list: HTMLDivElement, detail: HTMLDivElement }).refs;
  r.clear.disabled = !entries.length;
  r.clear.addEventListener('click', () => actions.clear()); // in memory, nothing on the server: done at once (docs/UI.md → Actions and safety)
  if (!entries.length) r.list.append(text(_t('No completed runs yet.'), 'muted'));
  const picked = entries.find((entry) => entry.id === selected);
  for (const entry of entries) {
    // one line: ✓ / ✗, the time, the code's first line (cut to the room left); how it ran is said by the run opened
    const line = tpl('history-entry', { pick: HTMLButtonElement, mark: HTMLSpanElement, time: HTMLSpanElement, code: HTMLElement }).refs;
    line.mark.append(...marks(ok(entry) ? '✓' : '✗'));
    line.mark.className = ok(entry) ? 'ok-text' : 'err-text';
    line.time.textContent = when(entry);
    line.code.textContent = entry.code.split('\n')[0]!.slice(0, 80);
    line.pick.setAttribute('aria-pressed', String(picked === entry));
    line.pick.addEventListener('click', () => actions.select(entry.id));
    r.list.append(line.pick);
  }
  if (picked) r.detail.append(historyDetail(picked, actions));
  else if (entries.length) r.detail.append(text(_t('Choose a run to inspect its code and result.'), 'muted'));
  r.detail.hidden = !entries.length;
  return { root: r.root, clear: r.clear };
}

/** The run opened: one line (the file, so its language, and what it ran on; Restore code and Save as snippet… at its
 * end), its code as the editor paints it, then its result as the result's panel shows it (its summary says how long
 * and how it ran). */
function historyDetail(entry: HistoryEntry, actions: HistoryActions): HTMLElement {
  const r = tpl('history-detail', { root: HTMLDivElement, file: HTMLElement, screen: HTMLSpanElement, actions: HTMLDivElement, code: HTMLDivElement, output: HTMLDivElement }).refs;
  r.file.textContent = file(entry);
  r.screen.textContent = entry.screen.model
    ? `${entry.screen.model} · ${entry.screen.resId ? _t('record #%s', entry.screen.resId) : _t('no record opened')}${entry.screen.ids.length ? ` · ${_t('%s selected', entry.screen.ids.length)}: ${entry.screen.ids.join(', ')}` : ''}`
    : _t('no model on this screen');
  r.actions.append(button(_t('Restore code'), () => actions.restore(entry)), button(_t('Save as snippet…'), () => actions.save(entry), 'chip'));
  const outcome = entry.outcome;
  r.code.replaceWith(readCode(entry.code, _t('Executed code'), entry.lang, outcome.kind === 'result' ? outcome.result.error?.line ?? null : null));
  const how = (ok: boolean) => [_t('%s ms', entry.durationMs), ran(entry, ok)].filter(Boolean);
  const clipped = () => text(_t('This error was cut short to fit in the history.'), 'muted');
  if (outcome.kind === 'error') {
    r.output.append(plainView(false, how(false), [errBox(outcome.error), ...outcome.clipped ? [clipped()] : []]));
  } else if (outcome.kind === 'omitted') {
    r.output.append(plainView(outcome.ok, how(outcome.ok), [
      text(outcome.reason === 'size'
        ? _t('Result too large to keep in history; the code and run details are kept.')
        : _t('Result could not be saved in history; the code and run details are kept.'), 'muted'),
      ...outcome.error ? [errBox(outcome.error)] : [],
      ...outcome.clipped ? [clipped()] : [],
    ]));
  } else {
    r.output.append(loading());
    void resultView(outcome.result, entry.fmt, { lang: entry.lang, refreshed: entry.refreshed, snapshot: true })
      .then((panel) => r.output.replaceChildren(panel))
      .catch((error: unknown) => r.output.replaceChildren(errBox(error)));
  }
  return r.root;
}
