// The films (public/films/, npm run film), all in one dialog: the intro, opened from the hero or by #film in the address, and
// a demo of each tab that has one, opened from its scene and titled with its question. [data-film] names the film. Nothing
// of a video is fetched before it is opened.
import { $, $$ } from '../../shared/page.js';

// The native dialog handles focus and Escape.
const film = $('#film'), video = $('video', film), title = $('#film-title'), intro = title.innerHTML;
const open = (name, question) => {
  if (video.dataset.name !== name) {
    video.dataset.name = name;
    video.poster = `/films/${name}.jpg`;
    video.src = `/films/${name}.mp4`;
    video.loop = video.muted = name !== 'intro'; // a demo has no sound, and starts again
    title.innerHTML = question ?? intro;
  }
  if (!film.open) film.showModal();
  video.play().catch(() => {}); // its controls remain
};
for (const el of $$('[data-film]')) el.onclick = () => open(el.dataset.film, el.closest('.ask')?.querySelector('h2').innerHTML);
$('button', film).onclick = () => film.close();
film.onclick = (e) => { if (e.target === film) film.close(); };
film.onclose = () => {
  video.pause();
  if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search);
};
const followHash = () => { if (location.hash === '#film') open('intro'); else if (film.open) film.close(); };
addEventListener('hashchange', followHash);
followHash();
