import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 760 },
    reducedMotion: 'reduce',
  });
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(e.message);
  });
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  for (const theme of ['ice', 'mercury']) {
    await page.goto(server.resolvedUrls.local[0] + '?skip&theme=' + theme);
    await page.waitForSelector('#deck .row');
    await page.evaluate(() => document.fonts.ready);
    for (const [name, width, height] of [
      ['laptop', 1280, 760],
      ['phone', 390, 844],
      ['landscape', 844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      for (const [n, id] of [
        [1, 'cities'],
        [2, 'mrnd'],
        [3, 'library'],
        [4, 'shop'],
        [5, 'hq'],
        [6, 'system'],
      ]) {
        await page.keyboard.press(String(n));
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(390);
        if (name !== 'landscape' || n === 1)
          await page.screenshot({
            path: 'screens/' + name + '-' + theme + (n === 1 ? '' : '-' + id) + '.png',
          });
        if (name === 'phone') {
          const count = await page.locator('.row').count();
          for (let j = 0; j < count; j++) {
            const check = await page.evaluate(() => {
              const r = document.querySelector('.row.sel'),
                s = r.querySelector('.s'),
                list = document.getElementById('list');
              const box = s.getBoundingClientRect(),
                row = r.getBoundingClientRect(),
                l = list.getBoundingClientRect();
              return [
                box.right <= row.right && box.left >= row.left,
                box.height < 18,
                row.bottom <= l.bottom + 1 && row.top >= l.top - 1,
                l.bottom <= document.getElementById('bar').getBoundingClientRect().top,
                s.textContent,
              ];
            });
            if (check.includes(false)) errors.push(check);
            if (j + 1 < count) await page.keyboard.press('ArrowDown');
          }
        }
        if (name === 'phone')
          for (let back = 1; back < (await page.locator('.row').count()); back++)
            await page.keyboard.press('ArrowUp');
        await page.keyboard.press('ArrowLeft');
      }
      console.log(name, theme);
    }
  }
  console.log(errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
  server.httpServer.close();
}
