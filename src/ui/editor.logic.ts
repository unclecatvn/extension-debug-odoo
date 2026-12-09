// The code editor's pure part (editor.ts): where the caret is, as a status bar says it (the Code console's, RPC's
// request's). Tested by tests/unit/features/code/code.logic.test.ts (code.logic.ts re-exports it).

/** Line and column (both from 1, a column counted in characters) of `offset` in `text`: the status bar's Ln, Col. */
export function lineCol(text: string, offset: number): { line: number; col: number } {
  const before = text.slice(0, offset);
  const lines = before.split('\n');
  return { line: lines.length, col: lines[lines.length - 1]!.length + 1 };
}
