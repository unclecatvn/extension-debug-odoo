// A list under its button in the top bar. It is a popover: the browser opens it, and closes it on Escape or a click
// elsewhere. A click picks, the arrows move. Returns what marks a value as the current one.
import { $$ } from './page.js';

export const menu = (list, pick) => {
  const choices = $$('button', list);
  list.onclick = (e) => {
    const value = e.target.closest('button')?.value;
    if (!value) return;
    pick(value);
    list.hidePopover();
  };
  list.addEventListener('toggle', (e) => { if (e.newState === 'open') choices.find((b) => b.ariaChecked === 'true').focus(); });
  list.onkeydown = (e) => {
    const i = choices.indexOf(document.activeElement), last = choices.length - 1;
    const to = { ArrowDown: i === last ? 0 : i + 1, ArrowUp: i ? i - 1 : last, Home: 0, End: last }[e.key];
    if (to !== undefined) { e.preventDefault(); choices[to].focus(); }
    else if (e.key === 'Tab') list.hidePopover(); // back on its button, from where Tab goes on
  };
  return (value) => { for (const b of choices) b.setAttribute('aria-checked', b.value === value); };
};
