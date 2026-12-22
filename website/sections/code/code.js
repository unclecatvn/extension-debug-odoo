import { $, $$, EASE, calm } from '../../shared/page.js';
import { play, playWhenSeen } from '../../shared/scene.js';

const s = $('.s-code'), run = $('.pane button', s);
playWhenSeen(s, run, .9);
// Run: the trial starts again from what the database holds. Reduced motion: the same figures, without the roll.
run.onclick = () => {
  play(s);
  $('.ptr', s).style.display = 'none';
  for (const reel of $$('.reel i', s)) {
    const n = +reel.style.getPropertyValue('--n');
    reel.animate([{ transform: `translateY(${(n + 1) * -.86}em)` }, {}], calm ? { duration: 1, delay: 500, fill: 'backwards' } : { duration: 900 + n * 50, easing: EASE });
  }
  for (const line of $$('.res > *', s)) line.animate([{ opacity: 0 }, {}], { duration: 200, delay: calm ? 500 : 0, fill: 'backwards' });
};
