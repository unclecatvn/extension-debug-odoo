// A code editor: a transparent <textarea> (caret, selection, IME and undo stay the browser's) over a <pre> that paints
// the same text in colours (tok-* classes of panel.css), line numbers beside it: one painted block per line, numbered by
// CSS. The painted copy follows the textarea's scroll both ways: the RPC request bodies (JSON) wrap their long lines, the
// Code tab's wrap on the narrow panel and scroll sideways on the wide one (panel.css). Each line says its indent (--ind, in spaces: the Code tab draws
// its guides), the caret's line is .cur, the line `flagged` (an error's) .err-line. The Code tab (features/code/
// code.editor.ts adds its languages and smart typing), the RPC request bodies. codeView paints code to read the same way,
// with no textarea (Code › History: the code a run ran; a result's JSON, a page at a time, folding). Markup: components.tpl.html.
import { N_, plural, _t } from '../i18n/i18n.ts';
import { tpl } from './components.ts';
import { jsonEntryCount, jsonFolds, shownLines } from './json.ts';
import { tip } from './tooltip.ts';

/** Text → [token type ('' plain; else the tok-<type> class), text], covering all of it. */
export type Tokenizer = (text: string) => readonly (readonly [string, string])[];

export interface Editor {
  root: HTMLElement; ta: HTMLTextAreaElement; body: HTMLElement; paint: HTMLElement;
  /** a line to flag (1-based: an error's), drawn by refresh() */
  flagged: number | null;
  refresh(): void;
}

/** `text` painted as the editor paints it: one block per line, its tokens coloured (tok-* classes), its indent in --ind. */
function paintLines(text: string, tokens: Tokenizer): HTMLElement[] {
  const lines: HTMLElement[] = [tpl('hl-line', { line: HTMLDivElement }).refs.line];
  for (const [type, chunk] of tokens(text)) {
    chunk.split('\n').forEach((part, i) => {
      if (i) lines.push(tpl('hl-line', { line: HTMLDivElement }).refs.line);
      if (!part) return;
      if (type) { const { tok } = tpl('tok', { tok: HTMLSpanElement }).refs; tok.className = `tok-${type}`; tok.textContent = part; lines[lines.length - 1]!.append(tok); }
      else lines[lines.length - 1]!.append(part);
    });
  }
  for (const line of lines) {
    const indent = /^ */.exec(line.textContent ?? '')![0].length;
    if (indent && indent < (line.textContent ?? '').length) line.style.setProperty('--ind', String(indent));
  }
  return lines;
}

/** Code to read, painted as the editor paints it (numbers, colours, indent guides, the line `flagged` an error names),
 * with no textarea over it: it cannot be typed in, it can be selected and copied. `label`: its accessible name (it
 * scrolls, so it takes the focus). A long one (a big value's JSON) is painted `page` lines at a time, the next page as
 * the reader nears the end: the line LEAD lines before it comes into view, or the note under the lines after a jump
 * (IntersectionObserver with no root: whichever box scrolls it); the note says how far it is painted until all is.
 * Pages are tokenized apart: for a text whose tokens never span lines (JSON). `fold` (JSON.stringify(…, 2)'s text): a
 * chevron on each line opening a non-empty array or object folds it (Alt+click: the folds inside it too); folded, the
 * line ends with its close and how many entries it holds, its inside is not painted, and the numbers jump past it. */
export function codeView(text: string, label: string, tokens: Tokenizer, flagged: number | null = null, { page = Infinity, fold = false } = {}): HTMLElement {
  const r = tpl('code-view', { root: HTMLDivElement, body: HTMLDivElement, paint: HTMLPreElement, more: HTMLParagraphElement }).refs;
  const all = text.split('\n');
  const close = fold ? jsonFolds(all) : new Int32Array(all.length).fill(-1);
  const folded = new Set<number>();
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
/** The box that scrolls `el` (the nearest one that can). */
function scroller(el: Element): Element | null {
  for (let e = el.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  return document.scrollingElement;
}

export function editor(value: string, label: string, tokens: Tokenizer): Editor {
  const r = tpl('code-editor', { root: HTMLDivElement, body: HTMLDivElement, paint: HTMLPreElement, ta: HTMLTextAreaElement }).refs;
  r.ta.value = value;
  r.ta.setAttribute('aria-label', label);
  let cur: Element | undefined;
  const markCaret = () => {
    const line = r.paint.children[r.ta.value.slice(0, r.ta.selectionStart).split('\n').length - 1];
    if (line === cur) return;
    cur?.classList.remove('cur');
    line?.classList.add('cur');
    cur = line;
  };
  const follow = () => { r.paint.scrollTop = r.ta.scrollTop; r.paint.scrollLeft = r.ta.scrollLeft; };
  const ed: Editor = {
    root: r.root, ta: r.ta, body: r.body, paint: r.paint, flagged: null,
    refresh() {
      const lines = paintLines(r.ta.value, tokens);
      if (ed.flagged) lines[ed.flagged - 1]?.classList.add('err-line');
      r.paint.replaceChildren(...lines);
      r.body.style.setProperty('--digits', String(Math.max(2, String(lines.length).length))); // the gutter grows with the line count
      cur = undefined;
      markCaret();
      follow();
    },
  };
  r.ta.addEventListener('input', () => ed.refresh());
  r.ta.addEventListener('scroll', follow);
  for (const type of ['selectionchange', 'keyup', 'pointerup', 'focus']) r.ta.addEventListener(type, markCaret);
  ed.refresh();
  return ed;
}
