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
import { soundtrack } from './intro-sound.mjs';

const NAMES = ['intro', 'view', 'security', 'rpc', 'perf', 'code', 'record'];
const root = fileURLToPath(new URL('..', import.meta.url));
const arg = (k) => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null;
const name = process.argv[2];
if (!NAMES.includes(name)) throw Error('Which film? ' + NAMES.join(', '));
const out = join(arg('--out') || join(tmpdir(), 'odoo-debug-films'), name), take = arg('--take') || join(root, 'store', 'intro-take');
const preview = process.argv.includes('--preview'), stills = arg('--stills')?.split(',').map(Number);
const fps = preview ? 30 : 60, width = preview || stills ? 1280 : 2560;
const h264 = join(out, 'picture.h264'), wav = join(out, 'sound.wav');
await mkdir(out, { recursive: true });

/** The score's bars in the order the film asks for: 144 BPM, 80,000 frames a bar, 10 ms from one into the next.
    A demo loops: it has the live mix, without the storyboard's clicks, and its last bar runs into its first.
    hush: [from, to] seconds without a sound, 20 ms down into each and up out of it. */
function sound(bars, loop, hush = []) {
  const score = soundtrack(loop ? [] : undefined), rate = score.readUInt32LE(24), bar = rate * 5 / 3, fade = rate / 100;
  if (score.readUInt16LE(22) !== 2 || score.readUInt16LE(34) !== 16) throw Error('The score is not 16-bit stereo');
  const all = new Int16Array(score.buffer.slice(score.byteOffset + 44, score.byteOffset + score.length)), cut = new Float32Array(bars.length * bar * 2);
  bars.forEach((b, i) => {
    for (let j = 0; j < (bar + fade) * 2; j++) {
      const f = j >> 1, gain = Math.min(1, i || loop ? f / fade : 1, (bar + fade - f) / fade), to = i * bar * 2 + j;
      if (loop || to < cut.length) cut[to % cut.length] += gain * (all[b * bar * 2 + j] ?? 0);
    }
  });
  for (const [from, to] of hush) for (let f = Math.round((from - .02) * rate); f < Math.round((to + .02) * rate); f++) {
    const gain = Math.min(1, Math.max(0, (from * rate - f) / (rate / 50), (f - to * rate) / (rate / 50)));
    cut[f * 2] *= gain; cut[f * 2 + 1] *= gain;
  }
  const head = Buffer.from(score.subarray(0, 44)), data = Buffer.from(Int16Array.from(cut, (x) => Math.max(-32768, Math.min(32767, x))).buffer);
  head.writeUInt32LE(36 + data.length, 4); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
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
  film = await page.evaluate(() => ({ duration: window.film.duration, poster: window.film.poster, bars: window.film.bars, hush: window.film.hush }));
  for (const t of stills ?? [film.poster]) {
    const data = await page.evaluate(async (t) => { await window.film.render(t); return document.querySelector('canvas').toDataURL('image/png').split(',')[1]; }, t);
    await writeFile(join(out, `still-${t}.png`), Buffer.from(data, 'base64'));
  }
  if (!stills) {
    await writeFile(h264, '');
    if (film.bars) {
      if (Math.abs(film.bars.length * 5 / 3 - film.duration) > 1 / fps) throw Error(`${film.bars.length} bars are not ${film.duration} s`);
      await writeFile(wav, sound(film.bars, name !== 'intro', film.hush));
    }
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
  ff('-r', String(fps), '-i', h264, ...(film.bars ? ['-i', wav, '-af', `volume=${name === 'intro' ? -2.7 : -5.7}dB`, '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'copy', '-movflags', '+faststart', master);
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
