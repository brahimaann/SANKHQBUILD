import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AudioEngine } from './audio';
import { EFFORTS, OS_URL, PHOSPHOR, STATIONS, loadTracks, type Poster, type Tag } from './data';
import { DEFAULT_LOOK, Player, type Look } from './player';
import { canvas, drawMark } from './textures';
import { ROOM, buildWorld, type Hotspot, type World, type Zone } from './world';

// Some embeds block storage: fall back to memory so the HQ still runs (nothing is kept between visits then).
try {
  localStorage.getItem('hq:probe');
} catch {
  const mem = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, String(v)), removeItem: (k: string) => mem.delete(k) },
  });
}

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const touch = matchMedia('(pointer: coarse)').matches;
if (touch) document.body.classList.add('touch');

// ---------- WebGL check: no WebGL, straight to the 2D OS ----------
const glCanvas = $<HTMLCanvasElement>('gl');
if (!glCanvas.getContext('webgl2')) {
  location.replace(OS_URL);
  throw new Error('No WebGL2');
}

// ---------- boot rain, tied to real progress ----------
const rain = $<HTMLCanvasElement>('rain');
const rg = rain.getContext('2d')!;
let progress = 0;
let booting = true;
const drops: number[] = [];
function rainFrame() {
  if (!booting) return;
  const w = (rain.width = rain.clientWidth), h = (rain.height = rain.clientHeight);
  const cols = Math.floor(w / 16);
  while (drops.length < cols) drops.push(Math.random() * -40);
  rg.fillStyle = 'rgba(0,0,0,1)';
  rg.fillRect(0, 0, w, h);
  rg.font = 'bold 16px monospace';
  const glyphs = 'SANKTUARY01MRNDCITIES#$%&*<>/\\|';
  for (let i = 0; i < cols; i++) {
    const len = 14;
    for (let k = 0; k < len; k++) {
      const y = (drops[i] - k) * 18;
      if (y < 0 || y > h) continue;
      rg.fillStyle = k === 0 ? '#d6ffe0' : `rgba(75,149,96,${1 - k / len})`;
      rg.fillText(glyphs[(i * 7 + k + Math.floor(drops[i])) % glyphs.length], i * 16, y);
    }
    drops[i] += 0.35 + (i % 5) * 0.08 + progress * 0.6;
    if (drops[i] * 18 > h + 300) drops[i] = Math.random() * -20;
  }
  requestAnimationFrame(rainFrame);
}
rainFrame();
const setProgress = async (p: number, what: string) => {
  progress = p;
  $('boot-line').textContent = `C:\\SANKTUARY> ${what} ... ${Math.round(p * 100)}%`;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
};

// ---------- renderer ----------
const quality: 'high' | 'low' = touch || navigator.hardwareConcurrency <= 4 ? 'low' : 'high';
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: quality === 'high', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 1.75 : 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#050605');
scene.fog = new THREE.FogExp2('#07090a', 0.028);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 120);
camera.position.set(0, 6, 13);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), quality === 'high' ? 0.75 : 0.55, 0.55, 0.9);
composer.addPass(bloom);
const grain = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmount: { value: 0.035 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uAmount; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      float ca = dot(d,d) * 0.006;
      vec3 c = vec3(texture2D(tDiffuse, vUv + d*ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d*ca).b);
      c += (h(vUv * 800.0) - 0.5) * uAmount;
      c *= 1.0 - dot(d,d) * 0.9;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(grain);
composer.addPass(new OutputPass());

// ---------- world ----------
let world!: World;
let player!: Player;
const audio = new AudioEngine();
let tracks = [] as Awaited<ReturnType<typeof loadTracks>>;
const look: Look = { ...DEFAULT_LOOK, ...JSON.parse(localStorage.getItem('hq:look') || '{}') };

async function boot() {
  const fast = localStorage.getItem('hq:visited') === '1';
  await setProgress(0.1, 'MOUNTING WAREHOUSE');
  world = buildWorld(scene, quality);
  await setProgress(0.45, 'WAKING THE OPERATIVE');
  player = new Player(scene, look);
  world.audioHooks.levels = () => audio.getLevels();
  world.audioHooks.title = () => audio.title;
  await setProgress(0.6, 'TUNING RENAISSANCE RADIO');
  tracks = await loadTracks();
  await setProgress(0.8, 'WARMING THE TUBES');
  world.update(0, 0);
  renderer.compile(scene, camera);
  await setProgress(1, 'SECURE LINE');
  if (!fast) await new Promise((r) => setTimeout(r, 500));
  booting = false;
  $('boot').style.opacity = '0';
  setTimeout(() => $('boot').remove(), 650);
  showTitle();
}

// ---------- title ----------
let mode: 'title' | 'walk' | 'lock' | 'hoop' | 'tv' = 'title';
function showTitle() {
  const [c, g] = canvas(32 * 3, 32 * 3);
  drawMark(g, 0, 0, 3, PHOSPHOR, '32');
  c.style.width = c.style.height = '72px';
  $('title-mark').appendChild(c);
  $<HTMLAnchorElement>('terminal').href = OS_URL;
  $<HTMLAnchorElement>('os-link').href = OS_URL;
  $('title').hidden = false;
  $('enter').focus();
}
$('enter').onclick = () => enter();
$('customize').onclick = () => {
  enter();
  openCustomizer();
};
function enter() {
  if (mode !== 'title') return;
  localStorage.setItem('hq:visited', '1');
  $('title').hidden = true;
  $('hud').hidden = false;
  audio.start(tracks);
  mode = 'walk';
  camPos.copy(camera.position);
  toast('Welcome in. The war room is straight ahead.');
}

// ---------- HUD ----------
let toastTimer = 0;
function toast(text: string, ms = 3200) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), ms);
}
function panel(title: string, html: string, wide = false) {
  $('panel-title').textContent = title;
  $('panel-body').innerHTML = html;
  $('panel').classList.toggle('wide', wide);
  $('panel').hidden = false;
}
function closePanel() {
  $('panel').hidden = true;
  $('panel-body').innerHTML = '';
}
$('panel-close').onclick = () => back();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const ZONE_SPAWN: Record<Exclude<Zone, 'walls'>, [number, number, number]> = {
  warroom: [0, -3.2, 0],
  studio: [-13.6, -2.5, Math.PI / 2],
  posters: [15.8, -7.5, -Math.PI / 2],
  rec: [11.5, 5.5, -Math.PI / 2],
  dock: [-10.5, 7.5, (3 * Math.PI) / 4],
};
document.querySelectorAll<HTMLButtonElement>('#bar [data-jump]').forEach((b) => {
  b.onclick = () => {
    if (mode === 'title') return;
    back();
    const [x, z, yaw] = ZONE_SPAWN[b.dataset.jump as keyof typeof ZONE_SPAWN];
    player.pos.set(x, 0, z);
    player.yaw = yaw;
    player.heading = yaw + Math.PI;
    player.target = null;
    player.cameraGoal(camPos, camLook);
    audio.blip(520);
  };
});
$('mute').onclick = () => ($('mute').textContent = audio.toggleMute() ? 'SND OFF' : 'SND ON');
$('back').onclick = () => back();

function zoneName(p: THREE.Vector3) {
  if (p.x < -11 && p.z < 3 && p.z > -9) return 'STUDIO' + (audio.headphones ? ' // HEADPHONES ON' : '');
  if (p.x > 13 && p.z < 0) return 'THE WALL // EVENTS';
  if (p.z < -2.5) return 'WAR ROOM';
  if (p.x > 9 && p.z > 1) return 'REC CORNER';
  if (p.x < -8 && p.z > 3) return 'THE DOCK';
  if (p.z > 10) return 'ENTRANCE';
  return 'THE FLOOR';
}

// ---------- camera ----------
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3(0, 2, 0);
const lookNow = new THREE.Vector3(0, 2, 0);
let lockView: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;

function lockOn(h: Hotspot) {
  if (!h.view) return;
  lockView = h.view;
  mode = 'lock';
  $('back').hidden = false;
}

function back() {
  if (mode === 'tv') {
    world.refs.tv.stop();
    $('pad').hidden = true;
  }
  if (mode === 'hoop') $('meter').hidden = true;
  closePanel();
  $('custom').hidden = true;
  lockView = null;
  $('back').hidden = true;
  if (mode !== 'title') mode = 'walk';
}

// ---------- interactions ----------
let current: Hotspot | null = null;

function available(h: Hotspot) {
  if (h.id === 'crate') return !player.carrying;
  if (h.id === 'dispatch') return !!player.carrying;
  return true;
}

function nearest(): Hotspot | null {
  let best: Hotspot | null = null, bd = 2.3;
  for (const h of world.hotspots) {
    if (!available(h)) continue;
    const d = Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z);
    if (d < bd) (bd = d), (best = h);
  }
  return best;
}

function use(h: Hotspot) {
  audio.blip(740);
  const id = h.id;
  if (mode !== 'walk' && id !== 'computer' && !(id === 'headphones' && audio.headphones)) back();
  if (id === 'crt') {
    lockOn(h);
    setTimeout(() => {
      if (mode !== 'lock') return;
      panel(
        'TERMINAL // SANKTUARY OS',
        `<div class="os-bar">You're at the desk. This is the live 2D OS. <a href="${OS_URL}" target="_blank" rel="noopener">Open in its own tab ↗</a></div><iframe src="${OS_URL}" title="Sanktuary OS" allow="autoplay; clipboard-write; fullscreen"></iframe>`,
        true,
      );
    }, 700);
  } else if (id === 'map') {
    lockOn(h);
    panel('STATION NETWORK', `<p>Seven stations, one network. The Twin Cities is home base.</p>${STATIONS.map((s) => `<p><b>${s.code}</b> ${esc(s.name)}</p>`).join('')}<p class="meta">Each pulse on the map is a line open between HQ and a station.</p>`);
  } else if (id === 'efforts') {
    lockOn(h);
    panel('ACTIVE OPERATIONS', EFFORTS.map((e) => `<h2>${e.code} ${esc(e.title)}</h2><p>${esc(e.body)}</p><p class="meta">STATION: ${e.station}</p>`).join(''));
  } else if (id === 'headphones') {
    const on = !audio.headphones;
    audio.setHeadphones(on);
    if (on) {
      lockOn(h);
      toast('Headphones on. [E] or the monitor for the next track. Walk away to take them off.', 5000);
    } else toast('Headphones off.');
  } else if (id === 'computer') {
    audio.next();
    toast('Now playing: ' + audio.title);
  } else if (id === 'mic') {
    lockOn(h);
    panel('THE BOOTH', `<p>Check, one two.</p><p>Verses get written here and recorded in Ableton or BandLab. Open verses live in the OS: Operations, Music, Open verses.</p><p class="meta">Phase 3: record a 10 second take right here and drop it on the Open verses board.</p>`);
  } else if (id.startsWith('poster-')) {
    const p = h.data as Poster;
    lockOn(h);
    panel('WHEAT PASTE', `<h2>${esc(p.head.replace('\n', ' '))}</h2><p>${esc(p.sub)}</p><p>${esc(p.when)} · ${esc(p.where)}</p><p class="meta">Posters will pull from the public events feed in the OS, so this wall updates itself.</p>`);
  } else if (id === 'tv') {
    lockOn(h);
    mode = 'tv';
    world.refs.tv.start();
    if (touch) $('pad').hidden = false;
    toast('SIGNAL RUN: route the signal to every station. Arrows or WASD.', 4500);
  } else if (id === 'hoop') {
    mode = 'hoop';
    player.pos.set(h.pos.x, 0, h.pos.z);
    player.heading = Math.PI / 2;
    player.yaw = -Math.PI / 2;
    $('meter').hidden = false;
    $('back').hidden = false;
    toast('Stop the needle in the green. [E], click or tap to shoot.', 4000);
  } else if (id === 'bag') punch();
  else if (id === 'crate') pickCrate();
  else if (id === 'dispatch') dispatchCrate();
  else if (id === 'shop') panel('THE RACK // SHOP', `<p>Apparel, Merakaiya included, ships from this dock through the network.</p><p><a href="${OS_URL}/shop" target="_blank" rel="noopener">Open the shop ↗</a></p><p class="meta">Phase 3: browse the rack piece by piece here.</p>`);
  else if (id.startsWith('tag-')) {
    const t = h.data as Tag;
    panel('TAG ARCHIVE', `<h2>${esc(t.text.replace('\n', ' '))}</h2><p>By: ${esc(t.by)} · ${esc(t.hood)}</p><p>${t.scanned ? '' : 'Stand-in, drawn by the HQ. This spot is reserved for a real scan of a tag from around the city.'}</p><p class="meta">Got a tag, a throw-up or a sticker? Photograph it straight on in even light and send it in.</p>`);
  }
}

// hoop: a needle sweeps the meter, stop it in the green
let meterT = 0;
let shot: { t: number; from: THREE.Vector3; to: THREE.Vector3; make: boolean } | null = null;
function shoot() {
  if (shot) return;
  const x = (Math.sin(meterT * 2.6) + 1) / 2; // 0..1
  const err = Math.abs(x - 0.65);
  const make = err < 0.07;
  const to = world.refs.hoop.clone();
  if (!make) to.add(new THREE.Vector3(0, 0.1, (x - 0.65) * 1.6));
  shot = { t: 0, from: player.pos.clone().add(new THREE.Vector3(0.4, 2.1, 0)), to, make };
}

let punchT = 9;
let bagVel = new THREE.Vector2();
const bagAng = new THREE.Vector2();
function punch() {
  punchT = 0;
  const dir = new THREE.Vector2(world.refs.bagPivot.position.x - player.pos.x, world.refs.bagPivot.position.z - player.pos.z).normalize();
  bagVel.add(dir.multiplyScalar(1.6));
  world.scores.bag++;
  localStorage.setItem('hq:bag', String(world.scores.bag));
  audio.thud(0.8 + Math.random() * 0.4);
  player.heading = Math.atan2(dir.x, dir.y);
}

function pickCrate() {
  const c = world.refs.crates.filter((c) => c.visible).sort((a, b) => a.position.distanceTo(player.pos) - b.position.distanceTo(player.pos))[0];
  if (!c) return;
  player.carrying = c;
  audio.clank();
  toast(`Crate up. Take it to the yellow DISPATCH bay by the door. Next stop: ${world.dock.get().next}.`, 4500);
}

const outgoing: { m: THREE.Object3D; t: number }[] = [];
function dispatchCrate() {
  const c = player.carrying!;
  player.carrying = null;
  outgoing.push({ m: c, t: 0 });
  const to = STATIONS[world.dock.sent % STATIONS.length];
  world.dock.sent++;
  localStorage.setItem('hq:sent', String(world.dock.sent));
  audio.clank();
  setTimeout(() => audio.blip(990, 0.1), 300);
  toast(`Crate out to ${to.name.toUpperCase()}. ${world.dock.sent} sent through the network.`);
}

// ---------- input ----------
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (mode === 'title' && k === 'enter') return enter();
  if (k === 'escape') return back();
  if (mode === 'tv') {
    const d: Record<string, [number, number]> = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (d[k]) {
      world.refs.tv.steer(...d[k]);
      e.preventDefault();
    }
    return;
  }
  if (k === 'e' || k === ' ') {
    e.preventDefault();
    if (mode === 'hoop') return shoot();
    if (mode === 'lock' && audio.headphones) return use(world.hotspots.find((h) => h.id === 'computer')!);
    if (mode === 'walk' && current) use(current);
    return;
  }
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function readKeys() {
  const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  const r = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  player.input.sprint = keys.has('shift');
  if (!stickActive) {
    player.input.z = f;
    player.input.x = r;
  }
}

// drag to look, click to walk / use
let drag: { id: number; x: number; y: number; moved: number } | null = null;
glCanvas.addEventListener('pointerdown', (e) => {
  if (mode === 'title') return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  glCanvas.setPointerCapture(e.pointerId);
});
glCanvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (mode === 'walk' || mode === 'hoop') {
    player.yaw -= dx * 0.006;
    player.pitch = Math.max(-0.15, Math.min(1.2, player.pitch + dy * 0.004));
  }
});
glCanvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const wasClick = drag.moved < 8;
  drag = null;
  if (!wasClick) return;
  if (mode === 'hoop') return shoot();
  if (mode !== 'walk') return;
  click(e.clientX, e.clientY);
});
glCanvas.addEventListener('wheel', (e) => {
  player.dist = Math.max(2.2, Math.min(9, player.dist + e.deltaY * 0.004));
}, { passive: true });

const ray = new THREE.Raycaster();
function click(x: number, y: number) {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const targets: THREE.Object3D[] = [];
  const owner = new Map<THREE.Object3D, Hotspot>();
  for (const h of world.hotspots) if (available(h)) for (const m of h.meshes) targets.push(m), owner.set(m, h);
  const floor = scene.getObjectByName('floor')!;
  const hits = ray.intersectObjects([...targets, floor], false);
  const hit = hits[0];
  if (!hit) return;
  const h = owner.get(hit.object);
  if (h) {
    if (Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z) < 2.3) use(h);
    else {
      player.target = h.pos.clone();
      player.onArrive = () => use(h);
    }
  } else if (hit.object === floor) {
    player.target = hit.point.clone().setY(0);
    player.onArrive = null;
  }
}

// virtual stick
let stickActive = false;
const stick = $('stick'), nub = $('nub');
stick.addEventListener('pointerdown', (e) => {
  stickActive = true;
  stick.setPointerCapture(e.pointerId);
  moveStick(e);
});
stick.addEventListener('pointermove', (e) => stickActive && moveStick(e));
const endStick = () => {
  stickActive = false;
  player.input.x = player.input.z = 0;
  nub.style.transform = '';
};
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);
function moveStick(e: PointerEvent) {
  const r = stick.getBoundingClientRect();
  let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
  const l = Math.hypot(dx, dy);
  if (l > 1) (dx /= l), (dy /= l);
  nub.style.transform = `translate(${dx * 36}px, ${dy * 36}px)`;
  player.input.x = dx;
  player.input.z = -dy;
  player.input.sprint = l > 0.95;
}
$('use').onclick = () => {
  if (mode === 'hoop') return shoot();
  if (current) use(current);
};
document.querySelectorAll<HTMLButtonElement>('#pad button').forEach((b) => {
  b.onpointerdown = (e) => {
    e.preventDefault();
    const [x, y] = b.dataset.d!.split(',').map(Number);
    world.refs.tv.steer(x, y);
  };
});

// ---------- customizer ----------
const SKINS = ['#f1c9a5', '#d9a47c', '#a86b47', '#7a4a2e', '#5b3a26', '#3d2618'];
const TOPS = ['#161616', '#e9e2cf', '#4b9560', '#7a1f1a', '#2b3b55', '#8a6a43'];
const BOTTOMS = ['#3b3f33', '#1a1a1a', '#3e4f6b', '#6b5a43'];
function openCustomizer() {
  const sw = (key: 'skin' | 'top' | 'bottom', list: string[]) =>
    `<div class="row">${list.map((c) => `<button class="sw ${look[key] === c ? 'on' : ''}" data-k="${key}" data-v="${c}" style="background:${c}" aria-label="${key} ${c}"></button>`).join('')}</div>`;
  $('custom-body').innerHTML = `
    <div>SKIN</div>${sw('skin', SKINS)}
    <div>HOODIE</div>${sw('top', TOPS)}
    <div>PANTS</div>${sw('bottom', BOTTOMS)}
    <div>HEAD</div><div class="row">${(['beanie', 'fitted', 'none'] as const).map((h) => `<button class="chip ${look.hat === h ? 'on' : ''}" data-k="hat" data-v="${h}">${h.toUpperCase()}</button>`).join('')}</div>
    <p class="meta" style="color:#8d877a">Saved on this device. Phase 2 adds locs, fades, fitted caps and Merakaiya pieces.</p>`;
  $('custom').hidden = false;
  $('custom-body').querySelectorAll<HTMLButtonElement>('[data-k]').forEach((b) => {
    b.onclick = () => {
      (look as Record<string, string>)[b.dataset.k!] = b.dataset.v!;
      localStorage.setItem('hq:look', JSON.stringify(look));
      player.setLook(look);
      openCustomizer();
    };
  });
  // swing the camera round to face the operative
  player.yaw = player.heading;
}
$('custom-close').onclick = () => ($('custom').hidden = true);

// ---------- loop ----------
let t = 0;
let lastNow = performance.now();
function frame() {
  const now = performance.now();
  const dt = Math.min((now - lastNow) / 1000, 0.05);
  lastNow = now;
  t += dt;
  if (world) {
    const flicker = world.update(t, dt);
    audio.setFlicker(flicker);
    if (mode === 'title') {
      // slow establishing orbit down the floor
      const a = t * 0.07;
      camera.position.set(Math.sin(a) * 9, 5.5 + Math.sin(t * 0.2) * 0.6, 6 + Math.cos(a) * 5);
      lookNow.lerp(new THREE.Vector3(0, 3.5, -8), 0.05);
      camera.lookAt(lookNow);
      player.update(dt, world.colliders, true);
    } else {
      readKeys();
      player.update(dt, world.colliders, mode !== 'walk');
      if (punchT < 1) player.punch((punchT += dt));
      // bag pendulum
      bagVel.addScaledVector(bagAng, -dt * 4.5).multiplyScalar(1 - dt * 0.9);
      bagAng.addScaledVector(bagVel, dt);
      world.refs.bagPivot.rotation.set(bagAng.y * 0.25, 0, -bagAng.x * 0.25);
      // hoop
      if (mode === 'hoop') {
        meterT += dt;
        $('meter-needle').style.left = `${((Math.sin(meterT * 2.6) + 1) / 2) * 100}%`;
      }
      if (shot) {
        shot.t += dt / 0.95;
        const k = Math.min(shot.t, 1);
        const p = new THREE.Vector3().lerpVectors(shot.from, shot.to, k);
        p.y += Math.sin(k * Math.PI) * 1.6;
        world.refs.ball.position.copy(p);
        if (shot.t >= 1) {
          if (shot.make) {
            world.scores.hoop++;
            if (world.scores.hoop > world.scores.best) localStorage.setItem('hq:hoop-best', String((world.scores.best = world.scores.hoop)));
            audio.swish();
            toast(`Bucket. Streak ${world.scores.hoop}.`, 1500);
          } else {
            world.scores.hoop = 0;
            audio.clank();
            toast('Off the rim. Streak reset.', 1500);
          }
          world.refs.ball.position.set(15.6, 0.12, 4.2);
          shot = null;
        }
      }
      // crates going out the door, then restocked
      for (let i = outgoing.length - 1; i >= 0; i--) {
        const o = outgoing[i];
        o.t += dt;
        o.m.position.set(-3.5, 0.25, ROOM.z - 1.2 + o.t * 3);
        if (o.t > 1.5) {
          o.m.position.copy(o.m.userData.home);
          o.m.rotation.set(0, 0, 0);
          outgoing.splice(i, 1);
        }
      }
      // studio volume by distance; headphones come off if you walk away
      const studio = new THREE.Vector3(-17.6, 0, -2.5);
      const sd = player.pos.distanceTo(studio);
      audio.setStudioDistance(sd);
      if (audio.headphones && sd > 4.5) {
        audio.setHeadphones(false);
        toast('Headphones off.');
      }
      // prompt
      current = mode === 'walk' ? nearest() : null;
      const pr = $('prompt');
      if (current) {
        pr.innerHTML = `<b>${touch ? 'USE' : 'E'}</b>${esc(current.label)}`;
        pr.hidden = false;
      } else pr.hidden = true;
      $('use').hidden = !touch || !(current || mode === 'hoop');
      $('zone').textContent = 'HQ // ' + zoneName(player.pos);
      // camera
      if (lockView) {
        camPos.lerp(lockView.pos, 1 - Math.exp(-dt * 5));
        camLook.lerp(lockView.look, 1 - Math.exp(-dt * 5));
      } else {
        const goal = new THREE.Vector3(), gl = new THREE.Vector3();
        player.cameraGoal(goal, gl);
        camPos.lerp(goal, 1 - Math.exp(-dt * 8));
        camLook.lerp(gl, 1 - Math.exp(-dt * 12));
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
  }
  (grain.uniforms.uTime as { value: number }).value = t;
  composer.render();
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
glCanvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  toast('Graphics reset. Reloading the HQ...');
  setTimeout(() => location.reload(), 1200);
});

boot().then(() => requestAnimationFrame(frame));
// debug hook for tests and screenshots
(window as unknown as { hq: unknown }).hq = {
  get player() { return player; },
  get world() { return world; },
  get mode() { return mode; },
  use: (id: string) => use(world.hotspots.find((h) => h.id === id)!),
  enter,
  camera,
};
