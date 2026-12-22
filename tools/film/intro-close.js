// Bars 34 to 41: the tabs, by name, off the real tab bar; then what the product is and where to get it.
import { art, begin, put } from './stage.js';
import { box, icon, mono, sans, tabs, text } from './art.js';
import { brand, fill, grounds, mix, onFill, out } from './brand.js';
import { still } from './take.js';
import { light, logo, piece, place, say, shot, slab, when } from './intro-kit.js';
import { TABS } from './intro-answers.js';

export const END = when(38);
const { page, flood, night } = grounds;
const panels = [still('readonly', 0), still('denied', 700), still('diagnosis', 700), still('discount', 800)];
const BAR = [960, 124, 412, 44], FLIGHT = when(35);

const card = (name) => art('tab ' + name, 570, 180, (g) => {
  box(g, 0, 0, 570, 180, 34, page.ground);
  icon(g, name.toLowerCase(), 92, 90, 82, brand);
  text(g, name, 162, 94, 66, page.ink, 700);
}, 2);

/** Four answers' panels stand in a row and pass; then their nine tabs come off the bar and take their places. */
export async function nine(t) {
  begin(flood.ground);
  light(960, 640, 1400, page.ground, .2);
  if (t < FLIGHT) {
    const u = (t - TABS) / (FLIGHT - TABS);
    for (let i = 3; i >= 0; i--) {
      const x = 560 + i * 500 - 760 * u;
      slab(await panels[i](), shot(1166, 442, x, 560 + 30 * i, { s: 1.15, ry: -30, rz: 3, z: -120 * i }), { sheen: mix(-.4, 1.8, u) });
    }
    return;
  }
  const gate = await panels[0](), u = (t - FLIGHT) / (END - FLIGHT);
  say(t, 'Nine tabs', 960, 96, 130, flood.ink, [FLIGHT, END - .25], { middle: true, enter: 'hit', weight: 700 });
  const pose = shot(1166, 146, 960, 250, { s: 2.3, rx: 18 * (1 - u) });
  piece(gate, pose, BAR, { r: 10, shadow: .3 });
  tabs.forEach((name, i) => {
    const k = out(t, FLIGHT + when(0, i / 4), FLIGHT + when(0, i / 4) + .6), from = place(pose, 987 + i * 44.7, 146), col = i % 3 - 1, row = Math.floor(i / 3);
    if (!k) return;
    const sway = mix(-8, 8, u) * Math.PI / 180, x = 960 + col * 610 * Math.cos(sway), z = -col * 610 * Math.sin(sway);
    put(card(name), mix(from.x, x, k), mix(from.y, 500 + row * 215, k), { s: mix(.09, 1, k), z: z * k, ry: mix(-8, 8, u) * k, r: 34, shadow: .16 * k });
  });
}

export function end(t) {
  const u = t - END;
  begin(night.ground);
  light(1550, mix(150, 320, u / 7.4), 1100, night.hi, .3);
  light(mix(100, 420, u / 7.4), 1050, 1000, brand, .7);
  const land = out(t, END, END + .5);
  put(logo(), 210, 200, { s: 210 / 512 * (1 + .4 * (1 - land)), a: land });
  say(t, 'Odoo Debug', 350, 205, 150, night.ink, [END, 99], { weight: 700, enter: 'hit' });
  say(t, 'Developer mode shows what.', 104, 460, 124, night.soft, [when(38, 2), 99], { weight: 550 });
  say(t, 'Odoo Debug shows why.', 100, 630, 170, night.ink, [when(40), 99], { weight: 700, enter: 'hit' });
  put(art('get it', 1040, 150, (g, w, h) => {
    box(g, 0, 0, w, h, 75, fill);
    text(g, 'Free on the Chrome Web Store', w / 2, 78, 68, onFill, 670, sans, 'center');
  }, 2), 624, 880 + 60 * (1 - out(t, when(40, 1), when(40, 2))), { a: out(t, when(40, 1), when(40, 2)) });
  say(t, 'Music: “Groovy Funky Disco” by Shane Ivers, silvermansound.com, CC BY 4.0, edited', 106, 1022, 30, night.soft, [when(40, 1), 99], { weight: 500 });
}
