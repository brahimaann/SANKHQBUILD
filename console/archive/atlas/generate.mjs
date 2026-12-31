import { organize } from './components.mjs';
import fs from 'node:fs';
import ts from 'typescript';
const read = (p) => fs.readFileSync(p, 'utf8');
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const { sections } = JSON.parse(read('public/content.json'));
const tokens = JSON.parse(read('design/tokens.json'));
const slots = [],
  cards = [];
const menu = [
  'scene/wheel.ts',
  'scene/layout.ts',
  'ui/menu.ts',
  'ui/preview.ts',
  'style.css',
  'energy.css',
];
const player = ['player.ts', 'audio.ts', 'radio/orb.ts', 'radio/listen.ts'];
function card(tab, id, title, description, files, meta = {}) {
  cards.push({
    tab,
    id,
    title,
    description,
    files,
    kind: tab.toLowerCase(),
    area: 'Global',
    status: 'built',
    ...meta,
  });
}
function slot(id, title, kind, files, value, format, description, area = 'Global', shot = 'cities') {
  const rule =
    {
      sound: 'Use an original, short cue with a soft tail. Match the other cues in level.',
      copy: 'Keep the existing voice and meaning. Use the listed text keys only. Verify wrapping on phone.',
      layout: 'Keep controls reachable on small screens. Test short landscape and portrait views.',
      font: 'Include a web embedding licence. Check every label at 390 px.',
      color: 'Keep text legible in both themes. Use hex for colors and a positive number for exposure.',
      texture: 'Use an original low-contrast texture that keeps foreground type legible.',
    }[kind] ||
    'Original work. Keep the silhouette clear at phone size. Preserve the Ice and Mercury contrast.';
  const obj = {
    id,
    title,
    kind,
    files,
    area,
    default: value,
    format,
    description,
    rule,
    shot,
    path: 'design/drop/' + id + '.' + format.split(' ')[0].split('/')[0],
    status: 'built',
  };
  slots.push(obj);
  card('Design', id, title, description, [...files, 'design/slots.json'], { ...obj, slot: true });
}
function screen(id, title, text, files, meta = {}) {
  card('Screens', 'screen-' + id, title, text, files, { shot: id, kind: 'Screen', ...meta });
}
for (const [id, title, desc] of [
  ['gate', 'Start gate', 'Unlocks the session with a tap or key.'],
  ['boot', 'First boot', 'Street-level flythrough of the procedural city.'],
  ['rise', 'Skyline', 'The camera climbs above the avenue.'],
  ['wordmark', 'Wordmark', 'The chrome title resolves over the menu.'],
  ['repeat', 'Return visit', 'Short intro after the first session.'],
])
  screen(id, title, desc, ['index.html', 'input.ts', 'scene/boot.ts', 'style.css', 'energy.css'], {
    key: 'skc-seen · ?boot / ?skip',
    kind: 'Boot',
  });
const shapes = {
  cities: 'Ringed skyline planet',
  mrnd: 'Equalizer disc',
  library: 'Pocket spectrum player',
  shop: 'Inset heart',
  hq: 'Portal cube',
  system: 'Lens gear',
};
for (const [index, c] of sections.entries()) {
  const area = c.label,
    key = 'sections[' + index + ']';
  const meta = { area, key };
  screen(c.id, area, c.blurb, menu, {
    ...meta,
    kind: 'Menu',
    link: c.items.map((it) => it.t).join(' · '),
  });
  screen(
    c.id + '-list',
    area + ' · Item selection',
    'Right enters the list. Up and down change the selection.',
    menu,
    { ...meta, kind: 'List', link: c.items.map((it) => it.url || it.kind).join(' · ') },
  );
  card('Content', 'section-' + c.id, area, c.blurb, ['public/content.json'], {
    ...meta,
    kind: 'Section',
  });
  slot(
    'icon-' + c.id,
    area + ' icon',
    'icon-2d',
    ['scene/icons.ts', 'scene/wheel.ts'],
    shapes[c.id],
    'svg/png · transparent 512 × 512',
    'Front of the chrome wheel, beside the section name.',
    area,
    c.id,
  );
  slot(
    'copy-' + c.id,
    area + ' introduction',
    'copy',
    ['content.ts', 'public/content.json'],
    { blurb: c.blurb },
    'json · blurb',
    'Bottom bar beneath the section heading.',
    area,
    c.id,
  );
  for (const [j, it] of c.items.entries()) {
    const id = c.id + '-' + j;
    const detail = {
      area,
      key: key + '.items[' + j + ']',
      status: it.todo ? 'placeholder' : 'built',
      issue: it.todo,
      link:
        it.url ||
        ({
          shortcut: 'LIBRARY → Streaming links',
          streams: '/api/public/directory',
          radio: '/api/public/library',
        }[it.kind] ??
          'Local panel'),
    };
    const files = [
      'DEEP-LINKS.md',
      'ui/panel.ts',
      'public/content.json',
      'style.css',
      'energy.css',
      ...(it.kind === 'radio' ? player : []),
    ];
    const desc = [
      it.s,
      it.body,
      ...(it.artists || []).map((a) => a.displayName + ' · ' + it.url + '#p-' + a.username),
    ]
      .filter(Boolean)
      .join(' ');
    screen(id, it.t, desc, files, { ...detail, kind: 'Panel' });
    card('Content', 'item-' + id, it.t, desc, files, { ...detail, kind: it.kind });
    const { t, s, body } = it;
    slot(
      'copy-' + id,
      it.t + ' copy',
      'copy',
      ['content.ts', 'public/content.json'],
      { t, s, body },
      'json · t, s, body',
      'Item name, summary and panel text in ' + area + '. Keep titles short.',
      area,
      id,
    );
  }
}
screen(
  'playing',
  'Renaissance Radio · Playing',
  'Playback controls with the current reactive visual.',
  ['ui/panel.ts', ...player],
  { area: 'LIBRARY', key: 'sections[2].items[0]', kind: 'Radio' },
);
screen('mini', 'Minimized radio', 'Music continues in the HUD while browsing.', player, {
  area: 'LIBRARY',
  key: 'sections[2].items[0]',
  kind: 'Radio',
});
for (const [id, title, shot, description] of [
  ['rail', 'Selection rail', 'cities', 'Horizontal light strip behind the active icon.'],
  ['orb', 'Progress orb', 'cities', 'Six progress buttons along the lower bar.'],
  ['panel', 'Panel glass', 'system-0', 'LCD background beneath panel text.'],
  ['bar', 'Description bar', 'cities', 'Glass footer under the wheel.'],
  ['menu', 'Item glass', 'cities-list', 'Text surface beside the selected section.'],
  ['wordmark', 'Sanktuary wordmark', 'wordmark', 'Wide title in the corner and boot sequence.'],
  ['sky', 'Sky overlay', 'mrnd', 'Full-screen atmospheric texture above the canvas at 32% opacity.'],
  ['boot', 'Intro stamp', 'wordmark', 'Graphic replacing the boot wordmark after the city.'],
]) {
  const glyph = ['orb', 'wordmark', 'boot'].includes(id);
  slot(
    id,
    title,
    glyph ? 'icon-2d' : 'texture',
    ['style.css', 'energy.css', 'design/runtime.ts', ...(id === 'boot' ? ['scene/boot.ts'] : [])],
    title,
    glyph
      ? 'svg/png · transparent ' + (id === 'orb' ? '128 × 128' : '1024 × 256')
      : 'png/jpg · ' + (id === 'rail' ? '1024 × 8' : '1024 × 1024'),
    description,
    'Global',
    shot,
  );
}
for (const key of ['colors', 'ice', 'mercury', 'layout', 'motion']) {
  const value = tokens[key] || tokens.themes[key];
  slot(
    key,
    {
      colors: 'Interface and bead colors',
      layout: 'Wheel geometry',
      motion: 'Spring and timing',
      ice: 'Ice environment',
      mercury: 'Mercury environment',
    }[key],
    ['layout', 'motion'].includes(key) ? 'layout' : 'color',
    [
      'design/tokens.json',
      ...({
        layout: ['scene/layout.ts', 'scene/beads.ts'],
        motion: ['scene/wheel.ts', 'input.ts'],
        colors: ['scene/beads.ts', 'style.css', 'energy.css'],
      }[key] || ['scene/sky.ts']),
    ],
    value,
    'json · matching keys only',
    key === 'motion'
      ? 'Spring coefficients and input timings in milliseconds.'
      : key === 'layout'
        ? 'Radius as a fraction of viewport height and bead count.'
        : 'Use six-digit hex. Preserve contrast against the chrome.',
  );
}
for (const [key, family] of Object.entries(tokens.fonts)) {
  slot(
    'font-' + key,
    family === 'Jakarta' ? 'Plus Jakarta Sans' : family,
    'font',
    ['style.css', 'energy.css', 'design/tokens.json'],
    family,
    'woff2 · Latin subset under 60 KB',
    key + ' typeface · SIL Open Font License 1.1. Keep labels legible at 390 px.',
  );
}
const sfx = Array.from(
  read('audio.ts')
    .split('export const originalSfx = {')[1]
    .split('\n};')[0]
    .matchAll(/^  (\w+)\(/gm),
  (m) => m[1],
);
for (const id of sfx) {
  const title =
    {
      tick: 'Passing tick',
      move: 'Item step',
      cat: 'Section settle',
      ok: 'Confirm',
      back: 'Back',
      boot: 'Boot swell',
    }[id] || id;
  slot(
    'sound-' + id,
    title,
    'sound',
    ['audio.ts'],
    id,
    'wav/mp3 · under 2 seconds',
    'Original synthesized cue for ' + title.toLowerCase() + '. Keep the attack gentle.',
  );
  card('Functions', 'cue-' + id, title, 'Play the synthesized default cue.', ['audio.ts'], {
    kind: 'Audio',
    sound: id,
    fn: 'originalSfx.' + id,
  });
}
write('design/slots.json', slots);

const systems = {
  'input.ts': [
    'Navigation',
    'Press arrows, 1–6, Enter or Escape. Drag, flick, scroll or use the directional pad. Hold an arrow for repeat.',
    'Test a physical gamepad and iPhone gestures.',
  ],
  'scene/wheel.ts': [
    'Spring and depth',
    'Flick twice. Rear icons disappear and the next section settles on the rail.',
    'The loop can read flat on laptops.',
  ],
  'scene/layout.ts': [
    'Viewport',
    'Rotate the phone. Compare portrait and landscape.',
    'CITIES may clip at small heights.',
  ],
  'scene/beads.ts': [
    'Beaded loop',
    'Spin the wheel to turn the smaller string in the opposite direction.',
  ],
  'scene/boot.ts': ['City sequence', 'Try ?boot and tap the start gate. Tap again to skip.'],
  'scene/sky.ts': ['Environment lighting', 'Switch Ice and Mercury in SYSTEM. Watch the reflections.'],
  'scene/background.ts': ['Atmosphere', 'Look for moving arcs, planets, sparkles and ribbons.'],
  'scene/icons.ts': ['Section meshes', 'Press 1 through 6 to inspect each silhouette.'],
  'main.ts': [
    'Rendering and recovery',
    'Use ?debug=1. Check draw counts, DPR and FPS. Switch tabs and return. Adaptive DPR steps from 2 to 1.5 to 1.25.',
    'Device frame rate needs verification.',
  ],
  'state.ts': [
    'Settings and motion',
    'Toggle reduced motion in SYSTEM. Reload and check the saved section, sound and theme.',
  ],
  'ui/menu.ts': [
    'Focus and announcements',
    'Tab into the section navigation. Listen for a settled announcement after 180 ms.',
    'Verify VoiceOver on device.',
  ],
  'ui/panel.ts': [
    'Panel controls',
    'Open any row. Tab through actions and use Escape to restore focus.',
  ],
  'content.ts': ['Menu data', 'Inspect content.json and the matching section keys.'],
  'design/runtime.ts': [
    'Design overrides',
    'Add a matching drop file, rebuild and check the destination.',
  ],
  'audio.ts': ['Audio buses', 'Press Mute, then toggle sound in SYSTEM. Switch apps and tap to resume.'],
  'player.ts': [
    'Persistent radio',
    'Play, minimize and switch sections. Check the lock screen.',
    'Real uploads and iOS checks pending.',
  ],
  'radio/listen.ts': [
    'Event listening',
    'Use a track with analysis data. Watch attacks, brightness and beat phase.',
  ],
  'radio/orb.ts': [
    'Radio drawing',
    'Use ?mode=1 through 3 or ?offset=30. Minimize to see the small visual.',
    'Sand is the planned replacement.',
  ],
  'radio/liquid.ts': [
    'Current liquid surface',
    'Watch one shape pass through three forms while playing.',
  ],
  'radio/analyze.mjs': [
    'Track analysis',
    'Run node radio/analyze.mjs input.wav track.viz.json.',
    'Manual until OS integration.',
  ],
  'feeds.ts': [
    'Public APIs',
    'Open Library for /api/public/library and the release list. Check /api/public/directory and /api/public/release/{slug}.',
    'No cross-origin feed access yet.',
  ],
  'snapshot.mjs': ['Static metadata', 'Run node snapshot.mjs after building. It exports metadata only.'],
  'public/manifest.webmanifest': [
    'Home Screen',
    'Use Safari Share and Add to Home Screen. Reopen from the icon.',
  ],
  'smoke.mjs': [
    'Interaction checks',
    'Run node smoke.mjs after building. Test both skins and context recovery.',
  ],
  'metrics.mjs': [
    'Rendering benchmark',
    'Run node metrics.mjs to sample six menus and ten theme swaps.',
  ],
  'budget.mjs': ['Transfer budget', 'Run node budget.mjs to check 200 KB of JS and 250 KB total.'],
  '../.github/workflows/console.yml': [
    'Branch checks',
    'Push the Console branch and inspect the Console workflow.',
  ],
};
for (const [file, [title, description, issue]] of Object.entries(systems)) {
  const code = read(file);
  const names = new Set();
  if (/\.[mt]*js$|\.ts$/.test(file)) {
    const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
    function visit(node) {
      if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) && node.name)
        names.add(node.name.getText());
      if (
        ts.isVariableDeclaration(node) &&
        node.initializer &&
        ts.isIdentifier(node.name) &&
        ts.isArrowFunction(node.initializer)
      )
        names.add(node.name.getText());
      if (
        ts.isCallExpression(node) &&
        ts.isStringLiteral(node.arguments[0] || node) &&
        node.expression.getText().endsWith('addEventListener')
      )
        names.add(node.arguments[0]?.getText());
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
  card('Functions', 'fn-' + file.replace(/\W+/g, '-'), title, description, [file], {
    fn: [...names].join(' · ') || 'Entry point',
    issue,
    kind: file.includes('scene/')
      ? 'Scene'
      : file.includes('radio/')
        ? 'Audio'
        : file.endsWith('.ts')
          ? 'Behavior'
          : 'Tool',
    area: file.includes('radio/') || file === 'player.ts' ? 'LIBRARY' : 'Global',
  });
}
for (const key of new Set([
  ...['main.ts', 'state.ts', 'input.ts', 'radio/orb.ts'].flatMap((file) =>
    Array.from(read(file).matchAll(/Q\.(?:has|get)\('([^']+)'\)/g), (m) => m[1]),
  ),
])) {
  const arg = key + ({ theme: '=mercury', debug: '=1', mode: '=2', offset: '=30' }[key] || '');
  card(
    'Functions',
    'param-' + key,
    '?' + arg,
    'Open the Console with this parameter. ' +
      (key === 'theme' ? 'Use ice or mercury.' : 'Index page only.'),
    [
      'dom.ts',
      ...['main.ts', 'state.ts', 'input.ts', 'radio/orb.ts'].filter((f) =>
        read(f).includes("'" + key + "'"),
      ),
    ],
    { kind: 'URL', link: './?' + arg, fn: 'URLSearchParams' },
  );
}
for (const [key, title] of Object.entries({
  sky: 'Sky gradient',
  ribbons: 'Light ribbons',
  arcs: 'Light arcs',
  stars: 'Sparkle field',
  beads: 'Beaded loop',
  planets: 'Planets',
  chrome: 'Chrome',
  chromeBlue: 'Blue chrome',
  glass: 'Glass',
  disc: 'Iridescent disc',
}))
  card(
    'Design',
    'live-' + key,
    title,
    'Live scene sample. Switch the Atlas theme to compare lighting.',
    [key === 'beads' ? 'scene/beads.ts' : key === 'sky' ? 'scene/sky.ts' : 'scene/background.ts'],
    { kind: ['chrome', 'chromeBlue', 'glass', 'disc'].includes(key) ? 'Material' : 'Layer', live: key },
  );
for (const file of fs.readdirSync('public').filter((f) => /\.(svg|png|jpg)$/.test(f)))
  card('Design', 'asset-' + file, file, 'Console identity asset.', ['public/' + file], {
    kind: 'Image',
    image: './' + file,
  });
card(
  'Design',
  'values',
  'Dimensions and effects',
  'Wheel pitch 360° / ' +
    sections.length +
    ' sections. Portrait uses a 2.3 unit radius cap and a 14% vertical shift. Landscape caps at 3.2 units. Bead radius and offset are 49% and 35% of the wheel radius in portrait, 60% and 80% in landscape. Flash starts at 2.7 s. First intro ends at 5.2 s. Return intro lasts 1 s.',
  ['scene/layout.ts', 'input.ts', 'design/tokens.json'],
  { kind: 'Layout', default: { radii: tokens.radii, glow: tokens.glow, blur: tokens.blur } },
);
const gaps = [
  [
    'CITIES list clips',
    'S',
    'menu',
    'CITIES',
    'broken',
    'Keep the last row reachable above the footer at short phone heights.',
  ],
  [
    'Public feed access',
    'M',
    'fn-feeds-ts',
    'LIBRARY',
    'planned',
    'Confirm the allowed Console origins or publish a same-origin metadata snapshot.',
  ],
  [
    'Upload analysis',
    'M',
    'fn-radio-analyze-mjs',
    'LIBRARY',
    'planned',
    'Generate and serve .viz.json at upload. Event detection and manual generation already exist.',
  ],
  [
    'Desktop launch links',
    'M',
    'screen-hq',
    'HQ',
    'planned',
    'Route each of the seven apps through sign-in using the proposed allowlist.',
  ],
  [
    'Loop looks flat',
    'M',
    'layout',
    'Global',
    'broken',
    'Check perspective and occlusion on laptop. Keep the rear arc hidden.',
  ],
  [
    'Oversized mute control',
    'S',
    'screen-cities',
    'Global',
    'broken',
    'Reduce visual weight while retaining the 44 px hit area.',
  ],
  [
    'Real iPhone verification',
    'M',
    'fn-main-ts',
    'SYSTEM',
    'planned',
    'Profile cold load, silent switch, recovery, frame rate and VoiceOver.',
  ],
  [
    'Sand visualizer',
    'L',
    'screen-playing',
    'LIBRARY',
    'planned',
    'Replace the surface with moving grains and standing wave patterns. Keep playback independent.',
  ],
  [
    'Publish artist links',
    'S',
    'screen-mrnd-1',
    'MRND',
    'planned',
    'Confirm booking, visual destinations and platform links.',
  ],
  [
    'Editorial destinations',
    'S',
    'screen-cities-2',
    'CITIES',
    'planned',
    'Confirm dedicated grants and 35mm routes.',
  ],
  [
    'Drop list',
    'S',
    'screen-shop-2',
    'SHOP',
    'planned',
    'Confirm the dedicated alert signup destination.',
  ],
];
for (const [i, [title, effort, target, area, status, description]] of gaps.entries()) {
  const doc =
    i === 7
      ? 'handoff/sand/CODEX-SAND.md'
      : i === 2
        ? 'handoff/orb/CODEX-ORB.md'
        : i === 3
          ? 'DEEP-LINKS.md'
          : [0, 4, 5].includes(i)
            ? 'handoff/CODEX-ATLAS.md'
            : 'handoff/CODEX-ROUND-2.md';
  card(
    'Planned',
    'gap-' + (i + 1),
    title,
    description,
    [
      doc,
      ...(i === 2 ? ['radio/listen.ts', 'player.ts'] : []),
      ...(cards.find((c) => c.id === target)?.files ?? []),
    ],
    { kind: 'Gap', rank: i + 1, effort, target, area, status },
  );
}
for (const [i, [title, target, area, description]] of [
  [
    'Chrome Adinkra icons',
    'icon-cities',
    'Global',
    'Develop original chrome forms with cultural review and context.',
  ],
  ['Cowrie orbs', 'orb', 'Global', 'Study shell proportions at small sizes.'],
  ['Kente-style rail', 'rail', 'Global', 'Test a woven stripe across the selection line.'],
  ['Adire glass', 'panel', 'Global', 'Explore indigo patterning under readable panels.'],
  ['Proverb line', 'copy-system', 'SYSTEM', 'Source and credit a short proverb.'],
  ['Seven-city star map', 'sky', 'Global', 'Sketch seven linked lights behind the wheel.'],
  ['Adinkra boot stamp', 'boot', 'Global', 'Review meaning and attribution before using a stamp.'],
  ['Merch tie-ins', 'copy-shop', 'SHOP', 'Connect collection imagery with the archive.'],
].entries())
  card(
    'Planned',
    'idea-' + i,
    title,
    description,
    ['handoff/CODEX-ATLAS.md', ...slots.find((s) => s.id === target).files],
    { kind: 'Concept', area, target, status: 'idea' },
  );
organize(cards);
for (const c of cards) c.files = [...new Set(c.files)];
write('atlas/cards.json', cards);
console.log(cards.length + ' cards, ' + slots.length + ' slots');
