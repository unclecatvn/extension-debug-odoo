// Settings (language, theme) in chrome.storage.local: shared by every panel and the toolbar popup (entrypoints/popup).
import { N_, RTL, lang, loadLang, translateDom } from '../i18n/i18n.ts';

// The themes, in the order and groups they are offered (the popup, the website). First Odoo's own colours, then the editor
// themes, like VS Code's: the light ones, the dark ones (names kept as they are, in every language; palettes in
// ui/panel.css, [data-theme=…]).
export const THEME_GROUPS = [
  [['auto', N_('System')], ['light', N_('Light')], ['dark', N_('Dark')]],
  [['github-light', 'GitHub Light'], ['solarized-light', 'Solarized Light']],
  [['github-dark', 'GitHub Dark'], ['dracula', 'Dracula'], ['monokai', 'Monokai'], ['one-dark', 'One Dark Pro'], ['nord', 'Nord'],
    ['solarized-dark', 'Solarized Dark'], ['catppuccin', 'Catppuccin Mocha']],
] as const;
export type Theme = (typeof THEME_GROUPS)[number][number][0];
export const THEMES: readonly Theme[] = THEME_GROUPS.flat().map(([id]) => id);
export const isTheme = (t: unknown): t is Theme => (THEMES as readonly unknown[]).includes(t);

export interface Settings { lang?: string; theme?: string }

export const applyTheme = (theme: unknown) => {
  if (theme !== 'auto' && isTheme(theme)) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
};

/** Reads the settings and applies the theme; call before the first render. Later changes apply live. */
export async function loadSettings(): Promise<Settings> {
  const saved = (await chrome.storage.local.get(['lang', 'theme']).catch(() => ({}))) as Settings;
  applyTheme(saved.theme);
  chrome.storage.onChanged.addListener((ch) => {
    if (ch.theme) applyTheme(ch.theme.newValue);
    if (ch.lang) location.reload(); // everything is rendered through _t: reload is simplest
  });
  return saved;
}

/** An extension page's start (panel, popup): the settings read and the theme applied, the language loaded (every _t()
 * needs its catalog), the page's lang / dir set and its markup translated. → the settings. */
export async function bootPage(): Promise<Settings> {
  const settings = await loadSettings();
  await loadLang(settings.lang);
  Object.assign(document.documentElement, { lang, dir: RTL.has(lang) ? 'rtl' : 'ltr' });
  translateDom();
  return settings;
}
