import { $, $$, calm } from '../../shared/page.js';
import { playWhenSeen, whileSeen } from '../../shared/scene.js';

// Menus: the same drum again inside the band. It turns with the scroll and leans to the pointer, and stops on a name.
const part = $('#tab-menus'), drum = $('.drum', part), view = document.createElement('div');
view.className = 'view';
drum.prepend(view);
view.append($('ol', drum));
$('.bar', drum).prepend(view.cloneNode(true));
const wheels = $$('ol', drum), face = (n) => { for (const w of wheels) w.style.rotate = `x ${n * 27.692}deg`; };
let on = false, lean = 0;
const turn = () => {
  if (!on || part.matches('.wait')) return;
  const { top, height } = part.getBoundingClientRect();
  face(8 + Math.round((.5 - (top + height / 2) / innerHeight) * 7 + lean));
};
if (!calm) {
  face(0);
  whileSeen(drum, (yes) => { on = yes; turn(); });
  part.addEventListener('seen', turn); // the two may come in either order
  addEventListener('scroll', turn, { passive: true });
  part.onpointermove = (e) => { if (e.pointerType !== 'mouse') return; const { top, height } = part.getBoundingClientRect(); lean = ((e.clientY - top) / height - .5) * 9; turn(); };
  part.onpointerleave = () => { lean = 0; turn(); };
}
playWhenSeen(part, drum, .6);
