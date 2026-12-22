// Bars 0 to 4: a field that refuses the click, then the other questions, faster and faster, until all of it stops.
import { put, art, begin } from './stage.js';
import { text, box, pointer, mono, sans, line } from './art.js';
import { grounds, mix, at, inOut, out, fill, onFill } from './brand.js';
import { when, spring, knocks, standoff, layer, say, cross, field, padlock, marc, FIELD } from './intro-kit.js';

const { flood, deep, page, night } = grounds;
const DOOR = { x: 1630, w: 640, h: 1240 };

const clicks = [when(0, 4), when(0, 9), when(1, 4), when(1, 6), when(1, 8)];
export function refuses(t) {
  begin(t, { flat: flood.ground });
  const down = inOut(t, .46, .72), leave = inOut(t, when(1, 11), when(1, 14)), jolt = knocks(t, clicks);
  const morph = inOut(t, when(1, 12), when(2));
  const words = { y: -760 * leave };
  say(t, 'Why is this', 110, 200 + words.y, 290, flood.ink, { punch: when(0, 6) });
  say(t, 'read-only?', 110, 465 + words.y * 1.2, 290, flood.ink, { punch: when(0, 9) });
  const x = 960 + 14 * jolt, y = mix(540, 812, down) + 16 * knocks(t, [when(0, 6), when(0, 9)], 12), s = mix(1.14, 1, down);
  if (morph) layer('morph', (g) => {
    const w = mix(FIELD[0], DOOR.w, morph), h = mix(FIELD[1], DOOR.h, morph);
    box(g, mix(960, DOOR.x, morph) - w / 2, mix(812, 540, morph) - h / 2, w, h, 30 * (1 - morph), page.ground);
  });
  const a = 1 - at(morph, 0, .06);
  put(field(), x, y, { s: s - .02 * jolt, ry: -3 * jolt, rx: 4 * jolt, shadow: .09, a });
  const shut = spring(t, clicks[0]);
  put(padlock(), x + 715 * s, y + 24 * s, { s: s * shut * (1 + .16 * jolt), rz: 14 * jolt, a });
  const off = standoff(t, clicks) + 5 * leave;
  pointer(mix(1230, 1290, down) + 150 * off, y + 40 + 120 * off, { s: 2.1, rz: 9 * Math.min(off, 1) });
}

const rams = [when(2, 4), when(2, 9), when(2, 12)];
export function shutOut(t) {
  begin(t, { flat: deep.ground });
  const jolt = knocks(t, rams, 11), swallow = inOut(t, when(2, 13.4), when(3));
  say(t, "Why can't", 110, 230, 270, deep.ink, { punch: when(2) });
  say(t, 'Marc', 110, 520, 270, deep.ink, { punch: when(2, 2) });
  say(t, 'open it?', 110, 810, 270, deep.ink, { punch: when(2, 4) });
  const off = standoff(t, rams);
  const slide = (DOOR.x - DOOR.w / 2) * swallow, door = DOOR.x - DOOR.w / 2 - slide;
  if (swallow) layer('swallow', (g) => box(g, door, 0, 1920, 1080, 0, page.ground));
  put(marc(), door - 88 - 170 * off, 540, { s: .84, rz: -14 * off });
  put(art('door', DOOR.w, DOOR.h, (g, w, h) => {
    box(g, 0, 0, w, h, 0, page.ground);
    text(g, 'S00007', w / 2 - 15, 330, 138, page.ink, 670, sans, 'center');
    text(g, 'Gemini Furniture', w / 2 - 15, 430, 58, page.soft, 550, sans, 'center');
    box(g, 44, 590, 26, 190, 13, page.rule);
  }), DOOR.x - slide + 10 * jolt, 540, { ry: 3 * jolt });
  put(art('barred', 260, 260, (g) => cross(g, 130, 130, 84, page.bad, 44)), DOOR.x - 15 - slide, 790, { s: spring(t, rams[0]) * (1 + .1 * jolt) });
}

export function slow(t) {
  begin(t, { flat: page.ground });
  const from = when(3), drag = 1 - out(t, from, from + 1.9);
  say(t, 'Why is it', 110, 190, 190, page.ink);
  // The o is a spinner that sticks at every beat.
  layer('slow', (g) => {
    const size = 690, y = 640, r = 146, w = 98;
    const x = 84 + 260 * drag + text(g, 'sl', 84 + 260 * drag, y, size, page.ink, 670, sans, 'left', -.03) + r + w / 2 + 26 + 160 * drag, turns = (t - from) * 1.5, step = Math.floor(turns), a = 2 * Math.PI * (step + inOut(turns - step, .1, .9)) - 1.6;
    g.lineWidth = w; g.lineCap = 'butt';
    g.strokeStyle = page.rule; g.beginPath(); g.arc(x, y + 80, r, 0, 7); g.stroke();
    g.strokeStyle = page.bad; g.beginPath(); g.arc(x, y + 80, r, a, a + 1.9); g.stroke();
    text(g, 'w?', x + r + w / 2 + 6 + 220 * drag, y, size, page.ink, 670, sans, 'left', -.03);
  });
}

const calls = ['/mail/data', 'web_read sale.order', '/web/action/load', 'get_views sale.order', '/mail/thread/messages', '/mail/thread/data'];
const questions = ['What did it send?', 'Why is it slow?', "Why can't Marc open it?", 'Why is this read-only?'];
const ROW = 176;
const paints = [[fill, onFill], [deep.bad, onFill], [page.ground, page.ink], [deep.rule, deep.ink]];
const drops = [when(4, 3), when(4, 3), when(4, 6), when(4, 6), when(4, 8), when(4, 8), when(4, 9), when(4, 9)];
const STOP = when(4, 10);

/** The requests rush by; the questions pile up on them; at the stop every row falls into one line. */
export function sends(t) {
  begin(t, { flat: night.ground });
  const from = when(3, 12), shut = out(t, STOP, STOP + .2);
  layer('sends', (g) => {
    g.translate(960, 540); g.rotate(-.13 * (1 - shut));
    if (!shut) for (let k = -5; k <= 5; k++) for (let j = 0; j < 3; j++) {
      const speed = 2100 + 380 * ((k * k * 3 + 7) % 5), w = 960, x = ((k * 731 + j * 1500 + (t - from) * speed) % 4500 + 4500) % 4500 - 2700;
      box(g, x, k * ROW - 62, w, 124, 16, night.tint);
      text(g, calls[(k + 5 + j * 2) % calls.length], x + 50, k * ROW + 2, 62, night.soft, 600, mono);
    }
    for (let i = drops.length; i >= 0; i--) {
      const start = i ? drops[i - 1] : from, side = i % 2 ? -1 : 1, k = side * Math.ceil(i / 2);
      if (t < start) continue;
      const come = out(t, start, start + .22), h = mix(ROW + 1, 1.2, shut), y = k * (ROW * (1 - shut));
      const [back, front] = paints[(i + (i > 4 ? 1 : 0)) % 4], x = side * (1 - come) * -2300;
      box(g, x - 1400, y - h / 2, 2800, h, 0, shut > .9 ? fill : back);
      if (shut) continue;
      g.save(); g.clip();
      const str = questions[i % 4], w = text(g, str, 0, -9999, 190, front, 670) + 110;
      const drift = -side * (t - start) * (i ? 420 : 60);
      for (let n = i ? -2 : 0; n <= (i ? 2 : 0); n++) text(g, str, x + n * w + drift, y - 8, 190, front, 670, sans, 'center');
      g.restore();
    }
  });
  if (shut === 1) {
    // Silence. One line is left, and it draws in to a point of departure.
    const w = mix(1920, 260, inOut(t, STOP + .2, when(5) - .06));
    layer('rest', (g) => { box(g, 0, 0, 1920, 1080, 0, night.ground); line(g, 960 - w / 2, 540, 960 + w / 2, 540, fill, 12); });
  }
}
