import defaults from './tokens.json';
const paths = import.meta.glob('./drop/*.{png,jpg,jpeg,svg,mp3,wav,woff2}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const data = import.meta.glob('./drop/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, unknown>
>;
export const drop: Record<string, string> = {};
for (const [key, url] of Object.entries(paths))
  drop[key.slice(key.lastIndexOf('/') + 1, key.lastIndexOf('.'))] = url;
export function copyFor(id: string) {
  return data['./drop/copy-' + id + '.json'] ?? {};
}
export const tokens = structuredClone(defaults);
for (const [id, base] of Object.entries({
  colors: tokens.colors,
  layout: tokens.layout,
  motion: tokens.motion,
  ice: tokens.themes.ice,
  mercury: tokens.themes.mercury,
})) {
  const patch = data['./drop/' + id + '.json'] ?? {};
  for (const [key, val] of Object.entries(base)) {
    const next = patch[key];
    if (typeof val === 'string' && typeof next === 'string' && /^#[a-f0-9]{6}$/i.test(next))
      Reflect.set(base, key, next);
    if (key === 'beads' && !Number.isInteger(next)) continue;
    if (typeof val === 'number' && typeof next === 'number' && next > 0 && next <= 1000)
      Reflect.set(base, key, next);
  }
}
export function applyDesign() {
  const style = document.createElement('style');
  const { colors: c, radii, fonts } = tokens;
  let css = ':root{--ink:' + c.ink + ';--glow:' + c.glow + '}body.mercury{--ink:' + c.nightInk + '}';
  for (const [name, value] of Object.entries(c)) css += ':root{--sk-' + name + ':' + value + '}';
  const fontNames = { display: 'Michroma', wide: 'Syncopate', body: 'Jakarta' };
  for (const role of ['display', 'wide', 'body'] as const) {
    const file = drop['font-' + role],
      name = fontNames[role];
    if (file || fonts[role] !== name)
      css +=
        '@font-face{font-family:' +
        name +
        ';src:' +
        (file ? 'url("' + file + '")' : 'local("' + fonts[role] + '")') +
        ';font-weight:' +
        (role === 'body' ? '100 900' : role === 'wide' ? 700 : 400) +
        '}';
  }
  if (radii.lcd !== 18) css += '.lcd{border-radius:' + radii.lcd + 'px}';
  if (radii.bar !== 28) css += '#bar{border-radius:' + radii.bar + 'px}';
  if (tokens.glow !== 12) css += '#rail{box-shadow:0 0 ' + tokens.glow + 'px ' + c.glow + '}';
  if (tokens.blur) css += '#mark{filter:blur(' + tokens.blur + 'px)}';
  for (const [key, selector] of Object.entries({
    rail: '#rail',
    orb: '.orbs .orb',
    panel: '.lcd',
    bar: '#bar',
    menu: '#list',
    boot: '#mark',
    wordmark: '.wm,.mark-word',
  })) {
    if (!drop[key]) continue;
    css +=
      selector +
      '{background:url("' +
      drop[key] +
      '") center / ' +
      (['wordmark', 'boot', 'orb'].includes(key) ? 'contain' : 'cover') +
      ' no-repeat!important;' +
      (['wordmark', 'boot'].includes(key)
        ? 'color:transparent!important;text-shadow:none!important;'
        : '') +
      '}';
    if (key === 'boot') css += '#mark>*{visibility:hidden}';
  }
  if (drop.sky)
    css +=
      'body::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:1;background:url("' +
      drop.sky +
      '") center/cover;opacity:.32}';
  style.textContent = css;
  document.head.append(style);
}
