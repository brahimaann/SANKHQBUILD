// Capture component bounds in the same coordinate space as each screenshot.
export const regions = {
  gate: { 'gate-light': '.gate-dot' },
  wordmark: { boot: '.mark-word' },
  cities: {
    rail: '#rail',
    orb: '.orb.on',
    bar: '#bar',
    wordmark: '.wm',
    mute: '#mute',
    status: '.top-l',
  },
  'cities-list': { menu: '#list', row: '.row.sel', bead: '.row.sel .bead' },
  'system-0': { panel: '.lcd', shell: '.shell', close: '.x', pill: '.shell-body .pill' },
  'library-0': { visual: '.lcd canvas' },
  mini: { mini: '#mini' },
};
