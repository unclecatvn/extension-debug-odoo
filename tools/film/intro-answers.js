// 30.4 to 59.5 s: four answers, as they are sung. The voice says it, the picture does it, the type gives what neither can: the
// condition, the rule, the file and the line, the two totals. The panel fills the frame; every shot is there from its first picture.
import { art, begin, put } from './stage.js';
import { box, icon, mono, sans, text } from './art.js';
import { at, brand, clamp, grounds, inOut, mix, out } from './brand.js';
import { edit, reel, still } from './take.js';
import { PANEL, blend, browser, cast, hand, light, piece, place, ring, say, shot, when } from './intro-kit.js';
import { VIEW, lock } from './intro-open.js';
import { SUNG } from './tempo.js';

const { flood, deep, night, page } = grounds;
const live = reel();
const show = async (play, t) => { const now = play(t); return { gate: await live(now.id), now }; };
/** How long ago the last click was, for the hand's ripple. */
const since = (now, t) => now.hit ? t - now.hit.t : -1;
/** A click of the recording at a moment of the film, with the seconds before and after it as they were. */
const press = (mark, t, before, after) => [t - before, t + after, mark, -before * 1000, after * 1000];
/** Which tab answers, in the corner. */
const tab = (name, on) => {
  const w = 124 + name.length * 28;
  put(art('answers ' + name, w, 88, (g) => {
    box(g, 0, 0, w, 88, 44, on.ink);
    icon(g, name.toLowerCase(), 54, 44, 50, on.ground);
    text(g, name, 90, 47, 50, on.ground, 670, sans, 'left', -.02);
  }, 2), 70 + w / 2, 84);
};

/** The ground comes up behind a line of type at y, over the foot of what stands above it. */
const foot = (ground, y) => put({ ...art('foot ' + ground, 8, 256, (g, w, h) => {
  const f = g.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, ground + '00'); f.addColorStop(.17, ground); f.addColorStop(1, ground);
  g.fillStyle = f; g.fillRect(0, 0, w, h);
}, 1), w: 1940, h: 700 }, 960, y + 120);

export const SECURITY = SUNG.look - .04, PERF = SUNG.query - .04, CODE = SUNG.tryIt - .04, TABS = SUNG.tabs - .04;

// --- "Click on the field, there's the reason": one move, from the field to the panel. "One little word had it locked up tight". ---
const WORD = 32.95, PICKED = when(16, 1.5), view = edit(
  [VIEW, VIEW + .1, 'customer', -720, -710], press('customer', PICKED, .55, .12), [PICKED + .15, PICKED + .8, 'readonly', -460, 0]);
const READONLY = [960, 463, 412, 50];
async function viewing(t) {
  if (t < WORD) {
    const { gate, now } = await show(view, t), over = inOut(t, PICKED + .12, PICKED + .85);
    begin(page.ground);
    const from = shot(260, 262, 960, 540, { s: 3 + .35 * at(t, VIEW, PICKED), rx: 14, ry: 16, rz: -4 }), to = shot(1166, 470, 960, 520, { s: 3.1 + .2 * at(t, PICKED, WORD), rx: 8, ry: -10, rz: 2 });
    const pose = blend(from, to, over);
    browser(gate, pose, { shadow: .2, blur: 9 * Math.sin(Math.PI * over) });
    ring(pose, READONLY, page.hi, inOut(t, PICKED + .85, PICKED + 1.05));
    if (over < .5) hand(pose, now.x, now.y, since(now, t), page.hi, 6, 1.9);
    return;
  }
  const gate = await live(view(WORD).id), u = (t - WORD) / (SECURITY - WORD), k = out(t, WORD - .1, WORD + .5);
  begin(flood.ground);
  light(960, 300, 1200, page.ground, .22);
  const pose = blend(shot(1166, 488, 940, 350, { s: 3.2, rx: 22, ry: -12, rz: 4 }), shot(1166, 488, 930, 350, { s: 3.55, rx: 5, ry: 5, rz: -1 }), .7 * k + .3 * u);
  piece(gate, pose, PANEL, { r: 16, blur: 10, a: .16 });
  foot(flood.ground, 780);
  cast(pose, READONLY, 120, .4);
  piece(gate, pose, READONLY, { lift: 120, r: 8, shadow: .3, sheen: mix(-.4, 1.8, at(t, WORD + .3, WORD + 2)) });
  const shut = out(t, SUNG.tight - .04, SUNG.tight + .2), p = place(pose, 1356, 466, 170);
  if (shut > 0) put(lock(), p.x, p.y, { z: p.z, s: 1.05 * (1 + 1.4 * (1 - shut)), a: clamp(shut * 3), rz: 20 * (1 - shut), shadow: .3 });
  say(t, 'state =', 125, 700, 215, flood.ink, [WORD, SECURITY], { family: mono, weight: 640, enter: 'still' });
  say(t, '"sale"', 1079, 700, 215, flood.ink, [SUNG.word, SECURITY], { family: mono, weight: 700, enter: 'hit', shake: [SUNG.tight] });
  say(t, 'A confirmed order: its view locks Customer.', 130, 910, 74, flood.ink, [when(18, 2), SECURITY], { weight: 600 });
  tab('View', flood);
}

// --- "Look through his eyes, check the rules now. One says no": Marc is chosen, the table runs by, the rule stands up. ---
const RULES = SUNG.check - .04, NO = SUNG.says - .04, security = edit(
  [SECURITY, SECURITY + .1, 'marc', -640, -630], press('marc', when(20, 1), .7, .15), [RULES, RULES + .1, 'marc', 1690, 1700]);
const RULE = [958, 491, 418, 69];
async function refusing(t) {
  const { gate, now } = await show(security, t);
  begin(night.ground);
  if (t < RULES) {
    const u = (t - SECURITY) / (RULES - SECURITY);
    light(300, 540, 1100, brand, .7);
    const pose = blend(shot(1175, 290, 1500, 520, { s: 3, rx: 16, ry: 12, rz: -4 }), shot(1175, 305, 1480, 540, { s: 3.2, rx: 9, ry: 6, rz: -2 }), u);
    piece(gate, pose, PANEL, { r: 16, dof: 1.6, focus: place(pose, 1178, 313).z, shadow: .5 });
    hand(pose, now.x, now.y, since(now, t), brand, 10, 1.9);
    say(t, 'As', 90, 400, 200, night.soft, [SECURITY, RULES], { weight: 550, enter: 'still' });
    say(t, 'Marc', 84, 610, 270, night.ink, [SECURITY, RULES], { weight: 700, enter: 'hit' });
  } else if (t < NO) {
    const u = (t - RULES) / (NO - RULES), Y = mix(478, 535, inOut(t, RULES, NO));
    light(960, 200, 1200, brand, .6);
    const pose = shot(1166, Y, 960, 560, { s: 4.5, rx: 40 - 6 * u, rz: -9 + 5 * u });
    piece(gate, pose, PANEL, { r: 16, dof: 2, focus: place(pose, 1166, Y).z, shadow: .5 });
  } else {
    const u = (t - NO) / (PERF - NO), rise = out(t, NO, SUNG.no + .1);
    light(960, 700, 1250, night.bad, .32 * at(t, SUNG.no - .05, SUNG.no));
    const pose = blend(shot(1166, 525, 960, 720, { s: 3.2, rx: 36, rz: -4 }), shot(1166, 525, 960, 760, { s: 3.5, rx: 24, rz: -1 }), .6 * rise + .4 * u);
    piece(gate, pose, PANEL, { r: 16, blur: 6 * rise, a: 1 - .72 * rise, shadow: .5 });
    cast(pose, RULE, 200 * rise, .8);
    piece(gate, pose, RULE, { lift: 200 * rise, flat: .9 * rise, r: 6, shadow: .5, sheen: mix(-.3, 1.8, at(t, SUNG.no, SUNG.no + 1.4)) });
    ring(pose, RULE, night.bad, at(t, SUNG.no - .05, SUNG.no), { lift: 200 * rise + 1, flat: .9 * rise });
    say(t, 'Personal Orders', 960, 235, 236, night.bad, [SUNG.no - .04, PERF], { middle: true, enter: 'hit', weight: 700 });
    say(t, 'is the rule that refuses him.', 960, 415, 84, night.ink, [when(22), PERF], { middle: true, weight: 600 });
    tab('Security', night);
  }
}

// --- "Same old query, time after time": eighteen of the same line, one on the other. "Here's the file, and here's the line." ---
const FOUND = SUNG.file - .04, NAMED = 48.6, perf = edit([PERF, PERF + .1, 'statement', 490, 500], [FOUND, FOUND + .1, 'diagnosis', 4, 10]);
const QUERY = [1066, 560, 212, 22], FINDING = [968, 461, 396, 94], SOURCE = [977, 489, 264, 22];
async function profiling(t) {
  const { gate } = await show(perf, t);
  begin(deep.ground);
  if (t < FOUND) {
    const TIMES = 46.81, step = (TIMES - PERF) / 17, count = clamp(1 + Math.floor((t - PERF) / step + .01), 1, 18);
    light(560, 480, 1100, deep.bad, .16 + .02 * count);
    const come = (i) => out(t, PERF + i * step - .06, PERF + i * step + .16), top = count - 2 + come(count - 1), newest = Math.min(540 + 62 * top, 960);
    for (let i = 0; i < count; i++)
      piece(gate, shot(1172, 571, 1480 + 420 * (1 - come(i)), newest - (top - i) * 100, { s: 4.5, ry: -8 }), QUERY, { r: 3, a: clamp(come(i) * 3), shadow: .3 });
    say(t, count + '×', 520, 440, 500, deep.bad, [PERF, FOUND], { middle: true, weight: 700, enter: 'still' });
    say(t, 'the same query,', 520, 800, 100, deep.ink, [when(24, 1), FOUND], { middle: true, weight: 600 });
    say(t, 'in one request', 520, 915, 100, deep.ink, [when(24, 1), FOUND], { middle: true, weight: 600 });
  } else {
    const u = (t - FOUND) / (CODE - FOUND), k = out(t, FOUND - .1, FOUND + .5);
    light(960, 300, 1300, deep.bad, .3);
    const up = inOut(t, NAMED - .35, NAMED + .1), pose = blend(shot(1166, 508, 960, 560, { s: 4, rx: 24, ry: -12, rz: 3 }), shot(1166, 508, 960, 560, { s: 4.05, rx: 8, ry: 4 }), .5 * k + .5 * u);
    pose.y -= 170 * up;
    piece(gate, pose, PANEL, { r: 16, blur: 8, a: .25 });
    cast(pose, FINDING, 110, .7);
    piece(gate, pose, FINDING, { lift: 110, r: 8, shadow: .5 });
    ring(pose, SOURCE, deep.bad, at(t, NAMED, NAMED + .15), { lift: 111 });
    foot(deep.ground, 850 + 500 * (1 - up));
    say(t, 'ir_rule.py', 90, 860, 220, deep.ink, [NAMED, CODE], { family: mono, weight: 700, enter: 'hit' });
    say(t, ':134', 1318, 860, 220, deep.bad, [SUNG.lineAt - .04, CODE], { family: mono, weight: 700, enter: 'hit' });
    tab('Perf', deep);
  }
}
// --- "Try what you want, it's a dry run. Nothing is saved": typed, run on "dry run", the row it gives; the page keeps its own. ---
const RUN = SUNG.dry - .04, RESULT = when(29, 2), SAFE = when(30, 2), code = edit(
  [CODE, CODE + 2.1, 'editor', 300, 3300], press('run', when(29), .55, .34));
const TOTAL = [1150, 704, 262, 56], ROW = [956, 437, 420, 59], original = still('question', 0);
async function trying(t) {
  begin(night.ground);
  const { gate, now } = await show(code, t);
  if (t < RUN) {
    const u = (t - CODE) / (RUN - CODE);
    light(500, 900, 1000, night.hi, .14);
    const pose = blend(shot(1130, 262, 940, 440, { s: 3.8, rx: 30, ry: 12, rz: -7 }), shot(1150, 262, 960, 440, { s: 4.2, rx: 18, ry: 5, rz: -3 }), u);
    piece(gate, pose, PANEL, { r: 16, dof: 1.2, focus: place(pose, 1120, 240).z, shadow: .5 });
    foot(night.ground, 960);
    say(t, 'What would 10% off change?', 960, 960, 128, night.ink, [CODE, RUN], { middle: true, weight: 670, enter: 'still' });
    tab('Code', night);
  } else if (t < SAFE) {
    const down = inOut(t, when(29) + .12, RESULT), u = at(t, RESULT, SAFE), up = out(t, RESULT - .1, RESULT + .3);
    const pose = blend(shot(1262, 348, 1000, 580, { s: 6.4, rx: 26, ry: -20, rz: 7 }), shot(1166, 466, 960, 370, { s: 4 + .15 * u, rx: 9, ry: -5 + 4 * u, rz: 1 }), down);
    light(960, 540, 1100, night.hi, .24);
    piece(gate, pose, PANEL, { r: 16, blur: 7 * up, a: 1 - .72 * up, dof: 2.6 * (1 - down), focus: place(pose, 1273, 348).z });
    if (down < .5) hand(pose, now.x, now.y, since(now, t), night.hi, 8, 2.1);
    if (up > 0) {
      foot(night.ground, 780);
      cast(pose, ROW, 110 * up, .7);
      piece(gate, pose, ROW, { lift: 110 * up, r: 8, shadow: .4, sheen: mix(-.3, 1.8, u) });
      say(t, '1,535.40', 960, 760, 400, night.hi, [RESULT, SAFE], { middle: true, weight: 700, enter: 'hit' });
      tab('Code', night);
    }
  } else {
    const u = (t - SAFE) / (TABS - SAFE), k = out(t, SAFE - .1, SAFE + .5), page_ = await original();
    light(960, 380, 1200, brand, .8);
    const pose = blend(shot(1281, 732, 960, 380, { s: 4.7, rx: 26, ry: -14, rz: -3 }), shot(1281, 732, 960, 390, { s: 4.9, rx: 5, ry: 5 }), .6 * k + .4 * u);
    piece(page_, pose, [1050, 650, 390, 106], { blur: 3, a: .35, r: 12 });
    cast(pose, TOTAL, 70, .7);
    piece(page_, pose, TOTAL, { lift: 70, r: 8, shadow: .5, sheen: mix(-.3, 1.8, at(t, SAFE + .4, SAFE + 1.8)) });
    say(t, 'Dry run: 1,535.40', 960, 740, 96, night.hi, [SAFE, TABS], { middle: true, family: mono, weight: 700, enter: 'still' });
    say(t, 'The order: still 1,706.00', 960, 900, 150, night.ink, [when(30, 3), TABS], { middle: true, enter: 'hit', weight: 700 });
  }
}

export async function answer(t) {
  if (t < SECURITY) await viewing(t);
  else if (t < PERF) await refusing(t);
  else if (t < CODE) await profiling(t);
  else await trying(t);
}
