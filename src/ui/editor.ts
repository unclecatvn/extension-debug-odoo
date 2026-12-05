// A code editor: a transparent <textarea> (caret, selection, IME and undo stay the browser's) over a <pre> that paints
// the same text in colours (tok-* classes of panel.css), line numbers beside it: one painted block per line, numbered by
// CSS. The painted copy follows the textarea's scroll both ways: the RPC request bodies (JSON) wrap their long lines, the
// Code tab's wrap on the narrow panel and scroll sideways on the wide one (panel.css). Each line says its indent (--ind, in spaces: the Code tab draws
// its guides), the caret's line is .cur, the line `flagged` (an error's) .err-line. The Code tab (features/code/
// code.editor.ts adds its languages and smart typing), the RPC request bodies. codeView paints code to read the same way,
// with no textarea (Code › History: the code a run ran). Markup: components.tpl.html.
import { tpl } from './components.ts';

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
 * scrolls, so it takes the focus). */
export function codeView(text: string, label: string, tokens: Tokenizer, flagged: number | null = null): HTMLElement {
  const r = tpl('code-view', { root: HTMLDivElement, body: HTMLDivElement, paint: HTMLPreElement }).refs;
  const lines = paintLines(text, tokens);
  if (flagged) lines[flagged - 1]?.classList.add('err-line');
  r.paint.replaceChildren(...lines);
  r.body.style.setProperty('--digits', String(Math.max(2, String(lines.length).length)));
  r.body.setAttribute('aria-label', label);
  return r.root;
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
