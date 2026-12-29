import * as THREE from 'three';
import { sfx } from '../audio';
import { CATS } from '../content';
import { model, motion, spring, watch } from '../state';
import { MAKE } from './icons';
import { scene } from './sky';
// the loop: sections ride an upright wheel on the left; the front one sits at the middle, the rest
// shrink away over the top and bottom and come back round behind.
const wheel = new THREE.Group();
scene.add(wheel);
const STEP = (Math.PI * 2) / CATS.length;
const icons = CATS.map((c) => {
  const o = MAKE[c.id]();
  const w = new THREE.Group();
  w.add(o);
  w.userData.cat = c.id;
  wheel.add(w);
  return w;
});
const trackMat = new THREE.MeshBasicMaterial({
  color: '#cfe4ff',
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const track = new THREE.Mesh(new THREE.TorusGeometry(1, 0.007, 8, 220), trackMat);
track.rotation.y = Math.PI / 2;
wheel.add(track);
const track2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.003, 8, 220), trackMat);
track2.rotation.y = Math.PI / 2;
wheel.add(track2);
const runners = Array.from({ length: 28 }, () => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), trackMat);
  wheel.add(m);
  return m;
});

// halo behind selected icon
const haloTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(170,210,255,.55)');
  r.addColorStop(1, 'rgba(80,140,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: haloTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.9,
  }),
);
halo.scale.setScalar(2.4);
scene.add(halo);

scene.add(new THREE.HemisphereLight('#ffffff', '#3050c0', 0.6));
const key = new THREE.DirectionalLight('#ffffff', 1.2);
key.position.set(3, 5, 6);
scene.add(key);

const V = new THREE.Vector3();
let passed = model.catGo,
  settling = false;
watch('catGo', () => {
  settling = true;
});
export function updateWheel(dt: number, t: number, R: number, iconScale: number) {
  if (motion.matches) {
    spring.position = model.catGo;
    spring.velocity = 0;
  } else if (!spring.dragging) {
    for (let remaining = dt; remaining > 0; remaining -= 0.008) {
      const h = Math.min(0.008, remaining);
      spring.velocity += ((model.catGo - spring.position) * 200 - 23 * spring.velocity) * h;
      spring.position += spring.velocity * h;
    }
    if (Math.abs(model.catGo - spring.position) < 0.002 && Math.abs(spring.velocity) < 0.04) {
      spring.position = model.catGo;
      spring.velocity = 0;
      if (settling) {
        sfx.cat();
        settling = false;
      }
    }
  }
  const crossing = Math.round(spring.position);
  if (crossing !== passed) {
    sfx.tick(spring.velocity < 0 ? -spring.velocity : spring.velocity);
    passed = crossing;
  }
  const spin = spring.position * STEP;
  runners.forEach((m, i) => {
    const a = (i / runners.length) * Math.PI * 2 - t * 0.15;
    m.position.set(0, Math.sin(a) * R * 1.07, Math.cos(a) * R * 1.07);
  });
  icons.forEach((ic, i) => {
    const on = i === model.cat,
      rel = i * STEP - spin,
      front = Math.cos(rel);
    ic.userData.front = front;
    ic.userData.side = Math.sin(rel);
    ic.position.set(0, -Math.sin(rel) * R + (on ? 0.035 * Math.sin(t * 1.7) : 0), front * R);
    const s = (on ? 1.2 : 0.26 + 0.3 * Math.max(0, front)) * iconScale;
    ic.scale.lerp(V.set(s, s, s), motion.matches ? 1 : Math.min(1, dt * 10));
    const u = ic.userData as { ry?: number };
    u.ry = u.ry ?? 0;
    if (motion.matches) u.ry = 0.24;
    else if (on) u.ry = 0.56 * Math.sin(t * 0.85);
    else {
      u.ry = u.ry % (Math.PI * 2);
      u.ry += (Math.sin(t * 0.5 + i) * 0.35 - u.ry) * 0.06;
    }
    ic.rotation.y = u.ry - wheel.rotation.y;
    ic.rotation.x = Math.sin(t * 0.7 + i) * 0.12;
  });
  icons[model.cat].getWorldPosition(halo.position);
  halo.position.z -= 0.5;
  halo.scale.setScalar(2.4 * iconScale * (1 + Math.sin(t * 2) * 0.04));
}
export { halo, haloTex, icons, track, track2, wheel };
