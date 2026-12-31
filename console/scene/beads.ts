import { tokens } from '../design/runtime';
import * as THREE from 'three';
import { motion, spring } from '../state';
import { scene } from './sky';
// A smaller beaded loop beside the menu loop: a string of chrome and glass beads that turns like a
// gear against the menu, with the bead at the front swelling. Decoration only.
const N = tokens.layout.beads;
const beads = new THREE.Group();
scene.add(beads);
// Two raised lips and a dark, tapering longitudinal groove in one shared mesh.
const geo = new THREE.SphereGeometry(1, 40, 20);
const pos = geo.attributes.position;
const shades = [];
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i),
    y = pos.getY(i),
    z = pos.getZ(i);
  const u = x + 0.055 * Math.sin(y * 4);
  const edge = Math.max(0, 1 - Math.pow(y, 4));
  const groove = Math.exp(-u * u * 100) * edge;
  const lip = Math.exp(-Math.pow(Math.abs(u) - 0.2, 2) * 74) * edge;
  pos.setXYZ(i, x * (1 + 0.1 * y), y, z * (1 - 0.48 * groove + 0.13 * lip));
  const tint = 1 - 0.98 * groove;
  shades.push(tint, tint, tint);
}
geo.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
geo.computeVertexNormals();
const chrome = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  color: tokens.colors.chrome,
  metalness: 1,
  roughness: 0.12,
  clearcoat: 1,
});
const glass = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  color: tokens.colors.glass,
  metalness: 0.3,
  roughness: 0.05,
  clearcoat: 1,
  transparent: true,
  opacity: 0.85,
});
const kinds = [chrome, glass];
const meshes = kinds.map((m) => new THREE.InstancedMesh(geo, m, N));
const slot: [number, number][] = []; // bead i -> [mesh, instance]
const used = new Array(kinds.length).fill(0);
for (let i = 0; i < N; i++) {
  const k = i % 3 === 1 ? 1 : 0;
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
const spin = new THREE.Euler();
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
      (0.06 + (i % 3 === 0 ? 0.022 : 0) + big * 0.035) *
      (motion.matches ? 1 : 1 + 0.06 * Math.sin(t * 2 + i));
    P.set(0, Math.sin(a) * r * 1.08, Math.cos(a) * r);
    S.set(s * 0.86, s * 1.39, s * 0.75);
    Q.setFromEuler(spin.set(-a, -0.78 + 0.32 * Math.sin(i + t * 0.5), 0.12 * Math.cos(a), 'XYZ'));
    M.compose(P, Q, S);
    const [k, j] = slot[i];
    meshes[k].setMatrixAt(j, M);
  }
  meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
}
export { beads };
