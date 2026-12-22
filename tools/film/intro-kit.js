// What the scenes of the product film share: the score's clock, the ways things move, and the objects that come back.
import { put, art, canvas } from './stage.js';
import { title, text, box, line, icon, tabs, mono, sans } from './art.js';
import { grounds, out, clamp, brand, fill, onFill } from './brand.js';

/** Seconds at a bar of the film and a sixteenth within it. */
export const when = (bar, step = 0) => (bar + step / 16) * 5 / 3;

/** 0 to 1 past its mark and back, from `a`. */
export const spring = (t, a, tight = 11) => t <= a ? 0 : 1 - Math.exp(-tight * (t - a)) * Math.cos(26 * (t - a));
/** A knock at `a`: 1, then a trembling that dies away. */
export const knock = (t, a, decay = 9) => t < a ? 0 : Math.exp(-decay * (t - a)) * Math.cos(55 * (t - a));
export const knocks = (t, hits, decay) => hits.reduce((sum, a) => sum + knock(t, a, decay), 0);
/** How far something that hits at each of `hits` stands off: 0 on the hit, 1 when it has bounced back. */
export const standoff = (t, hits) => Math.min(...hits.map((a) => t < a ? clamp((a - t) / .14) ** 2 : out(t, a, a + .24)));

/** A flat painting of the whole frame, painted again for every picture. */
export const layer = (key, paint) => put(art(key, 1920, 1080, paint, canvas.width / 1920, true), 960, 540);

/** Large type from its left edge. `punch`: the time it lands. */
export function say(t, str, x, y, size, col, { punch, s = 1, family = sans, weight = 670, spacing = -.026, ...style } = {}) {
  if (t < punch) return;
  const plate = title(str, size, col, weight, spacing, family);
  if (punch != null) s += .22 * (1 - out(t, punch, punch + .2));
  put(plate, x + (plate.w / 2 - size * .16) * s, y, { s, ...style });
}

function lock(g, x, y, size, col, hole) {
  g.lineWidth = size * .14; g.strokeStyle = col;
  g.beginPath(); g.arc(x, y - size * .16, size * .23, Math.PI, 0); g.lineTo(x + size * .23, y + size * .1); g.moveTo(x - size * .23, y - size * .16); g.lineTo(x - size * .23, y + size * .1); g.stroke();
  box(g, x - size * .38, y, size * .76, size * .56, size * .1, col);
  box(g, x - size * .05, y + size * .17, size * .1, size * .22, size * .05, hole);
}
export function cross(g, x, y, r, col, width) { line(g, x - r, y - r, x + r, y + r, col, width); line(g, x + r, y - r, x - r, y + r, col, width); }

const page = grounds.page;
export const FIELD = [1640, 360];
export const field = () => art('field', ...FIELD, (g, w, h) => {
  box(g, 0, 0, w, h, 30, page.ground);
  text(g, 'Customer', 72, 88, 62, page.soft, 600);
  text(g, 'Gemini Furniture', 64, 222, 190, page.ink, 670, sans, 'left', -.03);
}, 2);
export const padlock = () => art('padlock', 200, 200, (g) => lock(g, 100, 92, 160, page.ink, page.ground), 2);
export const marc = (back = fill, front = onFill) => art('marc' + back, 200, 200, (g) => {
  box(g, 0, 0, 200, 200, 44, back);
  text(g, 'M', 100, 108, 138, front, 700, sans, 'center');
}, 2);

const mark = new Image();
mark.src = '/website/public/icon.svg';
await mark.decode();
export const logo = () => art('logo', 512, 512, (g) => g.drawImage(mark, -16, -16, 544, 544), 2);

export const PANEL = [860, 1120];
/** The panel, as the extension shows it for the field that was clicked. */
export const panel = () => art('panel', ...PANEL, (g, w, h) => {
  box(g, 0, 0, w, h, 34, page.ground);
  g.drawImage(mark, 44, 36, 76, 76);
  text(g, 'sale.order', 142, 76, 46, page.ink, 700, mono);
  box(g, 436, 46, 92, 58, 14, page.tint); text(g, '#7', 482, 76, 40, brand, 700, mono, 'center');
  box(g, 36, 148, w - 72, 100, 20, page.tint);
  box(g, 36 + 88, 148, 88, 100, 20, page.rule); box(g, 36 + 88, 240, 88, 8, 4, brand);
  tabs.forEach((name, i) => icon(g, name.toLowerCase(), 80 + 87.6 * i, 198, 46, i === 1 ? brand : page.soft));
  text(g, 'partner_id', 48, 336, 62, page.ink, 700, mono);
  text(g, 'many2one', 460, 338, 42, page.soft, 500, mono);
  line(g, 48, 400, w - 48, 400, page.rule, 3);
}, 2);
