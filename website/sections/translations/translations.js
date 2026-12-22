import { $, $$, calm } from '../../shared/page.js';
import { whileSeen } from '../../shared/scene.js';

// Translations: each letter leaves upwards, the next word's come from below, left to right by place, so that the two
// never cross. Arabic letters join: that word moves whole.
const part = $('.s-translations'), box = $('.word', part), words = [...box.children], codes = $$('.langs button', part);
let now = 0, pass, left = words.length;
for (const w of words) if (w.lang !== 'ar') w.innerHTML = w.textContent.split(' ').map((s) => `<span>${[...s].map((c) => `<i>${c}</i>`).join('')}</span>`).join(' ');
const roll = (word, from, to, fill) => {
  const letters = word.lang === 'ar' ? [word] : $$('i', word), { left, width, height } = box.getBoundingClientRect();
  const delays = letters.map((l) => letters[1] ? Math.max(0, l.getBoundingClientRect().left - left) / width * 340 : from * 340);
  const move = letters.map((l, i) => l.animate({ transform: [`translateY(${from * height}px)`, `translateY(${to * height}px)`] }, { duration: 620, delay: delays[i], easing: 'cubic-bezier(.6, 0, .1, 1)', fill }));
  return Promise.all(move.map((m) => m.finished));
};
const show = (n) => {
  if (n === now) return;
  const old = words[now], next = words[n];
  for (const a of box.getAnimations({ subtree: true })) a.cancel();
  for (const w of words) w.classList.remove('now', 'out');
  codes[now].setAttribute('aria-pressed', false); codes[n].setAttribute('aria-pressed', true);
  next.classList.add('now'); now = n;
  if (calm) return;
  old.classList.add('out');
  roll(next, 1, 0, 'backwards').catch(() => {});
  roll(old, 0, -1, 'both').then(() => old.classList.remove('out'), () => {});
};
codes.forEach((c, i) => {
  c.setAttribute('aria-label', `${c.textContent}: ${words[i].textContent.trim()}`);
  c.onclick = () => { left = 0; clearInterval(pass); show(i); };
});
// Once through the ten languages, while on screen, then rest on the first; it waits while another tab is open. A click ends it.
part.addEventListener('seen', () => {
  roll(words[0], 1, 0, 'backwards').catch(() => {});
  whileSeen(box, (on) => {
    clearInterval(pass);
    if (on && left) pass = setInterval(() => { if (!part.matches('.on')) return; show((now + 1) % words.length); if (!--left) clearInterval(pass); }, 1700);
  });
});
