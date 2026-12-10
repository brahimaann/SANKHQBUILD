// Sanktuary HQ: game UI prototypes.
// One real-time corner of the warehouse (the war room), lit like a game, with three UI styles on top:
//   A Cinematic: minimal HUD, contextual prompts, pick things up and turn them in your hands
//   B In-world:  no HUD at all, info lives on tags, screens and floor markings in the room
//   C Tactical:  outlines, target brackets, objective tracker, compass, scan pulse
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

type UI = 'a' | 'b' | 'c';
const $ = (id: string) => document.getElementById(id)!;
const A = './a/';
const lowPower = matchMedia('(pointer: coarse)').matches;

// ---------------- renderer + post ----------------
const canvas = $('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.2;
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050505');
scene.fog = new THREE.FogExp2('#0a0908', 0.05);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.16;

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 80);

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
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.82);
composer.addPass(bloom);
const film = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, dim: { value: 0 }, scan: { value: 0 }, fade: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, dim, scan, fade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - .5; float r = length(c);
      vec2 off = c * r * .0035;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      col *= mix(1., smoothstep(.85, .2, r), .55 + dim * .35);
      col *= 1. - dim * .55;
      col += (h(vUv * 900. + time) - .5) * .022;
      col *= 1. - scan * .07 * step(.5, fract(vUv.y * 240.));
      gl_FragColor = vec4(col * fade, 1.);
    }`,
});
composer.addPass(film);
composer.addPass(new OutputPass());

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
manager.onProgress = (_u, done, total) => ($('load-pct').textContent = `LOADING ${Math.round((done / total) * 100)}%`);
const texLoader = new THREE.TextureLoader(manager);
const gltfLoader = new GLTFLoader(manager);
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
  return new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(3.2, 3.2, 3.2), toneMapped: false });
}

const gltfCache = new Map<string, Promise<THREE.Group>>();
function model(name: string) {
  if (!gltfCache.has(name)) gltfCache.set(name, gltfLoader.loadAsync(`${A}models/${name}/${name}_1k.json`).then((g) => g.scene));
  return gltfCache.get(name)!;
}
// place a model: x/z is the centre of its footprint, y is where its base sits
const TINT: Record<string, number> = { metal_office_desk: 0.38, classic_laptop: 0.6, cardboard_box_01: 0.62, Television_01: 0.8 };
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

// ---------------- the room ----------------
const RX = 9, RZ = 7, H = 7; // half width, half depth, height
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
const roof = pbr('corrugated_iron_02', 8, 6, { color: '#55504a' });
const rust = pbr('rusty_metal_02', 1, 3);
const plaster = pbr('plastered_wall_04', 2, 1, { metalness: 0, color: '#3a3a36' });

const floor = plane(RX * 2 + 4, RZ * 2 + 6, floorMat, 0, 0, 1, 0, -Math.PI / 2);
floor.name = 'floor';
plane(RX * 2, H, brick, 0, H / 2, -RZ); // north wall
plane(RZ * 2 + 6, H, brickSide, -RX, H / 2, 1, Math.PI / 2); // west wall
plane(RZ * 2 + 6, H, brickSide, RX, H / 2, 1, -Math.PI / 2); // east wall
plane(RX * 2 + 4, RZ * 2 + 6, roof, 0, H, 1, 0, Math.PI / 2);
box(RX * 2, 0.5, 0.25, plaster, 0, 0.25, -RZ + 0.12, false); // plinth
box(0.25, 0.5, RZ * 2 + 6, plaster, -RX + 0.12, 0.25, 1, false);
box(0.25, 0.5, RZ * 2 + 6, plaster, RX - 0.12, 0.25, 1, false);
// steel: columns and roof trusses
for (const x of [-4.5, 4.5]) {
  box(0.32, H, 0.32, rust, x, H / 2, -1.5);
  box(0.6, 0.12, 0.6, plaster, x, 0.06, -1.5);
}
for (const z of [-5.2, -1.5, 2.2]) box(RX * 2 + 2, 0.36, 0.22, rust, 0, H - 0.4, z);
for (const x of [-6, -2, 2, 6]) box(0.1, 0.1, RZ * 2 + 6, rust, x, H - 0.75, 1, false);

// ---------------- lights ----------------
scene.add(new THREE.HemisphereLight('#c9d2e0', '#2a2018', 0.25));
const moon = new THREE.DirectionalLight('#8fa6d6', 0.35); // cold light from the high windows
moon.position.set(8, 9, 4);
scene.add(moon);

type Lamp = { light: THREE.SpotLight; bulb: THREE.MeshBasicMaterial; cone: THREE.Mesh; base: number; flicker: boolean };
const lamps: Lamp[] = [];
function coneMat(color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(color) }, k: { value: 1 } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; uniform float k; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(color * edge * vY * vY * .16 * k, 1.); }',
  });
}
async function lamp(x: number, z: number, color = '#ffd2a0', power = 420, flicker = false) {
  const g = await prop('hanging_industrial_lamp', x, H - 1.36 - 0.75, z);
  const light = new THREE.SpotLight(color, power, 0, 0.72, 0.65, 2);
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
  lamps.push({ light, bulb, cone, base: power, flicker });
  return g;
}

// ---------------- interactables ----------------
type Item = { id: string; label: string; kind: string; desc: string; link?: string; obj: THREE.Object3D; at: THREE.Vector3; focus: FocusId; dist?: number };
const items: Item[] = [];
const itemOf = new WeakMap<THREE.Object3D, Item>();
function item(i: Omit<Item, 'at'> & { at?: THREE.Vector3 }) {
  const at = i.at ?? new THREE.Box3().setFromObject(i.obj).getCenter(new THREE.Vector3());
  const it = { ...i, at } as Item;
  i.obj.traverse((o) => itemOf.set(o, it));
  items.push(it);
  return it;
}

// ---------------- focus points ----------------
type FocusId = 'overview' | 'desk' | 'wall' | 'lounge' | 'stock';
const FOCUS: Record<FocusId, { label: string; pos: THREE.Vector3; look: THREE.Vector3 }> = {
  overview: { label: 'War room', pos: new THREE.Vector3(3.6, 1.7, 5.2), look: new THREE.Vector3(-1.2, 1.7, -3.5) },
  desk: { label: 'The desk', pos: new THREE.Vector3(0.9, 1.62, -1.5), look: new THREE.Vector3(0.9, 1.75, -6) },
  wall: { label: 'Poster wall', pos: new THREE.Vector3(-5.6, 1.65, -0.6), look: new THREE.Vector3(-9, 1.9, -1.6) },
  lounge: { label: 'Lounge', pos: new THREE.Vector3(-1.4, 1.5, 4.6), look: new THREE.Vector3(-5.4, 0.8, 1.3) },
  stock: { label: 'Stock room', pos: new THREE.Vector3(2.7, 1.65, -2.4), look: new THREE.Vector3(7.2, 0.9, -6.2) },
};
const ORDER = Object.keys(FOCUS) as FocusId[];

// the places menu lives on a screen in the wall: click a row to go there
const menuCanvas = document.createElement('canvas');
menuCanvas.width = 760;
menuCanvas.height = 460;
const menuTex = new THREE.CanvasTexture(menuCanvas);
menuTex.colorSpace = THREE.SRGBColorSpace;
let menuMesh: THREE.Mesh | null = null;
let menuHover = -1;
const MENU_TOP = 92, MENU_ROW = 70;
function drawMenu() {
  const g = menuCanvas.getContext('2d')!;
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
    g.font = 'bold 36px "Courier New", monospace';
    g.fillText(`${i + 1}  ${FOCUS[id].label.toUpperCase()}`, 44, y + 48);
    if (on) {
      g.font = '24px "Courier New", monospace';
      g.fillText('YOU ARE HERE', 520, y + 46);
    }
  });
  for (let y = 0; y < 460; y += 4) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, y, 760, 1);
  }
  menuTex.needsUpdate = true;
}
function menuRow(uv: THREE.Vector2) {
  const py = (1 - uv.y) * 460;
  const i = Math.floor((py - MENU_TOP) / MENU_ROW);
  return i >= 0 && i < ORDER.length ? i : -1;
}

async function build() {
  // screen wall over the desk
  const frame = new THREE.MeshStandardMaterial({ color: '#111312', roughness: 0.5, metalness: 0.6 });
  box(8.6, 3.5, 0.18, frame, 0.9, 3.75, -RZ + 0.12);
  const screens: [string, number, number, number, number][] = [
    ['screen_map', 0.9, 3.75, 4.2, 2.6],
    ['screen_radar', -2.35, 3.05, 1.9, 1.15],
    ['screen_clocks', 4.15, 4.45, 1.9, 1.15],
    ['screen_logo', 4.15, 3.05, 1.9, 1.15],
  ];
  const screenMeshes: THREE.Mesh[] = [];
  for (const [n, x, y, w, h] of screens) screenMeshes.push(plane(w, h, screenMat(n), x, y, -RZ + 0.22));
  menuMesh = plane(1.9, 1.15, new THREE.MeshBasicMaterial({ map: menuTex, color: new THREE.Color(3.2, 3.2, 3.2), toneMapped: false }), -2.35, 4.45, -RZ + 0.22);
  drawMenu();
  const wallGlow = new THREE.RectAreaLight('#9df5b5', 2.2, 8, 3);
  wallGlow.position.set(0.9, 3.75, -RZ + 0.3);
  wallGlow.lookAt(0.9, 3.75, 0);
  scene.add(wallGlow);
  const sign = plane(2.6, 0.45, screenMat('sign_ops'), 0.9, 5.85, -RZ + 0.22);
  const screenGroup = new THREE.Group();
  screenMeshes.forEach((m) => screenGroup.attach(m));
  scene.add(screenGroup);
  item({ id: 'screens', label: 'Station network', kind: 'SCREEN WALL', desc: 'Seven stations live: Twin Cities, Seattle, Philadelphia, London, Riyadh, Houston, Atlanta. Every line is someone working tonight.', obj: screenGroup, focus: 'desk', at: new THREE.Vector3(0.9, 3.75, -RZ + 0.25) });
  void sign;

  // the desk
  await prop('metal_office_desk', 0.9, 0, -3.6, Math.PI);
  const laptop = await prop('classic_laptop', 0.75, 0.79, -3.7, 0.12);
  item({ id: 'laptop', label: 'Terminal', kind: 'SANKTUARY OS', desc: 'The desk terminal runs the 2D OS: projects, the music board, the files. Sit down to log in.', link: 'https://sanktuary.studio', obj: laptop, focus: 'desk' });
  const radio = await prop('vintage_radio_transceiver', 1.55, 0.79, -3.85, -0.35);
  item({ id: 'radio', label: 'Shortwave radio', kind: 'RENAISSANCE RADIO', desc: 'Tune in to music from the people in the cities. In the full build this plays the Library stations.', obj: radio, focus: 'desk' });
  const clip = await prop('clipboard', 0.05, 0.79, -3.4, Math.PI + 0.4);
  item({ id: 'brief', label: 'Tonight’s brief', kind: 'OPERATIONS', desc: 'OP-01 Keep Going: footage due. OP-02 CITIES Vol. 2: three profiles left. OP-03 Open verses: two slots open.', obj: clip, focus: 'desk' });
  await prop('desk_lamp_arm_01', -0.25, 0.79, -3.85, Math.PI - 0.6);
  const deskLamp = new THREE.SpotLight('#ffc98a', 7, 3, 0.8, 0.7, 2);
  deskLamp.position.set(-0.1, 1.45, -3.6);
  deskLamp.target.position.set(0.4, 0.79, -3.6);
  deskLamp.castShadow = true;
  scene.add(deskLamp, deskLamp.target);
  await prop('metal_stool_01', 0.9, 0, -2.85);
  // second row of consoles, unlit
  await prop('metal_office_desk', -3.6, 0, -3.6, Math.PI);
  await prop('Television_01', -3.6, 0.79, -3.75, Math.PI);
  await prop('metal_stool_01', -3.3, 0, -2.9, 0.4);
  await prop('security_camera_01', -RX + 0.35, 5.2, -RZ + 0.35, Math.PI * 0.75);

  // poster wall (west)
  for (let i = 0; i < 6; i++) {
    const z = -4.6 + i * 1.05 + (i % 2) * 0.1;
    const y = 1.75 + (i % 2) * 0.32 + (i % 3) * 0.06;
    const p = plane(0.82, 1.15, decal(`poster_${i}`, { side: THREE.FrontSide, alphaTest: 0.3 }), -RX + 0.02 + i * 0.002, y, z, Math.PI / 2);
    p.rotation.z = (Math.random() - 0.5) * 0.04;
    p.castShadow = false;
    item({ id: 'poster-' + i, label: ['Listening party', 'Open verses', 'CITIES Vol. 2', 'Field op', 'Radio night', 'Sanktuary'][i], kind: 'WHEAT PASTE', desc: 'Event poster. In the full build these come from the public events feed, so the wall updates itself.', obj: p, focus: 'wall' });
  }
  const tag = plane(3.2, 1.6, decal('tag_0'), -RX + 0.03, 4.3, -2.2, Math.PI / 2);
  item({ id: 'tag', label: 'SANK', kind: 'TAG ARCHIVE', desc: 'Stand-in tag. These slots are reserved for real scans of tags from around the city, each credited to the writer.', obj: tag, focus: 'wall' });
  plane(2.8, 1.4, decal('tag_5'), -5.2, 5.0, -RZ + 0.03);
  plane(2.6, 1.3, decal('tag_2'), 6.3, 5.2, -RZ + 0.03);
  plane(2.0, 2.0, decal('mural', { emissive: new THREE.Color('#2b6b3e'), emissiveIntensity: 0.25 }), -RX + 0.03, 3.2, 3.0, Math.PI / 2);

  // lounge (south west)
  await prop('sofa_03', -6.9, 0, 1.6, Math.PI / 2);
  await prop('old_military_crate', -3.3, 0, 1.6, Math.PI / 2);
  const tv = await prop('Television_01', -3.3, 0.36, 1.6, -Math.PI / 2);
  item({ id: 'tv', label: 'SIGNAL RUN', kind: 'OLD TV', desc: 'The TV in the corner runs SIGNAL RUN, the HQ’s own 1-bit game. High score gets your code name on the scoreboard.', obj: tv, focus: 'lounge' });
  const tvGlow = new THREE.PointLight('#9fc4ff', 1.6, 4, 2);
  tvGlow.position.set(-3.75, 0.62, 1.6);
  scene.add(tvGlow);
  await prop('gaming_console', -3.3, 0.36, 2.15, -Math.PI / 2);
  const pad = await prop('gamepad', -5.6, 0.47, 1.45, 0.6);
  item({ id: 'pad', label: 'Controller', kind: 'REC', desc: 'Pick it up and the TV wakes.', obj: pad, focus: 'lounge' });
  await prop('boombox', -6.9, 0, 3.1, Math.PI / 2 + 0.2);
  await prop('metal_trash_can', -8.2, 0, 4.6);
  await prop('boombox', 5.6, 0.7, -5.4, 0.3);

  // stock room (north east)
  await prop('steel_frame_shelves_01', 7.2, 0, -6.4, 0, 0.1);
  const stock: THREE.Object3D[] = [];
  stock.push(await prop('cardboard_box_01', 6.9, 0.03, -6.45, 0.1));
  stock.push(await prop('cardboard_box_01', 7.5, 0.03, -6.4, -0.1));
  stock.push(await prop('plastic_crate_01', 7.2, 0.72, -6.45));
  stock.push(await prop('cardboard_box_01', 6.95, 1.42, -6.45, 0.2));
  const crates = await prop('wooden_crate_01', 5.6, 0, -5.4, 0.2);
  await prop('wooden_crate_01', 5.6, 0.35, -5.4, -0.1);
  await prop('cardboard_box_01', 6.4, 0, -4.6, 0.6);
  await prop('cardboard_box_01', 6.5, 0.34, -4.65, 0.3);
  await prop('plastic_crate_01', 8.2, 0, -4.2, 0.3);
  await prop('plastic_crate_01', 8.2, 0.26, -4.2, 0.1);
  const pbox = await prop('power_box_01', 8.4, 1.4, -RZ + 0.06);
  item({ id: 'crates', label: 'Dispatch crate', kind: 'THE DOCK', desc: 'Merch and records packed for the stations. Click to send one out to the next city.', obj: crates, focus: 'stock' });
  const stockG = new THREE.Group();
  scene.add(stockG);
  stock.forEach((s) => stockG.attach(s));
  item({ id: 'stock', label: 'Merch stock', kind: 'SHOP', desc: 'Shirts, tapes and Merakaiya pieces. The rack links to the Shop.', link: 'https://sanktuary.studio', obj: stockG, focus: 'stock' });
  void pbox;

  // lamps
  await lamp(0.9, -2.4, '#ffd2a0', 420);
  await lamp(-3.6, -2.4, '#ffd2a0', 480, true);
  await lamp(6.0, -3.0, '#ffd2a0', 380);
  await lamp(-4.6, 2.2, '#ffcf98', 520);
  // wall washers: grazing light so the brick reads
  const wash = (x: number, z: number, tx: number, tz: number, power: number) => {
    const w = new THREE.SpotLight('#ffcf9e', power, 0, 0.55, 0.9, 2);
    w.position.set(x, H - 0.6, z);
    w.target.position.set(tx, 1.2, tz);
    scene.add(w, w.target);
  };
  wash(-5.5, -5.6, -5.5, -RZ, 260);
  wash(6.5, -5.6, 6.5, -RZ, 220);
  wash(-RX + 1.2, -2, -RX, -2.4, 260);
  wash(-RX + 1.2, 2.6, -RX, 2.6, 200);
}

// dust in the light
const dustN = lowPower ? 250 : 700;
const dustPos = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 16;
  dustPos[i * 3 + 1] = Math.random() * 5;
  dustPos[i * 3 + 2] = -6 + Math.random() * 11;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.012, color: '#fff1d6', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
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
// floor markings to walk between places
const arrows: THREE.Mesh[] = [];
function arrowTexture(label: string) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(240,206,72,0.92)';
  g.beginPath();
  g.moveTo(256, 18);
  g.lineTo(330, 100);
  g.lineTo(285, 100);
  g.lineTo(285, 150);
  g.lineTo(227, 150);
  g.lineTo(227, 100);
  g.lineTo(182, 100);
  g.closePath();
  g.fill();
  g.font = 'bold 54px "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText(label.toUpperCase(), 256, 215);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
for (const id of ORDER) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: arrowTexture(FOCUS[id].label), transparent: true, roughness: 0.8, emissive: new THREE.Color('#f0ce48'), emissiveIntensity: 0.02, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2;
  m.userData.go = id;
  m.visible = false;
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
let inspecting: { it: Item; clone: THREE.Object3D; rx: number; ry: number } | null = null;
let crates = 0;
let started = false;
let fade = 0;

function quatFor(id: FocusId) {
  const m = new THREE.Matrix4().lookAt(FOCUS[id].pos, FOCUS[id].look, new THREE.Vector3(0, 1, 0));
  return new THREE.Quaternion().setFromRotationMatrix(m);
}
function goTo(id: FocusId) {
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
  // B: floor arrows a step in front of you, pointing to the other places
  arrows.forEach((m) => {
    const id = m.userData.go as FocusId;
    m.visible = ui === 'b' && id !== here;
    if (!m.visible) return;
    const from = FOCUS[here].pos, to = FOCUS[id].pos;
    const dir = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
    m.position.set(from.x + dir.x * 2.1, 0.012, from.z + dir.z * 2.1);
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dir.x, -dir.z), 'YXZ');
    m.rotation.order = 'YXZ';
    m.rotation.y = Math.atan2(-dir.x, -dir.z);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = 0;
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
function use(it: Item) {
  if (it.id === 'crates') {
    crates++;
    $('c-crates').textContent = String(crates);
  }
  if (FOCUS[it.focus] && it.focus !== here && ui !== 'a') goTo(it.focus);
  if (ui === 'a') return inspect(it);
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
  inspectScene.add(holder);
  inspecting = { it, clone: holder, rx: 0.15, ry: 0 };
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
  if (inspecting) {
    inspectScene.remove(inspecting.clone);
    inspecting = null;
  }
  bokeh.enabled = false;
  document.body.classList.remove('inspecting');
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
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (e) => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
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
  velX = -dx * 0.0022;
  velY = -dy * 0.0022;
});
canvas.addEventListener('pointerup', (e) => {
  canvas.style.cursor = '';
  const wasClick = drag && drag.moved < 6;
  drag = null;
  if (!wasClick || inspecting) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  const hit = pick();
  if (hit?.go) return goTo(hit.go);
  if (hit?.item) use(hit.item);
  else closeAll();
});
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape') return closeAll();
  if (/^[1-5]$/.test(k)) return goTo(ORDER[Number(k) - 1]);
  if (k === 'e' && hovered) return use(hovered);
  if (k === 'q' && ui === 'c') scanT = 0;
  if (k === 'a' && e.shiftKey) setUI('a');
});
function pick(): { item?: Item; go?: FocusId } | null {
  ray.setFromCamera(ndc, camera);
  const targets: THREE.Object3D[] = items.map((i) => i.obj);
  if (ui === 'b') targets.push(...arrows.filter((a) => a.visible));
  if (menuMesh) targets.push(menuMesh);
  const hits = ray.intersectObjects(targets, true);
  let row = -1;
  let out: { item?: Item; go?: FocusId } | null = null;
  for (const h of hits) {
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

  // camera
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
  camera.position.copy(camPos).add(tmp.set(0, Math.sin(t * 1.1) * 0.006, 0));
  camera.quaternion.copy(camQuat);

  // lamps
  for (const l of lamps) {
    let k = 1;
    if (l.flicker) {
      const n = Math.sin(t * 23) * Math.sin(t * 7.3) * Math.sin(t * 1.7);
      k = n > 0.55 ? 0.08 : n > 0.4 ? 0.6 : 1;
    }
    l.light.intensity = l.base * k;
    l.bulb.color.setRGB(4 * k, 3.3 * k, 2.4 * k);
    // the light beam fades out when you stand inside it
    const dx = camera.position.x - l.cone.position.x, dz = camera.position.z - l.cone.position.z;
    const inside = THREE.MathUtils.smoothstep(Math.hypot(dx, dz), 1.6, 3.4);
    (l.cone.material as THREE.ShaderMaterial).uniforms.k.value = k * inside;
  }
  // dust drifts
  const p = dustGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dustN; i++) {
    let y = p.getY(i) + dt * 0.02;
    if (y > 5) y = 0;
    p.setXYZ(i, p.getX(i) + Math.sin(t * 0.2 + i) * dt * 0.02, y, p.getZ(i));
  }
  p.needsUpdate = true;

  // hover
  const prev = hovered;
  hovered = null;
  if (!move && !inspecting && !drag && started) {
    const h = pick();
    hovered = h?.item ?? null;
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
    h.position.y = 0.02 + Math.sin(t * 1.4) * 0.006;
    if (!drag) inspecting.ry += dt * 0.12;
  }
  film.uniforms.dim.value += ((inspecting ? 1 : 0) - film.uniforms.dim.value) * Math.min(1, dt * 6);
  film.uniforms.time.value = t;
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
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// ---------------- go ----------------
camPos.copy(FOCUS.overview.pos).add(new THREE.Vector3(1.2, 0.1, 3));
baseQuat.copy(quatFor('overview'));
camQuat.copy(baseQuat);
setUI(ui);
build()
  .then(() => {
    const hash = location.hash.slice(1) as FocusId;
    goTo(FOCUS[hash] ? hash : 'overview');
    if (/[?&]ui=([abc])/.test(location.search)) setUI(location.search.match(/ui=([abc])/)![1] as UI);
    started = true;
    $('load').style.opacity = '0';
    setTimeout(() => $('load').remove(), 1300);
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
(window as unknown as { hqp: unknown }).hqp = { goTo, jump, setUI, use: (id: string) => use(items.find((i) => i.id === id)!), items, look: (x: number, y: number) => ((lookX = x), (lookY = y)), scan: () => (scanT = 0), hover: (x: number, y: number) => ndc.set(x, y), hoverItem: (id: string) => { const v = items.find((i) => i.id === id)!.at.clone().project(camera); ndc.set(v.x, v.y); } };
