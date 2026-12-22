// Six demos of docs/design/film/PLAN.md: a question, the whole Odoo page so one sees where this is, the steps one at a time,
// the answer. They loop: a clip ends on its first frame, and everything leaves the way it came in. Each takes its ground and its
// movement from its scene on the website: sheets that rise, a door that turns, lanes that climb, queries that fall, reels, a bar.
// Times are in beats of the song, four to a bar; what is clicked is clicked on the beat. The order of a step: its caption, the hand, the click, what the panel answers. No two at once, and no camera with any of them.
import { art, begin, finish, put } from './stage.js';
import { box, icon, mono, sans, text, title } from './art.js';
import { at, clamp, fill, grounds, inOut, mix, onFill, out } from './brand.js';
import { cursor, edit, mark, move, onto, reel, screen, spot, still } from './take.js';
import { BAR } from './tempo.js';

const BEAT = BAR / 4; // seconds
const live = reel();
/** take.js's edit in beats. */
const cut = (...rows) => edit(...rows.map(([from, to, ...what]) => [from * BEAT, to * BEAT, ...what]));
/** A click on a mark on beat t, as rows of cut: the hand comes, waits a beat on the target, clicks, and the recording runs on for
    `after` ms. lead: how long before the click the hand had set out in the recording, in ms. */
const press = (mark, t, after, lead = 620) => [[t - 2.5, t - 1, mark, -lead, -95], [t - .2, t + after / 1000 / BEAT, mark, -200 * BEAT, after]];
// Lines of the song, as film.mjs lays them: "Don't tell me what... show me why!", under the question and its leaving; then "Open it up and
// look inside" and "Odoo Debug, show me why", under the page and its panel. The line about the tab is each clip's own.
const HOOK = [.1, 7.1, 9.02], OPEN = [2.46, 11.46, 13.1], NAME = [4.38, 13.38, 15.02];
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

/** A picture with its left edge at x and its middle at y. k: how much of it has come up from behind its own foot. */
function rise(p, x, y, k = 1, { rz = 0, ...how } = {}) {
  if (k <= 0) return;
  const a = rz * Math.PI / 180, dx = p.w / 2, dy = p.h * (1 - k) / 2;
  put({ ...p, h: p.h * k, region: [0, 0, 1, k] }, x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a), { rz, ...how });
}
/** One line of type. */
const say = (s, x, y, size, color, k, { family = sans, weight = 670, ...how } = {}) =>
  rise(title(s, size, color, weight, family === mono ? -.05 : -.035, family), x - size * .16, y, k, how);
/** In at a, out at b. */
const during = (t, a, b) => out(t, a, a + 1) * (1 - inOut(t, b - .6, b));
/** The caption of step n, up from a to b. */
const step = (t, n, a, b, words, x, y, ink, paper, how) => rise(art(`step ${n} ${words} ${ink}`, 900, 96, (g) => {
  box(g, 0, 8, 80, 80, 40, ink);
  text(g, String(n), 40, 50, 52, paper, 700, sans, 'center');
  text(g, words, 104, 50, 66, ink, 640, sans, 'left', -.03);
}), x, y, during(t, a, b), how);
/** Points at what will be clicked: from its caption to the click. */
const aim = (t, v, name, a, click) => mark(v, spot(name), page.hi, inOut(t, a, a + 1) * (1 - inOut(t, click, click + .35)));

const WHOLE = { cx: 720, cy: 405 }, PANEL = [1166, 442, 424, 720], CUSTOMER = [185, 270, 330, 104];
/** Names the two things to know, over the whole window: the page and the panel. */
function places(t, v, a, b, ink, line) {
  const k = during(t, a, b), how = { rz: v.rz, weight: 620 };
  for (const [s, X, from] of [['An order in Odoo', 0, 0], ['Odoo Debug', 956, 1]]) {
    const p = onto(v, X, -48 / v.s);
    say(s, p.x + 6, p.y, 60, ink, Math.min(k, out(t, a + from, a + from + 1)), how);
  }
  mark(v, PANEL, line, inOut(t, a + 1, a + 2) * (1 - inOut(t, b - .6, b)));
}

/** The question's two travels in a clip of D beats: 0 to 1 as the question leaves, and -1 to 0 as it is back. */
const travel = (t, D) => t < D / 2 ? inOut(t, 4, 6.4) : inOut(t, D - 3.4, D - .7) - 1;

const clips = {
  // Sheets rise from below; the answer stands on the left, the sheet on the right.
  view: {
    bars: [7, 8, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22], voice: [HOOK, OPEN, NAME, [7, 16, 19.15]],
    poster: 45, rest: still('start', 10),
    now: cut([0, .1, 'start', 0, 10], ...press('launch', 16, 900), ...press('view', 21, 390), [22.3, 23.5, 'view', 1780, 2270],
      ...press('picker', 27, 300), ...press('customer', 31, 110, 1000), [32, 33.6, 'customer', 340, 1020]),
    async draw(t, now, D) {
      begin(page.ground);
      const lying = { ...WHOLE, x: 1500, y: 1130, w: 1920, h: 1080, s: 4 / 3, rx: 56, rz: -22, z: -500 };
      const v = move(t, lying, [4, 7, { x: 960, y: 468, w: 1600, h: 900, s: 10 / 9, rx: 0, rz: 0, z: 0 }],
        [33.8, 36.5, { x: 1400, y: 540, w: 978, h: 1120, cx: 1166, cy: 500, s: 2.35 }], [D - 3.7, D - 1.8, { y: -900, rx: -40, rz: 10 }]);
      if (t > D - 3.7) screen(await this.rest(), move(t, { ...lying, y: 2030 }, [D - 3.7, D - .6, { y: lying.y }]), page.rule, .07);
      screen(await live(now.id), v, page.rule, .07);
      mark(v, CUSTOMER, page.hi, during(t, 8, 12));
      aim(t, v, 'launch', 13, 16);
      aim(t, v, 'view', 18.8, 21);
      aim(t, v, 'picker', 24.8, 27);
      mark(v, [1166, 488, 400, 52], page.hi, inOut(t, 37, 38));
      mark(v, [1166, 628, 400, 94], page.hi, inOut(t, 39, 40));
      if (t > 7 && t < 33.8) cursor(v, now, t * BEAT, page.hi);
      const strip = [170, 1000, page.ink, page.ground];
      say('An order in Odoo. Customer is read-only.', 170, 1000, 66, page.ink, during(t, 6.5, 12), { weight: 640 });
      step(t, 1, 12, 18, 'Open Odoo Debug', ...strip);
      step(t, 2, 18, 24, 'Open View', ...strip);
      step(t, 3, 24, 33.8, 'Pick the field on the page', ...strip);
      step(t, 4, 36, D - 3.2, 'Read why', 90, 200, page.ink, page.ground);
      say('state =', 90, 470, 190, page.ink, during(t, 38, D - 3.2), { family: mono });
      say('"sale"', 90, 672, 190, page.hi, during(t, 38.5, D - 3.2), { family: mono });
      say('From view_order_form.', 98, 850, 66, page.soft, during(t, 39, D - 3.2), { weight: 550 });
      put(ask('View', ['Why is', 'this field', 'read-only?'], 110, 110, 225, page.ink), 960, 540 - travel(t, D) * 1080);
    },
  },

  // A revolving door: the question is on one leaf, it opens on the recording, and the next leaf shuts.
  security: {
    bars: [7, 8, 9, 12, 13, 14, 15, 23, 20, 21, 22, 23, 22, 23], voice: [HOOK, OPEN, NAME, [7.8, 19.8, 23.15]],
    poster: 45,
    now: cut([0, .1, 'security', -640, -630], ...press('security', 19, 900), ...press('people', 25, 1000), ...press('marc', 30, 8),
      [30.4, 30.5, 'marc', 364, 370], [34, 36.4, 'marc', 370, 1100]),
    async draw(t, now, D) {
      begin(deep.ground);
      const v = move(t, { ...WHOLE, x: 960, y: 590, w: 1600, h: 900, s: 10 / 9 }, [12, 15, { x: 560, y: 540, w: 960, h: 1040, cx: 1166, cy: 337, s: 2.3, ry: -9 }]);
      if (t > 4 && t < D - 1) {
        screen(await live(now.id), v, deep.rule);
        places(t, v, 6.5, 12, deep.ink, page.hi);
        aim(t, v, 'security', 16.8, 19);
        aim(t, v, 'people', 22.8, 25);
        aim(t, v, 'marc', 28, 30);
        mark(v, [1166, 523, 398, 72], page.bad, inOut(t, 37, 38));
        if (t > 15 && t < 36) cursor(v, now, t * BEAT, page.bad);
        const top = [1120, 200, deep.ink, deep.ground], x = 1130;
        step(t, 1, 15.5, 22, 'Open Security', ...top);
        step(t, 2, 22, 36, 'Look as Marc', ...top);
        step(t, 3, 36, D, 'Find the rule', ...top);
        say('Personal', x, 460, 185, deep.bad, out(t, 38, 39));
        say('Orders', x, 640, 185, deep.bad, out(t, 38.5, 39.5));
        say('refuses him.', x, 800, 76, deep.ink, out(t, 39, 40), { weight: 550 });
      }
      const leaf = ask('Security', ["Why can't", 'Marc open', 'this order?'], 130, 150, 255, deep.ink, deep.tint);
      const opened = inOut(t, 4, 6.5) * 90, shut = 90 - inOut(t, D - 3.4, D - .9) * 90;
      const door = (hinge, a) => { const r = a * Math.PI / 180; put(leaf, hinge + Math.sign(960 - hinge) * 960 * Math.cos(r), 540, { ry: Math.sign(hinge - 960) * a, z: -960 * Math.sin(r) }); };
      if (opened < 90) door(0, opened);
      else if (shut < 90) door(1920, shut);
    },
  },

  // Everything climbs to the right; what the call sent comes out as lanes behind the recording.
  rpc: {
    bars: [7, 8, 9, 10, 11, 38, 39, 40, 41, 14, 15, 23], voice: [HOOK, [2.52, 9.52, 11.05], [6.3, 39.3, 43.05]],
    poster: 41,
    now: cut([0, .1, 'rpc', -640, -630], ...press('rpc', 19, 500), ...press('webread', 26, 8), [26.4, 26.5, 'webread', 130, 140]),
    async draw(t, now, D) {
      begin(flood.ground);
      const rz = -4.5, slope = Math.tan(rz * Math.PI / 180), leave = inOut(t, D - 3.4, D - 1) * 3300;
      const along = (x, y) => y + slope * (x - 960); // the height at x of the line that crosses the middle at y
      const lane = (color) => board('lane' + color, 2300, 184, color);
      [['web_read', 31], ['sale.order', 32], ['[7]', 33]].forEach(([s, a], i) => {
        const y = 430 + i * 218, x = (inOut(t, a, a + 2) - 1) * 2300 + leave;
        put(lane(flood.tint), 960, y, { rz });
        if (t < a) return;
        put(lane(onFill), 180 + x, along(180 + x, y), { rz });
        say(s, 100 + x, along(100 + x, y), 140, fill, 1, { rz, family: mono, weight: 640 });
      });
      const come = (inOut(t, 4, 6.6) - 1) * 2300 + leave;
      const far = { ...WHOLE, x: 960, y: 585, w: 1500, h: 844, s: 1500 / 1440, rz }, near = { x: 1400, y: 540 + slope * 440, w: 915, h: 1240, cx: 1166, cy: 372, s: 2.2 };
      const { x, y, ...rest } = move(t, far, [12, 15, near]), v = { ...rest, x: x + come, y: y + slope * come };
      if (t > 4 && t < D - 1) {
        screen(await live(now.id), v, onFill);
        places(t, v, 6.6, 12, onFill, page.hi);
        aim(t, v, 'rpc', 16.8, 19);
        aim(t, v, 'webread', 23.8, 26);
        mark(v, [1166, 501, 398, 134], page.hi, inOut(t, 29, 30));
        if (t > 15 && t < 28.5) cursor(v, now, t * BEAT, page.hi);
      }
      const top = [100 + leave, along(100 + leave, 215), onFill, flood.ground, { rz }];
      step(t, 1, 15.5, 22, 'Open RPC', ...top);
      step(t, 2, 22, 28, 'Open the web_read call', ...top);
      step(t, 3, 28, D, 'Read what it sent', ...top);
      const q = travel(t, D) * 2100;
      put(ask('RPC', ['What did', 'that call', 'send?'], 120, 130, 265, onFill), 960 + q, along(960 + q, 540), { rz });
    },
  },

  // Down: the request's queries hang from the top edge, the same one 18 times.
  perf: {
    bars: [7, 8, 9, 12, 13, 14, 15, 24, 25, 26, 27, 28, 30, 31], voice: [HOOK, OPEN, NAME, [6.42, 23.42, 27.1]],
    poster: 46,
    now: cut([0, .1, 'profile', -640, -630], ...press('profile', 19, 600), ...press('grant', 23, 300), [23.8, 23.9, 'diagnosis', 4, 10],
      ...press('repeat', 35, 900), [37.2, 37.5, 'repeat', 1700, 2015], ...press('sql', 40, 100)),
    async draw(t, now, D) {
      begin(night.ground);
      const away = inOut(t, D - 3.2, D - 1.2), down = away * 1100;
      const v = move(t, { ...WHOLE, x: 960, y: -700, w: 1500, h: 844, s: 1500 / 1440 }, [4, 7, { y: 620 }],
        [12, 15, { x: 530, y: 602, w: 915, h: 900, cx: 1166, cy: 450, s: 2.2 }], [30, 32.5, { cy: 590 }], [D - 3.2, D - 1.2, { y: 1702 }]);
      const same = 18 * at(t, 26, 29);
      for (let i = 0; i < 89; i++) {
        const k = i % 5 === 2 ? clamp(same * (1 - away) - (i - 2) / 5) : 0;
        slab(i * 1920 / 89 + 5, 0, 11, mix(74, 130, k), k ? night.bad : night.rule);
      }
      if (t > 4 && t < D - 1.2) {
        screen(await live(now.id), v, night.rule);
        places(t, v, 7, 12, night.ink, page.hi);
        aim(t, v, 'profile', 16.8, 19);
        aim(t, v, 'grant', 21, 23);
        mark(v, [1166, 535.6, 404, 154], page.bad, inOut(t, 25, 26) * (1 - inOut(t, 32.5, 33)));
        aim(t, v, 'repeat', 33.3, 35);
        aim(t, v, 'sql', 38, 40);
        mark(v, [1166, 659, 400, 258], page.bad, inOut(t, 41, 42));
        if (t > 15 && (t < 23.8 || t > 32.5) && t < 41.5) cursor(v, now, t * BEAT, page.bad);
      }
      const top = [1080, 235 + down, night.ink, night.ground];
      step(t, 1, 15.5, 24, 'Profile the call', ...top);
      step(t, 2, 24, 32, 'Read what repeats', ...top);
      step(t, 3, 32, D, 'Open that query', ...top);
      say(Math.round(same) + '×', 1080, 530 + down, 420, night.bad, out(t, 26, 27));
      say('the same query', 1092, 800 + down, 96, night.ink, out(t, 27, 28));
      say('ir_rule.py:134', 1092, 920 + down, 72, night.soft, out(t, 28, 29), { family: mono, weight: 500 });
      put(ask('Perf', ['Why is this', 'screen slow?'], 110, 370, 305, night.ink), 960, 540 + travel(t, D) * 1080);
    },
  },

  // The trial above, what the database still holds below; the trial's number is on reels.
  code: {
    bars: [7, 8, 13, 14, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33], voice: [HOOK, [2.38, 13.38, 15.02], [7.28, 27.28, 31.72]],
    poster: 46, rest: still('code', -630),
    now: cut([0, .1, 'code', -640, -630], ...press('code', 18, 200), ...press('python', 21, 200), ...press('editor', 24.5, 3310), ...press('run', 36, 8), [36.7, 36.8, 'discount', 0, 10]),
    async draw(t, now, D) {
      begin(flood.ground);
      put(ask('Code', ['What would', 'this change do?'], 110, 110, 258, onFill), 960, 540 - travel(t, D) * 760);
      slab(0, 710, 1920, 370, deep.ground);
      const back = inOut(t, D - 3.6, D - 1.7), lying = { ...WHOLE, x: 800, y: 1230, w: 1500, h: 844, s: 1500 / 1440, rx: 24, rz: -5 };
      const v = move(t, lying, [4, 7, { x: 960, y: 615, rx: 0, rz: 0 }],
        [12, 15, { x: 500, y: 540, w: 894, h: 970, cx: 1166, cy: 330, s: 2.15, ry: -7 }], [D - 3.6, D - 1.7, { y: 1750, rx: 24 }]);
      const up = -back * 1000, down = back * 400;
      if (t > 15) {
        const top = [1010, 150 + up, onFill, flood.ground];
        step(t, 1, 15, 22, 'Open Code, in Python', ...top);
        step(t, 2, 22, 33, 'Write the change', ...top);
        step(t, 3, 33, D, 'Run it dry', ...top);
        reels('1,535.40', 1010, 480 + up, 218, onFill, t - 37);
        say('1,706.00', 1010, 850 + down, 218, deep.ink, out(t, 15, 16));
        say('In the database', 1020, 1012 + down, 66, deep.soft, during(t, 15.5, 39), { weight: 600 });
        say('Still. Nothing saved.', 1020, 1012 + down, 66, deep.hi, out(t, 39, 40), { weight: 600 });
      }
      if (t > D - 3.2) screen(await this.rest(), move(t, { ...lying, y: 1950 }, [D - 3.2, D - .7, { y: lying.y }]), onFill);
      screen(await live(now.id), v, onFill);
      places(t, v, 7, 12, onFill, page.hi);
      aim(t, v, 'code', 16.2, 18);
      aim(t, v, 'python', 19.2, 21);
      aim(t, v, 'run', 34, 36);
      mark(v, [1166, 479, 398, 34], page.hi, inOut(t, 37, 38));
      if (t > 15 && t < 38) cursor(v, now, t * BEAT, page.hi);
    },
  },

  // To the left, along a bar: the question is in it, then the steps, then the field.
  record: {
    bars: [7, 8, 9, 12, 13, 14, 15, 23, 16, 17, 18, 19, 22, 23], voice: [HOOK, OPEN, NAME, [8, 16, 17.3]],
    poster: 45,
    now: cut([0, .1, 'start', 0, 10], ...press('launch', 16, 970), ...press('filter', 25, 2200), ...press('total', 34, 300)),
    async draw(t, now, D) {
      begin(page.ground);
      const leave = inOut(t, D - 3.4, D - .8) * 1920;
      const v = move(t, { ...WHOLE, x: 2900, y: 462, w: 1560, h: 878, s: 1560 / 1440 }, [4, 7, { x: 960 }],
        [19, 22, { cx: 1151, cy: 555, s: 2.7 }], [37, 39, { y: 345, h: 640, cy: 600 }]);
      if (t > 4 && t < D - .8) {
        screen(await live(now.id), { ...v, x: v.x - leave }, page.rule);
        mark(v, [1318, 745, 190, 34], page.hi, during(t, 8, 12));
        aim(t, v, 'launch', 13, 16);
        aim(t, v, 'filter', 22.8, 25);
        aim(t, v, 'total', 31.8, 34);
        mark({ ...v, x: v.x - leave }, [1166, 608, 400, 160], page.hi, inOut(t, 35.5, 36.5));
        if (t > 7 && t < 36.5) cursor(v, now, t * BEAT, page.hi);
      }
      const asking = { y: 145, h: 800 }, bar = move(t, asking, [4.6, 6.6, { y: 930, h: 150 }], [37, 39, { y: 690, h: 390 }], [D - 3.6, D - 2.2, asking]);
      slab(0, bar.y, 1920, bar.h, fill);
      const strip = [180, 1005, onFill, fill], x = 90 - leave;
      say('An order in Odoo. This is its total.', 190, 1005, 66, onFill, during(t, 6.6, 12), { weight: 640 });
      step(t, 1, 12, 19, 'Open Odoo Debug', ...strip);
      step(t, 2, 21.8, 30.8, 'Find amount_total', ...strip);
      step(t, 3, 31, 37, 'Open the field', ...strip);
      say('amount_total', x, 848, 245, onFill, out(t, 39, 40), { family: mono });
      say('Computed from the order lines: 1,706.00', x + 12, 1006, 66, onFill, during(t, 39.5, D - 3), { weight: 550 });
      put(ask('Record', ['What is', 'this field?'], 110, 270, 310, onFill), 960 - travel(t, D) * 1920, 540);
    },
  },
};

/** A number whose digits roll to their place, one after another from the left. since: beats from the start. */
function reels(s, x, y, size, color, since) {
  [...s].forEach((c, i) => {
    const start = i * .18, digit = c >= '0' && c <= '9', turn = (1 - out(since, start, start + 2)) * 10;
    if (since > start) for (const n of digit ? '0123456789' : c) {
      const off = digit ? (n - c + turn + 15) % 10 - 5 : 0;
      if (Math.abs(off) < .75) say(n, x, y + off * size * 1.18, size, color, 1, { a: clamp(1.6 - Math.abs(off) * 2.2) });
    }
    x += size * (digit ? .56 : .26);
  });
}

const clip = clips[new URLSearchParams(location.search).get('film')];
/** The song's bars under the clip, and what is sung over them. All start on its stop, so the last bar can lead to the first. */
export const { bars, voice } = clip;
export const duration = bars.length * 4 * BEAT, poster = clip.poster * BEAT;
export async function render(t) {
  await clip.draw(t / BEAT, clip.now(t), bars.length * 4);
  finish();
}
