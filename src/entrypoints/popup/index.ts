// Toolbar popup (only enabled on Odoo pages, see entrypoints/background) and options page: language, theme, shortcuts, and
// (popup only) the page's host, Odoo version, database, debug mode, keep it on.
import { applyTheme, isTheme, loadSettings, type Theme } from '../../extension/settings.ts';
import { LANGS, N_, RTL, _t, lang, loadLang, translateDom } from '../../i18n/i18n.ts';
import { pageDebug, pageDebugMode } from '../../injected/debug-mode.ts';
import { setTab } from '../../extension/run-in-tab.ts';
import type { Json } from '../../contracts/json.ts';
import { sessionInfo } from '../../odoo/reads.ts';
import { rpc } from '../../odoo/rpc.ts';
import { copyText } from '../../ui/clipboard.ts';
import { $, roving } from '../../ui/dom.ts';
import { menu, menuButton, type MenuEntry } from '../../ui/menu.ts';
import { templates } from '../../ui/template.ts';
import html from './popup.tpl.html';

// Odoo's own three, then the editor themes: the light ones, the dark ones (names kept as they are, in every language).
const ODOO_THEMES: [Theme, string][] = [['auto', N_('System')], ['light', N_('Light')], ['dark', N_('Dark')]];
const EDITOR_THEMES: [Theme, string][][] = [[['github-light', 'GitHub Light'], ['solarized-light', 'Solarized Light']],
  [['github-dark', 'GitHub Dark'], ['dracula', 'Dracula'], ['monokai', 'Monokai'], ['one-dark', 'One Dark Pro'], ['nord', 'Nord'], ['solarized-dark', 'Solarized Dark'],
    ['catppuccin', 'Catppuccin Mocha']]];

const saved = await loadSettings();
await loadLang(saved.lang);
Object.assign(document.documentElement, { lang, dir: RTL.has(lang) ? 'rtl' : 'ltr' });
translateDom();
const tpl = templates(html, translateDom);
$('#version').textContent = `v${chrome.runtime.getManifest().version}`;

/** Segmented control: one button per [value, label, title?], `current` highlighted. */
function segmented<V extends string>(box: HTMLElement, options: [V, string, string?][], current: V, onPick: (v: V) => void) {
  const focused = box.contains(document.activeElement); // drawn again: the focus stays on the chosen one
  box.replaceChildren(...options.map(([value, label, title]) => {
    const { button } = tpl('seg-option', { button: HTMLButtonElement }).refs;
    button.textContent = label;
    if (title) button.title = title;
    button.classList.toggle('on', value === current);
    button.setAttribute('aria-checked', String(value === current));
    button.tabIndex = value === current ? 0 : -1;
    button.addEventListener('click', () => { segmented(box, options, value, onPick); onPick(value); });
    return button;
  }));
  if (focused) box.querySelector<HTMLElement>('.on')?.focus();
}
roving($('#debug'), 'button', () => 'xy', true);

/** A select: `btn` shows the chosen label and opens a menu (ui/menu.ts) under it, built again on each opening. */
function select(btn: HTMLButtonElement, label: string, entries: () => readonly MenuEntry[], shown: () => string) {
  const m = menu(label);
  btn.after(m);
  menuButton(btn, m, entries);
  const text = btn.querySelector('span')!;
  text.textContent = shown();
  return () => { text.textContent = shown(); };
}
select($<HTMLButtonElement>('#lang'), _t('Language'),
  () => Object.entries(LANGS).map(([code, name]) => ({ label: name, checked: code === lang, pick: () => { void chrome.storage.local.set({ lang: code }); } })), // loadSettings reloads the page
  () => LANGS[lang as keyof typeof LANGS] ?? lang);
let theme: Theme = isTheme(saved.theme) ? saved.theme : 'auto';
const themeEntry = ([value, name]: [Theme, string], odoo = false): MenuEntry => ({ label: odoo ? _t(name) : name, checked: value === theme,
  pick: () => { theme = value; applyTheme(value); void chrome.storage.local.set({ theme: value }); showTheme(); } }); // every open panel follows
const themeName = () => [...ODOO_THEMES, ...EDITOR_THEMES.flat()].find(([v]) => v === theme)?.[1] ?? theme;
const showTheme = select($<HTMLButtonElement>('#theme'), _t('Theme'),
  () => [...ODOO_THEMES.map((t) => themeEntry(t, true)), ...EDITOR_THEMES.flatMap((group) => [null, ...group.map((t) => themeEntry(t))])],
  () => (ODOO_THEMES.some(([v]) => v === theme) ? _t(themeName()) : themeName()));

// Keyboard shortcuts (manifest "commands"): as set in chrome://extensions/shortcuts, where Change leads.
const COMMANDS: Record<string, string> = { 'toggle-panel': N_('Show / hide the panel'), 'popout-panel': N_('Open the panel in its own window'), 'toggle-debug': N_('Debug mode on / off') };
/** The keys of a shortcut as caps: macOS gives glyphs ("⌥⇧0", one key a character), elsewhere "Alt+Shift+O". */
const caps = (shortcut: string) => (shortcut.includes('+') ? shortcut.split('+') : [...shortcut]);
const all = await chrome.commands.getAll();
const found = Object.keys(COMMANDS).map((name) => all.find((c) => c.name === name)).filter((c) => !!c); // panel first
$('#shortcuts').replaceChildren(...found.map((c) => {
  const { root, refs } = tpl('shortcut', { label: HTMLElement, keys: HTMLElement });
  refs.label.textContent = _t(COMMANDS[c.name!] ?? '');
  if (!c.shortcut) refs.keys.textContent = _t('Not set');
  else {
    const combo = tpl('combo', { combo: HTMLElement }).refs.combo;
    combo.append(...caps(c.shortcut).map((k) => { const { key } = tpl('key', { key: HTMLElement }).refs; key.textContent = k; return key; }));
    refs.keys.append(combo);
  }
  return root;
}));
$('#edit-shortcuts').addEventListener('click', () => { void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); });

// "This page" only makes sense in the toolbar popup, not on the options page.
type DebugMode = '0' | '1' | 'assets';
const [tab] = chrome.extension.getViews({ type: 'popup' }).includes(window) ? await chrome.tabs.query({ active: true, currentWindow: true }) : [];
if (tab?.id != null) {
  const tabId = tab.id;
  setTab(tab); // sessionInfo() / rpc() below run in this tab, with its session
  // the page's host, Odoo version and database: a row each, the full value on hover
  const setRow = (row: string, id: string, value?: string) => {
    const el = $(`#${id}`);
    el.textContent = value ?? '';
    el.title = value ? `${value}\n${_t('Double-click to copy')}` : '';
    $(`#${row}`).hidden = !value;
  };
  // double-click a value (Enter / Space on it: a keyboard click has detail 0) to copy it; ✓ on its row for a second
  for (const [row, id] of [['host-row', 'host'], ['version-row', 'odoo-version'], ['db-row', 'db']] as const) {
    const copy = () => { const el = $(`#${id}`); void copyText(el.textContent ?? '').then(() => { $(`#${row}`).classList.add('copied'); setTimeout(() => $(`#${row}`).classList.remove('copied'), 1000); }); };
    $(`#${id}`).addEventListener('dblclick', copy);
    $(`#${id}`).addEventListener('click', (e) => { if (e.detail === 0) copy(); });
  }
  setRow('host-row', 'host', tab.url ? new URL(tab.url).host : '');
  const show = (version?: string, db?: string) => { setRow('version-row', 'odoo-version', version); setRow('db-row', 'db', db); };
  show('…');
  // Logged in: the session info has both. Logged out (login page): the version only, the database comes with a session.
  sessionInfo().then((i) => show(i.server_version, i.db),
    () => rpc<{ server_version?: Json }>('/web/webclient/version_info', {}).then((v) => show(String(v.server_version ?? '')), () => show()));
  // Odoo's debug mode of this tab: reloads it with ?debug=0 / 1 / assets (Odoo keeps it in the session)
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: pageDebugMode })
    .catch(() => []); // not scriptable (chrome:// …): no current mode shown
  const debug = res?.result ?? '';
  const current: DebugMode = debug.split(',').includes('assets') ? 'assets' : debug ? '1' : '0';
  const setMode = async (mode: DebugMode) => {
    await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: pageDebug, args: [mode] }).catch(() => {});
    window.close();
  };
  // Keep it on: { origin → '1' | 'assets' } in storage, applied by the launcher to every page opened without ?debug=
  const origin = tab.url ? new URL(tab.url).origin : '';
  const { autoDebug = {} } = (await chrome.storage.local.get('autoDebug')) as { autoDebug?: Record<string, string> };
  const keep = (mode: DebugMode | false) => {
    if (mode && mode !== '0') autoDebug[origin] = mode; else delete autoDebug[origin];
    return chrome.storage.local.set({ autoDebug });
  };
  const box = $<HTMLInputElement>('#keep');
  box.checked = !!autoDebug[origin];
  box.addEventListener('change', async () => {
    await keep(box.checked && (current === '0' ? '1' : current));
    if (box.checked && current === '0') await setMode('1');
  });
  segmented<DebugMode>($('#debug'), [['0', 'Off', _t('Turn Debug Off')], ['1', 'Debug', '?debug=1'], ['assets', 'Assets', '?debug=assets']], current, async (mode) => {
    if (box.checked) await keep(mode); // off: not kept any more
    await setMode(mode);
  });
  $('#page').hidden = false;
}
