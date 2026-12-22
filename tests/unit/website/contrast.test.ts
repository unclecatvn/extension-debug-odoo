// The site's colours (website/shared/tokens.css): in every theme, on every ground, text reads at 4.5:1 and marks at 3:1; and
// no other stylesheet names a colour, or it would stay as it is when the theme changes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { THEMES } from '../../../src/extension/settings.ts';

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
type Vars = Record<string, string>;
type Rgb = [number, number, number];
const varsOf = (css: string, selector: string): Vars => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `no rule ${selector}`);
  return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k!, v!.trim()]));
};

// The few forms the tokens are written in: a hex, var(), light-dark(), color-mix(in srgb, a n%, b)
const split = (args: string) => { // at the commas outside parentheses
  const parts = [''];
  let depth = 0;
  for (const c of args) {
    if (c === ',' && !depth) { parts.push(''); continue; }
    depth += c === '(' ? 1 : c === ')' ? -1 : 0;
    parts[parts.length - 1] += c;
  }
  return parts.map((p) => p.trim());
};
const color = (value: string, vars: Vars, dark: boolean): Rgb => {
  const [, fn, args] = value.match(/^([\w-]+)\((.*)\)$/s) ?? [];
  if (fn === 'var') { assert.ok(vars[args!.slice(2)], `no ${args}`); return color(vars[args!.slice(2)]!, vars, dark); }
  if (fn === 'light-dark') return color(split(args!)[dark ? 1 : 0]!, vars, dark);
  if (fn === 'color-mix') {
    const [, a, b] = split(args!), [, first, share] = a!.match(/^(.*) (\d+)%$/s)!;
    const x = color(first!, vars, dark), y = color(b!, vars, dark), p = Number(share) / 100;
    return x.map((c, i) => c * p + y[i]! * (1 - p)) as Rgb;
  }
  const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  assert.ok(hex, `not a colour: ${value}`);
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
};
const light = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m) as [number, number]; return (x + 0.05) / (y + 0.05); };

const tokens = strip(read('website/shared/tokens.css')), panel = strip(read('src/ui/panel.css'));
const site = varsOf(tokens, ':where(:root, [data-theme])'), ground = varsOf(tokens, ':root, [data-ground]');
const GROUNDS: Record<string, Vars> = { page: {}, ...Object.fromEntries(['alt', 'deep', 'flood'].map((g) => [g, varsOf(tokens, `[data-ground="${g}"]`)])) };
const themeVars = (id: string): Vars => {
  if (id === 'light' || id === 'dark') return site;
  const own = { ...varsOf(panel, ':root'), ...varsOf(panel, `:root[data-theme=${id}]`) };
  return Object.fromEntries(Object.keys(site).map((k) => [k, own[k.slice(2)]!]));
};

for (const id of THEMES.filter((t) => t !== 'auto')) {
  test(`${id}: text and marks read on every ground`, () => {
    const dark = id === 'dark' || (id !== 'light' && panel.match(new RegExp(`:root\\[data-theme=${id}\\] \\{\\s*color-scheme: (\\w+)`))?.[1] === 'dark');
    for (const [name, own] of Object.entries(GROUNDS)) {
      const vars = { ...themeVars(id), ...ground, ...own };
      const at = (a: string, b: string, least: number) => {
        const got = contrast(color(vars[a]!, vars, dark), color(vars[b]!, vars, dark));
        assert.ok(got >= least, `${name}: --${a} on --${b} is ${got.toFixed(2)}:1, under ${least}`);
      };
      for (const text of ['ink', 'soft', 'hi']) at(text, 'ground', 4.5);
      at('ink', 'tint', 4.5);
      at('on-fill', 'fill', 4.5);
      for (const mark of ['good', 'mid', 'bad']) at(mark, 'ground', 3);
    }
  });
}

test('only tokens.css names a colour', () => {
  const found = (readdirSync(new URL('../../../website/', import.meta.url), { recursive: true }) as string[])
    .filter((f) => /^(shared|sections|pages)\/.*\.(css|html|js)$/.test(f) && f !== 'shared/tokens.css')
    .flatMap((f) => strip(read(`website/${f}`)).split('\n').flatMap((line, i) =>
      [...line.matchAll(/(?<![&\w/="-])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])|\b(?:rgb|hsl)a?\(/gi)].map((m) => `${f}:${i + 1} ${m[0]}`)));
  assert.deepEqual(found, []);
});
