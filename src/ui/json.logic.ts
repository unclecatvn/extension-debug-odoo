// JSON for reading: how a value shows in the JSON viewer (json.ts), how JSON text is coloured in an editor
// (editor.ts) and where it folds in code to read (code-view.ts → codeView). Pure: tested by tests/unit/ui/json.logic.test.ts.

export type JsonKind = 'string' | 'number' | 'boolean' | 'null' | 'array' | 'object' | 'other';

/** The JSON kind of a value (undefined, functions…: 'other', shown as text). */
export function jsonKind(v: unknown): JsonKind {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  const t = typeof v;
  return t === 'string' || t === 'number' || t === 'boolean' ? t : t === 'object' ? 'object' : 'other';
}

/** A scalar as JSON writes it ("text" quoted and escaped, 1.5, true, null). */
export function jsonScalar(v: unknown): string {
  if (typeof v === 'number' && !Number.isFinite(v)) return String(v); // NaN / Infinity: not JSON, shown as they are
  return JSON.stringify(v) ?? String(v);
}

/** What a folded array / object says about itself: "3 items", "1 key"… */
export function jsonCount(v: unknown[] | Record<string, unknown>): { n: number; unit: 'items' | 'keys' } {
  return Array.isArray(v) ? { n: v.length, unit: 'items' } : { n: Object.keys(v).length, unit: 'keys' };
}

/** The entries of an array or object, as [key (null for an array item), value]. */
export function jsonEntries(v: unknown[] | Record<string, unknown>): [string | null, unknown][] {
  return Array.isArray(v) ? v.map((x) => [null, x]) : Object.entries(v);
}

/** A string value shown in full only up to `max` characters (base64 images, attachments): its head, and how many
 * characters are left out (0: shown whole). */
export function clipString(s: string, max = 300): { head: string; rest: number } {
  return s.length > max ? { head: s.slice(0, max), rest: s.length - max } : { head: s, rest: 0 };
}

/** How far a JSON tree opens by itself: two levels, one for a big value (a search_read of many records). */
export const openDepthFor = (v: unknown, bigChars = 20_000): number => ((JSON.stringify(v)?.length ?? 0) > bigChars ? 1 : 2);

const PREVIEW_KEYS = ['id', 'display_name', 'name']; // how Odoo records are told apart

/** What a folded object shows of itself: its identifying scalars (id, display_name, name), else its first ones, as
 * `key: value` pairs, within `max` characters. '' when it has no scalar. */
export function jsonPreview(obj: Record<string, unknown>, max = 60): string {
  const scalars = Object.entries(obj).filter(([, v]) => { const k = jsonKind(v); return k !== 'array' && k !== 'object' && k !== 'other'; });
  const picked = [...scalars.filter(([k]) => PREVIEW_KEYS.includes(k)).sort(([a], [b]) => PREVIEW_KEYS.indexOf(a) - PREVIEW_KEYS.indexOf(b)),
    ...scalars.filter(([k]) => !PREVIEW_KEYS.includes(k))].slice(0, 3);
  let out = '';
  for (const [k, v] of picked) {
    const part = `${out ? ', ' : ''}${k}: ${jsonScalar(v)}`;
    if (out && (out + part).length > max) break;
    out += part;
  }
  return out.length > max ? `${out.slice(0, max - 1)}…` : out;
}

const JSON_TOKEN = /("(?:[^"\\\n]|\\.)*"?)(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])/g;

/** JSON text → [type, text] covering all of it, coloured as the JSON viewer does (keys fn, strings, numbers, true /
 * false / null kw, punctuation). Never throws on half-typed JSON. */
export function jsonTokens(text: string): [string, string][] {
  const out: [string, string][] = [];
  let at = 0;
  for (const m of text.matchAll(JSON_TOKEN)) {
    if (m.index > at) out.push(['', text.slice(at, m.index)]);
    at = m.index + m[0].length;
    const [all, str, colon, num, word] = m;
    if (str) out.push([colon ? 'fn' : 'string', str], ...(colon ? [['punct', colon] as [string, string]] : []));
    else out.push([num ? 'number' : word ? 'kw' : 'punct', all]);
  }
  if (at < text.length) out.push(['', text.slice(at)]);
  return out;
}


/** JSON.stringify(…, 2)'s lines → for each line opening a non-empty array or object (it ends with [ or {), the line
 * closing it (the next one at its depth starting with ] or }); -1 for any other line. One pass, a stack: a text value
 * never holds a line break, so every bracket ending or starting a line is the JSON's own. */
export function jsonFolds(lines: readonly string[]): Int32Array {
  const close = new Int32Array(lines.length).fill(-1);
  const open: number[] = [];
  lines.forEach((line, i) => {
    const first = line.trimStart()[0];
    if (first === ']' || first === '}') { const at = open.pop(); if (at !== undefined) close[at] = i; }
    if (line.endsWith('[') || line.endsWith('{')) open.push(i);
  });
  return close;
}

/** A value's JSON to read as code (code-view.ts → jsonCode): JSON.stringify's, 2 spaces, a text over `max` characters cut
 * to its start and "…" (a base64 image or attachment: rows and rows of nothing to read). ponytail: no "show the rest" in
 * this view (the tree has one): Copy gives the text whole. */
export const jsonToRead = (v: unknown, max = 1000) =>
  JSON.stringify(v, (_, x: unknown) => (typeof x === 'string' && x.length > max ? `${x.slice(0, max)}…` : x), 2) ?? 'null';

/** The lines shown from line `from` on, `count` at most: a folded line is shown (its close written on it), its inside
 * skipped. `next`: where the lines after them start. */
export function shownLines(from: number, count: number, close: ArrayLike<number>, folded: ReadonlySet<number>): { lines: number[]; next: number } {
  const lines: number[] = [];
  let i = from;
  for (; i < close.length && lines.length < count; i = folded.has(i) ? close[i]! + 1 : i + 1) lines.push(i);
  return { lines, next: i };
}

/** How many entries the array or object opened on line `i` holds: its inside's lines, a nested one jumped over. */
export function jsonEntryCount(i: number, close: ArrayLike<number>): number {
  let n = 0;
  for (let j = i + 1; j < close[i]!; j = close[j]! >= 0 ? close[j]! + 1 : j + 1) n++;
  return n;
}
