// Sanktuary Console: a Y2K 3D menu OS prototype.
// Start gate -> boot (towers of light rising in the dark) -> flash + chrome wordmark -> cross menu.
// Horizontal row of 3D chrome icons = sections; vertical list = items; Enter opens a chrome "player shell" panel.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ------------------------------------------------------------------ content
const OS = 'https://sanktuary.studio';
type Kind = 'link' | 'radio' | 'theme' | 'sound' | 'about';
interface Item { t: string; s: string; kind: Kind; url?: string; body?: string }
interface Cat { id: string; label: string; blurb: string; items: Item[] }

const CATS: Cat[] = [
  { id: 'mrnd', label: 'MRND', blurb: 'Talent and music work: sessions, songs, verses and beats.', items: [
    { t: 'SESSION', s: 'Run a recording session', kind: 'link', url: OS, body: 'Foundry: who is in the room, the song, the checklist, the takes.' },
    { t: 'SONGS', s: 'Every song, one list', kind: 'link', url: OS, body: 'One song list across Files, Music and Foundry. Newest upload plays first.' },
    { t: 'OPEN VERSES', s: 'Beats waiting for a verse', kind: 'link', url: OS, body: 'Open verses from the artists\' board. Claim one, hand it in.' },
    { t: 'BEAT HANDOFF', s: 'FL zips, Ableton sets, stems', kind: 'link', url: OS, body: 'Drop a beat package for a remote session.' },
    { t: 'TALENT', s: 'The MRND page', kind: 'link', url: OS + '/mrnd', body: 'MRND: talent hosting and music work.' },
  ] },
  { id: 'hq', label: 'HQ', blurb: 'Run the crew: the board, projects, the Darkroom and team asks.', items: [
    { t: 'BOARD', s: 'Calendar and tasks', kind: 'link', url: OS, body: 'Operations: what is happening this week, who has it.' },
    { t: 'PROJECTS', s: 'Albums, campaigns, shoots', kind: 'link', url: OS, body: 'Album-style project pages with shot content per song.' },
    { t: 'DARKROOM', s: 'Photos, RAW, video', kind: 'link', url: OS, body: 'Film stocks, colour mixer, the video editor and promo cuts.' },
    { t: 'MOST WANTED', s: 'Team asks: claim and hand in', kind: 'link', url: OS, body: 'Open asks with a track record.' },
    { t: 'DESKTOP', s: 'The classic 2D Sanktuary OS', kind: 'link', url: OS, body: 'Open the 1-bit Sanktuary desktop.' },
  ] },
  { id: 'cities', label: 'CITIES', blurb: 'The Twin Cities arts blog: profiles, essays, field notes and videos.', items: [
    { t: 'FRONT PAGE', s: 'Twin Cities arts blog', kind: 'link', url: OS + '/cities', body: 'CITIES: profiles, essays and field notes from the Twin Cities.' },
    { t: 'HEART', s: 'Profiles and spotlights', kind: 'link', url: OS + '/cities/heart', body: 'Interviews, case studies, spotlights.' },
    { t: 'ESSAYS', s: 'Manifestos and notes', kind: 'link', url: OS + '/cities/essays', body: 'Essays, manifestos and Substack notes.' },
    { t: 'VIDEOS', s: 'Long form first, then Shorts', kind: 'link', url: OS + '/cities/videos', body: 'Videos from Twin Cities creators.' },
    { t: 'VOL. 1', s: 'The magazine', kind: 'link', url: OS + '/magazine', body: 'CITIES Vol. 1, the flipbook.' },
  ] },
  { id: 'library', label: 'LIBRARY', blurb: 'Tune in to the radio and pull from the shelves.', items: [
    { t: 'RENAISSANCE RADIO', s: 'Tune in', kind: 'radio' },
    { t: 'SHELVES', s: 'Books, reads, references', kind: 'link', url: OS + '/cities/library', body: 'What the crew is reading and pulling from.' },
  ] },
  { id: 'shop', label: 'SHOP', blurb: 'Apparel, Merakaiya and prints.', items: [
    { t: 'APPAREL', s: 'Merakaiya and more', kind: 'link', url: OS + '/shop', body: 'Apparel drops. Checkout happens in the Shop.' },
    { t: 'PRINTS', s: 'Photo and art prints', kind: 'link', url: OS + '/prints', body: 'Prints and art books.' },
  ] },
  { id: 'system', label: 'SYSTEM', blurb: 'Theme, sound and what this console is.', items: [
    { t: 'THEME', s: 'Ice or Mercury', kind: 'theme' },
    { t: 'SOUND', s: 'Menu sounds on or off', kind: 'sound' },
    { t: 'ABOUT', s: 'This console', kind: 'about' },
  ] },
];

// ------------------------------------------------------------------ dom
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('gl');
const gate = $('gate'), flash = $('flash'), mark = $('mark'), ui = $('ui');
const catLabel = $('cat-label'), list = $('list'), clock = $('clock');
const panel = $('panel'), pKicker = $('p-kicker'), pLcd = $('p-lcd'), pBody = $('p-body');
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
const Q = new URLSearchParams(location.search);

// ------------------------------------------------------------------ audio (all synthesized)
let actx: AudioContext | null = null, master: GainNode, sfxOn = true;
function audio() {
  if (actx) return actx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  actx = new AC();
  master = actx.createGain(); master.gain.value = .8;
  const comp = actx.createDynamicsCompressor();
  master.connect(comp).connect(actx.destination);
  return actx;
}
function tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', at = 0, slideTo?: number, dest?: AudioNode) {
  if (!actx) return;
  const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(dest ?? master); o.start(t); o.stop(t + dur + .05);
}
const sfx = {
  move() { if (sfxOn) { tone(1760, .09, .05); tone(2637, .07, .02, 'sine', .01); } },
  cat() { if (sfxOn) { tone(880, .16, .06, 'triangle'); tone(1318.5, .2, .03, 'sine', .02); } },
  ok() { if (sfxOn) { tone(1046.5, .12, .07, 'triangle'); tone(1568, .22, .06, 'triangle', .07); tone(3136, .3, .02, 'sine', .07); } },
  back() { if (sfxOn) { tone(1174.7, .1, .06, 'triangle'); tone(784, .18, .05, 'triangle', .06); } },
  boot() {
    if (!actx) return;
    const t = actx.currentTime, f = actx.createBiquadFilter(), g = actx.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(5200, t + 3.6); f.Q.value = 6;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + 2.6); g.gain.linearRampToValueAtTime(.12, t + 3.6); g.gain.exponentialRampToValueAtTime(.0001, t + 7.5);
    f.connect(g).connect(master);
    for (const [n, d] of [[55, 0], [82.4, 4], [110, -6], [164.8, 7], [220, -3], [329.6, 5]] as const) {
      const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = n; o.detune.value = d;
      o.connect(f); o.start(t); o.stop(t + 7.6);
    }
    // shimmer at the flash
    [2093, 2637, 3136, 4186, 3520].forEach((fr, i) => tone(fr, 2.4, .025, 'sine', 3.25 + i * .08));
    tone(523.25, 3, .05, 'triangle', 3.25); tone(784, 3, .04, 'triangle', 3.3);
  },
};

// generative "radio": three stations, scheduled with a lookahead loop
interface Station { name: string; bpm: number; chords: number[][]; arp: boolean; drums: boolean; wave: OscillatorType }
const STATIONS: Station[] = [
  { name: 'ICE FM', bpm: 72, chords: [[50, 57, 62, 65, 69], [46, 53, 58, 62, 69], [43, 55, 58, 62, 67], [45, 52, 57, 61, 64]], arp: false, drums: false, wave: 'triangle' },
  { name: 'MERCURY 2K', bpm: 124, chords: [[45, 57, 60, 64, 67], [41, 53, 57, 60, 64], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67]], arp: true, drums: true, wave: 'sawtooth' },
  { name: 'ORBIT', bpm: 96, chords: [[52, 59, 64, 66, 71], [48, 55, 62, 64, 67], [50, 57, 62, 66, 69], [47, 54, 59, 62, 66]], arp: true, drums: false, wave: 'square' },
];
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const radio = {
  on: false, st: 0, step: 0, next: 0, timer: 0 as number | 0, bus: null as GainNode | null, an: null as AnalyserNode | null, startedAt: 0,
  ensure() {
    audio();
    if (!this.bus) {
      this.bus = actx!.createGain(); this.bus.gain.value = .5;
      this.an = actx!.createAnalyser(); this.an.fftSize = 128; this.an.smoothingTimeConstant = .8;
      this.bus.connect(this.an); this.bus.connect(master);
    }
  },
  play(i?: number) {
    if (i === undefined) i = this.st;
    this.ensure(); this.st = (i + STATIONS.length) % STATIONS.length; this.step = 0; this.next = actx!.currentTime + .05; this.startedAt = actx!.currentTime;
    if (!this.on) { this.on = true; this.timer = window.setInterval(() => this.tick(), 25); }
  },
  stop() { this.on = false; clearInterval(this.timer); },
  tick() {
    const S = STATIONS[this.st], sp = 60 / S.bpm / 2; // 8th notes
    while (this.next < actx!.currentTime + .15) { this.note(S, this.step, this.next, sp); this.next += sp; this.step++; }
  },
  note(S: Station, step: number, t: number, sp: number) {
    const ch = S.chords[Math.floor(step / 16) % S.chords.length], b = this.bus!, at = t - actx!.currentTime;
    if (step % 16 === 0) for (const m of ch) { tone(midi(m), sp * 16, .035, S.wave === 'square' ? 'triangle' : 'sine', at, undefined, b); tone(midi(m) * 1.003, sp * 16, .02, 'triangle', at, undefined, b); }
    if (S.arp) { const m = ch[1 + (step * 3) % 4] + (step % 8 > 3 ? 12 : 0); tone(midi(m + 12), sp * 1.6, .035, S.wave, at, undefined, b); }
    else if (step % 4 === 2) tone(midi(ch[2 + step % 3] + 24), sp * 6, .025, 'sine', at, undefined, b);
    if (S.drums) {
      if (step % 2 === 0) tone(110, .25, .22, 'sine', at, 40, b);
      if (step % 2 === 1) { const n = actx!.createBufferSource(), g = actx!.createGain(), f = actx!.createBiquadFilter(); n.buffer = noise(); f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05); n.connect(f).connect(g).connect(b); n.start(t); n.stop(t + .06); }
    }
  },
};
let noiseBuf: AudioBuffer | null = null;
function noise() { if (!noiseBuf) { noiseBuf = actx!.createBuffer(1, 4096, actx!.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .1, 200); camera.position.set(0, 0, 10);
const clockT = new THREE.Clock();

// ------------------------------------------------------------------ themes
interface Theme { top: string; mid: string; bot: string; ribbon: string; arc: string; spark: string; envHi: string; envLo: string; exposure: number }
const THEMES: Record<string, Theme> = {
  ice: { top: '#f2f7ff', mid: '#9ebcff', bot: '#1c3cc2', ribbon: '#ffffff', arc: '#cfe4ff', spark: '#ffffff', envHi: '#ffffff', envLo: '#2a4fd6', exposure: 1.05 },
  mercury: { top: '#05061a', mid: '#141a63', bot: '#000006', ribbon: '#7f8cff', arc: '#9aa8ff', spark: '#d6dcff', envHi: '#c9d2ff', envLo: '#0a0f3a', exposure: 1.15 },
};
let themeName = localStorage.getItem('skc-theme') === 'mercury' ? 'mercury' : 'ice';
if (Q.get('theme') === 'mercury' || Q.get('theme') === 'ice') themeName = Q.get('theme')!;

// sky dome
const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, time: { value: 0 } },
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, mid, bot; uniform float time; varying vec3 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ float y = vP.y;
      vec3 c = y > 0.0 ? mix(mid, top, smoothstep(0.0, .55, y)) : mix(mid, bot, smoothstep(0.0, .5, -y));
      c += .06 * mid * sin(vP.x * 3.0 + time * .1);
      c += (h(gl_FragCoord.xy + fract(time)) - .5) * .018; // grain
      gl_FragColor = vec4(c, 1.); }`,
}));
scene.add(sky);

// chrome environment: gradient dome + softbox strips, prefiltered
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT: THREE.WebGLRenderTarget | null = null;
function buildEnv(th: Theme) {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { hi: { value: new THREE.Color(th.envHi) }, lo: { value: new THREE.Color(th.envLo) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 hi, lo; varying vec3 vP; void main(){ float y = vP.y;
      vec3 c = mix(lo * .25, lo, smoothstep(-.6, -.02, y));
      c = mix(c, hi * 1.6, smoothstep(-.02, .03, y) * (1. - smoothstep(.03, .25, y)) ); // bright horizon band
      c = mix(c, mix(lo, hi, .55), smoothstep(.2, .9, y)); gl_FragColor = vec4(c, 1.); }`,
  })));
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(th.envHi).multiplyScalar(4) });
  for (const [x, y, z, w, h] of [[0, 7, 3, 8, 1.2], [-7, 2, -2, 1, 6], [6, 3, -5, 1.4, 5], [0, -2, -8, 10, .5]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), strip); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
  }
  envRT?.dispose(); envRT = pmrem.fromScene(es, .02); scene.environment = envRT.texture;
}

// ------------------------------------------------------------------ background: wave ribbons
const ribbonMat = (phase: number, amp: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { time: { value: 0 }, col: { value: new THREE.Color() }, phase: { value: phase }, amp: { value: amp } },
  vertexShader: `uniform float time, phase, amp; varying vec2 vUv; varying float vF;
    void main(){ vUv = uv; vec3 p = position; float x = p.x * .18 + phase;
      float w = sin(x + time * .35) * amp + sin(x * 2.3 - time * .5 + phase) * amp * .35;
      p.y += w + (uv.y - .5) * (1.2 + .8 * sin(x * .7 + time * .2));
      p.z += cos(x * 1.4 + time * .3) * .8;
      vF = abs(cos(x + time * .35)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
  fragmentShader: `uniform vec3 col; varying vec2 vUv; varying float vF;
    void main(){ float e = pow(abs(vUv.y - .5) * 2., 6.);   // bright edges, clear middle like a ribbon of glass
      float fx = smoothstep(0., .15, vUv.x) * smoothstep(1., .85, vUv.x);
      float a = (e * .32 + .03 + vF * .04) * fx; gl_FragColor = vec4(col, a); }`,
});
const ribbons = [ribbonMat(0, .9), ribbonMat(2.1, .6), ribbonMat(4.2, 1.1)].map((m, i) => {
  const r = new THREE.Mesh(new THREE.PlaneGeometry(46, 1, 220, 8), m);
  r.position.set(0, -2.6 - i * .4, -6 - i * 2.5); r.rotation.z = -.06 + i * .04; scene.add(r); return r;
});

// light arcs (the sweeping streaks)
const arcMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, col: { value: new THREE.Color() } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform float time; uniform vec3 col; varying vec2 vUv;
    void main(){ float core = pow(1. - abs(vUv.y - .5) * 2., 3.);
      float run = fract(vUv.x * 1.0 - time * .08); float pulse = smoothstep(.0, .25, run) * smoothstep(.5, .25, run);
      float fade = smoothstep(0., .2, vUv.x) * smoothstep(1., .6, vUv.x);
      gl_FragColor = vec4(col * (1. + pulse * 2.), core * fade * (.25 + pulse * .9)); }`,
});
function arc(pts: number[][], r: number) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, 120, r, 8), arcMat); scene.add(m); return m;
}
arc([[-16, -7, -14], [-6, -2, -10], [4, 2.5, -9], [16, 7, -13]], .05);
arc([[-14, -8, -18], [-3, -3.5, -13], [8, 1, -12], [18, 4, -16]], .02);

// sparkles: four-point stars
const SPK = 140, spkGeo = new THREE.BufferGeometry(), sp = new Float32Array(SPK * 3), sph = new Float32Array(SPK), sps = new Float32Array(SPK);
for (let i = 0; i < SPK; i++) { sp[i * 3] = (Math.random() - .5) * 30; sp[i * 3 + 1] = (Math.random() - .5) * 16; sp[i * 3 + 2] = -3 - Math.random() * 16; sph[i] = Math.random() * 6.28; sps[i] = .4 + Math.random() * Math.random() * 2.2; }
spkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); spkGeo.setAttribute('ph', new THREE.BufferAttribute(sph, 1)); spkGeo.setAttribute('sz', new THREE.BufferAttribute(sps, 1));
const spkMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, col: { value: new THREE.Color() }, px: { value: 1 } },
  vertexShader: `attribute float ph, sz; uniform float time, px; varying float vA;
    void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vA = pow(.5 + .5 * sin(time * 1.3 + ph * 3.), 4.);
      gl_PointSize = sz * px * 60. / -mv.z * (.4 + vA); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 col; varying float vA;
    void main(){ vec2 p = abs(gl_PointCoord - .5) * 2.; float s = max(1. - p.x * 9. - p.y, 0.) + max(1. - p.y * 9. - p.x, 0.);
      s += max(1. - length(p) * 2.2, 0.) * .6; gl_FragColor = vec4(col, min(s, 1.) * vA); }`,
});
scene.add(new THREE.Points(spkGeo, spkMat));

// ------------------------------------------------------------------ chrome
const chrome = new THREE.MeshStandardMaterial({ color: '#e9eefc', metalness: 1, roughness: .06 });
const chromeBlue = new THREE.MeshStandardMaterial({ color: '#7fa6ff', metalness: 1, roughness: .12 });
const glass = new THREE.MeshPhysicalMaterial({ color: '#3d72ff', metalness: .2, roughness: .05, clearcoat: 1, clearcoatRoughness: .05, emissive: '#0b2a9a', emissiveIntensity: .35 });
const disc = new THREE.MeshPhysicalMaterial({ color: '#eef2ff', metalness: 1, roughness: .05, iridescence: .7, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 900] });

// floating chrome planets with rings (background)
const planets: { g: THREE.Group; base: THREE.Vector3; ph: number }[] = [];
for (const [x, y, z, r] of [[3.5, 4.6, -14, 1.0], [12, -3.2, -15, 1.5], [5.5, 4.2, -9, .45], [6.5, -3.9, -8, .35], [11, 5, -20, .8], [-12, -1, -18, .9], [1.5, -5, -16, .6]]) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), chrome));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.65, r * .09, 12, 96), chrome);
  ring.scale.z = .35; ring.rotation.x = 1.25 + Math.random() * .3; ring.rotation.y = (Math.random() - .5) * .6; g.add(ring);
  g.position.set(x, y, z); scene.add(g); planets.push({ g, base: g.position.clone(), ph: Math.random() * 6 });
}

// ------------------------------------------------------------------ section icons (3D)
function heartGeo() {
  const s = new THREE.Shape(); s.moveTo(0, -.5);
  s.bezierCurveTo(-.2, -.3, -.55, -.12, -.55, .15); s.bezierCurveTo(-.55, .42, -.28, .52, -.13, .45); s.bezierCurveTo(-.05, .41, 0, .33, 0, .28);
  s.bezierCurveTo(0, .33, .05, .41, .13, .45); s.bezierCurveTo(.28, .52, .55, .42, .55, .15); s.bezierCurveTo(.55, -.12, .2, -.3, 0, -.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelThickness: .12, bevelSize: .1, bevelSegments: 8, curveSegments: 32 }); g.center(); return g;
}
const MAKE: Record<string, () => THREE.Object3D> = {
  mrnd() { // a disc
    const g = new THREE.Group(), d = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .04, 64), disc); d.rotation.x = Math.PI / 2; g.add(d);
    const hub = new THREE.Mesh(new THREE.TorusGeometry(.12, .035, 16, 48), chrome); hub.position.z = .03; g.add(hub); return g;
  },
  hq() { return new THREE.Mesh(new RoundedBoxGeometry(.62, .62, .62, 5, .12), chrome); },
  cities() { // a ringed planet
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(.34, 48, 24), chromeBlue));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.56, .035, 12, 96), chrome); ring.scale.z = .3; ring.rotation.x = 1.2; ring.rotation.y = .3; g.add(ring); return g;
  },
  library() { // a pocket player
    const g = new THREE.Group(); g.add(new THREE.Mesh(new RoundedBoxGeometry(.48, .72, .14, 5, .07), chrome));
    const scr = new THREE.Mesh(new RoundedBoxGeometry(.36, .26, .04, 3, .02), glass); scr.position.set(0, .14, .07); g.add(scr);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(.1, .03, 12, 40), chromeBlue); wheel.position.set(0, -.17, .08); g.add(wheel); return g;
  },
  shop() { return new THREE.Mesh(heartGeo(), chromeBlue); },
  system() { // a gear
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(.3, .1, 16, 48), chrome));
    for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(new RoundedBoxGeometry(.14, .16, .16, 2, .03), chrome); const a = i / 8 * Math.PI * 2; t.position.set(Math.cos(a) * .43, Math.sin(a) * .43, 0); t.rotation.z = a; g.add(t); }
    return g;
  },
};
// the loop: sections ride an upright wheel on the left; the front one sits at the middle, the rest
// shrink away over the top and bottom and come back round behind.
const wheel = new THREE.Group(); scene.add(wheel);
const STEP = Math.PI * 2 / CATS.length;
const icons = CATS.map(c => { const o = MAKE[c.id](); const w = new THREE.Group(); w.add(o); w.userData.cat = c.id; wheel.add(w); return w; });
const trackMat = new THREE.MeshBasicMaterial({ color: '#cfe4ff', transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false });
const track = new THREE.Mesh(new THREE.TorusGeometry(1, .007, 8, 220), trackMat); track.rotation.y = Math.PI / 2; wheel.add(track);
const track2 = new THREE.Mesh(new THREE.TorusGeometry(1, .003, 8, 220), trackMat); track2.rotation.y = Math.PI / 2; wheel.add(track2);
const runners = Array.from({ length: 28 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), trackMat); wheel.add(m); return m; });

// halo behind selected icon
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(170,210,255,.55)'); r.addColorStop(1, 'rgba(80,140,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9 }));
halo.scale.setScalar(2.4); scene.add(halo);

scene.add(new THREE.HemisphereLight('#ffffff', '#3050c0', .6));
const key = new THREE.DirectionalLight('#ffffff', 1.2); key.position.set(3, 5, 6); scene.add(key);

// ------------------------------------------------------------------ boot scene (towers of light)
const boot = new THREE.Scene(); boot.background = new THREE.Color('#000');
const bootCam = new THREE.PerspectiveCamera(50, 1, .1, 200);
const N = 13, TOW = N * N, towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying float vY; varying vec3 vN; void main(){ vY = position.y + .5; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }`,
  fragmentShader: `varying float vY; varying vec3 vN; void main(){ float top = step(.9, vN.y);
    float a = .03 + pow(vY, 8.) * .3 + top * .16; vec3 c = mix(mix(vec3(.08,.2,.9), vec3(.65,.85,1.), pow(vY, 4.)), vec3(.3,.5,1.), top);
    gl_FragColor = vec4(c, a); }`,
}), TOW);
const towH: number[] = [], towD: number[] = [];
for (let i = 0; i < TOW; i++) { const x = i % N - (N - 1) / 2, z = Math.floor(i / N) - (N - 1) / 2, d = Math.hypot(x, z); towD.push(d); towH.push(Math.random() < .35 ? .1 + Math.random() * .3 : (.6 + Math.random() * 3.6) * Math.max(.25, 1 - d / 10)); }
boot.add(towers);
const bootStars = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(600 * 3); for (let i = 0; i < 600; i++) { p[i * 3] = (Math.random() - .5) * 40; p[i * 3 + 1] = Math.random() * 20; p[i * 3 + 2] = (Math.random() - .5) * 40; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#7fb0ff', size: .05, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); boot.add(m); return m; })();
const bootCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); boot.add(bootCore);
const M4 = new THREE.Matrix4();
function bootFrame(t: number) {
  for (let i = 0; i < TOW; i++) {
    const k = THREE.MathUtils.clamp((t - .7 - towD[i] * .16) / 1.1, 0, 1), e = 1 - Math.pow(1 - k, 3), h = Math.max(.001, towH[i] * e);
    const x = i % N - (N - 1) / 2, z = Math.floor(i / N) - (N - 1) / 2;
    M4.makeScale(.62, h, .62).setPosition(x * .95, h / 2 - 1.5, z * .95); towers.setMatrixAt(i, M4);
  }
  towers.instanceMatrix.needsUpdate = true;
  const a = t * .22 + .6, r = 11 - t * 1.4, y = .2 + t * 1.6;
  bootCam.position.set(Math.cos(a) * r, y, Math.sin(a) * r); bootCam.lookAt(0, .3 + t * .2, 0);
  bootCore.position.set(0, 1 + t * .4, 0); bootCore.scale.setScalar(Math.min(1, t * 1.5) * (1.4 + t * .8));
  bootStars.position.y = -t * .6;
}

// ------------------------------------------------------------------ layout
let W = 1, H = 1, wheelY = 0, rowX = -3, R = 3.2, iconScale = 1;
function layout() {
  W = innerWidth; H = innerHeight; renderer.setSize(W, H, false);
  camera.aspect = bootCam.aspect = W / H; camera.updateProjectionMatrix(); bootCam.updateProjectionMatrix();
  const vh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z, vw = vh * camera.aspect;
  const portrait = W < H;
  iconScale = THREE.MathUtils.clamp(vw / 7, .7, 1);
  R = portrait ? Math.min(vh * .28, 2.3) : Math.min(vh * .36, 3.2);
  wheelY = portrait ? vh * .1 : 0;
  rowX = -vw / 2 + vw * (portrait ? .17 : .14) + .2;
  track.scale.setScalar(R); track2.scale.setScalar(R * 1.07);
  wheel.position.set(rowX, wheelY, -R); wheel.rotation.y = portrait ? .42 : .5;
  spkMat.uniforms.px.value = renderer.getPixelRatio() * Math.min(1, H / 800) * 1.2;
}
addEventListener('resize', layout); layout();

// ------------------------------------------------------------------ menu state
let cat = 0, catGo = 0, sel: number[] = CATS.map(() => 0), state: 'gate' | 'boot' | 'menu' | 'panel' = 'gate', bootStart = 0;
let spin = 0, focus: 'cats' | 'items' = 'cats';
// one label per section, riding next to its icon
const labels = CATS.map((c, i) => {
  const e = document.createElement('div'); e.className = 'wlabel'; e.textContent = c.label;
  e.addEventListener('click', ev => { ev.stopPropagation(); if (state !== 'menu') return; if (i === cat) { setFocus('items'); } else goCat(i); });
  catLabel.appendChild(e); return e;
});
const rail = document.createElement('div'); rail.id = 'rail'; rail.innerHTML = '<i></i>'; ui.insertBefore(rail, ui.firstChild);

const chevUp = document.createElement('button'), chevDn = document.createElement('button');
chevUp.className = chevDn.className = 'chev'; chevUp.setAttribute('aria-label', 'Spin up'); chevDn.setAttribute('aria-label', 'Spin down'); chevDn.classList.add('dn');
chevUp.addEventListener('click', e => { e.stopPropagation(); nav('up'); }); chevDn.addEventListener('click', e => { e.stopPropagation(); nav('down'); });
ui.append(chevUp, chevDn);
const bar = document.createElement('div'); bar.id = 'bar';
bar.innerHTML = '<div class="orbs"></div><div class="desc"><b></b><span></span></div>'; ui.appendChild(bar);
const orbs = bar.querySelector('.orbs') as HTMLElement, descB = bar.querySelector('.desc b') as HTMLElement, descS = bar.querySelector('.desc span') as HTMLElement;
CATS.forEach((_, i) => { const o = document.createElement('button'); o.className = 'orb'; o.setAttribute('aria-label', CATS[i].label); o.addEventListener('click', e => { e.stopPropagation(); if (state === 'menu') goCat(i); }); orbs.appendChild(o); });
function describe() {
  const c = CATS[cat], it = c.items[sel[cat]];
  [...orbs.children].forEach((o, i) => o.classList.toggle('on', i === cat));
  descB.textContent = focus === 'cats' ? c.label : it.t;
  descS.textContent = focus === 'cats' ? c.blurb : (it.body ?? it.s);
}
function renderList() {
  list.innerHTML = '';
  CATS[cat].items.forEach((it, i) => {
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<div class="bead"></div><div><div class="t"></div><div class="s"></div></div>`;
    (r.querySelector('.t') as HTMLElement).textContent = it.t; (r.querySelector('.s') as HTMLElement).textContent = it.s;
    r.addEventListener('click', e => { e.stopPropagation(); if (state !== 'menu') return; if (sel[cat] === i && focus === 'items' || isTouch) { sel[cat] = i; open(); } else { sel[cat] = i; setFocus('items'); sfx.move(); placeList(); } });
    list.appendChild(r);
  });
  placeList();
}
function placeList() {
  const s = sel[cat];
  document.body.classList.toggle('in-items', focus === 'items'); describe();
  [...list.children].forEach((el, i) => {
    const e = el as HTMLElement, d = i - s;
    e.classList.toggle('sel', d === 0 && focus === 'items');
    e.style.transform = W < H ? '' : `translateY(${-s * 46}px)`;
    e.style.opacity = focus === 'cats' ? String(Math.max(.18, .6 - Math.abs(d) * .12)) : String(Math.max(.15, 1 - Math.abs(d) * .22));
  });
}
function setFocus(f: 'cats' | 'items') { if (focus !== f) { focus = f; f === 'items' ? sfx.ok() : sfx.back(); } placeList(); }
const V = new THREE.Vector3();
function placeDom() {
  const portrait = W < H;
  // up/down arrows at the top and bottom of the loop
  wheel.getWorldPosition(V); V.y += R * 1.02; V.z += 0; const top = V.clone().project(camera); wheel.getWorldPosition(V); V.y -= R * 1.02; const bot = V.project(camera);
  chevUp.style.transform = `translate(${(top.x * .5 + .5) * W}px, ${(-top.y * .5 + .5) * H - 26}px) translateX(-50%)`;
  chevDn.style.transform = `translate(${(bot.x * .5 + .5) * W}px, ${(-bot.y * .5 + .5) * H + 6}px) translateX(-50%)`;
  icons.forEach((ic, i) => {
    ic.getWorldPosition(V); const front = ic.userData.front as number; V.project(camera);
    const sx = (V.x * .5 + .5) * W, sy = (-V.y * .5 + .5) * H, on = i === cat, e = labels[i];
    // labels ride a drum: they tip back and shrink as they turn away from the front
    const sc = on ? 1 : .5 + .3 * Math.max(0, front), tip = -(ic.userData.side as number) * 62;
    e.style.transform = `translate(${sx + (on ? 58 : 34) * iconScale * (H / 760) + 10}px, ${sy}px) translateY(-50%) perspective(500px) rotateX(${on ? 0 : tip}deg) scale(${sc})`;
    e.style.opacity = String(on ? 1 : (portrait && sy > H / 2 && focus === 'items') ? 0 : Math.pow(Math.max(0, front), 1.5) * (focus === 'items' ? .3 : .85));
    e.classList.toggle('on', on);
    if (on) {
      rail.style.top = sy + 'px';
      const lx = sx + 70 * iconScale * (H / 760) + 10;
      if (portrait) { list.style.left = (lx + 4) + 'px'; list.style.top = (sy + 34) + 'px'; }
      else { list.style.left = (lx + e.offsetWidth + 40) + 'px'; list.style.top = (sy - 23) + 'px'; }
    }
  });
}
// the wheel wraps: keep counting past the ends so it always spins the short way
function moveCat(d: number) { if (!d) return; catGo += d; cat = ((catGo % CATS.length) + CATS.length) % CATS.length; focus = 'cats'; sfx.cat(); renderList(); }
function goCat(i: number) { let d = i - cat; if (d > CATS.length / 2) d -= CATS.length; if (d < -CATS.length / 2) d += CATS.length; moveCat(d); }
function moveSel(d: number) { const n = THREE.MathUtils.clamp(sel[cat] + d, 0, CATS[cat].items.length - 1); if (n !== sel[cat]) { sel[cat] = n; sfx.move(); placeList(); } }
// up/down spins the wheel; right steps into the section's layer of items; left steps back out
function nav(k: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') {
  if (state !== 'menu') { if (state === 'panel' && (k === 'back' || k === 'left')) close(); return; }
  if (focus === 'cats') {
    if (k === 'up') moveCat(-1); else if (k === 'down') moveCat(1); else if (k === 'right' || k === 'ok') setFocus('items');
  } else {
    if (k === 'up') moveSel(-1); else if (k === 'down') moveSel(1); else if (k === 'left' || k === 'back') setFocus('cats'); else if (k === 'ok' || k === 'right') open();
  }
}

// ------------------------------------------------------------------ panel
let vizRaf = 0;
function open() {
  const it = CATS[cat].items[sel[cat]]; sfx.ok(); state = 'panel';
  pKicker.textContent = CATS[cat].label; pBody.innerHTML = ''; pLcd.innerHTML = '';
  const h = (tag: string, cls: string, txt: string) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = txt; return e; };
  const btn = (txt: string, fn: () => void, ghost = false) => { const b = h('button', 'pill' + (ghost ? ' ghost' : ''), txt); b.addEventListener('click', e => { e.stopPropagation(); fn(); }); pBody.appendChild(b); return b; };
  if (it.kind === 'link') {
    pLcd.append(h('h2', '', it.t), h('p', '', it.body ?? ''));
    const a = h('a', 'pill', 'ENTER  \u203A') as HTMLAnchorElement; a.href = it.url!; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', () => sfx.ok()); pBody.appendChild(a);
    btn('BACK', close, true);
  } else if (it.kind === 'radio') {
    radio.ensure();
    const big = h('div', 'big', '00:00'), mq = h('div', 'marquee', ''), name = document.createElement('span'), cv = document.createElement('canvas');
    mq.appendChild(name); pLcd.append(h('h2', '', 'RENAISSANCE RADIO'), big, mq, cv);
    const label = () => { name.textContent = `*** ${STATIONS[radio.st].name} *** generative preview, real stations come from the Library *** `; };
    label();
    const pp = btn(radio.on ? 'PAUSE' : 'PLAY', () => { if (radio.on) { radio.stop(); pp.textContent = 'PLAY'; } else { radio.play(); pp.textContent = 'PAUSE'; label(); } sfx.ok(); });
    btn('NEXT  \u203A\u203A', () => { radio.play(radio.st + 1); pp.textContent = 'PAUSE'; label(); sfx.move(); }, true);
    btn('BACK', close, true);
    const g = cv.getContext('2d')!, buf = new Uint8Array(64);
    const draw = () => {
      vizRaf = requestAnimationFrame(draw); cv.width = cv.clientWidth * 2; cv.height = cv.clientHeight * 2; g.clearRect(0, 0, cv.width, cv.height);
      if (radio.an) radio.an.getByteFrequencyData(buf);
      const n = 24, bw = cv.width / n;
      for (let i = 0; i < n; i++) { const v = radio.on ? buf[i + 1] / 255 : .04; const segs = Math.max(1, Math.round(v * 10)); for (let s = 0; s < segs; s++) { g.fillStyle = s > 7 ? '#e6f4ff' : '#4fa8ff'; g.fillRect(i * bw + 2, cv.height - (s + 1) * (cv.height / 10) + 2, bw - 4, cv.height / 10 - 4); } }
      if (radio.on && actx) { const t = Math.floor(actx.currentTime - radio.startedAt); big.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }
    };
    draw();
  } else if (it.kind === 'theme') {
    pLcd.append(h('h2', '', 'THEME'), h('p', '', 'Ice is the bright frosted blue. Mercury is the night city with violet light.'));
    const a = btn('ICE', () => { setTheme('ice'); a.classList.add('on'); b.classList.remove('on'); }, true), b = btn('MERCURY', () => { setTheme('mercury'); b.classList.add('on'); a.classList.remove('on'); }, true);
    (themeName === 'ice' ? a : b).classList.add('on'); btn('BACK', close);
  } else if (it.kind === 'sound') {
    pLcd.append(h('h2', '', 'SOUND'), h('p', '', 'Menu chimes are made live in your browser. No files.'));
    const a = btn('ON', () => { sfxOn = true; a.classList.add('on'); b.classList.remove('on'); sfx.ok(); }, true), b = btn('OFF', () => { sfxOn = false; b.classList.add('on'); a.classList.remove('on'); }, true);
    (sfxOn ? a : b).classList.add('on'); btn('BACK', close);
  } else {
    pLcd.append(h('h2', '', 'SANKTUARY CONSOLE'), h('p', '', 'Prototype 0.1. A 3D front end for the Sanktuary network: chrome, ice and light. Every section opens the live Sanktuary OS for now.'));
    btn('BACK', close);
  }
  panel.classList.add('on'); panel.setAttribute('aria-hidden', 'false');
}
function close() { if (state !== 'panel') return; cancelAnimationFrame(vizRaf); sfx.back(); state = 'menu'; panel.classList.remove('on'); panel.setAttribute('aria-hidden', 'true'); }
$('p-close').addEventListener('click', e => { e.stopPropagation(); close(); });
panel.addEventListener('click', e => { if (e.target === panel) close(); });

// ------------------------------------------------------------------ theme switching (tweened)
const cur: Record<string, THREE.Color> = {}, tgt: Record<string, THREE.Color> = {};
for (const k of ['top', 'mid', 'bot', 'ribbon', 'arc', 'spark']) { cur[k] = new THREE.Color(); tgt[k] = new THREE.Color(); }
function setTheme(n: string, instant = false) {
  themeName = n; localStorage.setItem('skc-theme', n); const th = THEMES[n];
  for (const k in tgt) tgt[k].set((th as unknown as Record<string, string>)[k]);
  if (instant) for (const k in cur) cur[k].copy(tgt[k]);
  renderer.toneMappingExposure = th.exposure; buildEnv(th);
  document.body.classList.toggle('mercury', n === 'mercury');
  halo.material.opacity = n === 'mercury' ? .55 : .9;
}
setTheme(themeName, true);

// ------------------------------------------------------------------ input
function confirm() { if (state === 'gate') return start(); if (state === 'boot') return skipBoot(); nav('ok'); }
function back() { nav('back'); }
addEventListener('keydown', e => {
  if (state === 'gate') { start(); return; }
  if (state === 'boot') { skipBoot(); return; }
  const k = e.key;
  const m: Record<string, Parameters<typeof nav>[0]> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'ok', Escape: 'back', Backspace: 'back' };
  if (m[k]) { nav(m[k]); e.preventDefault(); }
});
gate.addEventListener('click', () => start());
let tStart: { x: number; y: number; t: number } | null = null, wheelLock = 0;
addEventListener('pointerdown', e => { tStart = { x: e.clientX, y: e.clientY, t: performance.now() }; });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
addEventListener('pointerup', e => {
  if (!tStart) return; const dx = e.clientX - tStart.x, dy = e.clientY - tStart.y; tStart = null;
  if (state === 'boot') { skipBoot(); return; }
  if (state !== 'menu') return;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { nav(dx < 0 ? 'right' : 'left'); return; }
  if (Math.abs(dy) > 30) { const n = Math.max(1, Math.round(Math.abs(dy) / 90)), k = dy < 0 ? 'down' : 'up'; for (let j = 0; j < n; j++) nav(k); return; }
  // tap on a 3D icon
  ndc.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(icons, true)[0];
  if (hit) { let o: THREE.Object3D | null = hit.object; while (o && o.userData.cat === undefined) o = o.parent; const i = icons.indexOf(o as THREE.Group); if (i >= 0) { if (i === cat) setFocus('items'); else goCat(i); } }
});
addEventListener('wheel', e => { if (state !== 'menu' || performance.now() < wheelLock) return; wheelLock = performance.now() + 160; if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) nav(e.deltaX > 0 ? 'right' : 'left'); else nav(e.deltaY > 0 ? 'down' : 'up'); }, { passive: true });
// pointer parallax
const par = new THREE.Vector2(); addEventListener('pointermove', e => { par.set(e.clientX / W - .5, e.clientY / H - .5); });

// gamepad
let padLock = 0, padPrev: boolean[] = [];
function pollPad(now: number) {
  const p = navigator.getGamepads?.()[0]; if (!p) return;
  const b = (i: number) => !!p.buttons[i]?.pressed, ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
  const L = b(14) || ax < -.5, R = b(15) || ax > .5, U = b(12) || ay < -.5, D = b(13) || ay > .5;
  if (now > padLock && (L || R || U || D)) { nav(L ? 'left' : R ? 'right' : U ? 'up' : 'down'); padLock = now + 200; }
  if (!L && !R && !U && !D) padLock = 0;
  if (b(0) && !padPrev[0]) confirm(); if (b(1) && !padPrev[1]) back(); if (b(9) && !padPrev[9]) confirm();
  padPrev = p.buttons.map(x => x.pressed);
}

// ------------------------------------------------------------------ boot flow
function start() {
  if (state !== 'gate') return; audio(); actx!.resume();
  gate.classList.add('gone'); state = 'boot'; bootStart = performance.now();
  sfx.boot();
}
function skipBoot() { if (state === 'boot' && (performance.now() - bootStart) / 1000 < 3.2) bootStart = performance.now() - 3200; }
function bootUI(t: number) {
  // 3.2s flash, 3.4-5.6 wordmark over the menu scene, then menu
  flash.style.opacity = String(t < 3.2 ? Math.max(0, (t - 2.7) / .5) : Math.max(0, 1 - (t - 3.25) / .9));
  mark.style.opacity = String(t < 3.3 ? 0 : t < 4.8 ? Math.min(1, (t - 3.3) / .5) : Math.max(0, 1 - (t - 4.8) / .7));
  mark.style.transform = `scale(${1 + (t - 3.3) * .015})`;
  if (t > 5.2) { state = 'menu'; ui.classList.add('on'); mark.style.opacity = '0'; flash.style.opacity = '0'; }
}

// ------------------------------------------------------------------ clock
function tickClock() { const d = new Date(); clock.textContent = `${d.getMonth() + 1}/${d.getDate()}  ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`; }
tickClock(); setInterval(tickClock, 15000);

// ------------------------------------------------------------------ loop
renderList();
if (Q.has('skip')) { gate.classList.add('gone'); state = 'menu'; ui.classList.add('on'); }
const camP = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(clockT.getDelta(), .05), t = clockT.elapsedTime;
  pollPad(now);
  if (state === 'gate') { renderer.render(boot, bootCam); bootFrame(0); return; }
  const bt = (now - bootStart) / 1000;
  if (state === 'boot') { bootUI(bt); if (bt < 3.25) { bootFrame(bt); renderer.render(boot, bootCam); return; } }

  // menu scene
  for (const k in cur) cur[k].lerp(tgt[k], .06);
  const su = (sky.material as THREE.ShaderMaterial).uniforms; su.top.value.copy(cur.top); su.mid.value.copy(cur.mid); su.bot.value.copy(cur.bot); su.time.value = t;
  ribbons.forEach(r => { const u = (r.material as THREE.ShaderMaterial).uniforms; u.time.value = t; u.col.value.copy(cur.ribbon); });
  arcMat.uniforms.time.value = t; arcMat.uniforms.col.value.copy(cur.arc);
  spkMat.uniforms.time.value = t; spkMat.uniforms.col.value.copy(cur.spark);
  planets.forEach(p => { p.g.position.y = p.base.y + Math.sin(t * .4 + p.ph) * .25; p.g.rotation.y = t * .08 + p.ph; });

  spin += (catGo * STEP - spin) * Math.min(1, dt * 6);
  runners.forEach((m, i) => { const a = i / runners.length * Math.PI * 2 - t * .15; m.position.set(0, Math.sin(a) * R * 1.07, Math.cos(a) * R * 1.07); });
  icons.forEach((ic, i) => {
    const on = i === cat, rel = i * STEP - spin, front = Math.cos(rel);
    ic.userData.front = front; ic.userData.side = Math.sin(rel);
    ic.position.set(0, -Math.sin(rel) * R, front * R);
    const s = (on ? 1.2 : .26 + .3 * Math.max(0, front)) * iconScale;
    ic.scale.lerp(V.set(s, s, s), Math.min(1, dt * 10));
    const u = ic.userData as { ry?: number }; u.ry = u.ry ?? 0;
    if (on) u.ry += dt * .9; else { u.ry = u.ry % (Math.PI * 2); u.ry += (Math.sin(t * .5 + i) * .35 - u.ry) * .06; }
    ic.rotation.y = u.ry - wheel.rotation.y; ic.rotation.x = Math.sin(t * .7 + i) * .12;
  });
  icons[cat].getWorldPosition(halo.position); halo.position.z -= .5; halo.scale.setScalar(2.4 * iconScale * (1 + Math.sin(t * 2) * .04));

  camP.set(par.x * .4, -par.y * .25, 10); camera.position.lerp(camP, .04); camera.lookAt(par.x * .4, 0, 0);
  renderer.render(scene, camera);
  if (state === 'menu' || state === 'panel' || state === 'boot') placeDom();
});
