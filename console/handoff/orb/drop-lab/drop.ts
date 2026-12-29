// Renaissance Radio drop: a clear water drop floating on sound, raymarched in one fragment shader.
// It refracts a code-built studio environment (two surfaces, real thickness for the blue tint),
// stretches into a peanut, folds into 3 to 6 lobes picked by the music, and a small satellite
// droplet drifts in on kicks and merges through a liquid neck (smooth union).
import * as THREE from 'three';

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
const DPR = Math.min(devicePixelRatio, innerWidth < 700 ? 1.25 : 1.5);
renderer.setPixelRatio(DPR);

const U = {
  uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAspect: { value: 1 },
  uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uKick: { value: 0 },
  uLobes: { value: 0 }, uN: { value: 3 }, uN2: { value: 4 }, uNMix: { value: 0 },
  uStretch: { value: 0 }, uSat: { value: new THREE.Vector4(1.6, .4, 0, .32) },
  uRot: { value: new THREE.Matrix3() }, uBlue: { value: .45 }, uNight: { value: 0 }, uLift: { value: .25 },
};

const frag = /* glsl */`
precision highp float;
uniform vec2 uRes; uniform float uTime, uAspect, uBass, uMid, uHigh, uKick, uLobes, uN, uN2, uNMix, uStretch, uBlue, uNight, uLift;
uniform vec4 uSat; uniform mat3 uRot;
varying vec2 vUv;

float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }

// the drop: sphere -> peanut (stretch) -> lobed star (harmonics), plus a merging satellite
float sdDrop(vec3 p){
  float k = uAspect < 1. ? 1.95 : 1.55; p *= k;
  vec3 q = uRot * p;
  // peanut: two spheres pulled apart along x with a smooth neck
  float s = uStretch * .55;
  float body = smin(length(q - vec3(s, 0., 0.)) - (1. - s * .45), length(q + vec3(s, 0., 0.)) - (1. - s * .45), .55);
  // harmonic lobes around y, strongest at the equator, drop flattens as lobes grow
  float ang = atan(q.z, q.x); float rxz = length(q.xz);
  float eq = rxz * rxz / (dot(q, q) + .05);                  // 1 at the equator, 0 at the poles, smooth
  float lobes = mix(cos(uN * ang), cos(uN2 * ang), uNMix);
  body -= uLobes * .2 * lobes * eq;
  body += uLobes * .10 * q.y * q.y;                          // flatten into a disc as it folds
  // liquid shiver
  body -= .025 * (uHigh + .2) * sin(q.x * 7. + uTime * 5.) * sin(q.y * 6. - uTime * 4.) * sin(q.z * 8. + uTime * 3.);
  body -= uKick * .05;
  float sat = length(p - uSat.xyz) - uSat.w;
  return smin(body, sat, .38) * .7 / k;                          // .7 keeps the march safe on lobes
}
vec3 nrm(vec3 p){ vec2 e = vec2(.0015, 0.); return normalize(vec3(sdDrop(p + e.xyy) - sdDrop(p - e.xyy), sdDrop(p + e.yxy) - sdDrop(p - e.yxy), sdDrop(p + e.yyx) - sdDrop(p - e.yyx))); }

// studio environment: sky gradient, a bright horizon band and softbox strips for crisp highlights
vec3 env(vec3 d){
  vec3 top = mix(vec3(.93,.96,1.), vec3(.03,.035,.12), uNight), mid = mix(vec3(.55,.68,1.), vec3(.09,.11,.38), uNight), bot = mix(vec3(.1,.22,.75), vec3(.0,.0,.03), uNight);
  vec3 c = d.y > 0. ? mix(mid, top, smoothstep(0., .6, d.y)) : mix(mid, bot, smoothstep(0., .45, -d.y));
  c += mix(vec3(1.), vec3(.65,.7,1.), uNight) * smoothstep(.06, .0, abs(d.y - .02)) * .9;
  // softboxes (rectangles on a sphere)
  vec2 a = vec2(atan(d.x, -d.z), d.y);
  c += smoothstep(.03, .0, max(abs(a.x - .7) - .16, abs(a.y - .55) - .05)) * 3.;
  c += smoothstep(.03, .0, max(abs(a.x + 1.0) - .05, abs(a.y - .2) - .32)) * 2.2;
  c += smoothstep(.04, .0, max(abs(a.x - 2.6) - .3, abs(a.y + .05) - .04)) * 1.6;
  return c;
}
vec3 bg(vec2 uv){ vec3 d = normalize(vec3((uv - .5) * vec2(uAspect, 1.) * .9, -1.)); vec3 c = env(d * vec3(1., .6, 1.)) * .9;
  float v = length(uv - vec2(.5, .55)); return c * (1. - v * .35); }

void main(){
  vec2 uv = vUv; vec3 ro = vec3(0., -uLift, 5.2); vec3 rd = normalize(vec3((uv - .5) * vec2(uAspect, 1.), -1.45));
  vec3 col = bg(uv);
  // soft shadow-glow on the floor plane look: a dark pool under the drop
  float t = 0.; float hit = 0.;
  for (int i = 0; i < 90; i++) { float d = sdDrop(ro + rd * t); if (d < .001) { hit = 1.; break; } t += d; if (t > 12.) break; }
  if (hit > .5) {
    vec3 p = ro + rd * t, n = nrm(p);
    float fr = .04 + .96 * pow(1. - max(0., dot(-rd, n)), 5.);
    vec3 refl = env(reflect(rd, n));
    // into the water, march to the far side for thickness and the second bend
    vec3 r1 = refract(rd, n, 1. / 1.33); vec3 pi = p - n * .01; float ti = 0.;
    for (int i = 0; i < 48; i++) { float d = -sdDrop(pi + r1 * ti); ti += max(d, .01); if (d < .001) break; if (ti > 4.) break; }
    vec3 pe = pi + r1 * ti, ne = -nrm(pe);
    vec3 r2 = refract(r1, ne, 1.33); if (dot(r2, r2) < .01) r2 = reflect(r1, ne);   // total internal reflection
    vec3 seen = env(r2);
    // flip the background through the drop like a lens
    vec3 tint = mix(vec3(1.), vec3(.35, .72, 1.), uBlue);
    vec3 absorb = exp(-ti * (1. - tint) * (.6 + uBlue * 1.2));
    vec3 inner = seen * absorb;
    col = mix(inner, refl, fr);
    col += pow(max(0., dot(reflect(rd, n), normalize(vec3(.5, .8, .4)))), 180.) * 1.6;  // a sharp key glint
  }
  // vignette + filmic-ish curve
  col = col / (1. + col * .18); col = pow(col, vec3(.95));
  gl_FragColor = vec4(col, 1.);
}`;

const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: U, fragmentShader: frag,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
})));

function layout() {
  renderer.setSize(innerWidth, innerHeight, false);
  U.uRes.value.set(innerWidth * DPR, innerHeight * DPR); U.uAspect.value = innerWidth / innerHeight;
  U.uLift.value = innerWidth < innerHeight ? .55 : .4;
}
addEventListener('resize', layout); layout();

// ---------------------------------------------------------------- audio (same as the orb test)
let ctx: AudioContext | null = null, an: AnalyserNode, out: GainNode;
const fbuf = new Uint8Array(1024);
function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC(); out = ctx.createGain(); an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .6;
  out.connect(an); an.connect(ctx.destination); return ctx;
}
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
  const sp = 60 / 92 / 4;
  while (demo.next < ctx!.currentTime + .12) {
    const s = demo.step % 16, bar = Math.floor(demo.step / 16) % 4, t = demo.next, sec = Math.floor(demo.step / 64) % 2;
    if (s === 0 || s === 7 || s === 10) tone(120, .4, .9, 'sine', t, 38);
    if (s === 4 || s === 12) { hat(t, .25); tone(190, .12, .25, 'triangle', t, 120); }
    if (s % 2 === 0) hat(t, s % 4 === 2 ? .12 : .06);
    if (s === 0 || s === 6 || s === 10) tone(mf(BASS[bar]), sp * 5, .5, 'sawtooth', t, mf(BASS[bar]) * .99);
    if (s === 0) CH[bar].forEach(m => tone(mf(m + sec * 12), sp * 14, .06, 'triangle', t));   // second half brighter
    if (sec && s % 3 === 0) tone(mf(CH[bar][s % 3] + 24), sp * 1.5, .04, 'square', t);
    demo.next += sp; demo.step++;
  }
}
function startDemo() { audio(); ctx!.resume(); if (el) el.pause(); demo.on = true; demo.next = ctx!.currentTime + .05; demo.step = 0; clearInterval(demo.timer); demo.timer = window.setInterval(demoTick, 25); }
function stopDemo() { demo.on = false; clearInterval(demo.timer); }
let el: HTMLAudioElement | null = null;

const play = $('play') as HTMLButtonElement, now = $('now'), hint = $('hint');
const playing = () => demo.on || (!!el && !el.paused);
function sync() { play.textContent = playing() ? 'PAUSE' : 'PLAY'; hint.style.opacity = playing() ? '0' : '.55'; }
play.addEventListener('click', () => { if (playing()) { stopDemo(); el?.pause(); } else if (el && el.src) { audio(); ctx!.resume(); el.play(); } else startDemo(); sync(); });
($('file') as HTMLInputElement).addEventListener('change', e => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
  audio(); ctx!.resume(); stopDemo();
  if (!el) { el = new Audio(); el.loop = true; ctx!.createMediaElementSource(el).connect(out); el.addEventListener('pause', sync); el.addEventListener('play', sync); }
  el.src = URL.createObjectURL(f); now.textContent = f.name.replace(/\.[^.]+$/, ''); el.play().then(sync, sync);
});
let night = 0, nightT = 0;
$('theme').addEventListener('click', () => { nightT = nightT ? 0 : 1; document.body.classList.toggle('mercury', !!nightT); $('theme').textContent = nightT ? 'ICE' : 'MERCURY'; });
const mix = $('mix') as HTMLInputElement; mix.addEventListener('input', () => { U.uBlue.value = +mix.value / 100; });
if (new URLSearchParams(location.search).get('theme') === 'mercury') $('theme').click();

// drag to turn
let drag: { x: number; y: number } | null = null; const turn = new THREE.Vector2(.25, 0), turnV = new THREE.Vector2(0, .004);
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag) return; turnV.set((e.clientY - drag.y) * .0005, (e.clientX - drag.x) * .0005); drag = { x: e.clientX, y: e.clientY }; });

// ---------------------------------------------------------------- motion
const clock = new THREE.Clock(), M = new THREE.Matrix4(), E = new THREE.Euler();
let bass = 0, mid = 0, high = 0, kick = 0, lastBass = 0, cent = 0, lobes = 0, stretch = 0, n = 3, n2 = 3, nMix = 1, hold = 0;
let satA = 0, satR = 1.9, merge = 0;
const band = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += fbuf[i]; return s / ((b - a) * 255); };
const ease = (v: number, tg: number, up: number, dn: number) => v + (tg - v) * (tg > v ? up : dn);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (ctx && playing()) an.getByteFrequencyData(fbuf); else fbuf.fill(0);
  const hz = ctx ? ctx.sampleRate / 2048 : 21.5;
  const b = band(Math.round(30 / hz), Math.round(150 / hz)), m = band(Math.round(300 / hz), Math.round(2000 / hz)), h = band(Math.round(4000 / hz), Math.round(12000 / hz));
  bass = ease(bass, b, .35, .06); mid = ease(mid, m, .3, .06); high = ease(high, h * 1.6, .4, .08);
  let isKick = false; if (b - lastBass > .08) { kick = 1; isKick = true; } lastBass = b; kick = Math.max(0, kick - dt * 3.5);
  // brightness (spectral centroid) picks the harmonic: darker = 3 lobes, brighter = up to 6
  let num = 0, den = 0; for (let i = 2; i < 400; i++) { num += i * fbuf[i]; den += fbuf[i]; }
  cent = ease(cent, den ? num / den * hz : 0, .05, .05);
  const want = THREE.MathUtils.clamp(Math.round(3 + (cent - 500) / 500), 3, 6);
  hold -= dt;
  if (want !== n2 && hold <= 0 && nMix >= 1) { n = n2; n2 = want; nMix = 0; hold = 1.6; }
  nMix = Math.min(1, nMix + dt * 1.4);
  const on = playing() ? 1 : 0;
  lobes = ease(lobes, on * Math.min(1, .2 + bass * .9 + mid * .3), .12, .04);
  // the peanut: mids stretch it, kicks snap it back
  stretch = ease(stretch, on * Math.min(.8, mid * 1.4) * (.5 + .5 * Math.sin(t * .4)), .06, .05);
  // satellite: orbits, falls in on a kick, merges through a neck, then is flung back out
  if (isKick && Math.random() < .5) merge = 1;
  merge = Math.max(0, merge - dt * .7);
  satA += dt * (.35 + bass * .8); satR = THREE.MathUtils.lerp(2.1, .75, Math.sin(merge * Math.PI) ** .7);
  const satSize = on ? .24 + bass * .08 : .14;
  U.uSat.value.set(Math.cos(satA) * satR, Math.sin(satA * .7) * .5, Math.sin(satA) * satR * .6, satSize * (1 - Math.sin(merge * Math.PI) * .35));
  U.uTime.value = t; U.uBass.value = bass; U.uMid.value = mid; U.uHigh.value = high; U.uKick.value = kick;
  U.uLobes.value = lobes; U.uN.value = n; U.uN2.value = n2; U.uNMix.value = nMix * nMix * (3 - 2 * nMix); U.uStretch.value = stretch;
  if (!drag) turnV.multiplyScalar(.96);
  turn.x += turnV.x; turn.y += turnV.y + .002;
  E.set(turn.x + Math.sin(t * .3) * .15, turn.y, Math.sin(t * .23) * .1); M.makeRotationFromEuler(E); U.uRot.value.setFromMatrix4(M);
  night += (nightT - night) * .08; U.uNight.value = night;
  renderer.render(scene, cam);
});
