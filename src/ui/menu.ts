// A menu button (docs/UI.md → Accessibility, the ARIA APG pattern): a button opening a popover menu under it. One
// implementation for the panel: the header's window mode (its menu written in entrypoints/panel/index.html), Code's run
// mode and its Copy (built here from entries, again on each opening). The menu opens on its checked item (else the
// first), ↑ ↓ Home End move, Enter or Space picks, Esc and Tab close it, and the focus goes back to its button.
import { tpl } from './components.ts';
import { roving } from './dom.ts';

/** An item of a built menu: `null` is a separator. `checked` makes it a radio item (or, with `check`, a check item). */
export type MenuEntry = { label: string; pick(): void; checked?: boolean; check?: boolean; note?: string } | null;

let anchors = 0;

/** Makes `btn` open `menu` (a [popover] [role=menu]). `entries`: the menu is filled from them each time it opens. */
export function menuButton(btn: HTMLButtonElement, menu: HTMLElement, entries?: () => readonly MenuEntry[]): void {
  const anchor = `--menu-${++anchors}`; // the menu sits under its own button (panel.css → .menu)
  btn.style.setProperty('anchor-name', anchor);
  menu.style.setProperty('position-anchor', anchor);
  btn.popoverTargetElement = menu;
  btn.setAttribute('aria-haspopup', 'menu');
  btn.setAttribute('aria-expanded', 'false');
  roving(menu, '[role^=menuitem]', () => 'y');
  menu.addEventListener('beforetoggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    btn.setAttribute('aria-expanded', String(open));
    if (open && entries) fill(menu, entries());
    if (!open && menu.contains(document.activeElement)) btn.focus(); // closed from inside: back on its button
  });
  menu.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState === 'open') (menu.querySelector<HTMLElement>('[aria-checked=true]') ?? menu.querySelector<HTMLElement>('[role^=menuitem]'))?.focus();
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); menu.hidePopover(); } // the menu only: nothing behind it reacts
    else if (e.key === 'Tab') menu.hidePopover(); // and the focus moves on from its button
  });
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
