import * as THREE from 'three';
import { AudioEngine } from './audio';
import { EFFORTS, OS_URL, PHOSPHOR, POSTERS, STATIONS, TAGS, loadTracks } from './data';
import { FACES, FOCUS, ORDER, OVERSCAN, SPOTS, type FocusId } from './focus';
import * as S from './screens';
import { canvas, drawMark, posterTexture } from './textures';
import { TvGame } from './tvgame';

// Some embeds block storage: fall back to memory so the HQ still runs.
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
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const store = {
  num: (k: string) => Number(localStorage.getItem(k) || 0),
  set: (k: string, v: number) => localStorage.setItem(k, String(v)),
};

// ---------- WebGL check ----------
const glCanvas = $<HTMLCanvasElement>('gl');
if (!glCanvas.getContext('webgl2')) {
  location.replace(OS_URL);
  throw new Error('No WebGL2');
}

// ---------- boot rain, tied to real loading ----------
const rain = $<HTMLCanvasElement>('rain');
const rg = rain.getContext('2d')!;
let progress = 0;
let booting = true;
const drops: number[] = [];
(function rainFrame() {
  if (!booting) return;
  const w = (rain.width = rain.clientWidth), h = (rain.height = rain.clientHeight);
  const cols = Math.floor(w / 16);
  while (drops.length < cols) drops.push(Math.random() * -40);
  rg.fillStyle = '#000';
  rg.fillRect(0, 0, w, h);
  rg.font = 'bold 16px monospace';
  const glyphs = 'SANKTUARY01MRNDCITIES#$%&*<>/\\|';
  for (let i = 0; i < cols; i++) {
    for (let k = 0; k < 14; k++) {
      const y = (drops[i] - k) * 18;
      if (y < 0 || y > h) continue;
      rg.fillStyle = k === 0 ? '#d6ffe0' : `rgba(75,149,96,${1 - k / 14})`;
      rg.fillText(glyphs[(i * 7 + k + Math.floor(drops[i])) % glyphs.length], i * 16, y);
    }
    drops[i] += 0.35 + (i % 5) * 0.08 + progress * 0.6;
    if (drops[i] * 18 > h + 300) drops[i] = Math.random() * -20;
  }
  requestAnimationFrame(rainFrame);
})();
const bootLine = (p: number, what: string) => {
  progress = p;
  $('boot-line').textContent = `C:\\SANKTUARY> ${what} ... ${Math.round(p * 100)}%`;
};

// ---------- renderer: the renders are already graded, so no tone mapping here ----------
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(touch ? 80 : 72, innerWidth / innerHeight, 0.05, 200);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight('#ffe2c4', '#2a2420', 1.6));

// ---------- the 360 views ----------
const loader = new THREE.TextureLoader();
const cubeCache = new Map<FocusId, Promise<THREE.Texture[]>>();
function loadCube(id: FocusId, onEach?: () => void) {
  if (!cubeCache.has(id)) {
    cubeCache.set(
      id,
      Promise.all(
        Object.keys(FACES).map(
          (f) =>
            new Promise<THREE.Texture>((res, rej) =>
              loader.load(
                `./cubes/${id}/${f}.jpg`,
                (t) => {
                  t.colorSpace = THREE.SRGBColorSpace;
                  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
                  const r = 1 / OVERSCAN;
                  t.repeat.set(r, r);
                  t.offset.set((1 - r) / 2, (1 - r) / 2);
                  onEach?.();
                  res(t);
                },
                undefined,
                rej,
              ),
            ),
        ),
      ),
    );
  }
  return cubeCache.get(id)!;
}

function skyBox(textures: THREE.Texture[]) {
  const g = new THREE.Group();
  Object.values(FACES).forEach(([d, u], i) => {
    const dir = new THREE.Vector3(...d), up = new THREE.Vector3(...u);
    const right = new THREE.Vector3().crossVectors(dir, up);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: textures[i], depthTest: false, depthWrite: false, transparent: true, toneMapped: false }),
    );
    m.matrixAutoUpdate = false;
    m.matrix.makeBasis(right, up, dir.clone().negate()).setPosition(dir);
    m.renderOrder = -10;
    g.add(m);
  });
  g.scale.setScalar(50);
  return g;
}
let sky: THREE.Group | null = null;
let skyOld: THREE.Group | null = null;
const setSkyOpacity = (g: THREE.Group, o: number) => g.children.forEach((m) => (((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = o));

// ---------- live overlays (same coordinates as the render) ----------
const overlays: { mesh: THREE.Mesh; screen: S.Screen; at: FocusId[] }[] = [];
const scores = { hoop: 0, best: store.num('hq:hoop-best'), bag: store.num('hq:bag') };
const dock = { sent: store.num('hq:sent') };
const audio = new AudioEngine();
function overlay(screen: S.Screen, w: number, h: number, pos: THREE.Vector3Tuple, ry: number, at: FocusId[]) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false, transparent: true, opacity: 0.94 }));
  mesh.position.set(...pos);
  mesh.rotation.y = ry;
  scene.add(mesh);
  overlays.push({ mesh, screen, at });
}
const RZ = 14, RX = 20;
overlay(S.warMap(), 8.2, 4.1, [0, 6.2, -RZ + 0.56], 0, ['entrance', 'warroom']);
overlay(S.opsBoard(), 3.6, 2.2, [-6.4, 7.2, -RZ + 0.56], 0, ['entrance', 'warroom']);
overlay(S.radar(), 3.6, 2.2, [-6.4, 4.8, -RZ + 0.56], 0, ['entrance', 'warroom']);
overlay(S.clocks(), 3.6, 2.2, [6.4, 7.2, -RZ + 0.56], 0, ['entrance', 'warroom']);
overlay(S.logoScreen(), 3.6, 2.2, [6.4, 4.8, -RZ + 0.56], 0, ['entrance', 'warroom']);
overlay(S.studioScreen(() => audio.getLevels(), () => audio.title), 1.22, 0.66, [-17.9, 1.35, -2.5], Math.PI / 2, ['studio']);
overlay(S.scoreboard(() => scores), 2.2, 0.8, [RX - 0.07, 5.2, 5], -Math.PI / 2, ['rec']);
overlay(
  S.dispatchBoard(() => ({ sent: dock.sent, last: dock.sent ? STATIONS[(dock.sent - 1) % STATIONS.length].code : '---', next: STATIONS[dock.sent % STATIONS.length].name.toUpperCase() })),
  2,
  1.25,
  [-8.3, 2.4, RZ - 0.07],
  Math.PI,
  ['dock'],
);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), new THREE.MeshLambertMaterial({ color: '#c0561c' }));
ball.visible = false;
scene.add(ball);

// ---------- hotspot markers ----------
const marks = $('marks');
const markEls = new Map<string, HTMLButtonElement>();
for (const s of Object.values(SPOTS)) {
  const b = document.createElement('button');
  b.className = 'mark';
  b.innerHTML = `<i></i><span>${esc(s.label)}</span>`;
  b.onclick = (e) => {
    e.stopPropagation();
    use(s.id);
  };
  marks.appendChild(b);
  markEls.set(s.id, b);
}
const goEls = new Map<FocusId, HTMLButtonElement>();
for (const id of ORDER) {
  const b = document.createElement('button');
  b.className = 'go';
  b.textContent = '→ ' + FOCUS[id].label;
  b.onclick = (e) => {
    e.stopPropagation();
    goTo(id);
  };
  marks.appendChild(b);
  goEls.set(id, b);
}
const nav = $('bar');
nav.insertAdjacentHTML('afterbegin', ORDER.map((id) => `<button data-go="${id}">${FOCUS[id].label}</button>`).join(''));
nav.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => (b.onclick = () => goTo(b.dataset.go as FocusId)));

// ---------- moving between focus points ----------
let here: FocusId = 'entrance';
let yaw = FOCUS.entrance.yaw, pitch = FOCUS.entrance.pitch;
let fov = camera.fov;
const baseFov = camera.fov;
let moving: { t: number; from: THREE.Vector3; to: THREE.Vector3; ready: boolean } | null = null;
let targetYaw: number | null = null;
let targetPitch: number | null = null;

async function goTo(id: FocusId) {
  if (id === here || moving) return;
  back();
  audio.blip(520);
  const from = FOCUS[here].pos.clone(), to = FOCUS[id].pos.clone();
  moving = { t: 0, from, to, ready: false };
  // face where we're going while the next view loads, then settle on the new spot's view
  const dir = to.clone().sub(from);
  targetYaw = Math.atan2(-dir.x, -dir.z);
  targetPitch = 0;
  let tex: THREE.Texture[];
  try {
    tex = await loadCube(id);
  } catch {
    cubeCache.delete(id);
    moving = null;
    targetYaw = targetPitch = null;
    toast('That part of the warehouse is still being developed.');
    return;
  }
  skyOld = sky;
  sky = skyBox(tex);
  setSkyOpacity(sky, 0);
  scene.add(sky);
  here = id;
  moving.ready = true;
  updateNav();
  if (audio.headphones && id !== 'studio') audio.setHeadphones(false);
  audio.setStudioDistance(FOCUS[id].pos.distanceTo(new THREE.Vector3(-17.6, 1.4, -2.5)));
  setTimeout(() => {
    targetYaw = FOCUS[id].yaw;
    targetPitch = FOCUS[id].pitch;
  }, 900);
  try {
    history.replaceState(null, '', '#' + id);
  } catch {
    /* sandboxed */
  }
}
function updateNav() {
  nav.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === here));
  $('zone').textContent = 'HQ // ' + FOCUS[here].label + (audio.headphones ? ' // HEADPHONES ON' : '');
  overlays.forEach((o) => (o.mesh.visible = o.at.includes(here)));
}

// ---------- look around ----------
let drag: { x: number; y: number; moved: number; id: number } | null = null;
let vy = 0, vp = 0;
glCanvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
  glCanvas.setPointerCapture(e.pointerId);
  targetYaw = targetPitch = null;
  vy = vp = 0;
});
glCanvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  const k = (fov / baseFov) * 0.0032;
  vy = dx * k;
  vp = dy * k;
  yaw += vy;
  pitch = THREE.MathUtils.clamp(pitch + vp, -1.2, 1.2);
});
glCanvas.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return;
  if (drag.moved < 6 && mode === 'hoop') shoot();
  drag = null;
});
glCanvas.addEventListener('wheel', (e) => (fov = THREE.MathUtils.clamp(fov + e.deltaY * 0.03, 30, 90)), { passive: true });
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (mode === 'title' && k === 'enter') return enter();
  if (k === 'escape') return back();
  if (mode === 'tv') {
    const d: Record<string, [number, number]> = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (d[k]) {
      tv.steer(...d[k]);
      e.preventDefault();
    }
    return;
  }
  if (mode === 'hoop' && (k === ' ' || k === 'e')) return shoot();
  if (/^[1-6]$/.test(k)) return void goTo(ORDER[Number(k) - 1]);
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// ---------- panels, toasts ----------
let toastTimer = 0;
function toast(text: string, ms = 3200) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), ms);
}
function panel(title: string, html: string, cls = '') {
  $('panel-title').textContent = title;
  $('panel-body').innerHTML = html;
  $('panel').className = cls;
  $('panel').hidden = false;
}
$('panel-close').onclick = () => back();
$('mute').onclick = () => ($('mute').textContent = audio.toggleMute() ? 'SND OFF' : 'SND ON');

// ---------- interactions ----------
type Mode = 'title' | 'look' | 'panel' | 'hoop' | 'tv';
let mode: Mode = 'title';
const tv = new TvGame();
const tvCanvas = tv.texture.image as HTMLCanvasElement;
// the panel shows the game as an image refreshed ~12 times a second (a second canvas over the WebGL one can leave a ghost box)
const tvView = document.createElement('img');
tvView.alt = 'SIGNAL RUN';
let tvViewT = 0;
let zoomTo: number | null = null;

function lookAt(p: THREE.Vector3, zoom = 45) {
  const d = p.clone().sub(FOCUS[here].pos);
  targetYaw = Math.atan2(-d.x, -d.z);
  targetPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  zoomTo = zoom;
}

function back() {
  if (mode === 'tv') tv.stop();
  $('panel').hidden = true;
  $('panel-body').innerHTML = '';
  $('meter').hidden = true;
  $('pad').hidden = true;
  $('use').hidden = true;
  zoomTo = baseFov;
  if (mode !== 'title') mode = 'look';
}

function use(id: string) {
  back();
  audio.blip(740);
  const s = SPOTS[id];
  if (s) lookAt(s.at, id === 'map' ? 55 : id === 'hoop' ? 60 : 40);
  mode = 'panel';
  if (id === 'crt') {
    panel(
      'TERMINAL // SANKTUARY OS',
      `<div class="os-bar">You're at the desk. This is the live 2D OS. <a href="${OS_URL}" target="_blank" rel="noopener">Open in its own tab ↗</a></div><iframe src="${OS_URL}" title="Sanktuary OS" allow="autoplay; clipboard-write; fullscreen"></iframe>`,
      'wide',
    );
  } else if (id === 'map') {
    panel('STATION NETWORK', `<p>Seven stations, one network. The Twin Cities is home base.</p>${STATIONS.map((st) => `<p><b>${st.code}</b> ${esc(st.name)}</p>`).join('')}<p class="meta">Each pulse on the map is a line open between HQ and a station.</p>`);
  } else if (id === 'efforts') {
    panel('ACTIVE OPERATIONS', EFFORTS.map((e) => `<h2>${e.code} ${esc(e.title)}</h2><p>${esc(e.body)}</p><p class="meta">STATION: ${e.station}</p>`).join(''));
  } else if (id === 'headphones') {
    const on = !audio.headphones;
    audio.setHeadphones(on);
    updateNav();
    mode = 'look';
    toast(on ? 'Headphones on. The room goes quiet. Click the monitor for the next track.' : 'Headphones off.', 4000);
  } else if (id === 'computer') {
    audio.next();
    mode = 'look';
    toast('Now playing: ' + audio.title);
  } else if (id === 'mic') {
    panel('THE BOOTH', `<p>Check, one two.</p><p>Verses get written here and recorded in Ableton or BandLab. Open verses live in the OS: Operations, Music, Open verses.</p><p class="meta">Next: record a 10 second take right here and drop it on the Open verses board.</p>`);
  } else if (id.startsWith('poster-')) {
    const p = POSTERS[Number(id.split('-')[1])];
    const img = (posterTexture(p).image as HTMLCanvasElement).toDataURL();
    panel('WHEAT PASTE', `<img class="poster" src="${img}" alt=""><h2>${esc(p.head.replace('\n', ' '))}</h2><p>${esc(p.sub)} · ${esc(p.when)} · ${esc(p.where)}</p><p class="meta">Posters will pull from the public events feed in the OS, so this wall updates itself.</p>`);
  } else if (id === 'tv') {
    mode = 'tv';
    panel('REC // SIGNAL RUN', '<div class="tv"></div><p class="meta">Route the signal to every station. Arrows or WASD. Don\u2019t cross your own line.</p>', 'tvp');
    $('panel-body').querySelector('.tv')!.appendChild(tvView);
    tv.start();
    if (touch) $('pad').hidden = false;
  } else if (id === 'hoop') {
    mode = 'hoop';
    $('meter').hidden = false;
    $('use').hidden = !touch;
    toast('Stop the needle in the green. Click, tap or Space to shoot.', 4000);
  } else if (id === 'bag') {
    mode = 'look';
    scores.bag++;
    store.set('hq:bag', scores.bag);
    audio.thud(0.8 + Math.random() * 0.4);
    shake = 0.35;
    toast(`Hit ${scores.bag}.`, 900);
  } else if (id === 'crate') {
    mode = 'look';
    const to = STATIONS[dock.sent % STATIONS.length];
    dock.sent++;
    store.set('hq:sent', dock.sent);
    audio.clank();
    setTimeout(() => audio.blip(990, 0.1), 300);
    toast(`Crate out to ${to.name.toUpperCase()}. ${dock.sent} sent through the network.`);
  } else if (id === 'dispatch') {
    panel('DISPATCH // MANIFEST', `<p>Crates out: <b>${dock.sent}</b>. Next station: <b>${esc(STATIONS[dock.sent % STATIONS.length].name)}</b>.</p><p>Merch and goods move from this dock through the network to every station.</p><p class="meta">Next: street-team sign-up on the manifest.</p>`);
  } else if (id === 'shop') {
    panel('THE RACK // SHOP', `<p>Apparel, Merakaiya included, ships from this dock through the network.</p><p><a href="${OS_URL}/shop" target="_blank" rel="noopener">Open the shop ↗</a></p>`);
  } else if (id === 'mural') {
    panel('THE S', `<p>Brahima's handwritten S, pixelated and sprayed through a stencil. The signal colour of the agency.</p>`);
  } else if (id.startsWith('tag-')) {
    const tg = TAGS[Number(id.split('-')[1])];
    panel('TAG ARCHIVE', `<h2>${esc(tg.text.replace('\n', ' '))}</h2><p>By: ${esc(tg.by)} · ${esc(tg.hood)}</p><p>${tg.scanned ? '' : 'Stand-in, drawn by the HQ. This spot is reserved for a real scan of a tag from around the city.'}</p><p class="meta">Got a tag, a throw-up or a sticker? Photograph it straight on in even light and send it in.</p>`);
  }
}

// hoop
let meterT = 0;
let shot: { t: number; from: THREE.Vector3; to: THREE.Vector3; make: boolean } | null = null;
function shoot() {
  if (shot) return;
  const x = (Math.sin(meterT * 2.6) + 1) / 2;
  const make = Math.abs(x - 0.65) < 0.07;
  const to = SPOTS.hoop.at.clone();
  if (!make) to.add(new THREE.Vector3(0, 0.12, (x - 0.65) * 1.4));
  shot = { t: 0, from: FOCUS[here].pos.clone().add(new THREE.Vector3(0.6, -0.3, 0)), to, make };
  ball.visible = true;
}
let shake = 0;
document.querySelectorAll<HTMLButtonElement>('#pad button').forEach((b) => {
  b.onpointerdown = (e) => {
    e.preventDefault();
    const [x, y] = b.dataset.d!.split(',').map(Number);
    tv.steer(x, y);
  };
});
$('use').onclick = () => mode === 'hoop' && shoot();

// ---------- boot and title ----------
let startAt: FocusId | null = null;
let audioTracks: Awaited<ReturnType<typeof loadTracks>> = [];
async function boot() {
  let n = 0;
  bootLine(0.05, 'OPENING THE WAREHOUSE');
  const tracksP = loadTracks();
  try {
    const tex = await loadCube('entrance', () => bootLine(0.1 + (++n / 6) * 0.85, 'DEVELOPING THE ROOM'));
    sky = skyBox(tex);
    scene.add(sky);
  } catch {
    bootLine(1, 'VIEWS MISSING: RUN blender/render_cubes.py');
    return;
  }
  audioTracks = await tracksP;
  bootLine(1, 'SECURE LINE');
  updateNav();
  booting = false;
  $('boot').style.opacity = '0';
  setTimeout(() => $('boot').remove(), 650);
  const [c, g] = canvas(96, 96);
  drawMark(g, 0, 0, 3, PHOSPHOR, '32');
  c.style.width = c.style.height = '72px';
  $('title-mark').appendChild(c);
  $<HTMLAnchorElement>('terminal').href = OS_URL;
  $<HTMLAnchorElement>('os-link').href = OS_URL;
  $('title').hidden = false;
  for (const id of ORDER) if (id !== 'entrance') loadCube(id).catch(() => {}); // warm the rest of the building
  const want = location.hash.slice(1) as FocusId;
  if (FOCUS[want]) startAt = want;
}
$('enter').onclick = () => enter();
function enter() {
  if (mode !== 'title') return;
  $('title').hidden = true;
  $('hud').hidden = false;
  audio.start(audioTracks);
  audio.setStudioDistance(FOCUS[here].pos.distanceTo(new THREE.Vector3(-17.6, 1.4, -2.5)));
  mode = 'look';
  toast(touch ? 'Drag to look around. Tap the green marks, or a place name to step over.' : 'Drag to look around. Click the green marks, or a place name to step over. Keys 1-6 move you.', 5000);
  if (startAt) goTo(startAt);
}

// ---------- loop ----------
const tmp = new THREE.Vector3();
const walkPos = new THREE.Vector3();
let last = performance.now(), t = 0;
function frame() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  t += dt;
  if (mode !== 'tv') {
    const ky = (keys.has('a') || keys.has('arrowleft') ? 1 : 0) - (keys.has('d') || keys.has('arrowright') ? 1 : 0);
    const kp = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    if (ky || kp) targetYaw = targetPitch = null;
    yaw += ky * dt * 1.4;
    pitch = THREE.MathUtils.clamp(pitch + kp * dt, -1.2, 1.2);
  }
  if (mode === 'title') yaw = FOCUS.entrance.yaw + Math.sin(t * 0.15) * 0.35;
  if (!drag && (Math.abs(vy) > 1e-4 || Math.abs(vp) > 1e-4)) {
    yaw += vy;
    pitch = THREE.MathUtils.clamp(pitch + vp, -1.2, 1.2);
    vy *= 0.9;
    vp *= 0.9;
  }
  if (targetYaw !== null) {
    const d = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
    yaw += d * (1 - Math.exp(-dt * 5));
    if (Math.abs(d) < 0.002) targetYaw = null;
  }
  if (targetPitch !== null) {
    pitch += (targetPitch - pitch) * (1 - Math.exp(-dt * 5));
    if (Math.abs(targetPitch - pitch) < 0.002) targetPitch = null;
  }
  if (zoomTo !== null) {
    fov += (zoomTo - fov) * (1 - Math.exp(-dt * 4));
    if (Math.abs(zoomTo - fov) < 0.05) zoomTo = null;
  }
  // walking: push in on the old view while the new one fades up
  let pos = FOCUS[here].pos;
  let walkFov = 0;
  if (moving) {
    if (moving.ready) {
      moving.t += dt / 1.1;
      const k = Math.min(moving.t, 1);
      const e = k * k * (3 - 2 * k);
      if (sky) setSkyOpacity(sky, e);
      if (skyOld) setSkyOpacity(skyOld, 1 - e * e);
      walkFov = Math.sin(e * Math.PI) * -14;
      pos = walkPos.lerpVectors(moving.from, moving.to, e);
      if (k >= 1) {
        if (skyOld) scene.remove(skyOld);
        skyOld = null;
        moving = null;
      }
    } else pos = moving.from;
  }
  camera.position.copy(pos);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake * 0.05;
    camera.position.y += (Math.random() - 0.5) * shake * 0.05;
    shake = Math.max(0, shake - dt * 1.5);
  }
  sky?.position.copy(camera.position);
  skyOld?.position.copy(camera.position);
  camera.rotation.set(pitch, yaw, 0);
  camera.fov = fov + walkFov;
  camera.updateProjectionMatrix();
  for (const o of overlays) {
    if (o.mesh.visible && t - o.screen.last >= 1 / o.screen.fps) {
      o.screen.last = t;
      o.screen.draw(t);
    }
  }
  if (mode === 'tv') {
    tv.update(dt, t);
    if (t - tvViewT > 0.08) {
      tvViewT = t;
      tvView.src = tvCanvas.toDataURL();
    }
  }
  if (mode === 'hoop') {
    meterT += dt;
    $('meter-needle').style.left = `${((Math.sin(meterT * 2.6) + 1) / 2) * 100}%`;
  }
  if (shot) {
    shot.t += dt / 0.95;
    const k = Math.min(shot.t, 1);
    ball.position.lerpVectors(shot.from, shot.to, k);
    ball.position.y += Math.sin(k * Math.PI) * 1.4;
    if (shot.t >= 1.15) {
      if (shot.make) {
        scores.hoop++;
        if (scores.hoop > scores.best) store.set('hq:hoop-best', (scores.best = scores.hoop));
        audio.swish();
        toast(`Bucket. Streak ${scores.hoop}.`, 1500);
      } else {
        scores.hoop = 0;
        audio.clank();
        toast('Off the rim. Streak reset.', 1500);
      }
      ball.visible = false;
      shot = null;
    }
  }
  // markers follow the view
  const showMarks = mode === 'look' && !moving;
  const W = innerWidth, H = innerHeight;
  const taken: [number, number][] = [];
  const place = (el: HTMLElement, p: THREE.Vector3, show: boolean, stack = false) => {
    if (!show) return void (el.style.display = 'none');
    tmp.copy(p).project(camera);
    const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.02 && Math.abs(tmp.y) < 1.02;
    el.style.display = vis ? '' : 'none';
    if (!vis) return;
    const x = ((tmp.x + 1) / 2) * W;
    let y = ((1 - tmp.y) / 2) * H;
    // place chips that would sit on top of each other one under the other
    if (stack) {
      while (taken.some(([tx, ty]) => Math.abs(tx - x) < 150 && Math.abs(ty - y) < 34)) y += 36;
      taken.push([x, y]);
    }
    el.style.transform = `translate(${x}px, ${y}px)`;
  };
  for (const [id, el] of markEls) place(el, SPOTS[id].at, showMarks && FOCUS[here].spots.includes(id));
  for (const [id, el] of goEls) place(el, tmp.copy(FOCUS[id].pos).setY(1.1).clone(), showMarks && id !== here, true);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

boot();
requestAnimationFrame(frame);
(window as unknown as { hq: unknown }).hq = { goTo, use, enter, get mode() { return mode; }, look: (y: number, p: number) => ((yaw = y), (pitch = p)) };
