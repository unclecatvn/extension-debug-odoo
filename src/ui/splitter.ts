// A splitter (docs/UI.md → Components; the ARIA APG window splitter): the line between two panes, as an editor's sash.
// Dragged with the pointer (captured: the drag goes on over the panes and outside the panel); focused with Tab, ← → (↑ ↓
// for a line across) move it a step, Home and End to the smallest and the largest size, Enter or a double click back to
// the default. Its values are the size it sets in percent of the room shared. Its user (a tab) says what it sizes:
// `measure` reads the size and its bounds from the layout, `resize` draws a size (a custom property, the layout's CSS
// does the rest) and keeps it when `done`.
import { tpl } from './components.ts';

export interface SplitterOptions {
  /** its accessible name: what it resizes */
  label: string;
  /** 'x': a line between two columns, moved sideways (aria-orientation vertical); 'y': a line across, moved up and down */
  axis: 'x' | 'y';
  /** the size it sets now and its bounds, in px; `total` the room the size is a part of (its values, in percent) */
  measure(): { size: number; min: number; max: number; total: number };
  /** 1: the pointer going right (down) makes the size larger; -1: smaller (the pane after the line, or right to left) */
  sign(): 1 | -1;
  /** draws `px` (within the bounds); `done`: the drag or the key is over, the size is kept */
  resize(px: number, done: boolean): void;
  /** back to the default size */
  reset(): void;
}

const STEP = 16; // px a key moves it

export function splitter(o: SplitterOptions): HTMLDivElement {
  const { bar } = tpl('splitter', { bar: HTMLDivElement }).refs;
  bar.setAttribute('aria-orientation', o.axis === 'x' ? 'vertical' : 'horizontal');
  bar.setAttribute('aria-label', o.label);
  const pct = (px: number, total: number) => String(total > 0 ? Math.round((px / total) * 100) : 0);
  const describe = () => {
    const m = o.measure();
    bar.setAttribute('aria-valuemin', pct(m.min, m.total));
    bar.setAttribute('aria-valuemax', pct(Math.max(m.min, m.max), m.total));
    bar.setAttribute('aria-valuenow', pct(m.size, m.total));
  };
  const clamp = (px: number) => { const m = o.measure(); return Math.round(Math.min(Math.max(px, m.min), Math.max(m.min, m.max))); };
  const set = (px: number, done: boolean) => { o.resize(clamp(px), done); describe(); };
  const reset = () => { o.reset(); requestAnimationFrame(describe); };

  let drag: { from: number; size: number; moved: boolean } | null = null;
  const at = (e: PointerEvent) => (o.axis === 'x' ? e.clientX : e.clientY);
  bar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selected on the way; the focus stays where it was
    bar.setPointerCapture(e.pointerId);
    drag = { from: at(e), size: o.measure().size, moved: false };
    bar.classList.add('dragging');
  });
  bar.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.moved = true;
    set(drag.size + o.sign() * (at(e) - drag.from), false);
  });
  const end = (e: PointerEvent) => {
    if (!drag) return;
    if (drag.moved) set(drag.size + o.sign() * (at(e) - drag.from), true);
    drag = null;
    bar.classList.remove('dragging');
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('lostpointercapture', end);
  bar.addEventListener('dblclick', reset);
  bar.addEventListener('focus', describe);
  bar.addEventListener('keydown', (e) => {
    const [less, more] = o.axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const m = o.measure();
    let to: number | null = null;
    if (e.key === less || e.key === more) to = m.size + o.sign() * (e.key === more ? STEP : -STEP);
    else if (e.key === 'Home') to = m.min;
    else if (e.key === 'End') to = m.max;
    else if (e.key === 'Enter') { e.preventDefault(); reset(); return; }
    else return;
    e.preventDefault();
    set(to, true);
  });
  return bar;
}
