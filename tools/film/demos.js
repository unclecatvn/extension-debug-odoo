// Six demos of docs/design/film/PLAN.md: a question, what was done in the recorded session, the answer. They loop: a clip ends
// on its first frame, and everything leaves the way it came in. Each takes its ground and its movement from its scene on the
// website: sheets that rise, a door that turns, lanes that climb, queries that fall, reels, a bar that flows.
import { art, begin, finish, put } from './stage.js';
import { icon, mono, sans, text, title } from './art.js';
import { at, clamp, fill, grounds, inOut, mix, onFill, out } from './brand.js';
import { cursor, edit, mark, move, reel, screen, still } from './take.js';

const live = reel();
const { flood, deep, night, page } = grounds;

/** A flat rectangle. */
const slab = (x, y, w, h, color, how) => put({ ...art('slab' + color, 8, 8, (g) => { g.fillStyle = color; g.fillRect(0, 0, 8, 8); }, 1), w, h }, x + w / 2, y + h / 2, how);
/** One that is seen at an angle: the clear pixels around it make its edges smooth. */
const RIM = 8;
const board = (key, w, h, color, paint = () => {}) => art(key, w + RIM * 2, h + RIM * 2, (g) => { g.fillStyle = color; g.fillRect(RIM, RIM, w, h); g.translate(RIM, RIM); paint(g); }, 1.34);

/** The question on a sheet the size of the artboard, with the tab's icon and name. */
const ask = (name, lines, x, y, size, color, paper = 'transparent') => board(name + ' asks', 1920, 1080, paper, (g) => {
  icon(g, name.toLowerCase(), x + 38, y, 58, color);
  text(g, name, x + 84, y + 3, 54, color, 600);
  lines.forEach((s, i) => text(g, s, x - size * .04, y + size * (.86 + i * .94), size, color, 670, sans, 'left', -.04));
});

/** One line of type, its left edge at x and its middle at y. k: how much of it has come up from behind its own foot. */
function say(s, x, y, size, color, k = 1, { family = sans, weight = 670, ...how } = {}) {
  if (k <= 0) return;
  const p = title(s, size, color, weight, family === mono ? -.05 : -.035, family);
  put({ ...p, h: p.h * k, region: [0, 0, 1, k] }, x + p.w / 2 - size * .16, y + p.h * (1 - k) / 2, how);
}
/** In at a, out at b. */
const during = (t, a, b) => out(t, a, a + .4) * (1 - inOut(t, b - .25, b));
/** Two travels of a clip: 0 to 1 as the question leaves, and -1 to 0 as it is back. */
const travel = (t, a, b, D) => t < D / 2 ? inOut(t, a, b) : inOut(t, D - 1.4, D - .3) - 1;

const clips = {
  // Sheets rise from below; the answer stands on the left, the sheet on the right.
  view: {
    duration: 9.6, poster: 7, rest: still('start', 10),
    now: edit([0, .1, 'start', 0, 10], [1.8, 2.9, 'customer', -700, 120], [3.05, 3.6, 'readonly', -400, 0]),
    async draw(t, now) {
      begin(t, { flat: page.ground });
      const lying = { x: 1500, y: 1130, w: 1920, h: 1080, cx: 480, cy: 300, s: 2, rx: 56, rz: -22, z: -500 };
      const v = move(t, lying, [1.2, 2.05, { x: 960, y: 540, cx: 418, cy: 330, s: 2.3, rx: 0, rz: 0, z: 0 }],
        [3.2, 4.1, { x: 1400, w: 978, h: 1120, cx: 1166, cy: 500, s: 2.35 }], [8.3, 9.1, { y: -900, rx: -40, rz: 10 }]);
      if (t > 8.3) screen(await this.rest(), move(t, { ...lying, y: 2030 }, [8.3, 9.35, { y: lying.y }]), page.rule, .14);
      screen(await live(now.id), v, page.rule, .14);
      mark(v, [1166, 488, 400, 52], page.hi, inOut(t, 4.2, 4.6));
      mark(v, [1166, 628, 400, 94], page.hi, inOut(t, 6, 6.4));
      if (t > 2) cursor(v, now, t, page.hi);
      const gone = 1 - inOut(t, 8.25, 8.7);
      say('state =', 90, 430, 190, page.ink, out(t, 4.6, 5.1) * gone, { family: mono });
      say('"sale"', 90, 632, 190, page.hi, out(t, 4.8, 5.3) * gone, { family: mono });
      say('From view_order_form.', 98, 815, 60, page.soft, out(t, 6.1, 6.5) * gone, { weight: 550 });
      put(ask('View', ['Why is', 'this field', 'read-only?'], 110, 110, 225, page.ink), 960, 540 - travel(t, 1.2, 2, 9.6) * 1080);
    },
  },

  // A revolving door: the question is on one leaf, it opens on the recording, and the next leaf shuts.
  security: {
    duration: 11, poster: 5.6,
    now: edit([1.4, 2.7, 'marc', -500, 8], [2.8, 3.3, 'marc', 400, 500], [3.3, 3.9, 'marc', 500, 1700],
      [6.1, 6.5, 'denied', 780, 1240], [6.5, 7.45, 'try', -700, 10], [7.7, 7.8, 'rights', 1346, 1360]),
    async draw(t, now) {
      begin(t, { flat: deep.ground });
      const v = move(t, { x: 560, y: 540, w: 978, h: 1010, cx: 1166, cy: 330, s: 2.35, ry: -9 }, [3.2, 4, { cy: 510 }]);
      if (t > 1.2 && t < 10.85) {
        screen(await live(now.id), v, deep.rule);
        mark(v, [1166, 523, 398, 72], page.bad, inOut(t, 4, 4.4) * (1 - inOut(t, 5.9, 6.1)));
        mark(v, [1166, 443, 398, 36], page.good, inOut(t, 8, 8.4));
        if (t < 7.7) cursor(v, now, t, page.bad);
        const x = 1140;
        say('Look as', x, 380, 185, deep.ink, during(t, 2.1, 3.95));
        say('Marc.', x, 560, 185, deep.ink, during(t, 2.25, 3.95));
        say('Personal', x, 380, 185, deep.bad, during(t, 4.3, 7.6));
        say('Orders', x, 560, 185, deep.bad, during(t, 4.45, 7.6));
        say('refuses him.', x, 710, 72, deep.ink, during(t, 4.7, 7.6), { weight: 550 });
        say('Try', x, 380, 185, deep.good, during(t, 7.9, 12));
        say('a group.', x, 560, 185, deep.good, during(t, 8.05, 12));
        say('Nothing is written.', x, 710, 72, deep.ink, during(t, 8.3, 12), { weight: 550 });
      }
      const leaf = ask('Security', ["Why can't", 'Marc open', 'this order?'], 130, 150, 255, deep.ink, deep.tint);
      const opened = inOut(t, 1.2, 2.2) * 90, shut = 90 - inOut(t, 9.8, 10.8) * 90;
      const door = (hinge, a) => { const r = a * Math.PI / 180; put(leaf, hinge + Math.sign(960 - hinge) * 960 * Math.cos(r), 540, { ry: Math.sign(hinge - 960) * a, z: -960 * Math.sin(r) }); };
      if (opened < 90) door(0, opened);
      else if (shut < 90) door(1920, shut);
    },
  },

  // Everything climbs to the right; what the call sent comes out as lanes behind the recording.
  rpc: {
    duration: 10, poster: 7.9,
    now: edit([1.3, 2.7, 'webread', -640, 60], [2.75, 2.85, 'webread', 130, 140], [5.3, 6.3, 'send', -500, 20], [6.5, 6.6, 'answer', 0, 10]),
    async draw(t, now) {
      begin(t, { flat: flood.ground });
      const slope = -4.5, rise = Math.tan(slope * Math.PI / 180), leave = inOut(t, 8.6, 9.6) * 3300;
      const along = (picture, x, y, k = 0) => put(picture, x + k, y + rise * (x + k - 960), { rz: slope }); // k px further up the slope
      const lane = (color) => board('lane' + color, 2300, 184, color);
      [['web_read', 3], ['sale.order', 3.3], ['[7]', 3.6], ['67 ms', 6.7]].forEach(([s, a], i) => {
        const y = 235 + i * 218, k = (inOut(t, a, a + .7) - 1) * 2300 + leave, last = i === 3;
        along(lane(flood.tint), 960, y);
        if (t < a) return;
        const p = title(s, 132, last ? onFill : fill, 640, -.05, mono);
        along(lane(last ? page.ground : onFill), 180, y, k);
        along(p, 90 + p.w / 2, y, k);
      });
      const come = (inOut(t, 1.35, 2.15) - 1) * 2300 + leave;
      const v = move(t, { x: 1410 + come, y: 540 + rise * (450 + come), w: 836, h: 1240, cx: 1166, cy: 440, s: 2.02, rz: slope }, [2.6, 3.2, { cy: 511 }]);
      if (t > 1.3 && t < 9.6) {
        screen(await live(now.id), v, onFill);
        mark(v, [1166, 503.5, 398, 124], page.hi, inOut(t, 3.2, 3.6));
        mark(v, [1166, 755, 398, 38], page.hi, inOut(t, 6.6, 6.9));
        cursor(v, now, t, page.hi);
      }
      along(ask('RPC', ['What did', 'that call', 'send?'], 120, 130, 265, onFill), 960, 540, travel(t, 1.2, 2, 10) * 2100);
    },
  },

  // Down: the request's queries hang from the top edge, the same one 18 times.
  perf: {
    duration: 9.4, poster: 6.6,
    now: edit([1.4, 2.6, 'profile', -500, 30], [2.75, 2.85, 'diagnosis', 4, 10]),
    async draw(t, now) {
      begin(t, { flat: night.ground });
      const v = move(t, { x: 960, y: -640, w: 1206, h: 1010, cx: 1166, cy: 447, s: 2.9 }, [1.25, 2.05, { y: 540 }],
        [4, 4.75, { y: 810, h: 480, cy: 540 }], [8.2, 8.9, { y: 1500 }]);
      const away = inOut(t, 8.2, 8.9), down = away * 1100, same = 18 * at(t, 4.7, 5.8);
      for (let i = 0; i < 89; i++) {
        const k = i % 5 === 2 ? clamp(same * (1 - away) - (i - 2) / 5) : 0;
        slab(i * 1920 / 89 + 5, 0, 11, mix(74, 160, k), k ? night.bad : night.rule);
      }
      say(Math.round(same) + '×', 300, 365 + down, 430, night.bad, out(t, 4.65, 5));
      say('the same query', 1010, 320 + down, 92, night.ink, out(t, 5.5, 5.9));
      say('ir_rule.py:134', 1010, 440 + down, 64, night.soft, out(t, 5.8, 6.2), { family: mono, weight: 500 });
      if (t > 1.2 && t < 9) {
        screen(await live(now.id), v, night.rule);
        mark(v, [1166, 535.6, 404, 154], page.bad, inOut(t, 3, 3.4));
        cursor(v, now, t, page.bad);
      }
      put(ask('Perf', ['Why is this', 'screen slow?'], 110, 370, 305, night.ink), 960, 540 + travel(t, 1.2, 2, 9.4) * 1080);
    },
  },

  // The trial above, what the database still holds below; numbers on reels.
  code: {
    duration: 10.6, poster: 7.6, rest: still('editor', 30),
    now: edit([1.4, 3.9, 'editor', 30, 3300], [3.9, 4.7, 'run', -430, 20], [4.85, 4.95, 'discount', 0, 10]),
    async draw(t, now) {
      begin(t, { flat: flood.ground });
      put(ask('Code', ['What would', 'this change do?'], 110, 110, 258, onFill), 960, 540 - travel(t, 1.2, 1.9, 10.6) * 760);
      slab(0, 710, 1920, 370, deep.ground);
      const pane = { x: 720, y: 1150, w: 1080, h: 760, cx: 1166, cy: 310, s: 2.6, rx: 24, rz: -5 };
      const back = inOut(t, 9.1, 9.8);
      const v = move(t, pane, [1.2, 2, { x: 960, y: 540, w: 1414, h: 900, s: 3.4, rx: 0, rz: 0 }],
        [5.1, 5.9, { x: 500, w: 894, h: 900, cy: 385, s: 2.15, ry: -7 }], [9.1, 9.8, { y: 1750, rx: 24 }]);
      if (t > 5.1) {
        const up = -back * 1000, down = (1 - out(t, 5.1, 5.8) + back) * 400;
        slab(1016, 170 + up, 236, 76, onFill, { a: out(t, 5.5, 5.8) });
        say('Dry run', 1036, 208 + up, 56, fill, out(t, 5.5, 5.8), { weight: 600 });
        reels('1,535.40', 1010, 410 + up, 218, onFill, t - 5.5);
        reels('1,706.00', 1010, 850 + down, 218, deep.ink, Infinity);
        say('Nothing saved', 1020, 1012 + down, 64, deep.hi, out(t, 6.9, 7.3), { weight: 600 });
      }
      if (t > 9.3) screen(await this.rest(), move(t, { ...pane, y: 1900 }, [9.4, 10.35, { y: pane.y }]), onFill);
      screen(await live(now.id), v, onFill);
      mark(v, [1166, 479, 404, 32], page.hi, inOut(t, 5.9, 6.3));
      if (t > 2) cursor(v, now, t, page.hi);
    },
  },

  // To the left, along a bar: the question is in it, then the field.
  record: {
    duration: 10.6, poster: 8.4, wide: still('escape', 34),
    now: edit([1.6, 3.3, 'filter', -300, 2200], [3.3, 4, 'total', -420, 30], [4.1, 4.3, 'details', -260, 0]),
    async draw(t, now) {
      begin(t, { flat: page.ground });
      const leave = inOut(t, 9.2, 10.3) * 1920;
      const v = move(t, { x: 2700, y: 505, w: 1206, h: 900, cx: 1166, cy: 562, s: 2.9 }, [1.2, 2, { x: 960 }], [5.9, 6.7, { x: -960 }]);
      if (t > 1.2 && t < 6.7) {
        screen(await live(now.id), v, page.rule);
        mark(v, [1166, 608, 400, 160], page.hi, inOut(t, 4.5, 4.9));
        cursor(v, now, t, page.hi);
      }
      if (t > 5.9) screen(await this.wide(), move(t, { x: 2880 - leave, y: 360, w: 1920, h: 720, cx: 688, cy: 385, s: 2 }, [5.9, 6.7, { x: 960 - leave }]), page.rule);
      const asking = { y: 145, h: 800 }, bar = move(t, asking, [1.5, 2.1, { y: 1000, h: 80 }], [6.6, 7.3, { y: 690, h: 390 }], [9.1, 9.7, asking]);
      slab(0, bar.y, 1920, bar.h, fill);
      const x = 90 - leave;
      say('amount_total', x, 848, 245, onFill, out(t, 6.9, 7.4), { family: mono });
      say('Computed from the order lines: 1,706.00', x + 12, 1006, 64, onFill, during(t, 7.4, 9.3), { weight: 550 });
      put(ask('Record', ['What is', 'this field?'], 110, 270, 310, onFill), 960 - travel(t, 1.2, 2, 10.6) * 1920, 540);
    },
  },
};

/** A number whose digits roll to their place, one after another from the left. since: seconds from the start. */
function reels(s, x, y, size, color, since) {
  [...s].forEach((c, i) => {
    const start = i * .09, digit = c >= '0' && c <= '9', turn = (1 - out(since, start, start + 1)) * 10;
    if (since > start) for (const n of digit ? '0123456789' : c) {
      const off = digit ? (n - c + turn + 15) % 10 - 5 : 0;
      if (Math.abs(off) < .75) say(n, x, y + off * size * 1.18, size, color, 1, { a: clamp(1.6 - Math.abs(off) * 2.2) });
    }
    x += size * (digit ? .56 : .26);
  });
}

const clip = clips[new URLSearchParams(location.search).get('film')];
export const { duration, poster } = clip;
export async function render(t) {
  await clip.draw(t, clip.now(t));
  finish({ clean: true });
}
