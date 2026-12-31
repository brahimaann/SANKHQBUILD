import { Color, type WebGLRenderer } from 'three';
import { actx, radio, STATIONS } from '../audio';
import { current, playing, seconds, title, miniOrb } from '../player';
import { origin } from '../feeds';
import { model, motion } from '../state';
import { Q } from '../dom';
import { Liquid, names } from './liquid';
import { Listener, Motion, Timeline, type Score } from './listen';

let liquid: Liquid | undefined,
  live = new Listener(),
  state = new Motion('radio'),
  track = '',
  timeline: Timeline | undefined;
const mode = Q.has('mode') ? Math.min(2, Math.max(0, Number(Q.get('mode')) - 1 || 0)) : -1;
const offset = Math.min(250, Math.max(-250, Number(Q.get('offset')) || 0));
let screen: HTMLCanvasElement | undefined;
let stamp: HTMLElement | undefined;
const bins = new Float32Array(1024),
  wave = new Float32Array(2048);
const color = new Color();
let last = 0;

export function mount(canvas: HTMLCanvasElement, clock: HTMLElement) {
  screen = canvas;
  stamp = clock;
  canvas.className = 'liquid';
  canvas.width = canvas.height = 384;
  canvas.setAttribute('aria-hidden', 'true');
  const label = document.createElement('div');
  label.className = 'flow-label';
  label.textContent = mode < 0 ? 'Liquid flow' : names[mode];
  canvas.after(label);
}
export function unmount() {
  screen = undefined;
  stamp = undefined;
}
async function scoreFor(key: string) {
  const path = current()?.viz;
  if (!path) return;
  try {
    const url = new URL(path, origin);
    if (url.origin !== origin) return;
    const res = await fetch(url);
    if (!res.ok) return;
    const data: Score = await res.json();
    if (
      track === key &&
      data.fps === 60 &&
      Number.isFinite(data.bpm) &&
      Number.isFinite(data.offset) &&
      typeof data.id === 'string' &&
      Array.isArray(data.frames) &&
      data.frames.length > 0 &&
      data.frames.every((f) => Array.isArray(f) && f.length === 9 && f.every(Number.isFinite))
    )
      timeline = new Timeline(data);
  } catch {
    /* Offline or missing analysis leaves the native transport alone. */
  }
}
function sample(t: number) {
  const key = current()?.audio ?? title();
  if (key !== track || t < state.time - 0.1) {
    track = key;
    state = new Motion(key);
    live = new Listener();
    timeline = undefined;
    void scoreFor(key);
  }
  if (timeline) return timeline.at(Math.max(0, t + offset / 1000));
  if (!radio.an || !actx || !playing()) return state;
  radio.an.getFloatFrequencyData(bins);
  radio.an.getFloatTimeDomainData(wave);
  let power = 0;
  for (let i = 0; i < wave.length; i++) power += wave[i] * wave[i];
  for (let i = 0; i < bins.length; i++) bins[i] = 10 ** (bins[i] / 20);
  const f = live.read(
    bins,
    actx.sampleRate / 2048,
    t,
    Math.sqrt(power / wave.length),
    Math.min(0.1, Math.max(0, t - state.time)),
  );
  state.step(f, t, current() ? 0 : STATIONS[radio.st].bpm);
  return state;
}
// Draw into a scissor on the existing WebGL surface before the menu clears it.
export function renderOrb(
  renderer: WebGLRenderer,
  now: number,
  preview: HTMLCanvasElement | null = null,
) {
  const full = screen?.isConnected;
  if (!full && ((!playing() && !preview) || model.state !== 'menu')) return;
  if (now - last < (full ? 14 : 42)) return;
  last = now;
  const cv = full ? screen! : miniOrb;
  const t = seconds(),
    m = sample(t);
  if (full && stamp) {
    const time = Math.floor(t);
    const text =
      String(Math.floor(time / 60)).padStart(2, '0') + ':' + String(time % 60).padStart(2, '0');
    if (stamp.textContent !== text) stamp.textContent = text;
  }
  liquid ??= new Liquid(innerWidth < 600 ? 56 : 74);
  if (full && stamp && Q.has('debug'))
    stamp.title = names[m.to] + ' · ' + Math.round(1000 * (m.time - t)) + ' ms sample offset';
  const calm = motion.matches || !playing() || m.energy < 0.001;
  if (calm) {
    const rest = new Motion('idle');
    rest.time = now / 1000;
    liquid.pose(rest, mode, model.theme === 'mercury', true);
  } else liquid.pose(m, mode, model.theme === 'mercury');
  const ctx = cv.getContext('2d')!;
  const gl = renderer.domElement,
    dpr = renderer.getPixelRatio();
  const side = Math.floor(Math.min(cv.width, gl.width, gl.height) / dpr);
  const pixels = Math.round(side * dpr);
  renderer.getClearColor(color);
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x081845, 1);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, side, side);
  renderer.setViewport(0, 0, side, side);
  try {
    renderer.render(liquid.scene, liquid.camera);
    ctx.drawImage(gl, 0, gl.height - pixels, pixels, pixels, 0, 0, cv.width, cv.height);
    if (!full && preview) preview.getContext('2d')!.drawImage(cv, 0, 0);
  } finally {
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
    renderer.setClearColor(color, alpha);
  }
}
