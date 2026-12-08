// npm run check:ui — the measurable rules of docs/UI.md, read from src/ui/panel.css:
// - contrast (WCAG 2.2 AA): text ≥ 4.5:1, field borders and the focus ring ≥ 3:1, in the light and dark themes and in
//   each editor theme. An editor theme reproduces a published palette (Solarized, Nord…): its text, borders and focus
//   ring must pass like everyone's, the palette's own colours (accent, status, keyword) are listed as notes.
// - scales: spacing, corner radius, font size, weight and line height take their values from the scales, and no colour
//   is written outside the :root palettes.
// - icons: every icon named in src/ (data-icon="…", dataset.icon = '…', icon('…'), a mark's icon) is drawn in the set.
// --strict (what `npm run check:ui` runs) exits 1 on a finding; without it the script only reports. --list prints
// every line off a scale and every note.
import assert from 'node:assert/strict';
import { glob, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const FILE = 'src/ui/panel.css';
const TEXT = 4.5;
const UI = 3;
const STATUS = ['ok', 'warn', 'err', 'info'];
/** Each palette colour as text on the three backgrounds it is written on: a card, the canvas, its own tint.
    foreground, background, minimum, required of every theme (else: of the light and dark themes, a note elsewhere) */
const PAIRS: [fg: string, bg: string, min: number, core: boolean][] = [
  ['--fg', '--surface', TEXT, true], ['--fg', '--bg', TEXT, true],
  ['--muted', '--surface', TEXT, true], ['--muted', '--bg', TEXT, true], ['--muted', '--accent-soft', TEXT, false], // a highlighted suggestion's meta, a marked line's number
  ['--on-accent', '--accent', TEXT, true], // a main button's label, the open tab, a selected row: all its text, its marks and its focus ring
  ['--border', '--surface', UI, true], ['--border', '--bg', UI, true],
  ['--focus', '--surface', UI, true], ['--focus', '--bg', UI, true],
  ...['accent', ...STATUS].flatMap((c) => ['--surface', '--bg', `--${c}-soft`].map((bg): [string, string, number, boolean] => [`--${c}`, bg, TEXT, false])),
  ['--kw', '--surface', TEXT, false],
  // the Code tab's editor: each colour of the code on the surface, on the caret's line and on an error's line
  ...['kw', 'var', 'type', 'fn', 'str', 'num', 'comment'].flatMap((c) => ['--surface', '--tint', '--err-soft'].map((bg): [string, string, number, boolean] => [`--code-${c}`, bg, TEXT, false])),
  ['--muted', '--tint', TEXT, false], ['--fg', '--tint', TEXT, true], // its line numbers; a table's head
];
const SPACING = [1, 2, 4, 6, 8, 12, 16, 24, 32, 48]; // px; 1 is the hairline (to sit on a border or cancel one)
const RADIUS = [4, 8, 12, 999]; // px: small boxes, controls (--r), cards, pills
const WEIGHTS = ['400', '600', 'normal', 'inherit'];

type RGB = [number, number, number];
type Vars = Record<string, string>;
const hex = (h: string): RGB => {
  const s = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
};
const luminance = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
assert.equal(contrast(hex('000'), hex('fff')).toFixed(2), '21.00');
assert.equal(contrast(hex('777'), hex('fff')).toFixed(2), '4.48'); // the grey that just misses AA on white

/** "a, f(b, c), d" → its three arguments */
function args(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    else if (s[i] === ',' && !depth) { out.push(s.slice(start, i).trim()); start = i + 1; }
  }
  return [...out, s.slice(start).trim()];
}
/** A palette value as a colour: #hex, var(), light-dark(), color-mix(in srgb); null when not defined or not opaque. */
function color(value: string | undefined, vars: Vars, dark: boolean): RGB | null {
  const v = value?.trim() ?? '';
  let m: RegExpExecArray | null;
  if ((m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v))) return hex(m[1]!);
  if ((m = /^var\((--[\w-]+)\)$/.exec(v))) return color(vars[m[1]!], vars, dark);
  if ((m = /^light-dark\((.*)\)$/.exec(v))) return color(args(m[1]!)[dark ? 1 : 0], vars, dark);
  if ((m = /^color-mix\(in srgb,(.*)\)$/.exec(v))) {
    const [a, b] = args(m[1]!).map((p) => /^(.*?)(?:\s+([\d.]+)%)?$/.exec(p)!);
    const [ca, cb] = [color(a?.[1], vars, dark), color(b?.[1], vars, dark)];
    if (!ca || !cb) return null;
    const share = a?.[2] ? Number(a[2]) / 100 : b?.[2] ? 1 - Number(b[2]) / 100 : 0.5;
    return ca.map((x, i) => x * share + cb[i]! * (1 - share)) as RGB;
  }
  return null;
}

const css = (await readFile(join(import.meta.dirname, '..', FILE), 'utf8'))
  .replace(/url\(\s*(["'])[\s\S]*?\1\s*\)/g, 'url()') // icons: an SVG's own numbers and colours
  .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')); // comments, their line breaks kept for the line numbers
let seen = 0;
let line = 1;
const lineAt = (i: number) => { for (; seen < i; seen++) if (css[seen] === '\n') line++; return line; };

/** What a declaration breaks, and the values at fault; null when it follows the scales. */
function offScale(prop: string, value: string): [rule: string, values: string[]] | null {
  const px = [...value.matchAll(/(-?[\d.]+)px/g)].map((m) => Math.abs(Number(m[1])));
  const off = (scale: number[]) => px.filter((n) => n && !scale.includes(n)).map((n) => `${n}px`);
  if (/^(padding|margin)(-|$)|^(row-|column-)?gap$/.test(prop)) return off(SPACING).length ? ['spacing', off(SPACING)] : null;
  if (/radius$/.test(prop)) return off(RADIUS).length ? ['radius', off(RADIUS)] : null;
  if (prop === 'font-size') return /^(var\(--fs-\w+\)|0|inherit)$/.test(value) ? null : ['font size', [value]];
  if (prop === 'font') return px.length ? ['font size', [value]] : null;
  if (prop === 'font-weight') return WEIGHTS.includes(value) ? null : ['weight', [value]];
  if (prop === 'line-height') return /^(var\(--lh(-code)?\)|[01]|normal|inherit)$/.test(value) ? null : ['line height', [value]];
  const literal = value.match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)|\b(?:white|black)\b/gi);
  return literal ? ['colour', literal] : null;
}

let base: Vars = {};
let mixed: Vars = {}; // what every editor theme mixes from its own colours (the soft backgrounds)
const editor: [name: string, vars: Vars, dark: boolean][] = [];
const offs: { rule: string; values: string[]; where: string }[] = [];
for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
  const selector = m[1]!.trim();
  const vars: Vars = {};
  let at = m.index + m[1]!.length + 1;
  for (const d of m[2]!.split(';')) {
    const colon = d.indexOf(':');
    const [prop, value] = [d.slice(0, colon).trim(), d.slice(colon + 1).trim()];
    if (colon > 0 && selector.startsWith(':root')) vars[prop] = value;
    else if (colon > 0) {
      const found = offScale(prop, value);
      if (found) offs.push({ rule: found[0], values: found[1], where: `${FILE}:${lineAt(at + d.length - d.trimStart().length)}  ${prop}: ${value}` });
    }
    at += d.length + 1;
  }
  const name = /^:root\[data-theme=([\w-]+)\]$/.exec(selector)?.[1];
  if (selector === ':root') base = vars;
  else if (selector.startsWith(':root:where([data-theme]:not(')) mixed = vars;
  else if (name && Object.keys(vars).some((k) => k.startsWith('--'))) editor.push([name, vars, vars['color-scheme'] === 'dark']);
}
assert.ok(base['--fg'] && editor.length, `${FILE}: the :root palettes were not found`);

const themes: [name: string, vars: Vars, dark: boolean, own: boolean][] = [['light', base, false, true], ['dark', base, true, true],
  ...editor.map(([name, vars, dark]): [string, Vars, boolean, boolean] => [name, { ...base, ...mixed, ...vars }, dark, false])];
const fails: string[] = [];
const notes: string[] = [];
for (const token of new Set(PAIRS.map(([fg]) => fg))) if (!base[token]) fails.push(`${token.padEnd(34)} not defined`);
for (const [name, vars, dark, own] of themes) {
  for (const [fg, bg, min, core] of PAIRS) {
    const [a, b] = [color(vars[fg], vars, dark), color(vars[bg], vars, dark)];
    if (!base[fg] || (a && b && contrast(a, b) >= min)) continue;
    (core || own ? fails : notes).push(`${name.padEnd(16)} ${`${fg} on ${bg}`.padEnd(26)} ${a && b ? contrast(a, b).toFixed(2) : 'unreadable'}  needs ${min}`);
  }
}

// icons: the names the source uses against the ones the stylesheet draws
const drawn = new Set([...css.matchAll(/\[data-icon=([\w-]+)\]/g)].map((m) => m[1]!));
const unknown: string[] = [];
for await (const file of glob('src/**/*.{ts,html}', { cwd: join(import.meta.dirname, '..') })) {
  const text = await readFile(join(import.meta.dirname, '..', file), 'utf8');
  const used = [...text.matchAll(/data-icon="([\w-]+)"|dataset\.icon = '([\w-]+)'|\bicon\('([\w-]+)'|'[✓✗●◐○⚠★⟳]': '([\w-]+)'/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]!);
  // a name chosen among several: { guide: 'help', … }[which]
  for (const m of text.matchAll(/dataset\.icon = \{([^}]*)\}/g)) used.push(...[...m[1]!.matchAll(/: '([\w-]+)'/g)].map((x) => x[1]!));
  for (const name of new Set(used)) if (!drawn.has(name)) unknown.push(`${file}: ${name}`);
}
assert.ok(drawn.size, `${FILE}: no icon found`);

const listing = process.argv.includes('--list');
console.log(`Contrast, ${themes.length} themes: ${fails.length} below the minimum`);
for (const f of fails) console.log(`  ${f}`);
console.log(`  + ${notes.length} notes: colours an editor theme takes from its published palette`);
if (listing) for (const n of notes) console.log(`    ${n}`);
console.log(`Scales: ${offs.length} declarations off them`);
for (const rule of new Set(offs.map((o) => o.rule))) {
  const count = new Map<string, number>();
  for (const o of offs) if (o.rule === rule) for (const v of o.values) count.set(v, (count.get(v) ?? 0) + 1);
  const values = [...count].sort((a, b) => b[1] - a[1]).map(([v, n]) => `${v} ×${n}`);
  console.log(`  ${rule.padEnd(12)} ${String(offs.filter((o) => o.rule === rule).length).padStart(3)}  ${values.slice(0, 12).join(' · ')}${values.length > 12 ? ' …' : ''}`);
}
if (listing) for (const o of offs) console.log(`    ${o.where}`);

console.log(`Icons: ${drawn.size} in the set, ${unknown.length} named in src/ and not drawn`);
for (const u of unknown) console.log(`  ${u}`);

const findings = fails.length + offs.length + unknown.length;
if (findings && process.argv.includes('--strict')) process.exit(1);
console.log(findings ? `${findings} findings (--list prints every line)` : '✓ the stylesheet follows docs/UI.md: contrast, scales and icons');
