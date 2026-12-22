// The first screen. A question becomes the title, floods the hero with its ground from where it was asked, and the
// extension answers it in the demo (demo/, whose window.demo is `odoo` here). It is asked by its tab, by a tab of the
// panel, or by the tour: the hero playing itself.
import { $, $$, EASE, calm, root } from '../../shared/page.js';

const hero = $('#demo'), sky = $('.sky', hero), desk = $('.desk', hero), frame = $('iframe', desk), film = $('#film');
const asks = $$('.asks button', hero), titles = $$('[data-q]', hero), finds = $$('.find', hero);
let asked = 'view', odoo = null;
const FRESH = '/demo/?fresh'; // the sample's order, whatever the visitor made of it before
const load = (iframe, url) => iframe.contentWindow.location.replace(url); // not a step of the browser's Back

const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// A point of the demo's page, on this page: the window is scaled as a whole.
const onPage = (x, y) => { const r = desk.getBoundingClientRect(), k = r.width / desk.offsetWidth; return [r.left + x * k, r.top + y * k]; };

// ---------- The title. Each word slides in its own clip. Japanese and Chinese have no spaces: the words are the browser's,
// with the particles and marks that must not start a line kept on the word before. A no-break space keeps its words together.
const cut = globalThis.Intl?.Segmenter && /^(ja|zh)/.test(root.lang) && new Intl.Segmenter(root.lang, { granularity: 'word' });
if (!calm) for (const title of titles) {
  const words = [];
  for (const piece of title.textContent.split(/([ \n]+)/)) {
    if (!cut || !piece.trim()) { words.push(piece); continue; }
    for (const { segment } of cut.segment(piece)) {
      if (/^[\p{Script=Hiragana}\p{P}]+$/u.test(segment) && words.at(-1)?.trim()) words[words.length - 1] += segment;
      else words.push(segment);
    }
  }
  title.replaceChildren(...words.filter(Boolean).map((w) => {
    if (!w.trim()) return ' ';
    const clip = document.createElement('span');
    clip.append(document.createElement('span'));
    clip.firstChild.textContent = w;
    return clip;
  }));
}
let sliding = [];
const slide = (from, to, after) => { // `after`: when the new ground is behind the title
  for (const a of sliding) a.cancel();
  const move = (title, state, keys, { delay, ...options }, step) => {
    const words = [...title.children].map(({ firstChild: word }, i) => word.animate(keys, { ...options, delay: delay + i * step, fill: 'both' }));
    const over = () => title.classList.remove(state);
    title.classList.add(state);
    words.at(-1).finished.then(over, over);
    return words;
  };
  sliding = [
    ...move(from, 'leaves', { transform: ['none', 'translateY(-125%)'] }, { duration: 260, delay: Math.max(0, after - 340), easing: 'cubic-bezier(.6, 0, .9, .5)' }, 20),
    ...move(to, 'comes', { transform: ['translateY(125%)', 'none'] }, { duration: 620, delay: after, easing: EASE }, 45),
  ];
};

// ---------- The flood: a disc of the next ground's colour grows from the point asked, and what the ground holds comes in on
// it. Both are drawn once and moved by the compositor. The disc's easing is 3t²-2t³, which can be turned round: `reach` says
// when it gets to a thing, and that is when the thing takes the new ground's colours.
const FLOOD = 950;
const grounds = $$('.g', sky), disc = $('.wave', sky);
const dyed = $$('.over :is(.logo, nav > a, .tool, .gh, .btn), .pitch p, .pitch .btn, .watch, .watch span:last-child, .note');
const groundOf = (tab) => grounds.find((g) => g.dataset.g === tab);
const settleOn = (ground) => { for (const g of grounds) { g.classList.toggle('on', g === ground); g.classList.remove('comes'); } disc.hidden = true; };
let wave = null, over = 0;
const flood = (tab, [x, y]) => {
  const ground = groundOf(tab), all = sky.getBoundingClientRect();
  if (wave) { wave.cancel(); wave = null; settleOn(groundOf(asked)); } // the one before is not over
  if (calm) { settleOn(ground); root.dataset.now = tab; return () => 0; }
  // as far as the screen's farthest corner: what is outside it needs no wave
  const top = Math.max(0, all.top), end = Math.min(innerHeight, all.bottom);
  const far = Math.hypot(Math.max(x - all.left, all.right - x), Math.max(y - top, end - y));
  const reach = (el) => {
    const [cx, cy] = middle(el), p = Math.min(1, Math.hypot(cx - x, cy - y) / far);
    return FLOOD * (.5 - Math.sin(Math.asin(1 - 2 * p) / 3));
  };
  const times = dyed.map(reach);
  dyed.forEach((el, i) => el.style.setProperty('--when', `${times[i]}ms`));
  root.dataset.now = tab;
  disc.dataset.g = tab;
  disc.hidden = false;
  disc.style.cssText = `z-index: ${++over}; translate: ${x - all.left}px ${y - all.top}px`;
  ground.style.cssText = `z-index: ${++over}; --late: ${FLOOD * .45}ms`;
  ground.classList.add('on', 'comes');
  ground.animate({ opacity: [0, 1] }, { duration: FLOOD * .3, delay: FLOOD * .5, fill: 'backwards' });
  const mine = wave = disc.animate({ scale: [0, far / 500] }, { duration: FLOOD, easing: 'cubic-bezier(.3333, 0, .6667, 1)', fill: 'forwards' });
  mine.onfinish = () => { wave = null; mine.cancel(); settleOn(ground); for (const el of dyed) el.style.removeProperty('--when'); };
  return reach;
};

// The title, the ground and the lit tab
const turnTo = (tab, from) => {
  if (tab === asked) return;
  const [last, next] = [asked, tab].map((q) => titles.find((t) => t.dataset.q === q));
  const reach = flood(tab, from), h1 = next.parentElement, high = h1.offsetHeight;
  last.classList.remove('on');
  next.classList.add('on');
  // the title of a tab picked in the panel may be longer than the five: smaller, so the window stays where it is
  for (let size = 1; h1.offsetHeight > high && size > .5;) next.style.fontSize = `${size -= .04}em`;
  if (!calm) slide(last, next, Math.max(200, reach(h1) - 60));
  asked = tab;
  for (const b of asks) {
    const lit = b.dataset.tab === tab, row = b.parentElement;
    b.setAttribute('aria-pressed', lit);
    if (lit && row.scrollWidth > row.clientWidth) row.scrollBy({ left: b.getBoundingClientRect().left - row.getBoundingClientRect().left - Math.max(0, row.clientWidth - b.offsetWidth) / 2 });
  }
};

// ---------- What the question is about: an element of the demo's page, whose pixels are those of the desk. A mark goes
// round it.
const mark = $('.mark', desk), named = { view: 'partner_id', security: 'sale.order #7', record: 'amount_total', perf: 'order_line', rpc: 'web_read' };
const target = () => odoo?.target(asked);
const clips = (el) => { const all = []; for (let s = el.parentElement; s; s = s.parentElement) if (/auto|scroll|hidden/.test(frame.contentWindow.getComputedStyle(s).overflowY)) all.push(s.getBoundingClientRect()); return all; };
// What can be seen of the page where `el` is; on a phone the panel lies over its lower part.
const sight = (el) => {
  const p = odoo.panel()?.frameElement?.getBoundingClientRect(), all = clips(el);
  const left = Math.max(0, ...all.map((r) => r.left)), top = Math.max(0, ...all.map((r) => r.top)), right = Math.min(desk.offsetWidth, ...all.map((r) => r.right));
  return { left, top, right, bottom: Math.min(desk.offsetHeight, ...all.map((r) => r.bottom), ...(p?.width && p.left < (left + right) / 2 ? [Math.max(top, p.top)] : [])) };
};
const rectOf = (el) => { // a heading: its text, not its line
  if (el.tagName !== 'H1') return el.getBoundingClientRect();
  const text = frame.contentDocument.createRange();
  while (el.firstElementChild) el = el.firstElementChild;
  text.selectNodeContents(el);
  return text.getBoundingClientRect();
};
const placeMark = () => {
  const el = target();
  mark.hidden = !el;
  if (!el) return;
  const r = rectOf(el), s = sight(el), left = Math.max(r.left - 8, s.left + 2), top = Math.max(r.top - 8, s.top + 2);
  const width = Math.min(r.right + 8, s.right - 2) - left, height = Math.min(r.bottom + 8, s.bottom - 2) - top;
  mark.hidden = width < 1 || height < 1;
  if (mark.hidden) return;
  Object.assign(mark.style, { translate: `${left}px ${top}px`, width: `${width}px`, height: `${height}px` });
  mark.dataset.n = named[asked];
};
const drawMark = () => {
  if (calm || mark.hidden) return;
  $('rect', mark).animate({ strokeDasharray: ['1 1', '1 1'], strokeDashoffset: [1, 0] }, { duration: 750, easing: 'cubic-bezier(.5, 0, .2, 1)' });
  mark.animate({ clipPath: ['inset(0 100% 0 0)', 'inset(0)'] }, { duration: 260, easing: EASE, pseudoElement: '::before' });
};
// Scrolls the demo's page to it, and that page alone (scrollIntoView would take this one along). Gives how far it goes.
const bring = (el) => {
  const s = el.closest('.o_content'), { top, bottom } = sight(el), r = rectOf(el);
  const y = r.top - top - Math.max(32, (bottom - top - r.height) / 2); // 32: the mark and its name
  const by = Math.max(-s.scrollTop, Math.min(s.scrollHeight - s.clientHeight - s.scrollTop, y));
  s.scrollBy({ top: by, behavior: calm ? 'instant' : 'smooth' });
  return by;
};

// ---------- Asking. Until the visitor uses the demo, a wheel or a finger over it scrolls this page, as over a picture: its
// two scrollers wait, but not while the extension finds its answer: it scrolls them itself. A window of it is prepared the
// first time it is seen (the panel may open later).
const inUse = () => hero.classList.contains('using');
const handOver = (using, waits = !using) => {
  hero.classList.toggle('using', using);
  for (const w of odoo ? [frame.contentWindow, odoo.panel()] : []) {
    if (!w) continue;
    if (!w.toured) {
      w.toured = true;
      w.addEventListener('pointermove', hold, { capture: true, passive: true });
      w.document.head.insertAdjacentHTML('beforeend', '<style>main, .o_content { scrollbar-gutter: stable; } .toured :is(main, .o_content) { overflow: hidden !important; }</style>');
    }
    w.document.documentElement.classList.toggle('toured', waits);
  }
};
// The extension answers the question on show, and the page in the demo scrolls to what it is about.
const answer = async () => {
  const tab = asked, now = odoo;
  handOver(false, false);
  placeMark();
  drawMark();
  await now.ask(tab).catch(() => {}); // no answer: the panel says why
  if (asked !== tab || odoo !== now || inUse()) return;
  handOver(false);
  if (target()) bring(target());
  placeMark();
};
const ask = (tab, from) => {
  turnTo(tab, from);
  hero.classList.remove('using');
  for (const f of finds) f.classList.toggle('on', f.dataset.g === tab);
  if (odoo) answer(); // else once the demo is there
};

// ---------- The tour: the question's underline comes up in six seconds, at the end of which the cursor has reached the next
// thing to ask about, and clicks. It waits while the visitor's pointer moves over the demo. The first thing they do there
// ends it, as do a question picked and the button at the end of the row, which then offers it again.
const TURN = 6000, MOVE = 950;
const POINT = [.62, .55], POINTS = { rpc: [.86, .07] }; // where the cursor clicks, as a share of the thing
const cursor = $('.cursor', desk), [ring, arrow] = cursor.children, auto = $('#auto');
let touring = !calm, seen = true, held = false, moves = [], at = [0, 0];
const putCursor = ([x, y]) => { at = [x, y]; cursor.style.translate = `${x}px`; arrow.style.translate = ring.style.translate = `0 ${y}px`; };
const clickOn = (tab, then) => {
  const el = odoo.target(tab), from = at, timing = { duration: MOVE, fill: 'backwards' };
  let to = [desk.offsetWidth / 2, desk.offsetHeight / 2];
  if (el) {
    const by = bring(el), r = rectOf(el), s = sight(el), [x, y] = POINTS[tab] ?? POINT;
    to = [r.left + r.width * x, Math.max(s.top + 16, Math.min(s.bottom - 16, r.top + r.height * y - by))];
  }
  // across and down each at their own pace: the path bends, as a hand's does
  const across = cursor.animate({ translate: [`${from[0]}px`, `${to[0]}px`] }, { ...timing, easing: 'cubic-bezier(.5, 0, .1, 1)' });
  moves.push(across, arrow.animate({ translate: [`0 ${from[1]}px`, `0 ${to[1]}px`] }, { ...timing, easing: 'cubic-bezier(.35, 0, .25, 1)' }));
  putCursor(to);
  across.onfinish = () => {
    arrow.animate({ scale: [1, .82, 1] }, 260);
    ring.animate({ scale: [.2, 1], opacity: [1, 0] }, { duration: 620, easing: 'cubic-bezier(.1, .6, .3, 1)' });
    ask(tab, onPage(...to));
    then();
  };
};
let due = null; // the wait in progress, { then, left, since, id }: a plain timer, which draws nothing while it runs
const runTimer = () => { due.since = performance.now(); due.id = setTimeout(() => { const { then } = due; due = null; then(); }, due.left); };
const wait = (ms, then) => { due = { then, left: ms }; runTimer(); };
const stop = () => { for (const a of moves) a.cancel(); moves = []; clearTimeout(due?.id); due = null; };
const nextTurn = () => {
  stop();
  const i = asks.findIndex((b) => b.dataset.tab === asked), next = asks[(i + 1) % asks.length].dataset.tab;
  if (i >= 0) moves.push(asks[i].firstElementChild.animate({ opacity: [.15, 1] }, { duration: TURN, pseudoElement: '::after' })); // not a transform: while one runs, Chrome redraws this page on the main thread
  wait(TURN - MOVE, () => clickOn(next, nextTurn));
};
// Runs only while it can be seen: on the screen, in the tab in front, with no film over it, and not under the visitor's hand.
const watch = () => {
  const run = seen && !held && !document.hidden && !film.open;
  if (due && run && !due.id) runTimer();
  else if (due?.id && !run) { clearTimeout(due.id); due.id = 0; due.left -= performance.now() - due.since; }
  for (const a of moves) {
    if (run && a.playState === 'paused') a.play();
    else if (!run && a.playState === 'running') a.pause();
  }
};
// From the start: the cursor comes in and clicks the question on show, or the first one.
const setTour = (on) => {
  touring = on;
  hero.classList.toggle('plays', on);
  cursor.hidden = !on;
  stop();
  if (!on || !odoo) return;
  putCursor([desk.offsetWidth * .5, desk.offsetHeight * .86]);
  wait(900, () => clickOn(asks.some((b) => b.dataset.tab === asked) ? asked : 'view', nextTurn));
  watch();
};
let idle;
const hold = (e) => {
  if (!touring || !(e.movementX || e.movementY)) return; // still: the page moved under the pointer
  clearTimeout(idle);
  idle = setTimeout(letGo, 1600);
  if (held) return;
  held = true;
  hero.classList.add('held');
  watch();
};
const letGo = () => { clearTimeout(idle); held = false; hero.classList.remove('held'); watch(); };
// The visitor works in the demo: nothing of ours moves, points or covers any more.
const use = () => { if (touring) setTour(false); letGo(); handOver(true); };

hero.classList.toggle('plays', touring);
auto.hidden = calm;
auto.onclick = () => {
  if (touring) { use(); frame.focus(); return; }
  if (odoo?.changed()) { hero.classList.remove('live', 'using'); odoo = null; load(frame, FRESH); } // its onload starts the tour
  setTour(true);
};
for (const b of asks) b.onclick = (e) => { if (touring) setTour(false); ask(b.dataset.tab, e.detail ? [e.clientX, e.clientY] : middle(b)); }; // the keyboard has no point
if (!calm) {
  new IntersectionObserver((entries) => { seen = entries.at(-1).isIntersecting; watch(); }, { threshold: .15 }).observe($('.win', hero));
  document.addEventListener('visibilitychange', watch);
  film.addEventListener('toggle', watch);
}

// ---------- The demo starts once this page is drawn, and again whenever its page is loaded (Odoo's debug mode does that).
frame.onload = async () => {
  const w = frame.contentWindow, mine = w.demo;
  await mine?.ready;
  if (!mine || w.demo !== mine) return;
  odoo = mine;
  w.addEventListener('scroll', placeMark, { capture: true, passive: true });
  if (hero.classList.contains('live')) return handOver(inUse());
  hero.classList.add('live');
  await answer();
  if (touring) setTour(true);
};
if (document.readyState === 'complete') load(frame, FRESH);
else addEventListener('load', () => load(frame, FRESH));
new ResizeObserver(placeMark).observe(desk);
const reload = $('#reload');
reload.onclick = () => { use(); load(frame, '/demo/'); };
for (const el of [reload, $('.url-bar a', hero)]) el.title = el.textContent;

// The toolbar's icon: the extension's popup, made again each time it opens, as the browser does.
const popup = $('#popup'), sheet = popup.firstElementChild, icon = $('#ext');
popup.addEventListener('beforetoggle', (e) => {
  popup.classList.remove('up');
  if (e.newState === 'open') { use(); load(sheet, '/demo/ext/popup/index.html'); }
});
sheet.onload = () => {
  const w = sheet.contentWindow;
  if (!popup.matches(':popover-open') || w.location.protocol === 'about:') return;
  new w.ResizeObserver(() => {
    sheet.style.height = `${w.document.body.offsetHeight}px`;
    const r = icon.getBoundingClientRect(), k = r.width / icon.offsetWidth; // the window's scale
    popup.style.top = `${scrollY + r.bottom + 6}px`;
    popup.style.left = `${Math.max(8, r.right - 320 * k)}px`;
    popup.style.maxHeight = `${Math.max(320, innerHeight - r.bottom - 14) / k}px`;
    popup.classList.add('up');
  }).observe(w.document.body);
  w.focus();
};
addEventListener('resize', () => popup.hidePopover());

// What the visitor does in the demo comes back as messages.
const panelTab = (tab) => { // where it is on this page
  try {
    const w = odoo.panel(), r = w.frameElement.getBoundingClientRect(), [x, y] = middle($(`[role="tab"][data-tab="${tab}"]`, w.document));
    return onPage(r.left + x, r.top + y);
  } catch { return middle(desk); }
};
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data?.demo) return;
  const { demo: what, tab, url } = e.data;
  if (what === 'touch') { popup.hidePopover(); use(); }
  else if (what === 'popup-close') popup.hidePopover();
  else if (what === 'url') $('#address').textContent = url;
  else if (what === 'tab' && groundOf(tab)) turnTo(tab, panelTab(tab));
});
