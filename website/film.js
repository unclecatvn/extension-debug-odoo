// The film: its dialog, opened by any [data-film] or by #film in the address, and its loop in the band. Nothing of the two
// videos is fetched before they play.
import { $, $$, calm } from './site.js';

// The native dialog handles focus and Escape.
const film = $('#film'), video = $('video', film);
const open = () => {
  if (!film.open) film.showModal();
  video.play().catch(() => {}); // its controls remain
};
for (const el of $$('[data-film]')) el.onclick = open;
$('button', film).onclick = () => film.close();
film.onclick = (e) => { if (e.target === film) film.close(); };
film.onclose = () => {
  video.pause();
  if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search);
};
const followHash = () => { if (location.hash === '#film') open(); else if (film.open) film.close(); };
addEventListener('hashchange', followHash);
followHash();

// The loop plays while most of it is on screen; the poster is under it. The file is at 60 frames a second for the whole
// page's sake: on a laptop's battery, Chrome drew the page at the video's 30, and kept to that after it had gone.
const loop = $('.screen video');
if (!calm) new IntersectionObserver((entries) => {
  if (entries.at(-1).isIntersecting) loop.play().catch(() => {});
  else loop.pause();
}, { threshold: .5 }).observe(loop);
