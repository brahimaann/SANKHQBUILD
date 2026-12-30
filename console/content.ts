import { copyFor } from './design/runtime';
type Kind =
  'artists' | 'shortcut' | 'motion' | 'streams' | 'link' | 'radio' | 'theme' | 'sound' | 'about';
interface Item {
  t: string;
  s: string;
  kind: Kind;
  url?: string;
  body?: string;
  artists?: import('./feeds').Artist[];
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
            [
              'artists',
              'shortcut',
              'motion',
              'streams',
              'radio',
              'theme',
              'sound',
              'about',
              'link',
            ].includes(i.kind) &&
            (i.kind !== 'link' || i.url?.startsWith('https://')),
        ),
    )
  )
    throw Error('Invalid menu');
  for (const c of sections as Cat[]) {
    const copy = copyFor(c.id);
    if (typeof copy.blurb === 'string') c.blurb = copy.blurb;
    c.items.forEach((it, i) => {
      const update = copyFor(c.id + '-' + i);
      for (const key of ['t', 's', 'body'] as const)
        if (typeof update[key] === 'string') it[key] = update[key];
    });
  }
  return sections;
}
export const CATS = await load().catch((error) => {
  document.getElementById('gate')!.textContent = 'Menu unavailable. Reload to try again.';
  throw error;
});
