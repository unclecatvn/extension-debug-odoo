import { $ } from '../../shared/page.js';
import { playWhenSeen } from '../../shared/scene.js';

// The figure counts the queries as they land.
const s = $('.s-perf'), times = $('.times bdi', s);
let landed = 0;
s.addEventListener('seen', () => { times.textContent = ''; });
$('.same', s).ontransitionend = (e) => { if (e.propertyName === 'transform' && landed < 10) times.textContent = `${++landed}×`; };
playWhenSeen(s, $('.air', s), .75);
