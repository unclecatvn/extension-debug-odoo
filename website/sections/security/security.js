import { $, $$, calm } from '../../shared/page.js';
import { play, playWhenSeen } from '../../shared/scene.js';

// Plays once: refused, then the simulated group. A click takes over.
const s = $('.s-security'), [own, all] = $$('.who button', s);
let auto;
const as = (simulated) => {
  clearTimeout(auto);
  s.classList.toggle('own', !simulated);
  own.ariaPressed = !simulated;
  all.ariaPressed = simulated;
  $('output', s).textContent = `sale.order #7 read ${simulated ? '✓' : '✗'}`;
};
own.onclick = () => { play(s); as(false); };
all.onclick = () => { play(s); as(true); };
if (!calm) as(false);
s.addEventListener('seen', () => { auto = setTimeout(as, 3600, true); });
playWhenSeen(s, $('.personal', s), .7);
