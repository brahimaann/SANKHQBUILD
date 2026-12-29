import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const root = resolve(process.argv[2] || '.');
const config = {
  root,
  configFile: false,
  base: './',
  build: { outDir: 'node_modules/.console-metrics', chunkSizeWarningLimit: 1000 },
};
await build({
  ...config,
  plugins: [
    {
      name: 'measure',
      transform(code, id) {
        if (id.endsWith('/main.ts')) return code + '\nwindow.metrics={renderer,model};';
      },
    },
  ],
});
const server = await preview({ ...config, preview: { host: '127.0.0.1' } });
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto(server.resolvedUrls.local[0] + '?skip');
  await p.waitForSelector('#ui.on');
  console.log(
    await p.evaluate(async () => {
      const { renderer, model } = window.metrics;
      const wait = () => new Promise((r) => requestAnimationFrame(r));
      const calls = [],
        memory = [];
      for (let i = 0; i < 6; i++) {
        model.catGo = model.cat = i;
        for (let j = 0; j < 10; j++) await wait();
        calls.push(renderer.info.render.calls);
      }
      const start = performance.now();
      for (let i = 0; i < 20; i++) {
        if (i % 4 === 0) model.cat = ++model.catGo % 6;
        await wait();
      }
      const fps = 20000 / (performance.now() - start);
      model.catGo = model.cat = 0;
      for (let i = 0; i < 25; i++) await wait();
      for (let i = 0; i < 10; i++) {
        model.theme = i % 2 ? 'ice' : 'mercury';
        await wait();
        await wait();
        memory.push({ ...renderer.info.memory });
      }
      return { calls, fps, memory };
    }),
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
