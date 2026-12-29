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

  await page.waitForSelector('.orb[aria-label="CITIES"].on');
  await key('ArrowDown');
  await page.waitForSelector('.orb[aria-label="MRND"].on');
  await key('ArrowRight');
  // MRND opens on the case study. The fifth item links to the roster.
  for (let i = 0; i < 4; i++) await key('ArrowDown');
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
  await page.waitForSelector('.orb[aria-label="MRND"].on');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForSelector('.orb[aria-label="MRND"].on');
  await page.locator('.orb[aria-label="LIBRARY"]').click();
  await page.locator('.row').first().focus();
  await key('Enter');
  await page.waitForSelector('#panel.on canvas');
  await key('Enter');
  await page.waitForSelector('button:text("Pause")');
  await page.waitForFunction(() => {
    const cv = document.querySelector('canvas.liquid');
    if (!cv) return false;
    const pixels = cv.getContext('2d').getImageData(112, 112, 160, 160).data;
    return pixels.some((x, i) => i % 4 === 0 && x > 80);
  });
  await page.waitForSelector('.flow-label');
  await key('Escape');
  await key('4');
  await page.waitForSelector('.orb[aria-label="SHOP"].on');
  await page.waitForSelector('#mini[data-playing="true"]');
  await page.locator('#mute').click();
  assert.equal(await page.locator('#mute').getAttribute('aria-pressed'), 'true');
  await page.locator('#mute').click();
  await page.locator('#mini').click();
  await page.locator('#panel').getByText('Pause', { exact: true }).click();
  await key('Escape');
  await page.waitForSelector('#mini[data-playing="false"]');
  await key('5');
  await page.waitForSelector('.orb[aria-label="HQ"].on');
  assert.equal(await page.locator('#list .row').count(), 7);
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
  await page.locator('#gate').click();
  await page.waitForSelector('#ui.on');
  await page.locator('#list .row').nth(2).focus();
  await key('Enter');
  await page.locator('#panel').getByText('On', { exact: true }).click();
  await key('2');
  await page.waitForSelector('body.reduced .wlabel.on:text("MRND")');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await page.locator('#gate').click();
  await page.waitForSelector('body.reduced #ui.on');
  await page.locator('#list .row').filter({ hasText: 'Streaming links' }).focus();
  await key('Enter');
  await page.waitForSelector('#panel.on .catalogue');
  assert.equal(await page.locator('#p-kicker').innerText(), 'LIBRARY');
  await key('Escape');
  await key('4');
  await page.locator('#list .row').filter({ hasText: 'Drop alerts' }).focus();
  await key('Enter');
  assert.equal(
    await page.locator('#panel.on a').getAttribute('href'),
    'https://sanktuary.studio/welcome#join',
  );
  assert.equal(await page.locator('form').count(), 0);
  await key('Escape');
  const canRestore = await page.evaluate(() => {
    const ext = document.getElementById('gl').getContext('webgl2').getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    window.restoreGL = () => ext.restoreContext();
    return true;
  });
  if (canRestore) {
    await page.waitForSelector('#recover:visible');
    await page.evaluate(() => window.restoreGL());
    await page.waitForSelector('#recover', { state: 'hidden' });
    await key('3');
    await page.waitForSelector('.orb[aria-label="LIBRARY"].on');
  }
  assert.deepEqual(errors, []);
  console.log('Passed');
} finally {
  await browser.close();
  server.httpServer.close();
}
