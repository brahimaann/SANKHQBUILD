import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { Listener } from './listen.ts';
const [input, out] = process.argv.slice(2);
const rate = 24000,
  fps = 60,
  N = 2048;
const pcm = spawnSync(
  'ffmpeg',
  ['-loglevel', 'error', '-i', input, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'],
  { maxBuffer: 256 * 1024 * 1024 },
);
if (pcm.status !== 0) throw Error(pcm.stderr?.toString() || 'ffmpeg is required');
const samples = new Float32Array(pcm.stdout.buffer, pcm.stdout.byteOffset, pcm.stdout.length / 4);
const re = new Float32Array(N),
  im = re.slice(),
  mag = new Float32Array(N / 2);
const hann = re.map((_, i) => 0.5 - 0.5 * Math.cos((i * 2 * Math.PI) / N));
const rev = Array.from(re, (_, i) =>
  parseInt(i.toString(2).padStart(11, '0').split('').reverse().join(''), 2),
);
const listener = new Listener(),
  frames = [];
for (let center = 0; center < samples.length; center += rate / fps) {
  let power = 0;
  for (let i = 0; i < N; i++) {
    const x = samples[center + i - N / 2] || 0;
    re[rev[i]] = x * hann[i];
    im[i] = 0;
    if (i >= N / 2 - 200 && i < N / 2 + 200) power += x * x;
  }
  for (let len = 2; len <= N; len *= 2) {
    const a = Math.cos((2 * Math.PI) / len),
      b = -Math.sin((2 * Math.PI) / len);
    for (let j = 0; j < N; j += len) {
      let c = 1,
        s = 0;
      for (let k = j; k < j + len / 2; k++) {
        const r = k + len / 2,
          x = c * re[r] - s * im[r],
          y = s * re[r] + c * im[r];
        re[r] = re[k] - x;
        im[r] = im[k] - y;
        re[k] += x;
        im[k] += y;
        const p = c * a - s * b;
        s = s * a + c * b;
        c = p;
      }
    }
  }
  for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(re[i], im[i]) / N;
  frames.push(
    listener
      .read(mag, rate / N, center / rate, Math.sqrt(power / 400), 1 / fps)
      .map((x) => +x.toFixed(3)),
  );
}
const hits = frames.map((f) => f[0] + 0.6 * f[1] + 0.25 * f[2]);
let lag = 30,
  best = 0,
  offset = 0;
for (let d = 21; d <= 54; d++) {
  let sum = 0;
  for (let i = d + 1; i < hits.length; i++)
    sum += hits[i] * (hits[i - d] + 0.5 * (hits[i - d - 1] + hits[i - d + 1]));
  if (sum > best) {
    best = sum;
    lag = d;
  }
}
best = 0;
for (let i = 0; i < lag; i++) {
  let sum = 0;
  for (let j = i; j < hits.length; j += lag) sum += hits[j];
  if (sum > best) {
    best = sum;
    offset = i / fps;
  }
}
const bpm = 3600 / lag,
  id = basename(input);
console.log(
  id,
  Math.round(bpm),
  [0, 1, 2, 3].map((i) => frames.filter((f) => f[i]).length),
);
writeFileSync(out, JSON.stringify({ id, bpm, offset, fps, frames }));
