// Renaissance Radio orb: a liquid-metal ball that spikes like ferrofluid, swells on the kick
// and ripples on the highs. One displaced sphere on a physical material (normals rebuilt in the
// vertex shader), a cheap fresnel glass shell, a chrome environment built in code. No textures.
import * as THREE from 'three';

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('gl') as HTMLCanvasElement;

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
camera.position.set(0, 0, 6.2);

// ---------------------------------------------------------------- themes
const THEMES = {
  ice: { top: '#f4f8ff', mid: '#a9c4ff', bot: '#2a4fd6', hi: '#ffffff', lo: '#2a4fd6', orb: '#0c1230', glow: '#9fd0ff', exp: 1.05 },
  mercury: { top: '#05061a', mid: '#161c66', bot: '#000006', hi: '#c9d2ff', lo: '#1a2280', orb: '#05060f', glow: '#7f8cff', exp: 1.2 },
};
type ThemeName = keyof typeof THEMES;
let theme: ThemeName = 'ice';
let setMix: (v: number) => void = () => {};

const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float y = vP.y;
    vec3 c = y > 0.0 ? mix(mid, top, smoothstep(0., .6, y)) : mix(mid, bot, smoothstep(0., .5, -y)); gl_FragColor = vec4(c, 1.); }`,
}));
scene.add(sky);

const pmrem = new THREE.PMREMGenerator(renderer);
let envRT: THREE.WebGLRenderTarget | null = null;
function buildEnv(hi: string, lo: string) {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { hi: { value: new THREE.Color(hi) }, lo: { value: new THREE.Color(lo) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 hi, lo; varying vec3 vP; void main(){ float y = vP.y;
      vec3 c = mix(lo * .08, lo * .6, smoothstep(-.7, 0., y));
      c = mix(c, hi * 1.8, smoothstep(-.02, .03, y) * (1. - smoothstep(.03, .22, y)));
      c = mix(c, mix(lo, hi, .5), smoothstep(.25, .95, y)); gl_FragColor = vec4(c, 1.); }`,
  })));
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(hi).multiplyScalar(5) });
  for (const [x, y, z, w, h] of [[0, 7, 2, 9, 1], [-7, 2, 1, .8, 7], [7, 1, -3, 1.2, 6], [3, -1, 7, 3, .4], [-4, 5, -6, 2, 2]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), strip); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
  }
  envRT?.dispose(); envRT = pmrem.fromScene(es, .015); scene.environment = envRT.texture;
}

// ---------------------------------------------------------------- the orb
const SPIKES = 96;
const spikeDirs: THREE.Vector3[] = [];
for (let i = 0; i < SPIKES; i++) { // fibonacci sphere, then a little jitter so it reads organic
  const y = 1 - (i + .5) / SPIKES * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  spikeDirs.push(new THREE.Vector3(Math.cos(a) * r + (Math.random() - .5) * .08, y, Math.sin(a) * r + (Math.random() - .5) * .08).normalize());
}
const U = {
  uFerro: { value: .5 }, uTime: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uKick: { value: 0 },
  uSpikes: { value: spikeDirs }, uSpin: { value: new THREE.Matrix3() },
};
const NOISE = /* glsl */`
vec4 permute(vec4 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z); vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}`;
const SURF = /* glsl */`
uniform float uFerro, uTime, uBass, uMid, uHigh, uKick; uniform vec3 uSpikes[${SPIKES}]; uniform mat3 uSpin;
${NOISE}
// radius of the liquid surface in direction d
float radiusAt(vec3 d){
  float t = uTime;
  float r = 1.0 + uKick * 0.10;                                        // swell on the kick
  float liq = 1.0 - uFerro;
  r += snoise(d * 1.3 + vec3(0., t * .25, 0.)) * (0.04 + uBass * (0.14 + liq * 0.16)); // slow liquid wobble
  r += snoise(d * 2.2 + vec3(t * .4, 0., t * .3)) * liq * (0.02 + uMid * 0.09);       // sloshing lobes
  r += snoise(d * 4.0 - vec3(t * .6)) * (0.008 + uHigh * 0.03);         // fine ripples on the highs
  r += sin(dot(d, vec3(0., 1., 0.)) * 18.0 - t * 6.0) * uHigh * 0.012;  // travelling rings
  // ferrofluid: sharp cones that grow with the bass and mids
  vec3 sd = uSpin * d; float sp = 0.0;
  for (int i = 0; i < ${SPIKES}; i++) {
    float c = dot(sd, uSpikes[i]); if (c < 0.9) continue;
    float ang = sqrt(max(0.0, 2.0 * (1.0 - c)));                          // angle to the spike axis
    float w = 0.16; float h = max(0.0, 1.0 - ang / w);
    float jitter = 0.75 + 0.25 * sin(t * 3.0 + float(i) * 1.7);
    sp = max(sp, h * h * (1.5 - 0.5 * h) * jitter);
  }
  r += sp * (0.02 + uBass * 0.55 + uMid * 0.25) * uFerro;
  return r;
}
vec3 surf(vec3 d){ return d * radiusAt(d); }
`;

const orbMat = new THREE.MeshPhysicalMaterial({ color: THEMES.ice.orb, metalness: 1, roughness: .07, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.25 });
orbMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = SURF + sh.vertexShader
    .replace('#include <beginnormal_vertex>', `
      vec3 dirN = normalize(position);
      vec3 Pd = surf(dirN);
      vec3 tt = normalize(cross(dirN, abs(dirN.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.)));
      vec3 bb = cross(dirN, tt); float e = 0.012;
      vec3 P1 = surf(normalize(dirN + tt * e)); vec3 P2 = surf(normalize(dirN + bb * e));
      vec3 objectNormal = normalize(cross(P1 - Pd, P2 - Pd));
      if (dot(objectNormal, dirN) < 0.0) objectNormal = -objectNormal;
      #ifdef USE_TANGENT
      vec3 objectTangent = tt;
      #endif`)
    .replace('#include <begin_vertex>', 'vec3 transformed = Pd;');
};
const detail = Math.min(innerWidth, innerHeight) < 600 ? 72 : 110;
const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), orbMat);
scene.add(orb);

// glass shell: fresnel rim only, so it reads as a clear bubble around the liquid
const shellMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { col: { value: new THREE.Color(THEMES.ice.glow) }, uKick: U.uKick, uTime: U.uTime },
  vertexShader: `uniform float uKick, uTime; varying vec3 vN, vV;
    void main(){ vec3 p = position * (1.0 + uKick * .05 + sin(uTime * .8) * .01); vec4 mv = modelViewMatrix * vec4(p, 1.);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 col; varying vec3 vN, vV;
    void main(){ float f = pow(1. - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(col * (0.6 + f * 1.6), f * .55); }`,
});
const shell = new THREE.Mesh(new THREE.SphereGeometry(1.62, 64, 32), shellMat);
scene.add(shell);

// soft halo behind and a contact glow below
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(170,210,255,.5)'); r.addColorStop(1, 'rgba(80,140,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 }));
halo.position.set(0, .3, -1.5); halo.scale.setScalar(6); scene.add(halo);
const pool = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .35 }));
pool.rotation.x = -Math.PI / 2; pool.position.y = -1.65; scene.add(pool);

// ---------------------------------------------------------------- audio
let ctx: AudioContext | null = null, an: AnalyserNode, out: GainNode;
const fbuf = new Uint8Array(1024);
function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC(); out = ctx.createGain(); an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .6;
  out.connect(an); an.connect(ctx.destination); return ctx;
}
// demo beat: kick, sub bass, hats, a chord stab; enough low end to make the spikes stand up
const demo = { on: false, step: 0, next: 0, timer: 0 };
function tone(f: number, dur: number, vol: number, type: OscillatorType, t: number, to?: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
}
let noiseBuf: AudioBuffer | null = null;
function hat(t: number, v: number) {
  if (!noiseBuf) { noiseBuf = ctx!.createBuffer(1, 4096, ctx!.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(); n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7500;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + .07);
}
const BASS = [38, 38, 41, 36]; const CH = [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const mf = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function demoTick() {
  const sp = 60 / 92 / 4; // 16ths at 92 bpm
  while (demo.next < ctx!.currentTime + .12) {
    const s = demo.step % 16, bar = Math.floor(demo.step / 16) % 4, t = demo.next;
    if (s === 0 || s === 7 || s === 10) tone(120, .4, .9, 'sine', t, 38);                     // kick
    if (s === 4 || s === 12) { hat(t, .25); tone(190, .12, .25, 'triangle', t, 120); }          // snare-ish
    if (s % 2 === 0) hat(t, s % 4 === 2 ? .12 : .06);
    if (s === 0 || s === 6 || s === 10) tone(mf(BASS[bar]), sp * 5, .5, 'sawtooth', t, mf(BASS[bar]) * .99); // bass
    if (s === 0) CH[bar].forEach(m => tone(mf(m), sp * 14, .06, 'triangle', t));
    if (s === 14) CH[bar].forEach(m => tone(mf(m + 12), sp * 2, .05, 'sine', t));
    demo.next += sp; demo.step++;
  }
}
function startDemo() { audio(); ctx!.resume(); stopFile(); demo.on = true; demo.next = ctx!.currentTime + .05; demo.step = 0; clearInterval(demo.timer); demo.timer = window.setInterval(demoTick, 25); }
function stopDemo() { demo.on = false; clearInterval(demo.timer); }
let el: HTMLAudioElement | null = null, elSrc: MediaElementAudioSourceNode | null = null;
function stopFile() { if (el) el.pause(); }

// ---------------------------------------------------------------- ui
const play = $('play') as HTMLButtonElement, now = $('now'), hint = $('hint');
const playing = () => demo.on || (!!el && !el.paused);
function sync() { play.textContent = playing() ? 'PAUSE' : 'PLAY'; hint.style.opacity = playing() ? '0' : '.55'; }
play.addEventListener('click', () => {
  if (playing()) { stopDemo(); stopFile(); }
  else if (el && el.src) { audio(); ctx!.resume(); el.play(); }
  else startDemo();
  sync();
});
($('file') as HTMLInputElement).addEventListener('change', e => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
  audio(); ctx!.resume(); stopDemo();
  if (!el) { el = new Audio(); el.loop = true; elSrc = ctx!.createMediaElementSource(el); elSrc.connect(out); el.addEventListener('pause', sync); el.addEventListener('play', sync); }
  el.src = URL.createObjectURL(f); now.textContent = f.name.replace(/\.[^.]+$/, ''); el.play().then(sync, sync);
});
const mix = $('mix') as HTMLInputElement;
setMix = (v: number) => {
  U.uFerro.value = v; const th = THEMES[theme];
  // liquid glass at 0, black ferrofluid at 1
  orbMat.transmission = (1 - v) * .95; orbMat.thickness = 1.6; orbMat.ior = 1.33;
  orbMat.metalness = .15 + v * .85; orbMat.roughness = .04 + v * .03;
  orbMat.color.set(th.orb).lerp(new THREE.Color('#dbe8ff'), 1 - v);
  orbMat.attenuationColor.set(th.glow); orbMat.attenuationDistance = 2.5;
};
mix.addEventListener('input', () => setMix(+mix.value / 100));
$('theme').addEventListener('click', () => setTheme(theme === 'ice' ? 'mercury' : 'ice'));

function setTheme(n: ThemeName) {
  theme = n; const th = THEMES[n];
  const u = (sky.material as THREE.ShaderMaterial).uniforms; u.top.value.set(th.top); u.mid.value.set(th.mid); u.bot.value.set(th.bot);
  orbMat.color.set(th.orb); shellMat.uniforms.col.value.set(th.glow); renderer.toneMappingExposure = th.exp; buildEnv(th.hi, th.lo);
  setMix(U.uFerro.value); document.body.classList.toggle('mercury', n === 'mercury'); $('theme').textContent = n === 'ice' ? 'MERCURY' : 'ICE';
}
setTheme(new URLSearchParams(location.search).get('theme') === 'mercury' ? 'mercury' : 'ice');

// drag to turn the orb
let drag: { x: number; y: number } | null = null; const turn = new THREE.Vector2(.3, 0), turnV = new THREE.Vector2(0, .0025);
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag) return; turnV.set((e.clientY - drag.y) * .0004, (e.clientX - drag.x) * .0004); drag = { x: e.clientX, y: e.clientY }; });

function layout() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  camera.position.z = camera.aspect < .8 ? 8.4 : 6.2; camera.updateProjectionMatrix();
}
addEventListener('resize', layout); layout();

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock(); const spinM = new THREE.Matrix4(), e3 = new THREE.Euler();
let bass = 0, mid = 0, high = 0, kick = 0, lastBass = 0;
const band = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += fbuf[i]; return s / ((b - a) * 255); };
const ease = (v: number, target: number, up: number, down: number) => v + (target - v) * (target > v ? up : down);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (ctx && playing()) an.getByteFrequencyData(fbuf); else fbuf.fill(0);
  const hz = ctx ? ctx.sampleRate / 2048 : 21.5;
  const b = band(Math.round(30 / hz), Math.round(150 / hz)), m = band(Math.round(300 / hz), Math.round(2000 / hz)), h = band(Math.round(4000 / hz), Math.round(12000 / hz));
  bass = ease(bass, b, .35, .08); mid = ease(mid, m, .3, .08); high = ease(high, h * 1.6, .4, .1);
  if (b - lastBass > .08) kick = 1; lastBass = b; kick = Math.max(0, kick - dt * 4);
  U.uTime.value = t; U.uBass.value = bass; U.uMid.value = mid; U.uHigh.value = high; U.uKick.value = kick;

  // spike field drifts slowly so the cones crawl over the surface like real ferrofluid
  e3.set(t * .07, t * .11, 0); spinM.makeRotationFromEuler(e3); U.uSpin.value.setFromMatrix4(spinM);
  if (!drag) turnV.multiplyScalar(.96);
  turn.x += turnV.x + 0; turn.y += turnV.y + .0015;
  orb.rotation.set(turn.x, turn.y, 0);
  orb.position.y = .3 + Math.sin(t * .9) * .08; shell.position.y = orb.position.y;
  halo.material.opacity = .4 + bass * .5; (pool.material as THREE.MeshBasicMaterial).opacity = .25 + bass * .4;
  renderer.render(scene, camera);
});
