import { tokens } from '../design/runtime';
import * as THREE from 'three';
import { motion, spring } from '../state';
import { scene } from './sky';
// A smaller beaded loop beside the menu loop: a string of chrome and glass beads that turns like a
// gear against the menu, with the bead at the front swelling. Decoration only.
const N = tokens.layout.beads;
const beads = new THREE.Group();
scene.add(beads);
const geo = new THREE.SphereGeometry(1, 20, 14);
const chrome = new THREE.MeshPhysicalMaterial({
  color: tokens.colors.chrome,
  metalness: 1,
  roughness: 0.12,
  clearcoat: 1,
});
const glass = new THREE.MeshPhysicalMaterial({
  color: tokens.colors.glass,
  metalness: 0.3,
  roughness: 0.05,
  clearcoat: 1,
  transparent: true,
  opacity: 0.85,
});
const kinds = [chrome, glass, glass, chrome, glass];
const meshes = kinds.map((m) => new THREE.InstancedMesh(geo, m, N));
const slot: [number, number][] = []; // bead i -> [mesh, instance]
const used = new Array(kinds.length).fill(0);
for (let i = 0; i < N; i++) {
  const k = i % kinds.length;
  slot.push([k, used[k]++]);
}
meshes.forEach((m, k) => {
  m.count = used[k];
  beads.add(m);
});
const string = new THREE.Mesh(
  new THREE.TorusGeometry(1, 0.006, 6, 120),
  new THREE.MeshBasicMaterial({
    color: '#cfe4ff',
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
string.rotation.y = Math.PI / 2;
beads.add(string);
const M = new THREE.Matrix4(),
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  S = new THREE.Vector3();
let r = 1;
export function layoutBeads(x: number, y: number, z: number, radius: number, rotY: number) {
  r = radius;
  beads.position.set(x, y, z);
  beads.rotation.y = rotY;
  string.scale.set(radius, radius * 1.08, radius);
}
export function updateBeads(t: number) {
  const turn = motion.matches ? 0 : -spring.position * 0.35 + t * 0.04;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + turn;
    const front = Math.max(0, Math.cos(a));
    const big = Math.pow(front, 24); // only the bead right at the front swells
    const s =
      r *
      (0.045 + (i % 5 === 0 ? 0.025 : 0) + big * 0.06) *
      (motion.matches ? 1 : 1 + 0.06 * Math.sin(t * 2 + i));
    P.set(0, Math.sin(a) * r * 1.08, Math.cos(a) * r);
    S.setScalar(s);
    M.compose(P, Q, S);
    const [k, j] = slot[i];
    meshes[k].setMatrixAt(j, M);
  }
  meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
}
export { beads };
