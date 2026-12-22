// "Inside Job" • 30-bar storyboard / 39-bar live mix, 144 BPM. All instruments and foley
// are local synth voices. Pulse = 25 frames at 60 fps. The only clock outside the score is the UI.
const rate = 48000;
const step = 60 / 144 / 4;
const tau = 2 * Math.PI;
const { sin, cos, exp, tanh } = Math;
const freq = m => 440 * 2 ** ((m - 69) / 12);
const unit = x => Math.min(1, Math.max(0, x));

/**
 * Omit events for the original 50s storyboard. For the 65s take pass mouse-downs at absolute beats
 * (144 BPM) in 1440×810 viewport coordinates; [] keeps just the score and title sting.
 * @param {{ name: string, beat: number, x: number, y: number }[]} [events]
 */
export function soundtrack(events) {
  // Bar indices, starting at zero. The live cut adds nine composed bars, not slower playback.
  const [rpc, perf, code, build, finale] = events ? [15, 18, 24, 27, 31] : [12, 14, 18, 20, 22];
  const brand = finale + 6;
  const frames = Math.round((brand + 2) * 16 * step * rate);
  const buffer = () => new Float32Array(frames);
  const stereo = () => [buffer(), buffer()];
  let seed = 43124;
  const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648;
  const band = stereo(), kit = stereo(), fx = stereo(), room = buffer(), echo = buffer(), pump = buffer();
  // Write a voice into a pair of buses. The auxiliary sends feed a short plate and a tape echo.
  function play(bus, at, length, gain, pan, wet, wave, send = 0) {
    const start = Math.round(at * rate), n = Math.round(length * rate);
    const l = gain * Math.sqrt(1 - pan), r = gain * Math.sqrt(1 + pan);
    for (let j = 0, end = Math.min(n, frames - start); j < end; j++) {
      const i = j + start;
      const s = wave(j / rate, j / n) * Math.min(1, j / 18, (n - j) / 74);
      if (i < 0) continue;
      bus[0][i] += s * l; bus[1][i] += s * r;
      room[i] += s * gain * wet;
      echo[i] += s * gain * send;
    }
  }

  function resonator() {
    let b = 0, l = 0;
    return (x, f, q) => {
      const k = 2 * sin(Math.PI * f / rate);
      b += k * (x - l - q * b);
      l += b * k;
      return b;
    };
  }
  function grit(bus, at, hz, decay, volume, pan, wet = .3, damp = .56) {
    const b = resonator();
    play(bus, at, decay * 6, volume, pan, wet, t => b(rnd(), hz, damp) * exp(-t / decay));
  }
  function duck(at, amount) {
    const start = Math.round(at * rate);
    for (let j = -223; j < 11700; j++) {
      const i = start + j;
      if (i >= 0) pump[i] = Math.max(pump[i], amount * unit(1 + j / 223) * exp(-Math.max(0, j - 1530) / 2210));
    }
  }

  // Two skins and a short felt-beater click. The bass drum dies before the next bass pickup.
  function kick(at, v) {
    const b = resonator();
    play(kit, at, .42, .74 * v, 0, .04, t => {
      const f = tau * (52 * t + 1.52 * (1 - exp(-41 * t)) + .45 * (1 - exp(-520 * t)));
      const shell = sin(2.04 * f) * exp(-t * 35) * .26;
      const beater = (.35 * sin(4.33 * f) + .9 * b(rnd(), 2350, .7)) * exp(-t * 260);
      return tanh(1.93 * (sin(f) * exp(-12.7 * t) + shell + beater));
    });
    duck(at, v * .49);
  }
  function snare(at, v, clap = false) {
    const tune = 193 * (1 + .019 * rnd());
    const b = resonator(), w = resonator();
    play(kit, at, .34, .5 * v, -.06, .48, t => {
      const z = tau * (tune * t + .86 * (1 - exp(-t * 154)));
      const ring = 1.1 * sin(z) + .48 * sin(1.64 * z) + .24 * sin(2.33 * z);
      const n = rnd();
      const wire = (1.05 * b(n, 1470 + 1490 * exp(-34 * t), .65) + w(n, 5070, .89) * .41 + n * .19);
      return tanh(1.7 * (ring * exp(-t * 20) + wire * exp(-t * 18)));
    });
    if (clap) for (const p of [-.8, .73]) {
      for (const o of [-.015, -.007, .001, .013])
        grit(kit, at + o + .004 * rnd(), 1210 + 250 * rnd(), o > .01 ? .046 : .005, v * .128, p, .88, .42);
    }
  }
  function cymbal(at, v, decay, pan) {
    const a = resonator(), b = resonator();
    let last = 0;
    play(kit, at, 5 * decay, v, pan, .24, t => {
      const n = rnd();
      const x = n - last; last += x * .75;
      const ping = sin(25100 * t) * sin(11600 * t) * .26 * exp(-62 * t);
      return (.54 * x + a(n, 7240, .58) * .64 + b(n, 4150, .19) * .29 + ping) * exp(-t / decay);
    });
  }
  function tom(at, hz, v, pan) {
    grit(kit, at, 1600, .012, v * .157, pan);
    play(kit, at, .56, .435 * v, pan, .67, t => {
      const x = tau * (t * hz + .91 * (1 - exp(-t * 78)));
      return tanh(1.3 * sin(x) + .35 * sin(x * 1.52)) * exp(-t * 9.1);
    });
  }

  // Round wound bass, muted dead notes and pitched slides. The pick noise hits the fret just
  // before the note. Shift the plucking point toward the bridge on octaves.
  function bass(at, m, duration, v, slide = 0) {
    const hz = freq(m), bright = m > 42, len = duration + .046;
    grit(band, at - .003, bright ? 2550 : 1450, .009, bright ? .093 * v : .045 * v, 0, .14);
    play(band, at, len, .381 * v, 0, .035, t => {
      const x = tau * (hz * t + .104 * (1 - exp(-70 * t)) + hz * slide * Math.max(0, t - len + .117) ** 2);
      const thumb = sin(x) + .43 * sin(2 * x + .14) + .24 * sin(3.004 * x) - .1 * sin(4.01 * x);
      const edge = (sin(4 * x) + .8 * sin(6.013 * x) + .55 * sin(9.04 * x)) * (bright ? .54 : .24);
      const hit = edge * exp(-29 * t);
      return tanh(1.27 * (thumb + hit)) * unit(t * 280) * unit((len - t) * 19) * exp(-1.47 * t);
    });
  }

  // Clean rhythm guitar. The pickup and pick positions create two combs of missing partials.
  function chop(at, notes, length, v, pan) {
    const up = pan > 0;
    grit(band, at - .009, 3920, .013, v * .091, pan, .19);
    grit(band, at, 1510, .026, v * .095, pan, .24, .36);
    notes.forEach((note, idx) => {
      const w = tau * freq(note + rnd() * .047);
      const phase = rnd();
      const offset = (up ? notes.length - idx : idx) * (.005 + rnd() * .001);
      const pickup = .121 + .036 * rnd(), pick = .143 + .038 * rnd();
      const harmonics = Array.from({length: 12}, (_, i) => {
        const n = i + 1;
        return sin(n * Math.PI * pickup) * sin(n * Math.PI * pick) / (n ** .59);
      });
      play(band, at + offset, length, v * .159, pan, .57, t => {
        const p = w * t + .105 * (1 - exp(-87 * t)) + phase;
        const damp = exp(-2.55 * t);
        let g = 0, a = 1;
        for (let i = 0; i < harmonics.length; i++) {
          g += harmonics[i] * a * sin((i + 1) * p);
          a *= damp;
        }
        return tanh(1.45 * g) * exp(-4.8 * t) * unit(t * 461) * unit((length - t) / .038);
      }, .22);
    });
  }
  // A tremolo reed piano, warm underneath the dry front of the guitar.
  function keys(at, notes, length, v) {
    notes.forEach((note, i) => {
      const w = tau * freq(note);
      play(band, at + i * .008, length, .109 * v, .48 * cos(i * 2.1), .68, t => {
        const p = w * t;
        const reed = .6 * exp(-24 * t) + .27 * exp(-6 * t);
        const wobble = .83 + .17 * cos(t * 32);
        return tanh(1.43 * sin(p + reed * sin(2.01 * p)) + .44 * sin(p * 1.997))
          * wobble * exp(-1.68 * t) * unit((length - t) / .12) * unit(t * 350);
      }, .22);
    });
  }
  // One horn line written for three players. Shaped harmonic spectrum, independent scoops,
  // lip vibrato, chiff and falls. First trumpet carries the tune, bone doubles below.
  function brass(at, note, length, v, harmony, fall = false) {
    const players = [[note, -.24, 1.14], [note - 12, .24, .76], [harmony ?? note + .09, .55, .68]];
    for (const [m, pan, amp] of players) {
      const hz = freq(m + .043 * rnd()), attack = .026 + .009 * rnd();
      const delay = .008 + .009 * rnd(), vibrato = rnd() * Math.PI;
      const w = tau * hz, growl = resonator(), bell = resonator();
      let phase = rnd() * .05, ring = 0;
      play(band, at + delay, length + .063, .156 * v * amp, pan, .61, t => {
        const env = unit(t / attack) * unit((length + .063 - t) / .073);
        const shape = .66 + .34 * exp(-9 * Math.abs(t - .052));
        const dip = fall ? .44 * unit((t - length + .073) / .139) ** 2 : 0;
        const bend = 1 - .145 * exp(-70 * t) + .006 * sin(34 * t + vibrato) * unit(4 * t) - dip;
        phase += w * (bend + .006 * rnd()) / rate;
        // Geometric harmonic stack: transient air pressure opens more upper partials.
        const a = .44 + .418 * shape * env - (m < 57 ? .067 : 0);
        const pressure = sin(phase) * Math.sqrt(1 - a * a) / (1 - 2 * a * cos(phase) + a * a);
        const edge = .21 * growl(rnd(), 2350, .68) * (.18 + exp(-24 * t));
        const body = pressure * 1.12 + .21 * sin(phase) + .43 * bell(pressure, 1400, .7);
        ring += .54 * (tanh(body * 1.29) - ring);
        return (ring + edge) * env * shape;
      }, .27);
    }
  }
  // Answer the horns with a breathy, high whistle: a recognisable second voice.
  function whistle(at, m, len, v) {
    const hz = freq(m), air = resonator();
    play(band, at, len + .077, .121 * v, -.27, .89, t => {
      const x = tau * hz * (t + .003 * exp(-t * 47)) + .67 * sin(32 * t) * unit(t * 7);
      const s = sin(x) + .173 * sin(2 * x) + .046 * sin(3 * x) + air(rnd(), hz * 2, .25) * .265;
      return s * unit(t * 51) * unit((len + .077 - t) * 13) * exp(-1.23 * t);
    }, .82);
  }

  // Bow section. Separate vibrato phases and different releases for swells and staccato.
  function bows(at, notes, len, v, reverse = false) {
    for (const m of notes) for (const pan of [-.8,.78]) {
      const hz = freq(m + pan * .079 + rnd() * .046);
      let phase = rnd(), body = 0, bow = 0;
      const rateVib = 30 + 4 * rnd(), offset = 3 * rnd();
      play(band, at + .008 * rnd(), len, .066 * v, pan, .82, (t,u) => {
        phase += hz / rate * (1 + .005 * sin(rateVib * t + offset));
        if (phase > 1) phase--;
        const env = reverse ? u * u * unit(32 * (1-u)) : unit(t * 19) * unit((len - t) / (len > 1.62 ? .97 : .085)) * (.72 + .28 * exp(-4 * t));
        const edge = .26 + .31 * env;
        bow += edge * (phase * 2 - 1 + .18 * rnd() - bow);
        body += edge * (bow - body);
        return body * env;
      }, .17);
    }
  }

  // Bar score. The rhythm section leans into 16ths, the snare sits behind the beat.
  // Jazz voicings, from the 3rd or 7th; the bass is left to supply the roots.
  const D = [38, 53, 60, 64, 69], G = [31, 53, 59, 64, 69];
  const Bb = [34, 53, 57, 62, 65], A = [33, 55, 61, 64, 72];
  const F = [29, 53, 57, 60, 67], Am = [33, 55, 60, 64, 71];
  const time = (bar, s = 0) => (bar * 16 + s) * step;
  const swung = (bar, s) => time(bar, s) + (s % 2 ? .009 : 0) + .0024 * rnd();
  function rhythm(bar, chord, variant = 0, lift = 0, limit = 16, v = 1) {
    const [low, ...voicing] = chord;
    const notes = voicing.map(n => n + lift);
    const root = low + lift;
    const kicks = [[0, 3, 6, 10, 14], [0, 2, 7, 9, 10], [0, 6, 8, 11, 14], [0, 3, 7, 10, 13]][variant];
    for (const s of kicks) if (s < limit) kick(swung(bar, s), (s === 0 ? 1 : s === 9 ? .57 : .86) * v);
    // Ease the second backbeat slightly behind the bass in the live cut.
    for (const s of [4, 12]) if (s < limit) snare(time(bar, s) + (events && s === 12 ? .017 : .011), v, true);
    for (const s of [[7, 9, 15], [3, 6, 11, 14, 15], [3, 7, 10], [2, 8, 9, 15]][variant]) {
      if (s < limit) snare(swung(bar, s) + .003, (.16 + .049 * rnd()) * v);
    }
    for (let s = 0; s < limit; s++) {
      const open = s === 6 || (s === 14 && variant % 2);
      if (s % 2 && rnd() > .32) continue;
      const vol = (open ? .094 : s % 2 ? .033 : s % 4 ? .081 : .065) * (1 + .11 * rnd());
      cymbal(swung(bar, s) - .005, vol * v, open ? .094 : s % 2 ? .013 : .026, -.36 + .083 * rnd());
      if (bar >= 14 && bar % 2 === 0) grit(kit, swung(bar, s), 5290, .026, .036 * v, .75);
    }
    const riffs = [
      [[0,0,2.4],[3,0,1.8],[6,12,1.3],[8,10,.6],[9,7,.6],[10,0,2.3],[14,12,1],[15,10,.7]],
      [[0,0,1.6],[2,0,1.7],[5,12,.6],[7,10,1.5],[9,7,.78],[10,0,2.7],[13,7,.75],[14,10,1.36]],
      [[0,0,3],[5,7,.7],[6,12,1.5],[8,0,2.6],[11,7,1.2],[13,9,.7],[14,12,1.6]],
      [[0,0,2.5],[3,12,1.8],[6,7,.74],[7,0,2],[10,12,1.5],[13,7,.75],[14,0,1.4]]
    ];
    for (const [s, n, len] of riffs[variant]) if (s < limit) {
      const note = n === 10 && (chord === Bb || chord === F) ? 9 : n;
      bass(swung(bar, s) + .011, root + note, Math.min(len, limit - s) * step, v * (n ? .79 : 1), s === 10 && n === 0 ? -1.4 : 0);
    }
    const chanks = [[2,5,7,11,14],[1,5,6,9,13],[2,6,9,11,15],[2,5,8,11,14]][variant];
    for (const s of chanks) if (s < limit) {
      const t = swung(bar, s);
      const vel = v * (s % 2 ? .68 : 1.04);
      const voicing = notes.slice(1).concat(notes[0] + 24);
      chop(t, voicing, s % 2 ? .052 : .144, vel, s % 2 ? -.63 : .62);
      if (s % 2 === 0) chop(t + .027, voicing.slice(1), .11, vel * .53, -.68);
    }
    if (limit > 4) keys(time(bar), notes, Math.min(limit * step, .96), v * .58);
  }
  function crash(bar, power = 1) {
    cymbal(time(bar), .104 * power, .44, .47);
    cymbal(time(bar) + .008, .083 * power, .51, -.58);
  }
  function fill(bar, from = 12, v = 1) {
    const pattern = [[0,1],[.5,.44],[1,.74],[2,.98],[2.5,.5],[3,.92]];
    for (const [x, a] of pattern) {
      const at = time(bar, from + x);
      if (x < 1.5) snare(at, a * v);
      else tom(at, x === 3 ? 93 : 138, a * v, x === 3 ? .49 : -.25);
    }
  }
  // D F G A C A / G E D: tightly articulated call followed by a long fall.
  const hook = [
    [[0, 62, 2.35, 57], [3, 65, 1.71, 60], [6, 67, 1.2, 62], [7.5, 69, 2.14, 65], [10, 72, 2.96, 69], [14, 69, 1.14, 65]],
    [[0, 67, 2.8, 59], [3, 64, 1.41, 59], [5, 62, 4.1, 59, true]],
    [[0, 65, 1.8, 62], [2, 69, 1.4, 65], [5, 72, 2.9, 69], [9, 74, 4.2, 69], [14, 72, 1, 69]],
    [[0, 73, 2.6, 67], [3, 69, 2.6, 64], [6, 64, 1.8, 61], [8, 67, 3, 61, true]]
  ];
  function phrase(bar, part, lift = 0, volume = 1) {
    for (const [s, n, len, h, fall] of hook[part])
      brass(time(bar, s) - .009, n + lift, len * step, volume * (s ? 1 : 1.12), h + lift, fall);
  }
  function reply(bar, notes, lift = 0) {
    for (const [s, n, len] of notes) whistle(time(bar, s), n + lift, len * step, 1);
  }

  // A spacious half-time response. Let the piano sustain while the rhythm section
  // plays around it instead of repeating a loud chorus under a held screen.
  function pocket(bar, chord, lift = 0) {
    const [root, ...notes] = chord.map(n => n + lift);
    const alt = bar % 2;
    keys(time(bar), notes, 1.53, .94);
    kick(time(bar), .91);
    bass(time(bar), root, .58, 1.05);
    snare(time(bar, 8) + .01, .77);
    for (const s of (alt ? [5, 10, 13] : [6, 11])) {
      const t = swung(bar, s);
      bass(t, root + (s < 8 ? 7 : s === 13 ? 0 : 12), .157, .81);
      if (s > 8) kick(t, .68);
    }
    for (const s of [2, 6, 10, 14]) cymbal(time(bar,s), .058, .054, -.3);
    for (const s of (alt ? [3, 7, 12] : [2, 5, 10, 14]))
      chop(swung(bar,s), notes.slice(1), .14, .77, s < 8 ? -.52 : .51);
  }

  // Cold open: a small, band-limited taste of the break, three dry count-ins and a pickup.
  for (const [s,n] of [[0,62],[3,65],[6,67],[9,69]]) brass(time(0,s),n,.143,.91);
  bows(time(1,5),[62,69,76],11 * step,1.3,true);
  keys(0, [50,57,60,64,65], 1.5, .98);
  kick(0, .91);
  bass(.01, 38, .43, 1.12, -2.3);
  for (const s of [0,3,6,9]) chop(time(0, s), [60,64,69,77], .105, .76, s % 2 ? .56 : -.55);
  for (const s of [2,6,10,14]) cymbal(time(0, s), .095, .048, .54);
  for (const s of [9,11,12,14,15]) snare(time(0, s), s === 12 ? .88 : .33);
  kick(time(1), 1);
  brass(time(1), 62, .27, 1.02, 57, true);
  bass(time(1), 38, .34, 1);
  for (const s of [4,6,8]) {
    grit(kit, time(1,s), 1440, .02, .29, s / 8 - .7);
    cymbal(time(1,s), .121, .035, .2);
    chop(time(1,s), [55,61,64,72], .093, .87, -.52);
  }
  fill(1, 10, 1);
  // Main title; the eighth-note answer overlaps the cut to the in-page inspector.
  crash(2); rhythm(2,D); phrase(2,0);
  rhythm(3,G,1); phrase(3,1);
  reply(3, [[9,79,2.45],[12,76,1.1],[14,74,2.4]]);
  // View: hand off the melody to the whistle and give the dry guitar room to play.
  rhythm(4,D,2,0,16,.9);
  rhythm(5,G,1,0,16,.92);
  reply(4, [[3,77,1.6],[6,79,1.4],[8,81,3.9],[13,79,1.2],[15,77,2.4]]);
  reply(5, [[3,76,1.7],[6,74,4.1]]);
  rhythm(6,Bb,2);
  keys(time(6, 6), [57,60,62,65,69], .82, .91);
  reply(6, [[0,74,3],[5,77,1.7],[8,81,1.1],[10,84,1.4],[12,81,2]]);
  rhythm(7,A,3,0,10);
  for (const [s,n] of [[0,69],[3,67],[6,64]]) brass(time(7,s), n, .17, .94, 61);
  tom(time(7, 8),128,.84,.41); tom(time(7, 9),96,.92,-.34);

  // Security: the break drops to half time; a big low unison against a mechanical tick.
  for (const [bar, chord] of [[8,D],[9,Bb],[10,F],[11,A]]) {
    const [root, ...notes] = chord;
    kick(time(bar), 1.15);
    bass(time(bar), root, .57, 1.23);
    keys(time(bar), notes, 1.5, .83);
    if (bar !== 10) {
      snare(time(bar, 8), 1.1, true);
      kick(time(bar, 11), .89);
      bass(time(bar, 11), root + 12, .17, .8);
    }
    for (let s = 0; s < (bar === 10 ? 11 : 16); s += 2) {
      cymbal(time(bar,s), s % 4 ? .086 : .046, s % 4 ? .031 : .019, -.43);
      grit(kit, time(bar,s), 3100, .007, .095, .5);
    }
    if (bar < 10) {
      bows(time(bar),[69,76],1.6,.85,true);
      for (const s of [0,6,11]) brass(time(bar, s), root + 24, .21, .72, root + 19, true);
    }
  }
  tom(time(10,6),151,.8,-.3); tom(time(10,8),106,1,.44);
  for (const s of [0,3,6]) chop(time(11, s), [61,64,69,79], .194, 1, s ? .52 : -.61);
  fill(11,12,events ? .72 : 1);
  if (events) {
    // Hold the simulated-rights result: Dm9 / G13 / A7, piano answering the whistle.
    pocket(12, D);
    pocket(13, G);
    pocket(14, A);
    reply(12, [[5,74,2.5],[8,77,3],[13,81,2]]);
    keys(time(13,6), [59,64,69,74], .88, .71);
    bows(time(14), [67,73,76], 1.54, .79, true);
  }
  // RPC half-phrase; Perf brings back the hook with a new answer.
  crash(rpc,.81); rhythm(rpc,D,3);
  if (events) {
    rhythm(rpc+1,G,2,0,16,.9);
    keys(time(rpc+1,6), [59,62,64,69], .83, .72);
  }
  rhythm(perf-1,Am,1,0,12);
  for (const s of [0,3,7,10]) brass(time(rpc,s), s === 7 ? 65 : 62, .117, .83, 57);
  reply(perf-1, [[0,76,1.2],[2,79,1.7],[5,81,4]]);
  fill(perf-1,12,.93);
  crash(perf); rhythm(perf,D); phrase(perf,0);
  rhythm(perf+1,G,1); phrase(perf+1,1);
  rhythm(perf+2,Bb,2); phrase(perf+2,2);
  rhythm(perf+3,A,3,0,12); phrase(perf+3,3);
  bows(time(perf+2),[69,74,77],1.56,.8);
  bows(time(perf+3),[67,73,76],1.13,.85);
  if (events) {
    // SQL close-up. Resolve the hook into a lower-register two-bar turnaround.
    pocket(22, D);
    pocket(23, A);
    for (const [s,n] of [[0,62],[3,65],[6,67]]) brass(time(22,s),n,.15,.64,57);
    keys(time(23,7), [55,61,64,69], .69, .71);
  }
  // Code: keys and typing only before a syncopated fill.
  keys(time(code), [57,60,64,67,72], 1.6, 1);
  for (const s of [0,3,6,10,14]) {
    bass(time(code, s), s === 6 ? 50 : 38, .152, .77);
    chop(time(code, s), [60,64,69,77], .12, .8, -.54);
  }
  for (const s of [0,3,6]) {
    keys(time(code+1, s), [53,59,64,69], .27, .85);
    bass(time(code+1,s),s === 3 ? 43 : 31,.165,.9);
    cymbal(time(code+1,s), .083, .04, .35);
  }
  kick(time(code+1,8), .88);
  if (events) {
    // Let the editor breathe before the dry-run result.
    pocket(26, F);
    keys(time(26,6), [57,60,67,72], .81, .6);
  }
  keys(time(build), [53,57,62,65,72], 1.24, .95);
  bass(time(build),34,.69,1);
  for (let s = 0; s < 11; s++) snare(time(build,s), (.11 + .038 * s) * (events ? .61 : 1));
  kick(time(build+1),1); bass(time(build+1),38,.57,1.07);
  for (let s = 0; s < 8; s++) {
    const p = time(build+1, s);
    snare(p,.27 + .066 * s);
    if (s % 2 === 0) tom(p, 80 + 12 * s, .71, -.71 + .18 * s);
  }
  for (const s of [0,3,6]) brass(time(build+1,s), 62 + s, .14, .85, 57);
  fill(build+1, 8, 1.07);

  bows(time(build+1),[62,66,69,72],1.64,1.54,true);
  if (events) {
    // Quiet G minor pickup under the field search, before the full-band return.
    pocket(29, D, 5);
    pocket(30, A, 5);
    keys(time(29,6), [58,62,65,69], .83, .72);
    bows(time(30), [66,69,74], 1.61, 1.06, true);
  }
  // The montage jumps up a fourth to G minor. A high countermelody and extra cymbal layer
  // broaden the final pass. The last fall makes room for a two-note brand signature.
  for (let p = 0; p < 4; p++) {
    crash(finale + p, (p % 2 ? .57 : 1.13) * (events ? .57 : 1));
    rhythm(finale + p, [D,G,Bb,A][p], p, 5, p === 3 ? 12 : 16, events ? .96 : 1.06);
    phrase(finale + p, p, 5, events ? .91 : 1.08);
    const high = [[70,77,81],[70,76,81],[70,74,79],[69,72,78]][p];
    bows(time(finale+p), high, .85, 1.18);
    bows(time(finale+p, 8), high, p === 3 ? .36 : .68, 1.04);
    for (let k = 0; k < 16; k+=2) {
      cymbal(time(finale+p, k) + .006,.031,.112,.42);
    }
  }
  reply(finale+1, [[9,79,2.1],[12,76,1.35],[14,74,2.1]],5);
  reply(finale+3, [[0,76,1.2],[2,79,1.8],[5,81,3]],5);
  fill(finale+3);
  crash(finale+4); rhythm(finale+4,D,0,5,16,1.07);
  for (const [s,n] of [[0,67],[3,70],[6,72],[9,74],[12,77],[14,79]]) {
    brass(time(finale+4, s),n,.139,1.07,n-7);
  }
  rhythm(finale+5,A,3,5,10,1.07);
  for (const [s,n] of [[0,78],[3,74],[6,69]]) brass(time(finale+5, s),n,.163,1.11,n-5);
  fill(finale+5,9,.98);
  bows(time(finale+5),[66,69,74,78],1.61,1.4,true);
  kick(time(brand), 1.19); crash(brand);
  bass(time(brand),31,1.19,1.11);
  keys(time(brand),[55,59,62,64,69],3.14,1.04);
  for (const [s,n,h] of [[0,67,59],[3,74,62],[6,79,71]]) {
    brass(time(brand,s),n,s === 6 ? .58 : .21,1.04,h);
    chop(time(brand,s),[59,62,64,69],.282,1,s === 3 ? .54 : -.59);
  }
  bows(time(brand,6),[67,71,74,81],2.14,.83);
  snare(time(brand,6),1,true);
  kick(time(brand,6),1.11);
  reply(brand, [[9,86,1.37],[11,83,1.45],[14,79,4.57]]);

  // Picture track. The same switch hit opens the developer toggle, the panel and the dry run.
  function click(at, v = 1, pan = 0, pitchOffset = 0) {
    const pitch = 1 + .1 * rnd() + pitchOffset;
    for (const [delay,hz,decay,vol] of [[0,3100,.004,.29],[.002,1060,.016,.39],[.042,4700,.006,.17]]) {
      grit(fx, at + delay, hz * pitch, decay, v * vol, pan, .32, .28);
    }
    play(fx, at, .064, .163 * v, pan, .22, t => sin(tau * (353 + 300 * exp(-82 * t)) * t) * exp(-88 * t));
  }
  function bell(at, m, v, pan = .1) {
    const w = freq(m) * tau;
    play(fx, at, 1.1, v * .15, pan, 1, t => {
      const a = sin(t * w) + .28 * sin(2.008 * t * w) + .21 * sin(3.97 * t * w) * exp(-18 * t);
      return a * exp(-5.8 * t) * unit(685 * t);
    }, .46);
  }
  function sweep(at, len, v, reverse = false) {
    for (const p of [-.79,.79]) {
      const a = resonator(), b = resonator();
      play(fx, at - len * .7, len, v, p, .6, (_, u) => {
        const x = reverse ? 1 - u : u;
        const env = unit(x / .67) ** 2 * unit((1 - x) / .33) ** 2;
        const f = 130 * (23 ** x);
        return (a(rnd(), f, .49) + b(rnd(), 3.2 * f, .56) * .57) * env * (1 + p * (u * 2 - 1));
      });
    }
  }
  function slam(at, midi, v) {
    const hz = freq(midi);
    grit(fx, at, 484, .165, .295 * v, 0, 1.47, .28);
    grit(fx, at, 2600, .041, .134 * v, 0, 1.15);
    play(fx, at, 1.5, .41 * v, 0, .15, t => {
      const x = tau * (hz * t + 1.9 * (1 - exp(-42 * t)));
      return tanh(1.44 * sin(x) + .26 * sin(2.02 * x)) * exp(-2.9 * t);
    });
  }
  // Variable-speed turntable gestures: stuttered rewind before the rollback, brake before Code.
  function scratch(at, len, v, reverse) {
    let pos = 0;
    const ring = resonator();
    play(fx, at, len, v, -.13, .37, (t,u) => {
      const speed = reverse ? .3 + 2.3 * u ** 2 : (1 - u) ** 1.6;
      pos += speed * tau * 423 / rate;
      const gr = tanh(sin(pos * .41) * 3 + 1.23 * sin(2.21 * pos) + .41 * rnd());
      const x = ring(gr, 450 + 880 * speed, .29);
      return unit(15 * u) * unit(14 * (1 - u)) * (x * .57 + gr * .44);
    });
  }
  function storyboard() {
    click(time(0,4),1.34,.16);
    bell(time(0,4),74,.72);
    scratch(time(0,11),.34,.18,true);
    sweep(time(1),.54,.225);
    sweep(time(2),.79,.35);
    slam(time(2),26,.85);
    click(time(3,4),1.2,.39);
    sweep(time(3,4),.35,.17);
    click(time(4,12),1.08,-.31);
    sweep(time(5,8),.46,.25);
    for (const s of [0,3,6]) click(time(7,s),.85,s / 5 - .6);
    // Access denied: two muted low buzzes; a brighter major-sixth release when the trial passes.
    sweep(time(8),.38,.19); slam(time(8),26,1.16);
    for (const s of [0,2]) {
      play(fx,time(8,s),.16,.23,.1,.45,t => {
        const x = tau * t * (s ? 146.83 : 174.61);
        return tanh(2.1 * sin(x) + .67 * sin(3.03 * x)) * unit((.16 - t) * 19);
      });
    }
    click(time(9,8),1.12,.3);
    click(time(10,12),1.51,.33);
    bell(time(11),76,1.08,-.35); bell(time(11,1.25),85,.98,.35);
    sweep(time(12),.65,.23); click(time(12,12),1.19);
    click(time(13,12),1.31,.28);
    slam(time(14),26,.91);
    for (let j = 0; j < 10; j++) {
      const at = time(15) + j * .066;
      click(at,.74 - .028 * j,j * .14 - .66);
      grit(fx, at, 1220 + 182 * j, .022, .158, j * .13 - .62, .28, .16);
    }
    click(time(16),1.07); bell(time(16),81,.83);
    scratch(time(17,12),.411,.29,false);
    scratch(time(17,12),.135,.21,true);
    for (let j = 0; j < 15; j++) {
      click(time(18,8) + .081 * j + .023 * rnd(), .48 + .1 * rnd(), .32 * rnd());
    }
    click(time(19,8),1.35,-.33);
    bell(time(19,12),79,.92); bell(time(19,13),83,.91);
    scratch(time(20,12),.408,.22,true); sweep(time(21),.54,.24);
    slam(time(21),26,.75);
    sweep(time(22),.94,.42);
    for (let bar = 22; bar < 26; bar++) {
      if (bar % 2) sweep(time(bar),.32,.24,true);
      else sweep(time(bar),.27,.23);
      click(time(bar),1.07,bar % 2 ? .58 : -.58);
    }
    sweep(time(26),.59,.32); slam(time(26),31,.76);
    for (let j = 0; j < 9; j++) click(time(26,j * 1.54),.54,j * .16 - .61);
  }

  // Just two slow lens pushes. Leave screen holds and window switches quiet.
  function pass(at, duration, level) {
    for (const side of [-1, 1]) {
      const air = resonator(), body = resonator();
      play(fx, at - duration * .5, duration, level, side * .7, .42, (_, u) => {
        const a = sin(Math.PI * u) ** 2;
        const f = 340 + 860 * a * (1.5 - u);
        return a * (air(rnd(), 2.4 * f, .86) * .58 + body(rnd(), f * .57, .56));
      });
    }
  }
  function typing(start, end, count, pan) {
    // Accents for groups of keystrokes, not a machine-gun hit for every character.
    for (let i = 0; i < count; i++) {
      const t = start + (end - start) * (i + .18 * rnd()) / (count - 1);
      const p = pan + .14 * rnd(), g = .095 + .023 * rnd();
      grit(fx, t, 1130 + 230 * rnd(), .014, g, p, .21, .27);
      grit(fx, t + .003, 3250 + 550 * rnd(), .006, g * .88, p, .15);
    }
  }
  function live(take) {
    const beat = 4 * step;
    const accents = new Set(['launch','customer','try','send','profile','run','total','full']);
    for (const {name, beat: pulse, x, y} of take) {
      const t = pulse * beat;
      const pan = .54 * (unit(x / 1440) - .5);
      click(t, accents.has(name) ? 1.08 : .85, pan, (.5 - unit(y / 810)) * .23);
      switch (name) {
        case 'customer': pass(t + 2.9 * beat, 1.6, .111); break;
        case 'people': typing(t + .24, t + .66, 4, pan); break;
        case 'try':
          bell(t + beat, 74, .63, -.26);
          bell(t + 1.3 * beat, 81, .54, .31);
          break;
        case 'profile': pass(t + 3.75 * beat, .97, .083); break;
        case 'editor': typing(t + .23, t + 5.9 * beat, 23, pan); break;
        case 'run':
          bell(t + beat, 77, .55, -.18);
          bell(t + 1.27 * beat, 81, .5, .22);
          break;
        case 'filter': typing(t + .19, t + 2.91 * beat, 12, pan); break;
      }
    }
  }
  if (events) live(events);
  else storyboard();
  // Both cuts resolve to the same signature.
  if (!events) { sweep(time(brand),.56,.29); slam(time(brand),31,.92); }
  bell(time(brand,6),83,.78,-.18); bell(time(brand,6.4),86,.74,.3);
  bell(time(brand,14),79,.61,.25);

  // Tape returns across the stereo field. Bandpass the first two bars like a sampled radio break.
  const taps = [new Float32Array(rate * step * 3), new Float32Array(rate * step * 4)];
  const tape = [0,0], hp = [0,0], lp = [0,0];
  for (let i = 0; i < frames; i++) {
    const t = i / rate;
    const radio = unit((time(2) - .03 - t) / .26);
    for (let p = 0; p < 2; p++) {
      const data = taps[p], k = i % data.length;
      tape[p] += .29 * (data[k] - tape[p]);
      data[k] = echo[i] + .29 * tape[1-p];
      const phrase = band[p][i] * (1 - pump[i]);
      const drums = tanh(1.31 * kit[p][i]) * .81;
      const mix = phrase + drums + tape[p] * .26;
      hp[p] += .046 * (mix - hp[p]); lp[p] += .39 * (mix - hp[p] - lp[p]);
      fx[p][i] += mix * (1 - .74 * radio) + .83 * radio * lp[p];
      room[i] += .173 * tape[p];
    }
  }
  return master(fx, room);
}

// Damped eight-line feedback delay network. A short, bright plate for the snare and horns.
function master([L, R], room) {
  const frames = L.length;
  const taps = [1021, 1229, 1471, 1657, 1789, 2111, 2311, 2417].map(n => new Float32Array(n));
  const wet = new Float32Array(8), ptr = new Int32Array(8);
  let rumble = 0, peak = 0;
  for (let i = 0; i < frames; i++) {
    rumble += .026 * (room[i] - rumble);
    const src = room[i] - rumble;
    let sum = 0;
    for (let j = 0; j < taps.length; j++) {
      wet[j] += .54 * (taps[j][ptr[j]] - wet[j]);
      sum += wet[j];
    }
    for (let j = 0; j < taps.length; j++) {
      taps[j][ptr[j]] = src + .761 * (sum * .25 - wet[j]);
      ptr[j] = (ptr[j] + 1) % taps[j].length;
    }
    const t = i / rate;
    const env = unit((frames / rate - t) / 1.17);
    L[i] = tanh(1.02 * (L[i] + .141 * (wet[0] + wet[2] - wet[3] - wet[6]))) * env;
    R[i] = tanh(1.02 * (R[i] + .141 * (wet[1] - wet[4] + wet[5] - wet[7]))) * env;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const wav = Buffer.alloc(44 + frames * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + frames * 4, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 4, 28); wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(frames * 4, 40);
  const gain = 28110 / peak; // about -14 LUFS after the -2.7 dB encoder trim
  for (let i = 0; i < frames; i++) {
    wav.writeInt16LE(Math.round(L[i] * gain), 44 + i * 4);
    wav.writeInt16LE(Math.round(R[i] * gain), 46 + i * 4);
  }
  return wav;
}
