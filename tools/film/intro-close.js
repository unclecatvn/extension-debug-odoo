// 59.5 s to the end: nine tabs, each its own screen for a beat; the last chorus; the field of the first picture, now with its
// reasons; the name, and where to get it.
import { art, begin, put } from './stage.js';
import { box, icon, mono, sans, tabs, text } from './art.js';
import { at, brand, clamp, fill, grounds, inOut, mix, onFill, out } from './brand.js';
import { still } from './take.js';
import { PAGE, blend, cast, hand, light, logo, piece, place, ring, say, shot, slab, when } from './intro-kit.js';
import { CUSTOMER, LOCK, lock, why } from './intro-open.js';
import { TABS } from './intro-answers.js';
import { SUNG } from './tempo.js';

const { page, flood, deep, night } = grounds;
/** A part of a screenshot: its pixels, seen on their own. */
const shotOf = async (file, x, y, w, h) => {
  const image = new Image();
  image.src = `/website/screenshots/${file}.png`;
  await image.decode();
  return () => art(file, w, h, (g) => g.drawImage(image, x, y, w, h, 0, 0, w, h), 1);
};
const recorded = (mark, ms, y, h) => { const gate = still(mark, ms); return async () => ({ ...await gate(), w: 412 * 2.4, h: h * 2.4, region: [960 / 1440, y / 810, 412 / 1440, h / 810] }); };
/** What each tab shows, in the order of the tab bar, cut between two rows. The first three of the last five are not in the recording. */
const SCREENS = { Record: recorded('details', 0, 478, 219), View: recorded('readonly', 0, 402, 147), RPC: recorded('body', 0, 332, 218), Security: recorded('denied', 700, 381.5, 178),
  Translations: await shotOf('full-i18n', 440, 112, 1462, 640), Apps: await shotOf('full-apps', 1430, 250, 1430, 774), Menus: await shotOf('side-menus', 1914, 536, 836, 436),
  Perf: recorded('diagnosis', 700, 456, 157), Code: recorded('discount', 800, 331, 176) };
const ON = [flood, night, page, deep, flood, night, page, deep, flood];

export const LAST = SUNG.last - .04;
const ONE = SUNG.one - .04, HIT = when(33), FIVE = HIT + .2, GO = SUNG.go - .04, FIELD = SUNG.lastAgain - .04, END = SUNG.they - .04;
const CUTS = [TABS, when(32), when(32, 1), when(32, 2), FIVE, when(33, 2), when(33, 3), when(34, 1), when(34, 2)];

async function screens(t) {
  const i = CUTS.findLastIndex((c) => c <= t), name = tabs[i], on = ON[i], left = i % 2, u = (t - CUTS[i]) / .47, k = out(t, CUTS[i] - .08, CUTS[i] + .3);
  begin(on.ground);
  if (on === night || on === deep) light(960, 540, 1300, brand, .7);
  const p = await SCREENS[name](), s = Math.min(1560 / p.w, 740 / p.h);
  put({ ...p, w: p.w * s, h: p.h * s }, 960 + (left ? -1 : 1) * mix(420, 70, k), 676 - 14 * u, { rx: 14 * (1 - k) + 5, ry: (left ? 1 : -1) * mix(26, 9, k), rz: left ? -2 : 2, r: 18, shadow: on === page ? .25 : .45, sheen: mix(0, 1.4, u) });
  put(art('tab ' + name, 1500, 210, (g) => {
    icon(g, name.toLowerCase(), 90, 105, 130, on.ink);
    text(g, name, 190, 112, 190, on.ink, 700, sans, 'left', -.035);
  }, 1.6), 830, 130, { s: 1 + .04 * (1 - k) });
  say(t, i + 1 + '/9', 1610, 135, 92, on.soft, [CUTS[i], 99], { family: mono, weight: 700, enter: 'still' });
}

const denied = still('denied', 700);
/** "One click!": from Security, where the first four stopped, to the next. */
async function click(t) {
  const u = (t - ONE) / (FIVE - ONE), go = inOut(t, ONE, HIT - .04);
  begin(flood.ground);
  light(960, 540, 1500, page.ground, .25);
  const pose = blend(shot(1140, 150, 960, 520, { s: 6, rx: 24, ry: -14, rz: 5 }), shot(1160, 150, 960, 520, { s: 6.8, rx: 18, ry: -8, rz: 3 }), u);
  slab(await denied(), pose, { dof: 1, focus: place(pose, 1160, 150).z });
  hand(pose, mix(1122, 1165, go), mix(190, 148, go), t - HIT, brand, 8, 2.4);
}

/** "Let's go!": all nine come past us. */
async function rush(t) {
  begin(night.ground);
  light(960, 540, 1500, night.hi, .5);
  const u = (t - GO) / (LAST - GO), back = [];
  for (const [i, name] of tabs.entries()) {
    const z = mix(-2600, 1500, u * 1.25 + (8 - i) * -.085 + .32);
    if (z > -2500 && z < 1450) back.push([z, i, await SCREENS[name]()]);
  }
  for (const [z, i, p] of back.sort((a, b) => a[0] - b[0])) {
    const s = 900 / p.w, a = i * 2.4;
    put({ ...p, w: p.w * s, h: p.h * s }, 960 + 620 * Math.cos(a), 540 + 330 * Math.sin(a), { z, ry: -16 * Math.cos(a), rx: 12 * Math.sin(a), r: 16, shadow: .4, a: at(z, -2500, -1900), blur: Math.max(0, z - 700) / 60 });
  }
}

/** The last chorus: the word, on the ground of the first stop. */
async function shout(t) {
  const WORD = when(36);
  begin(t < WORD ? flood.ground : night.ground);
  if (t < WORD) say(t, 'Show me', 960, 540, 330, flood.ink, [LAST, WORD], { middle: true, weight: 700, enter: 'hit' });
  else { light(960, 540, 1500, night.hi, .55); why(t, [WORD, FIELD], SUNG.lastCrowd, night, [night.hi, night.rule]); }
}

const closed = still('question', 0);
const facts = [['readonly', 'yes', 560, 310], ['state =', '"sale"', 1120, 465], ['view_order_form', '', 900, 130]];
const fact = (a, b) => art('fact ' + a, a.length * 46 + (b ? b.length * 46 + 34 : 0) + 96, 150, (g, w, h) => {
  box(g, 0, 0, w, h, 75, fill);
  const x = text(g, a, 48, 78, 84, onFill, 600, mono, 'left', -.05);
  if (b) text(g, b, 48 + x + 34, 78, 84, onFill, 750, mono, 'left', -.05);
}, 1.6);
/** Where it began: the same field, still locked, and on the crowd's three what the panel says of it. */
async function solved(t) {
  const u = (t - FIELD) / (END - FIELD), gate = await closed(), WORD = when(38);
  begin(deep.ground);
  light(1400, 900, 1100, brand, .6);
  light(700, 300, 1000, deep.hi, .22 * out(t, SUNG.crowdEnd[0], SUNG.crowdEnd[2]));
  const pose = blend(shot(210, 277, 860, 790, { s: 2.75, rx: 16, ry: -14, rz: -3 }), shot(210, 277, 960, 800, { s: 3.2, rx: 7, ry: 4 }), u);
  piece(gate, pose, PAGE, { r: 14, blur: 6, a: .24 });
  cast(pose, CUSTOMER, 110);
  piece(gate, pose, CUSTOMER, { lift: 110, r: 8, shadow: .2, sheen: mix(-.3, 1.7, at(t, WORD, END)) });
  ring(pose, CUSTOMER, t < SUNG.crowdEnd[0] ? brand : fill, 1, { lift: 111 });
  const p = place(pose, ...LOCK, 150);
  put(lock(), p.x, p.y, { z: p.z, s: .85 });
  say(t, 'Show me', 960, 280, 250, deep.ink, [FIELD, WORD], { middle: true, weight: 700, enter: 'hit' });
  say(t, 'why!', 960, 280, 420, deep.hi, [WORD, SUNG.crowdEnd[0] - .04], { middle: true, weight: 700, enter: 'hit' });
  facts.forEach(([a, b, x, y], i) => {
    const k = out(t, SUNG.crowdEnd[i] - .04, SUNG.crowdEnd[i] + .22);
    if (k > 0) put(fact(a, b), x + 14 * u, y, { s: mix(1.5, 1, k), a: clamp(k * 3), rz: [-3, 2, 1][i], shadow: .25 });
  });
}

const turns = [[END, still('opened', 300)], [SUNG.we, still('readonly', 0)], [SUNG.name, denied], [when(42), still('diagnosis', 700)], [when(43), still('opened', 300)]];
/** What they tell, what we show, the store with the name sung; the panel beside it, at another answer each time it comes round. The last hit lands on the logo. */
export async function end(t) {
  const u = at(t, END, 83), HIT = when(43), blow = t < HIT ? 0 : Math.exp(-5 * (t - HIT)), [from, gate] = turns.findLast(([a]) => a <= t || a === END), k = out(t, from, from + 1);
  begin(night.ground);
  light(1450, 520, 1150, night.hi, .3 + .35 * blow);
  light(mix(100, 420, u), 1050, 1000, brand, .7);
  slab(await gate(), shot(1166, 442, 1540, 545, { s: 1.32 + .03 * u, ry: mix(from === END ? -30 : 62, -16, k) + 2.2 * (t - from), rx: 4, rz: 2 }), { sheen: mix(-.5, 2.2, at(t, from, from + 1.8)) });
  put(logo(), 190, 160, { s: 170 / 512 * (1 + .18 * blow) });
  say(t, 'Developer mode', 96, 510, 158, night.soft, [END, SUNG.we], { weight: 600, enter: 'still' });
  say(t, 'shows what.', 96, 690, 158, night.soft, [END, SUNG.we], { weight: 600, enter: 'still' });
  say(t, 'Developer mode shows what.', 100, 345, 78, night.soft, [SUNG.we, 99], { weight: 550, enter: 'still' });
  say(t, 'Odoo Debug', 96, 510, 196, night.ink, [SUNG.we, 99], { weight: 700 });
  say(t, 'shows why.', 96, 710, 196, night.hi, [SUNG.we + .12, 99], { weight: 700, shake: [HIT] });
  const store = out(t, SUNG.name, SUNG.name + .4);
  put(art('get it', 1040, 150, (g, w, h) => {
    box(g, 0, 0, w, h, 75, fill);
    text(g, 'Free on the Chrome Web Store', w / 2, 78, 68, onFill, 670, sans, 'center');
  }, 2), 624, 925 + 60 * (1 - store), { a: store });
}

export async function close(t) {
  if (t >= TABS && t < ONE || t >= FIVE && t < GO) await screens(t);
  else if (t < FIVE) await click(t);
  else if (t < LAST) await rush(t);
  else if (t < FIELD) await shout(t);
  else if (t < END) await solved(t);
  else await end(t);
}
