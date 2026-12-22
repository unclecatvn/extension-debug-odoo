import { $, $$ } from '../../shared/page.js';
import { playWhenSeen } from '../../shared/scene.js';

// The panel has the payload of web_read only: for the others the card says what its list says.
const s = $('.s-rpc'), calls = $$('.lanes button', s), pose = $('.pose', s), part = (q) => $(q, pose);
for (const call of calls) call.onclick = () => {
  const ms = call.style.getPropertyValue('--ms'), { route } = call.dataset, full = route.endsWith('/web_read');
  for (const c of calls) c.setAttribute('aria-pressed', c === call);
  part('.name').innerHTML = $('code', call).innerHTML;
  part('.route').textContent = route;
  part('.big b').textContent = ms;
  part('.big').hidden = full;
  for (const q of ['.ms', '.sent', '.sums strong', '.took', '.got']) part(q).hidden = !full;
  part('.route').hidden = route === part('.name').textContent;
  pose.classList.toggle('brief', !full);
  pose.style.cssText = `--row: ${calls.indexOf(call)}; --late: 0s; animation: none`;
  pose.offsetWidth; // restarts the lift
  pose.style.animation = '';
};
playWhenSeen(s, $('.lanes', s), .5);
