// Run examples in a separate Vite root. Never write to the owner's drop folder.
import { createServer } from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const root = fs.mkdtempSync('dist/fixtures-');
const slots = JSON.parse(fs.readFileSync('design/slots.json'));
fs.mkdirSync(root + '/design/drop', { recursive: true });
for (const file of ['tokens.json', 'runtime.ts'])
  fs.copyFileSync('design/' + file, root + '/design/' + file);
for (const slot of slots) {
  const target = root + '/' + slot.path;
  if (target.endsWith('.json')) {
    const value =
      slot.kind === 'copy'
        ? { s: 'Test', blurb: 'Test' }
        : slot.id === 'layout'
          ? { beads: 24 }
          : slot.id === 'motion'
            ? { repeat: 120 }
            : slot.id === 'colors'
              ? { ink: '#362278' }
              : { top: '#112233' };
    fs.writeFileSync(target, JSON.stringify(value));
  } else
    fs.copyFileSync(
      'design/drop-examples/' +
        {
          'icon-2d': 'icon-cities.svg',
          texture: 'panel.png',
          sound: 'sound-ok.wav',
          font: 'font-display.woff2',
        }[slot.kind],
      target,
    );
}
for (const file of fs.readdirSync('design/drop-examples'))
  fs.copyFileSync('design/drop-examples/' + file, root + '/design/drop/' + file);
fs.writeFileSync(root + '/index.html', '<!doctype html><body></body>');
const server = await createServer({ root, configFile: false, server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const failures = await page.evaluate(async (slots) => {
    const { tokens, drop, applyDesign, copyFor } = await import('/design/runtime.ts');
    applyDesign();
    const { colors, motion, layout, themes } = tokens;
    const ok = {
      colors: colors.ink === '#362278',
      motion: motion.repeat === 120,
      layout: layout.beads === 24,
      ice: themes.ice.top === '#112233',
      mercury: themes.mercury.top === '#112233',
    };
    const failures = [];
    for (const { id, kind } of slots) {
      if (kind === 'copy' ? !Object.keys(copyFor(id.slice(5))).length : !(ok[id] ?? drop[id]))
        failures.push(id);
    }
    const img = new Image();
    for (const id of ['panel', 'icon-cities']) {
      img.src = drop[id];
      await img.decode();
    }
    await document.fonts.load('16px Michroma');
    const ctx = new AudioContext();
    await ctx.decodeAudioData(await (await fetch(drop['sound-ok'])).arrayBuffer());
    await ctx.close();
    return failures;
  }, slots);
  assert.deepEqual(failures, []);
  console.log(slots.length + ' slots resolved with sample files');
} finally {
  await browser.close();
  await server.close();
}
