// The film: its dialog, opened by any [data-film] or by #film in the address. Nothing of the video is fetched before it
// plays.
import { $, $$ } from '../../shared/page.js';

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
