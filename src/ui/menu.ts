// A menu button (docs/UI.md → Accessibility, the ARIA APG pattern): a button opening a popover menu under it. One
// implementation for the panel: the header's window mode (its menu written in entrypoints/panel/index.html), Code's run
// mode and its Copy (built here from entries, again on each opening). The menu opens on its checked item (else the
// first), ↑ ↓ Home End move, Enter or Space picks, Esc and Tab close it, and the focus goes back to its button.
// A help button opens a few lines the same way, under it (helpButton).
import { tpl } from './overlay.ts';
import { roving } from './dom.ts';
import { tip } from './tooltip.ts';

/** An item of a built menu: `null` is a separator. `checked` makes it a radio item (or, with `check`, a check item). */
export type MenuEntry = { label: string; pick(): void; checked?: boolean; check?: boolean; note?: string } | null;

let anchors = 0;

/** `btn` opens and closes the popover `pop`, which sits under it (panel.css → .menu): aria-expanded follows; `focus`
 * once it is open; Esc closes it (and nothing behind reacts: not the panel's Esc leaving full screen), Tab too (the
 * focus moving on from `btn`); closed from inside, the focus goes back to `btn`. `form`: a popover of several controls
 * (popoverButton): Tab moves among them, and the focus leaving it and `btn` closes it. */
function anchor(btn: HTMLButtonElement, pop: HTMLElement, focus: () => void, form = false): void {
  const name = `--menu-${++anchors}`;
  btn.style.setProperty('anchor-name', name);
  pop.style.setProperty('position-anchor', name);
  btn.popoverTargetElement = pop;
  btn.setAttribute('aria-expanded', 'false');
  pop.addEventListener('beforetoggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    btn.setAttribute('aria-expanded', String(open));
    if (!open && pop.contains(document.activeElement)) btn.focus(); // closed from inside: back on its button
  });
  pop.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') focus(); });
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.hidePopover(); } // the popover only: nothing behind it reacts
    else if (e.key === 'Tab' && !form) pop.hidePopover(); // and the focus moves on from its button
  });
  if (form) {
    const left = (e: FocusEvent) => { const to = e.relatedTarget as Node | null; if (to && !pop.contains(to) && to !== btn && pop.matches(':popover-open')) pop.hidePopover(); };
    pop.addEventListener('focusout', left);
    btn.addEventListener('focusout', left); // Shift+Tab from its first control is on `btn`: a second one leaves both
  }
}

/** Makes `btn` open `menu` (a [popover] [role=menu]). `entries`: the menu is filled from them each time it opens. */
export function menuButton(btn: HTMLButtonElement, menu: HTMLElement, entries?: () => readonly MenuEntry[]): void {
  btn.setAttribute('aria-haspopup', 'menu');
  roving(menu, '[role^=menuitem]', () => 'y');
  if (entries) menu.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') fill(menu, entries()); });
  btn.addEventListener('keydown', (e) => { // ↓ or ↑ opens it too (ARIA APG menu button)
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.ctrlKey && !e.metaKey && !menu.matches(':popover-open')) { e.preventDefault(); menu.showPopover(); }
  });
  anchor(btn, menu, () => (menu.querySelector<HTMLElement>('[aria-checked=true]') ?? menu.querySelector<HTMLElement>('[role^=menuitem]'))?.focus());
}

/** Makes `btn` open `pop` (a [popover] [role=dialog] of a few controls: a search, a list to tick) under it, as a menu
 * button opens its menu (Security's user bar: the user, their companies, the user compared). `focus` once it is open;
 * Esc closes it, the focus back on `btn`. */
export function popoverButton(btn: HTMLButtonElement, pop: HTMLElement, focus: () => void): void {
  btn.setAttribute('aria-haspopup', 'dialog');
  anchor(btn, pop, focus, true);
}

/**
 * A help button (docs/UI.md → Components, Help): "?" named `label`, opening under it a popover of `content` (a few
 * lines on what is beside it: what it is, how to read it), a dialog named `label` that takes the focus. Esc, Tab or a
 * click outside close it. → the button and its popover, kept together; a click in the popover reaches nothing behind it
 * (a section's title line would fold).
 */
export function helpButton(label: string, ...content: (Node | string)[]): HTMLElement {
  const r = tpl('help', { root: HTMLSpanElement, button: HTMLButtonElement, pop: HTMLDivElement }).refs;
  tip(r.button, label);
  r.button.setAttribute('aria-haspopup', 'dialog');
  r.button.addEventListener('click', (e) => e.stopPropagation()); // not the row or the line it sits in
  r.pop.setAttribute('aria-label', label);
  r.pop.append(...content);
  r.pop.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  anchor(r.button, r.pop, () => r.pop.focus());
  return r.root;
}

/** A menu to fill from entries (menuButton), labelled `label`. */
export function menu(label: string): HTMLElement {
  const { menu: m } = tpl('menu', { menu: HTMLDivElement }).refs;
  m.setAttribute('aria-label', label);
  return m;
}

function fill(m: HTMLElement, entries: readonly MenuEntry[]) {
  m.replaceChildren(...entries.flatMap((entry) => {
    if (!entry) return [tpl('menu-separator').root];
    const { item, label } = tpl('menu-item', { item: HTMLButtonElement, label: HTMLSpanElement }).refs;
    label.textContent = entry.label;
    item.setAttribute('role', entry.checked === undefined ? 'menuitem' : entry.check ? 'menuitemcheckbox' : 'menuitemradio');
    if (entry.checked !== undefined) item.setAttribute('aria-checked', String(entry.checked));
    item.addEventListener('click', () => {
      if (entry.check) { // a check item stays open, ticked or not
        item.setAttribute('aria-checked', String(item.getAttribute('aria-checked') !== 'true'));
        entry.pick();
        return;
      }
      m.hidePopover();
      entry.pick();
    });
    if (!entry.note) return [item];
    const { note } = tpl('menu-note', { note: HTMLDivElement }).refs;
    note.textContent = entry.note;
    item.setAttribute('aria-description', entry.note);
    return [item, note];
  }));
}
