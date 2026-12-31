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
export async function published(signal?:AbortSignal):Promise<Upload[]> {
  const res=await fetch('/api/public/songs',{signal,cache:'no-store'});
  if(!res.ok) throw Error('Unavailable');
  if(!res.headers.get('content-type')?.includes('application/json'))return [];
  const {items}=await res.json();
  return Array.isArray(items)?items:[];
}
export async function uploads() {
  if(location.origin!==origin) return [];
  const [data,out] = await Promise.all([get<{ items: Upload[] }>('/api/public/library'),published(AbortSignal.timeout(4500)).catch(()=>[])]);
  return [...out.filter(t=>t.audio), ...(data?.items?.filter(
      (i) => i.kind === 'Classic' && /^\/api\/public\/library\/[a-zA-Z0-9_-]+$/.test(i.audio),
    ) ?? []
  )];
}
