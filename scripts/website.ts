// npm run website: website/ → website/dist/, the site as it is published (not committed). --out=<folder>: there instead.
//   pages/home.html   → /, and /<lang>/ for each i18n/<lang>.json, so that search engines index each language
//   pages/guide.html  → /debug-mode/
//   pages/*.css, *.js → one minified file each, with what they import from shared/ and sections/
//   themes.css        ← the editor themes' palettes of the panel (src/ui/panel.css), which the live demo reads too
//   demo/ + ext/      ← the extension itself, built and minified (scripts/build.ts)
//   sitemap.xml       ← the pages above
//   public/, screenshots/ as they are
// In the HTML: <!-- include file key="value" --> puts a file of website/ there, {{key}} is one of its values, and
// <!-- themes -->, <!-- languages -->, <!-- alternates --> are lists written here from the extension's own.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { THEME_GROUPS } from '../src/extension/settings.ts';
import { LANGS as NAMES, RTL } from '../src/i18n/i18n.ts';

const ROOT = join(import.meta.dirname, '../website'), OUT = resolve(process.argv.find((a) => a.startsWith('--out='))?.slice('--out='.length) ?? join(ROOT, 'dist')), SITE = 'https://odoo-debug.unclecatvn.com/';
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');
const write = (file: string, text: string) => {
  mkdirSync(dirname(join(OUT, file)), { recursive: true });
  writeFileSync(join(OUT, file), text);
};
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// ---------- Themes: each editor theme's tokens. What a theme leaves out it has from the panel's :root, a light-dark()
// pair: its own side of it, so that every value is a literal.
const TOKENS = ['bg', 'surface', 'fg', 'muted', 'line', 'accent', 'on-accent', 'ok', 'warn', 'err', 'info'];
const panel = readFileSync(join(ROOT, '../src/ui/panel.css'), 'utf8');
const rule = (selector: string) => { const at = panel.indexOf(`${selector} {`); return panel.slice(at, panel.indexOf('}', at)); };
const token = (css: string, name: string) => css.match(new RegExp(`--${name}: ([^;]+);`))?.[1];
const palette = (theme: string) => {
  const own = rule(`:root[data-theme=${theme}]`), scheme = own.match(/color-scheme: (light|dark);/)?.[1];
  const colors = TOKENS.map((name) => {
    const [, light, dark] = token(rule(':root'), name)?.match(/^light-dark\((#\w+), (#\w+)\)$/) ?? [];
    const value = token(own, name) ?? (scheme === 'dark' ? dark : light);
    if (!scheme || !value?.startsWith('#')) throw new Error(`panel.css: no --${name} for the theme ${theme}`);
    return `--t-${name}:${value}`;
  });
  return `:root[data-theme=${theme}],i[data-theme=${theme}]{color-scheme:${scheme};${colors.join(';')}}\n`;
};
const [site, ...editors] = THEME_GROUPS;
const themesCss = editors.flat().map(([id]) => palette(id)).join('');

// ---------- The lists
const langs = readdirSync(join(ROOT, 'i18n')).map((f) => f.slice(0, -'.json'.length)).sort();
const all = [...langs, 'en'].sort();
const base = (lang: string) => lang.split('-')[0] as keyof typeof NAMES;
const url = (lang: string) => (lang === 'en' ? SITE : `${SITE}${lang}/`);
const LISTS: Record<string, string> = {
  themes: THEME_GROUPS.map((group) => group.map(([id, name]) =>
    `<button type="button" role="menuitemradio" tabindex="-1" value="${id}"><i data-theme="${id}"></i><span${group === site ? ' data-i18n' : ''}>${name}</span></button>`).join('\n')).join('\n<hr>\n'),
  languages: all.map((l) => `<button type="button" role="menuitemradio" tabindex="-1" value="${l}" lang="${l}">${NAMES[base(l)]}</button>`).join('\n'),
  alternates: [...['en', ...langs].map((l) => [l, url(l)]), ['x-default', SITE]].map(([l, href]) => `<link rel="alternate" hreflang="${l}" href="${href}">`).join('\n'),
};

// ---------- The pages
const expand = (html: string): string => html
  .replace(/<!-- include (\S+)(.*?) -->/g, (_, file: string, args: string) => {
    const values = Object.fromEntries([...args.matchAll(/(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, v!.replaceAll('&quot;', '"')]));
    return expand(read(file).trimEnd().replace(/{{(\w+)}}/g, (_, key: string) => values[key] ?? VALUES[key] ?? ''));
  })
  .replace(/<!-- (themes|languages|alternates) -->/g, (_, name: string) => LISTS[name]!)
  .replace(/[ \t]*<!--.*?-->\n?/gs, '');
const VALUES: Record<string, string> = { themeIds: THEME_GROUPS.flat().slice(1).map(([id]) => id).join('|') };

// The inner HTML of each data-i18n element, as [start, end) in html: up to the close tag that balances its open tag.
const textsOf = (html: string) => [...html.matchAll(/<([a-z0-9]+)\b[^>]*\sdata-i18n[^>]*>/g)].map((open): [number, number] => {
  const start = open.index + open[0].length, tag = new RegExp(`<(/?)${open[1]}\\b[^>]*>`, 'g');
  tag.lastIndex = start;
  let depth = 1, end = -1;
  for (let t; depth && (t = tag.exec(html)); end = t.index) depth += t[1] ? -1 : 1;
  if (depth) throw new Error(`no close tag for ${open[0]}`);
  return [start, end];
});
// One replacement in the head; a pattern that no longer matches is a page that changed under this script.
const swap = (page: string, pattern: RegExp, to: (...groups: string[]) => string) => {
  if (!pattern.test(page)) throw new Error(`pages/home.html: ${pattern} not found`);
  return page.replace(pattern, (_, ...groups: string[]) => to(...groups));
};
const translate = (html: string, lang: string) => {
  const dict: Record<string, string> = JSON.parse(read(`i18n/${lang}.json`)), used = new Set<string>(), english: string[] = [];
  const t = (key: string) => { if (key in dict) used.add(key); else english.push(key); return dict[key] ?? key; };
  let page = html;
  for (const [start, end] of textsOf(html).toReversed()) { // from the end: the offsets before stay right
    page = page.slice(0, start) + t(html.slice(start, end).replace(/\s+/g, ' ').trim()) + page.slice(end);
  }
  page = swap(page, /<html lang="en">/, () => `<html lang="${lang}"${RTL.has(base(lang)) ? ' dir="rtl"' : ''}>`);
  page = swap(page, /<title>([^<]*)<\/title>/, (title) => `<title>${t(title!)}</title>`);
  page = swap(page, /(<meta name="description" content=")([^"]*)"/, (pre, text) => `${pre}${attr(t(text!))}"`);
  page = swap(page, /(<link rel="canonical" href=")[^"]*"/, (pre) => `${pre}${url(lang)}"`);
  page = swap(page, /(<meta property="og:url" content=")[^"]*"/, (pre) => `${pre}${url(lang)}"`);
  const unused = Object.keys(dict).filter((key) => !used.has(key));
  for (const [what, keys] of [['not translated', new Set(english)], ['no longer on the page', new Set(unused)]] as const) {
    if (keys.size) console.warn(`i18n/${lang}.json: ${keys.size} ${what}:\n  ${[...keys].join('\n  ')}`);
  }
  return page;
};
const finish = (html: string) => html.replaceAll(' data-i18n', '');

rmSync(OUT, { recursive: true, force: true });
for (const from of ['public', 'screenshots', 'demo']) cpSync(join(ROOT, from), from === 'public' ? OUT : join(OUT, from), { recursive: true });
write('themes.css', themesCss);
const home = expand(read('pages/home.html'));
write('index.html', finish(home));
write('debug-mode/index.html', finish(expand(read('pages/guide.html'))));
for (const lang of langs) write(`${lang}/index.html`, finish(translate(home, lang)));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${
  [...['en', ...langs].map(url), `${SITE}debug-mode/`].map((loc) => `  <url><loc>${loc}</loc></url>`).join('\n')}
</urlset>
`);

await build({
  entryPoints: ['home.css', 'home.js', 'guide.css', 'guide.js'].map((f) => join(ROOT, 'pages', f)),
  outdir: OUT, bundle: true, minify: true, format: 'esm', target: 'chrome125', charset: 'utf8', logLevel: 'warning',
});
execFileSync(process.execPath, [join(import.meta.dirname, 'build.ts'), `--out=${join(OUT, 'demo/ext')}`, '--minify'], { stdio: ['ignore', 'ignore', 'inherit'] });
for (const page of ['panel', 'popup']) { // chrome.* of the demo, before the page's own code
  const file = `demo/ext/${page}/index.html`;
  write(file, readFileSync(join(OUT, file), 'utf8').replace('<link', '<link rel="icon" href="../icons/icon-32.png">\n  <script src="../../chrome.js"></script>\n  <link'));
}
console.log(`${OUT}: / and ${langs.length} languages, /debug-mode/, /demo/`);
