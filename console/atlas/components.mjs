import { regions } from './regions.mjs';
const controls = {
  'gate-light': ['Start light', 'Pulse a six-pixel core through concentric blue glows.'],
  mute: [
    'Mute control',
    'A compact frosted pill with an inset rim. Keep the touch target at least 44 px.',
  ],
  status: ['Status and clock', 'Pair a lit status dot with tracked text and the local time.'],
  row: ['Selected row', 'Use the active row contrast with a separate bead and two text weights.'],
  bead: ['Row bead', 'Use a small radial gradient with a specular highlight and a cool shadow.'],
  shell: ['Panel frame', 'Layer the polished outer frame, grip, recessed LCD and action tray.'],
  close: ['Close button', 'A circular blue lens with a white cross and strong focus state.'],
  pill: ['Choice button', 'Provide selected, idle and focus treatments for settings.'],
  visual: [
    'Radio surface',
    'Keep the idle liquid mesh centered on the dark LCD. This is a silent reference.',
  ],
  mini: ['Mini player', 'Keep the miniature orb and track title visible together in the HUD.'],
};
const recipes = {
  rail: 'A thin horizontal light strip. Keep the moving highlight separate from the track.',
  orb: 'A raised section marker with distinct selected and resting states.',
  menu: 'Use translucent capsule keys and a recessed indigo selection with woven light accents.',
  panel: 'Recessed blue display inside the chrome shell. Keep text on a separate layer.',
  bar: 'Wrap the progress lights and telemetry in brushed metal with a dark inset display.',
  boot: 'Center the stamp over the transition flash. Keep surrounding pixels transparent.',
  wordmark: 'Rebuild the tracked chrome letters with a narrow reflected highlight.',
  'live-beads':
    'Shape elongated shells with raised lips and a recessed groove. Mix pearl, chrome and blue along the visible arc.',
  'live-ribbons': 'Layer three translucent waves with independent phase offsets.',
  'live-arcs': 'Use fine moving curved highlights and preserve the open sky.',
  'live-stars': 'Use sparse points with staggered brightness and size.',
  'live-planets': 'Pair reflective spheres with tilted rings at multiple depths.',
  'live-sky': 'Blend top, middle and horizon colors in the sky shader.',
  'live-chrome': 'Base #e9eefc · metalness 1 · roughness 0.06.',
  'live-chromeBlue': 'Base #7fa6ff · metalness 1 · roughness 0.12.',
  'live-glass': 'Base #3d72ff · metalness 0.2 · roughness 0.05 · clearcoat 1.',
  'live-disc': 'Base #eef2ff · metalness 1 · roughness 0.05 · iridescence 0.3.',
};
export function organize(cards) {
  const screens = cards.filter((c) => c.tab === 'Screens');
  const groups = ['Motion', 'Section icons', 'Interface', 'Scene layers', 'Materials', 'Identity'];
  function part(c, group, uses) {
    c.tab = 'Components';
    c.family = groups[group];
    c.uses = screens.filter(uses).map((s) => s.shot);
    c.recipe = recipes[c.id] || c.description;
  }
  const scene = (s) => s.kind !== 'Boot';
  const menus = (s) => ['List', 'Menu'].includes(s.kind) || s.shot === 'mini';
  const panels = (s) => s.kind === 'Panel' || s.shot === 'playing';
  const radio = (s) => ['playing', 'library-0', 'mini'].includes(s.shot);
  function add(id, title, description, files, shot, live) {
    const c = {
      id,
      title,
      description,
      files,
      area: 'Global',
      status: 'built',
      shot,
      live,
      kind: live ? 'Animation' : 'Control',
    };
    cards.push(c);
    return c;
  }
  part(
    add(
      'city-scene',
      'City flythrough',
      'Construct a neon street canyon, climb above the towers and bank toward the skyline over 3.25 seconds.',
      ['scene/boot.ts', 'input.ts'],
      'boot',
      'city',
    ),
    0,
    (s) => ['boot', 'rise'].includes(s.shot),
  );
  part(
    add(
      'wheel-assembly',
      'Section wheel',
      'Six icons on an upright arc. Fade the back half, swell the front icon and settle on the rail with the navigation spring.',
      ['scene/wheel.ts', 'scene/layout.ts', 'scene/icons.ts', 'design/tokens.json'],
      'cities',
      'wheel',
    ),
    0,
    scene,
  );
  for (const [shot, items] of Object.entries(regions))
    for (const [id, selector] of Object.entries(items)) {
      let c = cards.find((c) => c.id === id);
      if (!c) {
        const [title, desc] = controls[id];
        c = add(
          id,
          title,
          desc,
          [
            'style.css',
            ...(['visual', 'mini'].includes(id)
              ? ['radio/orb.ts', 'player.ts']
              : ['shell', 'close', 'pill'].includes(id)
                ? ['ui/panel.ts']
                : ['index.html', 'ui/menu.ts']),
          ],
          shot,
        );
      }
      c.shot = shot;
      c.selector = selector;
      part(
        c,
        ['boot', 'wordmark'].includes(id) ? 5 : 2,
        ['boot', 'gate-light'].includes(id)
          ? (s) => (id === 'boot' ? ['wordmark', 'repeat'].includes(s.shot) : s.shot === 'gate')
          : ['panel', 'shell', 'close'].includes(id)
            ? panels
            : id === 'pill'
              ? (s) => ['system-0', 'system-1', 'system-2'].includes(s.shot)
              : id === 'mini'
                ? (s) => s.shot === 'mini'
                : id === 'visual'
                  ? radio
                  : ['status', 'wordmark', 'mute'].includes(id)
                    ? scene
                    : menus,
      );
    }
  for (const c of cards.filter((c) => c.tab === 'Design')) {
    if (c.id.startsWith('icon-')) {
      c.live = c.id;

      part(c, 1, (s) => s.area === c.area);
      c.recipe =
        'Rebuild the ' +
        c.default.toLowerCase() +
        ' silhouette from MAKE.' +
        c.shot +
        '(). Keep the original pivot, reflections and front-facing proportions. The drop slot accepts a flat glyph on a chrome disc.';
    } else if (c.live) {
      part(c, c.id === 'live-beads' ? 0 : c.kind === 'Material' ? 4 : 3, scene);
      c.shot = 'cities';
    } else if (c.id === 'sky') {
      part(c, 3, scene);
    } else if (c.image) part(c, 5, () => false);
  }
  // Keep the layer shader and its optional texture together in the primary view.
  const sky = cards.find((c) => c.id === 'sky');
  const shader = cards.find((c) => c.id === 'live-sky');
  sky.live = 'sky';
  sky.title = 'Sky and texture overlay';
  sky.recipe = shader.recipe + ' ' + sky.description;
  sky.files.push(...shader.files);
  shader.tab = 'Functions';
  shader.kind = 'Shader';
  shader.fn = 'sky.material.uniforms';
  shader.description =
    'Switch themes to compare the sky gradient. See Sky and texture overlay in Components.';
  delete shader.live;
  delete shader.shot;
  delete shader.family;
  delete shader.uses;
  delete shader.recipe;
  const components = cards.filter((c) => c.tab === 'Components');
  for (const s of screens)
    s.components = components.filter((c) => c.uses.includes(s.shot)).map((c) => c.id);
  for (const c of components) {
    if (!c.slot)
      c.format = c.image
        ? 'Original image file'
        : c.live
          ? 'Procedural 3D · Three.js'
          : 'HTML and CSS · scalable layers';
    if (c.selector) c.files.push('style.css');
  }
  cards.sort((a, b) => groups.indexOf(a.family) - groups.indexOf(b.family));
}
