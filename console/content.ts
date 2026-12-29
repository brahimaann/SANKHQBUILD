type Kind = 'motion' | 'streams' | 'link' | 'radio' | 'theme' | 'sound' | 'about';
interface Item {
  t: string;
  s: string;
  kind: Kind;
  url?: string;
  body?: string;
}
interface Cat {
  id: string;
  label: string;
  blurb: string;
  items: Item[];
}

async function load(): Promise<Cat[]> {
  const response = await fetch('./content.json');
  if (!response.ok) throw Error('Menu unavailable');
  const { sections } = await response.json();
  if (
    !Array.isArray(sections) ||
    !sections.length ||
    !sections.every(
      (c) =>
        ['mrnd', 'hq', 'cities', 'library', 'shop', 'system'].includes(c.id) &&
        typeof c.label === 'string' &&
        typeof c.blurb === 'string' &&
        Array.isArray(c.items) &&
        c.items.length &&
        c.items.every(
          (i: Item) =>
            typeof i.t === 'string' &&
            typeof i.s === 'string' &&
            ['motion', 'streams', 'radio', 'theme', 'sound', 'about', 'link'].includes(i.kind) &&
            (i.kind !== 'link' || i.url?.startsWith('https://')),
        ),
    )
  )
    throw Error('Invalid menu');
  return sections;
}
export const CATS = await load().catch((error) => {
  document.getElementById('gate')!.textContent = 'Menu unavailable. Reload to try again.';
  throw error;
});
