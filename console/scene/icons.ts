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
    return g;
  },
  hq() {
    const core = new THREE.Mesh(new RoundedBoxGeometry(0.65, 0.65, 0.65, 5, 0.12), chrome);
    for (const side of [-1, 1]) {
      const inset = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.46, 0.05, 3, 0.025), glass);
      inset.position.z = side * 0.31;
      core.add(inset);
    }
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
    return g;
  },
  library() {
    // a pocket player
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.72, 0.14, 5, 0.07), chrome));
    const scr = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.26, 0.04, 3, 0.02), glass);
    scr.position.set(0, 0.14, 0.07);
    g.add(scr);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 12, 40), chromeBlue);
    wheel.position.set(0, -0.17, 0.08);
    g.add(wheel);
    return g;
  },
  shop() {
    return new THREE.Mesh(heartGeo(), chromeBlue);
  },
  system() {
    // a gear
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 16, 48), chrome));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.028, 10, 48), glass));
    const teeth = new THREE.InstancedMesh(new RoundedBoxGeometry(0.14, 0.16, 0.16, 2, 0.03), chrome, 8);
    g.add(teeth);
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
