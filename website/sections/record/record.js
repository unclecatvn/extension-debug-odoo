import { $, $$, calm } from '../../shared/page.js';

const panel = $('.s-record');
const MORE = 1200; // how far the wide drawing's lines go on past its left side, so that they come from the edge of any screen

// Each order line is drawn with its value at the tip; the total is what has run along the bar so far.
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const between = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const drawing = (svg) => {
  const [from, to] = svg.dataset.bar.split(' '), sum = $('.sum', svg).firstChild;
  const parts = $$('[data-t]', svg).map((el) => {
    const value = +el.dataset.v || 0, times = el.dataset.t.split(' ');
    if (el.tagName === 'g') return { el, times };
    const rail = el.cloneNode(), length = el.getTotalLength();
    rail.classList.add('rail');
    svg.prepend(rail);
    if (value) svg.insertAdjacentHTML('beforeend', `<g class="tag" opacity="0"><rect x="-49" y="-17" width="98" height="34" rx="17"/><text y="7">${money.format(value)}</text></g>`);
    return { el, value, times, length, tag: value && svg.lastElementChild, first: el.getAttribute('d').startsWith(`M${-MORE} `) ? MORE / length : 0 }; // first: where the drawing's side is along the line
  });
  // out: from the drawing's side to the edge of the screen, in its units: a line starts there, not 1200 away.
  return (t, out) => {
    let total = 0;
    for (const { el, value, tag, first, times, length } of parts) {
      const run = .5 - .5 * Math.cos(Math.PI * between(t, ...times));
      if (!length) { el.style.opacity = run; continue; }
      const start = first && first - out / length, at = run && start + run * (1 - start);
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
};
if (!calm) for (const svg of $$('.pic svg', panel)) {
  const draw = drawing(svg);
  draw(0, 0);
  panel.addEventListener('seen', () => {
    const box = svg.getBoundingClientRect(), out = Math.max(0, box.left / box.width * 1440);
    let start;
    requestAnimationFrame(function step(now) {
      const t = (now - (start ??= now)) / 1000;
      draw(t, out);
      if (t < 4) requestAnimationFrame(step);
    });
  });
}
