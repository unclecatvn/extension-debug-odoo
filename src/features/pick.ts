// A page pick waiting for a click (View, Translations): the panel is hidden meanwhile, so an Esc seen here (the focus
// left in the panel, or the own window) cancels the pick on the page instead of leaving full screen.
import { pageCancelPick } from '../injected/pick.ts';
import { exec } from '../extension/run-in-tab.ts';

let pending = false;

/** A pick started: until picked() is called, Esc in the panel cancels it. */
export const picking = () => { pending = true; };
/** The pick ended (a click, Esc or an error). */
export const picked = () => { pending = false; };

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !pending) return;
  e.preventDefault(); // the panel's own Esc (leaving full screen) is for the next one
  void exec(pageCancelPick);
});
