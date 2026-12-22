// Bars 5 to 14: the name, the panel, and one picture for each answer.
import { put, art, begin } from './stage.js';
import { title, text, box, line, pointer, mono, sans } from './art.js';
import { grounds, mix, at, clamp, inOut, out, fill, onFill } from './brand.js';
import { when, spring, knock, knocks, standoff, layer, say, cross, field, padlock, marc, panel } from './intro-kit.js';

const { flood, page, night } = grounds;

/** The line of the silence opens to the name; the camera then moves on to the page it works on. */
export function turn(t) {
  const pan = inOut(t, when(6) - .2, when(6) + .16);
  begin(t, { flat: night.ground });
  const open = out(t, when(5), when(5) + .2);
  layer('open', (g) => {
    const w = mix(260, 1920, out(t, when(5), when(5) + .09)), h = mix(12, 1080, open);
    box(g, 960 - w / 2, 540 - h / 2, w, h, 0, flood.ground);
    g.beginPath(); g.rect(960 - w / 2, 540 - h / 2, w, h); g.clip();
    if (open > .3) text(g, 'Odoo Debug.', 960 - 2100 * pan, 470, 326 * (1 + .012 * (t - when(5))), flood.ink, 700, sans, 'center', -.035);
  });
  say(t, 'Get the reason, right on the page.', 122 - 2100 * pan, 770 + 60 * (1 - out(t, when(5, 6), when(5, 9))), 116, flood.ink, { a: out(t, when(5, 6), when(5, 8)), weight: 600 });
  if (pan) works(t, 2100 * (1 - pan));
}

const pick = when(6, 4);
export function panelOpens(t) {
  begin(t, { flat: flood.ground });
  works(t, 0);
}
function works(t, shift) {
  const dive = inOut(t, when(7) - .3, when(7)), picked = spring(t, pick, 14), k = 1 + 5 * dive ** 2;
  // The camera goes to the row that says yes.
  const cam = (x, y) => [960 + (x - mix(960, 1500, dive)) * k + shift, 540 + (y - mix(540, 830, dive)) * k];
  const show = (plate, x, y, style = {}) => put(plate, ...cam(x, y), { ...style, s: (style.s ?? 1) * k });
  const come = out(t, pick + .03, pick + .36);
  // The panel docks: the page makes room for it.
  const f = [mix(960, 604, come), mix(640, 690, come), mix(1, .6, come)];
  show(title('S00007', 300, flood.ink), mix(600, 500, come), mix(215, 395, come), { s: mix(1, .86, come) });
  show(field(), f[0], f[1], { s: f[2], shadow: .09 });
  show(padlock(), f[0] + 715 * f[2], f[1] + 24 * f[2], { s: f[2], a: 1 - come });
  if (picked) {
    show(art('picked', 1960, 560, (g) => {
      g.lineWidth = 16; g.strokeStyle = onFill; g.beginPath(); g.roundRect(132, 72, 1696, 416, 44); g.stroke();
      box(g, 124, 0, 500, 100, 18, onFill); text(g, 'partner_id', 374, 50, 68, fill, 700, mono, 'center');
    }, 2), f[0], f[1], { s: f[2] * (1 + .12 * (1 - picked)) });
  }
  const x = mix(2500, 1450, come), y = 610;
  show(panel(), x, y, { shadow: .15, ry: 26 * (1 - come) });
  const row = (i) => out(t, pick + .32 + i * .1, pick + .56 + i * .1);
  const answers = [['invisible', 'no'], ['readonly', 'yes'], ['required', 'yes']];
  answers.forEach(([name, value], i) => {
    const yes = name === 'readonly', plate = art('row' + name, 780, 150, (g, w, h) => {
      if (yes) box(g, 0, 0, w, h, 22, fill);
      text(g, name, 30, 78, yes ? 74 : 60, yes ? onFill : page.soft, yes ? 700 : 500, mono);
      text(g, value, w - 30, 74, yes ? 108 : 64, yes ? onFill : page.soft, 700, sans, 'right');
    }, 2);
    show(plate, x + 60 * (1 - row(i)), [555, 730, 905][i], { a: row(i), s: yes ? 1 + .1 * knock(t, pick + .8, 6) : 1 });
  });
  const off = standoff(t, [pick]);
  if (t < when(7) - .3) pointer(1180 + shift + (t < pick ? 400 : -560) * off, 700 + (t < pick ? 340 : 130) * off, { s: 2.1 });
}

const meet = when(7, 12);
const STAGES = [['Quotation', 640], ['Quotation Sent', 860], ['Sales Order', 760]];
export function condition(t) {
  begin(t, { flat: page.ground });
  const whip = 1 - out(t, when(7), when(7) + .3), run = out(t, when(7, 4), when(7, 8)), hit = out(t, meet, meet + .12);
  say(t, 'Read-only, because', 110, 190, 168, page.ink);
  layer('condition', (g) => {
    const size = 111, x = 102 + 1900 * whip, y = 420;
    g.font = `700 ${size}px ${mono}`; g.letterSpacing = -.026 * size + 'px';
    const before = g.measureText("state in ['cancel', ").width, sale = g.measureText("'sale'").width;
    // The stage of the order, and how it answers the condition.
    let end = 1960 - 2700 * (1 - run);
    for (const [name, w] of [...STAGES].reverse()) {
      const active = name === 'Sales Order', left = end - w;
      g.beginPath(); g.moveTo(left, 790); g.lineTo(end - 70, 790); g.lineTo(end, 925); g.lineTo(end - 70, 1060); g.lineTo(left, 1060); g.lineTo(left + 70, 925); g.closePath();
      g.fillStyle = active ? hit > .5 ? fill : page.ink : page.tint; g.fill();
      text(g, name, left + w / 2 + 18, 920, 108, active ? hit > .5 ? onFill : page.ground : page.soft, 650, sans, 'center');
      end = left + 26;
    }
    const cx = x + before + sale / 2;
    if (hit) {
      const pad = 7;
      box(g, x + before - pad, y - 76, sale + pad * 2, 152, 18, fill);
      line(g, cx, y + 76, cx, mix(y + 76, 800, hit), fill, 18);
    }
    text(g, 'state in [', x, y, size, page.ink, 700, mono);
    text(g, "'cancel', ", x + g.measureText('state in [').width, y, size, page.ink, 700, mono);
    text(g, "'sale'", x + before, y, size, hit > .5 ? onFill : page.ink, 700, mono);
    text(g, ']', x + before + sale, y, size, page.ink, 700, mono);
  });
  say(t, 'state = "sale"', 640, 650, 92, page.hi, { punch: when(7, 9), family: mono, weight: 700 });
}

const LEAF = [1060, 1000], HINGE = 960 - LEAF[0] / 2, SILL = 1080;
const allowed = when(9);
const leaf = () => art('leaf', ...LEAF, (g, w, h) => { box(g, 0, 0, w, h, 0, night.bad); box(g, w - 66, 440, 26, 170, 13, onFill); }, 2);
const stamp = (key, w, h, paint) => art(key, w, h, paint, 2);
export function security(t) {
  const into = inOut(t, when(9, 11), when(10)), swing = inOut(t, allowed + .02, allowed + .5), k = 1 + .06 * at(t, when(8), when(10)) + 1.1 * into;
  begin(t, { flat: night.ground });
  const cam = (x, y) => [960 + (x - 960) * k, 540 + (y - mix(540, 470, into)) * k];
  const top = SILL - LEAF[1];
  layer('wall', (g) => {
    g.translate(960, 540); g.scale(k, k); g.translate(-960, -mix(540, 470, into));
    // The rules on either side, and the way in, lit once the door gives.
    for (const x of [HINGE - 1150, HINGE + 1150]) { box(g, x, top, LEAF[0], LEAF[1], 0, night.tint); cross(g, x + (x < HINGE ? 800 : 260), 560, 110, night.rule, 52); }
    box(g, HINGE - 26, top - 26, LEAF[0] + 52, 1200, 0, night.rule);
    box(g, HINGE, top, LEAF[0], 1200, 0, swing ? flood.ground : night.ground);
    if (!swing) return;
    text(g, 'This group would let him in:', HINGE + 70, 250, 72, flood.ink, 600);
    text(g, 'Sales / User:', HINGE + 66, 390, 140, flood.ink, 700, sans, 'left', -.03);
    text(g, 'All Documents', HINGE + 66, 535, 140, flood.ink, 700, sans, 'left', -.03);
  });
  const rams = [when(8), when(8, 2), when(8, 6)], jolt = knocks(t, rams, 10);
  const turned = -104 * swing, c = Math.cos(turned * Math.PI / 180), s = Math.sin(turned * Math.PI / 180);
  const hang = (plate, u, y, style = {}) => { // `u` along the leaf from its middle
    const along = LEAF[0] / 2 + u, [x, Y] = cam(HINGE + c * along, y);
    put(plate, x + 8 * jolt, Y, { ...style, z: s * along * k, ry: turned, s: k * (style.s ?? 1) });
  };
  if (swing < .86) {
    hang(leaf(), 0, SILL - LEAF[1] / 2, { ry: jolt });
    const land = (at) => 1 + .5 * (1 - out(t, at, at + .16));
    hang(stamp('refused', 300, 300, (g) => cross(g, 150, 150, 92, onFill, 52)), -340, 260, { s: spring(t, when(8), 14) * (1 + .1 * jolt) });
    if (t >= when(8, 6)) hang(stamp('rule', 960, 340, (g) => {
      text(g, 'Refused by', 20, 70, 78, onFill, 600); text(g, 'Personal Orders', 14, 200, 126, onFill, 700, sans, 'left', -.03);
    }), 0, 545, { s: land(when(8, 6)) });
    if (t >= when(8, 11)) hang(stamp('domain', 960, 130, (g) => { box(g, 0, 0, 960, 130, 18, onFill); text(g, 'user_id = 6 or False', 480, 66, 74, night.bad, 700, mono, 'center'); }), 0, 790, { s: land(when(8, 11)) });
  }
  const off = standoff(t, rams), go = inOut(t, allowed + .2, allowed + .75);
  put(marc(onFill, fill), ...cam(960 + 260 * go, mix(900 + 130 * off, 800, go)), { s: k * mix(1.05 + .5 * off, 1.1, go), rz: 16 * off * (1 - go) });
}

const count = when(11), press = when(11, 9.5);
export function perf(t) {
  begin(t, { flat: night.ground });
  const grow = out(t, when(10), when(10, 7)), up = inOut(t, when(10, 12), when(11)), squash = inOut(t, press, press + .22);
  const gone = -900 * inOut(t, when(10, 11), when(10, 15));
  if (up < 1) {
    say(t, Math.round(62 * grow) + ' ms', 84, 480 + gone, 540, night.ink, { weight: 700, spacing: -.04 });
    say(t, 'web_read sale.order', 104, 130 + gone, 84, night.soft, { family: mono, weight: 600 });
  }
  layer('perf', (g) => {
    // The bar of the request turns out to hold ten equal pieces, and drops them.
    const y = mix(790, 40, up), h = mix(210, 74, up), split = out(t, when(10, 8), when(10, 11));
    for (let i = 0; i < 10; i++) {
      const start = count + i * .066, fall = at(t, start, start + .13) ** 2, x = 100 + i * 172, w = mix(173, 156, split), clip = clamp(grow * 10 - i);
      if (!clip || squash === 1) continue;
      const base = mix(900, 780, squash), ry = base - mix((i + 1) * 78, 0, squash) + 6;
      box(g, mix(x, 100, fall), mix(y, ry, fall), mix(w * clip, 1020, fall), mix(h, mix(70, 2, squash), fall), 10 * split, night.bad);
      if (fall === 1 && squash < .3) text(g, 'SELECT r.id FROM ir_rule r', 134, ry + 36, 58, onFill, 700, mono);
    }
    const base = out(t, count - .12, count + .08), jolt = 7 * knocks(t, [press + .16], 12);
    box(g, 0, mix(1100, mix(906, 770, squash), base) + jolt, 1920, mix(180, 170, squash), 0, page.ground);
    text(g, '_get_rules()', 100, mix(1190, mix(990, 856, squash), base) + jolt, 66, page.soft, 600, mono);
    text(g, 'base/models/ir_rule.py:134', 600, mix(1190, mix(990, 856, squash), base) + jolt, 74, page.ink, 700, mono);
  });
  const n = Math.min(10, Math.floor((t - count) / .066 + 1e-6) + 1);
  if (n > 0) {
    const land = count + (n - 1) * .066;
    say(t, n + '×', n < 10 ? 1330 : 1190, 470, 420, night.ink, { weight: 700, spacing: -.05, s: 1 + .1 * (1 - out(t, land, land + .1)) });
  }
  say(t, 'One line,', 90, 330, 212, night.ink, { punch: press + .1 });
  say(t, 'one query,', 90, 560, 212, night.ink, { punch: press + .24 });
}

const DIGIT = { size: 436, step: 246, thin: 118 };
/** A number on wheels: every digit turns from one value to the other by its own time. */
function total(g, from, to, y, col, turnOf) {
  let x = 90;
  [...from].forEach((a, i) => {
    const b = to[i], digit = /\d/.test(a), w = digit ? DIGIT.step : DIGIT.thin, p = digit && a !== b ? turnOf(i) : 0;
    g.save(); g.beginPath(); g.rect(x - 20, y - 215, w + 40, 430); g.clip();
    const steps = (+b - +a + 10) % 10 + (a === b ? 0 : 10);
    if (!digit || !p) text(g, a, x + w / 2, y, DIGIT.size, col, 700, sans, 'center', 0);
    else {
      const place = p * steps, k = Math.floor(place);
      for (const n of [k, k + 1]) text(g, String((+a + n) % 10), x + w / 2, y + (n - place) * -430, DIGIT.size, col, 700, sans, 'center', 0);
    }
    g.restore(); x += w;
  });
}
const NUMBER = 590;
export function dryRun(t) {
  begin(t, { flat: page.ground });
  const lift = 1 - out(t, when(12, 4), when(12, 8)), pull = at(t, when(13, 12), when(14)) ** 2.2, slam = when(14);
  layer('saved', (g) => {
    text(g, 'S00007', 100, 130, 92, page.ink, 700); text(g, 'amount_total', 470, 134, 66, page.soft, 600, mono);
    const punch = 1 + .03 * knocks(t, [slam, when(14, 2), when(14, 4), when(14, 6)], 12) + .05 * at(t, when(14, 6), when(15)) ** 2;
    g.translate(960, NUMBER); g.scale(punch, punch); g.translate(-960, -NUMBER);
    total(g, '1,706.00', '1,706.00', NUMBER, page.ink);
  });
  if (t >= when(12, 4) && pull < 1) {
    const sheet = art('dry run', 2100, 1240, (g) => {
      box(g, 0, 0, 2100, 1240, 40, flood.ground);
      g.translate(90, 80);
      box(g, 96, 62, 400, 124, 20, flood.ink); text(g, 'Dry run', 296, 122, 88, flood.ground, 700, sans, 'center');
      const code = "write({'discount': 10})", typed = code.slice(0, Math.floor(clamp((t - when(12, 8)) / .036, 0, code.length)));
      const w = text(g, typed, 560, 126, 84, flood.ink, 700, mono);
      if (t < when(13) || t * 3 % 1 < .5) box(g, 566 + w, 76, 10, 96, 0, flood.ink);
      total(g, '1,706.00', '1,535.40', NUMBER, flood.ink, (i) => inOut(t, when(13) + i * .03, when(13, 5) + i * .045));
    }, 1.35, true);
    put(sheet, 960 - 300 * pull, 540 + 1250 * lift + 1700 * pull, { rz: -5 * lift + 24 * pull, shadow: .12 });
  }
  say(t, 'Nothing', 96, 930, 230, page.ink, { punch: slam });
  say(t, 'saved.', 930, 930, 230, page.ink, { punch: when(14, 4) });
}
