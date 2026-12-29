import * as THREE from 'three';
import { scene } from './sky';
// ------------------------------------------------------------------ background: wave ribbons
const ribbonMat = (phase: number, amp: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    uniforms: {
      time: { value: 0 },
      col: { value: new THREE.Color() },
      phase: { value: phase },
      amp: { value: amp },
    },
    vertexShader: `uniform float time, phase, amp; varying vec2 vUv; varying float vF;
    void main(){ vUv = uv; vec3 p = position; float x = p.x * .18 + phase;
      float w = sin(x + time * .35) * amp + sin(x * 2.3 - time * .5 + phase) * amp * .35;
      p.y += w + (uv.y - .5) * (1.2 + .8 * sin(x * .7 + time * .2));
      p.z += cos(x * 1.4 + time * .3) * .8;
      p.y += sin(time * .22 + phase * 1.7) * .55; // slow rise and fall, not just side to side
      vF = abs(cos(x + time * .35)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
    fragmentShader: `uniform vec3 col; varying vec2 vUv; varying float vF;
    void main(){ float e = pow(abs(vUv.y - .5) * 2., 6.);   // bright edges, clear middle like a ribbon of glass
      float fx = smoothstep(0., .15, vUv.x) * smoothstep(1., .85, vUv.x);
      float a = (e * .32 + .03 + vF * .04) * fx; gl_FragColor = vec4(col, a); }`,
  });
const ribbons = [ribbonMat(0, 0.9), ribbonMat(2.1, 0.6), ribbonMat(4.2, 1.1)].map((m, i) => {
  const r = new THREE.Mesh(new THREE.PlaneGeometry(46, 1, 220, 8), m);
  r.position.set(0, -2.6 - i * 0.4, -6 - i * 2.5);
  r.rotation.z = -0.06 + i * 0.04;
  scene.add(r);
  return r;
});

// light arcs (the sweeping streaks)
const arcMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, col: { value: new THREE.Color() } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform float time; uniform vec3 col; varying vec2 vUv;
    void main(){ float core = pow(1. - abs(vUv.y - .5) * 2., 3.);
      float run = fract(vUv.x * 1.0 - time * .08); float pulse = smoothstep(.0, .25, run) * smoothstep(.5, .25, run);
      float fade = smoothstep(0., .2, vUv.x) * smoothstep(1., .6, vUv.x);
      gl_FragColor = vec4(col * (1. + pulse * 2.), core * fade * (.25 + pulse * .9)); }`,
});
function arc(pts: number[][], r: number) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, 120, r, 8), arcMat);
  scene.add(m);
  return m;
}
arc(
  [
    [-16, -7, -14],
    [-6, -2, -10],
    [4, 2.5, -9],
    [16, 7, -13],
  ],
  0.05,
);
arc(
  [
    [-14, -8, -18],
    [-3, -3.5, -13],
    [8, 1, -12],
    [18, 4, -16],
  ],
  0.02,
);

// sparkles: four-point stars
const SPK = 140,
  spkGeo = new THREE.BufferGeometry(),
  sp = new Float32Array(SPK * 3),
  sph = new Float32Array(SPK),
  sps = new Float32Array(SPK);
for (let i = 0; i < SPK; i++) {
  sp[i * 3] = (Math.random() - 0.5) * 30;
  sp[i * 3 + 1] = (Math.random() - 0.5) * 16;
  sp[i * 3 + 2] = -3 - Math.random() * 16;
  sph[i] = Math.random() * 6.28;
  sps[i] = 0.4 + Math.random() * Math.random() * 2.2;
}
spkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
spkGeo.setAttribute('ph', new THREE.BufferAttribute(sph, 1));
spkGeo.setAttribute('sz', new THREE.BufferAttribute(sps, 1));
const spkMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, col: { value: new THREE.Color() }, px: { value: 1 } },
  vertexShader: `attribute float ph, sz; uniform float time, px; varying float vA;
    void main(){ vec3 q = position; q.y += sin(time * .3 + ph * 6.) * .35; vec4 mv = modelViewMatrix * vec4(q,1.); vA = pow(.5 + .5 * sin(time * 1.3 + ph * 3.), 4.);
      gl_PointSize = sz * px * 60. / -mv.z * (.4 + vA); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 col; varying float vA;
    void main(){ vec2 p = abs(gl_PointCoord - .5) * 2.; float s = max(1. - p.x * 9. - p.y, 0.) + max(1. - p.y * 9. - p.x, 0.);
      s += max(1. - length(p) * 2.2, 0.) * .6; gl_FragColor = vec4(col, min(s, 1.) * vA); }`,
});
scene.add(new THREE.Points(spkGeo, spkMat));

// ------------------------------------------------------------------ chrome
const chrome = new THREE.MeshStandardMaterial({ color: '#e9eefc', metalness: 1, roughness: 0.06 });
const chromeBlue = new THREE.MeshStandardMaterial({ color: '#7fa6ff', metalness: 1, roughness: 0.12 });
const glass = new THREE.MeshPhysicalMaterial({
  color: '#3d72ff',
  metalness: 0.2,
  roughness: 0.05,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  emissive: '#0b2a9a',
  emissiveIntensity: 0.35,
});
const disc = new THREE.MeshPhysicalMaterial({
  color: '#eef2ff',
  metalness: 1,
  roughness: 0.05,
  iridescence: 0.3,
  iridescenceIOR: 1.6,
  iridescenceThicknessRange: [200, 900],
});

// floating chrome planets with rings (background)
const spheres = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 16), chrome, 7);
const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1.65, 0.09, 8, 64), chrome, 7);
scene.add(spheres, rings);
const planets: { g: THREE.Group; base: THREE.Vector3; ph: number }[] = [];
for (const [x, y, z, r] of [
  [3.5, 4.6, -14, 1.0],
  [12, -3.2, -15, 1.5],
  [5.5, 4.2, -9, 0.45],
  [6.5, -3.9, -8, 0.35],
  [11, 5, -20, 0.8],
  [-13, 6, -20, 0.9],
  [1.5, -5, -16, 0.6],
]) {
  const g = new THREE.Group();
  g.scale.setScalar(r);
  const ring = new THREE.Object3D();
  ring.scale.z = 0.35;
  ring.rotation.x = 1.25 + Math.random() * 0.3;
  ring.rotation.y = (Math.random() - 0.5) * 0.6;
  g.add(ring);
  g.position.set(x, y, z);

  planets.push({ g, base: g.position.clone(), ph: Math.random() * 6 });
}
export function updatePlanets(t: number) {
  planets.forEach(({ g, base, ph }, i) => {
    g.position.y = base.y + Math.sin(t * 0.4 + ph) * 0.25;
    g.rotation.y = t * 0.08 + ph;
    g.updateMatrixWorld();
    spheres.setMatrixAt(i, g.matrixWorld);
    rings.setMatrixAt(i, g.children[0].matrixWorld);
  });
  spheres.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
}
export { arcMat, chrome, chromeBlue, disc, glass, planets, ribbons, spkGeo, spkMat };
