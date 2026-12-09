// The panel and popup pages' own static elements (their index.html).

/** The element `selector` of the page; missing = the page and its code are out of sync, which fails loudly. */
export function $<E extends Element = HTMLElement>(selector: string): E {
  const n = document.querySelector<E>(selector);
  if (!n) throw new Error(`${selector} is missing from the page`);
  return n;
}

/** `v` within [min, max]; `min` when there is no room (max < min). (The launcher, a content script, has its own:
 * entrypoints/launcher/geometry.ts.) */
export const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/** The marks a text may hold, and the icon of the set (panel.css → Icons) that draws each. */
const MARKS: Record<string, string> = { '✓': 'check', '✗': 'close', '●': 'dot', '◐': 'half', '○': 'ring', '⚠': 'warning', '★': 'star', '⟳': 'refresh' };

/** `text` cut at its marks: each piece with the icon drawing it ('' for plain text). */
export const markPieces = (text: string): [piece: string, icon: string][] =>
  text.split(/([✓✗●◐○⚠★⟳])/).filter(Boolean).map((piece) => [piece, MARKS[piece] ?? '']);

/** Where an arrow key (Home, End) moves the focus among `count` options from the one at `at`; -1 for any other key.
 * `axis`: the keys that count, a row's (x), a column's (y) or both. Right to left, the row's arrows swap. */
export function arrowTarget(key: string, at: number, count: number, axis: 'x' | 'y' | 'xy', rtl = false): number {
  if (at < 0 || !count) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const along = axis !== 'y' && (key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0) * (rtl ? -1 : 1);
  const down = axis !== 'x' && (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0);
  const step = along || down;
  return step ? (at + step + count) % count : -1;
}

/**
 * One Tab stop for a tab list or a radio group (docs/UI.md → Accessibility): Tab reaches the chosen option, the arrow
 * keys, Home and End move among them. With `pick` the option the focus lands on is chosen (a radio group; a function:
 * whether it is, asked at each key: a list's rows beside its pane, lists.ts); without, the focus moves alone and Enter
 * or Space chooses (a tab list whose panels load data). Whoever marks the chosen option gives it tabindex 0 and the
 * others -1.
 */
export function roving(group: HTMLElement, selector: string, axis: () => 'x' | 'y' | 'xy', pick: boolean | (() => boolean) = false): void {
  group.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const items = [...group.querySelectorAll<HTMLButtonElement>(selector)].filter((el) => !el.hidden && !el.disabled);
    const to = items[arrowTarget(ev.key, items.indexOf(ev.target as HTMLButtonElement), items.length, axis(), document.documentElement.dir === 'rtl')];
    if (!to) return;
    ev.preventDefault();
    if (to === ev.target) return; // the only one: nothing to move to (a click would close it)
    to.focus();
    if (typeof pick === 'function' ? pick() : pick) to.click();
  });
}
