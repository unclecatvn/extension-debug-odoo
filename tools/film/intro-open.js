// 0 to 30.4 s: what annoys, acted out word by word; the stop; "why!"; the button, the panel going home on the page, the name.
import { art, begin, put } from './stage.js';
import { box, mono, sans, text } from './art.js';
import { at, brand, clamp, grounds, inOut, mix, out } from './brand.js';
import { still } from './take.js';
import { PAGE, PANEL, beats, blend, browser, cast, drawl, hand, light, piece, place, ring, say, shot, slab, when } from './intro-kit.js';
import { SUNG } from './tempo.js';

const { flood, deep, night, page } = grounds;
const closed = still('question', 0), opened = still('opened', 300);
const macros = [still('readonly', 0), still('denied', 700), still('diagnosis', 700)];
export const CUSTOMER = [32, 228, 372, 96], LOCK = [410, 226];
export const lock = () => art('lock', 200, 200, (g) => {
  box(g, 0, 0, 200, 200, 100, brand);
  g.lineWidth = 17; g.strokeStyle = page.ground;
  g.beginPath(); g.arc(100, 78, 26, Math.PI, 0); g.lineTo(126, 100); g.moveTo(74, 78); g.lineTo(74, 100); g.stroke();
  box(g, 56, 96, 88, 66, 12, page.ground);
}, 2);
/** A rattle after each of the moments, dying away. */
const rattle = (t, ...moments) => moments.reduce((sum, a) => sum + (t < a ? 0 : Math.exp(-7 * (t - a)) * Math.sin(40 * (t - a))), 0);

const LOCKED = SUNG.locked - .04, CLICKS = 3.45, SLOW = SUNG.slow - .04, ASKED = when(5, 1), STOP = when(7) + .1;
const WHY = when(8), AGAIN = SUNG.showAgain - .04, OPEN = 22, DOCK = when(12), NAME = SUNG.odoo - .04;
export const VIEW = when(16);

/** Straight in: the page at a grazing angle, the hand already on its way to Customer. */
async function graze(t) {
  begin(deep.ground);
  light(1500, 120, 900, night.hi, .16);
  light(200, 1000, 900, brand, .55);
  const k = t / LOCKED, pose = blend(shot(420, 310, 1100, 620, { s: 1.7, rx: 48, rz: -15 }), shot(230, 275, 900, 600, { s: 2.7, rx: 36, rz: -8 }), k * k);
  browser(await closed(), pose, { dof: 1.5, focus: place(pose, 210, 277).z, shadow: .3, sheen: mix(-.2, 1.2, k) });
  hand(pose, mix(560, 225, inOut(t, 0, LOCKED - .1)), mix(500, 262, inOut(t, 0, LOCKED - .1)), -1, brand, 8, 1.5);
}

/** "Locked! Why is it locked?": the field stands off the page, the word stays while the question forms around it. */
async function locked(t) {
  begin(deep.ground);
  light(1400, 900, 1100, brand, .6);
  const u = (t - LOCKED) / (CLICKS - LOCKED), up = out(t, LOCKED, LOCKED + .3), gate = await closed(), lift = 110 * up;
  const pose = blend(shot(210, 277, 860, 790, { s: 2.75, rx: 16, ry: -14, rz: -3 }), shot(210, 277, 960, 790, { s: 3.15, rx: 9, ry: -6 }), u);
  piece(gate, pose, PAGE, { r: 14, blur: 6 * up, a: 1 - .76 * up });
  cast(pose, CUSTOMER, lift);
  const shaken = { ...pose, x: pose.x + 34 * rattle(t, LOCKED, SUNG.isLocked) };
  piece(gate, shaken, CUSTOMER, { lift, r: 8, shadow: .2, sheen: mix(-.3, 1.7, u) });
  ring(shaken, CUSTOMER, brand, 1, { lift: lift + 1 });
  const p = place(shaken, ...LOCK, lift + 40);
  put(lock(), p.x, p.y, { z: p.z, s: .85 * out(t, LOCKED, LOCKED + .2) });
  hand(shaken, 225, 262, t - LOCKED, brand, lift + 20, 1.6);
  say(t, 'Why is it', 960, 118, 120, deep.ink, [SUNG.whyLocked, CLICKS], { middle: true, weight: 550 });
  say(t, 'Locked.', 960, 340, 320, deep.hi, [LOCKED, SUNG.isLocked], { middle: true, weight: 700, enter: 'hit' });
  say(t, 'locked?', 960, 340, 320, deep.hi, [SUNG.isLocked, CLICKS], { middle: true, weight: 700, enter: 'still', shake: [SUNG.isLocked] });
}

/** "I click, I click, but it won't unlock": the hand and the lock; the lock alone; the whole field, and what it is, in words. */
async function clicks(t) {
  begin(night.ground);
  const blows = [SUNG.click, SUNG.again, SUNG.unlock], u = (t - CLICKS) / (SLOW - CLICKS), jolt = rattle(t, ...blows), gate = await closed();
  light(300, 200, 1000, night.bad, .1 + .25 * Math.abs(jolt));
  light(1600, 900, 1100, brand, .7);
  const second = t >= SUNG.again - .04, whole = shot(222, 276, 960, 400, { s: 3.9, rx: 10, ry: 7, rz: 1 });
  const near = second ? shot(318, 250, 960, 560, { s: 5.2 + .5 * u, rx: 12, ry: -20, rz: -4 }) : shot(318, 256, 960, 560, { s: 7.6 + u, rx: 18, ry: 12, rz: 4 });
  const pose = blend(near, whole, inOut(t, SUNG.unlock - .12, SUNG.unlock + .42));
  piece(gate, pose, PAGE, { r: 14, blur: 7, a: .2 });
  const lift = 110 + 30 * u, shaken = { ...pose, x: pose.x + 42 * jolt, rz: pose.rz + 1.6 * jolt };
  cast(pose, CUSTOMER, lift);
  piece(gate, shaken, CUSTOMER, { lift, r: 8, shadow: .3, sheen: mix(-.3, 1.9, at(t, SUNG.unlock, SLOW)) });
  ring(shaken, CUSTOMER, t < SUNG.unlock ? brand : night.bad, 1, { lift: lift + 1 });
  const p = place(shaken, ...LOCK, lift + 40);
  put(lock(), p.x, p.y, { z: p.z, s: 1.15 * (1 + .25 * Math.abs(jolt)), rz: 14 * jolt });
  const last = blows.findLast((b) => b <= t);
  hand(shaken, 225, 262, last ? t - last : -1, night.bad, lift + 20, 2);
  say(t, 'Customer', 960, 800, 170, night.ink, [when(3), SLOW], { middle: true, weight: 700, enter: 'hit' });
  say(t, 'is read-only.', 960, 955, 110, night.soft, [when(3, .5), SLOW], { middle: true, weight: 550 });
}

/** "Slow! Why is it slow?": the page comes in lumps, a beat each, under a line that hardly moves. */
async function slow(t) {
  begin(deep.ground);
  light(960, 1000, 1200, brand, .7);
  const u = (t - SLOW) / (ASKED - SLOW), seen = [90, 210, 345, 440, 560, 810][clamp(Math.floor(u * 6), 0, 5)];
  const pose = blend(shot(720, 405, 960, 900, { s: 1.04, rx: 36, rz: -5 }), shot(720, 405, 960, 870, { s: 1.12, rx: 29, rz: -2 }), u), gate = await closed();
  piece(art('blank', 8, 8, (g) => box(g, 0, 0, 8, 8, 0, page.tint), 1), pose, PAGE, { r: 14, shadow: .6 });
  browser(gate, pose, { a: 0 });
  piece(gate, pose, [0, 0, 1440, seen], { r: 0 });
  piece(art('load', 8, 8, (g) => box(g, 0, 0, 8, 8, 0, deep.bad), 1), pose, [0, -6, 1440 * (.08 + .5 * u ** .6), 8], { from: [0, -6, 1440 * (.08 + .5 * u ** .6), 8], lift: 6 });
  drawl(t, 'slow', 660, 270, 470, deep.ink, [SUNG.slow - .1, ASKED], .1);
  say(t, 'Why is it', 110, 205, 150, deep.soft, [SUNG.whySlow, ASKED], { weight: 550 });
  say(t, '?', 1640, 270, 470, deep.bad, [when(4, 3), ASKED], { weight: 700, enter: 'hit' });
}

// --- "Everybody asks me, and I don't know": they all ask at once, and it all falls. ---
const ASKING = [['Marc', "Why can't I open this order?", 470, 250, -5], ['Sales', 'What is this field?', 1470, 330, 4], ['Support', 'What did that call send?', 620, 560, 3],
  ['Warehouse', 'Why is this screen slow?', 1380, 640, -4], ['Finance', 'What would this change do?', 520, 860, -3], ['Your boss', 'Why is it locked?', 1450, 930, 5]];
const bubble = (who, what, i) => art('asks ' + who, 900, 230, (g) => {
  const [paper, ink, faint] = i % 3 === 0 ? [page.ground, page.ink, page.soft] : i % 3 === 1 ? [flood.ground, flood.ink, flood.ink] : [brand, night.ink, night.ink];
  box(g, 0, 0, 900, 230, 56, paper);
  box(g, 0, 150, 80, 80, 12, paper);
  text(g, who, 56, 62, 44, faint, 600);
  text(g, what, 54, 146, 62, ink, 690, sans, 'left', -.03);
}, 1.6);
function asked(t) {
  begin(night.ground);
  light(960, 540, 1300, brand, .8);
  const push = (t - ASKED) / (STOP - ASKED), fall = SUNG.dontKnow + .1;
  ASKING.forEach(([who, what, x, y, rz], i) => {
    const born = ASKED - .2 + i * beats(.5), k = out(t, born, born + .4), drop = Math.max(0, t - fall - i * .045);
    if (t < born) return;
    put(bubble(who, what, i), mix(960, x, .55 + .45 * k) + (x - 960) * .05 * push, y + 2600 * drop * drop, { s: .92, z: mix(900, 0, k) + 60 * push, rz: rz * (1 + .4 * push) + rz * 14 * drop, ry: (960 - x) / 60, a: clamp(k * 3), shadow: .4 });
  });
}

/** The stop: a line on nothing. */
function stop(t) {
  begin(night.ground);
  say(t, "Don't tell me", 960, 440, 130, night.soft, [SUNG.dontTell, SUNG.show], { middle: true, weight: 550, enter: 'still' });
  say(t, 'what.', 960, 610, 220, night.ink, [SUNG.what, SUNG.show], { middle: true, weight: 700, enter: 'still' });
  say(t, 'Show me', 960, 540, 260, night.ink, [SUNG.show, WHY], { middle: true, weight: 700, enter: 'hit' });
}

/** The word, and the crowd's three after it: a row over it, a row under it, and the panel through the middle. */
export function why(t, [from, to], crowd, on, colors = [on.ink, on.rule]) {
  const beat = 1 + .05 * Math.exp(-9 * ((t - from) % beats(1)));
  crowd.forEach((c, i) => {
    const side = [-1, 1][i];
    if (side) say(t, 'why! why! why!', 960 - side * 260 * at(t, c, to), 540 + side * 470, 430, colors[1], [c, to], { middle: true, weight: 700, enter: 'hit' });
  });
  say(t, 'why!', 960, 520, 800, colors[0], [from, to], { middle: true, weight: 700, enter: 'hit', shake: [crowd[2]], s: beat });
}
async function shout(t) {
  begin(flood.ground);
  light(960, 540, 1500, page.ground, .3 * (1 - out(t, WHY, WHY + .8)));
  why(t, [WHY, AGAIN], SUNG.crowd, flood);
  const k = out(t, SUNG.crowd[2], SUNG.crowd[2] + 1.1);
  if (k > 0) slab(await opened(), shot(1166, 442, mix(2500, 1420, k) - 60 * at(t, SUNG.crowd[2], AGAIN), 545, { s: 1.22, ry: mix(-70, -22, k), rx: 4, rz: mix(10, 3, k) }), { sheen: mix(-.4, 1.7, k) });
}
/** Again; and the crowd's three are three answers, seen for a moment each. */
async function shoutAgain(t) {
  const [a, b, c] = SUNG.crowdAgain, WORD = when(10);
  if (t < a) {
    begin(night.ground);
    light(960, 560, 1300, night.hi, .4 * at(t, WORD - .02, WORD));
    say(t, 'Show me', 960, 540, 260, night.ink, [AGAIN, WORD], { middle: true, weight: 700, enter: 'hit' });
    say(t, 'why!', 960, 520, 800, night.hi, [WORD, a], { middle: true, weight: 700, enter: 'hit' });
    return;
  }
  const i = t < b ? 0 : t < c ? 1 : 2, from = [a, b, c][i], u = (t - from) / 1.1, on = [flood, night, deep][i], gate = await macros[i]();
  begin(on.ground);
  light(960, 540, 1300, i ? on.bad : page.ground, .3);
  piece(gate, shot(1166, [488, 525, 535][i], 960, 540, { s: 4 + .4 * u, rx: 14, ry: [16, -16, 0][i], rz: [-5, 5, -3][i] }), PANEL, { r: 16, blur: 9, a: .3 });
  say(t, ['state = "sale"', 'Personal Orders', '18×'][i], 960, 540, [205, 236, 760][i], [on.ink, on.bad, on.bad][i], [from, OPEN], { middle: true, weight: 700, family: i ? sans : mono, enter: 'hit' });
}

/** "Open it up": the button in the page's corner. */
async function press(t) {
  const k = (t - OPEN) / (DOCK - OPEN), click = when(11, 3.6);
  begin(flood.ground);
  const pose = blend(shot(1390, 775, 1060, 620, { s: 7.5, rx: 34, rz: -16 }), shot(1400, 780, 960, 540, { s: 6.4, rx: 24, rz: -7 }), k);
  piece(await closed(), pose, PAGE, { dof: 2.2, focus: place(pose, 1404, 782).z });
  hand(pose, mix(1345, 1406, inOut(t, OPEN, click - .06)), mix(748, 786, inOut(t, OPEN, click - .06)), t - click, brand, 6, 2.2);
}

/** "and look inside": the panel comes down into its place on the page, and we go in after it. */
async function dock(t) {
  const HOME = SUNG.inside, land = inOut(t, DOCK - .25, HOME), into = inOut(t, HOME - .1, NAME + .35);
  begin(flood.ground);
  light(960, 560, 1500, page.ground, .2);
  const pose = blend(shot(720, 405, 960, 660, { s: mix(.93, 1, land), rx: mix(12, 2, land), ry: mix(-9, 0, land) }), shot(1166, 380, 960, 560, { s: 2.5, rx: 6, ry: -8 }), into);
  browser(await closed(), pose, { shadow: .3 });
  const lift = 760 * (1 - land) ** 1.6 + 22;
  cast(pose, PANEL, lift + 60, .45);
  piece(await opened(), { ...pose, ry: pose.ry - 42 * (1 - land), rz: pose.rz + 7 * (1 - land) }, PANEL, { lift, r: 16, shadow: .2, sheen: mix(-.4, 1.8, at(t, DOCK + .7, NAME)) });
  say(t, 'Right on your Odoo page.', 960, 118, 108, flood.ink, [DOCK, HOME], { middle: true, weight: 670, enter: 'still' });
}

/** The name, as it is sung, the panel coming round in front of it; then, over the riff, what it is. */
async function named(t) {
  const u = t - NAME, k = out(t, NAME, NAME + 1.2), drift = u / (VIEW - NAME);
  begin(night.ground);
  light(1350, 520, 1150, night.hi, .34 + .5 * (1 - out(t, NAME, NAME + .7)));
  light(150, 1050, 900, brand, .75);
  say(t, 'Odoo', 96 - 40 * drift, 330, 390, night.ink, [NAME, VIEW], { enter: 'hit', weight: 700 });
  say(t, 'Debug', 96 - 40 * drift, 670, 390, night.hi, [SUNG.debug, VIEW], { enter: 'hit', weight: 700 });
  say(t, 'A free Chrome extension', 106, 940, 58, night.soft, [when(14, 3.6), VIEW], { family: mono, weight: 600 });
  const pose = shot(1166, 442, mix(1500, 1490, k), mix(1500, 545, k) - 24 * drift, { s: mix(1.9, 1.3, k), ry: mix(-58, -30, k) + 44 * inOut(t, NAME + .5, VIEW + .3), rx: mix(18, 3, k), rz: mix(-7, 2, drift) });
  slab(await opened(), pose, { sheen: mix(-.6, 2.4, at(t, NAME + .4, VIEW)) });
}

export async function open(t) {
  if (t < LOCKED) await graze(t);
  else if (t < CLICKS) await locked(t);
  else if (t < SLOW) await clicks(t);
  else if (t < ASKED) await slow(t);
  else if (t < STOP) asked(t);
  else if (t < WHY) stop(t);
  else if (t < AGAIN) await shout(t);
  else if (t < OPEN) await shoutAgain(t);
  else if (t < DOCK) await press(t);
  else if (t < NAME) await dock(t);
  else await named(t);
}
