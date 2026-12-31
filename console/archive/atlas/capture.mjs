import { regions } from './regions.mjs';
import { compare } from './compare.mjs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';
const content = JSON.parse(fs.readFileSync('public/content.json')).sections;
const check = process.argv.includes('--compare');
const root = check ? 'dist/verification' : 'public/atlas/shots';
const server = await preview({
  build: { outDir: process.env.ATLAS_DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
});
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const errors = [];
const bounds = {};
try {
  for (const [device, width, height] of [
    ['laptop', 960, 540],
    ['phone', 390, 844],
  ])
    for (const theme of ['ice', 'mercury']) {
      const dir = root + '/' + theme + '-' + device;
      fs.mkdirSync(dir, { recursive: true });
      const p = await browser.newPage({ viewport: { width, height }, hasTouch: device === 'phone' });
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      await p.addInitScript(() => {
        Element.prototype.animate = function () {
          return new Animation();
        };
      });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.addInitScript(() => {
        let n = 27;
        Math.random = () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
        let time = 0,
          queue = new Map(),
          id = 0;
        performance.now = () => time;
        window.requestAnimationFrame = (cb) => {
          queue.set(++id, cb);
          return id;
        };
        window.cancelAnimationFrame = (i) => queue.delete(i);
        window.advance = (ms) => {
          time += ms;
          const batch = queue;
          queue = new Map();
          for (const cb of batch.values()) cb(time);
        };
        Date.prototype.toLocaleTimeString = () => '10:24 AM';
      });
      async function open(flag) {
        await p.goto(server.resolvedUrls.local[0] + '?theme=' + theme + '&' + flag);
        await p.addStyleTag({
          content:
            '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}',
        });
        await p.evaluate(async () => {
          await document.fonts.ready;
          localStorage.setItem('skc-sound', 'false');
        });
        await p.waitForFunction(() => document.querySelector('.orb'), null, { polling: 100 });
      }
      const click = (selector) => p.evaluate((s) => document.querySelector(s).click(), selector);
      async function shot(id, dt = 0) {
        if (dt) await p.evaluate((t) => window.advance(t), dt);
        await p.evaluate(async () => {
          await document.fonts.ready;
        });
        if (!check && regions[id]) {
          const viewport = theme + '-' + device;
          bounds[viewport] ??= {};
          for (const [key, selector] of Object.entries(regions[id])) {
            const rect = await p
              .locator(selector)
              .first()
              .evaluateAll((nodes) => {
                const r = nodes[0]?.getBoundingClientRect();
                if (r?.width && r.height) return [r.left, r.top, r.width, r.height].map(Math.round);
              });
            if (rect) bounds[viewport][key] = rect;
            else console.warn('Missing', key, selector);
          }
        }
        const file = dir + '/' + id + '.jpg';
        await p.screenshot({ type: 'jpeg', quality: 84, path: file });
        if (check && !(await compare(p, file))) errors.push('Changed ' + file);
      }
      await open('boot');
      await shot('gate');
      await click('#gate');
      await shot('boot', 1150);
      await shot('rise', 1490);
      await shot('wordmark', 1730);
      await open('');
      await click('#gate');
      await shot('repeat', 300);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await open('skip');
      for (const [i, c] of content.entries()) {
        const choose = () => click('.orb:nth-child(' + (i + 1) + ')');
        await choose();
        await shot(c.id, 100);

        await p.keyboard.press('ArrowRight');
        await shot(c.id + '-list', 100);
        for (const [j, it] of c.items.entries()) {
          await p.evaluate((j) => document.querySelectorAll('#list .row')[j].click(), j);
          if (!(await p.locator('#panel.on').count())) throw Error(c.id + it.t);
          await shot(c.id + '-' + j, 100);
          if (it.kind === 'radio') {
            await click('#p-body button');
            await shot('playing', 200);
            await click('#p-close');
            await shot('mini', 200);
            await click('#mini');
            await click('#p-body button');
          }
          await click('#p-close');
        }
        console.log(dir, c.id);
      }
      await p.close();
    }
  if (!check) fs.writeFileSync('atlas/bounds.json', JSON.stringify(bounds, null, 2) + '\n');
  if (errors.length) throw Error(errors.join(', '));
  console.log(check ? 'Visual comparison passed' : 'Captured all states');
} finally {
  await browser.close();
  server.httpServer.close();
}
