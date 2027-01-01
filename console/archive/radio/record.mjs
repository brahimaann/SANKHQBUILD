import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { once } from 'node:events';
const dir = resolve(process.argv[2]);
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const p = await browser.newPage();
  p.on('pageerror', console.error);
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await p.goto(pathToFileURL(resolve(dir, 'Flow.html')).href);
  const songs = await p.evaluate(() => window.songs.map(({ name, start }) => ({ name, start })));
  const frame = async (i, t) =>
    Buffer.from(await p.evaluate(([i, t]) => window.capture(i, t), [i, t]), 'base64');
  for (const [i, { name, start }] of songs.entries()) {
    if (!process.argv.includes('--video')) {
      writeFileSync(resolve(dir, name + '.jpg'), await frame(i, start + 0.45));
      continue;
    }
    const rate = 24;
    const enc = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(rate),
        '-vcodec',
        'mjpeg',
        '-i',
        '-',
        '-ss',
        String(start),
        '-t',
        '20',
        '-i',
        resolve(dir, name + '.mp3'),
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-movflags',
        '+faststart',
        resolve(dir, name + '-flow.mp4'),
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    for (let n = 0; n < 20 * rate; n++) {
      if (!enc.stdin.write(await frame(i, start + n / rate))) await once(enc.stdin, 'drain');
      if (n % 120 === 0) console.log(name, n);
    }
    enc.stdin.end();
    if ((await once(enc, 'close'))[0]) throw Error('Encoding failed');
  }
} finally {
  await browser.close();
}
