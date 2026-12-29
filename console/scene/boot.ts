import * as THREE from 'three';
import { haloTex } from './wheel';

// ------------------------------------------------------------------ boot scene (towers of light)
const boot = new THREE.Scene();
boot.background = new THREE.Color('#000');
const bootCam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
const N = 13,
  TOW = N * N,
  towers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying float vY; varying vec3 vN; void main(){ vY = position.y + .5; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }`,
      fragmentShader: `varying float vY; varying vec3 vN; void main(){ float top = step(.9, vN.y);
    float a = .03 + pow(vY, 8.) * .3 + top * .16; vec3 c = mix(mix(vec3(.08,.2,.9), vec3(.65,.85,1.), pow(vY, 4.)), vec3(.3,.5,1.), top);
    gl_FragColor = vec4(c, a); }`,
    }),
    TOW,
  );
const towH: number[] = [],
  towD: number[] = [];
for (let i = 0; i < TOW; i++) {
  const x = (i % N) - (N - 1) / 2,
    z = Math.floor(i / N) - (N - 1) / 2,
    d = Math.hypot(x, z);
  towD.push(d);
  towH.push(
    Math.random() < 0.35
      ? 0.1 + Math.random() * 0.3
      : (0.6 + Math.random() * 3.6) * Math.max(0.25, 1 - d / 10),
  );
}
boot.add(towers);
const bootStars = (() => {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) {
    p[i * 3] = (Math.random() - 0.5) * 40;
    p[i * 3 + 1] = Math.random() * 20;
    p[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      color: '#7fb0ff',
      size: 0.05,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  boot.add(m);
  return m;
})();
const bootCore = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: haloTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  }),
);
boot.add(bootCore);
const M4 = new THREE.Matrix4();
function bootFrame(t: number) {
  for (let i = 0; i < TOW; i++) {
    const k = THREE.MathUtils.clamp((t - 0.7 - towD[i] * 0.16) / 1.1, 0, 1),
      e = 1 - Math.pow(1 - k, 3),
      h = Math.max(0.001, towH[i] * e);
    const x = (i % N) - (N - 1) / 2,
      z = Math.floor(i / N) - (N - 1) / 2;
    M4.makeScale(0.62, h, 0.62).setPosition(x * 0.95, h / 2 - 1.5, z * 0.95);
    towers.setMatrixAt(i, M4);
  }
  towers.instanceMatrix.needsUpdate = true;
  const a = t * 0.22 + 0.6,
    r = 11 - t * 1.4,
    y = 0.2 + t * 1.6;
  bootCam.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  bootCam.lookAt(0, 0.3 + t * 0.2, 0);
  bootCore.position.set(0, 1 + t * 0.4, 0);
  bootCore.scale.setScalar(Math.min(1, t * 1.5) * (1.4 + t * 0.8));
  bootStars.position.y = -t * 0.6;
}
export { boot, bootCam, bootFrame };
