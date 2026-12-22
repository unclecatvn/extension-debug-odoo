// Shared by the landing page and the guide: the top bar, the menu, the theme, what comes from GitHub. The landing page's
// other scripts take the names exported here.
export const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const root = document.documentElement;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EASE = 'cubic-bezier(.2, .8, .2, 1)'; // --ease in the stylesheets

const bar = $('header');
const stick = () => bar.classList.toggle('stuck', scrollY > 8);
addEventListener('scroll', stick, { passive: true });
stick();

// The menu, on narrow pages: a link, Escape or a click elsewhere closes it.
const menu = $('#menu'), nav = $('#navigation');
const setMenu = (open) => {
  menu.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
  if (open) $('a', nav).focus();
};
menu.onclick = () => setMenu(!nav.classList.contains('open'));
nav.onclick = () => setMenu(false);
const closeOutside = (e) => {
  if (nav.classList.contains('open') && !menu.contains(e.target) && !nav.contains(e.target)) setMenu(false);
};
addEventListener('pointerdown', closeOutside);
addEventListener('focusin', closeOutside);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

// The theme: the extension's list, kept under one key with the live demo (localStorage.theme, absent: System) and applied
// in <head>, before paint. A choice made in the extension's popup arrives here as a storage event, and one made here
// reaches the extension's frames the same way.
const themes = $('#themes'), choices = $$('button', themes);
const applyTheme = (id) => {
  const now = choices.find((b) => b.value === id) ?? choices[0];
  if (now === choices[0]) delete root.dataset.theme;
  else root.dataset.theme = now.value;
  for (const b of choices) b.setAttribute('aria-checked', b === now);
};
applyTheme(root.dataset.theme);
addEventListener('storage', (e) => { if (e.key === 'theme' || e.key === null) applyTheme(e.newValue); });
themes.onclick = (e) => {
  const id = e.target.closest('button')?.value;
  if (!id) return;
  applyTheme(id);
  try { if (id === 'auto') localStorage.removeItem('theme'); else localStorage.setItem('theme', id); } catch {}
  themes.hidePopover();
};
themes.addEventListener('toggle', (e) => { if (e.newState === 'open') choices.find((b) => b.ariaChecked === 'true').focus(); });
themes.onkeydown = (e) => {
  const i = choices.indexOf(document.activeElement), last = choices.length - 1;
  const to = { ArrowDown: i === last ? 0 : i + 1, ArrowUp: i ? i - 1 : last, Home: 0, End: last }[e.key];
  if (to !== undefined) { e.preventDefault(); choices[to].focus(); }
  else if (e.key === 'Tab') themes.hidePopover(); // back on its button, from where Tab goes on
};
// the swatches: each editor theme's surface and accent, read from its rule in themes.css
for (const { selectorText, style } of [...document.styleSheets].find((s) => s.href?.endsWith('/themes.css'))?.cssRules ?? []) {
  const dot = choices.find((b) => selectorText?.includes(`=${b.value}]`) || selectorText?.includes(`="${b.value}"]`))?.querySelector('i');
  dot?.style.setProperty('--b', style.getPropertyValue('--t-surface'));
  dot?.style.setProperty('--a', style.getPropertyValue('--t-accent'));
}

// The star count and the release's number come from GitHub. Their links work without them.
const github = (path) => fetch('https://api.github.com/repos/unclecatvn/extension-debug-odoo' + path)
  .then((r) => r.ok ? r.json() : Promise.reject(r.status));
github('').then(({ stargazers_count: n }) => {
  if (!n) return;
  for (const el of $$('.stars')) {
    el.textContent = n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : n;
    el.hidden = false;
  }
}).catch(() => {});
const release = $('#release');
if (release) github('/releases/latest').then(({ tag_name }) => { $('b', release).textContent = tag_name; }).catch(() => {});
