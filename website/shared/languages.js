// Language: each of the extension's ten has its own page for search engines to index, English at / and the others at
// /<lang>/ (npm run website writes them from index.html and i18n/<lang>.json). The page's language is <html lang>; picking
// another goes to its page. Storage can be blocked: the page still works.
import { $, root } from './page.js';

const box = $('#lang'), button = $('button', box), list = $('ul', box), langs = [...list.children];
const here = langs.find((o) => o.dataset.lang === root.lang);
const goTo = (lang) => (lang === 'en' ? '/' : `/${lang}/`) + location.hash;
for (const o of langs) o.setAttribute('aria-selected', o === here);
button.title = here.textContent;
$('.code', button).textContent = root.lang.slice(0, 2).toUpperCase();

// A first visit to the English page goes to the saved choice, else the browser's language. The other pages stay: a link to
// one means that one.
if (root.lang === 'en') {
  const base = (lang) => lang.toLowerCase().split('-')[0];
  let want;
  try { want = localStorage.lang; } catch {}
  for (const l of navigator.languages) want ??= langs.find((o) => base(o.dataset.lang) === base(l))?.dataset.lang;
  if (want !== 'en' && langs.some((o) => o.dataset.lang === want)) location.replace(goTo(want));
}

// The list: a click or Enter picks, arrows move, Escape or a click elsewhere closes.
const show = (on) => { list.hidden = !on; button.setAttribute('aria-expanded', on); if (on) here.focus(); };
button.onclick = () => show(list.hidden);
list.onclick = (e) => {
  const lang = e.target.closest('[data-lang]')?.dataset.lang;
  if (!lang) return;
  try { localStorage.lang = lang; } catch {}
  if (lang !== root.lang) location.href = goTo(lang);
  show(false);
  button.focus();
};
box.onkeydown = (e) => {
  if (list.hidden) return;
  const i = langs.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: langs.length - 1 }[e.key];
  if (step) { e.preventDefault(); langs[(Math.max(0, i) + step) % langs.length].focus(); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
  else if (e.key === 'Escape') { show(false); button.focus(); }
};
box.addEventListener('focusout', (e) => { if (!box.contains(e.relatedTarget)) show(false); });
addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) show(false); });
