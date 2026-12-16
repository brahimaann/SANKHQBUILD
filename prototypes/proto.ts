// Sanktuary HQ: game UI prototypes.
// One real-time corner of the warehouse (the war room), lit like a game, with three UI styles on top:
//   A Cinematic: minimal HUD, contextual prompts, pick things up and turn them in your hands
//   B In-world:  no HUD at all, info lives on tags, screens and floor markings in the room
//   C Tactical:  outlines, target brackets, objective tracker, compass, scan pulse
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { stationWall, type HQData } from './station';
import { dossiers } from './dossier';
import { sprayWall, CANS } from './spray';
import { library, type Read } from './library';
import { merchRack, type Merch } from './merch';
import { posterTexture, scrapTexture, curledPlane, pasteMat, flatPlane, tapeMat, tagTexture, wearCanvas, type WallMap, type TagStyle } from './distress';
import { hoopGame } from './hoop';
import { building, relayout, CUT, LOFT } from './building';
import { archivePiece, SPOTS, type Archive } from './archive';

import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type UI = 'a' | 'b' | 'c';
const $ = (id: string) => document.getElementById(id)!;
const A = './a/';
const lowPower = matchMedia('(pointer: coarse)').matches;

// ---------------- renderer + post ----------------
const canvas = $('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
// grime lens: the scene buffer is capped at 720 lines (lower still on phones) and the browser upscales it.
// That halves fragment cost and gives every edge the soft camcorder bite of the references.
const RENDER_LINES = lowPower ? 480 : 560; // ~560-line buffer, upscaled with hard pixels
const renderScale = () => Math.min(devicePixelRatio, RENDER_LINES / innerHeight, 1);
renderer.setPixelRatio(renderScale());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.2;
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050505');
scene.fog = new THREE.FogExp2('#020202', 0.018);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.015; // almost no fill: unlit corners should fall to near black

const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.05, 80);
// the cutaway clip: everything above CUT disappears while the camera is over the roof
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
let cutCaps: THREE.Object3D | null = null;
// a soft fill that only comes up in the cutaway, so the rooms read from above
const mapFill = new THREE.HemisphereLight('#d9d4c4', '#2a2622', 0);
scene.add(mapFill);
renderer.clippingPlanes = [clipPlane];

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.blendIntensity = 0.85;
if (!lowPower) composer.addPass(gtao);
const outline = new OutlinePass(new THREE.Vector2(innerWidth, innerHeight), scene, camera);
outline.edgeStrength = 4;
outline.edgeGlow = 0.6;
outline.edgeThickness = 1.2;
outline.visibleEdgeColor.set('#7df59b');
outline.hiddenEdgeColor.set('#1c4a2a');
composer.addPass(outline);
const bokeh = new BokehPass(scene, camera, { focus: 1.2, aperture: 0.018, maxblur: 0.014 });
bokeh.enabled = false;
composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.25, 1.3) // threshold above 1: only real emitters bloom;
composer.addPass(bloom);
const film = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, dim: { value: 0 }, scan: { value: 0 }, fade: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, dim, scan, fade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - .5; float r = length(c);
      // chromatic aberration: R and B pulled apart radially, about .0025 of the frame at the corners
      vec2 off = c * r * .004; // ~.002 at the corners
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      // vignette into warm black, not pure black
      float vig = mix(1., smoothstep(.85, .2, r), .6 + dim * .3);
      col = mix(vec3(.010, .006, .003), col, vig);
      col *= 1. - dim * .55;
      col *= 1. - scan * .07 * step(.5, fract(vUv.y * 240.));
      gl_FragColor = vec4(col * fade, 1.);
    }`,
});
composer.addPass(film);
composer.addPass(new OutputPass());
// the last pass works on display values (after tone mapping): muddy grade, film grain, then 4x4 Bayer dither
// into 28 steps per channel, so dark gradients break into grain, not digital banding
const grime = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, levels: { value: 22 }, grain: { value: 0.08 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, levels, grain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
    float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float l = dot(col, vec3(.2126,.7152,.0722));
      // shadows sink olive-brown, practicals blow a little warm orange
      col = mix(col * vec3(.94, .95, .78) + vec3(.010, .009, .002), col, smoothstep(.04, .45, l));
      col += vec3(.07, .03, -.02) * smoothstep(.55, 1., l);
      // monochrome grain, reseeded every frame, a bit stronger in the dark
      col += (h(gl_FragCoord.xy + fract(time * 7.13) * 911.) - .5) * grain * (1.2 - l * .6);
      col = floor(col * levels + bayer4(gl_FragCoord.xy)) / levels;
      gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
    }`,
});
composer.addPass(grime);

// inspect layer (A): the object you picked up, drawn sharp over the blurred room
const inspectScene = new THREE.Scene();
inspectScene.environment = envTex;
inspectScene.environmentIntensity = 0.6;
const inspectCam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.01, 10);
inspectCam.position.set(0, 0, 1.5);
const key = new THREE.DirectionalLight('#ffe7c9', 2.4);
key.position.set(-1, 1.4, 1.2);
const rim = new THREE.DirectionalLight('#7df59b', 1.6);
rim.position.set(1.4, 0.6, -1);
inspectScene.add(key, rim);

// ---------------- loading ----------------
const manager = new THREE.LoadingManager();
manager.onProgress = (_u, done, total) => { const el = document.getElementById('load'); if (el && !el.classList.contains('ready')) $('load-pct').textContent = done >= total ? 'BUILDING THE ROOM' : `LOADING ${Math.round((done / total) * 100)}%`; };
// anything that breaks while the loader is up gets said on the loader instead of hanging silently
const loaderError = (msg: string) => { const el = document.getElementById('load'); if (el && !el.classList.contains('ready')) $('load-pct').textContent = 'COULD NOT LOAD: ' + msg.slice(0, 160); };
addEventListener('error', (e) => loaderError(String(e.message || e.error)));
addEventListener('unhandledrejection', (e) => loaderError(String(e.reason)));
const texLoader = new THREE.TextureLoader(manager);
const gltfLoader = new GLTFLoader(manager);
gltfLoader.setMeshoptDecoder(MeshoptDecoder); // the Blender props are EXT_meshopt_compression + WebP
const maxAniso = renderer.capabilities.getMaxAnisotropy();

function pbr(set: string, rx: number, ry: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const t = (f: string, srgb = false) => {
    const tx = texLoader.load(`${A}tex/${set}/${f}.jpg`);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(rx, ry);
    tx.anisotropy = maxAniso;
    if (srgb) tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  };
  const arm = t('arm');
  return new THREE.MeshStandardMaterial({ map: t('Diffuse', true), normalMap: t('nor_gl'), aoMap: arm, roughnessMap: arm, metalnessMap: arm, roughness: 1, metalness: 1, ...o });
}
function decal(name: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const tx = texLoader.load(`${A}decals/${name}.png`);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = maxAniso;
  return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, transparent: true, alphaTest: 0.05, ...o });
}
function screenMat(name: string) {
  const tx = texLoader.load(`${A}decals/${name}.png`);
  tx.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(2.4, 2.4, 2.4), toneMapped: false });
}

const gltfCache = new Map<string, Promise<THREE.Group>>();
function model(name: string) {
  if (!gltfCache.has(name)) gltfCache.set(name, gltfLoader.loadAsync(`${A}models/${name}/${name}_1k.json`).then((g) => g.scene));
  return gltfCache.get(name)!;
}
// place a model: x/z is the centre of its footprint, y is where its base sits
const TINT: Record<string, number> = { drop_cloth: 0.2,metal_office_desk: 0.38, classic_laptop: 0.6, cardboard_box_01: 0.62, Television_01: 0.8 };
async function prop(name: string, x: number, y: number, z: number, rotY = 0, scale = 1) {
  const src = await model(name);
  if (TINT[name] && !src.userData.tinted) {
    src.userData.tinted = true;
    src.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.color) m.color.multiplyScalar(TINT[name]);
    });
  }
  const g = src.clone(true);
  g.scale.setScalar(scale);
  g.rotation.y = rotY;
  const holder = new THREE.Group();
  holder.add(g);
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g);
  const c = b.getCenter(new THREE.Vector3());
  g.position.set(-c.x, -b.min.y, -c.z);
  holder.position.set(x, y, z);
  holder.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  scene.add(holder);
  return holder;
}

// ---------------- Blender props (public/a/props, meshopt + WebP) ----------------
// Pivots are baked in Blender: bottom centre at the origin, except heavy_bag (top of the beam clamp).
const MADE = ['easel', 'mic_stand', 'backboard_rig', 'heavy_bag', 'drop_cloth', 'rug_persian'];
// batch 1 loads behind the click-to-enter screen, batch 2 (small clutter) right after entry
const PROPS_1 = ['wooden_bookshelf_worn', 'steel_frame_shelves_01', 'WoodenTable_01', 'metal_office_desk', 'WoodenChair_01', 'desk_lamp_arm_01', 'wooden_crate_01', 'boombox', ...MADE];
const PROPS_2 = ['book_encyclopedia_set_01', 'spray_paint_bottles', 'wooden_bucket_01', 'wooden_ladder', 'industrial_pipe_lamp', 'painted_wooden_stool'];
// fabric, paper and raw wood: keep the lamp cones from turning these into glossy hotspots
// one glb, 14 tiny props on a shared photo atlas, loaded with the late batch
const GRIME = 'clutter-grime';
const MATTE = new Set(['rug_persian', 'drop_cloth', 'book_encyclopedia_set_01', 'wooden_crate_01', 'easel']);
function roughFloor(m: THREE.MeshStandardMaterial, floor: number) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n\troughnessFactor = max(roughnessFactor, ${floor.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'roughFloor' + floor;
}
const COLOR_MAPS = ['map', 'emissiveMap'] as const;
const DATA_MAPS = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'] as const;
function normalizeProp(root: THREE.Object3D, name: string) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      if (mat.userData.normalized) continue;
      mat.userData.normalized = true;
      mat.envMapIntensity = 0.2; // Poly Haven sets are tuned for bright HDRIs
      for (const k of COLOR_MAPS) if (mat[k]) mat[k]!.colorSpace = THREE.SRGBColorSpace;
      for (const k of DATA_MAPS) if (mat[k]) mat[k]!.colorSpace = THREE.NoColorSpace;
      if (MATTE.has(name)) roughFloor(mat, 0.85);
    }
  });
}
const glbCache = new Map<string, Promise<THREE.Group | null>>();
function glb(name: string) {
  if (!glbCache.has(name)) {
    // artifact hosting can't serve .glb, so that build sets VITE_PROP_EXT=json and ships the same files as .json
    const url = `${A}props/${MADE.includes(name) || name === GRIME ? 'made' : 'polyhaven'}/${name}.${import.meta.env.VITE_PROP_EXT ?? 'glb'}`;
    glbCache.set(name, gltfLoader.loadAsync(url).then((g) => (normalizeProp(g.scene, name), g.scene)).catch((e) => (console.warn('prop failed', name, e), null)));
  }
  return glbCache.get(name)!;
}
const loadBatch = (names: string[]) => Promise.allSettled(names.map(glb));
// place a Blender prop by its baked pivot. Clones share geometry and materials with the cached scene,
// so repeated props cost no extra fetch or GPU upload. Only hero silhouettes cast shadows.
async function gprop(name: string, x: number, y: number, z: number, rotY = 0, cast = false, parent: THREE.Object3D = scene) {
  const src = await glb(name);
  const holder = new THREE.Group();
  holder.name = name;
  holder.position.set(x, y, z);
  holder.rotation.y = rotY;
  if (src) {
    const g = src.clone(true);
    if (TINT[name]) g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m.material as THREE.Material).userData.tinted) {
        (m.material as THREE.MeshStandardMaterial).color.multiplyScalar(TINT[name]);
        (m.material as THREE.Material).userData.tinted = true;
      }
    });
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = cast;
        m.receiveShadow = true;
      }
    });
    holder.add(g);
  }
  parent.add(holder);
  return holder;
}

// ---------------- the room ----------------
// the room was laid out at 18 x 14 m; S pulls every position in so it feels like basement.studio, close and full
// 2026-12-15 Brahima: start as a warehouse studio we just moved into, then fill it with our own things.
// ?full brings back the old fully dressed room.
const FULL = new URLSearchParams(location.search).has('full');
if (FULL) document.body.classList.add('full');
const S = 0.78; // 2026-12-15: ~14 x 11 m, so every zone gets clearance (was 0.68)
const ORX = 9, ORZ = 7;
const RX = ORX * S, RZ = ORZ * S, H = 5.4; // half width, half depth, height
const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  scene.add(m);
  return m;
};
const plane = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0, 'YXZ');
  m.receiveShadow = true;
  scene.add(m);
  return m;
};

const floorMat = pbr('concrete_floor_worn_001', 6, 5, { metalness: 0, roughness: 1, color: '#9a9389' });
const brick = pbr('red_brick_03', 6, 2.6, { metalness: 0 });
const brickSide = pbr('red_brick_03', 5, 2.6, { metalness: 0 });
const roof = pbr('roof_planks', 9, 8, { color: '#9a8a76' }); // mill-building plank deck, like the Northeast Minneapolis arts warehouses
const rust = pbr('rusty_metal_02', 1, 3);
const plaster = pbr('plastered_wall_04', 2, 1, { metalness: 0, color: '#3a3a36' });

const floor = plane(RX * 2 + 4, RZ * 2 + 6, floorMat, 0, 0, 1, 0, -Math.PI / 2);
floor.name = 'floor';
// floor roughness contrast: dry concrete is held at 0.90-0.98, and spills, a drip line and the polished
// walking lane drop to 0.18-0.30, so the practicals and the neon streak across it. The mask is analytic
// (world-space blobs broken up by noise): the floor already uses every texture unit the shadows leave.
{
  const spots: [number, number, number, number][] = [
    // x, z, radius, strength (world metres)
    [0.6, -1.75, 0.75, 0.95], // coffee and mop water under the war table chair
    [1.3, 1.85, 0.45, 1], // drink rings by the lounge table
    [RX - 0.6, -0.4, 0.35, 1], // drip line under the breaker panel
    [RX - 0.6, 0.35, 0.28, 0.85],
    [2.8, 2.6, 0.6, 0.75], // court: sweat and rubber
    [-3.6, 1.8, 0.5, 0.85], // the painter's wash-up puddle
    [-RX + 0.6, -RZ + 0.8, 0.35, 0.7], // corner seep
    // the polished lane from the entrance to the war table, as a chain of soft discs
    ...[[0.4, 6], [0.3, 4.8], [0.3, 3.6], [0.45, 2.4], [0.7, 1.2], [0.75, 0], [0.6, -1.1]].map(([x, z]) => [x, z, 0.5, 0.45] as [number, number, number, number]),
  ];
  const mat = floorMat as THREE.MeshStandardMaterial;
  mat.onBeforeCompile = (s) => {
    s.uniforms.wetSpots = { value: spots.map(([x, z, r, a]) => new THREE.Vector4(x, z, r, a)) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWetXZ;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWetXZ = (modelMatrix * vec4(transformed, 1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 wetSpots[${spots.length}]; varying vec2 vWetXZ;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(wh(i), wh(i+vec2(1,0)), f.x), mix(wh(i+vec2(0,1)), wh(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float wet = 0.;
        float brk = wn(vWetXZ * 3.1) * .6 + wn(vWetXZ * 9.7) * .4;
        for (int i = 0; i < ${spots.length}; i++) {
          vec4 sp = wetSpots[i];
          float d = length(vWetXZ - sp.xy) / sp.z + (brk - .5) * .7;
          wet = max(wet, sp.w * (1. - smoothstep(.55, 1., d)));
        }
        diffuseColor.rgb *= 1. - wet * .3;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.9, .98, roughnessFactor), .18 + .12 * roughnessFactor, wet);');
  };
  mat.customProgramCacheKey = () => 'wet-floor';
  mat.envMapIntensity = 0.6;
}
plane(RX * 2, H, brick, 0, H / 2, -RZ); // north wall
plane(RZ * 2 + 6, H, brickSide, -RX, H / 2, 1, Math.PI / 2); // west wall
plane(RZ * 2 + 6, H, brickSide, RX, H / 2, 1, -Math.PI / 2); // east wall
plane(RX * 2 + 4, RZ * 2 + 6, roof, 0, H, 1, 0, Math.PI / 2);
// ---------------- warehouse shell: the steel, pipes and dirt that make it a building ----------------
// (a function, called at the start of build(), because it uses the corner kit defined further down)
function buildShell() {
const darkSteel = pbr('rusty_metal_02', 1, 3, { color: '#4a4440', roughness: 0.8 });
const galv = new THREE.MeshStandardMaterial({ color: '#7d8287', metalness: 0.8, roughness: 0.5 });
const conduitMat = new THREE.MeshStandardMaterial({ color: '#8c8f92', metalness: 0.75, roughness: 0.45 });
const dadoMat = pbr('whitewashed_brick', 10, 0.9, { metalness: 0, roughness: 1, color: '#d6d0c4' }); // whitewashed lower brick, the way artist studios paint them
// poured concrete dado, 1.2 m, on the three walls
box(RX * 2, 1.2, 0.08, dadoMat, 0, 0.6, -RZ + 0.04, false);
box(0.08, 1.2, RZ * 2 + 6, dadoMat, -RX + 0.04, 0.6, 1, false);
box(0.08, 1.2, RZ * 2 + 6, dadoMat, RX - 0.04, 0.6, 1, false);
for (const x of [-RX + 0.1, RX - 0.1]) box(0.06, 1.2, 0.06, galv, x, 0.6, -RZ + 0.1, false); // corner guards
// heavy timber mill construction: square posts with cast-iron caps, timber girders, joists under a plank deck
const timberPost = pbr('rough_wood', 1, 5, { metalness: 0, color: '#d2b08a' });
const timberLong = pbr('rough_wood', 9, 1, { metalness: 0, color: '#c4a27c' });
const castIron = new THREE.MeshStandardMaterial({ color: '#1d1c1a', roughness: 0.55, metalness: 0.6 });
const iBeam = (x: number, z: number) => {
  box(0.32, H - 0.64, 0.32, timberPost, x, (H - 0.64) / 2, z);
  box(0.42, 0.14, 0.42, castIron, x, H - 0.71, z); // pintle cap
  box(0.36, 0.05, 0.36, castIron, x, 0.025, z); // base shoe
  box(0.34, 0.1, 0.9, timberPost, x, H - 0.69, z); // bolster under the girder
};
for (const x of [-4.5 * S, 4.5 * S]) iBeam(x, -1.5 * S);
// the south girder line spans wall to wall: posts there would stand in the lane and the painter's view
// girders on the post lines, joists across them every 0.8 m
for (const z of [-5.2, -1.5, 2.2]) box(RX * 2, 0.42, 0.3, timberLong, 0, H - 0.43, z * S);
for (let x = -RX + 0.4; x < RX; x += 0.8) box(0.09, 0.22, RZ * 2 + 6, timberLong, x, H - 0.11, 1, false);
// galvanised round duct with seams, hung from the joists
{
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, RX * 2, 28, 1, true), galv);
  duct.rotation.z = Math.PI / 2;
  duct.position.set(0, H - 1.35, -0.2);
  scene.add(duct);
  for (let x = -RX + 0.6; x < RX; x += 1.2) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.012, 6, 28), galv);
    seam.rotation.y = Math.PI / 2;
    seam.position.set(x, H - 1.35, -0.2);
    scene.add(seam);
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.85, 4), darkSteel);
    hanger.position.set(x, H - 0.8, -0.2);
    scene.add(hanger);
  }
}
// red sprinkler main with heads
{
  const red = new THREE.MeshStandardMaterial({ color: '#7e1c14', roughness: 0.55, metalness: 0.3 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, RX * 2, 10), red);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0, H - 0.55, 1.9);
  scene.add(pipe);
  for (let x = -RX + 1.5; x < RX; x += 3) {
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), red);
    drop.position.set(x, H - 0.66, 1.9);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.01, 0.03, 10), galv);
    head.position.set(x, H - 0.76, 1.9);
    scene.add(drop, head);
  }
}
// conduit runs, junction boxes and the breaker panel on the east wall
{
  const run = (pts: [number, number, number][]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts.at(i + 1)!);
      const len = a.distanceTo(b);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), conduitMat);
      c.position.copy(a).add(b).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      scene.add(c);
    }
  };
  const jbox = (x: number, y: number, z: number, along: 'x' | 'z') => box(along === 'x' ? 0.12 : 0.05, 0.12, along === 'x' ? 0.05 : 0.12, galv, x, y, z, false);
  const ex = RX - 0.05;
  box(0.1, 0.8, 0.55, new THREE.MeshStandardMaterial({ color: '#6f7377', metalness: 0.6, roughness: 0.55 }), RX - 0.07, 1.65, -1.6);
  box(0.005, 0.7, 0.002, new THREE.MeshStandardMaterial({ color: '#222' }), RX - 0.12, 1.65, -1.6, false);
  run([[ex, 2.05, -1.7], [ex, 4.25, -1.7], [ex, 4.25, -RZ + 0.05], [-RX + 0.05, 4.25, -RZ + 0.05], [-RX + 0.05, 4.25, RZ]].map(([x, y, z]) => [x, y, z]) as [number, number, number][]);
  run([[ex, 2.05, -1.5], [ex, 4.1, -1.5], [ex, 4.1, RZ + 1]]);
  jbox(ex, 4.25, -1.9, 'z');
  jbox(-2.5, 4.25, -RZ + 0.05, 'x');
  jbox(2.8, 4.25, -RZ + 0.05, 'x');
  jbox(-RX + 0.05, 4.25, -1.2, 'z');
  run([[2.8, 4.25, -RZ + 0.05], [2.8, 1.25, -RZ + 0.05]]);
  jbox(2.8, 1.25, -RZ + 0.07, 'x');
}
// high bank of grimy steel-mullion windows on the east wall, night outside
{
  const glass = cnv(1024, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#1b2430');
    gr.addColorStop(1, '#0c1016');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 3; i++) {
      const lg = g.createRadialGradient(150 + i * 340, 200, 4, 150 + i * 340, 200, 120);
      lg.addColorStop(0, 'rgba(255,176,96,0.55)');
      lg.addColorStop(1, 'rgba(255,176,96,0)');
      g.fillStyle = lg;
      g.fillRect(0, 0, 1024, 256);
    }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${40 + rnd() * 40},${36 + rnd() * 30},${28 + rnd() * 20},${rnd() * 0.35})`;
      g.fillRect(rnd() * 1024, rnd() * 256, 2 + rnd() * 6, 2 + rnd() * 6);
    }
  });
  void glass;
  // night skyline, drawn once: haze at the horizon, three depths of blocks with lit windows, stacks and a water tower.
  // The window plane looks into it with a parallax shader (a virtual backdrop 6 m behind the brick), so it
  // slides against the mullions as you move. Basic shading, no fog: it is outside the room's haze.
  const sky = cnv(1024, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#05070c');
    gr.addColorStop(0.55, '#141a26');
    gr.addColorStop(0.8, '#4a3424');
    gr.addColorStop(1, '#6b4426');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(200,210,230,${rnd() * 0.5})`;
      g.fillRect(rnd() * 1024, rnd() * 200, 1, 1);
    }
    const layer = (base: number, minH: number, maxH: number, col: string, lit: number, wsz: number) => {
      let x = -20;
      while (x < 1044) {
        const w = 30 + rnd() * 70, h = minH + rnd() * (maxH - minH);
        g.fillStyle = col;
        g.fillRect(x, base - h, w, h + 200);
        for (let wy = base - h + 6; wy < base - 4; wy += wsz * 2.2)
          for (let wx = x + 4; wx < x + w - 4; wx += wsz * 2)
            if (rnd() < lit) {
              g.fillStyle = rnd() < 0.8 ? `rgba(255,${170 + rnd() * 50},${90 + rnd() * 40},${0.5 + rnd() * 0.5})` : 'rgba(150,200,255,0.7)';
              g.fillRect(wx, wy, wsz, wsz * 1.2);
            }
        if (rnd() < 0.25) {
          g.fillStyle = '#ff2a1a';
          g.fillRect(x + w / 2, base - h - 4, 2, 2);
        }
        x += w + rnd() * 6;
      }
    };
    layer(420, 60, 200, '#0b0e15', 0.18, 2);
    // two brick stacks and a water tower on the middle row, like the warehouse district in the refs
    g.fillStyle = '#0a0c10';
    g.fillRect(300, 170, 22, 300);
    g.fillRect(340, 210, 18, 260);
    g.fillRect(700, 290, 6, 80);
    g.fillRect(730, 290, 6, 80);
    g.beginPath();
    g.moveTo(690, 300);
    g.lineTo(745, 300);
    g.lineTo(740, 250);
    g.lineTo(718, 236);
    g.lineTo(695, 250);
    g.fill();
    layer(470, 40, 120, '#07080c', 0.25, 3);
    layer(520, 30, 80, '#030405', 0.3, 4);
    const haze = g.createLinearGradient(0, 330, 0, 512);
    haze.addColorStop(0, 'rgba(255,150,70,0)');
    haze.addColorStop(1, 'rgba(255,150,70,0.22)');
    g.fillStyle = haze;
    g.fillRect(0, 330, 1024, 182);
  });
  const ww = RZ * 1.7, wh = 0.8;
  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, wh),
    new THREE.ShaderMaterial({
      fog: false,
      toneMapped: true,
      uniforms: { sky: { value: sky }, size: { value: new THREE.Vector2(ww, wh) }, off: { value: 0 } },
      vertexShader: `varying vec3 vLocal, vView; varying vec2 vUv;
        void main(){
          vUv = uv; vLocal = position;
          vec3 camLocal = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
          vView = position - camLocal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `uniform sampler2D sky; uniform vec2 size; uniform float off; varying vec3 vLocal, vView; varying vec2 vUv;
        void main(){
          vec3 d = normalize(vView);
          vec2 hit = vLocal.xy + d.xy * (6. / max(-d.z, .05));   // backdrop 6 m behind the glass
          // the windows sit 3 m above eye level, so the horizon is pulled down: from the floor you see the tower tops
          vec2 uv = hit / vec2(size.x * 3., 8.) + vec2(.5, .1 + off);
          vec3 col = texture2D(sky, uv).rgb * 1.1;
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  win.rotation.y = -Math.PI / 2;
  win.position.set(RX - 0.02, 4.75, 0.2);
  scene.add(win);
  // smudged glass in front: lit by the room, rough 0.4, alpha from a smear map
  const smear = cnv(512, 128, (g) => {
    g.fillStyle = 'rgb(22,22,22)';
    g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(255,255,255,${rnd() * 0.25})`;
      g.beginPath();
      g.ellipse(rnd() * 512, rnd() * 128, 4 + rnd() * 30, 2 + rnd() * 10, rnd() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.2})`;
      g.fillRect(rnd() * 512, rnd() * 60, 1 + rnd() * 2, 30 + rnd() * 70); // rain streaks dried on
    }
  }, false);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshStandardMaterial({ color: '#8d9a9e', roughness: 0.4, metalness: 0, transparent: true, alphaMap: smear, opacity: 0.4, depthWrite: false }));
  pane.rotation.y = -Math.PI / 2;
  pane.position.set(RX - 0.035, 4.75, 0.2);
  scene.add(pane);
  const panes = 12;
  for (let i = 0; i <= panes; i++) box(0.05, 0.82, 0.035, darkSteel, RX - 0.05, 4.75, 0.2 - (RZ * 0.85) + (i * RZ * 1.7) / panes, false);
  for (const y of [4.35, 4.75, 5.15]) box(0.05, 0.035, RZ * 1.7, darkSteel, RX - 0.05, y, 0.2, false);
  const spill = new THREE.SpotLight('#9fb0c8', 6, 9, 0.6, 0.9, 2);
  spill.position.set(RX + 0.5, 5.0, 0.2);
  spill.target.position.set(RX - 3.5, 0, 0.6);
  scene.add(spill, spill.target);

  // tall multi-pane factory windows down the west wall, the bay rhythm of a Northeast Minneapolis mill building:
  // segmental brick arch, concrete sill, deep brick reveals, a hopper sash that's propped open
  const revealMat = pbr('red_brick_03', 0.35, 2.2, { metalness: 0 });
  const archMat = pbr('red_brick_03', 1.2, 0.3, { metalness: 0, color: '#8a6a5a' });
  const sash = new THREE.MeshStandardMaterial({ color: '#1f2622', roughness: 0.7, metalness: 0.3 });
  const sillMat = new THREE.MeshStandardMaterial({ color: '#8d877c', roughness: 0.95 });
  const tw = 1.45, th = 2.7, y0 = 1.3, yc = y0 + th / 2, X = -RX;
  for (const z of [-3.0, 0.3, 3.6]) {
    const m = (win.material as THREE.ShaderMaterial).clone();
    m.uniforms.sky.value = sky;
    m.uniforms.size.value = new THREE.Vector2(tw, th);
    m.uniforms.off.value = 0.12;
    const wnd = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), m);
    wnd.rotation.y = Math.PI / 2;
    wnd.position.set(X + 0.015, yc, z);
    scene.add(wnd);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), pane.material);
    gl.rotation.y = Math.PI / 2;
    gl.position.set(X + 0.03, yc, z);
    scene.add(gl);
    // sash grid: 4 x 6 panes
    for (let i = 0; i <= 4; i++) box(0.04, th, 0.035, sash, X + 0.04, yc, z - tw / 2 + (i * tw) / 4, false);
    for (let j = 0; j <= 6; j++) box(0.04, 0.035, tw, sash, X + 0.04, y0 + (j * th) / 6, z, false);
    // a hopper pane tipped in at the top
    const hop = new THREE.Group();
    hop.position.set(X + 0.05, y0 + th * (5 / 6), z);
    hop.rotation.z = -0.35;
    const hp = new THREE.Mesh(new THREE.BoxGeometry(0.03, th / 6, tw - 0.06), sash);
    hp.position.y = th / 12;
    hop.add(hp);
    scene.add(hop);
    // reveals: the wall is 0.3 m of brick, so the window sits back in a deep opening
    box(0.3, th + 0.1, 0.12, revealMat, X + 0.15, yc, z - tw / 2 - 0.06);
    box(0.3, th + 0.1, 0.12, revealMat, X + 0.15, yc, z + tw / 2 + 0.06);
    box(0.34, 0.07, tw + 0.3, sillMat, X + 0.17, y0 - 0.035, z);
    const arch = box(0.3, 0.26, tw + 0.3, archMat, X + 0.15, y0 + th + 0.13, z);
    arch.castShadow = false;
    // cold street light through the glass
    const sl = new THREE.SpotLight('#8fa2c4', 4, 8, 0.55, 0.9, 2);
    sl.position.set(X - 1.5, 3.4, z);
    sl.target.position.set(X + 3.5, 0, z + 0.4);
    scene.add(sl, sl.target);
  }
}
// floor: expansion joints, hairline cracks, dirt along every wall and column base
{
  const W = RX * 2, D = RZ * 2 + 6;
  const px = 160; // pixels per metre
  const ov = cnv(Math.round(W * px / 2), Math.round(D * px / 2), (g) => {
    const k = px / 2;
    g.clearRect(0, 0, W * k, D * k);
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 2;
    for (let x = 3; x < W; x += 3) { g.beginPath(); g.moveTo(x * k, 0); g.lineTo(x * k, D * k); g.stroke(); }
    for (let z = 3; z < D; z += 3) { g.beginPath(); g.moveTo(0, z * k); g.lineTo(W * k, z * k); g.stroke(); }
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.lineWidth = 1;
    for (let c = 0; c < 14; c++) {
      let x = rnd() * W * k, y = rnd() * D * k;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 30; st++) { x += (rnd() - 0.5) * 14; y += (rnd() - 0.3) * 10; g.lineTo(x, y); }
      g.stroke();
    }
    const edge = (x0: number, y0: number, x1: number, y1: number, w0: number, h0: number) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(8,6,4,0.7)');
      gr.addColorStop(1, 'rgba(8,6,4,0)');
      g.fillStyle = gr;
      g.fillRect(Math.min(x0, x1), Math.min(y0, y1), w0, h0);
    };
    const m = 0.7 * k;
    edge(0, 0, m, 0, m, D * k);
    edge(W * k, 0, W * k - m, 0, m, D * k);
    const nz = (3) * k; // north wall sits 3 m into the canvas (floor runs 3 m past it)
    void nz;
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(10,8,6,${rnd() * 0.12})`;
      g.beginPath();
      g.arc(rnd() * W * k, rnd() * D * k, 4 + rnd() * 40, 0, 7);
      g.fill();
    }
    for (const cx of [-4.5 * S, 4.5 * S]) {
      const x = (cx + RX) * k, y = (-1.5 * S - (1 - D / 2)) * k;
      const gr = g.createRadialGradient(x, y, 5, x, y, 0.8 * k);
      gr.addColorStop(0, 'rgba(8,6,4,0.65)');
      gr.addColorStop(1, 'rgba(8,6,4,0)');
      g.fillStyle = gr;
      g.fillRect(x - k, y - k, 2 * k, 2 * k);
    }
  });
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: ov, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(0, 0.002, 1);
  scene.add(dirt);
  // the north wall foot gets its own dark band
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.9), new THREE.MeshBasicMaterial({ map: cnv(8, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(8,6,4,0.75)'); gr.addColorStop(1, 'rgba(8,6,4,0)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); }), transparent: true, depthWrite: false }));
  foot.rotation.x = -Math.PI / 2;
  foot.position.set(0, 0.003, -RZ + 0.45);
  scene.add(foot);
}
// wall grime: kick marks and damp along the baseboard, and leak streaks running down from the corners.
// One alpha mask per wall run, multiplied darker where the mop water and hands hit hardest.
{
  const band = (len: number) => cnv(Math.round(len * 64), 128, (g) => {
    const W = Math.round(len * 64);
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(14,10,6,0.85)');
    gr.addColorStop(0.25, 'rgba(14,10,6,0.45)');
    gr.addColorStop(1, 'rgba(14,10,6,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, 128);
    for (let i = 0; i < len * 6; i++) {
      g.fillStyle = `rgba(10,8,5,${0.15 + rnd() * 0.35})`;
      g.fillRect(rnd() * W, 70 + rnd() * 50, 6 + rnd() * 40, 2 + rnd() * 5); // scuffs
    }
    for (let i = 0; i < len * 2; i++) {
      const x = rnd() * W, h = 40 + rnd() * 80;
      const s = g.createLinearGradient(0, 128 - h, 0, 128);
      s.addColorStop(0, 'rgba(20,14,6,0)');
      s.addColorStop(1, 'rgba(20,14,6,0.5)');
      g.fillStyle = s;
      g.fillRect(x, 128 - h, 10 + rnd() * 30, h); // damp wicking up
    }
  });
  const streak = cnv(64, 512, (g) => {
    for (let i = 0; i < 9; i++) {
      const x = 8 + rnd() * 48, w = 2 + rnd() * 8, l = 200 + rnd() * 312;
      const s = g.createLinearGradient(0, 0, 0, l);
      s.addColorStop(0, 'rgba(18,14,8,0.6)');
      s.addColorStop(1, 'rgba(18,14,8,0)');
      g.fillStyle = s;
      g.fillRect(x, 0, w, l);
    }
  });
  const decalMat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: true });
  const put = (w: number, h: number, map: THREE.Texture, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decalMat(map));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };
  put(RX * 2, 0.9, band(RX * 2), 0, 0.45, -RZ + 0.082, 0); // north, on the dado face
  put(RZ * 2 + 6, 0.9, band(RZ * 2 + 6), -RX + 0.082, 0.45, 1, Math.PI / 2);
  put(RZ * 2 + 6, 0.9, band(RZ * 2 + 6), RX - 0.082, 0.45, 1, -Math.PI / 2);
  for (const [x, z, ry] of [[-RX + 0.5, -RZ + 0.005, 0], [RX - 0.5, -RZ + 0.005, 0], [-RX + 0.005, -RZ + 0.5, Math.PI / 2], [RX - 0.005, -RZ + 0.5, -Math.PI / 2]] as const) {
    put(0.9, 3.6, streak, x, H - 1.8 - 0.2, z, ry); // under the roof deck, above the dado
  }
}
}

// ---------------- lights ----------------
scene.add(new THREE.HemisphereLight('#161D26', '#0b0908', 0.06));
const moon = new THREE.DirectionalLight('#8fa6d6', 0.12); // cold light from the high windows
moon.position.set(8, 9, 4);
scene.add(moon);

type Lamp = { light: THREE.SpotLight; bulb: THREE.MeshBasicMaterial; cone: THREE.Mesh; base: number; flicker: boolean };
const lamps: Lamp[] = [];
function coneMat(color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(color) }, k: { value: 0.18 } }, // faint: no milky haze
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; uniform float k; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(color * edge * vY * vY * .16 * k, 1.); }',
  });
}
async function lamp(x: number, z: number, color = '#ffd2a0', power = 420, flicker = false) {
  const g = await prop('hanging_industrial_lamp', x, H - 1.36 - 0.75, z);
  const light = new THREE.SpotLight(color, power * 0.55, 0, 0.72, 0.65, 2); // the room got smaller, so the same lamp reads brighter
  light.position.set(x, H - 2.05, z);
  light.target.position.set(x, 0, z);
  light.castShadow = true;
  light.shadow.mapSize.set(lowPower ? 512 : 1024, lowPower ? 512 : 1024);
  light.shadow.bias = -0.0004;
  light.shadow.radius = 4;
  scene.add(light, light.target);
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(4), toneMapped: false });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), bulb);
  b.position.set(x, H - 2.12, z);
  scene.add(b);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 2.6, H - 2.1, 32, 1, true), coneMat(color));
  cone.position.set(x, (H - 2.1) / 2, z);
  scene.add(cone);
  lamps.push({ light, bulb, cone, base: power * 0.55, flicker });
  return g;
}

// ---------------- interactables ----------------
type Item = { id: string; label: string; kind: string; desc: string; link?: string; obj: THREE.Object3D; at: THREE.Vector3; focus: FocusId; dist?: number; proxy?: THREE.Group };
const items: Item[] = [];
const itemOf = new WeakMap<THREE.Object3D, Item>();
// invisible boxes in the object's own frame: picking tests 12 triangles per box instead of a 5k-tri prop.
// perChild: one box per direct child (a group of separate shelves), otherwise one box for the whole object.
const proxyGeo = new THREE.BoxGeometry(1, 1, 1);
const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function pickProxy(obj: THREE.Object3D, perChild = false) {
  obj.updateWorldMatrix(true, true);
  const inv = obj.matrixWorld.clone().invert();
  const group = new THREE.Group();
  for (const part of perChild ? [...obj.children] : [obj]) {
    const b = new THREE.Box3(), tb = new THREE.Box3(), m4 = new THREE.Matrix4();
    part.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      b.union(tb.copy(m.geometry.boundingBox!).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)));
    });
    if (b.isEmpty()) continue;
    const p = new THREE.Mesh(proxyGeo, proxyMat);
    p.visible = false;
    b.getCenter(p.position);
    b.getSize(p.scale);
    group.add(p);
  }
  obj.add(group);
  return group;
}
function item(i: Omit<Item, 'at' | 'proxy'> & { at?: THREE.Vector3; proxy?: boolean | 'perChild' }) {
  const at = i.at ?? new THREE.Box3().setFromObject(i.obj).getCenter(new THREE.Vector3());
  const it = { ...i, at, proxy: i.proxy ? pickProxy(i.obj, i.proxy === 'perChild') : undefined } as Item;
  i.obj.traverse((o) => itemOf.set(o, it));
  items.push(it);
  return it;
}

// ---------------- focus points ----------------
type FocusId = 'map' | 'overview' | 'desk' | 'scholar' | 'painter' | 'artist' | 'athlete';
const FOCUS: Record<FocusId, { label: string; pos: THREE.Vector3; look: THREE.Vector3 }> = {
  // the cutaway: above the roof, everything over the cut is clipped, like the drawings
  map: { label: 'Cutaway', pos: new THREE.Vector3(5.2, 9.6, 12.4), look: new THREE.Vector3(0.2, 0.0, -0.9) },
  // the war room from the loft rail
  overview: { label: 'The loft', pos: new THREE.Vector3(0.9, 4.25, 4.85), look: new THREE.Vector3(0.9, 0.6, -5.0) },
  desk: FULL ? { label: 'War table', pos: new THREE.Vector3(0.9, 1.75, -1.95), look: new THREE.Vector3(0.9, 1.25, -6) } : { label: 'The board', pos: new THREE.Vector3(0.75, 1.7, -0.9), look: new THREE.Vector3(0.75, 3.2, -6) },
  scholar: { label: 'The scholar', pos: new THREE.Vector3(-1.6, 1.7, -1.4), look: new THREE.Vector3(-8, 1.2, -5.2) },
  painter: { label: 'The painter', pos: new THREE.Vector3(-1.4, 1.7, 0.9), look: new THREE.Vector3(-8.2, 1.35, 0.4) },
  artist: { label: 'The artist', pos: new THREE.Vector3(2.4, 1.7, -1.6), look: new THREE.Vector3(7.4, 1.15, -5.0) },
  athlete: { label: 'The athlete', pos: new THREE.Vector3(1.0, 1.7, -0.4), look: new THREE.Vector3(8.6, 1.9, 4.6) },
};
for (const f of Object.values(FOCUS)) for (const v of [f.pos, f.look]) v.set(v.x * S, v.y, v.z * S);
const ORDER = Object.keys(FOCUS) as FocusId[];

// the places menu lives on a screen in the wall: click a row to go there
const menuCanvas = document.createElement('canvas');
menuCanvas.width = 760;
menuCanvas.height = 460;
const menuTex = new THREE.CanvasTexture(menuCanvas);
menuTex.colorSpace = THREE.SRGBColorSpace;
let menuMesh: THREE.Mesh | null = null;
// the live station index on the 3 x 2 wall, and the dossier folders it opens
let stWall: ReturnType<typeof stationWall> | null = null;
let doss: ReturnType<typeof dossiers> | null = null;
const mapScreens: THREE.Mesh[] = [];
let spray: ReturnType<typeof sprayWall> | null = null;
let spraying = false, sprayT = 0;
let lib: ReturnType<typeof library> | null = null;
let rack: ReturnType<typeof merchRack> | null = null;
let hoopG: ReturnType<typeof hoopGame> | null = null;
let hoopObj: THREE.Object3D | null = null;
// circuits on the breaker panel: each switch cuts one family of practicals
const power = { lamps: true, string: true, neon: true, screens: true };
const stringParts: { light: THREE.Light; bulb: THREE.MeshBasicMaterial; base: THREE.Color; i: number }[] = [];
const wallGlowBase = 3.2;
let wallGlowRef: THREE.Light | null = null;
// the lounge lighter: hold to strike
let lighter: { flame: THREE.Mesh; light: THREE.PointLight; on: boolean; obj: THREE.Object3D } | null = null;
let hqData: (HQData & { reads: Read[]; merch: Merch[] }) | null = null;
let menuHover = -1;
const MENU_TOP = 88, MENU_ROW = 52;
function drawMenu() {
  const g = menuCanvas.getContext('2d')!;
  if (!FULL) return drawDispatch(g);
  g.fillStyle = '#020a05';
  g.fillRect(0, 0, 760, 460);
  g.fillStyle = '#7df59b';
  g.font = 'bold 30px "Courier New", monospace';
  g.fillText('SANKTUARY // PLACES', 30, 54);
  g.fillRect(30, 68, 700, 2);
  ORDER.forEach((id, i) => {
    const y = MENU_TOP + i * MENU_ROW;
    const on = id === here, hov = i === menuHover;
    if (on || hov) {
      g.fillStyle = on ? '#7df59b' : 'rgba(125,245,155,0.22)';
      g.fillRect(24, y + 6, 712, MENU_ROW - 10);
    }
    g.fillStyle = on ? '#020a05' : '#7df59b';
    g.font = 'bold 32px "Courier New", monospace';
    g.fillText(`${i + 1}  ${FOCUS[id].label.toUpperCase()}`, 44, y + 42);
    if (on) {
      g.font = '24px "Courier New", monospace';
      g.fillText('YOU ARE HERE', 520, y + 40);
    }
  });
  for (let y = 0; y < 460; y += 4) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, y, 760, 1);
  }
  menuTex.needsUpdate = true;
}
// 2026-12-16 Brahima: the board's left screen tells the story, not the floor plan (places moved to the top bar)
function drawDispatch(g: CanvasRenderingContext2D) {
  const ink = '#7df59b';
  g.fillStyle = '#020a05';
  g.fillRect(0, 0, 760, 460);
  g.fillStyle = ink;
  g.font = 'bold 30px "Courier New", monospace';
  g.fillText('SANKTUARY // DISPATCH', 30, 54);
  const now = new Date();
  g.font = '22px "Courier New", monospace';
  g.fillText(now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Chicago' }) + ' MSP', 610, 54);
  g.fillRect(30, 68, 700, 2);
  g.font = 'bold 21px "Courier New", monospace';
  g.fillText('MISSION: AN INTEGRATED AND INTERCONNECTED', 30, 108);
  g.fillText('AFRICAN DIASPORA. SEVEN STATIONS, ONE NETWORK.', 30, 136);
  g.fillStyle = 'rgba(125,245,155,0.35)';
  g.fillRect(30, 156, 700, 1);
  const ops: [string, string, string][] = [
    ['OP-01', 'KEEP GOING', 'FOOTAGE DUE'],
    ['OP-02', 'CITIES VOL. 2', '3 PROFILES LEFT'],
    ['OP-03', 'OPEN VERSES', '2 SLOTS OPEN'],
    ['OP-04', 'THE MOVE-IN', 'FILL THE WALLS'],
  ];
  g.font = 'bold 26px "Courier New", monospace';
  ops.forEach(([id, name, st], i) => {
    const y = 200 + i * 52;
    g.fillStyle = ink;
    g.fillText(id, 30, y);
    g.fillText(name, 150, y);
    g.font = '22px "Courier New", monospace';
    g.fillText(st, 470, y);
    g.font = 'bold 26px "Courier New", monospace';
    // a lamp per op: lit = needs a hand
    g.beginPath();
    g.arc(718, y - 9, 8, 0, 7);
    if (i !== 2) g.fill();
    else (g.strokeStyle = ink), g.stroke();
  });
  g.font = '20px "Courier New", monospace';
  g.fillStyle = 'rgba(125,245,155,0.7)';
  g.fillText('CLICK A STATION ON THE MAP TO OPEN ITS FILE', 30, 430);
  for (let y = 0; y < 460; y += 4) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, y, 760, 1);
  }
  menuTex.needsUpdate = true;
}
function menuRow(uv: THREE.Vector2) {
  if (!FULL) return -1;
  const py = (1 - uv.y) * 460;
  const i = Math.floor((py - MENU_TOP) / MENU_ROW);
  return i >= 0 && i < ORDER.length ? i : -1;
}

// footage wall: CRTs full of static, now and then a frame of footage rolls through
const staticMats: THREE.ShaderMaterial[] = [];
function staticMat(seed: number, still: THREE.Texture | null) {
  const m = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { time: { value: 0 }, seed: { value: seed }, still: { value: still }, hasStill: { value: still ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time, seed, hasStill; uniform sampler2D still; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 uv = vUv; float t = floor(time * 24.);
        float n = h(floor(uv * vec2(160., 120.)) + t + seed * 13.);
        float roll = smoothstep(.0, .08, abs(fract(uv.y - time * .23 + seed) - .5));
        float phase = fract(time * .07 + seed * .37);
        float show = hasStill * smoothstep(.55, .6, phase) * (1. - smoothstep(.9, .95, phase));
        vec2 j = uv + vec2((h(vec2(t, uv.y * 40.)) - .5) * .01, 0.);
        float img = dot(texture2D(still, j).rgb, vec3(.33));
        float v = mix(n * .75, img * 1.1 + n * .18, show);
        v *= .55 + .45 * roll;
        v *= .82 + .18 * step(.5, fract(uv.y * 160.));
        vec2 c = uv - .5; v *= 1. - dot(c, c) * 1.6;
        gl_FragColor = vec4(vec3(v) * vec3(.92, .97, 1.) * 1.35, 1.);
      }`,
  });
  staticMats.push(m);
  return m;
}
async function tvWall(baseX: number, z0: number) {
  // stacked against the east wall, facing into the room
  const spots: [number, number, number, number][] = [
    // dz, y, scale, yaw
    [0, 0, 1.25, -0.05], [0.95, 0, 1.0, 0.12], [1.85, 0, 1.15, -0.1],
    [0.25, 0, 0.95, 0.06], [1.3, 0, 1.05, -0.08], [0.75, 0, 0.85, 0.2],
  ];
  const stills = ['poster_2', 'screen_map', 'mural', 'poster_4', 'tag_5', 'poster_0'];
  const g = new THREE.Group();
  const layers = [0, 0, 0, 1, 1, 2];
  const heights: number[] = [0, 0, 0];
  let i = 0;
  for (const [dz, , sc, yaw] of spots) {
    const layer = layers[i];
    const y = heights[layer];
    const tv = await prop('Television_01', baseX - (layer === 0 ? 0 : 0.08), y, z0 + dz * 1.55, -Math.PI / 2 + yaw, sc * 1.6);
    const b = new THREE.Box3().setFromObject(tv);
    if (layer < 2) heights[layer + 1] = Math.max(heights[layer + 1], b.max.y - 0.01);
    const size = b.getSize(new THREE.Vector3());
    const still = texLoader.load(A + 'decals/' + stills[i] + '.png');
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), staticMat(i * 0.61 + 0.2, still));
    const sw = size.z * 0.62, sh = size.y * 0.6;
    scr.scale.set(sw, sh, 1);
    scr.position.set(b.min.x - 0.004, b.min.y + size.y * 0.53, (b.min.z + b.max.z) / 2 - size.z * 0.06);
    scr.rotation.y = -Math.PI / 2;
    scene.add(scr);
    tv.attach(scr);
    if (i === 0) crtScreen(tv, scr); // the big set at the bottom plays the loop
    g.attach(tv);
    i++;
  }
  scene.add(g);
  const glow = new THREE.PointLight('#dde6ff', 3.2, 5, 2);
  glow.position.set(baseX - 1.4, 1.2, z0 + 1.4);
  scene.add(glow);
  staticGlow = glow;
  return g;
}
let staticGlow: THREE.PointLight | null = null;
function neonSign(x: number, y: number, z: number) {
  // the S, bent in green tube, and the name in white glass under it
  const g = new THREE.Group();
  const pts = [
    [0.55, 0.5], [0.0, 0.62], [-0.5, 0.42], [-0.45, 0.08], [0.0, 0.0], [0.45, -0.08], [0.5, -0.42], [0.0, -0.62], [-0.55, -0.5],
  ].map(([a, b]) => new THREE.Vector3(0, b, a));
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#4b9560').multiplyScalar(5.5), toneMapped: false });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.035, 10), tubeMat);
  tube.scale.setScalar(0.9);
  g.add(tube);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const x2 = c.getContext('2d')!;
  x2.font = 'italic 700 120px "Helvetica Neue", Arial, sans-serif';
  x2.textAlign = 'center';
  x2.textBaseline = 'middle';
  x2.strokeStyle = '#fff';
  x2.lineWidth = 9;
  x2.lineJoin = 'round';
  x2.strokeText('sanktuary.', 512, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const word = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.49), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(2.6, 2.6, 2.6), toneMapped: false, depthWrite: false }));
  word.rotation.y = -Math.PI / 2;
  word.position.set(0, -1.0, 0);
  g.add(word);
  g.position.set(x, y, z);
  scene.add(g);
  const l = new THREE.PointLight('#6fdc8f', 6, 4.5, 2);
  l.position.set(x - 0.6, y - 0.3, z);
  scene.add(l);
  neon = { mat: tubeMat, word: word.material as THREE.MeshBasicMaterial, light: l };
}
let neon: { mat: THREE.MeshBasicMaterial; word: THREE.MeshBasicMaterial; light: THREE.PointLight } | null = null;
function windowPatches() {
  // streetlight falling through the high windows behind you, laid on the concrete
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.filter = 'blur(10px)';
  g.fillStyle = '#fff';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(70 + i * 196, 70 + j * 196, 170, 170);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color('#ffb46e').multiplyScalar(0.42), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  for (const [x, z, s] of [[-1.6, 2.6, 1], [1.6, 3.4, 0.95], [4.8, 4.0, 0.9]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9 * s, 2.6 * s), mat);
    m.rotation.set(-Math.PI / 2, 0, 0.32);
    m.position.set(x, 0.01, z);
    scene.add(m);
  }
}

// ---------------- corner kit: things built from code where no scanned model exists ----------------
const wood = pbr('wood_table_001', 1, 1, { metalness: 0 });
const darkWood = pbr('dark_wooden_planks', 0.5, 1, { metalness: 0, color: '#8a7a6a' });
const ply = pbr('plywood', 1, 1, { metalness: 0 });
const steel = new THREE.MeshStandardMaterial({ color: '#2b2c2e', metalness: 0.85, roughness: 0.42 });
// softened edges: nothing in a lived-in room has a perfect 90 degree corner
function rbox(w: number, h: number, d: number) {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18);
}
function mk(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cnv(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
let seedN = 7;
const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
// shelves full of books: the Poly Haven worn bookshelf, filled with one instanced mesh per unit.
// Board tops measured in Blender; the gap at SET_ROW is kept free for the encyclopedia set (batch 2).
const shelfGroup = new THREE.Group();
scene.add(shelfGroup);
const SHELF_TOPS = [0.11, 0.39, 0.67, 0.96, 1.28, 1.66, 2.06];
const SET_ROW = 3, SHELF_W = 1.22, SHELF_BACK = -0.27;
const bookGeo = rbox(1, 1, 1);
const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
async function bookshelf(x: number, z: number, rotY: number, catalog?: { rows: number[]; width: number }) {
  const g = await gprop('wooden_bookshelf_worn', x, 0, z, rotY, true, shelfGroup);
  const pal = ['#5b2a22', '#2c3a2e', '#1f2b3d', '#7a6a4a', '#3a2d24', '#8b7b5e', '#1c1c1c', '#6b3b2a', '#40483a', '#b8a888'];
  const inst = new THREE.InstancedMesh(bookGeo, bookMat, 300);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  let n = 0;
  for (let r = 0; r < SHELF_TOPS.length - 1; r++) {
    const y0 = SHELF_TOPS[r], gap = SHELF_TOPS[r + 1] - y0;
    let bx = -SHELF_W / 2 + 0.02;
    if (catalog?.rows.includes(r)) bx += catalog.width + 0.03; // the catalog reads stand here
    const end = r === SET_ROW ? SHELF_W / 2 - 0.6 : SHELF_W / 2 - 0.04;
    while (bx < end && n < 300) {
      if (rnd() < 0.06) { bx += 0.1 + rnd() * 0.15; continue; }
      const bw = 0.025 + rnd() * 0.035, bh = Math.min(gap - 0.03, 0.19 + rnd() * 0.13), bd = 0.17 + rnd() * 0.1;
      const lean = rnd() < 0.05 ? 0.2 : 0;
      q.setFromEuler(new THREE.Euler(0, 0, lean));
      m4.compose(new THREE.Vector3(bx + bw / 2, y0 + bh / 2 + 0.002, SHELF_BACK + bd / 2), q, new THREE.Vector3(bw, bh, bd));
      inst.setMatrixAt(n, m4);
      inst.setColorAt(n, col.set(pal[Math.floor(rnd() * pal.length)]).multiplyScalar(0.7 + rnd() * 0.5));
      n++;
      bx += bw + 0.002;
    }
  }
  inst.count = n;
  inst.castShadow = false; // the shelf itself carries the silhouette
  inst.receiveShadow = true;
  g.add(inst);
  // catalog reads from hq.json, with real spines, on the reserved rows
  if (catalog && lib) catalog.rows.forEach((row, k) => lib!.place(g, -SHELF_W / 2 + 0.02, SHELF_TOPS[row], SHELF_BACK, catalog.width, k * 4, 4));
  return g;
}
function bookStack(x: number, y: number, z: number, n: number, rot: number) {
  let yy = y;
  for (let i = 0; i < n; i++) {
    const h = 0.03 + rnd() * 0.03;
    const b = mk(rbox(0.22 + rnd() * 0.08, h, 0.16 + rnd() * 0.06), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(rnd(), 0.25, 0.18 + rnd() * 0.15), roughness: 0.8 }), x, yy + h / 2, z);
    b.rotation.y = rot + (rnd() - 0.5) * 0.3;
    scene.add(b);
    yy += h;
  }
}
function openBook(x: number, y: number, z: number, rot: number) {
  const tex = cnv(512, 256, (g) => {
    g.fillStyle = '#e6dcc4';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(40,30,20,0.55)';
    for (let side = 0; side < 2; side++) for (let l = 0; l < 16; l++) g.fillRect(side * 256 + 26, 24 + l * 13, 180 + rnd() * 30, 3);
    const gr = g.createLinearGradient(236, 0, 276, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(236, 0, 40, 256);
  });
  const p = mk(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), x, y, z);
  p.rotation.set(-Math.PI / 2, 0, rot);
  scene.add(p);
}
function globeTexture() {
  return cnv(512, 256, (g) => {
    g.fillStyle = '#1d3346';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#b9a77a';
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.ellipse(rnd() * 512, 40 + rnd() * 176, 10 + rnd() * 40, 8 + rnd() * 30, rnd() * 3, 0, 7);
      g.fill();
    }
  });
}
function painting(seed: number, w = 512, h = 640) {
  seedN = seed * 7919;
  const pals = [['#d64a2b', '#f2c14e', '#1d1d1b', '#efe6d2'], ['#2b4f81', '#e8d5b5', '#c4452f', '#151515'], ['#4b9560', '#0d0d0d', '#e9e2cf', '#c9a227'], ['#7d2e68', '#f0a35e', '#22313f', '#f4efe6']];
  const pal = pals[seed % pals.length];
  return cnv(w, h, (g) => {
    g.fillStyle = pal[3];
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = pal[Math.floor(rnd() * 3)];
      g.globalAlpha = 0.55 + rnd() * 0.45;
      g.lineWidth = 18 + rnd() * 70;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(rnd() * w, rnd() * h);
      g.bezierCurveTo(rnd() * w, rnd() * h, rnd() * w, rnd() * h, rnd() * w, rnd() * h);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = pal[Math.floor(rnd() * 3)];
      g.fillRect(rnd() * w * 0.7, rnd() * h * 0.7, 40 + rnd() * 160, 40 + rnd() * 160);
    }
  });
}
function canvasPiece(x: number, z: number, w: number, h: number, seed: number) {
  const g = new THREE.Group();
  g.add(mk(rbox(0.035, h, w), ply, 0, h / 2, 0));
  const face = mk(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: wearCanvas(painting(seed), seed), roughness: 0.75 }), 0.019, h / 2, 0);
  face.rotation.y = Math.PI / 2;
  g.add(face);
  // bottom edge out from the wall, top resting against it
  g.rotation.z = 0.13;
  g.position.set(x - 0.24 + Math.sin(0.13) * h, 0, z);
  scene.add(g);
  return g;
}
// bounding box of a prop's parts in the holder's own frame (filter: only meshes whose material passes)
function localBox(holder: THREE.Object3D, keep: (m: THREE.Mesh) => boolean = () => true, maxY = Infinity) {
  holder.updateWorldMatrix(true, true);
  const inv = holder.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  const b = new THREE.Box3();
  holder.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !keep(m)) return;
    m4.multiplyMatrices(inv, m.matrixWorld);
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m4);
      if (v.y <= maxY) b.expandByPoint(v);
    }
  });
  return b;
}
// the Blender easel holds a blank primed canvas, tilted back 8 degrees: lay this week's painting on its face
function paintOnCanvas(easel: THREE.Object3D, seed: number) {
  const b = localBox(easel, (m) => (m.material as THREE.Material).name === 'canvas_linen');
  if (b.isEmpty()) return;
  const tilt = THREE.MathUtils.degToRad(8);
  const face = mk(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshStandardMaterial({ map: wearCanvas(painting(seed), seed), roughness: 0.75 }));
  face.castShadow = false;
  b.getCenter(face.position).addScaledVector(new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)), 0.0115);
  face.rotation.x = -tilt;
  easel.add(face);
}
function splatterTexture(cloth: boolean) {
  return cnv(512, 512, (g) => {
    if (cloth) {
      g.fillStyle = '#cfc6b2';
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 60; i++) {
        g.strokeStyle = 'rgba(0,0,0,0.05)';
        g.lineWidth = 2 + rnd() * 6;
        g.beginPath();
        g.moveTo(rnd() * 512, rnd() * 512);
        g.lineTo(rnd() * 512, rnd() * 512);
        g.stroke();
      }
    }
    const cols = ['#c4452f', '#f2c14e', '#2b4f81', '#4b9560', '#efe6d2', '#151515'];
    for (let i = 0; i < (cloth ? 90 : 28); i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.globalAlpha = 0.65 + rnd() * 0.35;
      const x = rnd() * 512, y = rnd() * 512, r = 3 + rnd() * (cloth ? 26 : 18);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.arc(x + (rnd() - 0.5) * r * 5, y + (rnd() - 0.5) * r * 5, rnd() * r * 0.35, 0, 7);
        g.fill();
      }
    }
  });
}
function paintBucket(x: number, z: number, color: string) {
  const g = new THREE.Group();
  g.add(mk(new THREE.CylinderGeometry(0.15, 0.13, 0.3, 24), new THREE.MeshStandardMaterial({ color: '#9a9a96', metalness: 0.8, roughness: 0.45 }), 0, 0.15, 0));
  g.add(mk(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 24), new THREE.MeshStandardMaterial({ color, roughness: 0.25 }), 0, 0.295, 0));
  g.add(mk(new THREE.CylinderGeometry(0.152, 0.152, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.24, 0));
  g.position.set(x, 0, z);
  scene.add(g);
}
function keysTexture() {
  return cnv(512, 128, (g) => {
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 29; i++) {
      g.fillStyle = '#e8e4da';
      g.fillRect(8 + i * 17.2, 30, 15.5, 92);
    }
    for (let i = 0; i < 28; i++) if (![2, 6, 9, 13, 16, 20, 23, 27].includes(i % 28) && i % 7 !== 2 && i % 7 !== 6) {
      g.fillStyle = '#111';
      g.fillRect(8 + i * 17.2 + 11, 30, 10, 54);
    }
    g.fillStyle = '#4b9560';
    g.fillRect(14, 10, 40, 8);
  });
}
function monitorSpeaker(x: number, y: number, z: number, rot: number) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.55 });
  g.add(mk(rbox(0.22, 0.34, 0.26), body, 0, 0.17, 0));
  const cone = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.35, metalness: 0.2 });
  const woofer = mk(new THREE.CircleGeometry(0.075, 32), cone, 0, 0.12, 0.131);
  const tweet = mk(new THREE.CircleGeometry(0.025, 24), new THREE.MeshStandardMaterial({ color: '#c9c3b5', roughness: 0.3, metalness: 0.6 }), 0, 0.26, 0.131);
  const ring = mk(new THREE.RingGeometry(0.075, 0.085, 32), new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.4 }), 0, 0.12, 0.132);
  g.add(woofer, tweet, ring);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  scene.add(g);
}
function headphones() {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.5 });
  g.add(mk(new THREE.TorusGeometry(0.095, 0.011, 8, 32, Math.PI), black, 0, 0, 0));
  for (const s of [-1, 1]) {
    const cup = mk(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 24), black, s * 0.095, -0.01, 0);
    cup.rotation.z = Math.PI / 2;
    g.add(cup);
  }
  return g;
}
async function micStand(x: number, z: number, rotY: number) {
  const g = await gprop('mic_stand', x, 0, z, rotY, true);
  // headphones hang on the pole: find it from the round base (everything below 3 cm)
  const pole = localBox(g, () => true, 0.03).getCenter(new THREE.Vector3());
  const phones = headphones();
  phones.position.set(pole.x + 0.02, 1.28, pole.z + 0.02);
  phones.rotation.y = 0.4;
  g.add(phones);
  return g;
}
function foamPanels(x0: number, x1: number, y0: number, y1: number, z: number) {
  const tex = cnv(256, 256, (g) => {
    for (let i = 0; i < 8; i++) {
      const gr = g.createLinearGradient(0, i * 32, 0, i * 32 + 32);
      gr.addColorStop(0, '#3a3a3a');
      gr.addColorStop(1, '#0c0c0c');
      g.fillStyle = gr;
      g.fillRect(0, i * 32, 256, 32);
    }
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: '#6a6a6a' });
  const s = 0.58;
  for (let x = x0 + s / 2; x < x1; x += s + 0.03)
    for (let y = y0 + s / 2; y < y1; y += s + 0.03) {
      const p = mk(rbox(s, s, 0.05), mat, x, y, z + 0.025);
      if (Math.round((x + y) * 10) % 2) p.rotation.z = Math.PI / 2;
      scene.add(p);
    }
}
async function buildHoop() {
  // mounted on the east wall, facing into the room (-x). The holder sits on the wall so the room shrink
  // moves it without pulling the bracket off the brick. In the .glb the wall plate's back is at z = -0.56
  // and the rig's lowest point (the brace feet) is its pivot: 2.515 m up gives a regulation 3.05 m rim.
  const g = new THREE.Group();
  await gprop('backboard_rig', -0.56, 2.515, 0, -Math.PI / 2, true, g);
  return g;
}
function court(wx: number, z: number) {
  const tex = cnv(1024, 1024, (c) => {
    c.strokeStyle = 'rgba(150,144,130,0.6)';
    c.lineWidth = 9;
    c.setLineDash([60, 3, 24, 2, 90, 4]);
    c.beginPath();
    c.arc(1024, 512, 860, Math.PI * 0.62, Math.PI * 1.38);
    c.stroke();
    c.strokeRect(640, 360, 400, 304);
    c.beginPath();
    c.arc(640, 512, 150, Math.PI * 0.5, Math.PI * 1.5);
    c.stroke();
    // boot scuffs and lifted edges
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) c.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 10, 1 + Math.random() * 4);
  });
  const p = plane(5.6, 5.6, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, metalness: 0, envMapIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2 }), wx - 2.8, 0.006, z, 0, -Math.PI / 2);
  p.castShadow = false;
}
let bagSwing: THREE.Group | null = null;
let bagVel = 0, bagAng = 0;
async function heavyBag() {
  // the root is the truss underside, and the swing drives its rotation. The .glb pivot is the top of its
  // beam clamp, and the bag hangs 2.22 m below that. A drop rod from the truss puts the clamp at 2.77 m,
  // so the bag bottom ends up about 0.55 m off the floor.
  const g = new THREE.Group();
  const drop = H - 0.4 - 2.77;
  g.add(mk(new THREE.CylinderGeometry(0.008, 0.008, drop, 6), steel, 0, -drop / 2, 0));
  await gprop('heavy_bag', 0, -drop, 0, 0, true, g);
  const leather = pbr('brown_leather', 2, 2, { metalness: 0, roughness: 0.75 });
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    const mm = m.material as THREE.MeshStandardMaterial | undefined;
    if (m.isMesh && mm && (m.geometry as THREE.BufferGeometry).attributes.uv && !mm.metalness) m.material = leather;
  });
  return g;
}
function ball(x: number, z: number) {
  const tex = cnv(256, 128, (c) => {
    c.fillStyle = '#b5532a';
    c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#1a0f0a';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 64);
    c.lineTo(256, 64);
    c.moveTo(64, 0);
    c.lineTo(64, 128);
    c.moveTo(192, 0);
    c.lineTo(192, 128);
    c.stroke();
  });
  const b = mk(new THREE.SphereGeometry(0.12, 32, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }), x, 0.12, z);
  b.rotation.set(rnd() * 3, rnd() * 3, 0);
  scene.add(b);
}
function dumbbells(x: number, z: number) {
  const iron = new THREE.MeshStandardMaterial({ color: '#1b1b1b', metalness: 0.7, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const r = 0.06 + i * 0.012;
    g.add(mk(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), steel, 0, 0, 0));
    g.add(mk(new THREE.CylinderGeometry(r, r, 0.05, 6), iron, 0, 0.13, 0), mk(new THREE.CylinderGeometry(r, r, 0.05, 6), iron, 0, -0.13, 0));
    g.rotation.x = Math.PI / 2;
    g.position.set(x, r, z - i * 0.25);
    scene.add(g);
  }
}
function scoreboard(live?: THREE.Texture) {
  const tex = live ?? cnv(512, 288, (c) => {
    c.fillStyle = '#0a0705';
    c.fillRect(0, 0, 512, 288);
    c.fillStyle = '#ff7a2f';
    c.font = 'bold 30px "Courier New", monospace';
    c.fillText('HIGH-SCORES', 24, 44);
    c.font = 'bold 26px "Courier New", monospace';
    [['KAYO', 31], ['DRE', 27], ['NIA', 24], ['B.A.', 22], ['SOL', 19]].forEach(([n, v], i) => c.fillText(`${String(i + 1)}. ${String(n).padEnd(6, ' ')} ${v}`, 24, 90 + i * 38));
    c.font = 'bold 64px "Courier New", monospace';
    c.fillText('0:24', 330, 150);
  });
  const g = new THREE.Group();
  g.add(mk(rbox(1.3, 0.75, 0.06), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.5 }), 0, 0, -0.03));
  g.add(mk(new THREE.PlaneGeometry(1.22, 0.69), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.2, 2.2, 2.2), toneMapped: false }), 0, 0, 0.002));
  return g;
}

// ---------------- lived in: rugs, paper, cables, cups, string lights, secrets ----------------
function rugTexture(style: 'persian' | 'kilim' | 'round' | 'mat') {
  return cnv(1024, 1024, (g) => {
    const pal = style === 'persian' ? ['#5a1a17', '#1e2a3a', '#c9a66b', '#2f1410', '#8b3a2a'] : style === 'kilim' ? ['#a0522d', '#e1cfa6', '#2b2b2b', '#6b8e6b', '#b8860b'] : style === 'round' ? ['#2c3a2e', '#4b9560', '#d8cfb8', '#1a1a1a', '#8a7a5a'] : ['#161616', '#1f1f1f', '#262626', '#111', '#1b1b1b'];
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 1024, 1024);
    if (style === 'persian') {
      for (let b = 0; b < 4; b++) {
        g.strokeStyle = pal[(b % 3) + 1];
        g.lineWidth = 18 - b * 3;
        g.strokeRect(40 + b * 38, 40 + b * 38, 944 - b * 76, 944 - b * 76);
      }
      g.save();
      g.translate(512, 512);
      for (let r = 0; r < 6; r++) {
        g.rotate(Math.PI / 6);
        g.fillStyle = pal[(r % 4) + 1];
        g.beginPath();
        g.ellipse(0, 0, 230 - r * 30, 120 - r * 14, 0, 0, 7);
        g.fill();
      }
      g.restore();
      for (let i = 0; i < 160; i++) {
        g.fillStyle = pal[1 + Math.floor(rnd() * 4)];
        g.fillRect(200 + rnd() * 624, 200 + rnd() * 624, 8, 8);
      }
    } else if (style === 'kilim') {
      for (let row = 0; row < 12; row++) {
        g.fillStyle = pal[row % 5];
        const y = row * 86;
        for (let x = 0; x < 1024; x += 86) {
          g.beginPath();
          g.moveTo(x, y + 86);
          g.lineTo(x + 43, y);
          g.lineTo(x + 86, y + 86);
          g.fill();
        }
      }
    } else if (style === 'round') {
      for (let r = 8; r > 0; r--) {
        g.fillStyle = pal[r % 5];
        g.beginPath();
        g.arc(512, 512, r * 64, 0, 7);
        g.fill();
      }
    } else {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = pal[i % 5];
        g.fillRect(0, i * 128, 1024, 128);
      }
    }
    // wear: noise, dirt in the middle, fibres
    const img = g.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rnd() - 0.5) * 34;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    const gr = g.createRadialGradient(512, 512, 100, 512, 512, 700);
    gr.addColorStop(0, 'rgba(30,25,20,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 1024);
  });
}
function rug(x: number, z: number, w: number, d: number, rot: number, style: 'persian' | 'kilim' | 'round' | 'mat') {
  const geo = style === 'round' ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, d, 8, 8);
  const p = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: rugTexture(style), roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
  p.rotation.set(-Math.PI / 2, 0, rot);
  p.position.set(x, 0.008, z);
  p.receiveShadow = true;
  scene.add(p);
  // a slight lift at one corner so it reads as cloth, not paint
  if (style !== 'round') {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getX(i) > w / 2 - 0.3 && pos.getY(i) > d / 2 - 0.3) pos.setZ(i, 0.025);
    geo.computeVertexNormals();
  }
  return p;
}
const paperTex: THREE.Texture[] = [];
function paperTexture(i: number) {
  if (!paperTex[i]) {
    paperTex[i] = cnv(256, 362, (g) => {
      g.fillStyle = ['#e9e3d3', '#f1ecdf', '#e2d6b6', '#f4efe0'][i % 4];
      g.fillRect(0, 0, 256, 362);
      g.fillStyle = 'rgba(30,30,30,0.6)';
      if (i % 4 === 2) {
        g.strokeStyle = 'rgba(30,30,30,0.7)';
        g.lineWidth = 3;
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.moveTo(30 + rnd() * 196, 40 + rnd() * 280);
          g.bezierCurveTo(rnd() * 256, rnd() * 362, rnd() * 256, rnd() * 362, rnd() * 256, rnd() * 362);
          g.stroke();
        }
      } else for (let l = 0; l < 20; l++) g.fillRect(24, 30 + l * 15, 120 + rnd() * 90, 3);
      if (i % 3 === 0) {
        g.fillStyle = 'rgba(75,149,96,0.8)';
        g.fillRect(24, 14, 60, 8);
      }
    });
  }
  return paperTex[i];
}
function papers(x: number, y: number, z: number, n: number, spread: number) {
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: paperTexture(Math.floor(rnd() * 8)), roughness: 0.95, side: THREE.DoubleSide }));
    p.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI * 2);
    p.position.set(x + (rnd() - 0.5) * spread, y + 0.002 + i * 0.0015, z + (rnd() - 0.5) * spread);
    p.receiveShadow = true;
    scene.add(p);
  }
}
function crumples(x: number, z: number, n: number) {
  const mat = new THREE.MeshStandardMaterial({ color: '#e6e0d0', roughness: 1, flatShading: true });
  for (let i = 0; i < n; i++) {
    const geo = new THREE.IcosahedronGeometry(0.05 + rnd() * 0.02, 1);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) * (0.8 + rnd() * 0.4), pos.getY(k) * (0.8 + rnd() * 0.4), pos.getZ(k) * (0.8 + rnd() * 0.4));
    geo.computeVertexNormals();
    scene.add(mk(geo, mat, x + (rnd() - 0.5) * 0.9, 0.05, z + (rnd() - 0.5) * 0.9));
  }
}
function cable(points: [number, number][], y = 0.012) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)));
  const m = mk(new THREE.TubeGeometry(curve, 64, 0.009, 6), new THREE.MeshStandardMaterial({ color: '#0d0d0d', roughness: 0.55 }));
  scene.add(m);
}
function mug(x: number, y: number, z: number, color = '#d9d2c3') {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
  g.add(mk(new THREE.CylinderGeometry(0.045, 0.042, 0.1, 20, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.35, side: THREE.DoubleSide }), 0, 0.05, 0));
  g.add(mk(new THREE.CircleGeometry(0.04, 20), new THREE.MeshStandardMaterial({ color: '#2a1608', roughness: 0.2 }), 0, 0.08, 0));
  (g.children[1] as THREE.Mesh).rotation.x = -Math.PI / 2;
  const h = mk(new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI), mat, 0.045, 0.05, 0);
  h.rotation.z = -Math.PI / 2;
  g.add(h);
  g.position.set(x, y, z);
  g.rotation.y = rnd() * 6;
  scene.add(g);
}
function can(x: number, y: number, z: number, color: string, down = false) {
  const c = mk(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 16), new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.3 }), x, y + (down ? 0.033 : 0.06), z);
  if (down) c.rotation.set(0, rnd() * 6, Math.PI / 2);
  scene.add(c);
}
function stringLights(a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  scene.add(mk(new THREE.TubeGeometry(curve, 48, 0.004, 4), new THREE.MeshStandardMaterial({ color: '#111' })));
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc477').multiplyScalar(3.5), toneMapped: false });
  for (let i = 0; i < n; i++) {
    const p = curve.getPoint((i + 0.5) / n);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), bulbMat);
    bl.position.copy(p).add(new THREE.Vector3(0, -0.03, 0));
    scene.add(bl);
  }
  // a warm pool under the string, not an all-round point
  const l = new THREE.SpotLight('#ffad5e', 9, 6, 1.0, 0.8, 2);
  stringParts.push({ light: l, bulb: bulbMat, base: bulbMat.color.clone(), i: l.intensity });
  l.position.copy(curve.getPoint(0.5)).add(new THREE.Vector3(0.4 * Math.sign(-a.x || 1), -0.2, 0));
  l.target.position.copy(l.position).add(new THREE.Vector3(0.9 * Math.sign(-a.x || 1), -3, 0));
  scene.add(l, l.target);
}
function floorLamp(x: number, z: number) {
  const g = new THREE.Group();
  g.add(mk(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 24), steel, 0, 0.015, 0));
  g.add(mk(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8), steel, 0, 0.77, 0));
  const shade = mk(new THREE.CylinderGeometry(0.14, 0.22, 0.26, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#d8c7a4', roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffb46a', emissiveIntensity: 0.6 }), 0, 1.55, 0);
  g.add(shade);
  g.position.set(x, 0, z);
  scene.add(g);
  const l = new THREE.SpotLight('#ffa95a', 14, 5, 0.95, 0.8, 2);
  l.position.set(x, 1.45, z);
  l.target.position.set(x, 0, z);
  l.castShadow = true;
  l.shadow.mapSize.set(512, 512);
  const glowUp = new THREE.PointLight('#ffa95a', 0.6, 1.6, 2); // just the shade's own spill
  glowUp.position.set(x, 1.62, z);
  scene.add(l, l.target, glowUp);
}
// secrets: small things worth finding. Each slot holds a placeholder until the real egg goes in
const SECRET_KEY = 'hqp-secrets';
const found = new Set<string>(JSON.parse(localStorage.getItem(SECRET_KEY) || '[]'));
const SECRETS: Record<string, string> = {
  tape: 'An unlabelled tape under the chair. Slot for an unreleased track or a voice memo.',
  polaroid: 'A polaroid behind the TVs. Slot for a photo from the first night in the warehouse.',
  key: 'A key on top of the shelf. Slot for a code that opens something in the OS.',
  sticky: 'A sticky note on the column: "651 > 612". Slot for an inside joke or a code name.',
  sticker: 'A pixel S sticker under the sofa. Slot for a prize: whoever finds all five gets a mention.',
};
function secret(id: string, obj: THREE.Object3D, focus: FocusId) {
  scene.add(obj);
  const it = item({ id: 'secret-' + id, label: found.has(id) ? 'Found' : '???', kind: 'SECRET', desc: SECRETS[id], obj, focus });
  return it;
}
function markFound(it: Item) {
  const id = it.id.replace('secret-', '');
  found.add(id);
  localStorage.setItem(SECRET_KEY, JSON.stringify([...found]));
  it.label = `Secret ${found.size}/5`;
  it.kind = 'SECRET FOUND';
}
async function clutter() {
  // rugs (old room coordinates: everything is pulled in after)
  await gprop('rug_persian', 0.9, 0.003, 2.4, -0.04); // simulated rug, 3 mm off the slab
  if (FULL) rug(-6.3, -4.6, 2.5, 1.8, -0.08, 'kilim');
  if (FULL) rug(5.8, -4.9, 2.0, 2.0, 0, 'round');
  // the sofa facing the screens, a low wooden table in front of it (top at 0.55 m)
  await prop('sofa_03', 0.9, 0, 3.7, Math.PI);
  await gprop('WoodenTable_01', 0.9, 0, 1.75, 0.08);
  mug(0.75, 0.55, 1.7, '#4b9560');
  can(1.15, 0.55, 1.85, '#b0b6bb');
  if (FULL) can(1.6, 0, 2.6, '#c4452f', true);
  if (FULL) papers(1.0, 0.55, 1.72, 3, 0.25);
  // paper on the war table and around it
  if (FULL) papers(0.9, 0.795, -3.55, 5, 0.6);
  if (FULL) papers(1.2, 0, -2.6, 7, 1.6);
  if (FULL) mug(0.35, 0.79, -3.35);
  await prop('metal_trash_can', 2.3, 0, -6.4, 0.4);
  if (FULL) crumples(2.4, -5.7, 6);
  if (FULL) cable([[1.4, -3.9], [2.0, -4.6], [2.6, -5.9], [3.0, -6.8]]);
  // BNC and power bundle: from under the monitor wall, down the brick, across the floor, up the back of the war table
  if (FULL) for (const [dx, col] of [[0, '#0d0d0d'], [0.05, '#2b2b2b'], [0.1, '#0d0d0d'], [0.15, '#3a3a3a']] as const) {
    const pts = [[0.3 + dx, 1.5, -6.86], [0.32 + dx, 0.6, -6.87], [0.36 + dx, 0.03, -6.75], [0.5 + dx, 0.02, -5.2], [0.62 + dx, 0.03, -4.25], [0.66 + dx, 0.45, -4.05], [0.7 + dx, 0.8, -3.98]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    scene.add(mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.008, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })));
  }
  if (FULL) cable([[0.4, -3.9], [-0.6, -4.8], [-1.2, -6.85]]);
  // scholar: notes everywhere
  papers(-5.9, 0.795, -5.4, 4, 0.5);
  if (FULL) papers(-6.0, 0, -4.2, 9, 1.8);
  if (FULL) papers(-7.4, 0, -2.0, 3, 0.6);
  mug(-6.3, 0.79, -5.15, '#2b2b2b');
  stringLights(new THREE.Vector3(-ORX + 0.05, 3.3, -6.8), new THREE.Vector3(-ORX + 0.05, 3.3, -1.0), 14, 0.35);
  // painter: sketches on the floor
  if (FULL) papers(-4.8, 0, 1.4, 6, 1.4);
  if (FULL) stringLights(new THREE.Vector3(-ORX + 0.05, 3.5, -0.4), new THREE.Vector3(-ORX + 0.05, 3.5, 4.6), 14, 0.4);
  // artist: lyric sheets, cans, cables to the desk
  papers(5.7, 0.795, -5.75, 3, 0.4);
  if (FULL) papers(5.3, 0, -4.2, 4, 1.0);
  if (FULL) can(6.6, 0.79, -5.75, '#1a1a1a');
  if (FULL) can(6.75, 0.79, -5.6, '#c9a227');
  cable([[5.2, -4.4], [5.4, -5.2], [5.9, -6.4]]);
  cable([[7.9, -2.4], [7.2, -3.6], [6.6, -6.2]]);
  floorLamp(4.4, -6.2);
  // living details: ashtrays on the lounge and war tables, a fan by the sofa, the clock over the scholar
  ashtray(1.12, 0.55, 1.62, 0.4);
  if (FULL) ashtray(1.45, 0.795, -3.3, -0.8);
  pedestalFan(2.55, 3.1, Math.PI + 0.5);
  wallClock(-3.6, 3.1, -ORZ + 0.06, 0);
  // athlete: a bench with a towel on it
  const bench = new THREE.Group();
  bench.add(mk(rbox(1.2, 0.1, 0.3), pbr('fabric_leather_01', 2, 0.5, { metalness: 0, color: '#3a3a3a', roughness: 0.7 }), 0, 0.45, 0));
  for (const bx of [-0.45, 0.45]) bench.add(mk(rbox(0.06, 0.4, 0.34), steel, bx, 0.2, 0));
  const towel = mk(rbox(0.32, 0.03, 0.34), new THREE.MeshStandardMaterial({ color: '#d9d2c3', roughness: 1 }), 0.25, 0.515, 0);
  towel.rotation.y = 0.2;
  bench.add(towel);
  bench.position.set(8.269, 0, 0.256);
  bench.rotation.y = Math.PI / 2;
  if (FULL) scene.add(bench);
  if (FULL) can(6.6, 0, 1.0, '#e8e4da');
  if (FULL) can(7.8, 0, 5.8, '#4b9560');
  if (FULL) papers(4.8, 0, 5.4, 2, 0.6);
  // secrets
  const tape = new THREE.Group();
  tape.add(mk(rbox(0.1, 0.015, 0.064), new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.4 }), 0, 0.008, 0));
  tape.add(mk(new THREE.PlaneGeometry(0.08, 0.04), new THREE.MeshStandardMaterial({ color: '#e8e0cc' }), 0, 0.0161, 0));
  (tape.children[1] as THREE.Mesh).rotation.x = -Math.PI / 2;
  tape.position.set(-7.3, 0, -1.6);
  tape.rotation.y = 0.7;
  secret('tape', tape, 'scholar');
  const pol = mk(new THREE.PlaneGeometry(0.09, 0.11), new THREE.MeshStandardMaterial({ map: painting(21, 128, 160), roughness: 0.6, side: THREE.DoubleSide }), 8.55, 0.004, -0.9);
  pol.rotation.set(-Math.PI / 2, 0, 0.5);
  secret('polaroid', pol, 'artist');
  const key = mk(new THREE.TorusGeometry(0.02, 0.005, 6, 12), new THREE.MeshStandardMaterial({ color: '#c9a227', metalness: 1, roughness: 0.3 }), -ORX + 0.5, 2.53, -6.1);
  key.rotation.x = Math.PI / 2;
  secret('key', key, 'scholar');
  const sticky = mk(new THREE.PlaneGeometry(0.08, 0.08), new THREE.MeshStandardMaterial({ map: cnv(128, 128, (g) => { g.fillStyle = '#f2d74e'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#222'; g.font = 'bold 30px "Courier New"'; g.fillText('651>', 18, 58); g.fillText('612', 26, 94); }), roughness: 0.9 }), 4.5 - 0.165, 1.45, -1.5);
  sticky.rotation.y = -Math.PI / 2;
  secret('sticky', sticky, 'artist');
  const sticker = mk(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshStandardMaterial({ map: cnv(64, 64, (g) => { g.fillStyle = '#4b9560'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#000'; [[1, 0, 1, 1, 1], [1, 0, 0, 0, 0], [1, 1, 1, 1, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1]].forEach((r, y) => r.forEach((v, x) => v && g.fillRect(7 + x * 10, 7 + y * 10, 10, 10))); }), roughness: 0.5 }), 1.9, 0.004, 4.6);
  sticker.rotation.set(-Math.PI / 2, 0, 0.3);
  secret('sticker', sticker, 'overview');
}

// ---------------- living details: small loops that make the room feel occupied at 3 a.m. ----------------
type Tick = (t: number, dt: number) => void;
const ticks: Tick[] = [];
function living(t: number, dt: number) {
  for (const f of ticks) f(t, dt);
}
// seamless 256 x 256 fbm value noise, generated once (smoke and glitch lookups share it)
const noiseTex = (() => {
  const N = 256, data = new Uint8Array(N * N * 4);
  const lattice = (g: number) => {
    const v = new Float32Array(g * g);
    for (let i = 0; i < v.length; i++) v[i] = rnd();
    return (x: number, y: number) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const s = (a: number) => a * a * (3 - 2 * a);
      const at = (i: number, j: number) => v[((j % g) + g) % g * g + ((i % g) + g) % g];
      const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * s(fx);
      const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * s(fx);
      return a + (b - a) * s(fy);
    };
  };
  const octaves = [4, 8, 16, 32].map((g) => [g, lattice(g)] as const);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0, amp = 0.5, tot = 0;
      for (const [g, f] of octaves) {
        v += f((x / N) * g, (y / N) * g) * amp;
        tot += amp;
        amp *= 0.5;
      }
      const c = Math.round((v / tot) * 255);
      data.set([c, c, c, 255], (y * N + x) * 4);
    }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

// octagonal ashtray, butts and a resting joint merged into one vertex-coloured mesh, an ember that breathes,
// and one twisted plane of shader smoke above it
function ashtray(x: number, y: number, z: number, rot = 0) {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, m: THREE.Matrix4) => {
    const gg = geo.toNonIndexed().applyMatrix4(m);
    const c = new THREE.Color(color), n = gg.attributes.position.count;
    gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    gg.deleteAttribute('uv');
    parts.push(gg);
  };
  const M = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  add(new THREE.CylinderGeometry(0.068, 0.072, 0.022, 8), '#2c2a27', M(0, 0.011, 0));
  add(new THREE.CylinderGeometry(0.052, 0.052, 0.002, 8), '#6e6a63', M(0, 0.0225, 0)); // ash bed
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.28, r = rnd() * 0.035;
    add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.022 + rnd() * 0.01, 5), i % 2 ? '#c9a26a' : '#e6e0d2', M(Math.cos(a) * r, 0.027, Math.sin(a) * r, Math.PI / 2, 0, rnd() * 3));
  }
  // the joint rests across the rim, lit end out over the table
  add(new THREE.CylinderGeometry(0.0055, 0.0038, 0.075, 6), '#ddd4c0', M(0.07, 0.03, 0, 0, 0, Math.PI / 2 - 0.12));
  const geo = mergeGeometries(parts)!;
  geo.computeVertexNormals();
  const tray = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 }));
  tray.receiveShadow = true;
  g.add(tray);
  const emberMat = new THREE.MeshBasicMaterial({ color: '#ff6a1c', toneMapped: false });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), emberMat);
  ember.position.set(0.107, 0.0345, 0);
  g.add(ember);
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uNoise: { value: noiseTex } },
    vertexShader: `uniform float uTime; varying vec2 vUv;
      void main(){
        vUv = uv; vec3 p = position;
        float a = uv.y * 3.2 + uTime * .6;                       // twist around the column as it rises
        p = vec3(p.x * cos(a), p.y, p.x * sin(a));
        p.x += sin(uv.y * 4. + uTime * .9) * .035 * uv.y;           // and drift
        p.z += cos(uv.y * 3. + uTime * .7) * .025 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec2 vUv;
      void main(){
        vec2 q = vec2(vUv.x * .55 + vUv.y * .15, vUv.y * .9);
        q.y -= uTime * .12;
        float n = texture2D(uNoise, q).r * .65 + texture2D(uNoise, q * 2.3 + vec2(.3, -uTime * .05)).r * .35;
        float w = .07 + .38 * vUv.y;                                // thin at the ember, wider as it rises
        float edge = 1. - smoothstep(w * .45, w, abs(vUv.x - .5));
        float fadeV = smoothstep(0., .06, vUv.y) * (1. - smoothstep(.45, 1., vUv.y));
        float d = smoothstep(.38, .8, n) * edge * fadeV;
        gl_FragColor = vec4(vec3(.62, .62, .66), d * .42);
      }`,
  });
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.7, 1, 24), smokeMat);
  smoke.position.set(0.107, 0.0345 + 0.35, 0);
  smoke.renderOrder = 2;
  g.add(smoke);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  scene.add(g);
  ticks.push((t) => {
    smokeMat.uniforms.uTime.value = t;
    const n = texture2DNoise(t * 0.7);
    emberMat.color.setRGB(1, 0.42, 0.11).multiplyScalar(1.4 + 1.1 * (0.5 + 0.5 * Math.sin(t * 1.3)) + n * 0.8);
  });
  return g;
}
// cheap 1D noise for flicker (no texture read on the CPU)
function texture2DNoise(x: number) {
  const i = Math.floor(x), f = x - i, h = (n: number) => (Math.sin(n * 127.1) * 43758.5453) % 1;
  return Math.abs(h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f));
}

// a 320 x 240 picture for the box CRT: a muted VideoTexture loop when a/video/crt_loop.webm exists,
// otherwise an original attract-mode loop drawn here (a night road, the S, a runner)
function crtSource(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 240;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  let last = -1;
  ticks.push((t) => {
    const f = Math.floor(t * 15);
    if (f === last) return; // 15 fps, like the source footage would be
    last = f;
    g.fillStyle = '#05140c';
    g.fillRect(0, 0, 320, 240);
    // sky bands and a low skyline
    for (let i = 0; i < 6; i++) {
      g.fillStyle = ['#0b2a1c', '#0f3a24', '#16502f', '#1f6b3b', '#2f8a4c', '#4fb46a'][i];
      g.fillRect(0, 70 + i * 8, 320, 8);
    }
    g.fillStyle = '#04100a';
    for (let i = 0; i < 18; i++) {
      const w = 12 + ((i * 37) % 23), h = 20 + ((i * 53) % 50);
      g.fillRect((i * 19 - (t * 6) % 19) % 340 - 10, 118 - h, w, h);
    }
    // the road, scrolling toward you
    g.fillStyle = '#071b10';
    g.fillRect(0, 118, 320, 122);
    g.strokeStyle = '#7df59b';
    g.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      g.beginPath();
      g.moveTo(160 + i * 6, 118);
      g.lineTo(160 + i * 70, 240);
      g.stroke();
    }
    for (let k = 0; k < 8; k++) {
      const z = ((k + (t * 1.6) % 1) / 8) ** 2;
      g.fillStyle = `rgba(125,245,155,${0.25 + z * 0.6})`;
      g.fillRect(0, 118 + z * 122, 320, 1 + z * 2);
    }
    // a pixel runner bobbing over the road
    const bob = Math.abs(Math.sin(t * 9)) * 6;
    g.fillStyle = '#e8e4da';
    g.fillRect(152, 178 - bob, 16, 18);
    g.fillRect(156, 170 - bob, 8, 8);
    g.fillStyle = '#c4452f';
    g.fillRect(150 + (f % 2) * 10, 196 - bob, 6, 6);
    // HUD
    g.fillStyle = '#7df59b';
    g.font = 'bold 14px monospace';
    g.fillText('SANKTUARY', 10, 20);
    g.fillText(`SCORE ${String(f * 13).padStart(6, '0')}`, 190, 20);
    if (f % 30 < 18) g.fillText('PRESS START', 112, 228);
    tex.needsUpdate = true;
  });
  // swap in real footage if it was dropped into public/a/video
  fetch(`${A}video/crt_loop.webm`, { method: 'HEAD' })
    .then((r) => {
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('video')) return;
      const v = document.createElement('video');
      Object.assign(v, { src: `${A}video/crt_loop.webm`, muted: true, loop: true, playsInline: true });
      v.play().then(() => {
        const vt = new THREE.VideoTexture(v);
        vt.colorSpace = THREE.SRGBColorSpace;
        crtMats.forEach((m) => (m.uniforms.src.value = vt));
      });
    })
    .catch(() => {});
  return tex;
}
const crtMats: THREE.ShaderMaterial[] = [];
// barrel distortion, scanlines, an RGB shadow mask and a tear that rolls through now and then
function crtMat(src: THREE.Texture) {
  const m = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { src: { value: src }, time: { value: 0 }, uNoise: { value: noiseTex } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D src, uNoise; uniform float time; varying vec2 vUv;
      void main(){
        vec2 c = vUv - .5; c *= 1. + dot(c, c) * .22; vec2 uv = c + .5;
        if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
        float tear = step(.985, texture2D(uNoise, vec2(time * .07, floor(uv.y * 60.) / 60.)).r);
        uv.x += tear * .03 * sin(time * 40.);
        vec3 col = texture2D(src, uv).rgb;
        col *= .78 + .22 * sin(uv.y * 240. * 3.14159);                      // scanlines
        float px = mod(gl_FragCoord.x, 3.);                                    // RGB shadow mask
        col *= vec3(px < 1. ? 1.15 : .85, px >= 1. && px < 2. ? 1.15 : .85, px >= 2. ? 1.15 : .85);
        col += (texture2D(uNoise, uv * 3. + time * 3.).r - .5) * .08;          // static
        col *= 1. - dot(c, c) * 1.4;
        gl_FragColor = vec4(col * 1.6, 1.);
      }`,
  });
  crtMats.push(m);
  ticks.push((t) => (m.uniforms.time.value = t));
  return m;
}
// one box TV in the stack plays the loop on a curved screen, and an unshadowed light in front of it
// throws the picture's colour onto the clutter around it
function crtScreen(tv: THREE.Object3D, screen: THREE.Mesh) {
  const geo = new THREE.PlaneGeometry(1, 1, 12, 9);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.025 * (1 - (p.getX(i) ** 2 + p.getY(i) ** 2) * 2)); // bulge
  screen.geometry = geo;
  screen.material = crtMat(crtSource());
  const spill = new THREE.PointLight('#7df59b', 2.2, 3.2, 2);
  spill.castShadow = false;
  screen.add(spill);
  spill.position.set(0, 0, 0.9); // in front of the glass (screen-local, scaled with the screen)
  ticks.push((t) => {
    const n = texture2DNoise(t * 6);
    spill.intensity = 1.8 + Math.sin(t * 11) * 0.25 + n * 0.5;
    spill.color.setHSL(0.36 + Math.sin(t * 0.4) * 0.05, 0.7, 0.55);
  });
  void tv;
}

// pedestal fan: blades spin, the head sweeps on a sine
function pedestalFan(x: number, z: number, rot: number) {
  const g = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: '#b9b2a2', roughness: 0.6, metalness: 0.2 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#8d9096', roughness: 0.35, metalness: 0.9 });
  g.add(mk(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 16), cream, 0, 0.02, 0));
  g.add(mk(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 6), chrome, 0, 0.56, 0));
  const head = new THREE.Group();
  head.position.y = 1.1;
  head.add(mk(new THREE.CylinderGeometry(0.06, 0.07, 0.13, 12), cream, 0, 0, -0.04));
  (head.children[0] as THREE.Mesh).rotation.x = Math.PI / 2;
  const cage = new THREE.Group();
  for (const zz of [0.04, 0.1]) {
    const ring = mk(new THREE.TorusGeometry(0.2, 0.004, 4, 32), chrome, 0, 0, zz);
    cage.add(ring);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const s = mk(new THREE.CylinderGeometry(0.0025, 0.0025, 0.2, 3), chrome, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.105);
    s.rotation.z = a + Math.PI / 2;
    cage.add(s);
  }
  head.add(cage);
  const blades = new THREE.Group();
  blades.position.z = 0.07;
  for (let i = 0; i < 3; i++) {
    const b = mk(new THREE.BoxGeometry(0.07, 0.17, 0.004), new THREE.MeshStandardMaterial({ color: '#5d7a6a', roughness: 0.5 }), 0, 0.09, 0);
    const arm = new THREE.Group();
    b.rotation.y = 0.35;
    arm.add(b);
    arm.rotation.z = (i / 3) * Math.PI * 2;
    blades.add(arm);
  }
  blades.add(mk(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), cream, 0, 0, 0));
  (blades.children[3] as THREE.Mesh).rotation.x = Math.PI / 2;
  head.add(blades);
  g.add(head);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  scene.add(g);
  ticks.push((t, dt) => {
    blades.rotation.z -= dt * 22;
    head.rotation.y = Math.sin(t * 0.45) * 0.75;
  });
  return g;
}

// a wall clock that reads the visitor's own time
function wallClock(x: number, y: number, z: number, rotY: number) {
  const g = new THREE.Group();
  const face = cnv(256, 256, (c) => {
    c.fillStyle = '#e6dfcd';
    c.beginPath();
    c.arc(128, 128, 124, 0, 7);
    c.fill();
    c.fillStyle = '#1a1a1a';
    c.font = 'bold 30px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96);
    }
    // nicotine and dust
    const gr = c.createRadialGradient(128, 128, 60, 128, 128, 128);
    gr.addColorStop(0, 'rgba(120,90,40,0)');
    gr.addColorStop(1, 'rgba(90,60,20,0.35)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 256);
  });
  g.add(mk(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 24), new THREE.MeshStandardMaterial({ color: '#1d1d1d', roughness: 0.5 }), 0, 0, 0));
  (g.children[0] as THREE.Mesh).rotation.x = Math.PI / 2;
  const disc = mk(new THREE.CircleGeometry(0.155, 32), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }), 0, 0, 0.021);
  g.add(disc);
  const hand = (len: number, w: number, color: string, zz: number) => {
    const pivot = new THREE.Group();
    pivot.position.z = zz;
    const m = mk(new THREE.BoxGeometry(w, len, 0.003), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }), 0, len / 2 - 0.015, 0);
    m.castShadow = false;
    pivot.add(m);
    g.add(pivot);
    return pivot;
  };
  const hh = hand(0.085, 0.009, '#111', 0.024), mh = hand(0.125, 0.006, '#111', 0.027), sh = hand(0.135, 0.0025, '#b32416', 0.03);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  scene.add(g);
  ticks.push(() => {
    const d = new Date();
    const s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    sh.rotation.z = -(Math.floor(s) / 60) * Math.PI * 2; // the second hand ticks
    mh.rotation.z = -(m / 60) * Math.PI * 2;
    hh.rotation.z = -(h / 12) * Math.PI * 2;
  });
  return g;
}

// hero objects that float up when you click a shelf, crate, boombox or the TV stack
function coverArt(title: string, sub: string, bg: string, fg: string, w = 256, h = 256) {
  return cnv(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.15})`;
      c.fillRect(rnd() * w, rnd() * h, 20 + rnd() * w * 0.5, 4 + rnd() * 30);
    }
    c.fillStyle = fg;
    c.font = `bold ${Math.round(w * 0.11)}px "Courier New", monospace`;
    c.fillText(title, w * 0.07, h * 0.2);
    c.font = `${Math.round(w * 0.06)}px "Courier New", monospace`;
    c.fillText(sub, w * 0.07, h * 0.9);
    c.strokeStyle = fg;
    c.lineWidth = w * 0.02;
    c.beginPath();
    c.arc(w * 0.5, h * 0.55, w * 0.2, 0.3, 5.6);
    c.stroke();
  });
}
function caseProp(w: number, h: number, d: number, art: THREE.Texture, body: string, spine?: THREE.Texture) {
  const side = new THREE.MeshStandardMaterial({ color: body, roughness: 0.4, map: spine ?? null });
  const front = new THREE.MeshStandardMaterial({ map: art, roughness: 0.35 });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, front]);
}
const HERO: Record<string, () => THREE.Object3D> = {
  crates: () => caseProp(0.142, 0.125, 0.012, coverArt('CITIES', 'VOL. 2 / SANKTUARY', '#1f2b3d', '#e8d9b0'), '#d8dde0'),
  books: () => caseProp(0.148, 0.21, 0.004, coverArt('ZINE #07', 'ESSAYS / MANIFESTOS', '#e8e0cc', '#1a1a1a', 256, 362), '#e8e0cc'),
  boombox: () => caseProp(0.1, 0.064, 0.012, coverArt('SIDE A', 'RENAISSANCE RADIO', '#c4452f', '#f2efe6', 256, 164), '#1b1b1b'),
  tvwall: () => caseProp(0.187, 0.103, 0.025, coverArt('KEEP GOING', 'FOOTAGE / SHOT 04', '#111', '#7df59b', 256, 141), '#111'),
};
// diegetic pixel labels: text drawn at 8 px into a tiny canvas, then scaled up with nearest-neighbour
function pixelLabel(text: string) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = '8px monospace';
  c.width = Math.ceil(g.measureText(text).width) + 4;
  c.height = 11;
  g.font = '8px monospace';
  g.fillStyle = '#e8e4da';
  g.textBaseline = 'top';
  g.fillText(text, 2, 1);
  c.className = 'px';
  return c;
}
const heroKeys = document.createElement('div');
heroKeys.id = 'hero-keys';
heroKeys.hidden = true;
const heroDesc = document.createElement('p');
heroDesc.id = 'hero-desc';
heroDesc.hidden = true;
const heroBtns: Record<'inspect' | 'open' | 'exit', HTMLButtonElement> = {} as never;
for (const k of ['inspect', 'open', 'exit'] as const) {
  const b = document.createElement('button');
  b.append(pixelLabel(`[${k.toUpperCase()}]`));
  heroKeys.append(b);
  heroBtns[k] = b;
}
heroKeys.prepend(heroDesc);
document.body.append(heroKeys);
heroBtns.inspect.onclick = () => (heroDesc.hidden = !heroDesc.hidden);
heroBtns.exit.onclick = () => closeAll();
function heroInspect(it: Item) {
  closeAll();
  const obj = HERO[it.id]();
  const holder = new THREE.Group();
  const wrap = new THREE.Group();
  wrap.add(obj);
  holder.add(wrap);
  const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  holder.scale.setScalar(0.5 / Math.max(size.x, size.y));
  holder.position.set(0, -0.6, 0);
  inspectScene.add(holder);
  inspecting = { it, clone: holder, rx: 0.08, ry: 0, hero: true };
  bokeh.enabled = true;
  document.body.classList.add('inspecting', 'hero');
  heroDesc.textContent = `${it.kind} // ${it.label.toUpperCase()}: ${it.desc}`;
  heroDesc.hidden = true;
  heroBtns.open.disabled = !it.link;
  heroBtns.open.onclick = () => it.link && open(it.link, '_blank', 'noopener');
  heroKeys.hidden = false;
}

async function build() {
  const batch1 = loadBatch(PROPS_1); // furniture and hero props: fetched in parallel behind the entry screen
  buildShell();
  cutCaps = building({ scene, pbr, floor, floorMat, RX, RZ, H }).caps;
  await batch1;
  const startIdx = scene.children.length;
  // screen wall over the desk (built full size, then scaled with the room as one piece)
  const wallStart = scene.children.length;
  // surplus industrial monitors bolted to a Unistrut frame: the map is split across a 3 x 2 array
  const bezelMat = new THREE.MeshStandardMaterial({ color: '#17191a', roughness: 0.6, metalness: 0.35 });
  const strut = new THREE.MeshStandardMaterial({ color: '#2a2d30', roughness: 0.55, metalness: 0.7 });
  const wz = -ORZ;
  for (const y of [2.15, 5.3]) box(9.6, 0.09, 0.09, strut, 0.9, y, wz + 0.05);
  for (const x of [-3.75, -1.05, 2.85, 5.55]) box(0.09, 3.3, 0.09, strut, x, 3.72, wz + 0.05);
  const monitor = (x: number, y: number, w: number, h: number, mat: THREE.Material, uv?: [number, number, number, number]) => {
    box(w + 0.2, h + 0.2, 0.34, bezelMat, x, y, wz + 0.17);
    box(w * 0.7, h * 0.6, 0.25, bezelMat, x, y, wz + 0.02); // the CRT/chassis body behind
    const geo = new THREE.PlaneGeometry(w, h);
    if (uv) {
      const a = geo.attributes.uv;
      for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[1] - uv[0]), uv[2] + a.getY(i) * (uv[3] - uv[2]));
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, wz + 0.345);
    scene.add(m);
    // glass: a faint sheen over the tube
    const glassM = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.18 }));
    glassM.position.set(x, y, wz + 0.348);
    scene.add(glassM);
    return m;
  };
  const screenMeshes: THREE.Mesh[] = [];
  const data: HQData & { reads: Read[]; merch: Merch[] } = await fetch(`${A}data/hq.json`).then((r) => r.json());
  hqData = data;
  lib = library(data.reads);
  doss = dossiers(data, { flyers: [0, 1, 2, 3, 4, 5].map((i) => `${A}decals/poster_${i}.png`), station: (id) => { goTo('desk'); stWall?.open(id); } });
  stWall = stationWall(data, { artist: (id) => doss!.artist(id), venue: (id) => doss!.venue(id) });
  const mapMat = new THREE.MeshBasicMaterial({ map: stWall.tex, color: new THREE.Color(2.4, 2.4, 2.4), toneMapped: false });
  const cols = 3, rows2 = 2, mw = 1.36, mh = 1.24, gx = 1.5, gy = 1.38;
  if (FULL) {
    for (let r = 0; r < rows2; r++)
      for (let c = 0; c < cols; c++) {
        const x = 0.9 + (c - 1) * gx, y = 3.75 + (0.5 - r) * gy;
        const m = monitor(x, y, mw, mh, mapMat, [c / cols, (c + 1) / cols, (rows2 - 1 - r) / rows2, (rows2 - r) / rows2]);
        screenMeshes.push(m);
        mapScreens.push(m);
      }
  } else {
    // 2026-12-16 Brahima: "make this one big ass screen": one seamless panel where the 3 x 2 array was
    const m = monitor(0.9, 3.75, (cols - 1) * gx + mw, (rows2 - 1) * gy + mh, mapMat);
    screenMeshes.push(m);
    mapScreens.push(m);
  }
  screenMeshes.push(monitor(-2.4, 3.05, 1.7, 1.05, screenMat('screen_radar')));
  screenMeshes.push(monitor(4.2, 4.45, 1.7, 1.05, screenMat('screen_clocks')));
  screenMeshes.push(monitor(4.2, 3.05, 1.7, 1.05, screenMat('screen_logo')));
  menuMesh = monitor(-2.4, 4.45, 1.7, 1.05, new THREE.MeshBasicMaterial({ map: menuTex, color: new THREE.Color(2.6, 2.6, 2.6), toneMapped: false }));
  drawMenu();
  const wallGlow = new THREE.RectAreaLight('#4b9560', 3.2, 8, 3);
  wallGlowRef = wallGlow;
  wallGlow.position.set(0.9, 3.75, -ORZ + 0.3);
  wallGlow.lookAt(0.9, 3.75, 0);
  scene.add(wallGlow);
  const sign = plane(2.6, 0.45, screenMat('sign_ops'), 0.9, 5.75, -ORZ + 0.12);
  const screenGroup = new THREE.Group();
  scene.add(screenGroup);
  screenMeshes.forEach((m) => screenGroup.attach(m));
  item({ id: 'screens', label: 'Station network', kind: 'SCREEN WALL', desc: 'Seven stations live: Twin Cities, Seattle, Philadelphia, London, Riyadh, Houston, Atlanta. Every line is someone working tonight.', obj: screenGroup, focus: 'desk', at: new THREE.Vector3(0.9, 3.75, -ORZ + 0.25) });
  void sign;
  const wallG = new THREE.Group();
  wallG.userData.noShrink = true;
  scene.children.slice(wallStart).forEach((o) => wallG.attach(o));
  scene.add(wallG);

  // the war table (2026-12-15 Brahima: removed; the board on the wall stays). Only with ?full.
  if (FULL) {
  // the desk
  await gprop('metal_office_desk', 0.9, 0, -3.6, Math.PI, true);
  const laptop = await prop('classic_laptop', 0.75, 0.79, -3.7, 0.12);
  item({ id: 'laptop', label: 'Terminal', kind: 'SANKTUARY OS', desc: 'The desk terminal runs the 2D OS: projects, the music board, the files. Sit down to log in.', link: 'https://sanktuary.studio', obj: laptop, focus: 'desk' });
  const radio = await prop('vintage_radio_transceiver', 1.55, 0.79, -3.85, -0.35);
  item({ id: 'radio', label: 'Shortwave radio', kind: 'RENAISSANCE RADIO', desc: 'Tune in to music from the people in the cities. In the full build this plays the Library stations.', obj: radio, focus: 'desk' });
  const clip = await prop('clipboard', 0.05, 0.79, -3.4, Math.PI + 0.4);
  item({ id: 'brief', label: 'Tonight’s brief', kind: 'OPERATIONS', desc: 'OP-01 Keep Going: footage due. OP-02 CITIES Vol. 2: three profiles left. OP-03 Open verses: two slots open.', obj: clip, focus: 'desk' });
  // a stack of manila dossiers, paper-clipped, papers poking out: opens the file index
  const folders = new THREE.Group();
  const manila = new THREE.MeshStandardMaterial({ color: '#c9a96b', roughness: 0.9 });
  const paperM = new THREE.MeshStandardMaterial({ color: '#ece6d6', roughness: 0.95 });
  for (let i = 0; i < 5; i++) {
    const f = mk(new THREE.BoxGeometry(0.235, 0.008, 0.31), manila, (rnd() - 0.5) * 0.02, 0.005 + i * 0.011, (rnd() - 0.5) * 0.02);
    f.rotation.y = (rnd() - 0.5) * 0.25;
    folders.add(f);
    if (i % 2) {
      const p = mk(new THREE.BoxGeometry(0.2, 0.003, 0.27), paperM, 0.03, 0.01 + i * 0.011, -0.02);
      p.rotation.y = f.rotation.y + 0.12;
      folders.add(p);
    }
  }
  folders.add(mk(new THREE.TorusGeometry(0.012, 0.0015, 4, 12), new THREE.MeshStandardMaterial({ color: '#9aa0a3', metalness: 0.8, roughness: 0.3 }), -0.06, 0.062, -0.155));
  folders.position.set(1.95, 0.79, -3.45);
  folders.rotation.y = 0.3;
  scene.add(folders);
  item({ id: 'folders', label: 'Culture dossiers', kind: 'WAR TABLE', desc: 'Every operative and location on file. Click a name on the station wall to pull theirs.', obj: folders, focus: 'desk' });
  await gprop('desk_lamp_arm_01', -0.25, 0.79, -3.85, Math.PI - 0.6);
  const deskLamp = new THREE.SpotLight('#ffc98a', 7, 3, 0.8, 0.7, 2);
  deskLamp.position.set(-0.1, 1.45, -3.6);
  deskLamp.target.position.set(0.4, 0.79, -3.6);
  deskLamp.castShadow = true;
  scene.add(deskLamp, deskLamp.target);
  await prop('metal_stool_01', 0.9, 0, -2.85);
  }
  await prop('security_camera_01', -ORX + 0.35, 4.5, -ORZ + 0.35, Math.PI * 0.75);

  // ======== THE SCHOLAR (north west): shelves, a reading desk, the chalkboard ========
  // the worn shelves are 0.58 deep: 0.46 here lands 0.31 off the brick after the room shrink.
  // Re-adding the group moves it after startIdx, so the shrink below pulls the shelves in with the room.
  scene.add(shelfGroup);
  await bookshelf(-ORX + 0.46, -5.9, Math.PI / 2);
  if (FULL) await bookshelf(-ORX + 0.46, -3.85, Math.PI / 2);
  await bookshelf(-7.0, -ORZ + 0.46, 0, { rows: [4, 5], width: 0.32 }); // faces the scholar's view: the titled reads live here
  {
    // a brass picture light over the reading list
    const pl = new THREE.SpotLight('#ffcf8f', 6, 2.6, 0.75, 0.6, 2);
    pl.position.set(-7.25, 2.55, -ORZ + 0.95);
    pl.target.position.set(-7.25, 1.45, -ORZ + 0.3);
    scene.add(pl, pl.target);
    const bar = mk(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), new THREE.MeshStandardMaterial({ color: '#8a6a32', metalness: 0.8, roughness: 0.35 }), -7.25, 2.3, -ORZ + 0.62);
    bar.rotation.z = Math.PI / 2;
    scene.add(bar);
  }
  const desk2 = new THREE.Group();
  desk2.add(mk(new THREE.BoxGeometry(1.7, 0.06, 0.85), wood, 0, 0.76, 0));
  for (const [lx, lz] of [[-0.78, -0.36], [0.78, -0.36], [-0.78, 0.36], [0.78, 0.36]]) desk2.add(mk(new THREE.BoxGeometry(0.06, 0.73, 0.06), darkWood, lx, 0.365, lz));
  desk2.position.set(-5.9, 0, -5.4);
  scene.add(desk2);
  bookStack(-6.55, 0.79, -5.55, 5, 0.2);
  bookStack(-5.2, 0.79, -5.65, 3, -0.3);
  openBook(-5.85, 0.795, -5.25, 0.15);
  await gprop('desk_lamp_arm_01', -6.5, 0.79, -5.7, 0.7);
  const sLamp = new THREE.SpotLight('#ffc27a', 9, 3.2, 0.85, 0.7, 2);
  sLamp.position.set(-6.3, 1.5, -5.5);
  sLamp.target.position.set(-5.8, 0.79, -5.3);
  sLamp.castShadow = true;
  scene.add(sLamp, sLamp.target);
  const globe = new THREE.Group();
  globe.add(mk(new THREE.SphereGeometry(0.15, 32, 16), new THREE.MeshStandardMaterial({ map: globeTexture(), roughness: 0.6 }), 0, 0.2, 0));
  globe.add(mk(new THREE.CylinderGeometry(0.06, 0.08, 0.04, 16), steel, 0, 0.02, 0));
  globe.add(mk(new THREE.TorusGeometry(0.17, 0.006, 6, 32, Math.PI), steel, 0, 0.2, 0));
  globe.rotation.z = 0.4;
  globe.position.set(-5.2, 0.79, -5.25);
  scene.add(globe);
  await gprop('WoodenChair_01', -5.9, 0, -4.4, Math.PI, true); // the scholar's high-backed reading chair
  await prop('ArmChair_01', -7.7, 0, -2.4, Math.PI / 2);
  const board = await prop('standing_chalkboard_01', -3.9, 0, -6.2, -0.25);
  item({ id: 'books', label: 'The library', kind: 'THE SCHOLAR', desc: 'Essays, manifestos and the CITIES archive. The titled spines at eye level are the reading list: pull one.', obj: shelfGroup, focus: 'scholar', proxy: 'perChild' });
  for (const b of lib?.books ?? []) item({ id: 'read-' + b.read.id, label: `[PULL: ${b.read.title.toUpperCase()}]`, kind: 'READING LIBRARY', desc: b.read.note, obj: b.mesh, focus: 'scholar' });
  item({ id: 'board', label: 'Strategy board', kind: 'THE SCHOLAR', desc: 'The plan in chalk: who is recording, who is shooting, which station is next. Wiped every Monday.', obj: board, focus: 'scholar' });
  item({ id: 'globe', label: 'Seven stations', kind: 'THE SCHOLAR', desc: 'Twin Cities, Seattle, Philadelphia, London, Riyadh, Houston, Atlanta. The diaspora, one network.', obj: globe, focus: 'scholar' });

  // ======== THE PAINTER (south west): easel, canvases against the wall, drop cloth ========
  // the live tagging bay: a buffed patch of brick between the shelves and the poster run
  // (between the bookshelf and the first poster, above the armchair; sizes are real metres, positions old coords)
  const sb = pbr('red_brick_03', 1.15 / 1.9, 1.3 / 2.08, { metalness: 0 });
  spray = sprayWall({ map: sb.map!, normalMap: sb.normalMap!, aoMap: sb.aoMap! }, 1.15, 1.3);
  spray.mesh.position.set(-ORX + 0.012 / S, 1.55, -2.0);
  spray.mesh.rotation.y = Math.PI / 2;
  scene.add(spray.mesh);
  // a caged bulkhead sconce over the bay, the way the stairwell refs light their tags
  {
    const sc = new THREE.Group();
    sc.add(mk(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), new THREE.MeshStandardMaterial({ color: '#2a2a28', roughness: 0.6 }), 0, 0, 0));
    (sc.children[0] as THREE.Mesh).rotation.z = Math.PI / 2;
    sc.add(mk(new THREE.SphereGeometry(0.055, 12, 8, 0, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc477').multiplyScalar(4), toneMapped: false }), 0.02, 0, 0));
    (sc.children[1] as THREE.Mesh).rotation.y = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const bar = mk(new THREE.TorusGeometry(0.065, 0.004, 4, 12, Math.PI), new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.5 }), 0.02, 0, 0);
      bar.rotation.set(0, Math.PI / 2, (i / 4) * Math.PI);
      sc.add(bar);
    }
    sc.position.set(-ORX + 0.03 / S, 2.42, -2.0);
    scene.add(sc);
    const sl = new THREE.SpotLight('#ffbf7a', 9, 3.2, 1.0, 0.75, 2);
    sl.position.set(-ORX + 0.22 / S, 2.4, -2.0);
    sl.target.position.set(-ORX, 1.3, -2.0);
    scene.add(sl, sl.target);
  }
  item({ id: 'spraywall', label: 'The buffed bay', kind: 'TAG WALL', desc: 'Pick a can off the drop cloth, then hold the mouse on the wall to paint. Hold still and it drips. Your wall stays when you come back.', obj: spray.mesh, focus: 'painter' });
  const tagCard = (txt: string, z: number, y: number, id: string, desc: string) => {
    const t = cnv(256, 96, (c) => {
      c.fillStyle = '#ece6d6';
      c.fillRect(0, 0, 256, 96);
      c.fillStyle = '#1b1a17';
      c.font = 'bold 44px "Courier New", monospace';
      c.textAlign = 'center';
      c.fillText(txt, 128, 62);
      c.fillStyle = 'rgba(214,196,150,.85)'; // masking tape
      c.fillRect(-6, -4, 70, 22);
      c.fillRect(200, 78, 70, 22);
    });
    const m = plane(0.32, 0.12, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), -ORX + 0.02 / S, y, z, Math.PI / 2);
    m.rotation.z = (rnd() - 0.5) * 0.08;
    item({ id, label: txt, kind: 'TAG WALL', desc, obj: m, focus: 'painter' });
  };
  tagCard('[CLEAR]', -2.62, 2.32, 'spray-clear', 'Buff the bay back to primer.');
  tagCard('[SAVE]', -2.1, 2.34, 'spray-save', 'Keep this wall for your next visit.');
  CANS.forEach((cn, i) => {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: cn.color, roughness: 0.35, metalness: 0.4 });
    g.add(mk(new THREE.CylinderGeometry(0.033, 0.033, 0.17, 14), body, 0, 0.085, 0));
    g.add(mk(new THREE.CylinderGeometry(0.0335, 0.0335, 0.05, 14), new THREE.MeshStandardMaterial({ color: '#d8d4ca', roughness: 0.6 }), 0, 0.1, 0));
    g.add(mk(new THREE.CylinderGeometry(0.026, 0.031, 0.03, 14), new THREE.MeshStandardMaterial({ color: '#c8c8c8', roughness: 0.3, metalness: 0.8 }), 0, 0.185, 0));
    g.add(mk(new THREE.CylinderGeometry(cn.cap === 'fat' ? 0.012 : 0.007, 0.01, 0.016, 8), new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.5 }), 0, 0.207, 0));
    if (i === 3) g.rotation.set(0, 0.4, Math.PI / 2 - 0.05), g.position.y = 0.033;
    g.position.x = -5.55 + (i % 3) * 0.24 + (i > 2 ? 0.1 : 0);
    g.position.z = 3.15 + (i > 2 ? 0.3 : 0) + (i % 2) * 0.06;
    g.position.y += 0.008;
    scene.add(g);
    item({ id: 'can-' + i, label: cn.name, kind: 'SPRAY CAN', desc: 'Picked up. Hold the mouse on the buffed bay to paint.', obj: g, focus: 'painter' });
  });
  // step 5: the poster run is wheat paste on brick. Older posters show as scraps under the new ones,
  // edges are torn, a corner lifts, tape holds what the paste didn't, and tags go over everything.
  const leaning = new THREE.Group();
  if (FULL) {
  const WW = RZ * 2 + 6; // west wall plane width, see buildShell
  const westBrick: WallMap = { ao: brickSide.aoMap!, ax: 0, az: -1 / WW, c: 1 / WW + 0.5, rep: [5, 2.6], h: H };
  const northBrick: WallMap = { ao: brick.aoMap!, ax: 1 / (RX * 2), az: 0, c: 0.5, rep: [6, 2.6], h: H };
  [[-0.95, 2.7], [0.05, 2.0], [1.0, 3.05], [2.0, 2.15], [2.95, 2.95], [3.9, 2.05], [4.6, 2.8]].forEach(([z, y], i) => {
    const m = new THREE.Mesh(flatPlane(0.82, 1.15), pasteMat(scrapTexture(`${A}decals/poster_${(i + 3) % 6}.png`, 40 + i), westBrick, 0.75));
    m.position.set(-ORX + 0.008 / S + i * 0.0004, y, z);
    m.rotation.set(0, Math.PI / 2, (rnd() - 0.5) * 0.3);
    m.receiveShadow = true;
    scene.add(m);
  });
  const tapeM = tapeMat();
  for (let i = 0; i < 6; i++) {
    const z = -0.5 + i * 0.98 + (i % 2) * 0.1;
    const y = 2.25 + (i % 2) * 0.3 + (i % 3) * 0.06;
    const p = new THREE.Mesh(curledPlane(0.82, 1.15, 0.05 + (i % 3) * 0.035, ((i * 3) % 4) as 0 | 1 | 2 | 3), pasteMat(posterTexture(`${A}decals/poster_${i}.png`, i + 1, 0.7 + (i % 3) * 0.25), westBrick));
    p.position.set(-ORX + 0.014 / S + i * 0.0008 / S, y, z);
    p.rotation.set(0, Math.PI / 2, (rnd() - 0.5) * 0.05);
    p.receiveShadow = true;
    scene.add(p);
    // tape on the corners that aren't lifting
    [[-0.38, 0.54, 0.7], [0.38, 0.54, -0.6], [-0.38, -0.54, -0.5]].forEach(([tx, ty, tr], k) => {
      if ((i + k) % 3 === 2) return;
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.035), tapeM);
      t.position.set(tx, ty, 0.004);
      t.rotation.z = tr + (rnd() - 0.5) * 0.3;
      p.add(t);
    });
    item({ id: 'poster-' + i, label: ['Listening party', 'Open verses', 'CITIES Vol. 2', 'Field op', 'Radio night', 'Sanktuary'][i], kind: 'WHEAT PASTE', desc: 'Event poster. In the full build these come from the public events feed, so the wall updates itself.', obj: p, focus: 'painter' });
  }
  const tag = plane(2.6, 1.3, decal('tag_0'), -ORX + 0.03, 4.0, -2.0, Math.PI / 2);
  item({ id: 'tag', label: 'SANK', kind: 'TAG ARCHIVE', desc: 'Stand-in tag. These slots are reserved for real scans of tags from around the city, each credited to the writer.', obj: tag, focus: 'painter' });
  plane(2.8, 1.4, decal('tag_5'), -5.2, 4.3, -ORZ + 0.03);
  plane(2.6, 1.3, decal('tag_2'), 6.3, 4.45, -ORZ + 0.03);
  plane(2.0, 2.0, decal('mural', { emissive: new THREE.Color('#2b6b3e'), emissiveIntensity: 0.25 }), -ORX + 0.03, 4.05, 3.6, Math.PI / 2);
  // tags layered the way they build up on a real wall: low behind the canvases, high where someone stood
  // on a crate, stickers slapped over the posters. [style, along the wall, height, width]
  const tagAt = (wall: 'w' | 'n', st: TagStyle, a: number, y: number, w: number, k: number) => {
    const hgt = st === 'sticker' ? w * 0.625 : w * 0.5;
    const m = new THREE.Mesh(flatPlane(w, hgt), pasteMat(tagTexture(k + 3, st), wall === 'w' ? westBrick : northBrick, st === 'sticker' ? 0.3 : 0.5, { alphaTest: 0.04, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - k * 0.1 }));
    if (wall === 'w') m.position.set(-ORX + (0.022 + k * 0.0006) / S, y, a), m.rotation.set(0, Math.PI / 2, (rnd() - 0.5) * 0.25);
    else m.position.set(a, y, -ORZ + (0.022 + k * 0.0006) / S), m.rotation.set(0, 0, (rnd() - 0.5) * 0.25);
    m.renderOrder = 2;
    m.castShadow = false;
    scene.add(m);
  };
  ([
    ['w', 'throwup', -3.6, 0.65, 1.7], ['w', 'hand', -4.3, 3.3, 1.4], ['w', 'throwup', 2.5, 3.35, 1.5], ['w', 'hand', 0.7, 3.75, 1.3],
    ['w', 'stencil', 4.6, 1.2, 1.1], ['w', 'hand', -0.95, 3.55, 1.1], ['w', 'throwup', 1.6, 0.5, 1.6], ['w', 'hand', 3.6, 0.95, 1.0],
    ['w', 'sticker', 0.35, 1.95, 0.15], ['w', 'sticker', 2.45, 2.7, 0.14], ['w', 'sticker', 3.95, 1.8, 0.15], ['w', 'sticker', -1.05, 1.75, 0.14], ['w', 'sticker', 1.25, 2.35, 0.13],
    ['n', 'throwup', -4.0, 0.7, 1.7], ['n', 'hand', -8.3, 2.7, 1.2], ['n', 'stencil', 4.6, 0.55, 1.2], ['n', 'hand', 8.2, 2.1, 1.3], ['n', 'hand', -2.7, 4.6, 1.3], ['n', 'throwup', 3.3, 4.75, 1.6], ['n', 'sticker', -5.6, 1.45, 0.15],
  ] as ['w' | 'n', TagStyle, number, number, number][]).forEach(([wl, st, a, y, w], k) => tagAt(wl, st, a, y, w, k));
  scene.add(leaning);
  [[0.1, 1.0, 1.3, 11], [0.95, 0.8, 1.0, 12], [2.0, 1.2, 1.5, 13], [3.1, 0.7, 0.9, 14], [3.7, 0.9, 1.15, 15]].forEach(([z, w, h, seed]) => leaning.attach(canvasPiece(-ORX + 0.3, z, w, h, seed)));
  }
  const easel = await gprop('easel', -6.1, 0, 2.2, 2.0, true);
  paintOnCanvas(easel, 3);
  // simulated canvas drop cloth: lifted 3 mm so its flat underside never fights the slab
  await gprop('drop_cloth', -6.2, 0.003, 2.4, 0.3);
  if (FULL) for (const [x, z, s] of [[-4.3, 1.0, 1.1], [-3.6, 3.2, 0.8], [-7.6, 4.8, 0.9]] as const) plane(1.4 * s, 1.4 * s, new THREE.MeshStandardMaterial({ map: splatterTexture(false), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), x, 0.005, z, x, -Math.PI / 2);
  if (FULL) for (const [x, z, c] of [[-5.3, 3.3, '#c4452f'], [-5.0, 3.6, '#e8d9b0'], [-7.3, 1.1, '#3b6ea8']] as const) paintBucket(x, z, c);
  await prop('tool_cart', -4.4, 0, 3.7, 0.6);
  item({ id: 'easel', label: 'On the easel', kind: 'THE PAINTER', desc: 'Whatever is in progress this week. In the full build it shows the newest piece from Darkroom or the next Shop drop.', obj: easel, focus: 'painter', proxy: true });
  if (FULL) item({ id: 'canvases', label: 'Finished canvases', kind: 'THE PAINTER', desc: 'Pieces waiting to ship. Each one links to its edition in the Shop.', link: 'https://sanktuary.studio', obj: leaning, focus: 'painter' });

  // ======== THE ARTIST (north east): booth, monitors, the footage wall, neon ========
  await gprop('metal_office_desk', 5.9, 0, -6.05, Math.PI, true);
  const kb = mk(new THREE.BoxGeometry(0.9, 0.04, 0.22), new THREE.MeshStandardMaterial({ map: keysTexture(), roughness: 0.5 }), 5.9, 0.81, -5.9);
  void kb;
  for (const x of [5.05, 6.75]) monitorSpeaker(x, 0.79, -6.25, x < 6 ? 0.25 : -0.25);
  await prop('cassette_player', 6.35, 0.79, -5.7, -0.4);
  const phones = headphones();
  phones.position.set(5.45, 0.8, -5.75);
  phones.rotation.set(-Math.PI / 2 + 0.25, 0, 0.6);
  scene.add(phones);
  const mic = await micStand(5.2, -4.4, -0.5);
  await prop('metal_stool_01', 5.9, 0, -5.25);
  if (FULL) foamPanels(5.4, 8.0, 1.2, 2.9, -ORZ + 0.05);
  const crates = await gprop('wooden_crate_01', 8.2, 0, -6.3, 0.2);
  await prop('cardboard_box_01', 8.25, 0.35, -6.3, -0.2); // on the crate lid (the crate is 0.35 m tall)
  await prop('cardboard_box_01', 7.4, 0, -6.45, 0.3);
  await prop('power_box_01', 8.4, 1.6, -ORZ + 0.06);
  item({ id: 'mic', label: 'The booth', kind: 'THE ARTIST', desc: 'Mic is hot. In the full build this plays the newest bounce from the Music board, and you can listen first.', obj: mic, focus: 'artist', proxy: true });
  item({ id: 'phones', label: 'Headphones', kind: 'THE ARTIST', desc: 'Put them on and the room goes quiet: the Renaissance Radio stations, music from the people in the cities.', obj: phones, focus: 'artist' });
  item({ id: 'crates', label: 'Dispatch crate', kind: 'THE DOCK', desc: 'Merch and records packed for the stations. Click to send one out to the next city.', obj: crates, focus: 'artist', proxy: true });
  const wall = await tvWall(ORX - 0.75, -4.0);
  item({ id: 'tvwall', label: 'Footage wall', kind: 'FOOTAGE', desc: 'Every shoot lands here first. In the full build these screens play the newest Shot footage from each project.', obj: wall, focus: 'artist' });
  neonSign(ORX - 0.08, 3.6, -1.9);

  // ======== THE RACK (south wall, between the lounge and the court): merch to pull and inspect ========
  rack = merchRack(hqData!.merch);
  {
    const jersey = pbr('cotton_jersey', 6, 6, { metalness: 0 });
    rack.garments.forEach((x) => x.g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.isMeshStandardMaterial && m.map) {
        m.normalMap = jersey.normalMap;
        m.normalScale.set(0.8, 0.8);
        m.roughnessMap = jersey.roughnessMap;
        m.needsUpdate = true;
      }
    }));
  }
  rack.rack.position.set(-5.513, 0, 4.808);
  scene.add(rack.rack);
  rack.garments.forEach((x, i) => item({ id: 'merch-' + i, label: x.m.name, kind: 'THE RACK', desc: `${x.m.gsm} GSM · ${x.m.edition}. Click to pull it off the rail.`, obj: x.g, focus: 'painter' }));

  // ======== THE ATHLETE (south east): hoop, heavy bag, court tape, tyre ========
  // breaker panel switches (the panel box is part of the shell on the east wall, world z 0.6)
  (['lamps', 'string', 'neon', 'screens'] as const).forEach((circ, i) => {
    const g = new THREE.Group();
    g.add(mk(new THREE.BoxGeometry(0.02, 0.07, 0.05), new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.6 }), 0, 0, 0));
    const lever = mk(new THREE.BoxGeometry(0.03, 0.035, 0.02), new THREE.MeshStandardMaterial({ color: i === 0 ? '#a2311f' : '#d8d4ca', roughness: 0.5 }), -0.02, 0.012, 0);
    lever.name = 'lever';
    g.add(lever);
    const lab = plane(0.1, 0.03, new THREE.MeshBasicMaterial({ map: cnv(256, 64, (c) => { c.fillStyle = '#e9e2cf'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#111'; c.font = 'bold 36px "Courier New", monospace'; c.fillText(circ.toUpperCase(), 10, 46); }) }), -0.011, -0.055, 0, -Math.PI / 2);
    g.add(lab);
    g.position.set(ORX - 0.125 / S, 1.88 - i * 0.15, -1.6 / S);
    scene.add(g);
    item({ id: 'breaker-' + circ, label: `Breaker: ${circ}`, kind: 'BREAKER PANEL', desc: 'Click to throw it. Each breaker cuts one circuit in the HQ.', obj: g, focus: 'athlete' });
  });
  const hoop = await buildHoop();
  hoopObj = hoop;
  hoop.position.set(ORX, 0, 3.7);
  scene.add(hoop);
  court(ORX, 3.7);
  const bag = await heavyBag();
  bag.position.set(5.641, H - 0.4, -0.769); // by the I-beam, 1.5 m clear of the lane
  scene.add(bag);
  bagSwing = bag;
  await prop('old_tyre', 7.372, 0, 0.962, 0.3);
  ball(8.59, 6.41);
  ball(7.564, 1.282);
  dumbbells(8.462, -1.09);
  const score = scoreboard(hoopG!.tex);
  score.position.set(ORX - 0.03, 3.3, 1.5);
  score.rotation.y = -Math.PI / 2;
  scene.add(score);
  item({ id: 'hoop', label: 'Hoop', kind: 'THE ATHLETE', desc: '24 seconds on the clock. Click the hoop when the meter on the scoreboard is in the green. Three in a row is worth three.', obj: hoop, focus: 'athlete', proxy: true });
  // steel shelving against the east wall, the boombox on its second shelf
  await gprop('steel_frame_shelves_01', 8.25, 0, ORZ - 0.32 / S, Math.PI, true);
  const boombox = await gprop('boombox', 8.25, 0.64, ORZ - 0.32 / S, Math.PI);
  item({ id: 'boombox', label: 'Boombox', kind: 'THE ATHLETE', desc: 'Court music. In the full build it plays the Renaissance Radio station picked by whoever holds the high score.', obj: boombox, focus: 'athlete', proxy: true });
  item({ id: 'bag', label: 'Heavy bag', kind: 'THE ATHLETE', desc: 'Hit it. Every session logged counts toward the weekly board.', obj: bag, focus: 'athlete', proxy: true });
  item({ id: 'score', label: 'High scores', kind: 'THE ATHLETE', desc: 'Top shooters this week, by code name. Resets Sunday night.', obj: score, focus: 'athlete' });

  windowPatches();

  // lamps: one over the table, one per corner
  await lamp(0.9, -2.4, '#ffb46b', 300);
  await lamp(-6.3, 2.8, '#ffbd7a', 300);
  await lamp(6.4, 3.4, '#ffc890', 560, true);
  // a caged work light on the joist, aimed at the backboard
  const hoopLight = new THREE.SpotLight('#ffbf80', 28, 9, 0.42, 0.7, 2);
  hoopLight.position.set(5.2, H - 1.0, 3.7);
  hoopLight.target.position.set(ORX - 0.9, 3.2, 3.7);
  hoopLight.castShadow = true;
  scene.add(hoopLight, hoopLight.target);
  // wall washers: grazing light so the brick reads
  const wash = (x: number, z: number, tx: number, tz: number, power: number) => {
    const w = new THREE.SpotLight('#ffb878', power * 0.25, 0, 0.5, 0.9, 2);
    w.position.set(x, H - 0.6, z);
    w.target.position.set(tx, 1.2, tz);
    scene.add(w, w.target);
  };
  wash(-3.0, -5.6, -3.0, -ORZ, 220);
  wash(-ORX + 1.2, 1.6, -ORX, 1.6, 260);
  wash(ORX - 1.2, 3.6, ORX, 3.6, 200);

  await clutter();

  // ======== v2 building: dress the loft, the space under the stair and the pit ========
  {
    const w = (x: number) => x / S; // world metres -> the old layout coords the shrink expects
    const LY = 2.6;
    // the loft: a mattress on pallets, a TV on a crate with the console, boxes of records
    const mattress = new THREE.Group();
    mattress.add(mk(rbox(1.9, 0.16, 0.92), new THREE.MeshStandardMaterial({ color: '#b9b3a3', roughness: 0.95 }), 0, 0.21, 0));
    mattress.add(mk(rbox(1.92, 0.13, 1.0), new THREE.MeshStandardMaterial({ color: '#8a6b45', roughness: 0.95 }), 0, 0.065, 0));
    const blanket = mk(rbox(1.2, 0.05, 0.96), new THREE.MeshStandardMaterial({ map: rugTexture('kilim'), roughness: 0.95 }), 0.3, 0.31, 0.02);
    blanket.rotation.y = 0.08;
    mattress.add(blanket);
    mattress.add(mk(rbox(0.5, 0.12, 0.34), new THREE.MeshStandardMaterial({ color: '#d8d2c2', roughness: 0.95 }), -0.68, 0.34, 0));
    mattress.position.set(w(-1.3), LY, w(4.25));
    scene.add(mattress);
    await prop('plastic_crate_01', w(1.7), LY, w(4.35), Math.PI);
    await prop('Television_01', w(1.7), LY + 0.33, w(4.35), Math.PI, 0.9);
    await prop('gaming_console', w(1.2), LY, w(4.1), 2.6);
    await prop('gamepad', w(0.8), LY, w(3.7), 0.9);
    await prop('cardboard_box_01', w(2.25), LY, w(4.45), 0.3);
    await prop('wooden_crate_01', w(-2.1), LY, w(3.45), 0.1);
    await prop('cassette_player', w(-2.1), LY + 0.35, w(3.45), 1.2);
    // posters on the south wall over the loft
    if (FULL) for (const [x, y, i, rz] of [[-0.4, 3.65, 4, 0.03], [0.55, 3.55, 1, -0.05], [2.0, 3.7, 0, 0.02]] as [number, number, number, number][]) {
      const pp = plane(0.62, 0.86, decal(`poster_${i}`, { side: THREE.FrontSide, alphaTest: 0.3 }), w(x), y, w(RZ - 0.02), Math.PI);
      pp.rotation.z = rz;
    }
    // under the stair: boxes, a bike tyre, a drum of rags
    await prop('cardboard_box_01', w(-4.7), 0, w(4.3), 0.2);
    await prop('cardboard_box_01', w(-4.7), 0.42, w(4.3), -0.3, 0.85);
    await prop('cardboard_box_01', w(-4.05), 0, w(4.4), 0.6, 0.9);
    await prop('old_tyre', w(-3.4), 0, w(4.35), 0.4, 0.8);
    // the pit: a field crate, a rug under the table, cable spools and paper on the floor
    await prop('old_military_crate', w(2.6), 0, w(-3.9), 0.15);
    if (FULL) papers(w(1.6), 0.005, w(-2.0), 5, 0.6);
    await prop('metal_trash_can', w(-3.15), 0, w(-1.5), 0.4); // beside the west column
  }

  // pull everything in, then the screen wall shrinks as one piece
  const shrink = (o: THREE.Object3D) => {
    if (o.userData.noShrink) return;
    if (o.position.lengthSq() < 1e-8 && o.children.length && !(o as THREE.Light).isLight) o.children.forEach(shrink);
    else if (o.position.lengthSq() < 1e-8 && (o as THREE.Mesh).isMesh) {
      // a cable or wire whose points are baked into its geometry
      o.scale.x *= S;
      o.scale.z *= S;
    }
    else {
      o.position.x *= S;
      o.position.z *= S;
    }
  };
  scene.children.slice(startIdx).forEach(shrink);
  wallG.scale.setScalar(S);
  scene.updateMatrixWorld(true);
  relayout(scene.children.slice(startIdx), [-1.1, 2.7, 1.0, 3.6], 0, -2.5); // the lounge: out from under the loft, facing the screens
  scene.updateMatrixWorld(true);
  for (const it of items) new THREE.Box3().setFromObject(it.obj).getCenter(it.at);
  // the rim, for the hoop game's parabola
  let rimMesh: THREE.Object3D | null = null;
  hoopObj?.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m && !Array.isArray(m) && m.name === 'rim_orange') rimMesh = o;
  });
  if (rimMesh) {
    const rb = new THREE.Box3().setFromObject(rimMesh);
    hoopG?.setRim(rb.getCenter(new THREE.Vector3()).setY(rb.max.y + 0.05));
  } else if (hoopObj) hoopG?.setRim(new THREE.Vector3(RX - 0.9, 3.1, 3.7 * S));
  if (import.meta.env.DEV) {
    // the Poly Haven furniture should sit flush on y = 0 at real-world height
    for (const n of ['wooden_bookshelf_worn', 'metal_office_desk', 'WoodenChair_01', 'steel_frame_shelves_01', 'WoodenTable_01']) {
      const o = scene.getObjectByName(n);
      if (!o) continue;
      const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3());
      console.info(`[props] ${n}: base y ${b.min.y.toFixed(3)}, ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)} m`);
    }
  }
}

// batch 2, right after entry: small clutter, placed straight into the already-shrunk room (x, z times S)
// pull one named piece out of clutter-grime.glb. The atlas is sampled nearest-up, mip-nearest-down:
// crunchy up close, no shimmer far away.
async function gpiece(name: string, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0]) {
  const src = await glb(GRIME);
  const node = src?.getObjectByName(name);
  if (!node) return null;
  const m = node.clone() as THREE.Mesh;
  const mat = m.material as THREE.MeshStandardMaterial;
  if (mat.map && !mat.userData.crunch) {
    mat.userData.crunch = true;
    mat.map.magFilter = THREE.NearestFilter;
    mat.map.minFilter = THREE.LinearMipmapNearestFilter;
    mat.map.needsUpdate = true;
  }
  // the node keeps its own transform: with meshopt quantisation that is the dequantising offset and scale
  m.castShadow = false;
  m.receiveShadow = true;
  const holder = new THREE.Group();
  holder.name = name;
  holder.add(m);
  holder.position.set(x * S, y, z * S);
  holder.rotation.set(rot[0], rot[1], rot[2], 'YXZ');
  scene.add(holder);
  return holder;
}
async function grimeClutter() {
  const N = -ORZ + 0.007 / S; // just proud of the north brick
  const E = ORX - 0.007 / S;
  const flat = (yaw: number): [number, number, number] => [-Math.PI / 2, yaw, 0];
  await Promise.all([
    // lounge: the low table and the floor around the sofa
    gpiece('magazine_open', 0.5, 0.55, 1.85, [0, 0.25, 0]),
    gpiece('burner_phone', 0.85, 0.55, 1.55, [0, -0.5, 0]),
    gpiece('lighter', 1.32, 0.55, 1.58, [Math.PI / 2, 1.1, 0]),
    gpiece('cig_pack', 1.4, 0.55, 1.75, [Math.PI / 2, 0.4, 0]),
    gpiece('pizza_box', 2.1, 0, 2.9, [0, 0.35, 0]),
    gpiece('can_crushed_red', 0.05, 0, 2.55, [0, 1.2, 0]),
    gpiece('can_crushed_green', 2.25, 0.045, 2.85, [0, -0.6, 0]), // on the pizza box
    gpiece('magazine', -0.4, 0, 3.0, [0, -0.3, 0]),
    // war table and the artist's desk
    ...(FULL ? [gpiece('cd_stack', 1.75, 0.795, -3.25, [0, 0.2, 0])] : []),
    gpiece('game_stack', 6.25, 0.79, -5.9, [0, -0.3, 0]),
    gpiece('vhs_stack', 7.35, 0, -1.15, [0, 0.5, 0]),
    gpiece('spray_bottle', -6.3, 0, 2.4, [0, 0.8, 0]),
    // flyers taped to the brick, overlapping the way they pile up on a real wall
    gpiece('flyer_a', -4.35, 1.75, N, [0, 0, 0.04]),
    gpiece('flyer_b', -4.1, 1.85, N + 0.004 / S, [0, 0, -0.06]),
    gpiece('flyer_a', 4.7, 1.7, N, [0, 0, -0.03]),
    gpiece('flyer_b', E, 1.4, -0.9, [0, -Math.PI / 2, 0.05]),
    // and a few that came down, on the concrete
    gpiece('flyer_a', 1.9, 0.004, -1.6, flat(0.7)),
    gpiece('flyer_b', -0.6, 0.005, -2.3, flat(-0.4)),
    gpiece('flyer_b', 3.1, 0.004, 0.6, flat(2.1)),
  ]);
}

async function lateClutter() {
  const lateStart = scene.children.length;
  const grimeDone = loadBatch([GRIME]).then(grimeClutter);
  await loadBatch(PROPS_2);
  await grimeDone;
  const lt = scene.getObjectByName('lighter');
  if (lt) {
    const b = new THREE.Box3().setFromObject(lt);
    const top = b.getCenter(new THREE.Vector3()).setY(b.max.y);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(4), toneMapped: false }));
    flame.position.copy(top).add(new THREE.Vector3(0, 0.02, 0));
    flame.visible = false;
    const light = new THREE.PointLight('#ff9a3c', 0, 1.6, 2);
    light.position.copy(flame.position);
    scene.add(flame, light);
    lighter = { flame, light, on: false, obj: lt };
    item({ id: 'lighter', label: 'Lighter', kind: 'THE LOUNGE', desc: 'Hold to strike.', obj: lt, focus: 'overview' });
  }
  const at = (name: string, x: number, y: number, z: number, rotY = 0) => gprop(name, x * S, y, z * S, rotY);
  await Promise.all([
    at('spray_paint_bottles', -4.4, 0.92, 3.7, 0.2), // on the tool cart
    at('spray_paint_bottles', -7.8, 0, 0.6, 1.2),
    at('wooden_ladder', -7.9, 0, 4.4, 0.5),
    at('wooden_bucket_01', -6.9, 0, 3.9, 0.7),
    at('painted_wooden_stool', -5.0, 0, 1.6, 0.3),
    at('industrial_pipe_lamp', 1.5, 0.55, 1.85, -0.5), // on the low table
    // one encyclopedia set per worn shelf, in the gap the instanced books leave on the fourth board
    ...shelfGroup.children.map((shelf) => gprop('book_encyclopedia_set_01', SHELF_W / 2 - 0.31, SHELF_TOPS[SET_ROW], SHELF_BACK + 0.1, 0, false, shelf)),
  ]);
  scene.updateMatrixWorld(true);
  relayout(scene.children.slice(lateStart), [-1.1, 2.7, 1.0, 3.6], 0, -2.5);
  await lifePass();
  lofi(scene);
}

// ---------------- life: the stuff people leave behind (2026-12-15, "no vibe, no real life") ----------------
const tickers: ((t: number, dt: number) => void)[] = [];
function clothTexture(kind: 'kente' | 'wax' | 'flag') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  if (kind === 'kente') {
    // woven strips: gold ground, green/red/black blocks, thin warp lines
    const strip = 32;
    for (let sx = 0; sx < 256; sx += strip) {
      for (let y = 0; y < 256; y += 16) {
        const k = ((sx / strip) + (y / 16)) % 4;
        g.fillStyle = ['#c9961f', '#1f5a2c', '#9b1f1a', '#c9961f'][k];
        g.fillRect(sx, y, strip, 16);
        if (k === 1 || k === 2) {
          g.fillStyle = '#111';
          for (let i = 0; i < 4; i++) g.fillRect(sx + 4 + i * 7, y + 3, 3, 10);
        }
      }
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(sx, 0, 2, 256);
    }
  } else if (kind === 'wax') {
    // ankara-style print: indigo ground, orange and yellow concentric drops
    g.fillStyle = '#1c2a5c';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9; i++) {
      const x = (i % 3) * 86 + 43 + (Math.floor(i / 3) % 2) * 20, y = Math.floor(i / 3) * 86 + 43;
      ['#e8742a', '#f2c230', '#1c2a5c', '#e8742a', '#f4ead2'].forEach((col, r) => {
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x, y, 38 - r * 7, 30 - r * 6, 0.4, 0, 6.283);
        g.fill();
      });
    }
    g.strokeStyle = '#f2c230';
    g.lineWidth = 3;
    for (let y = 0; y < 256; y += 43) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 12) * 5);
      g.stroke();
    }
  } else {
    // the red, black and green flag
    ['#9b1f1a', '#111111', '#1f5a2c'].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(0, (i * 256) / 3, 256, 256 / 3 + 1);
    });
  }
  // wear: faded patches and grain so it reads as cloth, not a decal
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,240,220,.06)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// a sheet that sags: a plane with a few folds baked into its vertices
function cloth(w: number, h: number, tex: THREE.Texture, rep: number, folds = 0.03) {
  const geo = new THREE.PlaneGeometry(w, h, 24, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, Math.sin(x * 9 + y * 2) * folds + Math.sin(x * 23) * folds * 0.3 - Math.pow((y + h / 2) / h, 2) * folds);
  }
  geo.computeVertexNormals();
  tex.repeat.set(rep, (rep * h) / w);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.97, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}
// hang a wall prop flat against a wall: its back on the wall, facing the room (ry = facing angle)
async function onWall(name: string, x: number, y: number, z: number, ry: number) {
  const h = await gprop(name, x, y, z, ry);
  const g = h.children[0];
  if (!g) return h;
  const b = new THREE.Box3().setFromObject(g, true);
  // models face +z; lay the back on the holder origin
  g.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -b.min.z);
  return h;
}
async function lifePass() {
  const flag = clothTexture('flag'), kente = clothTexture('kente'), wax = clothTexture('wax');

  // ---- the lounge: pillows, a kente throw over the sofa back, snacks, a spare chair pulled up
  await Promise.all([
    gprop('throw_pillows_01', 0.25, 0.43, 0.5, 0.25),
    gprop('wicker_basket_02', 1.95, 0, 0.85, 0.6),
    gprop('potted_plant_04', -0.55, 0, 0.75, 1.1),
    gprop('plastic_monobloc_chair_01', 2.35, 0, -0.75, -2.1),
    ...(FULL ? [gprop('wooden_bowl_02', 0.35, 0.55, -1.0, 0), gprop('bananas', 0.35, 0.6, -1.0, 0.8), gprop('sungka_board', 1.2, 0.55, -0.95, 0.15)] : []),
    gprop('can_rusted', 2.45, 0, 0.35, 0.3),
    gprop('vintage_electric_kettle', 2.5, 0.42, -0.95, 1.9), // on the spare chair
  ]);
  const throwCloth = cloth(1.6, 0.9, kente, 2, 0.02);
  throwCloth.position.set(0.95, 0.86, 0.8);
  throwCloth.rotation.set(-1.05, 0.06, 0);
  scene.add(throwCloth);

  // ---- the scholar: a big plant in the corner (framed photos, dartboard etc. wait for the crew's own things)
  await gprop('potted_plant_02', -6.45, 0, -5.0, 0.4);
  if (FULL) await Promise.all([
    gprop('carved_wooden_elephant', -3.95, 0.79, -4.45, 2.4),
    gprop('ceramic_vase_02', -5.35, 0.79, -4.35, 0),
    gprop('standing_picture_frame_01', -4.7, 0.79, -4.55, 0.25),
    onWall('hanging_picture_frame_01', -RX + 0.02, 1.75, -2.75, Math.PI / 2),
    onWall('hanging_picture_frame_02', -RX + 0.02, 1.45, -2.1, Math.PI / 2),
    onWall('carved_wooden_plate', -RX + 0.02, 2.05, -2.05, Math.PI / 2),
    onWall('dartboard', -RX + 0.02, 1.73, -0.45, Math.PI / 2),
  ]);

  // ---- the painter: a clay pot, trash bags by the bin, a wax-print cloth pinned up as a backdrop
  await Promise.all([
    gprop('planter_pot_clay', -6.5, 0, 2.95, 0),
    gprop('trashbag', -3.45, 0, -1.95, 0.9),
    gprop('trashbag', -2.75, 0, -1.2, 2.4),
    gprop('vintage_suitcase', 2.1, 2.6, 4.95, 0.3), // up on the loft
    gprop('can_rusted', 1.2, 2.6, 4.7, 1.1),
  ]);
  if (FULL) {
    const backdrop = cloth(2.2, 1.6, wax, 2, 0.04);
    backdrop.position.set(-RX + 0.06, 2.0, 2.3);
    backdrop.rotation.y = Math.PI / 2;
    scene.add(backdrop);
  }

  // ---- the flag high on the north wall over the war table, slightly crooked
  const fl = cloth(2.1, 1.3, flag, 1, 0.035);
  fl.material.map!.repeat.set(1, 1);
  fl.position.set(-1.6, 3.9, -RZ + 0.06);
  fl.rotation.z = -0.03;
  if (FULL) scene.add(fl);

  // ---- moving day: the roll-up bay door everything came through, and the boxes nobody has opened yet
  {
    // ribbed steel curtain, 2.9 m x 3.2 m, scuffed paint, a tag on it from before we got here
    const dh = 3.2;
    const slat = pbr('corrugated_iron_02', 1, 2.4, { color: '#b3ada0', metalness: 0.3 });
    const curtain = box(dh, 2.9, 0.04, slat, 3.95, dh / 2, RZ - 0.05);
    curtain.rotation.z = Math.PI / 2; // ribs run across, the way the slats do
    const bar = box(2.92, 0.08, 0.07, new THREE.MeshStandardMaterial({ color: '#3a3936', roughness: 0.5, metalness: 0.6 }), 3.95, 0.04, RZ - 0.07, false); // bottom bar
    void bar;
    const tagM = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshStandardMaterial({ map: tagTexture(7, 'throwup'), transparent: true, alphaTest: 0.04, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    tagM.position.set(3.85, 1.05, RZ - 0.075);
    tagM.rotation.y = Math.PI;
    scene.add(tagM);
    // a caged bulkhead light over the door, the only light that end of the room had on move-in day
    const dl = new THREE.SpotLight('#ffcf94', 14, 6, 0.9, 0.8, 2);
    dl.position.set(3.95, dh + 0.7, RZ - 0.35);
    dl.target.position.set(3.95, 0.6, RZ - 0.2);
    const db = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc477').multiplyScalar(3.5), toneMapped: false }));
    db.position.set(3.95, dh + 0.62, RZ - 0.32);
    scene.add(dl, dl.target, db);
    const chan = new THREE.MeshStandardMaterial({ color: '#2a2b2a', roughness: 0.6, metalness: 0.6 });
    for (const dx of [-1.5, 1.5]) box(0.1, dh + 0.05, 0.14, chan, 3.95 + dx, (dh + 0.05) / 2, RZ - 0.07, false);
    box(3.3, 0.45, 0.5, chan, 3.95, dh + 0.25, RZ - 0.25, false); // the coil box over the door
    box(3.1, 0.02, 0.6, new THREE.MeshStandardMaterial({ color: '#6d685f', roughness: 1 }), 3.95, 0.01, RZ - 0.3, false); // worn apron
    // a hand chain to raise it
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, dh - 0.9), chan);
    chain.position.set(5.6, (dh + 0.9) / 2, RZ - 0.12);
    scene.add(chain);
  }
  {
    // stacks of moving boxes: by the door, beside the war table, in the scholar corner
    const stacks: [number, number, number, number][] = [[3.0, 4.75, 3, 0.2], [4.6, 4.55, 2, -0.3], [-2.0, -3.6, 2, 0.5], [-5.6, -3.4, 1, 0.1], [2.2, 1.9, 1, 0.9]];
    for (const [x, z, n, r] of stacks) {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const bx = await prop('cardboard_box_01', x + (i % 2) * 0.05, y, z, r + i * 0.25, i ? 0.85 : 1);
        bx.updateMatrixWorld(true);
        y = new THREE.Box3().setFromObject(bx).max.y;
      }
    }
  }

  // ---- the crew's own things (a/data/archive.json): each takes the next free spot of its kind
  try {
    const arc: Archive = await fetch(`${A}data/archive.json`).then((r) => r.json());
    const focusOf = (p: THREE.Vector3): FocusId => (p.y > 2.5 && p.z > 3 ? 'overview' : p.x < -2.5 ? (p.z < -1 ? 'scholar' : 'painter') : p.x > 2.5 ? (p.z < 0 ? 'artist' : 'athlete') : 'desk');
    for (const kind of ['posters', 'books', 'props'] as const) {
      const list = arc[kind] ?? [];
      await Promise.all(list.slice(0, SPOTS[kind].length).map(async (e, i) => {
        const g = await archivePiece(kind, e, SPOTS[kind][i], `${A}archive/`);
        if (!g) return;
        scene.add(g);
        item({ id: `arc-${kind}-${i}`, label: e.title, kind: { posters: 'ON THE WALL', books: 'ON THE SHELF', props: 'FROM THE ARCHIVE' }[kind], desc: [e.by, e.note].filter(Boolean).join(' · ') || 'From the archive.', link: e.link, obj: g, focus: focusOf(g.position) });
      }));
    }
  } catch (e) {
    console.warn('archive', e);
  }

  // ---- a slow ceiling fan over the lounge
  const fan = await gprop('ceiling_fan', 0.7, 0, 0.2, 0);
  const fb = new THREE.Box3().setFromObject(fan, true);
  fan.position.y = H - 0.02 - (fb.max.y - fan.position.y);
  tickers.push((t, dt) => (fan.rotation.y += dt * 1.6));

  // ---- practicals in other colours, so the room isn't one warm wash
  // wall lamps over the painter and the scholar desk
  for (const [x, y, z, ry] of [[-RX + 0.02, 2.6, 1.95, Math.PI / 2], [-3.0, 2.3, -RZ + 0.02, 0]] as const) {
    await onWall('industrial_wall_lamp', x, y, z, ry);
    const l = new THREE.PointLight('#ffb66b', 2.2, 3.4, 2);
    l.position.set(x + Math.sin(ry) * 0.35, y - 0.1, z + Math.cos(ry) * 0.35);
    scene.add(l);
  }
  // a red darkroom bulb in the artist's corner
  const red = new THREE.PointLight('#ff2a1a', 3.2, 3.6, 2);
  red.position.set(5.9, 2.4, -4.6);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3a22').multiplyScalar(3), toneMapped: false }));
  bulb.position.copy(red.position);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, H - 2.45), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.8 }));
  cord.position.set(5.9, (H + 2.45) / 2, -4.6);
  scene.add(red, bulb, cord);
  // signal-green LED strip under the loft edge
  const strip = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: new THREE.Color('#4B9560').multiplyScalar(3.2), toneMapped: false }));
  strip.position.set(0.1, 2.52, 3.02);
  scene.add(strip);
  for (const x of [-1.3, 1.5]) {
    const g = new THREE.PointLight('#4B9560', 1.6, 3.2, 2);
    g.position.set(x, 2.35, 2.9);
    scene.add(g);
  }
  // TV glow on the loft that flickers like something is playing
  const tv = new THREE.PointLight('#8fb4ff', 1.4, 3, 2);
  tv.position.set(1.7, 3.05, 4.0);
  scene.add(tv);
  tickers.push((t) => (tv.intensity = 1.1 + Math.sin(t * 7.3) * 0.25 + Math.sin(t * 2.1 + Math.sin(t * 13)) * 0.3));
}

// the hoop game's ball lives outside the room shrink, so it is made here, before build()
hoopG = hoopGame(scene);

// dust in the light
const dustN = lowPower ? 90 : 180;
const dustPos = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) {
  // only inside the three lamp cones (world metres), so it reads as dust in light, not snow
  const [cx, cz] = [[0.7, -1.9], [-4.9, 2.2], [5.0, 2.65]][i % 3];
  const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * 0.45;
  dustPos[i * 3] = cx + Math.cos(a) * rr;
  dustPos[i * 3 + 1] = 0.4 + Math.random() * 3;
  dustPos[i * 3 + 2] = cz + Math.sin(a) * rr;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.006, color: '#fff1d6', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(dust);

// ---------------- B: things that live in the room ----------------
function cardTexture(kind: string, title: string, body = '', w = 1024, h = 300) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#efe8d6';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(80,60,30,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  g.fillStyle = '#2f6b43';
  g.fillRect(0, 0, w, 14);
  g.fillStyle = '#2f6b43';
  g.font = 'bold 34px "Courier New", monospace';
  g.fillText(kind, 44, 74);
  g.fillStyle = '#141412';
  g.font = 'bold 84px "Helvetica Neue", Arial, sans-serif';
  g.fillText(title, 40, 164);
  g.font = '36px "Courier New", monospace';
  g.fillStyle = '#2c2924';
  let line = '', y = 232;
  for (const wd of body.split(' ')) {
    if (g.measureText(line + wd).width > w - 90) {
      g.fillText(line, 44, y);
      line = '';
      y += 48;
      if (y > h - 30) break;
    }
    line += wd + ' ';
  }
  if (y <= h - 30) g.fillText(line, 44, y);
  // tape
  g.fillStyle = 'rgba(225,214,170,0.75)';
  g.save();
  g.translate(w / 2, 6);
  g.rotate(-0.03);
  g.fillRect(-90, -14, 180, 40);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
const tagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#a39d90', emissive: '#ffffff', emissiveIntensity: 0.28, roughness: 0.95, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
tagMesh.renderOrder = 10;
let tagAspect = 0.3;
const tagLight = new THREE.SpotLight('#fff4dc', 0, 3, 0.35, 0.8, 2);
scene.add(tagMesh, tagLight, tagLight.target);
let tagFor: Item | null = null;
let tagOpen = false;
let tagAlpha = 0;
function showTag(it: Item | null, open = false) {
  if (it && (it !== tagFor || open !== tagOpen)) {
    const mat = tagMesh.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    const h = open ? 600 : 270;
    mat.map = open ? cardTexture(it.kind, it.label, it.desc + (it.link ? '  >> sanktuary.studio' : ''), 1024, h) : cardTexture(it.kind, it.label, 'click to read', 1024, h);
    mat.emissiveMap = mat.map;
    mat.needsUpdate = true;
    tagAspect = h / 1024;
  }
  tagFor = it;
  tagOpen = open;
}
// [Go to ...] labels hanging in the room where each place is, like a game's waypoint
const arrows: THREE.Mesh[] = [];
const ANCHOR: Record<string, THREE.Vector3> = {
  map: new THREE.Vector3(0.9, 4.6, 0),
  overview: new THREE.Vector3(0.6, 3.95, 5.4),
  desk: new THREE.Vector3(0.9, 2.15, -3.2),
  scholar: new THREE.Vector3(-6.2, 2.9, -4.6),
  painter: new THREE.Vector3(-6.4, 2.6, 2.4),
  artist: new THREE.Vector3(6.0, 2.4, -4.6),
  athlete: new THREE.Vector3(6.8, 2.4, 3.4),
};
for (const v of Object.values(ANCHOR)) v.set(v.x * S, v.y, v.z * S);
const labelHot = new Map<THREE.Mesh, { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; text: string; hot: boolean }>();
function drawLabel(m: THREE.Mesh, hot: boolean) {
  const L = labelHot.get(m)!;
  const g = L.canvas.getContext('2d')!;
  g.clearRect(0, 0, 1024, 128);
  g.font = '600 64px "IBM Plex Mono", "SFMono-Regular", Menlo, Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(L.text).width + 40;
  if (hot) {
    g.fillStyle = 'rgba(244,240,230,0.94)';
    g.fillRect(512 - w / 2, 18, w, 92);
  }
  g.fillStyle = hot ? '#0b0b0a' : '#f4f0e6';
  g.shadowColor = 'rgba(0,0,0,0.9)';
  g.shadowBlur = hot ? 0 : 14;
  g.fillText(L.text, 512, 66);
  L.tex.needsUpdate = true;
  L.hot = hot;
}
for (const id of ORDER) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.125), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.renderOrder = 9;
  m.userData.go = id;
  m.visible = false;
  labelHot.set(m, { canvas, tex, text: `[Go to ${FOCUS[id].label}]`, hot: false });
  drawLabel(m, false);
  arrows.push(m);
  scene.add(m);
}

// ---------------- C: scan + labels ----------------
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.96, 1, 96),
  new THREE.MeshBasicMaterial({ color: '#7df59b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.02;
scene.add(ring);
let scanT = -1;
const labelEls = new Map<Item, HTMLDivElement>();
const strip = $('c-strip');
for (let d = -360; d <= 720; d += 15) {
  const s = document.createElement('span');
  const n = ((d % 360) + 360) % 360;
  const names: Record<number, string> = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  if (names[n]) {
    s.textContent = names[n];
    s.className = 'k';
  } else if (n % 45 === 0) s.textContent = String(n);
  else s.className = 't';
  s.style.left = d * 4 + 'px';
  strip.appendChild(s);
}

// ---------------- state ----------------
let ui: UI = (localStorage.getItem('hqp-ui2') as UI) || 'b';
let here: FocusId = 'overview';
const camPos = new THREE.Vector3();
const camQuat = new THREE.Quaternion();
const baseQuat = new THREE.Quaternion();
let move: { t: number; fromP: THREE.Vector3; fromQ: THREE.Quaternion; to: FocusId } | null = null;
let lookX = 0, lookY = 0, velX = 0, velY = 0;
let hovered: Item | null = null;
let inspecting: { it: Item; clone: THREE.Object3D; rx: number; ry: number; hero?: boolean } | null = null;
let crates = 0;
let started = false;
let fade = 0;

function quatFor(id: FocusId) {
  const m = new THREE.Matrix4().lookAt(FOCUS[id].pos, FOCUS[id].look, new THREE.Vector3(0, 1, 0));
  return new THREE.Quaternion().setFromRotationMatrix(m);
}
function goTo(id: FocusId) {
  if (WALK && !mapMode) {
    // walking: places are where you stand, so a goTo just names the zone
    if (id === 'map') return enterMap();
    here = id;
    updateNav();
    return;
  }
  if (id === here && !move) return;
  closeAll();
  move = { t: 0, fromP: camPos.clone(), fromQ: camQuat.clone(), to: id };
  here = id;
  updateNav();
}
function setUI(u: UI) {
  ui = u;
  document.body.dataset.ui = u;
  localStorage.setItem('hqp-ui2', u);
  document.querySelectorAll('#pick button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.ui === u));
  closeAll();
  film.uniforms.scan.value = u === 'c' ? 1 : 0;
  updateNav();
}
function updateNav() {
  drawMenu();
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.go === here));
  ($('a-place').querySelector('b') as HTMLElement).textContent = FOCUS[here].label;
  $('c-place').textContent = '// ' + FOCUS[here].label.toUpperCase();
  // B: a [Go to] label over every other place
  arrows.forEach((m) => {
    const id = m.userData.go as FocusId;
    m.visible = FULL && ui === 'b' && id !== here && id !== 'map'; // move-in: places live in the top bar instead
    m.position.copy(ANCHOR[id]);
  });
}
const navEl = $('nav');
ORDER.forEach((id, i) => {
  const b = document.createElement('button');
  b.dataset.go = id;
  b.textContent = `${i + 1} ${FOCUS[id].label}`;
  b.onclick = () => goTo(id);
  navEl.appendChild(b);
});
document.querySelectorAll<HTMLButtonElement>('#pick button').forEach((b) => (b.onclick = () => setUI(b.dataset.ui as UI)));

// ---------------- using things ----------------
function setCircuit(c: keyof typeof power, on: boolean) {
  power[c] = on;
  // intensity, never visible: toggling a light's visibility makes every material recompile
  if (c === 'string') for (const p of stringParts) {
    p.light.intensity = on ? p.i : 0;
    p.bulb.color.copy(p.base).multiplyScalar(on ? 1 : 0.03);
  }
  if (c === 'screens') {
    for (const m of mapScreens) m.visible = on;
    if (menuMesh) menuMesh.visible = on;
    if (wallGlowRef) wallGlowRef.intensity = on ? wallGlowBase : 0;
  }
}
// a breaker: a heavy clunk with a click on top
function clunk() {
  try {
    const a = new AudioContext();
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(50, a.currentTime + 0.12);
    g.gain.setValueAtTime(0.5, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.18);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.2);
    setTimeout(() => a.close(), 400);
  } catch {
    /* no audio */
  }
}
function use(it: Item) {
  if (it.id.startsWith('breaker-')) {
    const c = it.id.slice(8) as keyof typeof power;
    setCircuit(c, !power[c]);
    const lever = it.obj.getObjectByName('lever');
    if (lever) lever.position.y = power[c] ? 0.012 : -0.012;
    clunk();
    it.label = `Breaker: ${c} · ${power[c] ? 'ON' : 'OFF'}`;
    if (here !== 'athlete') goTo('athlete');
    return;
  }
  if (it.id === 'hoop' && hoopG) {
    if (here !== 'athlete') goTo('athlete');
    if (!hoopG.active) hoopG.start();
    else {
      // release from chest height just in front of the camera
      const from = camera.position.clone().add(new THREE.Vector3(0, -0.35, -0.6).applyQuaternion(camera.quaternion));
      hoopG.shoot(from);
    }
    return;
  }
  if (it.id.startsWith('merch-') && rack) {
    // lift it off the rail, float it into the inspect view, Polaroids left, hangtag right
    const i = Number(it.id.slice(6));
    rack.pull(i);
    // inspect a loose copy at the origin (the rail one stays in the rack's own space), front to camera
    const loose = new THREE.Group();
    const body = it.obj.children.find((c) => (c as THREE.Mesh).geometry?.type === 'ExtrudeGeometry') as THREE.Mesh;
    loose.add(new THREE.Mesh(body.geometry, body.material));
    inspect({ ...it, obj: loose });
    document.body.classList.add('merch');
    $('a-inspect').hidden = true;
    return;
  }
  if (it.id.startsWith('read-') && lib) {
    const b = lib.books.find((x) => x.mesh === it.obj);
    if (b) {
      if (here !== 'scholar') goTo('scholar');
      return lib.open(b.read);
    }
  }
  if (it.id.startsWith('can-') && spray) {
    // no card over the wall: the can is in hand, the hint line says so
    spray.setCan(Number(it.id.slice(4)));
    if (here !== 'painter') goTo('painter');
    $('help').textContent = `${spray.can.name} in hand · hold on the grey bay to paint · hold still to drip`;
    return;
  }
  if (it.id === 'spray-clear') spray?.clear();
  if (it.id === 'spray-save') spray?.save();
  if (it.id === 'folders' && doss) {
    if (here !== 'desk') goTo('desk');
    return doss.index();
  }
  if (it.id === 'bag') bagVel += 0.9;
  if (it.kind === 'SECRET') markFound(it);
  if (it.id === 'crates') {
    crates++;
    $('c-crates').textContent = String(crates);
  }
  if (FOCUS[it.focus] && it.focus !== here && ui !== 'a') goTo(it.focus);
  if (ui === 'a') return HERO[it.id] ? heroInspect(it) : inspect(it);
  if (ui === 'b') {
    showTag(it, true);
    return;
  }
  // C
  $('c-ptitle').textContent = `${it.kind} // ${it.label.toUpperCase()}`;
  $('c-pdesc').textContent = it.desc;
  const l = $('c-plink') as HTMLAnchorElement;
  l.hidden = !it.link;
  if (it.link) {
    l.href = it.link;
    l.textContent = 'OPEN >';
  }
  $('c-panel').hidden = false;
  outline.selectedObjects = [it.obj];
  $('c-obj-text').textContent = it.id === 'laptop' ? 'Log in to the OS' : it.id === 'crates' ? `Ship crates to the stations (${crates}/7)` : 'Check in at the war room desk';
}
function inspect(it: Item) {
  const clone = it.obj.clone(true);
  const b = new THREE.Box3().setFromObject(it.obj);
  const size = b.getSize(new THREE.Vector3());
  const c = b.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  clone.position.sub(c);
  clone.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = m.receiveShadow = false;
  });
  // flat things (posters, tags) need a face-on start
  const wrap = new THREE.Group();
  wrap.add(clone);
  holder.add(wrap);
  const s = 0.62 / Math.max(size.x, size.y, size.z);
  holder.scale.setScalar(s);
  const camYaw = new THREE.Euler().setFromQuaternion(camQuat, 'YXZ').y;
  wrap.rotation.y = -camYaw;
  if (it.id.startsWith('poster') || it.id === 'tag') wrap.rotation.y = -Math.PI / 2;
  if (it.id === 'screens') wrap.rotation.y = 0;
  holder.position.set(0.22, 0.02, 0);
  if (it.id.startsWith('merch-')) {
    // garments: front to camera, centred between the Polaroids and the hangtag
    wrap.rotation.y = 0;
    holder.position.set(0, 0.02, 0);
  }
  inspectScene.add(holder);
  inspecting = { it, clone: holder, rx: it.id.startsWith('merch-') ? 0.05 : 0.15, ry: 0 };
  bokeh.enabled = true;
  document.body.classList.add('inspecting');
  ($('a-kind') as HTMLElement).textContent = it.kind;
  $('a-title').textContent = it.label;
  $('a-desc').textContent = it.desc;
  const l = $('a-link') as HTMLAnchorElement;
  l.hidden = !it.link;
  if (it.link) {
    l.href = it.link;
    l.textContent = 'Open in the OS';
  }
  $('a-inspect').hidden = false;
  $('a-prompt').classList.remove('show');
}
function closeAll() {
  rack?.putBack();
  document.body.classList.remove('merch');
  if (inspecting) {
    inspectScene.remove(inspecting.clone);
    inspecting = null;
  }
  bokeh.enabled = false;
  heroKeys.hidden = true;
  document.body.classList.remove('inspecting', 'hero');
  $('a-inspect').hidden = true;
  $('c-panel').hidden = true;
  outline.selectedObjects = [];
  showTag(null);
}
$('c-close').onclick = closeAll;

// ---------------- input ----------------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2(9, 9);
let drag: { x: number; y: number; moved: number } | null = null;
const sprayHit = () => {
  if (!spray || here !== 'painter' || inspecting || doss?.open) return null;
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(spray.mesh)[0]?.uv ?? null;
};
function strike() {
  // flint wheel: a burst of clicks
  try {
    const a = new AudioContext();
    const n = Math.floor(a.sampleRate * 0.09), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (i % 400 < 30 ? 1 : 0.15) * (1 - i / n);
    const src = a.createBufferSource();
    src.buffer = b;
    src.connect(a.destination);
    src.start();
    setTimeout(() => a.close(), 300);
  } catch {
    /* no audio */
  }
}
canvas.addEventListener('pointerdown', (e) => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (lighter && !inspecting && !doss?.open) {
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(lighter.obj, true).length) {
      lighter.on = true;
      strike();
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
  const uv = sprayHit();
  if (uv) {
    // painting, not looking around
    spraying = true;
    sprayT = performance.now();
    spray!.spray(uv, 0);
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (e) => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (spraying) {
    const uv = sprayHit();
    const now = performance.now();
    if (uv) spray!.spray(uv, (now - sprayT) / 1000);
    sprayT = now;
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (inspecting) {
    inspecting.ry += dx * 0.01;
    inspecting.rx += dy * 0.01;
    return;
  }
  if (WALK && !mapMode) {
    walker.yaw -= dx * 0.0042;
    walker.pitch = THREE.MathUtils.clamp(walker.pitch - dy * 0.0042, -1.25, 1.2);
    walker.target = null;
    return;
  }
  velX = -dx * 0.0022;
  velY = -dy * 0.0022;
});
canvas.addEventListener('pointerup', (e) => {
  canvas.style.cursor = '';
  if (lighter?.on) {
    lighter.on = false;
    return;
  }
  if (spraying) {
    spraying = false;
    spray!.stop();
    return;
  }
  const wasClick = drag && drag.moved < 6;
  drag = null;
  if (!wasClick || inspecting) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (doss?.open || lib?.isOpen) return;
  const hit = pick();
  if (hit?.wall) {
    if (here !== 'desk') goTo('desk');
    stWall!.click(hit.wall);
    return;
  }
  if (hit?.go) return goTo(hit.go);
  if (WALK && mapMode) return exitMap();
  if (WALK && hit?.item) {
    // too far to reach: walk over, then use it
    const d = Math.hypot(hit.item.at.x - walker.pos.x, hit.item.at.z - walker.pos.z);
    if (d > 2.6 && Math.abs(hit.item.at.y - (walker.pos.y + 1)) < 2.2) {
      walker.target = hit.item.at.clone().setY(walker.pos.y);
      walker.then = hit.item;
      return;
    }
  }
  if (hit?.item) use(hit.item);
  else if (WALK) {
    closeAll();
    walkToClick();
  } else closeAll();
});
addEventListener('keyup', (e) => walker.keys.delete(e.code));
addEventListener('blur', () => walker.keys.clear());
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape') return lib?.close() || doss?.close() || closeAll();
  if (WALK) {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (WALK_KEYS.has(e.code)) {
      walker.keys.add(e.code);
      walker.target = null;
      e.preventDefault();
      if (mapMode) exitMap();
      return;
    }
    if (k === 'm') return mapMode ? exitMap() : enterMap();
    if (k === 'e' && hovered) return use(hovered);
    return;
  }
  if (/^[1-6]$/.test(k)) return goTo(ORDER[Number(k) - 1]);
  if (k === 'e' && hovered) return use(hovered);
  if (k === 'q' && ui === 'c') scanT = 0;
  if (k === 'a' && e.shiftKey) setUI('a');
});
function pick(): { item?: Item; go?: FocusId; wall?: THREE.Vector2 } | null {
  if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return null; // pointer not over the room yet
  ray.setFromCamera(ndc, camera);
  // props with a proxy are tested against that box alone, never their full geometry
  const proxies: THREE.Object3D[] = [];
  const targets: THREE.Object3D[] = [];
  for (const i of items) (i.proxy ? proxies : targets).push(i.proxy ?? i.obj);
  if (ui === 'b') targets.push(...arrows.filter((a) => a.visible));
  if (menuMesh) targets.push(menuMesh);
  targets.push(...mapScreens);
  const spine = lib ? ray.intersectObjects(lib.books.map((b) => b.mesh), false)[0] : undefined;
  if (spine && spine.distance < 14 && itemOf.has(spine.object)) {
    stWall?.hover(null);
    return { item: itemOf.get(spine.object)! };
  }
  const hits = [...ray.intersectObjects(targets, true), ...ray.intersectObjects(proxies, true)].sort((a, b) => a.distance - b.distance);
  let row = -1;
  let out: { item?: Item; go?: FocusId; wall?: THREE.Vector2 } | null = null;
  let wallUv: THREE.Vector2 | null = null;
  for (const h of hits) {
    if (mapScreens.includes(h.object as THREE.Mesh)) {
      // the station wall takes its own clicks: a node, an operative, an event
      if (h.uv && stWall?.hover(h.uv)) {
        wallUv = h.uv;
        out = { wall: h.uv };
        break;
      }
      continue;
    }
    if (h.object === menuMesh) {
      row = h.uv ? menuRow(h.uv) : -1;
      if (row >= 0) out = { go: ORDER[row] };
      break;
    }
    if (h.distance > 14) break;
    if (h.object.userData.go) {
      out = { go: h.object.userData.go };
      break;
    }
    let o: THREE.Object3D | null = h.object;
    while (o && !itemOf.has(o)) o = o.parent;
    if (o) {
      out = { item: itemOf.get(o)! };
      break;
    }
  }
  if (!wallUv) stWall?.hover(null);
  if (row !== menuHover) {
    menuHover = row;
    drawMenu();
  }
  return out;
}

// ---------------- loop ----------------
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
function project(v: THREE.Vector3) {
  tmp.copy(v).project(camera);
  return { x: ((tmp.x + 1) / 2) * innerWidth, y: ((1 - tmp.y) / 2) * innerHeight, on: tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 };
}
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  for (const f of tickers) f(t, dt);

  // camera
  if (WALK && !mapMode) walkStep(dt, t);
  else {
  if (move) {
    move.t += dt / 1.9;
    const k = Math.min(move.t, 1);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const to = FOCUS[move.to];
    camPos.lerpVectors(move.fromP, to.pos, e);
    camPos.y += Math.sin(e * Math.PI) * 0.08 + Math.sin(e * Math.PI * 6) * 0.012 * Math.sin(e * Math.PI); // a few steps
    baseQuat.slerpQuaternions(move.fromQ, quatFor(move.to), e);
    lookX *= 0.9;
    lookY *= 0.9;
    if (k >= 1) move = null;
  } else {
    if (!drag) {
      velX *= 0.88;
      velY *= 0.88;
    }
    lookX = THREE.MathUtils.clamp(lookX + velX, -0.75, 0.75);
    lookY = THREE.MathUtils.clamp(lookY + velY, -0.42, 0.42);
    if (drag) {
      velX = 0;
      velY = 0;
    }
  }
  eul.setFromQuaternion(baseQuat, 'YXZ');
  eul.y += lookX + Math.sin(t * 0.31) * 0.006;
  eul.x += lookY + Math.sin(t * 0.53) * 0.004;
  camQuat.setFromEuler(eul);
  }
  camera.position.copy(camPos).add(tmp.set(0, Math.sin(t * 1.1) * 0.006, 0));
  // above the roof: slice the building at the cut height
  const cut = camera.position.y > H + 0.3;
  clipPlane.constant = cut ? CUT : 1000;
  if (cutCaps) cutCaps.visible = cut;
  mapFill.intensity += ((cut ? 1.6 : 0) - mapFill.intensity) * 0.08;
  camera.quaternion.copy(camQuat);

  // lamps
  for (const l of lamps) {
    let k = 1;
    if (l.flicker) {
      const n = Math.sin(t * 23) * Math.sin(t * 7.3) * Math.sin(t * 1.7);
      k = n > 0.55 ? 0.08 : n > 0.4 ? 0.6 : 1;
    }
    if (!power.lamps) k = 0;
    l.light.intensity = l.base * k;
    l.bulb.color.setRGB(4 * k, 3.3 * k, 2.4 * k);
    // the light beam fades out when you stand inside it
    const dx = camera.position.x - l.cone.position.x, dz = camera.position.z - l.cone.position.z;
    const inside = THREE.MathUtils.smoothstep(Math.hypot(dx, dz), 1.6, 3.4);
    (l.cone.material as THREE.ShaderMaterial).uniforms.k.value = k * inside;
  }
  stWall?.tick();
  spray?.tick(dt);
  rack?.tick(dt);
  hoopG?.tick(dt, t);
  if (lighter) {
    lighter.flame.visible = lighter.on;
    lighter.light.intensity = lighter.on ? 0.35 + Math.sin(t * 37) * 0.06 + Math.sin(t * 11) * 0.05 : 0;
    if (lighter.on) lighter.flame.scale.set(1, 1 + Math.sin(t * 29) * 0.12, 1);
  }
  rack?.hover(hovered?.id.startsWith('merch-') ? Number(hovered.id.slice(6)) : -1);
  lib?.hover(hovered?.id.startsWith('read-') ? lib.books.find((b) => b.mesh === hovered!.obj)?.read ?? null : null, dt);
  // holding still keeps the can going: stamp in place so drips can build
  if (spraying) {
    const uv = sprayHit();
    if (uv) spray!.spray(uv, dt);
  }
  // dust drifts
  const p = dustGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dustN; i++) {
    let y = p.getY(i) + dt * 0.02;
    if (y > 3.4) y = 0.4;
    p.setXYZ(i, p.getX(i) + Math.sin(t * 0.2 + i) * dt * 0.02, y, p.getZ(i));
  }
  p.needsUpdate = true;

  // hover
  const prev = hovered;
  hovered = null;
  let hotGo: FocusId | null = null;
  if (!move && !inspecting && !drag && started && !doss?.open && !lib?.isOpen) {
    const h = pick();
    hovered = h?.item ?? null;
    hotGo = h?.go ?? null;
    canvas.classList.toggle('hot', !!h);
  }
  // A: prompt next to the thing
  const prompt = $('a-prompt');
  if (ui === 'a' && hovered) {
    const s = project(hovered.at);
    prompt.style.transform = `translate(${s.x + 18}px, ${s.y - 13}px)`;
    (prompt.querySelector('span') as HTMLElement).textContent = hovered.label;
    prompt.classList.add('show');
  } else prompt.classList.remove('show');
  $('dot').style.transform = hovered && ui === 'a' ? 'scale(2.2)' : '';
  // B: paper tag pinned near the thing
  if (ui === 'b') {
    for (const m of arrows) {
      if (!m.visible) continue;
      m.quaternion.copy(camera.quaternion);
      const dist = m.position.distanceTo(camera.position);
      const sc = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 2 * 0.36 * (camera.aspect < 1 ? 1.8 : 1);
      m.scale.setScalar(sc);
      (m.material as THREE.MeshBasicMaterial).opacity = move || inspecting || tagOpen ? 0 : 1;
      const hot = hotGo === m.userData.go;
      if (labelHot.get(m)!.hot !== hot) drawLabel(m, hot);
    }
    if (!tagOpen) showTag(hovered);
    const want = tagFor ? 1 : 0;
    tagAlpha += (want - tagAlpha) * Math.min(1, dt * 8);
    (tagMesh.material as THREE.MeshStandardMaterial).opacity = tagAlpha;
    tagMesh.visible = tagAlpha > 0.01;
    tagLight.intensity = tagAlpha * 1.2;
    if (tagFor) {
      // held up in front of you, near the thing on screen, always readable and never off-screen
      const d = 1.2;
      const halfH = d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const halfW = halfH * camera.aspect;
      const w = 2 * halfW * (tagOpen ? 0.4 : 0.24) * (camera.aspect < 1 ? 2 : 1);
      const h = w * tagAspect;
      const ndc = tmp.copy(tagFor.at).project(camera);
      let x = tagOpen ? 0 : ndc.x * halfW;
      let y = tagOpen ? -0.08 * halfH : ndc.y * halfH + h * 0.5 + 0.06;
      const mx = halfW * 0.94 - w / 2, my = halfH * 0.86 - h / 2;
      x = THREE.MathUtils.clamp(x, -mx, mx);
      y = THREE.MathUtils.clamp(y, -my, Math.max(-my, my - 0.04));
      tagMesh.position.set(x, y, -d).applyMatrix4(camera.matrixWorld);
      tagMesh.quaternion.copy(camera.quaternion);
      tagMesh.scale.set(w, h, 1);
      tagMesh.rotateZ(Math.sin(t * 1.3) * 0.01);
      const toCam = new THREE.Vector3().subVectors(camera.position, tagMesh.position).normalize();
      tagLight.position.copy(tagMesh.position).add(new THREE.Vector3(0, 0.9, 0)).addScaledVector(toCam, 0.6);
      tagLight.target.position.copy(tagMesh.position);
    }
  } else {
    tagMesh.visible = false;
    tagLight.intensity = 0;
  }
  // C: outline, brackets, labels, compass
  const br = $('c-brackets');
  if (ui === 'c') {
    if ($('c-panel').hidden) outline.selectedObjects = scanT >= 0 ? items.map((i) => i.obj) : hovered ? [hovered.obj] : [];
    if (hovered && hovered !== prev) {
      const b = new THREE.Box3().setFromObject(hovered.obj);
      br.dataset.min = JSON.stringify([b.min.toArray(), b.max.toArray()]);
    }
    if (hovered && br.dataset.min) {
      const [mn, mx] = JSON.parse(br.dataset.min);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) {
        const s = project(new THREE.Vector3(i & 1 ? mx[0] : mn[0], i & 2 ? mx[1] : mn[1], i & 4 ? mx[2] : mn[2]));
        x0 = Math.min(x0, s.x);
        y0 = Math.min(y0, s.y);
        x1 = Math.max(x1, s.x);
        y1 = Math.max(y1, s.y);
      }
      br.style.left = x0 - 8 + 'px';
      br.style.top = y0 - 8 + 'px';
      br.style.width = x1 - x0 + 16 + 'px';
      br.style.height = y1 - y0 + 16 + 'px';
      $('c-tag').innerHTML = `${hovered.label.toUpperCase()}<small>${hovered.kind} · ${camera.position.distanceTo(hovered.at).toFixed(1)}m</small>`;
      br.classList.add('show');
    } else br.classList.remove('show');
    // scan pulse
    if (scanT >= 0) {
      scanT += dt;
      const r = scanT * 9;
      ring.scale.setScalar(Math.max(r, 0.01));
      ring.position.x = camera.position.x;
      ring.position.z = camera.position.z;
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - scanT / 1.4) * 0.9;
      for (const it of items) {
        let el = labelEls.get(it);
        if (!el) {
          el = document.createElement('div');
          $('c-labels').appendChild(el);
          labelEls.set(it, el);
        }
        const d = camera.position.distanceTo(it.at);
        const s = project(it.at);
        el.textContent = `${it.label.toUpperCase()}  ${d.toFixed(1)}m`;
        el.style.transform = `translate(${s.x}px, ${s.y}px)`;
        el.style.opacity = s.on && r > d ? String(Math.min(1, (4 - scanT) * 1.5)) : '0';
      }
      if (scanT > 4) {
        scanT = -1;
        labelEls.forEach((el) => (el.style.opacity = '0'));
      }
    }
    eul.setFromQuaternion(camQuat, 'YXZ');
    const heading = ((-eul.y * 180) / Math.PI + 360) % 360; // 0 = north (-z)
    strip.style.left = 210 - heading * 4 + 'px';
  } else br.classList.remove('show');

  // A: inspect
  if (inspecting) {
    const h = inspecting.clone;
    h.rotation.set(inspecting.rx, inspecting.ry + (drag ? 0 : t * 0.0), 0);
    if (inspecting.hero) {
      // rises out of the dark into the foreground, then turns on its own axis
      h.position.y += (0.04 + Math.sin(t * 1.4) * 0.008 - h.position.y) * Math.min(1, dt * 5);
      if (!drag) inspecting.ry += dt * 0.9;
    } else {
      h.position.y = 0.02 + Math.sin(t * 1.4) * 0.006;
      if (!drag) inspecting.ry += dt * 0.12;
    }
  }
  film.uniforms.dim.value += ((inspecting ? 1 : 0) - film.uniforms.dim.value) * Math.min(1, dt * 6);
  film.uniforms.time.value = t;
  grime.uniforms.time.value = t;
  living(t, dt);
  for (const m of staticMats) m.uniforms.time.value = t;
  if (bagSwing) {
    bagVel += (-bagAng * 9 - bagVel * 0.6) * dt;
    bagAng += bagVel * dt;
    bagSwing.rotation.x = bagAng + Math.sin(t * 0.7) * 0.01;
  }
  if (staticGlow) staticGlow.intensity = 2.6 + Math.sin(t * 31) * 0.3 + Math.sin(t * 7.3) * 0.4;
  if (neon) {
    // the word buzzes and drops out now and then, the S holds
    const drop = Math.sin(t * 0.9) > 0.985 || (Math.sin(t * 13.1) > 0.97 && Math.sin(t * 0.37) > 0.6);
    neon.word.opacity = !power.neon ? 0 : drop ? 0.15 : 1;
    neon.light.intensity = power.neon ? 6 + Math.sin(t * 50) * 0.25 - (drop ? 1.5 : 0) : 0;
    neon.mat.visible = power.neon;
  }
  if (started) fade = Math.min(1, fade + dt * 0.6);
  film.uniforms.fade.value = fade;

  composer.render();
  if (inspecting) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(inspectScene, inspectCam);
    renderer.autoClear = true;
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = inspectCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  inspectCam.updateProjectionMatrix();
  renderer.setPixelRatio(renderScale());
  composer.setPixelRatio(renderScale());
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// ---------------- sound: room tone, mains hum, the neon's buzz ----------------
let audio: { ctx: AudioContext; master: GainNode } | null = null;
function startSound() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 3);
  master.connect(ctx.destination);
  // brown noise through a low pass = the building breathing
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.2;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 380;
  const ng = ctx.createGain();
  ng.gain.value = 0.11;
  noise.connect(lp).connect(ng).connect(master);
  noise.start();
  // mains hum
  for (const [f, v] of [[60, 0.02], [120, 0.008], [180, 0.003]]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = v;
    o.connect(g).connect(master);
    o.start();
  }
  // neon buzz, thin and off to the right
  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.value = 120;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400;
  bp.Q.value = 6;
  const bg = ctx.createGain();
  bg.gain.value = 0.006;
  const pan = new StereoPannerNode(ctx, { pan: 0.6 });
  saw.connect(bp).connect(bg).connect(pan).connect(master);
  saw.start();
  audio = { ctx, master };
  const btn = $('sound');
  btn.hidden = false;
  btn.onclick = () => {
    const on = btn.classList.toggle('off');
    master.gain.setTargetAtTime(on ? 0 : 0.9, ctx.currentTime, 0.2);
    btn.textContent = on ? 'SOUND OFF' : 'SOUND ON';
  };
}
void audio;

// ---------------- PS2 lens, part 3: everything is a photo ----------------
// Code-built props were flat colours, which is what made the room read as a 3D render. Every untextured
// standard material now multiplies in a real photo (rusted steel for metals, plaster for the rest), mapped
// triplanar in world space so nothing needs UVs. Every photo texture is sampled nearest, like a console.
const gritTex = (set: string) => {
  const t = texLoader.load(`${A}tex/${set}/Diffuse.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
};
const GRIT = {
  // Poly Haven, downloaded straight into the repo (2026-12-15). mean = average linear luminance of the photo
  metal: { tex: gritTex('rusty_painted_metal'), mean: 0.069, scale: 1.2, amt: 0.85 },
  matte: { tex: gritTex('painted_plaster_wall'), mean: 0.374, scale: 0.8, amt: 0.9 },
};
const noop = THREE.Material.prototype.onBeforeCompile;
function lofi(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
      if (!m || m.userData.lofi) continue;
      m.userData.lofi = true;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap'] as const) {
        const t = (m as unknown as Record<string, THREE.Texture | null>)[k];
        if (t && !(t as THREE.CanvasTexture).isCanvasTexture) {
          t.magFilter = THREE.NearestFilter;
          t.anisotropy = 1;
          t.needsUpdate = true;
        }
      }
      if (!m.isMeshStandardMaterial || m.map || m.transparent || m.onBeforeCompile !== noop) continue;
      const g = m.metalness > 0.45 ? GRIT.metal : GRIT.matte;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uGrit = { value: g.tex };
        sh.uniforms.uGritMean = { value: g.mean };
        sh.uniforms.uGritS = { value: g.scale };
        sh.uniforms.uGritAmt = { value: g.amt };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.)).xyz; vGN = normalize(mat3(modelMatrix) * objectNormal);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uGrit; uniform float uGritMean; uniform float uGritS, uGritAmt; varying vec3 vGP; varying vec3 vGN;')
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            vec3 bw = pow(abs(vGN), vec3(4.)); bw /= bw.x + bw.y + bw.z + 1e-4;
            vec3 gp = vGP * uGritS;
            vec3 gc = texture2D(uGrit, gp.zy).rgb * bw.x + texture2D(uGrit, gp.xz).rgb * bw.y + texture2D(uGrit, gp.xy).rgb * bw.z;
            float gL = dot(gc, vec3(.2126, .7152, .0722));
            vec3 gCh = gc / max(gL, 1e-3);
            diffuseColor.rgb *= mix(vec3(1.), clamp(gL / uGritMean, 0., 2.4) * mix(vec3(1.), gCh, .2), uGritAmt);`,
          );
      };
      m.customProgramCacheKey = () => 'lofi' + (g === GRIT.metal ? 'm' : 'p');
      m.needsUpdate = true;
    }
  });
}

// ---------------- walking (2026-12-16 Brahima: walk the room, click to interact, take the stair to the loft) ----------------
const WALK = !FULL;
let mapMode = false;
if (WALK) {
  document.body.classList.add('walk');
  $('help').textContent = 'WASD to walk · drag to look · click to use · M map';
}
const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const EYE = 1.62, RAD = 0.3;
// the stair runs up the south wall from x -5.4 to the loft edge; see building.ts
const STAIR = { x0: -5.4, x1: LOFT.x0, z0: RZ - 0.92, z1: RZ - 0.04 };
const stairH = (x: number) => THREE.MathUtils.clamp((x - STAIR.x0) / (STAIR.x1 - STAIR.x0), 0, 1) * LOFT.y;
const walker = {
  pos: new THREE.Vector3(3.4, 0, 3.7), // just inside the bay door, looking at the board
  yaw: 0.55,
  pitch: -0.05,
  level: 'ground' as 'ground' | 'stair' | 'loft',
  keys: new Set<string>(),
  target: null as THREE.Vector3 | null,
  then: null as Item | null,
  bob: 0,
  blend: 1, // 0..1 fly-in from wherever the camera was
  fromP: new THREE.Vector3(),
  fromQ: new THREE.Quaternion(),
};
type Box2 = [number, number, number, number]; // x0 z0 x1 z1
let ground: Box2[] = [], loftBoxes: Box2[] = [];
function buildColliders() {
  ground = [];
  loftBoxes = [];
  scene.updateMatrixWorld(true);
  const b = new THREE.Box3(), sz = new THREE.Vector3(), c = new THREE.Vector3();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m.material as THREE.Material).transparent && (m.material as THREE.Material).opacity < 0.05) return;
    for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    b.getSize(sz);
    b.getCenter(c);
    if (sz.x > 5 || sz.z > 5 || (sz.x < 0.14 && sz.z < 0.14)) return; // walls and floors are the bounds; walk through cans
    const box: Box2 = [b.min.x, b.min.z, b.max.x, b.max.z];
    if (b.min.y < 1.5 && b.max.y > 0.22) {
      if (c.x > STAIR.x0 - 0.05 && c.x < STAIR.x1 + 0.05 && c.z > STAIR.z0 - 0.1) return; // treads, stringers, rail
      ground.push(box);
    } else if (b.min.y > 2.5 && b.min.y < 3.6 && b.max.y > 2.85 && c.x > LOFT.x0 && c.z > LOFT.z0 + 0.1) loftBoxes.push(box);
  });
}
function pushOut(p: THREE.Vector3, boxes: Box2[], r: number) {
  for (let pass = 0; pass < 2; pass++)
    for (const [x0, z0, x1, z1] of boxes) {
      const nx = THREE.MathUtils.clamp(p.x, x0, x1), nz = THREE.MathUtils.clamp(p.z, z0, z1);
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), k = (r - d) / d;
        p.x += dx * k;
        p.z += dz * k;
      } else {
        // centre inside the box: leave by the nearest side
        const opts = [p.x - x0 + r, x1 - p.x + r, p.z - z0 + r, z1 - p.z + r];
        const i = opts.indexOf(Math.min(...opts));
        if (i === 0) p.x = x0 - r;
        else if (i === 1) p.x = x1 + r;
        else if (i === 2) p.z = z0 - r;
        else p.z = z1 + r;
      }
    }
}
const inStair = (x: number, z: number) => x > STAIR.x0 && x < STAIR.x1 + 0.05 && z > STAIR.z0 && z < STAIR.z1;
function walkStep(dt: number, t: number) {
  const w = walker, k = w.keys;
  const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
  const sd = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
  const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
  w.yaw += turn * dt * 1.9;
  const speed = k.has('ShiftLeft') || k.has('ShiftRight') ? 3.6 : 2.0;
  const fwd = tmp.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
  const mv = new THREE.Vector3();
  if (f || sd) mv.set(fwd.x * f - fwd.z * sd, 0, fwd.z * f + fwd.x * sd).normalize().multiplyScalar(speed * dt);
  else if (w.target) {
    const d = new THREE.Vector3(w.target.x - w.pos.x, 0, w.target.z - w.pos.z);
    const reach = w.then ? 2.0 : 0.08;
    if (d.length() <= reach) {
      w.target = null;
      const it = w.then;
      w.then = null;
      if (it) use(it);
    } else {
      mv.copy(d).normalize().multiplyScalar(Math.min(d.length(), speed * dt));
      // turn to face where we're going
      const want = Math.atan2(-d.x, -d.z);
      let dy = want - w.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      w.yaw += dy * Math.min(1, dt * 4);
    }
  }
  const moving = mv.lengthSq() > 0;
  if (moving) {
    const prev = w.pos.clone();
    const p = w.pos.add(mv);
    if (w.level === 'ground') {
      pushOut(p, ground, RAD);
      p.x = THREE.MathUtils.clamp(p.x, -RX + 0.35, RX - 0.35);
      p.z = THREE.MathUtils.clamp(p.z, -RZ + 0.35, RZ - 0.35);
      if (inStair(p.x, p.z)) {
        if (p.x < STAIR.x0 + 0.6) w.level = 'stair'; // stepping onto the bottom treads
        else p.copy(prev); // walked into the side of the stair
      }
    }
    if (w.level === 'stair') {
      p.z = THREE.MathUtils.clamp(p.z, STAIR.z0 + 0.22, STAIR.z1 - 0.22);
      if (p.x < STAIR.x0 - 0.02) w.level = 'ground';
      else if (p.x > STAIR.x1) w.level = 'loft';
    }
    if (w.level === 'loft') {
      pushOut(p, loftBoxes, RAD);
      if (p.x < LOFT.x0 + 0.05 && p.z > STAIR.z0 + 0.1) w.level = 'stair';
      else {
        p.x = THREE.MathUtils.clamp(p.x, LOFT.x0 + 0.25, LOFT.x1 - 0.3);
        p.z = THREE.MathUtils.clamp(p.z, LOFT.z0 + 0.3, RZ - 0.3);
      }
    }
    if (w.pos.distanceToSquared(prev) < 1e-7 && w.target) w.target = null; // blocked
    w.bob += mv.length() * 5.2;
  }
  const floorY = w.level === 'ground' ? 0 : w.level === 'loft' ? LOFT.y : stairH(w.pos.x);
  w.pos.y += (floorY - w.pos.y) * Math.min(1, dt * 14);
  const eye = new THREE.Vector3(w.pos.x, w.pos.y + EYE + Math.sin(w.bob) * 0.025, w.pos.z);
  eul.set(w.pitch + Math.sin(t * 0.53) * 0.003, w.yaw + Math.sin(t * 0.31) * 0.004, 0, 'YXZ');
  const q = new THREE.Quaternion().setFromEuler(eul);
  if (w.blend < 1) {
    w.blend = Math.min(1, w.blend + dt / 1.8);
    const e = w.blend < 0.5 ? 4 * w.blend ** 3 : 1 - Math.pow(-2 * w.blend + 2, 3) / 2;
    camPos.lerpVectors(w.fromP, eye, e);
    camQuat.slerpQuaternions(w.fromQ, q, e);
  } else {
    camPos.copy(eye);
    camQuat.copy(q);
  }
  baseQuat.copy(camQuat);
  // the zone you're standing in is "here" (the spray bay, the hoop, the board use it)
  const z = zoneAt(w.pos);
  if (z !== here) {
    here = z;
    updateNav();
  }
}
function zoneAt(p: THREE.Vector3): FocusId {
  if (p.y > 1.2) return 'overview';
  if (p.x < -2.4) return p.z < -1.2 ? 'scholar' : 'painter';
  if (p.x > 2.4) return p.z < 0.4 ? 'artist' : 'athlete';
  return 'desk';
}
function walkToClick() {
  ray.setFromCamera(ndc, camera);
  const y = walker.level === 'loft' ? LOFT.y : 0;
  const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
  if (!hit || hit.distanceTo(camera.position) > 16) return;
  walker.target = hit;
  walker.then = null;
}
function enterMap() {
  mapMode = true;
  document.body.classList.add('mapview');
  move = null;
  here = 'desk';
  goTo('map');
}
function exitMap() {
  mapMode = false;
  document.body.classList.remove('mapview');
  move = null;
  walker.fromP.copy(camPos);
  walker.fromQ.copy(camQuat);
  walker.blend = 0;
  lookX = lookY = 0;
}

// ---------------- go ----------------
camPos.copy(FOCUS.map.pos).add(new THREE.Vector3(1.2, 2, 3));
baseQuat.copy(quatFor('map'));
camQuat.copy(baseQuat);
setUI(ui);
build()
  .then(async () => {
    const hash = location.hash.slice(1) as FocusId;
    if (WALK) {
      mapMode = true;
      here = 'desk';
      goTo('map');
      buildColliders();
    } else goTo(FOCUS[hash] ? hash : 'map');
    if (/[?&]ui=([abc])/.test(location.search)) setUI(location.search.match(/ui=([abc])/)![1] as UI);
    // compile every shader now, so the first move between viewpoints does not hitch
    lofi(scene);
    $('load-pct').textContent = 'WARMING UP';
    await renderer.compileAsync(scene, camera);
    let late: Promise<void> | null = null;
    const enter = () => {
      started = true;
      if (!navigator.webdriver) startSound();
      $('load').style.opacity = '0';
      setTimeout(() => $('load').remove(), 1300);
      late ??= lateClutter().catch((e) => console.warn('late props', e)).then(() => { if (WALK) buildColliders(); });
      if (WALK) exitMap();
    };
    if (navigator.webdriver) return enter();
    $('load-pct').innerHTML = 'CLICK TO ENTER<small>sound on</small>';
    $('load').classList.add('ready');
    $('load').addEventListener('click', enter, { once: true });
  })
  .catch((e) => {
    $('load-pct').textContent = 'COULD NOT LOAD: ' + e;
    console.error(e);
  });
requestAnimationFrame(frame);
function jump(id: FocusId) {
  closeAll();
  move = null;
  here = id;
  camPos.copy(FOCUS[id].pos);
  baseQuat.copy(quatFor(id));
  updateNav();
}
(window as unknown as { hqp: unknown }).hqp = { lighter: (on: boolean) => lighter && (lighter.on = on), paint: (pts: [number, number][]) => { for (const [u, v] of pts) spray?.spray(new THREE.Vector2(u, v), 0.05); spray?.stop(); }, station: (id: string) => stWall?.open(id), artist: (id: string) => doss?.artist(id), venue: (id: string) => doss?.venue(id), goTo, jump, setUI, use: (id: string) => use(items.find((i) => i.id === id)!), items, look: (x: number, y: number) => ((lookX = x), (lookY = y)), walk: (x: number, z: number, yaw = 0, pitch = 0, level: 'ground' | 'stair' | 'loft' = 'ground') => { if (mapMode) exitMap(); walker.pos.set(x, level === 'loft' ? LOFT.y : 0, z); walker.level = level; walker.yaw = yaw; walker.pitch = pitch; walker.blend = 1; walker.target = null; }, keys: walker.keys, walker, colliders: () => ground.length, map: () => (mapMode ? exitMap() : enterMap()), scan: () => (scanT = 0), hover: (x: number, y: number) => ndc.set(x, y), hoverItem: (id: string) => { const v = items.find((i) => i.id === id)!.at.clone().project(camera); ndc.set(v.x, v.y); }, ...(import.meta.env.DEV ? { scene, FOCUS, camera } : {}) };
