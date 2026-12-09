// Code to read in the panel, coloured like an editor (tok-* classes of panel.css, which follow the theme):
//   - xmlCode: XML with its line numbers, some lines marked, any line revealed on demand (tokens: xml.logic.ts)
//   - codeView: any code painted as the editor paints it, no textarea (Code › History: the code a run ran; a result's
//     JSON, a page at a time, folding: jsonCode; under a head line saying what it is: jsonBlock, Security › System)
// Markup: components.tpl.html (code, code-line, code-view, tok, json-block). Text only through textContent / text nodes.
import { N_, _t, plural } from '../i18n/i18n.ts';
import { copyFlash } from './clipboard.ts';
import { tok, tpl } from './components.ts';
import { paintLines, type Tokenizer } from './editor.ts';
import { jsonCount, jsonEntryCount, jsonFolds, jsonKind, jsonToRead, jsonTokens, shownLines } from './json.logic.ts';
import { button, text } from './parts.ts';
import { tip } from './tooltip.ts';
import { xmlTokens, type XmlTokenType } from './xml.logic.ts';

const CLASS: Record<XmlTokenType, string | null> = {
  tag: 'tok-kw', attr: 'tok-fn', value: 'tok-string', comment: 'tok-comment', punct: 'tok-punct', text: null,
};

/** How a marked line stands out: `touch` (it touches the traced field), `lock` (it restricts to groups). */
export type LineMark = 'touch' | 'lock';

export interface CodeBlock {
  root: HTMLElement;
  /** Scrolls line `n` (1-based) into view and flashes it; opens the <details> holding the block. */
  reveal(n: number): void;
}

/** Appends the coloured tokens of `xml` to `el` (newlines kept as they are). */
function appendTokens(el: HTMLElement, xml: string) {
  el.append(...xmlTokens(xml).map((t) => tok(CLASS[t.type], t.text)));
}

/** A short piece of XML in a line of text (a tag quoted in a list), coloured like the code blocks. */
export function xmlInline(xml: string): HTMLElement {
  const { code } = tpl('code-inline', { code: HTMLElement }).refs;
  appendTokens(code, xml);
  return code;
}

/** `xml` as a code block. `marks`: line number → how it stands out. */
export function xmlCode(xml: string, marks: ReadonlyMap<number, LineMark> = new Map()): CodeBlock {
  const { code } = tpl('code', { code: HTMLDivElement }).refs;
  const lines: HTMLElement[] = [];
  let src: HTMLElement;
  const newLine = () => {
    const r = tpl('code-line', { line: HTMLDivElement, n: HTMLSpanElement, src: HTMLSpanElement }).refs;
    const n = lines.length + 1;
    r.n.textContent = String(n);
    const mark = marks.get(n);
    if (mark) r.line.classList.add(mark);
    lines.push(r.line);
    code.append(r.line);
    src = r.src;
  };
  newLine();
  for (const t of xmlTokens(xml)) {
    t.text.split('\n').forEach((part, i) => {
      if (i) newLine(); // a token over several lines (a comment, a domain) continues on the next ones
      if (part) src.append(tok(CLASS[t.type], part));
    });
  }
  return {
    root: code,
    reveal(n) {
      const line = lines[n - 1];
      if (!line) return;
      const holder = code.closest('details');
      if (holder) holder.open = true;
      line.scrollIntoView({ block: 'center', behavior: 'smooth' });
      line.classList.remove('flash');
      void line.offsetWidth; // restart the animation
      line.classList.add('flash');
    },
  };
}

/** Code to read, painted as the editor paints it (numbers, colours, indent guides, the line `flagged` an error names),
 * with no textarea over it: it cannot be typed in, it can be selected and copied. `label`: its accessible name (it
 * scrolls, so it takes the focus). A long one (a big value's JSON) is painted `page` lines at a time, the next page as
 * the reader nears the end: the line LEAD lines before it comes into view, or the note under the lines after a jump
 * (IntersectionObserver with no root: whichever box scrolls it); the note says how far it is painted until all is.
 * Pages are tokenized apart: for a text whose tokens never span lines (JSON). `fold` (JSON.stringify(…, 2)'s text): a
 * chevron on each line opening a non-empty array or object folds it (Alt+click: the folds inside it too); folded, the
 * line ends with its close and how many entries it holds, its inside is not painted, and the numbers jump past it.
 * `open`: how many levels are open at first, the folds deeper down folded. */
export function codeView(text: string, label: string, tokens: Tokenizer, flagged: number | null = null, { page = Infinity, fold = false, open = Infinity } = {}): HTMLElement {
  const r = tpl('code-view', { root: HTMLDivElement, body: HTMLDivElement, paint: HTMLPreElement, more: HTMLParagraphElement }).refs;
  const all = text.split('\n');
  const close = fold ? jsonFolds(all) : new Int32Array(all.length).fill(-1);
  const folded = new Set<number>();
  if (open < Infinity) close.forEach((c, i) => { if (c >= 0 && all[i]!.search(/\S/) / 2 >= open) folded.add(i); }); // JSON.stringify's 2 spaces a level
  let next = 0; // the first line shown and not painted yet
  let seen: IntersectionObserver | undefined;
  /** The line `i` opening a fold: its chevron; folded, its close written on it and how many entries it holds. */
  const drawFold = (line: HTMLElement, i: number) => {
    const shut = folded.has(i);
    const button = line.querySelector<HTMLButtonElement>(':scope > .code-fold') ?? line.appendChild(tpl('fold', { button: HTMLButtonElement }).refs.button);
    button.setAttribute('aria-expanded', String(!shut));
    tip(button, shut ? _t('Unfold') : _t('Fold'));
    line.querySelector(':scope > .folded')?.remove();
    if (!shut) return;
    const { tok: rest } = tpl('tok', { tok: HTMLSpanElement }).refs; // drawn by CSS (panel.css): not copied with the text
    const n = jsonEntryCount(i, close);
    rest.className = 'folded';
    rest.dataset.close = ` … ${all[close[i]!]!.trim()}`;
    rest.dataset.count = all[i]!.endsWith('[') ? plural(n, N_('%s item'), N_('%s items')) : plural(n, N_('%s key'), N_('%s keys'));
    line.append(rest);
  };
  const paintPage = () => {
    const { lines, next: after } = shownLines(next, page, close, folded);
    if (lines.length) {
      const painted = paintLines(lines.map((i) => all[i]).join('\n'), tokens);
      painted.forEach((line, k) => {
        const i = lines[k]!;
        line.dataset.n = String(i + 1); // its number (panel.css): a fold skips some
        if (flagged !== null && i === flagged - 1) line.classList.add('err-line');
        if (close[i]! >= 0) drawFold(line, i);
      });
      r.paint.append(...painted);
    }
    next = after;
    seen?.disconnect();
    r.more.hidden = next >= all.length;
    if (r.more.hidden) return;
    r.more.textContent = _t('Lines 1–%s of %s', next, all.length);
    seen ??= new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting && e.target.isConnected)) paintPage(); });
    seen.observe(r.paint.children[Math.max(0, r.paint.children.length - LEAD)]!); // observed anew: told at once if already in view
    seen.observe(r.more);
  };
  paintPage();
  // a fold toggled: the lines after its line painted again from it (folded, its inside skipped; open, its inside, the
  // folds in it kept), then paged as before. Its line stays where it was: if the pane got shorter than its scroll, room
  // under the lines (min-height) and the scroll put back.
  if (fold) r.paint.addEventListener('click', (ev) => {
    const line = (ev.target as Element).closest('.code-fold')?.parentElement;
    if (!line) return;
    const i = Number(line.dataset.n) - 1;
    const shut = !folded.has(i);
    for (let j = i; j <= (ev.altKey ? close[i]! : i); j++) if (close[j]! >= 0) { if (shut) folded.add(j); else folded.delete(j); }
    const top = line.getBoundingClientRect().top;
    r.paint.style.minHeight = '';
    const after = document.createRange();
    after.setStartAfter(line);
    after.setEndAfter(r.paint.lastChild!);
    after.deleteContents();
    drawFold(line, i);
    next = shut ? close[i]! + 1 : i + 1;
    paintPage();
    const moved = line.getBoundingClientRect().top - top;
    if (moved) { r.paint.style.minHeight = `${r.paint.offsetHeight + moved}px`; scroller(r.root)?.scrollBy(0, moved); }
  });
  r.body.style.setProperty('--digits', String(Math.max(2, String(all.length).length)));
  r.body.setAttribute('aria-label', label);
  return r.root;
}
const LEAD = 100;
const PAGE = 400;

/** A value's JSON as code to read (codeView): jsonToRead's text, coloured as the editor colours code (a key as a
 * property), its indent guides, its arrays and objects folding (`open`: the levels open at first); painted `page` lines
 * at a time. Code's result (JSON), Security › System. */
export const jsonCode = (v: unknown, { page = Infinity, open = Infinity } = {}) =>
  codeView(jsonToRead(v), 'JSON', (t) => jsonTokens(t).map(([type, s]) => [type === 'fn' ? 'prop' : type, s] as const), null, { page, fold: true, open });

/** A value's JSON as code (jsonCode) under its head line, as the Code result's (docs/UI.md → Code): its `title` (`code`:
 * an identifier, in the code font), how many keys or items, Copy at its end. `open`: the levels open at first. Painted
 * PAGE lines at a time, as Code's result. */
export function jsonBlock(title: string, value: unknown, { code = false, open = Infinity } = {}): HTMLElement {
  const r = tpl('json-block', { root: HTMLDivElement, title: HTMLSpanElement, sums: HTMLDivElement, tools: HTMLDivElement }).refs;
  r.title.textContent = title;
  if (code) r.title.classList.add('mono');
  const kind = jsonKind(value);
  if (kind === 'array' || kind === 'object') {
    const { n, unit } = jsonCount(value as unknown[] | Record<string, unknown>);
    r.sums.append(text(unit === 'items' ? plural(n, N_('%s item'), N_('%s items')) : plural(n, N_('%s key'), N_('%s keys')), 'sum'));
  }
  const copy = button('', () => { void copyFlash(copy, JSON.stringify(value, null, 2) ?? 'null'); }, 'chip', _t('Copy JSON'));
  copy.dataset.icon = 'copy';
  copy.classList.add('icon');
  copy.setAttribute('aria-label', _t('Copy JSON'));
  r.tools.append(copy);
  const json = jsonCode(value, { page: PAGE, open });
  json.querySelector('.editor-body')!.removeAttribute('tabindex'); // as long as it is (panel.css): nothing of its own to scroll, no Tab stop
  r.root.append(json);
  return r.root;
}

/** The box that scrolls `el` (the nearest one that can). */
function scroller(el: Element): Element | null {
  for (let e = el.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  return document.scrollingElement;
}
