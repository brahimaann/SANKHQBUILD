import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(e);
  });
  page.on('console', (e) => {
    if (e.type() === 'error') {
      console.error(e.text());
      errors.push(e.text());
    }
  });
  page.setDefaultTimeout(15000);
  if (process.argv.includes('--screens')) {
    const city = await browser.newPage();
    city.on('pageerror', (e) => errors.push(e));
    city.on('console', (e) => {
      if (e.type() === 'error') {
        console.error(e.text());
        errors.push(e.text());
      }
    });
    await city.addInitScript(() => {
      window.frameTime = 0;
      performance.now = () => window.frameTime;
    });
    await city.goto(server.resolvedUrls.local[0] + '?boot');
    await city.waitForFunction(() => document.querySelector('.orb'));
    await city.locator('#gate').click();
    for (const [name, width, height, ms] of [
      ['city', 960, 540, 900],
      ['city-phone', 390, 844, 1500],
      ['skyline', 960, 540, 2550],
    ]) {
      await city.setViewportSize({ width, height });
      await city.evaluate((t) => (window.frameTime = t), ms);
      await city.waitForTimeout(1200);
      await city.screenshot({ path: 'screens/' + name + '.png' });
    }
    await city.evaluate(() => (window.frameTime = 5400));
    await city.waitForSelector('#ui.on');
    await city.close();
  }

  await page.goto(server.resolvedUrls.local[0] + '?skip');
  await page.waitForSelector('#ui.on');
  await page.evaluate(() => document.fonts.ready);
  const key = (k) => page.keyboard.press(k);

  await key('ArrowDown');
  await page.waitForSelector('.orb[aria-label="HQ"].on');
  await key('ArrowRight');
  await key('Enter');
  await page.waitForSelector('#panel.on a[href]');
  await key('Escape');
  await key('ArrowLeft');
  await key('ArrowUp');
  if (process.argv.includes('--screens')) {
    for (const theme of ['ice', 'mercury']) {
      await page.goto(server.resolvedUrls.local[0] + '?skip&theme=' + theme);
      await page.waitForSelector('#ui.on');
      for (const [name, width, height] of [
        ['laptop', 960, 540],
        ['phone', 390, 844],
        ['landscape', 844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(1600);
        await page.screenshot({ path: 'screens/' + name + '-' + theme + '.png' });
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.move(70, 430);
  await page.mouse.down();
  await page.mouse.move(70, 285, { steps: 4 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await page.waitForSelector('.orb[aria-label="HQ"].on');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForSelector('.orb[aria-label="HQ"].on');
  await page.locator('.orb[aria-label="LIBRARY"]').click();
  await page.locator('.row').first().focus();
  await key('Enter');
  await page.waitForSelector('#panel.on canvas');
  await key('Enter');
  await page.waitForSelector('button:text("Pause")');
  await key('Enter');
  await key('Escape');
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator('#gate').click();
  await page.waitForSelector('#ui.on');
  await page.locator('.orb[aria-label="SYSTEM"]').click();
  await key('ArrowRight');
  await key('Enter');
  await page.locator('#panel').getByRole('button', { name: 'Mercury', exact: true }).click();
  await key('Escape');
  await page.reload();
  await page.waitForSelector('body.mercury');
  assert.deepEqual(errors, []);
  console.log('Passed');
} finally {
  await browser.close();
  server.httpServer.close();
}
