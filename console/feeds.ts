export const origin = 'https://sanktuary.studio';
export type Upload = {
  kind: string;
  audio: string;
  title: string;
  station: string;
  by: string;
  art?: string;
};
type Directory = { posts: { title: string }[] };
async function get<T>(path: string): Promise<T | null> {
  if (location.origin !== origin) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(path, { signal: controller.signal });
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
