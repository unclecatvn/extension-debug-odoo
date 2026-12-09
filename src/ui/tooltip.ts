// Tooltips shown at once (the browser's title waits a second or more): any element with data-tip="…" explains itself
// on hover or keyboard focus. One tooltip for the panel, placed above the element (below when there is no room),
// kept inside the window; a manual popover shown again each time, so it is over what is open in the top layer (a
// menu, a popover, the dialog). Started once by the panel (entrypoints/panel). Text only (textContent).
import { tpl } from './overlay.ts';

/** Gives `el` a tooltip. It is also its accessible name, unless it is a button or a link with a label of its own: the
 * label stays the name (what is seen is what is read and said), the tooltip its description. */
let reshow: (el: HTMLElement) => void = () => {}; // startTooltips: the tooltip shown follows a text changed under it

export function tip<E extends HTMLElement>(el: E, text: string): E {
  if (text) { el.dataset.tip = text; el.setAttribute(el.matches('button, a') && el.textContent?.trim() ? 'aria-description' : 'aria-label', text); reshow(el); }
  return el;
}

export function startTooltips(root: HTMLElement = document.body) {
  const { tip: box } = tpl('tooltip', { tip: HTMLDivElement }).refs;
  root.append(box);
  let current: HTMLElement | null = null;
  const show = (el: HTMLElement) => {
    current = el;
    box.textContent = el.dataset.tip ?? '';
    if (box.matches(':popover-open')) box.hidePopover();
    box.showPopover(); // the last in the top layer: over a popover opened since
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const left = Math.min(Math.max(4, r.left + r.width / 2 - b.width / 2), innerWidth - b.width - 4);
    const above = r.top - b.height - 6;
    box.style.left = `${left}px`;
    box.style.top = `${above >= 4 ? above : r.bottom + 6}px`;
  };
  const hide = () => { current = null; if (box.matches(':popover-open')) box.hidePopover(); };
  reshow = (el) => { if (el === current) show(el); }; // e.g. the window mode, changed while its button has the focus
  // ponytail: a title="…" written in a template or set by code is taken over here, on first hover or focus, instead of
  // renaming it in every template: one tooltip in the panel, shown at once (a frame keeps its title: it is its name)
  const target = (e: Event) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-tip], [title]:not(iframe)') : null;
    if (el?.title) {
      el.dataset.tip = el.title;
      if (!el.getAttribute('aria-label') && !el.textContent?.trim()) el.setAttribute('aria-label', el.title);
      el.removeAttribute('title');
    }
    return el;
  };
  root.addEventListener('pointerover', (e) => { const el = target(e); if (el && el !== current) show(el); else if (!el && current) hide(); });
  root.addEventListener('pointerleave', hide);
  root.addEventListener('focusin', (e) => { const el = target(e); if (el) show(el); });
  root.addEventListener('focusout', hide);
  root.addEventListener('input', hide); // typing: out of the way (a search field's hint, over the line above it)
  addEventListener('scroll', hide, true);
}
