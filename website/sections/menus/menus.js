import { $, $$, calm } from '../../shared/page.js';

// The same drum again inside the band. Once shown it turns to Record Rules and rests; the mouse turns it further.
const part = $('.s-menus'), drum = $('.drum', part), view = document.createElement('div');
view.className = 'view';
drum.prepend(view);
view.append($('ol', drum));
$('.bar', drum).prepend(view.cloneNode(true));
const REST = 8, wheels = $$('ol', drum), face = (n) => { for (const w of wheels) w.style.rotate = `x ${n * 27.692}deg`; };
if (!calm) {
  face(0);
  part.addEventListener('seen', () => face(REST));
  drum.onpointermove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const { top, height } = drum.getBoundingClientRect();
    face(REST + Math.round(((e.clientY - top) / height - .5) * 9));
  };
  drum.onpointerleave = () => face(REST);
}
