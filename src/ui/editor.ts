// A code editor: a transparent <textarea> (caret, selection, IME and undo stay the browser's) over a <pre> that paints
// the same text in colours (tok-* classes of panel.css), line numbers beside it: one painted block per line, numbered by
// CSS. No frame and no focus ring: one only when reached with Tab (data-kbd), until a click or a key. The painted copy
// follows the textarea's scroll both ways: the RPC request bodies (JSON) wrap their long lines, the Code tab's wrap on
// the narrow panel and scroll sideways on the wide one (panel.css → Editor). Each line says its indent (--ind, in
// spaces: its guides), the caret's line is .cur, the line `flagged` (an error's) .err-line. The Code tab (features/code/
// code.editor.ts adds its languages and smart typing), the RPC request bodies. code-view.ts's codeView paints code to
// read the same way, with no textarea. Markup: components.tpl.html.
import { tok, tpl } from './components.ts';

/** Text → [token type ('' plain; else the tok-<type> class), text], covering all of it. */
export type Tokenizer = (text: string) => readonly (readonly [string, string])[];

export interface Editor {
  root: HTMLElement; ta: HTMLTextAreaElement; body: HTMLElement; paint: HTMLElement;
  /** a line to flag (1-based: an error's), drawn by refresh() */
  flagged: number | null;
  refresh(): void;
}

/** `text` painted as the editor paints it: one block per line, its tokens coloured (tok-* classes), its indent in --ind. */
export function paintLines(text: string, tokens: Tokenizer): HTMLElement[] {
  const lines: HTMLElement[] = [tpl('hl-line', { line: HTMLDivElement }).refs.line];
  for (const [type, chunk] of tokens(text)) {
    chunk.split('\n').forEach((part, i) => {
      if (i) lines.push(tpl('hl-line', { line: HTMLDivElement }).refs.line);
      if (!part) return;
      lines[lines.length - 1]!.append(tok(type ? `tok-${type}` : null, part));
    });
  }
  for (const line of lines) {
    const indent = /^ */.exec(line.textContent ?? '')![0].length;
    if (indent && indent < (line.textContent ?? '').length) line.style.setProperty('--ind', String(indent));
  }
  return lines;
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
  // focused with Tab (its keyup lands here, its keydown did not): a ring until a click or a key typed (panel.css → Editor)
  let arrived = false;
  const ring = (on: boolean) => r.root.toggleAttribute('data-kbd', on);
  r.ta.addEventListener('focus', () => { arrived = true; });
  r.ta.addEventListener('keydown', () => { arrived = false; ring(false); });
  r.ta.addEventListener('keyup', (ev) => { if (arrived && ev.key === 'Tab') ring(true); arrived = false; });
  for (const type of ['pointerdown', 'blur']) r.ta.addEventListener(type, () => { arrived = false; ring(false); });
  r.ta.addEventListener('input', () => ed.refresh());
  r.ta.addEventListener('scroll', follow);
  for (const type of ['selectionchange', 'keyup', 'pointerup', 'focus']) r.ta.addEventListener(type, markCaret);
  ed.refresh();
  return ed;
}
