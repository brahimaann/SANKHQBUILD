import { boot, bootCam, bootFrame } from '../scene/boot';
import { wheel, track, halo, updateWheel } from '../scene/wheel';
import { model } from '../state';
import * as THREE from 'three';
import { renderer, scene, camera, buildEnv, THEMES, sky } from '../scene/sky';
import * as bg from '../scene/background';
import { MAKE } from '../scene/icons';
import { beads, layoutBeads, updateBeads } from '../scene/beads';
const stage = new THREE.Scene(),
  models = new Map();
renderer.setPixelRatio(1);
renderer.setSize(320, 200, false);
camera.aspect = 1.6;
camera.updateProjectionMatrix();
layoutBeads(0, 0, 0, 2.7, 1);
bootCam.aspect = camera.aspect;
bootCam.updateProjectionMatrix();
wheel.position.set(-0.55, 0, -2.8);
wheel.rotation.y = 0.48;
track.scale.setScalar(2.8);
let lastWheel = 0;
let theme;
function draw(cv, t, th) {
  const id = cv.dataset.live;
  camera.position.z = 10;
  if (id === 'city') {
    bootFrame(t % 3.25);
    renderer.render(boot, bootCam);
    cv.getContext('2d').drawImage(renderer.domElement, 0, 0);
    return;
  }
  let world = scene;
  if (id.startsWith('icon-') || bg[id]?.isMaterial) {
    world = stage;
    if (!models.has(id)) {
      const model = id.startsWith('icon-')
        ? MAKE[id.slice(5)]()
        : new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), bg[id]);
      const bounds = new THREE.Box3().setFromObject(model);
      model.position.sub(bounds.getCenter(new THREE.Vector3()));
      const root = new THREE.Group();
      root.add(model);
      root.scale.setScalar(2.5 / bounds.getBoundingSphere(new THREE.Sphere()).radius);
      models.set(id, root);
    }
    stage.clear();
    const obj = models.get(id);
    stage.add(obj);
    obj.rotation.y = 0.25 + t * 0.55;
  } else {
    for (const o of scene.children)
      o.visible =
        o === sky ||
        {
          wheel: o === wheel || o === halo || o.isLight,
          ribbons: bg.ribbons.includes(o),
          arcs: o.material === bg.arcMat,
          stars: o.material === bg.spkMat,
          beads: o === beads,
          planets: o.isInstancedMesh,
        }[id] === true;
    if (id === 'wheel') {
      model.catGo = Math.floor(t / 1.65);
      updateWheel(Math.min(0.05, Math.max(0, t - lastWheel)), t, 2.8, 1.35, false);
      lastWheel = t;
    }
    if (id === 'beads') updateBeads(t);
    if (id === 'planets') bg.updatePlanets(t);
    for (const [mat, col] of [
      [bg.arcMat, th.arc],
      [bg.spkMat, th.spark],
      ...bg.ribbons.map((o) => [o.material, th.ribbon]),
    ]) {
      mat.uniforms.time.value = t;
      mat.uniforms.col.value.set(col);
    }
  }
  renderer.render(world, camera);
  cv.getContext('2d').drawImage(renderer.domElement, 0, 0);
}
export function run(nodes, name) {
  const th = THEMES[name];
  if (name !== theme) {
    buildEnv(th);
    theme = name;
    stage.environment = scene.environment;
    stage.background = new THREE.Color(th.mid);
    renderer.toneMappingExposure = th.exposure;
    for (const k of ['top', 'mid', 'bot']) sky.material.uniforms[k].value.set(th[k]);
  }
  const visible = new Set(),
    reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame,
    last = -100;
  function tick(now) {
    frame = 0;
    if (now - last >= 50 || reduce.matches) {
      for (const cv of visible)
        if (!cv.hasAttribute('data-held')) draw(cv, reduce.matches ? 0 : now / 1000, th);
      last = now;
    }
    if (!reduce.matches && visible.size) frame = requestAnimationFrame(tick);
  }
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    if (!frame && visible.size) frame = requestAnimationFrame(tick);
  });
  for (const cv of nodes) {
    cv.width = 320;
    cv.height = 200;
    observer.observe(cv);
  }
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
