import * as THREE from 'three';
import { canvas } from '../dom';
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.set(0, 0, 10);
interface Theme {
  top: string;
  mid: string;
  bot: string;
  ribbon: string;
  arc: string;
  spark: string;
  envHi: string;
  envLo: string;
  exposure: number;
}
const THEMES: Record<string, Theme> = {
  ice: {
    top: '#d8eeff',
    mid: '#89b4ff',
    bot: '#163f9e',
    ribbon: '#cafaff',
    arc: '#a8f5ff',
    spark: '#ffffff',
    envHi: '#ffffff',
    envLo: '#2a4fd6',
    exposure: 1.05,
  },
  mercury: {
    top: '#120e29',
    mid: '#231965',
    bot: '#050712',
    ribbon: '#9582ff',
    arc: '#c4a6ff',
    spark: '#d6dcff',
    envHi: '#c9d2ff',
    envLo: '#0a0f3a',
    exposure: 1.15,
  },
};
// sky dome
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(80, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color() },
      mid: { value: new THREE.Color() },
      bot: { value: new THREE.Color() },
      time: { value: 0 },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, mid, bot; uniform float time; varying vec3 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ float y = vP.y;
      vec3 c = y > 0.0 ? mix(mid, top, smoothstep(0.0, .55, y)) : mix(mid, bot, smoothstep(0.0, .5, -y));
      c += .06 * mid * sin(vP.x * 3.0 + time * .1);
      // Distant towers and scattered violet windows at the Mercury horizon.
      float night=1.-smoothstep(.08,.34,mid.b);
      vec2 p=vec2(vP.x,y+.105);
      float tower=floor(p.x*41.);
      float roof=.045+.12*pow(h(vec2(tower,9.)),2.);
      float skyline=step(p.y,roof)*step(0.,p.y);
      vec2 grid=p*vec2(205.,240.);
      vec2 cell=fract(grid);
      float light=step(.79,h(floor(grid)))*step(.62,cell.x)*step(.55,cell.y);
      c+=night*(vec3(.13,.06,.31)*exp(-12.*abs(p.y-.055))+
        skyline*(vec3(-.06,-.035,-.14)+light*vec3(.31,.28,.6)));
      c += (h(gl_FragCoord.xy + fract(time)) - .5) * .018; // grain
      gl_FragColor = vec4(c, 1.); }`,
  }),
);
scene.add(sky);

// chrome environment: gradient dome + softbox strips, prefiltered
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT: THREE.WebGLRenderTarget | null = null;
function buildEnv(th: Theme) {
  const es = new THREE.Scene();
  es.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { hi: { value: new THREE.Color(th.envHi) }, lo: { value: new THREE.Color(th.envLo) } },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
        fragmentShader: `uniform vec3 hi, lo; varying vec3 vP; void main(){ float y = vP.y;
      vec3 c = mix(lo * .25, lo, smoothstep(-.6, -.02, y));
      c = mix(c, hi * 1.6, smoothstep(-.02, .03, y) * (1. - smoothstep(.03, .25, y)) ); // bright horizon band
      c = mix(c, mix(lo, hi, .55), smoothstep(.2, .9, y)); gl_FragColor = vec4(c, 1.); }`,
      }),
    ),
  );
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(th.envHi).multiplyScalar(4) });
  for (const [x, y, z, w, h] of [
    [0, 7, 3, 8, 1.2],
    [-7, 2, -2, 1, 6],
    [6, 3, -5, 1.4, 5],
    [0, -2, -8, 10, 0.5],
  ] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), strip);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    es.add(m);
  }
  envRT?.dispose();
  envRT = pmrem.fromScene(es, 0.02);
  scene.environment = envRT.texture;
  es.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      if (node.material !== strip) node.material.dispose();
    }
  });
  strip.dispose();
}
export { buildEnv, camera, renderer, scene, sky, THEMES };
