export const origin = 'https://sanktuary.studio';
export type Upload = {
  kind: string;
  audio: string;
  title: string;
  station: string;
  by: string;
  art?: string;
};
type Entry = {
  title: string;
  slug: string;
  stores?: Record<string, string>;
  tracks?: { title: string; links: Record<string, string> }[];
};
type Directory = { posts: { title: string }[]; releases: Entry[] };
async function get<T>(path: string): Promise<T | null> {
  // The OS currently serves same-origin JSON. A static export can supply a snapshot.
  const base = location.origin === origin ? '' : './snapshot';
  if (base && !document.querySelector('meta[name="os-snapshot"]')) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(base + path + (base ? '.json' : ''), { signal: controller.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
export const directory = get<Directory>('/api/public/directory');
export async function uploads() {
  const data = await get<{ items: Upload[] }>('/api/public/library');
  return (
    data?.items?.filter(
      (i) => i.kind === 'Classic' && /^\/api\/public\/library\/[a-zA-Z0-9_-]+$/.test(i.audio),
    ) ?? []
  );
}
export async function catalogue(container: HTMLElement) {
  const releases = (await directory)?.releases ?? [];
  container.textContent = '';
  function anchor(title: string, url: string) {
    if (!url?.startsWith('https://')) return;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = title;
    container.append(a);
  }
  function row(title: string, links: Record<string, string> = {}) {
    const heading = document.createElement('h3');
    heading.textContent = title;
    container.append(heading);
    for (const [name, url] of Object.entries(links)) anchor(name, url);
  }
  if (!releases.length) {
    container.textContent = 'No releases listed here yet. ';
    anchor('Visit MRND', origin + '/welcome/mrnd');
    return;
  }
  for (const r of releases) {
    if (!r.slug) {
      row(r.title);
      continue;
    }
    const slug = encodeURIComponent(r.slug);
    const album = await get<Entry>('/api/public/release/' + slug);
    anchor(r.title, origin + '/release/' + slug);
    for (const [name, url] of Object.entries(album?.stores ?? {})) anchor(name, url);
    for (const track of album?.tracks ?? []) row(track.title, track.links);
  }
}
