// The top bar of both pages: the narrow page's menu, the theme, what comes from GitHub.
import { $, $$, root } from './page.js';
import { menu } from './menu.js';

const bar = $('header');
const over = bar.matches('.over'); // it lies on the hero, on its ground, until the page moves
const stick = () => {
  const stuck = scrollY > 8;
  bar.classList.toggle('stuck', stuck);
  if (over) bar.dataset.ground = stuck ? 'page' : 'flood';
};
addEventListener('scroll', stick, { passive: true });
stick();

// The links, on narrow pages: a link, Escape or a click elsewhere closes it.
const burger = $('#menu'), nav = $('#navigation');
const setLinks = (open) => {
  burger.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
  if (open) $('a', nav).focus();
};
burger.onclick = () => setLinks(!nav.classList.contains('open'));
nav.onclick = () => setLinks(false);
const closeOutside = (e) => {
  if (nav.classList.contains('open') && !burger.contains(e.target) && !nav.contains(e.target)) setLinks(false);
};
addEventListener('pointerdown', closeOutside);
addEventListener('focusin', closeOutside);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setLinks(false); burger.focus(); }
});

// The theme: the extension's list, kept under one key with the live demo (localStorage.theme, absent: System) and applied
// in <head>, before paint. A choice made in the extension's popup arrives here as a storage event, and one made here
// reaches the extension's frames the same way.
const themes = $('#themes');
const markTheme = menu(themes, (id) => {
  applyTheme(id);
  try { if (id === 'auto') localStorage.removeItem('theme'); else localStorage.setItem('theme', id); } catch {}
});
const applyTheme = (id) => {
  const now = $$('button', themes).some((b) => b.value === id) ? id : 'auto';
  if (now === 'auto') delete root.dataset.theme;
  else root.dataset.theme = now;
  $('meta[name="theme-color"]').content = getComputedStyle(root).backgroundColor; // the browser's own bar
  markTheme(now);
};
applyTheme(root.dataset.theme);
addEventListener('storage', (e) => { if (e.key === 'theme' || e.key === null) applyTheme(e.newValue); });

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
