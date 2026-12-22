// The product film's studio: the recorded window as an object in space (and any part of it lifted off), the lights, the
// covers that carry one scene into the next, and type.
import { art, put } from './stage.js';
import { box, mono, pointer, ping, sans, text, title } from './art.js';
import { at, brand, clamp, grounds, inOut, mix, out } from './brand.js';
import { BAR } from './tempo.js';

/** Seconds at a bar of the film and a beat within it. */
export const when = (bar, beat = 0) => (bar + beat / 4) * BAR;

const icon = new Image();
icon.src = '/website/public/icon.svg';
await icon.decode();
export const logo = () => art('logo', 512, 512, (g) => g.drawImage(icon, -16, -16, 544, 544), 2);

// The recorded page is 1440 × 810 CSS px. Rectangles of it are [x, y, width, height].
export const PAGE = [0, 0, 1440, 810], PANEL = [956, 82, 420, 720];

const turn = (a, b, deg) => { const r = deg * Math.PI / 180; return [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)]; };
/** A step of x, y, z from the middle of the page, turned as stage.js turns a plane. */
function turned({ rx = 0, ry = 0, rz = 0 }, x, y, z) {
  [y, z] = turn(y, z, rx); [x, z] = turn(x, z, ry); [x, y] = turn(x, y, rz);
  return [x, y, z];
}
/** Where a CSS pixel of the page is in space, `lift` px off it. A pose is { x, y, z, s, rx, ry, rz }: the middle of the page,
    px of artboard to a CSS px, degrees. */
export function place(pose, X, Y, lift = 0) {
  const [x, y, z] = turned(pose, (X - 720) * pose.s, (Y - 405) * pose.s, lift);
  return { x: pose.x + x, y: pose.y + y, z: pose.z + z };
}
/** The pose that shows the CSS pixel X, Y at sx, sy of the screen. */
export function shot(X, Y, sx, sy, { s, rx = 0, ry = 0, rz = 0, z = 0 }) {
  const pose = { x: 0, y: 0, z, s, rx, ry, rz }, p = place(pose, X, Y), k = 1 - p.z / 1900;
  return { ...pose, x: 960 + (sx - 960) * k - p.x, y: 540 + (sy - 540) * k - p.y };
}
export const blend = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], k)]));

/** A part of a picture that lies on the page, or `lift` off it. from: the rectangle the whole picture covers. */
export function piece(img, pose, [X, Y, W, H], { lift = 0, from = PAGE, r = 0, flat = 0, ...how } = {}) {
  const region = [(X - from[0]) / from[2], (Y - from[1]) / from[3], W / from[2], H / from[3]];
  const p = place(pose, X + W / 2, Y + H / 2, lift), k = 1 - flat; // flat: 0 with the page's angle, 1 facing us
  put({ id: img.id, w: W * pose.s, h: H * pose.s, region }, p.x, p.y, { z: p.z, rx: (pose.rx || 0) * k, ry: (pose.ry || 0) * k, rz: (pose.rz || 0) * k, r: r * pose.s + .01, ...how });
}

const chrome = () => art('browser', 1440, 58, (g) => {
  const { page } = grounds;
  box(g, 0, 0, 1440, 80, 20, page.rule);
  for (const x of [28, 52, 76]) box(g, x - 7, 22, 14, 14, 7, page.soft);
  box(g, 110, 11, 1180, 36, 18, page.ground);
  text(g, 'localhost/odoo/sales/7', 134, 30, 19, page.soft, 500);
  box(g, 1308, 9, 40, 40, 10, page.ground);
  g.drawImage(icon, 1313, 14, 30, 30);
  for (const y of [21, 29, 37]) box(g, 1372, y - 2.5, 5, 5, 2.5, page.soft);
}, 2);
/** The page in its browser, the extension's button beside the address. */
export function browser(gate, pose, how = {}) {
  piece(chrome(), pose, [0, -58, 1440, 80], { from: [0, -58, 1440, 58], r: 16, ...how, shadow: 0 });
  piece(gate, pose, PAGE, { r: 14, ...how });
}

const soft = () => art('soft', 512, 512, (g) => { g.shadowColor = grounds.night.ground; g.shadowBlur = 90; g.shadowOffsetX = 1024; box(g, -1024 + 96, 96, 320, 320, 24, grounds.night.ground); }, 1);
/** The shadow a lifted part throws on the page under it. */
export function cast(pose, [X, Y, W, H], lift, a = .55) {
  const grow = 1.6 + lift / 900;
  piece(soft(), pose, [X - W * (grow - 1) / 2, Y - H * (grow - 1) / 2 + lift / 12, W * grow, H * grow], { from: [X - W * (grow - 1) / 2, Y - H * (grow - 1) / 2 + lift / 12, W * grow, H * grow], a: a * clamp(lift / 80) });
}
/** The panel as a thing: a slab with an edge, turned in the light. */
export function slab(gate, pose, how = {}) {
  const edge = art('edge', 420, 720, (g) => box(g, 0, 0, 420, 720, 16, grounds.night.rule), 1);
  for (let i = 6; i > 0; i--) piece(edge, pose, PANEL, { from: PANEL, lift: -i * 3, r: 16, shadow: i === 6 ? .55 : 0 });
  piece(gate, pose, PANEL, { r: 16, ...how });
}

/** A rounded outline around a part; lift and flat as the part has them. */
export function ring(pose, [X, Y, W, H], color, k, { lift = 0, flat = 0 } = {}) {
  if (k <= 0) return;
  const m = art(`ring ${[W, H, color]}`, W + 16, H + 16, (g) => box(g, 5, 5, W + 6, H + 6, 10, null, color, 4), 3);
  piece(m, pose, [X - 8, Y - 8, W + 16, H + 16], { from: [X - 8, Y - 8, W + 16, H + 16], lift, flat, a: k });
}
/** The hand on the page, at X, Y; since: seconds after its click. */
export function hand(pose, X, Y, since = -1, color = brand, lift = 4, size = 1) {
  const p = place(pose, X, Y, lift);
  if (since >= 0 && since < .6) ping(p.x, p.y, since / .6, color);
  pointer(p.x, p.y, { z: p.z, s: size * (since >= 0 ? .95 - .2 * Math.exp(-(((since - .04) / .09) ** 2)) : .95) });
}

/** A pool of light: what a dark ground is lit with. */
export function light(x, y, radius, color, a = 1) {
  const m = art('light ' + color, 512, 512, (g) => {
    const f = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    [[0, 'ff'], [.35, 'a0'], [.7, '30'], [1, '00']].forEach(([at, alpha]) => f.addColorStop(at, color + alpha));
    g.fillStyle = f; g.fillRect(0, 0, 512, 512);
  }, 1);
  put(m, x, y, { s: radius / 256, a, dither: true });
}

/** A flat bar, from its middle. */
export function bar(x, y, w, h, color, how) {
  put({ ...art('bar' + color, 8, 8, (g) => box(g, 0, 0, 8, 8, 0, color), 1), w, h }, x, y, how);
}
/** The next scene's ground grows over this one, in the .25 s before it: a disc from x, y, or a band from the line y. */
export function disc(t, T, color, x, y) {
  const k = at(t, T - .25, T) ** 2;
  if (k > 0 && t < T) put(art('disc' + color, 1024, 1024, (g) => box(g, 0, 0, 1024, 1024, 512, color), 1), x, y, { s: 4.6 * k });
}
export function band(t, T, color, y) {
  const k = at(t, T - .25, T) ** 2;
  if (k > 0 && t < T) bar(960, mix(y, 540, k), 1940, 2180 * k, color);
}

const plate = (str, size, color, weight, family) => title(str, size, color, weight, family === mono ? -.045 : -.035, family);
/** One line of type from..to. x: its left edge, or its middle with `middle`. `enter`: it rises, or drops onto the beat from
    large ('hit'). `shake`: moments at which it rattles. */
export function say(t, str, x, y, size, color, [from, to], { middle, family = sans, weight = 670, enter = 'rise', shake = [], ...how } = {}) {
  if (t < from || t >= to) return;
  const p = plate(str, size, color, weight, family), come = out(t, from, from + (enter === 'hit' ? .22 : .35));
  const jolt = shake.reduce((sum, a) => sum + (t < a ? 0 : Math.exp(-8 * (t - a)) * Math.sin(52 * (t - a))), 0);
  const s = enter === 'hit' ? 1 + .35 * (1 - come) : 1, a = (enter === 'hit' ? clamp(come * 3) : come) * (1 - inOut(t, to - .15, to));
  put(p, (middle ? x : x + p.w / 2 - size * .16) + 26 * jolt, y + (enter === 'rise' ? size * .3 * (1 - come) : 0), { s, a, ...how });
}
/** A word whose letters take their time, one after another. */
export function drawl(t, str, x, y, size, color, [from, to], every) {
  let left = x;
  [...str].forEach((c, i) => {
    const p = plate(c, size, color, 700, sans), w = p.w - size * .32, come = inOut(t, from + i * every, from + i * every + .6);
    if (t < to && come > 0) put(p, left + w / 2, y - size * .2 * (1 - come), { a: come * (1 - inOut(t, to - .15, to)) });
    left += w;
  });
}
