import fs from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1250, height: 830 } });
const errors = [];
page.on('pageerror', (err) => {
  errors.push(err.message);
  console.error(err);
});
page.setDefaultTimeout(45000);
try {
  await page.goto(server.resolvedUrls.local[0] + 'atlas.html#Screens');
  await page.waitForSelector('.loop-control');
  assert.equal(
    await page.locator('.loop-control').count(),
    JSON.parse(fs.readFileSync('atlas/cards.json', 'utf8')).filter((c) => c.tab === 'Screens').length,
  );
  const play = async (id) => {
    const box = page
      .locator('article')
      .filter({ has: page.locator('textarea[aria-label="screen-' + id + ' notes"]') });
    await box.locator('.loop-control').click();
    await box.locator('iframe.ready').waitFor();
    assert.equal(await page.locator('iframe').count(), 1);
    return box;
  };
  const box = await play('boot');
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'dist/boot-loop.png' });
  await box.locator('.shot button').click();
  await page.waitForSelector('dialog iframe.ready');
  await page.click('#close');
  assert.equal(await page.locator('iframe').count(), 0);
  console.log('Intro, zoom, stop passed');
  await page.selectOption('#device', 'phone');
  await page.selectOption('#theme', 'mercury');
  const menu = await play('mrnd');
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'dist/menu-loop.png' });
  await menu.locator('.loop-control').click();
  const panel = await play('cities-0');
  await panel.frameLocator('iframe').locator('#panel.on').waitFor();
  await panel.locator('.loop-control').click();
  assert.equal(await page.evaluate(() => localStorage.getItem('skc-section')), null);
  assert.deepEqual(errors, []);
  console.log('Phone wheel, panel and storage passed');
} finally {
  await browser.close();
  server.httpServer.close();
}
