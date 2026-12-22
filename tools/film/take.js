// The recorded session (tools/record-intro.mjs) as a plane on the artboard: which frame, where the hand is, what is marked.
// A view of it is { x, y, w, h, cx, cy, s, rx, ry, rz }: a window of w × h artboard px centred on x, y; the CSS pixel cx, cy of
// the recorded page in its middle, s px per CSS px; the plane's tilt in degrees.
import { art, put, filmGate } from './stage.js';
import { box, pointer, ping } from './art.js';
import { at, mix, inOut } from './brand.js';

const { marks, frames, mouse, width: W, height: H } = await (await fetch('/take/track.json')).json();
// Chrome may deliver a small frame before the one it follows: order them by the time they were shown.
const shown = frames.map((time, id) => ({ time, id })).sort((a, b) => a.time - b.time);
const clicks = Object.values(marks).filter((m) => m.click);

const frameAt = (time) => (shown.findLast((f) => f.time <= time) ?? shown[0]).id;

function hand(time) {
  const i = Math.max(0, mouse.findLastIndex((m) => m[0] <= time)), [a, b] = [mouse[i], mouse[i + 1] ?? mouse[i]];
  const p = a === b ? 0 : at(time, a[0], b[0]);
  return { x: mix(a[1], b[1], p), y: mix(a[2], b[2], p) };
}

/** What is on screen at a time of the film. Rows of [from, to, mark, ms, ms]: the seconds from..to play what was recorded between
    those two moments, counted from the mark; until the next row starts, the last picture stays. */
export function edit(...rows) {
  const parts = rows.map(([from, to, mark, a, b]) => ({ from, to, a: marks[mark].time + a, b: marks[mark].time + b }));
  const hits = parts.flatMap((p) => clicks.filter((c) => c.time >= p.a && c.time <= p.b).map((c) => ({ x: c.x, y: c.y, t: mix(p.from, p.to, at(c.time, p.a, p.b)) })));
  return (t) => {
    const i = Math.max(0, parts.findLastIndex((p) => p.from <= t)), p = parts[i], now = mix(p.a, p.b, at(t, p.from, p.to));
    const to = hand(now), from = i ? hand(parts[i - 1].b) : to, k = inOut(t, p.from, p.from + .35); // over a cut the hand travels, it does not jump
    return { id: frameAt(now), x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), hit: hits.findLast((h) => h.t <= t) };
  };
}

/** The recorded frame without the badge in the panel's head that names the version of its Odoo: the product is for several. */
const sheet = new OffscreenCanvas(1, 1), ink = sheet.getContext('2d');
function unversioned(image) {
  const k = image.width / W, dark = (x, y) => ink.getImageData(x * k, y * k, 1, 1).data[1] < 120;
  sheet.width = image.width; sheet.height = image.height;
  ink.drawImage(image, 0, 0);
  if (dark(971, 104) && !dark(1256, 104)) { ink.fillStyle = '#fff'; ink.fillRect(1218 * k, 92 * k, 44 * k, 24 * k); } // the panel's icon is there, and no tooltip is over the badge
  return sheet;
}

/** A picture of the take on the GPU; it changes when another frame is asked for. */
export function reel() {
  const gate = filmGate();
  let on;
  return async (id) => {
    if (id !== on) {
      const image = await createImageBitmap(await (await fetch(`/take/${id}.jpg`)).blob());
      gate.update(unversioned(image));
      image.close();
      on = id;
    }
    return gate;
  };
}

/** One picture that stays: what was on screen ms after a mark. */
export const still = (mark, ms) => { const show = reel(), id = frameAt(marks[mark].time + ms); return () => show(id); };

/** The view after the moves of [from, to, what changes] that have begun by t. */
export const move = (t, view, ...moves) => moves.reduce((v, [from, to, change]) => {
  const k = inOut(t, from, to);
  return { ...v, ...Object.fromEntries(Object.entries(change).map(([key, x]) => [key, mix(v[key] ?? 0, x, k)])) };
}, view);

const tilt = ({ rx = 0, ry = 0, rz = 0 }) => ({ rx, ry, rz });

/** The place of a mark, for mark(). The launcher's was recorded without its size: it is 40 px. */
export const spot = (name, pad = 4) => { const { x, y, w = 40, h = 40 } = marks[name]; return [x, y, w + pad, h + pad]; };

/** Where a CSS pixel of the page is on the artboard: the turns of stage.js's plate. */
export function onto(v, X, Y) {
  const turn = (a, b, deg) => { const r = deg * Math.PI / 180; return [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)]; };
  const { rx, ry, rz } = tilt(v);
  let x = (X - v.cx) * v.s, y = (Y - v.cy) * v.s, z = 0;
  [y, z] = turn(y, z, rx); [x, z] = turn(x, z, ry); [x, y] = turn(x, y, rz);
  return { x: v.x + x, y: v.y + y, z: z + (v.z ?? 0) };
}

const EDGE = 4;
export function screen(gate, v, line, shadow = 0) {
  const w = v.w / v.s / W, h = v.h / v.s / H, how = { ...tilt(v), z: v.z };
  put({ ...gate, w: v.w, h: v.h, region: [v.cx / W - w / 2, v.cy / H - h / 2, w, h] }, v.x, v.y, { ...how, r: 22, shadow });
  // The plane's own edge is not antialiased: this line covers it.
  const W2 = 1920 + EDGE * 4, H2 = 1300, w2 = v.w + EDGE * 2, h2 = v.h + EDGE * 2;
  const edge = art('edge', W2, H2, (g) => box(g, EDGE, EDGE, v.w, v.h, 22, null, line, EDGE), 1.4, true);
  put({ ...edge, w: w2, h: h2, region: [0, 0, w2 / W2, h2 / H2] }, v.x, v.y, how);
}

/** A box around x, y, w, h (centre and size, CSS px of the page), drawn from left to right. */
export function mark(v, [x, y, w, h], color, k) {
  if (k <= 0) return;
  const m = art(`mark ${[w, h, color, v.s.toFixed(2)]}`, w * v.s + 24, h * v.s + 24, (g, w, h) => box(g, 5, 5, w - 10, h - 10, 14, color + '0c', color, 7));
  const p = onto(v, x - (1 - k) * (w / 2 + 12 / v.s), y);
  put({ ...m, w: m.w * k, region: [0, 0, k, 1] }, p.x, p.y, { ...tilt(v), z: p.z });
}

export function cursor(v, now, t, color) {
  const p = onto(v, now.x, now.y), { hit } = now, since = hit ? t - hit.t : 9;
  if (since < .6) { const c = onto(v, hit.x, hit.y); ping(c.x, c.y, since / .6, color); }
  const inside = Math.min(v.w / 2 - Math.abs(now.x - v.cx) * v.s, v.h / 2 - Math.abs(now.y - v.cy) * v.s); // it goes out at the window's edge
  pointer(p.x, p.y, { s: .95 - .2 * Math.exp(-(((since - .04) / .09) ** 2)), z: p.z, a: at(inside, 0, 40) });
}
