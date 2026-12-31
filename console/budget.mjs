import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const used = new Set();
function trace(key) {
  const item = manifest[key];
  if (used.has(item.file)) return;
  used.add(item.file);
  item.css?.forEach((file) => used.add(file));
  item.imports?.forEach(trace);
}
// Vite may inline the entry tags when the preview shares the whole Console.
const html = readFileSync('dist/index.html', 'utf8');
for (const [, file] of html.matchAll(/(?:href|src)="(?:[.]\/)?(assets\/[^"]+\.(?:css|js))"/g)) {
  const key = Object.keys(manifest).find((k) => manifest[k].file === file);
  if (key) trace(key);
  else used.add(file);
}
if (
  !Array.from(used).some((f) => f.endsWith('.js')) ||
  !Array.from(used).some((f) => f.endsWith('.css'))
)
  throw Error('Console entry assets missing');
const assets = Array.from(used)
  .filter((p) => p.startsWith('assets/'))
  .map((p) => 'dist/' + p);
const size = (p) => gzipSync(readFileSync(p)).length;
const js = assets.filter((p) => p.endsWith('.js')).reduce((sum, p) => sum + size(p), 0);
const shell = [
  ...assets,
  'dist/index.html',
  'dist/content.json',
  'dist/cities-cover.webp',
  'dist/manifest.webmanifest',
  'dist/favicon.svg',
  'dist/fonts/body.woff2',
  'dist/fonts/michroma.woff2',
  'dist/fonts/syncopate-700.woff2',
].reduce((sum, p) => sum + size(p), 0);
console.log({ js, shell });
if (js > 200000 || shell >= 250000) throw Error('Console transfer budget exceeded');
