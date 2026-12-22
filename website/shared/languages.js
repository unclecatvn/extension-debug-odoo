// Language: each of the extension's ten has its own page for search engines to index, English at / and the others at
// /<lang>/ (npm run website writes them from i18n/<lang>.json). The page's language is <html lang>; picking another goes to
// its page. Storage can be blocked: the page still works.
import { $, $$, root } from './page.js';
import { menu } from './menu.js';

const list = $('#languages'), langs = $$('button', list).map((b) => b.value);
const goTo = (lang) => (lang === 'en' ? '/' : `/${lang}/`) + location.hash;
menu(list, (lang) => {
  try { localStorage.lang = lang; } catch {}
  if (lang !== root.lang) location.href = goTo(lang);
})(root.lang);
$('#language').title = $('[aria-checked="true"]', list).textContent;

// A first visit to the English page goes to the saved choice, else the browser's language. The other pages stay: a link to
// one means that one.
if (root.lang === 'en') {
  const base = (lang) => lang.toLowerCase().split('-')[0];
  let want;
  try { want = localStorage.lang; } catch {}
  for (const l of navigator.languages) want ??= langs.find((o) => base(o) === base(l));
  if (want !== 'en' && langs.includes(want)) location.replace(goTo(want));
}
