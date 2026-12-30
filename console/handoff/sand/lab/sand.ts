// Renaissance Radio sand: grains on a vibrating plate gather on the still lines of the plate's
// vibration (Chladni figures). The dominant note picks the figure, loudness shakes the plate, kicks
// throw the sand, and each figure that settles is written into a strip of glyphs, like a script.
const $ = (id: string) => document.getElementById(id)!;
const plate = $('plate') as HTMLCanvasElement;
const g = plate.getContext('2d')!;
const phone = innerWidth < 700;
const RES = phone ? 360 : 520;                         // backing pixels; CSS scales it up (grainy on purpose)
plate.width = plate.height = RES;
const N = phone ? 22000 : 42000;
const px = new Float32Array(N), py = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
for (let i = 0; i < N; i++) { px[i] = Math.random() * 2 - 1; py[i] = Math.random() * 2 - 1; }
const img = g.createImageData(RES, RES);
const acc = new Float32Array(RES * RES);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- the plate
// square plate figure: f = sin(n·πu)·sin(m·πv) + s·sin(m·πu)·sin(n·πv), u,v in 0..1
type Fig = { n: number; m: number; s: number };
const FIGS: Fig[] = [];
for (const [n, m] of [[3,5],[2,7],[3,7],[4,7],[5,7],[1,7],[3,9],[5,9],[7,9],[2,9],[4,9],[6,7],[5,8],[3,8],[7,8],[1,9],[6,9],[8,9],[5,11],[7,11]]) for (const s of [1, -1]) FIGS.push({ n, m, s });
let A: Fig = FIGS[2], B: Fig = FIGS[2], blend = 1;
const PI = Math.PI;
function fval(F: Fig, u: number, v: number) {
  return Math.sin(F.n * PI * u) * Math.sin(F.m * PI * v) + F.s * Math.sin(F.m * PI * u) * Math.sin(F.n * PI * v);
}
function fgrad(F: Fig, u: number, v: number, out: number[]) {
  const n = F.n * PI, m = F.m * PI;
  const sn = Math.sin(n * u), cn = Math.cos(n * u), sm = Math.sin(m * v), cm = Math.cos(m * v);
  const sm2 = Math.sin(m * u), cm2 = Math.cos(m * u), sn2 = Math.sin(n * v), cn2 = Math.cos(n * v);
  out[0] = sn * sm + F.s * sm2 * sn2;
  out[1] = n * cn * sm + F.s * m * cm2 * sn2;          // d/du
  out[2] = m * sn * cm + F.s * n * sm2 * cn2;          // d/dv
}
const ga = [0, 0, 0], gb = [0, 0, 0];

// ---------------------------------------------------------------- audio (demo beat or your track)
let ctx: AudioContext | null = null, an: AnalyserNode, out: GainNode;
const fbuf = new Uint8Array(2048);
function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC(); out = ctx.createGain(); an = ctx.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = .5;
  out.connect(an); an.connect(ctx.destination); return ctx;
}
const demo = { on: false, step: 0, next: 0, timer: 0 };
function tone(f: number, dur: number, vol: number, type: OscillatorType, t: number, to?: number) {
  const o = ctx!.createOscillator(), gg = ctx!.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(vol, t + .005); gg.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(gg).connect(out); o.start(t); o.stop(t + dur + .05);
}
let noiseBuf: AudioBuffer | null = null;
function hat(t: number, v: number) {
  if (!noiseBuf) { noiseBuf = ctx!.createBuffer(1, 4096, ctx!.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), gg = ctx!.createGain(); n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7500;
  gg.gain.setValueAtTime(v, t); gg.gain.exponentialRampToValueAtTime(.0001, t + .06); n.connect(f).connect(gg).connect(out); n.start(t); n.stop(t + .07);
}
const mf = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// a slow 8-bar progression with a sung-ish lead so the figures keep changing
const BASS = [38, 41, 36, 43, 38, 45, 41, 40];
const CH = [[62, 65, 69], [65, 69, 72], [60, 64, 67], [67, 71, 74], [62, 65, 69], [69, 72, 76], [65, 69, 72], [64, 67, 71]];
const LEAD = [74, 0, 72, 69, 0, 72, 74, 77, 76, 0, 74, 72, 69, 0, 67, 69];
function demoTick() {
  const sp = 60 / 84 / 4;
  while (demo.next < ctx!.currentTime + .12) {
    const s = demo.step % 16, bar = Math.floor(demo.step / 16) % 8, t = demo.next;
    if (s === 0 || s === 10) tone(110, .45, .8, 'sine', t, 36);
    if (s === 4 || s === 12) { hat(t, .22); tone(200, .1, .2, 'triangle', t, 120); }
    if (s % 2 === 0) hat(t, .05);
    if (s === 0 || s === 8) tone(mf(BASS[bar]), sp * 7, .35, 'sawtooth', t, mf(BASS[bar]) * .99);
    if (s === 0) CH[bar].forEach(m => tone(mf(m), sp * 15, .05, 'triangle', t));
    const l = LEAD[(s + bar * 3) % 16]; if (s % 2 === 0 && l) tone(mf(l + (bar % 2 ? 0 : -12) + 12), sp * 2.4, .09, 'sine', t);
    demo.next += sp; demo.step++;
  }
}
let el: HTMLAudioElement | null = null;
function startDemo() { audio(); ctx!.resume(); el?.pause(); demo.on = true; demo.next = ctx!.currentTime + .05; demo.step = 0; clearInterval(demo.timer); demo.timer = window.setInterval(demoTick, 25); }
function stopDemo() { demo.on = false; clearInterval(demo.timer); }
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
let mercury = false;
$('theme').addEventListener('click', () => { mercury = !mercury; document.body.classList.toggle('mercury', mercury); $('theme').textContent = mercury ? 'ICE' : 'MERCURY'; });
if (new URLSearchParams(location.search).get('theme') === 'mercury') $('theme').click();

// ---------------------------------------------------------------- the script strip
const script = $('script');
function writeGlyph(F: Fig) {
  const c = document.createElement('canvas'), S = 48; c.width = c.height = S;
  const x = c.getContext('2d')!, d = x.createImageData(S, S);
  const col = mercury ? [225, 215, 255] : [215, 232, 255];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const v = Math.abs(fval(F, (i + .5) / S, (j + .5) / S));
    const a = Math.max(0, 1 - v / .22);
    const k = (j * S + i) * 4; d.data[k] = col[0]; d.data[k + 1] = col[1]; d.data[k + 2] = col[2]; d.data[k + 3] = a * 255;
  }
  x.putImageData(d, 0, 0);
  script.appendChild(c); requestAnimationFrame(() => c.classList.add('on'));
  while (script.children.length > 15) script.firstElementChild!.remove();
}

// ---------------------------------------------------------------- listening
let loud = 0, lastLow = 0, kick = 0, pc = -1, pcHeld = 0, pcCand = -1, sinceChange = 0, written = false, shift = 0;
function pick(p: number) {
  // the note picks the figure; louder/brighter passages reach for busier figures
  const i = (p * 7 + shift * 5) % FIGS.length;
  const F = FIGS[i];
  if (F === B) return;
  A = blendFig(); B = F; blend = 0; sinceChange = 0; written = false;
}
function blendFig() { return blend > .5 ? B : A; }
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const on = playing();
  if (ctx && on) an.getByteFrequencyData(fbuf); else fbuf.fill(0);
  const hz = ctx ? ctx.sampleRate / an.fftSize : 11.7;
  let low = 0; for (let i = Math.round(35 / hz); i < Math.round(130 / hz); i++) low += fbuf[i]; low /= (130 - 35) / hz * 255;
  let tot = 0; for (let i = 2; i < 600; i++) tot += fbuf[i]; tot /= 598 * 255;
  loud += (tot - loud) * (tot > loud ? .3 : .05);
  if (low - lastLow > .1) { kick = 1; for (let k = 0; k < N; k += 3) { const a = Math.random() * 6.283; const r = .004 + Math.random() * .012; vx[k] += Math.cos(a) * r; vy[k] += Math.sin(a) * r; } }
  lastLow = low; kick = Math.max(0, kick - dt * 4);
  // dominant note (pitch class) between 150 Hz and 1.2 kHz, must hold briefly to count
  let bi = 0, bv = 0; for (let i = Math.round(150 / hz); i < Math.round(1200 / hz); i++) if (fbuf[i] > bv) { bv = fbuf[i]; bi = i; }
  if (bv > 90) {
    const p = ((Math.round(12 * Math.log2(bi * hz / 440)) + 69) % 12 + 12) % 12;
    if (p === pcCand) pcHeld += dt; else { pcCand = p; pcHeld = 0; }
    if (pcHeld > .18 && p !== pc) { pc = p; pick(p); }
  }
  shift = Math.min(3, Math.floor(loud * 6));
  blend = Math.min(1, blend + dt / (reduce ? 3 : 1.1));
  sinceChange += dt;
  if (on && !written && sinceChange > 1.4) { writeGlyph(B); written = true; }

  // shake: grains on moving parts of the plate jitter hard; on still lines they rest
  const shake = (on ? .012 + loud * .05 : .004) * (reduce ? .4 : 1);
  const pull = on ? .0009 + loud * .002 : .0004;
  const w = blend * blend * (3 - 2 * blend);
  for (let i = 0; i < N; i++) {
    const u = (px[i] + 1) * .5, v = (py[i] + 1) * .5;
    fgrad(A, u, v, ga); fgrad(B, u, v, gb);
    const f = ga[0] + (gb[0] - ga[0]) * w, du = ga[1] + (gb[1] - ga[1]) * w, dv = ga[2] + (gb[2] - ga[2]) * w;
    const amp = Math.min(1, Math.abs(f));
    // walk downhill on f² toward the still lines, plus jitter scaled by how much this spot moves
    const gl = Math.hypot(du, dv) + 1e-4;
    vx[i] = vx[i] * .86 - f * du / gl * pull * 2 + (Math.random() - .5) * shake * amp;
    vy[i] = vy[i] * .86 - f * dv / gl * pull * 2 + (Math.random() - .5) * shake * amp;
    let x = px[i] + vx[i], y = py[i] + vy[i];
    if (x < -1) { x = -1; vx[i] *= -.5; } else if (x > 1) { x = 1; vx[i] *= -.5; }
    if (y < -1) { y = -1; vy[i] *= -.5; } else if (y > 1) { y = 1; vy[i] *= -.5; }
    px[i] = x; py[i] = y;
  }

  // draw: fade the last frame a little (motion trails), then splat grains
  const fade = on ? .55 : .7;
  for (let k = 0; k < acc.length; k++) acc[k] *= fade;
  const h = RES / 2 - 1;
  for (let i = 0; i < N; i++) {
    const X = (px[i] * h + h) | 0, Y = (py[i] * h + h) | 0;
    acc[Y * RES + X] += .34;
  }
  const d = img.data;
  const base = mercury ? [8, 6, 20] : [8, 16, 54], sand = mercury ? [232, 222, 255] : [226, 238, 255], glow = mercury ? [150, 120, 255] : [110, 170, 255];
  for (let k = 0, p = 0; k < acc.length; k++, p += 4) {
    const a = Math.min(1, acc[k]), gl2 = Math.min(1, acc[k] * .25);
    d[p] = base[0] + (sand[0] - base[0]) * a + glow[0] * gl2 * .3;
    d[p + 1] = base[1] + (sand[1] - base[1]) * a + glow[1] * gl2 * .3;
    d[p + 2] = base[2] + (sand[2] - base[2]) * a + glow[2] * gl2 * .3;
    d[p + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
