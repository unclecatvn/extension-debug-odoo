import { $, $$, calm, root } from '../../shared/page.js';
import { play, whenSeen } from '../../shared/scene.js';

// The row of links becomes a tablist. A panel plays the first time it is shown, and not before the stage is on screen.
const stage = $('.s-tabs'), row = $('.tabs', stage), tabs = $$('a', row), panels = tabs.map((t) => $(t.hash, stage));
let seen = false;
const open = (n) => {
  for (const [i, tab] of tabs.entries()) {
    tab.setAttribute('aria-selected', i === n);
    tab.tabIndex = i === n ? 0 : -1;
    panels[i].classList.toggle('on', i === n);
  }
  if (seen) play(panels[n]);
};
const pick = (n) => {
  open(n);
  tabs[n].focus({ preventScroll: true });
  history.replaceState(null, '', tabs[n].hash);
};
const follow = (behavior) => {
  const n = tabs.findIndex((t) => t.hash === location.hash);
  if (n < 0) return;
  open(n);
  stage.scrollIntoView({ behavior });
};

row.setAttribute('role', 'tablist');
row.setAttribute('aria-label', 'Odoo Debug');
for (const [i, tab] of tabs.entries()) {
  const panel = panels[i];
  tab.id = `${panel.id}-tab`;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  tab.onclick = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); pick(i); };
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  if (!calm) panel.classList.add('wait');
}
row.onkeydown = (e) => {
  const now = tabs.indexOf(e.target), last = tabs.length - 1, step = root.dir === 'rtl' ? -1 : 1;
  const to = { ArrowRight: now + step, ArrowLeft: now - step, Home: 0, End: last, ' ': now }[e.key];
  if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  pick((to + tabs.length) % tabs.length);
};
open(0);
follow('instant');
addEventListener('hashchange', () => follow());
whenSeen(stage, .5, () => { seen = true; play($('.panel.on', stage)); });
