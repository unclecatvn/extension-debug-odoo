import { $, $$, calm } from '../../shared/page.js';
import { whenSeen } from '../../shared/scene.js';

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
