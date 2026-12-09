// A page pick waiting for a click (View, Translations): the panel is hidden meanwhile, so an Esc seen here (the focus
// left in the panel, or the own window) cancels the pick on the page instead of leaving full screen. Importing this adds
// a document keydown listener (only the panel imports it, as it does ui/window-mode.ts).
import { pageCancelPick } from '../injected/pick.ts';
import { exec } from '../extension/run-in-tab.ts';

type Picker = 'view' | 'translations';
const pending = new Set<Picker>(); // one each: the other picker ending does not end this one

/** `who` started a pick: until endPick(who) (or the page reloads: endPicks()), Esc in the panel cancels it. */
export const startPick = (who: Picker) => { pending.add(who); };
/** `who`'s pick ended (a click, Esc or an error). */
export const endPick = (who: Picker) => { pending.delete(who); };
/** The page reloaded: no pick is waiting there any more. */
export const endPicks = () => { pending.clear(); };
/** A pick ended: the focus is in the page (the click was there); back to the panel's button, so its keys work again. */
export function focusBack(button: HTMLElement) {
  window.focus();
  button.focus();
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !pending.size) return;
  e.preventDefault(); // the panel's own Esc (leaving full screen) is for the next one
  void exec(pageCancelPick);
});
