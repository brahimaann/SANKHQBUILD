import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'],
});
const cards = JSON.parse(fs.readFileSync('atlas/cards.json', 'utf8'));
const errors = [];
try {
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const c of cards) {
    if (c.target)
      assert(
        cards.some((t) => t.id === c.target),
        c.target,
      );
    for (const f of c.files) assert(fs.existsSync(f), f);
  }
  for (const width of [1280, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: 'reduce',
      hasTouch: width === 390,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    p.setDefaultTimeout(60000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (msg) => {
      if (msg.type() === 'warning' && msg.text().includes('Error')) console.log(msg.text());
    });
    await p.goto(server.resolvedUrls.local[0] + 'atlas.html#Screens');
    await p.waitForSelector('article');
    await p.selectOption('#device', width === 390 ? 'phone' : 'laptop');
    await p.waitForTimeout(500);
    await p.screenshot({ path: 'dist/screens' + width + '.png' });
    await p.locator('summary').first().click();
    await p.locator('textarea').first().fill('Atlas note');
    await p.reload();
    assert.equal(await p.locator('textarea').first().inputValue(), 'Atlas note');
    await p.locator('input[type=file]').first().setInputFiles('design/drop-examples/icon-cities.svg');
    await p.locator('.overlay:visible').first().waitFor();
    await p.selectOption('#area', 'CITIES');
    await p.fill('#search', 'Heart of the Cities');
    // Both the section overview and the panel mention this title.
    assert.equal(await p.locator('article').count(), 2);
    await p.selectOption('#kind', 'Panel');
    await p.selectOption('#status', 'built');
    assert.equal(await p.locator('article').count(), 1);
    await p.click('#reset');
    for (const tab of ['Screens', 'Content', 'Functions', 'Planned', 'Design', 'Components']) {
      await p.getByRole('button', { name: tab, exact: true }).click();
      await p.waitForFunction(
        (n) => document.querySelectorAll('article').length === n,
        cards.filter((c) => c.tab === tab).length,
      );
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tab + width);
      if (tab === 'Functions') await p.locator('.sample button').first().click();
      if (tab === 'Planned' || tab === 'Design' || tab === 'Components') {
        await p.getByText('Copy AI build prompt', { exact: true }).first().click();
        await p.waitForFunction(async () =>
          (await navigator.clipboard.readText()).includes('smoke.mjs'),
        );
      }
    }
    await p.selectOption('#theme', 'mercury');
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForFunction(() => document.querySelector('[data-live]')?.width === 320);
    await p.waitForTimeout(950);
    await p.screenshot({ path: 'dist/design' + width + '.png' });
    for (const cv of await p.locator('[data-live]').all()) {
      await cv.scrollIntoViewIfNeeded();
      await p.waitForFunction(
        (c) => c.getContext('2d').getImageData(160, 100, 1, 1).data[3] > 0,
        await cv.elementHandle(),
      );
    }
    await p.selectOption('#kind', 'Interface');
    await p.fill('#search', 'Selection rail');
    const rail = p
      .locator('article')
      .filter({ has: p.getByRole('heading', { name: 'Selection rail', exact: true }) });
    await rail.waitFor();
    await p.waitForFunction(() => document.querySelector('.plate canvas')?.height === 38);
    const [kitFile] = await Promise.all([
      p.waitForEvent('download'),
      rail.getByText('Save kit', { exact: true }).click(),
    ]);
    const kit = JSON.parse(fs.readFileSync(await kitFile.path(), 'utf8'));
    assert.equal(kit.component.id, 'rail');
    assert(kit.reference.startsWith('data:image/png'));
    assert(kit.measurements['ice-phone']);
    await rail.getByText('View in scene').click();
    await p.click('#close');
    await p.getByRole('button', { name: 'Screens', exact: true }).click();
    await p.getByText('View components · 1', { exact: true }).first().click();
    await p.waitForSelector('#grid[data-view="Components"]');
    assert.equal(await p.locator('article').count(), 1);
    await p.click('#reset');
    await p.waitForSelector('[data-live]');
    for (const id of ['json', 'md']) {
      const [file] = await Promise.all([p.waitForEvent('download'), p.click('#' + id)]);
      const data = fs.readFileSync(await file.path(), 'utf8');
      assert(data.includes('Atlas note'));
      if (id === 'json') assert.equal(JSON.parse(data).cards.length, cards.length);
    }
    console.log('Passed', width);
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
