// Optional static export. Copy public metadata only. Audio stays on the OS.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
async function snapshot(path, select) {
  const response = await fetch('https://sanktuary.studio/api/public/' + path, {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error('Feed unavailable: ' + path);
  const data = select(await response.json());
  const file = 'dist/snapshot/api/public/' + path + '.json';
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}
const { releases } = await snapshot('directory', ({ people, posts, releases }) => ({
  people: people.map(({ displayName, username, links }) => ({ displayName, username, links })),
  posts: posts.slice(0, 1).map(({ title }) => ({ title })),
  releases: releases.map(({ title, slug }) => ({ title, slug })),
}));
for (const { slug } of releases) {
  if (!slug || !/^[a-z0-9_-]+$/i.test(slug)) continue;
  await snapshot('release/' + slug, ({ stores, tracks }) => ({
    stores,
    tracks: tracks.map(({ title, links }) => ({ title, links })),
  }));
}
await snapshot('library', ({ items }) => ({
  items: items
    .filter((i) => i.kind === 'Classic' && i.audio)
    .map(({ kind, title, station, by, audio, art, viz }) => ({
      kind,
      title,
      station,
      by,
      audio,
      art,
      viz,
    })),
}));
const html = await readFile('dist/index.html', 'utf8');
if (!html.includes('name="os-snapshot"'))
  await writeFile(
    'dist/index.html',
    html.replace('</head>', '<meta name="os-snapshot" content="1"></head>'),
  );
