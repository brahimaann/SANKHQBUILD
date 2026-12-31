import { tokens, drop } from '../design/runtime';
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
  const file = drop['icon-' + c.id];
  if (file)
    new THREE.TextureLoader().load(file, (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.51, 0.51, 0.065, 48),
        new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.09 }),
      );
      disc.rotation.x = Math.PI / 2;
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.72),
        new THREE.MeshBasicMaterial({ map, transparent: true }),
      );
      face.material.userData.glyph = true;
      face.position.z = 0.04;
      w.remove(o);
      w.add(disc, face);
      finishes[CATS.indexOf(c)] = [disc.material, face.material];
    });
  w.userData.cat = c.id;
  wheel.add(w);
  return w;
});
// Give each icon its own opacity without fading the chrome planets.
const finishes = icons.map((icon) => {
  const copies = new Map<THREE.Material, THREE.Material>();
  icon.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const source = part.material;
    if (!copies.has(source)) copies.set(source, source.clone());
    part.material = copies.get(source);
  });
  return Array.from(copies.values());
});

// Stretch the orbit into depth, keeping the front tangent on the rail.
const depth = 1.65;
const arc = new THREE.TorusGeometry(1, 0.004, 6, 100, Math.PI);
arc.rotateZ(-Math.PI / 2);
arc.scale(depth, 1.08, 1);
arc.translate(1 - depth, 0, 0);
arc.rotateY(-Math.PI / 2);
const uv = arc.getAttribute('uv');
const colors = new Float32Array(uv.count * 4);
for (let i = 0; i < uv.count; i++) {
  const facing = Math.sin(uv.getX(i) * Math.PI);
  colors.set([1, 1, 1, facing * facing], i * 4);
}
arc.setAttribute('color', new THREE.BufferAttribute(colors, 4));
const trackMat = new THREE.MeshBasicMaterial({
  color: '#cfe4ff',
  transparent: true,
  opacity: 0.38,
  vertexColors: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const track = new THREE.Mesh(arc, trackMat);
wheel.add(track);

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

let passed = model.catGo,
  settling = false;
watch('catGo', () => {
  settling = true;
});
export function updateWheel(dt: number, t: number, R: number, iconScale: number, audible = true) {
  if (motion.matches) {
    spring.position = model.catGo;
    spring.velocity = 0;
  } else if (!spring.dragging) {
    for (let remaining = dt; remaining > 0; remaining -= 0.008) {
      const h = Math.min(0.008, remaining);
      spring.velocity +=
        ((model.catGo - spring.position) * tokens.motion.stiffness -
          tokens.motion.damping * spring.velocity) *
        h;
      spring.position += spring.velocity * h;
    }
    if (Math.abs(model.catGo - spring.position) < 0.002 && Math.abs(spring.velocity) < 0.04) {
      spring.position = model.catGo;
      spring.velocity = 0;
      if (settling) {
        if (audible) sfx.cat();
        settling = false;
      }
    }
  }
  const crossing = Math.round(spring.position);
  if (crossing !== passed) {
    if (audible) sfx.tick(spring.velocity < 0 ? -spring.velocity : spring.velocity);
    if (!motion.matches)
      document.getElementById('rail')?.animate([{ opacity: 0.4 }, { opacity: 1 }], 130);
    passed = crossing;
  }
  const spin = spring.position * STEP;
  icons.forEach((ic, i) => {
    const rel = i * STEP - spin;
    const front = Math.cos(rel);
    const side = Math.sin(rel);
    ic.userData.front = front;
    ic.userData.side = side;
    ic.visible = front > 0.001;
    if (!ic.visible) return;

    const prominence = front * front;
    const alpha = THREE.MathUtils.smoothstep(front, 0, 0.62);
    for (const material of finishes[i]) {
      if (material.transparent !== alpha < 1) {
        material.transparent = alpha < 1 || !!material.userData.glyph;
        material.depthWrite = alpha === 1;
        material.needsUpdate = true;
      }
      material.opacity = alpha;
    }
    ic.position.set(
      0,
      -side * R * 1.08 + prominence * 0.035 * Math.sin(t * 1.7),
      R * (1 - depth * (1 - front)),
    );
    ic.scale.setScalar((0.25 + 0.95 * prominence) * iconScale);
    const on = front > 0.86;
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
  halo.position.set(0, 0, R);
  wheel.localToWorld(halo.position);
  halo.position.z -= 0.5;
  halo.scale.setScalar(2.4 * iconScale * (1 + Math.sin(t * 2) * 0.04));
}
export { halo, haloTex, icons, track, wheel };
