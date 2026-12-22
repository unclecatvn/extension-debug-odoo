// npm run film -- <name>: renders a film of docs/design/film/PLAN.md, frame by frame, to website/public/films/.
//   --preview          720p30, to the work folder only
//   --stills 1,2.5     only these pictures, to the work folder
//   --out <folder>     the work folder     --take <folder>   the recorded session (tools/record-intro.mjs)
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdir, writeFile, readFile, appendFile, copyFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';
import { BAR, START } from './film/tempo.js';

const NAMES = ['intro', 'view', 'security', 'rpc', 'perf', 'code', 'record'];
const root = fileURLToPath(new URL('..', import.meta.url));
const arg = (k) => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null;
const name = process.argv[2];
if (!NAMES.includes(name)) throw Error('Which film? ' + NAMES.join(', '));
const out = join(arg('--out') || join(tmpdir(), 'odoo-debug-films'), name), take = arg('--take') || join(root, 'store', 'intro-take');
const preview = process.argv.includes('--preview'), stills = arg('--stills')?.split(',').map(Number);
const fps = preview ? 30 : 60, width = preview || stills ? 1280 : 2560;
const h264 = join(out, 'picture.h264'), wav = join(out, 'sound.f32');
await mkdir(out, { recursive: true });

const RATE = 48000, FADE = .015 * RATE, EARLY = .005 * RATE;
const track = (file) => {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', join(root, 'tools/film', file + '.mp3'), '-ac', '2', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 28 });
  return new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length));
};
/** What a demo plays of the song, as 48 kHz stereo floats: `bars` of its music in order, and over them the sung lines of `voice`,
    [bar of the film, from, to] in bars of the song. Bars that follow each other in the song are not cut; where they do not, one
    gives way to the other in the 15 ms before the beat. It loops: the last bar runs into the first. */
function sound(bars, voice) {
  const bar = RATE * BAR, frames = Math.round(bars.length * bar), cut = new Float32Array(frames * 2);
  const lay = (song, at, from, length) => {
    for (let f = Math.round(-EARLY - FADE); f < length - EARLY; f++) {
      const gain = Math.sqrt(Math.min(1, (f + EARLY + FADE) / FADE, (length - EARLY - f) / FADE));
      for (const side of [0, 1]) cut[(at + f + frames) % frames * 2 + side] += gain * (song[(from + f) * 2 + side] ?? 0);
    }
  };
  const place = (b) => Math.round(START * RATE + b * bar), music = track('show-me-why-music'), sung = track('show-me-why-voice');
  for (let i = 0; i < bars.length;) {
    let n = 1;
    while (bars[i + n] === bars[i] + n) n++;
    lay(music, Math.round(i * bar), place(bars[i]), Math.round((i + n) * bar) - Math.round(i * bar));
    i += n;
  }
  for (const [at, from, to] of voice) lay(sung, Math.round(at * bar), place(from), Math.round((to - from) * bar));
  return Buffer.from(cut.buffer);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    if (path === '/stream' && req.method === 'POST' && req.headers.origin === origin) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      await appendFile(h264, Buffer.concat(chunks));
      return res.end();
    }
    const recorded = path.match(/^\/take\/(track\.json|\d+\.jpg)$/);
    if (!recorded && !/^\/(tools\/(film\.html|film\/[\w-]+\.js)|website\/(screenshots\/[\w-]+\.png|public\/icon\.svg)|src\/ui\/panel\.css)$/.test(path)) return res.writeHead(404).end();
    const data = await readFile(recorded ? join(take, recorded[1]) : join(root, path));
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] }).end(data);
  } catch (e) { console.error(e); res.writeHead(500).end(); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;

let browser, film;
try {
  browser = await puppeteer.launch({ pipe: true, protocolTimeout: 900000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling'] });
  const page = await browser.newPage();
  const failed = new Promise((_, reject) => page.on('pageerror', reject));
  failed.catch(() => {});
  page.on('console', (m) => console.log(m.text()));
  await page.goto(`${origin}/tools/film.html?film=${name}&w=${width}`);
  await Promise.race([failed, page.waitForFunction(() => window.ready, { timeout: 30000 })]);
  film = await page.evaluate(() => ({ duration: window.film.duration, poster: window.film.poster, bars: window.film.bars, voice: window.film.voice }));
  for (const t of stills ?? [film.poster]) {
    const data = await page.evaluate(async (t) => { await window.film.render(t); return document.querySelector('canvas').toDataURL('image/png').split(',')[1]; }, t);
    await writeFile(join(out, `still-${t}.png`), Buffer.from(data, 'base64'));
  }
  if (!stills) {
    await writeFile(h264, '');
    if (film.bars) await writeFile(wav, sound(film.bars, film.voice));
    await Promise.race([failed, page.evaluate(async (fps) => {
      const canvas = document.querySelector('canvas');
      const config = { codec: 'avc1.640034', width: canvas.width, height: canvas.height, framerate: fps, bitrate: canvas.width > 1920 ? 66000000 : 12000000, latencyMode: 'realtime', avc: { format: 'annexb' } };
      if (!(await VideoEncoder.isConfigSupported(config)).supported) throw Error('This Chrome build needs H.264 WebCodecs');
      let buffers = [], count = 0, failure;
      const encoder = new VideoEncoder({ output: (c) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); buffers.push(b); count++; }, error: (e) => { failure = e; } });
      encoder.configure(config);
      const n = Math.round(window.film.duration * fps);
      for (let i = 0; i < n; i++) {
        if (failure) throw failure;
        await window.film.render(i / fps);
        const frame = new VideoFrame(canvas, { timestamp: Math.round(1e6 * i / fps), duration: Math.round(1e6 / fps) });
        encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();
        if (encoder.encodeQueueSize > 3) await new Promise((r) => encoder.addEventListener('dequeue', r, { once: true }));
        if ((i + 1) % fps === 0 || i === n - 1) {
          await encoder.flush();
          if (!(await fetch('/stream', { method: 'POST', body: new Blob(buffers) })).ok) throw Error('Writing the picture failed');
          buffers = [];
        }
      }
      encoder.close();
      if (count !== n) throw Error(`The encoder dropped frames: ${count} of ${n}`);
    }, fps)]);
  }
} finally { await browser?.close(); server.close(); }

if (stills) console.log(`${stills.length} stills in ${out}`);
else {
  const ff = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  const master = join(out, preview ? 'preview.mp4' : 'master.mp4');
  // The intro plays the song whole; a demo, its own cut of it, quieter.
  const heard = film.bars ? ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', wav, '-af', 'volume=-1.5dB'] : ['-i', join(root, 'tools/film/show-me-why.mp3'), '-af', 'volume=1.8dB,apad=whole_dur=' + film.duration];
  ff('-r', String(fps), '-i', h264, ...heard, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', master);
  if (!preview) {
    const web = join(root, 'website', 'public', 'films');
    await mkdir(web, { recursive: true });
    ff('-i', master, '-vf', 'scale=1920:1080:flags=lanczos', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-c:a', 'copy', '-movflags', '+faststart', join(web, name + '.mp4'));
    ff('-i', join(out, `still-${film.poster}.png`), '-vf', 'scale=1920:1080:flags=lanczos', '-frames:v', '1', '-q:v', '3', join(web, name + '.jpg'));
    ff('-i', join(out, `still-${film.poster}.png`), '-vf', 'scale=640:360:flags=lanczos', '-frames:v', '1', '-q:v', '3', join(web, name + '-small.jpg'));
    if (name === 'intro') await copyFile(master, join(root, 'store', 'odoo-debug-intro.mp4')); // for the README's attachment
  }
  console.log(master);
}
