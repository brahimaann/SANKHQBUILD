import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { chrome, chromeBlue, disc, glass } from './background';
// ------------------------------------------------------------------ section icons (3D)
function heartGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.2, -0.3, -0.55, -0.12, -0.55, 0.15);
  s.bezierCurveTo(-0.55, 0.42, -0.28, 0.52, -0.13, 0.45);
  s.bezierCurveTo(-0.05, 0.41, 0, 0.33, 0, 0.28);
  s.bezierCurveTo(0, 0.33, 0.05, 0.41, 0.13, 0.45);
  s.bezierCurveTo(0.28, 0.52, 0.55, 0.42, 0.55, 0.15);
  s.bezierCurveTo(0.55, -0.12, 0.2, -0.3, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 8,
    curveSegments: 32,
  });
  g.center();
  return g;
}
// Small raised features share a draw call on each icon.
const pearl = new THREE.MeshStandardMaterial({ color: 0xe2edff, metalness: 0.78, roughness: 0.27 });
const enamel = new THREE.MeshStandardMaterial({
  color: 0x6bffff,
  metalness: 0.44,
  roughness: 0.2,
  emissive: 0x1377af,
});
function bars(
  heights: number[],
  width: number,
  step: number,
  z: number,
  material: THREE.Material = enamel,
  skyline = false,
) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(width, 1, 0.019), material, heights.length);
  const bar = new THREE.Object3D();
  heights.forEach((h, i) => {
    bar.position.set((i - (heights.length - 1) / 2) * step, skyline ? h / 2 : 0, z);
    bar.scale.y = h;
    bar.updateMatrix();
    mesh.setMatrixAt(i, bar.matrix);
  });
  return mesh;
}
const MAKE: Record<string, () => THREE.Object3D> = {
  mrnd() {
    // a disc
    const g = new THREE.Group(),
      d = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 64), disc);
    d.rotation.x = Math.PI / 2;
    g.add(d);
    const hub = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 16, 48), chrome);
    hub.position.z = 0.03;
    g.add(hub);
    for (const r of [0.17, 0.43, 0.48]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 64), chromeBlue);
      rim.position.z = 0.023;
      g.add(rim);
    }
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 12), glass);
    g.add(lens);
    const equalizer = bars([0.04, 0.09, 0.16, 0.09, 0.13, 0.065, 0.03], 0.018, 0.034, 0.055);
    equalizer.position.y = -0.29;
    g.add(equalizer);
    return g;
  },
  hq() {
    const core = new THREE.Mesh(new RoundedBoxGeometry(0.65, 0.65, 0.65, 5, 0.12), chrome);
    for (const side of [-1, 1]) {
      const inset = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.46, 0.05, 3, 0.025), glass);
      inset.position.z = side * 0.31;
      core.add(inset);
    }
    const arch = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.34, 0.035, 3, 0.015), pearl);
    arch.position.set(0, -0.065, 0.348);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.285, 0.015), chromeBlue);
    door.position.set(0, -0.09, 0.37);
    core.add(arch, door);
    core.rotation.z = 0.06;
    return core;
  },
  cities() {
    // a ringed planet
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 48, 24), chromeBlue));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 12, 96), chrome);
    ring.scale.z = 0.3;
    ring.rotation.x = 1.2;
    ring.rotation.y = 0.3;
    g.add(ring);
    const skyline = bars([0.08, 0.16, 0.1, 0.26, 0.14, 0.22, 0.08], 0.035, 0.054, 0.352, pearl, true);
    skyline.position.y = -0.07;
    g.add(skyline);
    return g;
  },
  library() {
    // a pocket player
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.72, 0.14, 5, 0.07), chrome));
    const scr = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.26, 0.04, 3, 0.02), glass);
    scr.position.set(0, 0.14, 0.07);
    g.add(scr);
    const spectrum = bars([0.05, 0.12, 0.09, 0.17, 0.08, 0.1, 0.05], 0.019, 0.037, 0.099);
    spectrum.position.y = 0.14;
    g.add(spectrum);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 12, 40), chromeBlue);
    wheel.position.set(0, -0.17, 0.08);
    g.add(wheel);
    return g;
  },
  shop() {
    const shape = heartGeo();
    const frame = new THREE.Mesh(shape, chrome);
    const inset = new THREE.Mesh(shape, glass);
    inset.scale.set(0.82, 0.82, 0.8);
    inset.position.z = 0.079;
    frame.add(inset);
    return frame;
  },
  system() {
    // a gear
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 16, 48), chrome));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.028, 10, 48), glass));
    const teeth = new THREE.InstancedMesh(new RoundedBoxGeometry(0.14, 0.16, 0.16, 2, 0.03), chrome, 8);
    g.add(teeth);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.117, 24, 16), enamel);
    lens.scale.z = 0.6;
    g.add(lens);
    for (let i = 0; i < 8; i++) {
      const t = new THREE.Object3D();
      const a = (i / 8) * Math.PI * 2;
      t.position.set(Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0);
      t.rotation.z = a;
      t.updateMatrix();
      teeth.setMatrixAt(i, t.matrix);
    }
    return g;
  },
};
export { MAKE };
