import * as THREE from 'three';
import { clock, gate, Q, ui } from './dom';
import { bootUI, par, pollPad } from './input';
import { arcMat, planets, ribbons, spkGeo, spkMat } from './scene/background';
import { boot, bootCam, bootFrame } from './scene/boot';
import { iconScale, layout, R } from './scene/layout';
import { buildEnv, camera, renderer, scene, sky, THEMES } from './scene/sky';
import { halo, updateWheel } from './scene/wheel';
import { model, motion, watch } from './state';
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
  if (sample < 2000) return;
  const ratio = renderer.getPixelRatio();
  if (sample / frames > 21) {
    if (ratio > 1) {
      renderer.setPixelRatio(ratio > 1.5 ? 1.5 : 1);
      layout();
    }
    spkGeo.setDrawRange(0, ratio > 1.5 ? 85 : 48);
  }
  frames = sample = 0;
}
if (Q.has('skip')) {
  gate.classList.add('gone');
  model.state = 'menu';
  ui.classList.add('on');
}
const camP = new THREE.Vector3();
function frame() {
  const now = performance.now(),
    ms = now - prev,
    dt = Math.min(ms / 1000, 0.05);
  prev = now;
  const t = motion.matches ? 0 : (elapsed += dt);
  pollPad(now);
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
  planets.forEach((p) => {
    p.g.position.y = p.base.y + Math.sin(t * 0.4 + p.ph) * 0.25;
    p.g.rotation.y = t * 0.08 + p.ph;
  });

  quality(ms);
  updateWheel(dt, t, R, iconScale);
  if (motion.matches) par.set(0, 0);
  camP.set(par.x * 0.4, -par.y * 0.25, 10);
  camera.position.lerp(camP, 0.04);
  camera.lookAt(par.x * 0.4, 0, 0);
  renderer.render(scene, camera);
  if (model.state === 'menu' || model.state === 'panel' || model.state === 'boot') placeDom();
}
function visibility() {
  prev = performance.now();
  sample = frames = 0;
  renderer.setAnimationLoop(document.hidden ? null : frame);
}
document.addEventListener('visibilitychange', visibility);
visibility();

function tickClock() {
  clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 15000);
