// Shots of docs/design/security-user (make.py first): today.html and mock.html?tab=security&state=… in headless Chrome
// (puppeteer from the repo's node_modules), 1440×900 and 1920×1080, light and dark, plus 420×800 (the narrow panel);
// shots/compare/: today beside the mock, the top of the window (header, bar, popover, the table's start).
// Run: node docs/design/security-user/shoot.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';

const HERE = new URL('./', import.meta.url);
const OUT = new URL('shots/', HERE);
const SIZES = [[1440, 900], [1920, 1080]];
const THEMES = ['light', 'dark'];
const TODAY = ['collapsed', 'open', 'compare', 'acting'];
const MOCK = ['collapsed', 'user', 'companies', 'compare', 'acting'];
const PAIRS = [['collapsed', 'collapsed'], ['open', 'user'], ['open', 'companies'], ['compare', 'compare'], ['acting', 'acting']];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const d of ['today', 'mock', 'compare']) await mkdir(new URL(`${d}/`, OUT), { recursive: true });
const browser = await puppeteer.launch({ pipe: true });
const page = await browser.newPage();

async function shot(file, state, w, h, theme, clipH = 0) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(`${new URL(`${file}.html`, HERE).href}?tab=security&state=${state}&theme=${theme}`);
  await sleep(400);
  await page.mouse.move(w - 4, h - 4);
  return page.screenshot(clipH ? { clip: { x: 0, y: 0, width: w, height: clipH } } : {});
}

for (const theme of THEMES) {
  for (const [w, h] of [...SIZES, [420, 800]]) {
    for (const s of TODAY) await writeFile(new URL(`today/${s}-${w}-${theme}.png`, OUT), await shot('today', s, w, h, theme));
    for (const s of MOCK) await writeFile(new URL(`mock/${s}-${w}-${theme}.png`, OUT), await shot('mock', s, w, h, theme));
  }
  // today beside the mock: the window's top, labelled
  for (const [w, h] of SIZES) {
    for (const [t, m] of PAIRS) {
      const clip = 600;
      const a = Buffer.from(await shot('today', t, w, h, theme, clip)).toString('base64');
      const b = Buffer.from(await shot('mock', m, w, h, theme, clip)).toString('base64');
      const bg = theme === 'dark' ? '#0c0c0e' : '#f4f4f5', fg = theme === 'dark' ? '#ececef' : '#18181b';
      await page.setViewport({ width: w * 2 + 24, height: clip + 40, deviceScaleFactor: 1 });
      await page.setContent(`<body style="margin:0;background:${bg};color:${fg};font:600 14px system-ui;display:flex;gap:24px">
        <figure style="margin:0"><figcaption style="height:40px;line-height:40px;padding-left:12px">Today · ${t}</figcaption><img src="data:image/png;base64,${a}"></figure>
        <figure style="margin:0"><figcaption style="height:40px;line-height:40px;padding-left:12px">Mock · ${m}</figcaption><img src="data:image/png;base64,${b}"></figure></body>`);
      await writeFile(new URL(`compare/${m}-${w}-${theme}.png`, OUT), await page.screenshot());
    }
  }
}
await browser.close();
console.log('shots written');
