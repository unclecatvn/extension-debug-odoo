// Bars 15 to 18: nine tabs, one to a click, then what the product is and where to get it.
import { put, art, begin } from './stage.js';
import { text, icon, box, pointer, tabs, sans } from './art.js';
import { grounds, mix, inOut, out, fill, onFill, brand } from './brand.js';
import { when, knock, layer, say, logo } from './intro-kit.js';

const { flood, deep, page, night } = grounds;
const plum = { ground: brand, ink: deep.ink };
const spines = [flood, plum, page, night, flood, plum, page, night, flood];
const W = 1920 / 9;
/** `s` sixteenths after the hit of bar 15: the score's nine clicks are 1.54 apart. */
const falls = (i) => when(15, i * 1.54);

/** Drawn over the scene before, which they cover one by one: whoever calls it begins the picture. */
export function nine(t) {
  const shut = inOut(t, when(16), when(16, 3)), pack = inOut(t, when(16, 2.4), when(16, 6)), MARK = 170;
  layer('nine', (g) => {
    spines.forEach((s, i) => {
      const come = out(t, falls(i) - .05, falls(i) + .13);
      if (!come) return;
      const h = mix(1080, MARK, shut), w = mix(W, MARK / 9, pack), x = mix(i * W, 110 + i * MARK / 9, pack);
      const y = mix(540, 175, pack) - h / 2 + (i % 2 ? 1 : -1) * 1080 * (1 - come);
      g.save(); g.beginPath(); g.rect(x, y, w + 1, h); g.clip();
      box(g, x, y, w + 1, h, 0, s.ground);
      if (pack < .4) icon(g, tabs[i].toLowerCase(), x + w / 2, y + mix(130, h / 2, shut), 112, s.ink);
      if (shut < .3) {
        g.globalAlpha = 1 - shut / .3;
        g.translate(x + w / 2 + 6, y + 1010); g.rotate(-Math.PI / 2);
        text(g, tabs[i], 0, 0, 150, s.ink, 680, sans, 'left', -.03);
      }
      g.restore();
    });
  });
  if (pack) say(t, 'Developer mode', 104, 430, 210, deep.ink, { punch: when(16, 5) });
  if (pack) say(t, 'shows what.', 104, 650, 210, deep.ink, { punch: when(16, 8) });
}

const press = when(17, 14);
export function end(t) {
  begin(t, { flat: flood.ground });
  const given = t >= press, land = 1 - out(t, when(17), when(17, 2));
  put(logo(), 195, 175, { s: 170 / 512 * (1 + .25 * land) });
  say(t, 'Odoo Debug', 310, 172, 100, flood.ink, { weight: 700 });
  say(t, 'Developer mode shows what.', 104, 410, 132, flood.ink, { punch: when(17), weight: 600 });
  say(t, 'Odoo Debug shows', 104, 610, 168, flood.ink, { punch: when(17, 3), weight: 700 });
  say(t, 'why.', 1494, 610, 168, flood.ink, { punch: when(17, 6), weight: 700 });
  const come = out(t, when(17, 8), when(17, 11));
  put(art('get it' + given, 1000, 150, (g, w, h) => { box(g, 0, 0, w, h, 34, given ? page.ground : onFill); text(g, 'Free on the Chrome Web Store', w / 2, 78, 68, given ? page.ink : fill, 670, sans, 'center'); }, 2),
    610, 870 + 320 * (1 - come), { s: 1 - .06 * knock(t, press, 10) });
  say(t, 'Odoo 18 · 19 · 20', 1250, 874 + 320 * (1 - out(t, when(17, 9), when(17, 12))), 72, flood.ink, { weight: 650 });
  const off = t < press ? 1 - inOut(t, press - .5, press) : .25 * out(t, press, press + .25) + .5 * inOut(t, press + .5, when(19));
  pointer(1010 + 700 * off, 900 + 330 * off, { s: 2.1 });
}
