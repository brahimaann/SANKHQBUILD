import { cities } from './ui/cities';
import { board } from './ui/songs';
import './account';
import { previewOrb } from './ui/preview';
import { stage, trimEffects } from './scene/stage';
import { actx } from './audio';
import { playing, drawMeter } from './player';
import * as THREE from 'three';
import { clock, gate, Q, ui } from './dom';
import { bootUI, par, pollPad } from './input';
import { arcMat, updatePlanets, ribbons, spkGeo, spkMat } from './scene/background';
import { boot, bootCam, bootFrame } from './scene/boot';
import { iconScale, layout, R } from './scene/layout';
import { buildEnv, camera, renderer, scene, sky, THEMES } from './scene/sky';
import { halo, updateWheel } from './scene/wheel';
import { updateBeads } from './scene/beads';
import { model, motion, spring, watch } from './state';
import { placeDom } from './ui/menu';
// ------------------------------------------------------------------ theme switching (tweened)
const cur: Record<string, THREE.Color> = {},
  tgt: Record<string, THREE.Color> = {};
for (const k of ['top', 'mid', 'bot', 'ribbon', 'arc', 'spark']) {
  cur[k] = new THREE.Color();
  tgt[k] = new THREE.Color();
}
function setTheme(n: string, instant = false) {
  const th = THEMES[n];
  for (const k in tgt) tgt[k].set((th as unknown as Record<string, string>)[k]);
  if (instant || motion.matches) for (const k in cur) cur[k].copy(tgt[k]);
  renderer.toneMappingExposure = th.exposure;
  buildEnv(th);
  document.body.classList.toggle('mercury', n === 'mercury');
  halo.material.opacity = n === 'mercury' ? 0.55 : 0.9;
}
setTheme(model.theme, true);

watch('theme', () => setTheme(model.theme));
let prev = performance.now(),
  elapsed = 0,
  sample = 0,
  frames = 0;
function quality(ms: number) {
  sample += ms;
  frames++;
  if (sample < 1000) return;
  const ratio = renderer.getPixelRatio();
  if (sample / frames > 22) {
    if (trimEffects()) {
      sample = frames = 0;
      return;
    }
    if (ratio > 1.25) {
      renderer.setPixelRatio(ratio > 1.5 ? 1.5 : 1.25);
      layout();
    }
    spkGeo.setDrawRange(0, ratio > 1.5 ? 85 : 48);
  }
  frames = sample = 0;
}
const journal = /^#cities(\/|$)/.test(location.hash);
if (Q.has('skip') || Q.has('verses') || journal) {
  if(journal) void cities();
  else if(Q.has('verses')) board();
  gate.classList.add('gone');
  model.state = 'menu';
  ui.classList.add('on');
}

let activeUntil = performance.now() + 1800;
function wake() {
  activeUntil = performance.now() + 1300;
}
for (const event of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'resize'])
  addEventListener(event, wake);
watch('catGo', wake);
watch('theme', wake);
watch('state', wake);
const debug = Q.get('debug') === '1' ? document.createElement('output') : null;
let since = performance.now(),
  count = 0;
if (debug) {
  debug.id = 'debug';
  document.body.append(debug);
}
function frame() {
  const now = performance.now(),
    ms = now - prev,
    dt = Math.min(ms / 1000, 0.05);
  pollPad(now);
  const idle =
    now > activeUntil && model.state !== 'boot' && spring.position === model.catGo && !spring.dragging;
  if (motion.matches && idle && !playing() && ms < 64) return;
  prev = now;
  const t = motion.matches ? 0 : (elapsed += dt);

  if (model.state === 'gate') {
    return;
  }
  const bt = (now - model.bootStart) / 1000;
  if (model.state === 'boot') {
    bootUI(bt);
    if (bt < 3.25) {
      bootFrame(bt);
      renderer.render(boot, bootCam);
      return;
    }
  }

  // menu scene
  for (const k in cur) cur[k].lerp(tgt[k], 0.06);
  const su = (sky.material as THREE.ShaderMaterial).uniforms;
  su.top.value.copy(cur.top);
  su.mid.value.copy(cur.mid);
  su.bot.value.copy(cur.bot);
  su.time.value = t;
  ribbons.forEach((r) => {
    const u = (r.material as THREE.ShaderMaterial).uniforms;
    u.time.value = t;
    u.col.value.copy(cur.ribbon);
  });
  arcMat.uniforms.time.value = t;
  arcMat.uniforms.col.value.copy(cur.arc);
  spkMat.uniforms.time.value = t;
  spkMat.uniforms.col.value.copy(cur.spark);
  updatePlanets(t);
  if (!motion.matches) quality(Math.min(ms, 80));
  updateWheel(dt, t, R, iconScale);
  updateBeads(t);
  stage(now, t, dt, par, iconScale);
  drawMeter(previewOrb);
  renderer.render(scene, camera);
  if (debug && ++count && now - since > 1000) {
    const info = renderer.info;
    debug.textContent = [
      Math.round((1000 * count) / (now - since)) + ' fps',
      renderer.getPixelRatio() + ' DPR',
      info.render.calls + ' calls',
      info.memory.geometries + ' geo',
      info.memory.textures + ' tex',
      actx?.state ?? 'idle',
      playing() ? 'playing' : 'paused',
    ].join(' · ');
    count = 0;
    since = now;
  }
  if (model.state === 'menu' || model.state === 'panel' || model.state === 'boot') placeDom();
}
let lost = false;
const recover = document.createElement('button');
recover.id = 'recover';
recover.textContent = 'Tap to resume';
recover.hidden = true;
document.body.append(recover);
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  lost = true;
  visibility();
  recover.hidden = false;
  recover.focus();
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  lost = false;
  setTheme(model.theme, true);
  layout();
  recover.hidden = true;
  wake();
  visibility();
});
recover.onclick = () => {
  if (lost) location.reload();
  else visibility();
};
function visibility() {
  prev = performance.now();
  sample = frames = 0;
  renderer.setAnimationLoop(document.hidden || lost ? null : frame);
}
document.addEventListener('visibilitychange', visibility);
await document.fonts.ready;
visibility();

function tickClock() {
  clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 15000);
