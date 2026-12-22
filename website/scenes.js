// The scenes: when each one plays, and what CSS cannot do in them. The contract with scenes.css is three classes: .wait holds
// a scene's start, .seen plays it, once and for good, .in is there while it is on screen: loops run only then. A scene that
// has none of them (no script, reduced motion) shows its finished state.
import { $, $$, EASE, calm } from './site.js';

// Once, when `share` of the element is on screen, or when it takes most of the screen.
const whenSeen = (el, share, then) => new IntersectionObserver((entries, o) => {
  if (!entries.some((e) => e.intersectionRatio >= share || e.intersectionRect.height > e.rootBounds.height * .6)) return;
  o.disconnect();
  then();
}, { threshold: [share, .1, .2, .3, .4, .5, .6, .7] }).observe(el);
const whileSeen = (el, then) => new IntersectionObserver((entries) => then(entries.at(-1).isIntersecting)).observe(el);

const play = (el) => { if (el.classList.replace('wait', 'seen')) el.dispatchEvent(new Event('seen')); };
const playWhenSeen = (el, picture, share) => {
  if (calm) return;
  el.classList.add('wait');
  whenSeen(picture, share, () => play(el));
};
if (!calm) for (const s of $$('.scene')) whileSeen(s, (on) => s.classList.toggle('in', on));
// The four wait for their picture (below): their heading alone is a third.
for (const s of $$('.scene:not(.s-rpc, .s-code, .s-security, .s-perf)')) playWhenSeen(s, s, .33);

{
  // The questions that run past: pointing at a tab, or tabbing to it, slides its question to the middle of its row, lit.
  const band = $('.s-questions'), tabs = $('.worlds', band);
  let shown = null;
  const light = (link) => {
    if (link === shown) return;
    shown = link;
    const moves = $$('.run', band).map((row) => {
      const q = link && $(`[data-q="${link.hash.slice(5)}"]`, row), r = q?.getBoundingClientRect();
      return { row, q, to: r ? `${(parseFloat(getComputedStyle(row).translate) || 0) + innerWidth / 2 - r.left - r.width / 2}px` : '' };
    });
    for (const { row, q, to } of moves) {
      row.style.translate = to;
      for (const s of row.children) s.classList.toggle('lit', s === q);
    }
  };
  for (const type of ['pointerover', 'focusin']) tabs.addEventListener(type, (e) => light(e.target.closest('a')));
  for (const type of ['pointerleave', 'focusout']) tabs.addEventListener(type, () => light(null));
}

// Record, on a screen wider than the drawing (1440 units): its lines go on to the edges of the screen.
const MORE = 1200;
for (const line of $$('.s-record .wide path')) line.setAttribute('d', line.getAttribute('d').replace(/^M0 /, `M${-MORE} `).replace(/H1440$/, `H${1440 + MORE}`));

// Record: each order line is drawn with its value at the tip; the total is what has run along the bar so far.
if (!calm) {
  const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const between = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  for (const svg of $$('.s-record svg')) {
    const [from, to] = svg.dataset.bar.split(' '), sum = $('.sum', svg).firstChild;
    const parts = $$('[data-t]', svg).map((el) => {
      const value = +el.dataset.v || 0, times = el.dataset.t.split(' ');
      if (el.tagName === 'g') return { el, value, times };
      const rail = el.cloneNode(), length = el.getTotalLength(), d = el.getAttribute('d');
      rail.classList.add('rail');
      svg.prepend(rail);
      if (value) svg.insertAdjacentHTML('beforeend', `<g class="tag" opacity="0"><rect x="-49" y="-17" width="98" height="34" rx="17"/><text y="7">${money.format(value)}</text></g>`);
      // What the drawing holds of a line: where it starts and ends along the path, the rest being beyond the drawing's edges.
      return { el, value, times, length, tag: value && svg.lastElementChild, first: d.startsWith(`M${-MORE} `) ? MORE / length : 0, last: d.endsWith(`H${1440 + MORE}`) ? 1 - MORE / length : 1 };
    });
    const draw = (t, out) => {
      let total = 0;
      for (const { el, value, tag, first, last, times, length } of parts) {
        const run = .5 - .5 * Math.cos(Math.PI * between(t, ...times));
        if (!length) { el.style.opacity = run; continue; }
        const start = first && first - out / length, end = last < 1 ? last + out / length : 1;
        const at = run === 0 || run === 1 ? run : start + run * (end - start);
        el.style.strokeDashoffset = 1 - at;
        if (!tag) continue;
        const p = (at - first) / (1 - first), shown = between(p, from * .9, from * 1.1) * (1 - between(p, to - .12, to));
        total += value * between(p, from, to);
        tag.setAttribute('opacity', shown);
        if (!shown) continue;
        const { x, y } = el.getPointAtLength(at * length);
        tag.setAttribute('transform', `translate(${x} ${y})`);
      }
      sum.data = money.format(total);
    };
    draw(0);
    whenSeen(svg, .45, () => {
      const out = 720 * Math.max(0, innerWidth / svg.clientWidth - 1); // from the drawing to the edge of the screen, in its units
      let start;
      requestAnimationFrame(function step(now) {
        const t = (now - (start ??= now)) / 1000;
        draw(t, out);
        if (t < 4) requestAnimationFrame(step);
      });
    });
  }
}

{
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
}

{
  const s = $('.s-code'), run = $('button', s);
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
}

{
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
}

{
  // The figure counts the queries as they land.
  const s = $('.s-perf'), times = $('.times', s);
  let landed = 0;
  s.addEventListener('seen', () => { times.textContent = ''; });
  $('.same', s).ontransitionend = (e) => { if (e.propertyName === 'transform' && landed < 10) times.textContent = `${++landed}×`; };
  playWhenSeen(s, $('.air', s), .75);
}

{
  // Translations: each letter leaves upwards, the next word's come from below, left to right by place, so that the two
  // never cross. Arabic letters join: that word moves whole.
  const part = $('#tab-translations'), box = $('.word', part), words = [...box.children], codes = $$('.langs button', part);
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
  // Once through the ten languages, while on screen, then rest on the first. A click ends it.
  part.addEventListener('seen', () => {
    roll(words[0], 1, 0, 'backwards').catch(() => {});
    whileSeen(box, (on) => {
      clearInterval(pass);
      if (on && left) pass = setInterval(() => { show((now + 1) % words.length); if (!--left) clearInterval(pass); }, 1700);
    });
  });
  playWhenSeen(part, box, .6);
}

{
  // Apps: the two figures count the modules as they appear.
  const part = $('#tab-apps');
  if (!calm) for (const kind of ['new', 'auto']) {
    const sum = $(`.sum.${kind} .n`, part).firstChild;
    sum.data = 0;
    for (const dot of $$(`.${kind}[style] circle`, part)) dot.addEventListener('animationstart', () => { sum.data = +sum.data + 1; });
  }
  playWhenSeen(part, $('.tree', part), .6);
}

{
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
}
