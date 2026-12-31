import { createServer } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'],
});
const errors = [];
try {
  const p = await browser.newPage({
    viewport: { width: 960, height: 540 },
    reducedMotion: 'no-preference',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let now = 0,
      queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (cb) => queue.push(cb);
    window.advance = () => {
      const batch = queue;
      queue = [];
      now += 1000 / 60;
      for (const cb of batch) cb(now);
    };
  });
  await p.goto(server.resolvedUrls.local[0] + '?skip');
  await p.waitForFunction(() => document.querySelector('#deck .row'), null, { polling: 100 });
  const result = await p.evaluate(async () => {
    const { camera, renderer, scene } = await import('/scene/sky.ts');
    const { spring, model, moveCat } = await import('/state.ts');
    await import('/main.ts');
    // Step simulation at 60 Hz. Only draw the frames sampled for call counts.
    const draw = renderer.render.bind(renderer);
    renderer.render = () => {};
    const step = (n) => {
      for (let i = 0; i < n; i++) window.advance();
    };
    const start = spring.position;
    step(1);
    const entry = camera.position.z;
    step(60);
    const settled = camera.position.z,
      x = camera.position.x;
    step(60);
    const drift = Math.abs(camera.position.x - x);
    moveCat(1);
    step(5);
    const bank = (Math.abs(camera.rotation.z) * 180) / Math.PI;
    step(60);
    model.focus = 'items';
    step(16);
    const dolly = camera.position.z;
    model.focus = 'cats';
    step(24);
    const calls = [],
      colors = [];
    model.reduced = true;
    for (let i = 0; i < 6; i++) {
      model.catGo = model.cat = i;
      step(5);
      draw(scene, camera);
      calls.push(renderer.info.render.calls);
      colors.push(document.querySelector('#ui').style.getPropertyValue('--signal'));
    }
    const still = camera.matrixWorld.clone();
    step(60);
    return {
      start,
      entry,
      settled,
      drift,
      bank,
      dolly,
      calls,
      colors,
      still: still.equals(camera.matrixWorld),
      pulse: document.querySelector('#rail b').getAnimations().length,
    };
  });
  console.log(result, errors);
  assert(result.entry > 11 && result.start === -1 && Math.abs(result.settled - 10) < 0.01);
  assert(result.drift > 0.005 && result.bank > 1 && result.bank < 5.5 && result.dolly < 9.6);
  assert(Math.max(...result.calls) < 40 && new Set(result.colors).size === 6);
  assert(result.still && !result.pulse);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
