// Bars 11 to 33: four answers. Each is a question on the whole window, one thing done, and the part of the panel that answers
// lifted off it and held. No two are framed alike.
import { begin, art } from './stage.js';
import { mono } from './art.js';
import { at, brand, clamp, grounds, inOut, mix, out } from './brand.js';
import { edit, reel, still } from './take.js';
import { PANEL, band, blend, browser, cast, disc, drawl, hand, light, piece, place, ring, say, shot, slab, when } from './intro-kit.js';

const { flood, deep, night, page } = grounds;
const live = reel();
const show = async (play, t) => { const now = play(t); return { gate: await live(now.id), now }; };
/** How long ago the last click was, for the hand's ripple. */
const since = (now, t) => now.hit ? t - now.hit.t : -1;

export const VIEW = when(11), SECURITY = when(16), PERF = when(22), CODE = when(28), TABS = when(34);
/** A click of the recording on a beat of the film, with the seconds before and after it as they were. */
const press = (mark, t, before, after) => [t - before, t + after, mark, -before * 1000, after * 1000];

// --- View: the field is clicked; "state" lifts off the panel. ---
const CLOSER = VIEW + when(2), view = edit(
  [VIEW, VIEW + .1, 'picker', -900, -890], press('picker', when(11, 3), .6, .1), press('customer', when(12, 2), .7, .12), [when(12, 3), when(13), 'readonly', -460, 0]);
const READONLY = [960, 463, 412, 50];
async function viewing(t) {
  begin(page.ground);
  if (t < CLOSER) {
    const { gate, now } = await show(view, t), u = (t - VIEW) / (CLOSER - VIEW);
    const pose = blend(shot(720, 405, 1460, 590, { s: .8, ry: -27, rx: 7, rz: 1 }), shot(720, 405, 1400, 560, { s: .86, ry: -17, rx: 3 }), u);
    browser(gate, pose, { shadow: .26, sheen: mix(-.5, 1.9, u) });
    if (t > VIEW + .4) hand(pose, now.x, now.y, since(now, t), page.hi);
    say(t, 'Click', 90, 420, 250, page.ink, [when(11, 1), CLOSER], { enter: 'hit', weight: 700 });
    say(t, 'the field.', 96, 660, 190, page.ink, [when(11, 2), CLOSER], { weight: 550 });
    return;
  }
  const gate = await live(view(CLOSER).id), u = (t - CLOSER) / (SECURITY - CLOSER), rise = inOut(t, CLOSER + .35, CLOSER + 1.2);
  const pose = blend(shot(1166, 488, 660, 560, { s: 1.8, ry: 24, rx: 6, rz: -2 }), shot(1166, 488, 670, 560, { s: 1.95, ry: 12, rx: 2 }), u);
  piece(gate, pose, PANEL, { r: 16, blur: 6 * rise, a: 1 - .4 * rise, shadow: .22 });
  cast(pose, READONLY, 190 * rise, .22);
  const card = { ...pose, x: pose.x + 50 * rise };
  piece(gate, card, READONLY, { lift: 190 * rise, flat: .6 * rise, r: 8, shadow: .16, sheen: mix(-.4, 1.8, at(t, CLOSER + 1, CLOSER + 2.4)) });
  ring(card, READONLY, page.hi, inOut(t, CLOSER + 1.1, CLOSER + 1.4), { lift: 190 * rise + 1, flat: .6 * rise });
  say(t, 'The order is', 1230, 250, 108, page.ink, [when(13, 2), SECURITY - .25], { weight: 550 });
  say(t, 'confirmed.', 1224, 400, 148, page.ink, [when(13, 3), SECURITY - .25], { enter: 'hit', weight: 700 });
  say(t, 'state = "sale"', 1230, 850, 76, page.hi, [when(14), SECURITY - .25], { family: mono, weight: 700 });
}

// --- Security: Marc is chosen; the rule that refuses him comes forward out of the table. ---
const PICK = SECURITY + when(2), RULES = SECURITY + when(3), security = edit(
  [SECURITY, SECURITY + .1, 'marc', -500, -490], press('marc', when(18, 2), .7, 0), [RULES, RULES + .1, 'marc', 1690, 1700]);
const MARC = [1006, 297, 344, 34], RULE = [958, 491, 418, 69];
async function refusing(t) {
  begin(night.ground);
  if (t < PICK) {
    const { gate } = await show(security, t), u = (t - SECURITY) / (PICK - SECURITY);
    light(380, 560, 1000, brand, .75);
    say(t, "Why can't", 794, 210, 150, night.soft, [SECURITY, PICK], { weight: 550 });
    say(t, 'Marc', 750, 545, 440, night.ink, [when(16, 1), PICK], { enter: 'hit', weight: 700 });
    say(t, 'open it?', 790, 890, 210, night.bad, [when(16, 2), PICK], { weight: 700 });
    slab(gate, blend(shot(1166, 442, 370, 620, { s: 1.22, ry: 36, rx: 8, rz: -4 }), shot(1166, 442, 390, 560, { s: 1.32, ry: 22, rx: 3, rz: -2 }), u), { sheen: mix(-.5, 1.9, u) });
    return;
  }
  const { gate, now } = await show(security, t);
  if (t < RULES) {
    const u = (t - PICK) / (RULES - PICK), pose = blend(shot(1175, 290, 820, 440, { s: 3.7, rx: 36, ry: 14, rz: -12 }), shot(1178, 310, 960, 560, { s: 4.2, rx: 24, ry: 6, rz: -6 }), u);
    light(960, 500, 1100, brand, .5);
    piece(gate, pose, PANEL, { r: 16, dof: 2.4, focus: place(pose, 1178, 313).z, shadow: .5 });
    hand(pose, now.x, now.y, since(now, t), brand, 10, 1.7);
    return;
  }
  const u = (t - RULES) / (PERF - RULES), rise = inOut(t, when(19, 1), when(20));
  light(960, 760, 1150, night.bad, .28 * rise);
  const pose = blend(shot(1166, 520, 900, 700, { s: 3, rx: 46, rz: -15 }), shot(1166, 520, 960, 800, { s: 3.25, rx: 34, rz: -7 }), out(t, RULES, PERF));
  piece(gate, pose, PANEL, { r: 16, dof: 1.2, focus: place(pose, 1166, 525).z, blur: 5 * rise, a: 1 - .66 * rise, shadow: .5 });
  cast(pose, RULE, 260 * rise, .8);
  piece(gate, pose, RULE, { lift: 260 * rise, flat: .88 * rise, r: 6, shadow: .5, sheen: mix(-.3, 1.8, at(t, RULES + 1.5, RULES + 3)) });
  ring(pose, RULE, night.bad, inOut(t, RULES + 1.6, RULES + 1.9), { lift: 260 * rise + 1, flat: .88 * rise });
  say(t, 'Personal Orders', 960, 150, 190, night.bad, [when(20), PERF - .25], { middle: true, enter: 'hit', weight: 700 });
  say(t, 'refuses him.', 960, 345, 150, night.ink, [when(20, 1), PERF - .25], { middle: true, weight: 550 });
}
// --- Perf: the request is profiled; the same query comes at us eighteen times, then the panel's own words for it. ---
const PROBE = when(24), STACK = when(25), FOUND = when(26), perf = edit(
  [PERF, PERF + .1, 'profile', -500, -490], press('profile', when(24, 2), .7, .05), [STACK, STACK + .1, 'diagnosis', 4, 10]);
const QUERY = [972, 468, 388, 20], FINDING = [968, 461, 396, 150];
async function profiling(t) {
  begin(deep.ground);
  const { gate, now } = await show(perf, t);
  if (t < PROBE) {
    const u = (t - PERF) / (PROBE - PERF);
    light(960, 1000, 1200, brand, .7);
    say(t, 'Why is it', 130, 190, 150, deep.soft, [PERF, PROBE], { weight: 550 });
    drawl(t, 'slow?', 720, 250, 420, deep.ink, [when(22, 1), PROBE], when(0, .5));
    browser(gate, blend(shot(720, 405, 960, 880, { s: 1.02, rx: 38, rz: -5 }), shot(720, 405, 960, 860, { s: 1.1, rx: 30, rz: -2 }), u), { shadow: .6, sheen: mix(-.5, 1.9, u) });
  } else if (t < STACK) {
    const u = (t - PROBE) / (STACK - PROBE), pose = blend(shot(1262, 320, 1100, 620, { s: 5, rx: 32, ry: -22, rz: 8 }), shot(1264, 314, 960, 540, { s: 5.6, rx: 22, ry: -12, rz: 4 }), u);
    piece(gate, pose, PANEL, { r: 16, dof: 2.6, focus: place(pose, 1264, 314).z });
    hand(pose, now.x, now.y, since(now, t), night.hi, 8, 1.8);
  } else if (t < FOUND) {
    // Eighteen of the same line, out of the dark and past us.
    const u = (t - STACK) / (FOUND - STACK), count = clamp(Math.ceil(u * 19.5), 1, 18);
    light(960, 540, 1100, night.bad, .25);
    for (let i = 0; i < 18; i++) {
      const born = i / 19.5, k = (u - born) * 2.4;
      if (k < 0 || k > 1.5) continue;
      const pose = shot(1166, 478, 960 + ((i * 7) % 5 - 2) * 190 * k, 560 + ((i * 3) % 7 - 3) * 120 * k, { s: 2.6, rx: 8, rz: ((i * 5) % 7 - 3) * 1.6, z: mix(-2600, 900, k / 1.5) });
      piece(gate, pose, QUERY, { r: 4, a: clamp(k * 4) * (1 - at(k, 1.1, 1.5)), blur: Math.abs(k - .9) * 6 });
    }
    say(t, count + '×', 960, 210, 330, night.bad, [STACK, FOUND], { middle: true, weight: 700 });
  } else {
    const u = (t - FOUND) / (CODE - FOUND), k = out(t, FOUND, FOUND + .5);
    light(960, 700, 1200, night.bad, .3);
    const pose = blend(shot(1166, 536, 960, 710, { s: 3.2, rx: 14, ry: -9, z: 500 * (1 - k) }), shot(1166, 536, 960, 705, { s: 3.4, rx: 7, ry: 6 }), u);
    piece(gate, pose, PANEL, { r: 16, blur: 7, a: .3 });
    cast(pose, FINDING, 130, .7);
    piece(gate, pose, FINDING, { lift: 130, r: 8, shadow: .5, a: k, sheen: mix(-.3, 1.8, at(t, FOUND + .8, FOUND + 2.2)) });
    say(t, 'One query runs 18×', 960, 140, 176, night.ink, [FOUND, CODE - .15], { middle: true, enter: 'hit', weight: 700 });
    say(t, 'in one request.', 960, 300, 90, night.soft, [when(26, 1), CODE - .15], { middle: true, weight: 550 });
  }
}

// --- Code: the quiet one. A line is typed and run dry; the total changes, and the page's own does not. ---
const RUN = CODE + when(2), RESULT = when(30, 2), SAFE = CODE + when(4), code = edit(
  [CODE, CODE + .2, 'editor', 30, 300], [CODE + .2, RUN - .3, 'editor', 300, 3300], press('run', when(30, 1), .43, .02), [RESULT, RESULT + .1, 'discount', 0, 10]);
const EDITOR = [958, 212, 418, 160], ROW = [958, 435, 418, 70], TOTAL = [1150, 704, 262, 56];
const original = still('question', 0);
function number(t, y, size, color) {
  // Every digit that changes turns to its new value, left to right.
  const from = '1,706.00', to = '1,535.40', width = { ',': .25, '.': .25 };
  let x = 960 - [...from].reduce((sum, c) => sum + (width[c] ?? .57), 0) * size / 2;
  [...from].forEach((a, i) => {
    const b = to[i], w = (width[a] ?? .57) * size, p = a === b ? 0 : inOut(t, RESULT + .05 + i * .03, RESULT + .5 + i * .05);
    const steps = a === b ? 0 : (+b - +a + 10) % 10 + 10, turnAt = p * steps, k = Math.floor(turnAt);
    for (const n of steps ? [k, k + 1] : [0]) {
      const off = steps ? n - turnAt : 0;
      say(t, steps ? String((+a + n) % 10) : a, x + w / 2, y + off * size * .9, size, p === 1 || (!steps && t > RESULT + 1) ? color : deep.soft, [RESULT, SAFE], { middle: true, weight: 700, enter: 'still', a: clamp(1 - Math.abs(off) * 1.5) });
    }
    x += w;
  });
}
async function trying(t) {
  begin(night.ground);
  const { gate, now } = await show(code, t);
  if (t < RUN) {
    const u = (t - CODE) / (RUN - CODE);
    light(500, 900, 900, night.hi, .1);
    const pose = blend(shot(1090, 270, 760, 830, { s: 3.3, rx: 42, ry: 10, rz: -11 }), shot(1150, 280, 960, 820, { s: 3.7, rx: 30, ry: 4, rz: -5 }), u);
    piece(gate, pose, PANEL, { r: 16, dof: 1.6, focus: place(pose, 1120, 240).z, shadow: .5, sheen: mix(-.6, 1.6, u) });
    say(t, 'What would 10% off change?', 960, 150, 124, night.ink, [when(28, 1), RUN - .1], { middle: true, weight: 670 });
  } else if (t < RESULT) {
    const u = (t - RUN) / (RESULT - RUN), pose = blend(shot(1262, 348, 1000, 580, { s: 5.4, rx: 26, ry: -20, rz: 7 }), shot(1272, 348, 960, 540, { s: 5.9, rx: 18, ry: -11, rz: 3 }), u);
    light(960, 540, 900, night.hi, .14);
    piece(gate, pose, PANEL, { r: 16, dof: 2.6, focus: place(pose, 1273, 348).z });
    hand(pose, now.x, now.y, since(now, t), night.hi, 8, 1.8);
  } else if (t < SAFE) {
    light(960, 330, 1100, night.hi, .16 * out(t, RESULT + 1, RESULT + 1.4));
    say(t, 'Dry run', 960, 110, 70, night.hi, [RESULT, SAFE], { middle: true, family: mono, weight: 700 });
    number(t, 350, 400, night.hi);
    const k = out(t, RESULT, RESULT + .6), pose = shot(1166, 470, 960, mix(1200, 790, k), { s: 3.1, rx: mix(34, 12, k), ry: mix(-6, 3, (t - RESULT) / 3) });
    piece(gate, pose, ROW, { r: 8, shadow: .7, sheen: mix(-.3, 1.8, at(t, RESULT + 1.2, SAFE)) });
    ring(pose, ROW, night.hi, inOut(t, RESULT + .9, RESULT + 1.2));
  } else {
    // The page itself: the total it had.
    const u = (t - SAFE) / (TABS - SAFE), k = out(t, SAFE, SAFE + .7);
    light(960, 330, 1100, brand, .7);
    const pose = blend(shot(1281, 732, 960, 370, { s: 4.6, rx: 30 * (1 - k) + 14, ry: -12, rz: -2 }), shot(1281, 732, 960, 370, { s: 4.9, rx: 6, ry: 7 }), u * .6 + .4 * k);
    const page_ = await original();
    piece(page_, pose, [1050, 650, 390, 106], { blur: 3, a: .35, r: 12 });
    cast(pose, TOTAL, 70, .7);
    piece(page_, pose, TOTAL, { lift: 70, r: 8, shadow: .5, sheen: mix(-.3, 1.8, at(t, SAFE + .6, SAFE + 2)) });
    say(t, 'Dry run: 1,535.40', 960, 100, 84, night.hi, [SAFE, TABS - .15], { middle: true, family: mono, weight: 700 });
    say(t, 'Nothing saved.', 960, 730, 220, night.ink, [when(32, 1), TABS - .15], { middle: true, enter: 'hit', weight: 700 });
    say(t, 'The order keeps its total.', 960, 900, 76, night.soft, [when(32, 2), TABS - .15], { middle: true, weight: 550 });
  }
}

export async function answer(t) {
  if (t < SECURITY) await viewing(t);
  else if (t < PERF) await refusing(t);
  else if (t < CODE) await profiling(t);
  else await trying(t);
  if (t < SECURITY) band(t, SECURITY, night.ground, 560);
  else if (t < PERF) band(t, PERF, deep.ground, 760);
  else if (t < CODE) disc(t, CODE, night.ground, 960, 700);
  else disc(t, TABS, flood.ground, 960, 320);
}
