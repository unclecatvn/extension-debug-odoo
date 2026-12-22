// Bars 0 to 8: the field that refuses, the name with the panel in the round, two details, and the panel going home beside
// the page.
import { art, begin, put } from './stage.js';
import { box, mono } from './art.js';
import { at, brand, grounds, inOut, mix, out } from './brand.js';
import { still } from './take.js';
import { PAGE, PANEL, band, blend, browser, cast, disc, hand, light, piece, place, ring, say, shot, slab, when } from './intro-kit.js';

const { flood, deep, night, page } = grounds;
const closed = still('question', 0), opened = still('opened', 300);
const CUSTOMER = [32, 228, 372, 96], LOCK = [410, 226];
const lock = () => art('lock', 200, 200, (g) => {
  box(g, 0, 0, 200, 200, 100, brand);
  g.lineWidth = 17; g.strokeStyle = page.ground;
  g.beginPath(); g.arc(100, 78, 26, Math.PI, 0); g.lineTo(126, 100); g.moveTo(74, 78); g.lineTo(74, 100); g.stroke();
  box(g, 56, 96, 88, 66, 12, page.ground);
}, 2);

export const REVEAL = when(3), MACRO = when(5), DOCK = when(6);
const CLICK = 1.25, AGAIN = when(1, 2), BREATH = REVEAL - 5 / 12;

/** The page at a grazing angle, the hand on its way to Customer. */
async function graze(t) {
  begin(deep.ground);
  light(1500, 120, 900, night.hi, .16);
  light(200, 1000, 900, brand, .55);
  const k = inOut(t, 0, 1.9), pose = blend(shot(560, 330, 1150, 640, { s: 1.5, rx: 50, rz: -17 }), shot(230, 275, 900, 600, { s: 2.5, rx: 40, rz: -9 }), .25 * t / 1.67 + .75 * k);
  const focus = place(pose, 210, 277).z;
  browser(await closed(), pose, { dof: 1.5, focus, shadow: .3, sheen: mix(-.4, 1.9, t / 1.8) });
  ring(pose, CUSTOMER, brand, out(t, CLICK, CLICK + .2));
  const go = inOut(t, .15, CLICK - .08);
  hand(pose, mix(640, 225, go), mix(560, 262, go), t - CLICK, brand, 8, 1.5);
}

/** Close, and it still does not open: the field stands off the page and rattles. */
async function refusal(t) {
  begin(deep.ground);
  light(1400, 900, 1100, brand, .6);
  const u = (t - when(1)) / (REVEAL - when(1)), frozen = Math.min(u, (BREATH - when(1)) / (REVEAL - when(1)));
  const pose = blend(shot(210, 277, 860, 790, { s: 2.75, rx: 16, ry: -14, rz: -3 }), shot(210, 277, 960, 790, { s: 3.2, rx: 9, ry: -6 }), frozen);
  const jolt = [when(1) + .02, AGAIN].reduce((sum, a) => sum + (t < a ? 0 : Math.exp(-7 * (t - a)) * Math.sin(40 * (t - a))), 0);
  const gate = await closed(), lift = 110 * out(t, when(1), when(1) + .35);
  const away = out(t, when(1), when(1) + .3);
  piece(gate, pose, PAGE, { r: 14, blur: 6 * away, a: 1 - .76 * away });
  cast(pose, CUSTOMER, lift);
  const shaken = { ...pose, x: pose.x + 34 * jolt };
  piece(gate, shaken, CUSTOMER, { lift, r: 8, shadow: .2, sheen: mix(-.3, 1.7, at(t, 1.8, 3.6)) });
  ring(shaken, CUSTOMER, brand, 1, { lift: lift + 1 });
  const p = place(shaken, ...LOCK, lift + 40);
  put(lock(), p.x, p.y, { z: p.z, s: .85 * out(t, when(1), when(1) + .2) * (1 + .15 * Math.abs(jolt)) });
  hand(shaken, 225, 262, t - AGAIN, brand, lift + 20, 1.6);
  say(t, 'Why is this field', 960, 130, 116, deep.ink, [when(1), REVEAL], { middle: true, weight: 550 });
  say(t, 'read-only?', 960, 340, 300, deep.hi, [when(1, 1), REVEAL], { middle: true, weight: 700, enter: 'hit', shake: [AGAIN] });
}

/** The drop: the name, huge, and the panel coming round in front of it. */
async function reveal(t) {
  const u = t - REVEAL, k = out(t, REVEAL, REVEAL + 1.1), drift = u / (MACRO - REVEAL);
  begin(night.ground);
  light(1350, 520, 1150, night.hi, .34 + .5 * (1 - out(t, REVEAL, REVEAL + .7)));
  light(150, 1050, 900, brand, .75);
  say(t, 'Odoo', 96 - 40 * drift, 330, 390, night.ink, [REVEAL, MACRO], { enter: 'hit', weight: 700 });
  say(t, 'Debug', 96 - 40 * drift, 670, 390, night.hi, [REVEAL + 5 / 24, MACRO], { enter: 'hit', weight: 700 });
  say(t, 'A free Chrome extension', 106, 940, 58, night.soft, [REVEAL + 5 / 12, MACRO], { family: mono, weight: 600 });
  const pose = shot(1166, 442, mix(1500, 1490, k), mix(1500, 545, k) - 24 * drift, { s: mix(1.9, 1.3, k), ry: mix(-58, -30, k) + 40 * inOut(t, REVEAL + .5, MACRO + .3), rx: mix(18, 3, k), rz: mix(-7, 2, drift) });
  slab(await opened(), pose, { sheen: mix(-.6, 2.4, at(t, REVEAL + .4, MACRO)) });
}

/** Two details, on the beat: the button that opens it, and the nine tabs it has. */
async function details(t) {
  const second = t >= MACRO + 5 / 6;
  if (!second) {
    const k = (t - MACRO) * 1.2, click = MACRO + 5 / 12;
    begin(flood.ground);
    const pose = blend(shot(1390, 775, 1060, 620, { s: 7.5, rx: 34, rz: -16 }), shot(1400, 780, 960, 540, { s: 6.6, rx: 26, rz: -8 }), k);
    piece(await closed(), pose, PAGE, { dof: 2.2, focus: place(pose, 1404, 782).z });
    hand(pose, mix(1330, 1406, out(t, MACRO, click - .05)), mix(735, 786, out(t, MACRO, click - .05)), t - click, brand, 6, 2.2);
  } else {
    const k = (t - MACRO - 5 / 6) * 1.2;
    begin(night.ground);
    const pose = blend(shot(1050, 146, 800, 500, { s: 5.2, rx: 38, ry: -16, rz: 9 }), shot(1250, 146, 1060, 560, { s: 5.4, rx: 32, ry: -8, rz: 6 }), k);
    piece(await opened(), pose, PANEL, { dof: 2.4, focus: place(pose, 1150, 146).z, sheen: mix(-.2, 1.4, k) });
  }
}

/** The whole window, and the panel coming down into its place beside the page. */
async function dock(t) {
  const u = t - DOCK, land = out(t, DOCK + .1, DOCK + 1.35), drift = u / (when(9) - DOCK);
  begin(flood.ground);
  light(960, 560, 1500, page.ground, .2);
  const pose = shot(720, 405, 960, 678 + 40 * (1 - out(t, DOCK, DOCK + .8)), { s: mix(.89, .985, drift), rx: mix(9, 1, inOut(t, DOCK + 1, when(9))), ry: mix(-7, 0, land) });
  browser(await closed(), pose, { shadow: .3 });
  const lift = 620 * (1 - land) ** 2 + 26 * inOut(t, DOCK + 1.4, DOCK + 2.2); // it stays a little proud of the page
  cast(pose, PANEL, lift + 60, .6);
  const panel = { ...pose, ry: pose.ry - 34 * (1 - land) };
  piece(await opened(), panel, PANEL, { lift, r: 16, shadow: .2, sheen: mix(-.4, 1.8, at(t, DOCK + .9, DOCK + 2.2)) });
  say(t, 'It opens', 960, 92, 96, flood.ink, [DOCK + 5 / 12, when(9) - .25], { middle: true, weight: 700 });
  say(t, 'right beside your Odoo page.', 960, 196, 96, flood.ink, [DOCK + 5 / 3, when(9) - .25], { middle: true, weight: 550 });
}

export async function open(t) {
  if (t < when(1)) await graze(t);
  else if (t < REVEAL) await refusal(t);
  else if (t < MACRO) await reveal(t);
  else if (t < DOCK) await details(t);
  else await dock(t);
  if (t >= MACRO && t < MACRO + 5 / 6) disc(t, MACRO + 5 / 6, night.ground, 960, 540);
  if (t >= MACRO + 5 / 6 && t < DOCK) band(t, DOCK, flood.ground, 700);
  if (t >= DOCK) disc(t, when(9), page.ground, 620, 600);
}
