import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const errors = [];
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await p.goto(pathToFileURL(resolve(process.argv[2], 'Flow.html')).href);
  for (let i = 0; i < 3; i++) {
    await p.locator('nav button').nth(i).click();
    await p.waitForFunction(
      () => !document.querySelector('audio').paused && document.querySelector('audio').readyState >= 2,
    );
    await p.evaluate(() => document.querySelector('audio').pause());
    const result = await p.evaluate((i) => {
      const { name, start } = window.songs[i];
      const out = [],
        seen = new Set();
      for (let k = 0; k <= 20; k += 2) {
        const image = window.capture(i, start + k);
        const mix = document.querySelector('canvas').dataset.mix;
        const weights = mix.split(',').map(Number);
        const strongest = weights.indexOf(Math.max(...weights));
        if (weights[strongest] > 0.8) seen.add(strongest);
        out.push({ mix, image: strongest === 2 && weights[2] > 0.95 ? image : null });
      }
      window.capture(i, start);
      return {
        name,
        seen: [...seen],
        mixes: out.map((x) => x.mix),
        replay: document.querySelector('canvas').dataset.mix,
        shot: out.find((x) => x.image)?.image,
      };
    }, i);
    console.log(result.name, result.seen, result.mixes.join(' '));
    assert.equal(result.seen.length, 3);
    assert.equal(result.replay, result.mixes[0]);
    if (result.shot)
      writeFileSync(
        resolve(process.argv[2], result.name + '-bloom.jpg'),
        Buffer.from(result.shot, 'base64'),
      );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
