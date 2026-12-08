// Code tab: where the result is on the wide panel (docs/UI.md → The Code console), as VS Code's panel: beside the code
// (the default) or under it. A toggle in the strip moves it (the keyboard's way); so does dragging the result by its tab
// bar: past a few px a layer over the console shows the two places, the one under the pointer filled where the result
// will land; a drop there moves it, Esc or a drop elsewhere does not. Kept per user with the splitters (code.state.ts).
// The narrow panel has one place, the result under the editor: neither the toggle nor the drag is there.
import { _t } from '../../i18n/i18n.ts';
import { WIDE } from '../../ui/lists.ts';
import { tip } from '../../ui/tooltip.ts';
import { dockTarget, type Dock } from './code.logic.ts';
import { keepSplit, split } from './code.state.ts';
import { tpl } from './code.ui.ts';

const THRESHOLD = 6; // px the pointer moves, pressed on the tab bar, before it drags: less is a click (a tab opens)
const SHARE = 0.55; // the editor's share by default (panel.css): where the result lands, until a splitter says otherwise
const RESULT_MIN = 320; // the result beside the code keeps that much (panel.css, code.tab.ts: the same)

/** The toggle for the strip (Result below the code, pressed when it is), and the drag of the result's tab bar. */
export function docking(r: { root: HTMLElement; strip: HTMLElement; output: HTMLElement }, editor: HTMLElement): HTMLButtonElement {
  const { button } = tpl('icon-btn', { button: HTMLButtonElement }).refs;
  button.dataset.icon = 'panel-bottom';
  button.classList.add('ide-dock');
  tip(button, _t('Below the code when pressed, beside it when not. Or drag the result by its tab bar.'));
  button.setAttribute('aria-label', _t('Result below the code')); // its name; the tooltip says more
  const draw = () => {
    r.root.dataset.dock = split.dock;
    button.setAttribute('aria-pressed', String(split.dock === 'bottom'));
  };
  const place = (to: Dock) => { if (to !== split.dock) { keepSplit({ dock: to }); draw(); } }; // the focus stays where it is
  button.addEventListener('click', () => place(split.dock === 'bottom' ? 'side' : 'bottom'));
  draw();

  // ---------- the drag ----------
  const layer = tpl('dock-drop', { root: HTMLDivElement, area: HTMLDivElement, zone: HTMLDivElement, side: HTMLSpanElement, bottom: HTMLSpanElement }).refs;
  const box = (el: HTMLElement, x: number, y: number, w: number, h: number) => Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  const rect = (el: Element) => el.getBoundingClientRect();
  const rtl = () => getComputedStyle(r.root).direction === 'rtl';
  /** The room the code and the result share: the strip, the editor, the result (not the status bar, nor a pane beside). */
  const area = () => {
    const rs = [r.strip, editor, r.output].map(rect);
    const x = Math.min(...rs.map((a) => a.left)), y = Math.min(...rs.map((a) => a.top));
    return new DOMRect(x, y, Math.max(...rs.map((a) => a.right)) - x, Math.max(...rs.map((a) => a.bottom)) - y);
  };
  /** Where the result lands in `a`, in px from its corner: where it is, or where the other place's share puts it.
   * ponytail: the other place from the share alone, not the grid's bounds (the strip's width, 120px rows): a few px off
   * at a bound; the grid places the result itself once dropped. */
  const landing = (to: Dock, a: DOMRect): DOMRect => {
    if (to === split.dock) { const o = rect(r.output); return new DOMRect(o.left - a.left, o.top - a.top, o.width, o.height); }
    if (to === 'bottom') { const h = (a.height - rect(r.strip).height) * (1 - (split.below ?? SHARE)); return new DOMRect(0, a.height - h, a.width, h); }
    const w = Math.max(RESULT_MIN, a.width * (1 - (split.ed ?? SHARE)));
    return new DOMRect(rtl() ? 0 : a.width - w, 0, w, a.height);
  };

  /** A press on the tab bar: `on` once it drags, `off` after Esc (nothing more until the button is released). */
  let drag: { x: number; y: number; on: boolean; off: boolean; to: Dock | null } | null = null;
  let dragged = false; // a drag just ended: the click that follows, on the tab it started on, opens nothing
  const show = (e: PointerEvent) => {
    const a = area();
    drag!.to = dockTarget((rtl() ? a.right - e.clientX : e.clientX - a.left) / a.width, (e.clientY - a.top) / a.height);
    box(layer.area, a.left, a.top, a.width, a.height);
    layer.zone.hidden = !drag!.to;
    if (drag!.to) { const z = landing(drag!.to, a); box(layer.zone, z.x, z.y, z.width, z.height); }
    layer.side.classList.toggle('on', drag!.to === 'side');
    layer.bottom.classList.toggle('on', drag!.to === 'bottom');
  };
  const hide = () => { layer.root.remove(); removeEventListener('keydown', esc, true); };
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !drag) return;
    e.preventDefault();
    e.stopPropagation(); // not the panel's Esc (leave full screen)
    drag.off = true;
    hide();
  };
  const end = (drop: boolean) => {
    const d = drag;
    drag = null;
    hide();
    if (!d?.on) return;
    dragged = true;
    setTimeout(() => { dragged = false; });
    if (drop && !d.off && d.to) place(d.to);
  };
  r.output.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement;
    const handle = t.closest('.ide-summary'); // the result's own, not History's (in the pane)
    if (e.button !== 0 || !WIDE.matches || !handle || handle.parentElement?.parentElement !== r.output || t.closest('.value-tools')) return;
    t.setPointerCapture(e.pointerId); // on what was pressed: a click stays a click on it; the drag goes on wherever the pointer goes
    drag = { x: e.clientX, y: e.clientY, on: false, off: false, to: null };
  });
  r.output.addEventListener('pointermove', (e) => {
    if (!drag || drag.off || (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < THRESHOLD)) return;
    if (!drag.on) {
      drag.on = true;
      document.body.append(layer.root);
      addEventListener('keydown', esc, true);
    }
    show(e);
  });
  r.output.addEventListener('pointerup', () => end(true));
  r.output.addEventListener('pointercancel', () => end(false));
  r.output.addEventListener('lostpointercapture', () => end(false)); // after pointerup (nothing left), or the result redrawn
  r.output.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  return button;
}
