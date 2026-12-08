// The search field's logic without the page (ui/search.ts draws it): what part of a suggestion matched, which one is
// active, where the arrows move, and the text each filter keeps while the panel is open.

/** `text` cut around the first place `q` appears in it, case ignored: [piece, matched]. The matched piece is drawn in 600. */
export function hitPieces(text: string, q: string): [piece: string, hit: boolean][] {
  const needle = q.trim().toLowerCase();
  const at = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (at < 0) return text ? [[text, false]] : [];
  return ([[text.slice(0, at), false], [text.slice(at, at + needle.length), true], [text.slice(at + needle.length), false]] as [string, boolean][])
    .filter(([piece]) => piece);
}

/** The option active when the suggestions open: the one named exactly as typed (any of its `names`, case ignored),
 * else the first; -1 when there is none. */
export function firstActive(options: readonly (readonly string[])[], q: string): number {
  if (!options.length) return -1;
  const typed = q.trim().toLowerCase();
  const exact = options.findIndex((names) => names.some((n) => n.toLowerCase() === typed));
  return exact >= 0 ? exact : 0;
}

/** Where ↓ (`step` 1) or ↑ (-1) moves the active option among `count`, wrapping; from none, the first or the last. */
export function stepActive(at: number, step: 1 | -1, count: number): number {
  if (!count) return -1;
  if (at < 0) return step > 0 ? 0 : count - 1;
  return (at + step + count) % count;
}

/** What each filter field holds, by its key ("record.fields"), while the panel is open: drawn again (a tab switched to,
 * a view re-rendered), it comes back with its text. Reload Data forgets them all. */
export class Typed {
  private readonly texts = new Map<string, string>();
  get(key: string): string { return this.texts.get(key) ?? ''; }
  set(key: string, text: string): void { if (text) this.texts.set(key, text); else this.texts.delete(key); }
  forget(): void { this.texts.clear(); }
}
