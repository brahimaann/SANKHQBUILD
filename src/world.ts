import * as THREE from 'three';
import { EFFORTS, POSTERS, STATIONS, TAGS, PHOSPHOR, SIGNAL } from './data';
import * as T from './textures';
import * as S from './screens';
import { TvGame } from './tvgame';

// The warehouse, greyboxed in code. Phase 2 replaces the shell with a baked Blender .glb
// but keeps the same zone anchors, so the interactions below don't change.
//
// Plan (metres, y up). North = -z.
//   North wall .... WAR ROOM: screen wall, consoles, the desk CRT, efforts wall
//   West, north ... STUDIO: desk, monitor, mic, headphones
//   East, north ... POSTER WALL: wheat-pasted events
//   East, south ... REC CORNER: hoop, bag, couch, TV with the console
//   West, south ... DOCK: pallets of crates, rack, the bay door and dispatch bay
//   Everywhere .... graffiti on columns and walls

export const ROOM = { x: 20, z: 14, h: 11 };

export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Zone = 'warroom' | 'studio' | 'posters' | 'rec' | 'dock' | 'walls';
export type Hotspot = {
  id: string;
  zone: Zone;
  label: string; // shown after [E]
  pos: THREE.Vector3; // where the player stands to use it
  focus: THREE.Vector3; // what it is
  meshes: THREE.Object3D[]; // clickable
  view?: { pos: THREE.Vector3; look: THREE.Vector3 }; // camera lock, if any
  data?: unknown;
};

export type World = ReturnType<typeof buildWorld>;

export function buildWorld(scene: THREE.Scene, quality: 'high' | 'low') {
  const colliders: Box[] = [];
  const hotspots: Hotspot[] = [];
  const screens: S.Screen[] = [];
  const flickers: { light: THREE.PointLight | null; mat: THREE.MeshBasicMaterial; base: number; mode: 'flicker' | 'on' | 'dead'; phase: number }[] = [];
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ---------- materials ----------
  const concreteTex = T.concrete();
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  concreteTex.repeat.set(8, 6);
  const floorMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.82, metalness: 0.05 });
  const brickTex = T.brick();
  const brickMat = (rx: number, ry: number) => {
    const t = brickTex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  };
  const steel = new THREE.MeshStandardMaterial({ map: T.metal('#33393c'), roughness: 0.6, metalness: 0.6 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#1c1f21', roughness: 0.5, metalness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: '#6b5235', roughness: 0.9 });
  const pallet = new THREE.MeshStandardMaterial({ color: '#8a6a43', roughness: 0.95 });
  const black = new THREE.MeshStandardMaterial({ color: '#0e0e0e', roughness: 0.6 });
  const plastic = new THREE.MeshStandardMaterial({ color: '#9d9786', roughness: 0.6 });
  const fabric = new THREE.MeshStandardMaterial({ color: '#3a3f2f', roughness: 1 });
  const rug = new THREE.MeshStandardMaterial({ color: '#5a2620', roughness: 1 });
  const crateMat = new THREE.MeshStandardMaterial({ map: T.cardboard(), roughness: 0.9 });

  const add = <O extends THREE.Object3D>(o: O, parent: THREE.Object3D = scene) => (parent.add(o), o);
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, collide = false, parent?: THREE.Object3D) => {
    const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), parent);
    m.position.set(x, y, z);
    if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };
  const plane = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, parent?: THREE.Object3D) => {
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), parent);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    return m;
  };
  const unlit = (map: THREE.Texture, transparent = false) =>
    new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false, depthWrite: !transparent });
  const decal = (map: THREE.Texture, opacity = 0.9) =>
    new THREE.MeshStandardMaterial({ map, transparent: true, opacity, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

  // ---------- shell ----------
  const floor = plane(ROOM.x * 2, ROOM.z * 2, floorMat, 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.name = 'floor';
  const wallT = 0.6;
  const wall = (w: number, x: number, z: number, ry: number) => {
    const m = plane(w, ROOM.h, brickMat(w / 5, ROOM.h / 5), x, ROOM.h / 2, z, ry);
    return m;
  };
  wall(ROOM.x * 2, 0, -ROOM.z, 0);
  wall(ROOM.z * 2, -ROOM.x, 0, Math.PI / 2);
  wall(ROOM.z * 2, ROOM.x, 0, -Math.PI / 2);
  // south wall has the bay door gap (x -6.5..-0.5)
  wall(13.5, -13.25, ROOM.z, Math.PI);
  wall(20.5, 9.75, ROOM.z, Math.PI);
  const lintel = plane(6, ROOM.h - 4.2, brickMat(1.2, 1.4), -3.5, 4.2 + (ROOM.h - 4.2) / 2, ROOM.z, Math.PI);
  lintel.name = 'lintel';
  colliders.push(
    { minX: -ROOM.x - wallT, maxX: ROOM.x + wallT, minZ: -ROOM.z - wallT, maxZ: -ROOM.z + 0.05 },
    { minX: -ROOM.x - wallT, maxX: -ROOM.x + 0.05, minZ: -ROOM.z, maxZ: ROOM.z },
    { minX: ROOM.x - 0.05, maxX: ROOM.x + wallT, minZ: -ROOM.z, maxZ: ROOM.z },
    { minX: -ROOM.x, maxX: ROOM.x, minZ: ROOM.z - 0.05, maxZ: ROOM.z + wallT },
  );
  // roof: dark corrugated panels with two skylights
  const roof = plane(ROOM.x * 2, ROOM.z * 2, new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.9, side: THREE.DoubleSide }), 0, ROOM.h, 0);
  roof.rotation.x = Math.PI / 2;
  // trusses
  for (const z of [-10, -4, 2, 8]) {
    box(ROOM.x * 2, 0.35, 0.25, steel, 0, ROOM.h - 1.4, z);
    box(ROOM.x * 2, 0.25, 0.25, steel, 0, ROOM.h - 0.2, z);
    for (let x = -ROOM.x + 1; x < ROOM.x; x += 2.5) {
      const d = box(0.12, 1.75, 0.12, steel, x, ROOM.h - 0.8, z);
      d.rotation.z = (Math.round(x) % 2 ? 1 : -1) * 0.6;
    }
  }
  for (const x of [-12, -4, 4, 12]) box(0.18, 0.2, ROOM.z * 2, darkSteel, x, ROOM.h - 0.3, 0);
  // columns (steel I-beams on concrete footings)
  const columns: THREE.Vector3[] = [];
  for (const x of [-7.5, 7.5])
    for (const z of [-6, 2, 8.5]) {
      box(0.55, ROOM.h, 0.55, steel, x, ROOM.h / 2, z, true);
      box(0.9, 0.5, 0.9, new THREE.MeshStandardMaterial({ color: '#58574f', roughness: 1 }), x, 0.25, z, true);
      columns.push(v(x, 0, z));
    }
  // hanging cables
  const cableMat = new THREE.LineBasicMaterial({ color: '#0a0a0a' });
  const cables: { line: THREE.Line; a: THREE.Vector3; b: THREE.Vector3; sag: number; phase: number }[] = [];
  const cable = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    const g = new THREE.BufferGeometry().setFromPoints(new Array(16).fill(0).map(() => new THREE.Vector3()));
    const line = add(new THREE.Line(g, cableMat));
    cables.push({ line, a, b, sag, phase: Math.random() * 6 });
  };
  cable(v(-12, ROOM.h - 1.4, -10), v(-4, ROOM.h - 1.4, -4), 2.2);
  cable(v(4, ROOM.h - 1.4, 2), v(12, ROOM.h - 1.4, 8), 2.8);
  cable(v(-4, ROOM.h - 1.4, 8), v(4, ROOM.h - 1.4, 8), 1.6);
  cable(v(12, ROOM.h - 1.4, -10), v(18, ROOM.h - 1.4, -4), 2);

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight('#6a6660', '#2a221a', 0.9));
  const ambientFill = new THREE.AmbientLight('#ffffff', 0.18);
  scene.add(ambientFill);
  const lampSpots: [number, number, 'on' | 'flicker' | 'dead'][] = [
    [-12, -9, 'on'], [0, -9, 'on'], [12, -9, 'flicker'],
    [-12, 0, 'on'], [0, 0, 'dead'], [12, 0, 'on'],
    [-12, 9, 'on'], [0, 8, 'flicker'], [12, 9, 'on'],
  ];
  const lightBudget = quality === 'high' ? 9 : 5;
  let lightsUsed = 0;
  for (const [x, z, mode] of lampSpots) {
    const y = ROOM.h - 3.2;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8), black)).position.set(x, y + 1.3, z);
    const shade = add(new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.6, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#2c3530', metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })));
    shade.position.set(x, y + 0.3, z);
    const bulbMat = new THREE.MeshBasicMaterial({ color: mode === 'dead' ? '#222' : '#ffd9a0', toneMapped: false });
    add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), bulbMat)).position.set(x, y + 0.05, z);
    let light: THREE.PointLight | null = null;
    if (mode !== 'dead' && lightsUsed < lightBudget) {
      light = add(new THREE.PointLight('#ffc98a', 110, 26, 1.5));
      light.position.set(x, y - 0.3, z);
      lightsUsed++;
    }
    // pool of light on the floor (cheap fake)
    if (mode !== 'dead') {
      const pool = plane(7, 7, new THREE.MeshBasicMaterial({ map: radial('#ffcf8a'), transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }), x, 0.02, z);
      pool.rotation.x = -Math.PI / 2;
    }
    flickers.push({ light, mat: bulbMat, base: 110, mode, phase: Math.random() * 10 });
  }
  // fluorescent tubes over the war room
  for (const x of [-6, -2, 2, 6]) {
    const tubeMat = new THREE.MeshBasicMaterial({ color: '#dff4ff', toneMapped: false });
    box(1.8, 0.08, 0.12, tubeMat, x, 9.6, -8.5);
    box(1.9, 0.05, 0.3, darkSteel, x, 9.68, -8.5);
    flickers.push({ light: null, mat: tubeMat, base: 1, mode: x === 2 ? 'flicker' : 'on', phase: x });
  }
  const greenWash = add(new THREE.PointLight(PHOSPHOR, 25, 14, 1.5));
  greenWash.position.set(0, 4.5, -11);
  // night outside the bay door
  const outside = add(new THREE.PointLight('#5f7da8', 30, 14, 1.4));
  outside.position.set(-3.5, 3, ROOM.z + 2);
  const night = plane(8, 6, new THREE.MeshBasicMaterial({ color: '#0d1626' }), -3.5, 3, ROOM.z + 3, Math.PI);
  night.name = 'night';

  // skylight shafts
  const shafts: THREE.Mesh[] = [];
  for (const [x, z] of [[-4, -1], [6, 5]]) {
    plane(3, 3, new THREE.MeshBasicMaterial({ color: '#2b3d55', toneMapped: false }), x, ROOM.h - 0.01, z).rotation.x = Math.PI / 2;
    const shaft = add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, ROOM.h, 4, 1, true), new THREE.MeshBasicMaterial({ color: '#7b9cc4', transparent: true, opacity: 0.02, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    shaft.position.set(x + 0.8, ROOM.h / 2, z + 0.4);
    shaft.rotation.set(0.08, Math.PI / 4, 0.12);
    shafts.push(shaft);
  }

  // ---------- WAR ROOM ----------
  const wr = new THREE.Group();
  scene.add(wr);
  const map = S.warMap();
  screens.push(map);
  // screen wall: one big map + side panels, like the ops floor
  box(17.5, 6.4, 0.3, darkSteel, 0, 5.6, -ROOM.z + 0.3, true, wr);
  plane(8.2, 4.1, unlit(map.texture), 0, 6.2, -ROOM.z + 0.47, 0, wr);
  const side = [S.opsBoard(), S.radar(), S.clocks(), S.logoScreen()];
  screens.push(...side);
  const sidePos: [number, number][] = [[-6.4, 7.2], [-6.4, 4.8], [6.4, 7.2], [6.4, 4.8]];
  side.forEach((s, i) => plane(3.6, 2.2, unlit(s.texture), sidePos[i][0], sidePos[i][1], -ROOM.z + 0.47, 0, wr));
  const sign = plane(6, 0.6, unlit(T.signTexture('SANKTUARY // HQ')), 0, 8.95, -ROOM.z + 0.47, 0, wr);
  sign.name = 'hq-sign';
  // console rows (green CRTs), two rows with an aisle
  const consoleCrts: S.Screen[] = [];
  for (const row of [{ z: -10.2, y: 0 }, { z: -8.2, y: 0 }]) {
    for (const x of [-6.2, -3.6, 3.6, 6.2]) {
      box(2.2, 0.9, 1, darkSteel, x, 0.45, row.z, true, wr);
      box(2.3, 0.06, 1.1, black, x, 0.93, row.z, false, wr);
      const mon = box(0.8, 0.6, 0.6, plastic, x, 1.3, row.z - 0.15, false, wr);
      mon.name = 'console-crt';
      const sc = consoleCrts.length % 2 ? S.radar() : S.opsBoard();
      if (consoleCrts.length < 4) {
        consoleCrts.push(sc);
        screens.push(sc);
      }
      plane(0.62, 0.46, unlit(consoleCrts[consoleCrts.length - 1].texture), x, 1.32, row.z + 0.16, 0, wr);
      for (let k = 0; k < 6; k++) {
        const lamp = box(0.06, 0.03, 0.06, new THREE.MeshBasicMaterial({ color: k % 3 ? '#1d3a26' : PHOSPHOR, toneMapped: false }), x - 0.9 + k * 0.12, 0.97, row.z + 0.4, false, wr);
        lamp.name = 'lamp';
      }
    }
  }
  // the desk with the CRT that runs the 2D OS
  const deskZ = -5.6;
  box(2.6, 0.08, 1.2, wood, 0, 0.78, deskZ, true, wr);
  for (const dx of [-1.2, 1.2]) box(0.08, 0.78, 1.1, darkSteel, dx, 0.39, deskZ, false, wr);
  const crtBody = box(0.9, 0.75, 0.8, plastic, 0, 1.2, deskZ - 0.1, false, wr);
  const crt = S.deskCrt();
  screens.push(crt);
  const crtScreen = plane(0.66, 0.5, unlit(crt.texture), 0, 1.24, deskZ + 0.31, 0, wr);
  box(0.9, 0.04, 0.3, black, 0, 0.83, deskZ + 0.35, false, wr); // keyboard
  box(0.5, 0.45, 0.5, fabric, 0, 0.45, deskZ + 1.1, false, wr); // stool
  hotspots.push({
    id: 'crt',
    zone: 'warroom',
    label: 'Sit at the terminal (2D OS)',
    pos: v(0, 0, deskZ + 1.5),
    focus: v(0, 1.24, deskZ + 0.31),
    meshes: [crtBody, crtScreen],
    view: { pos: v(0, 1.3, deskZ + 1.05), look: v(0, 1.24, deskZ + 0.3) },
  });
  hotspots.push({
    id: 'map',
    zone: 'warroom',
    label: 'Look at the station map',
    pos: v(0, 0, -6.8),
    focus: v(0, 6.2, -ROOM.z + 0.5),
    meshes: [],
    view: { pos: v(0, 5.4, -6.2), look: v(0, 6.1, -ROOM.z) },
  });
  // efforts wall: corkboard with pinned ops and red string, north wall west side
  const cork = new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 1 });
  const ex = -14.5, ez = -ROOM.z + 0.15;
  box(8.4, 3.6, 0.1, cork, ex, 2.9, ez, false, wr);
  const cardPos: THREE.Vector3[] = [];
  EFFORTS.forEach((e, i) => {
    const cx = ex - 3.1 + (i % 4) * 2.05, cy = 3.8 - Math.floor(i / 4) * 1.6;
    const card = plane(1.6, 1.05, new THREE.MeshStandardMaterial({ map: T.effortCard(e.code, e.title, e.body), roughness: 0.9 }), cx, cy, ez + 0.07, 0, wr);
    card.rotation.z = (Math.random() - 0.5) * 0.08;
    card.userData.effort = i;
    cardPos.push(v(cx, cy + 0.42, ez + 0.09));
    box(0.06, 0.06, 0.04, new THREE.MeshStandardMaterial({ color: '#b3261e' }), cx, cy + 0.42, ez + 0.09, false, wr);
  });
  const stringPts: THREE.Vector3[] = [0, 5, 2, 7, 3, 4, 1, 6].map((i) => cardPos[i]);
  add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(stringPts), new THREE.LineBasicMaterial({ color: '#c0281e' })), wr);
  const effortsLabel = plane(8.4, 0.5, unlit(T.signTexture('ACTIVE OPERATIONS', '#e6dfcc', 1024, 96)), ex, 5.05, ez + 0.06, 0, wr);
  effortsLabel.name = 'efforts-label';
  hotspots.push({
    id: 'efforts',
    zone: 'warroom',
    label: 'Read the operations wall',
    pos: v(ex, 0, -10.5),
    focus: v(ex, 3, ez),
    meshes: wr.children.filter((c) => c.userData.effort !== undefined),
    view: { pos: v(ex, 3, -8.2), look: v(ex, 3, ez) },
  });

  // ---------- STUDIO (west, north) ----------
  const st = new THREE.Group();
  scene.add(st);
  const sx = -17.6, sz = -2.5;
  const rugM = plane(6, 5, rug, sx + 0.8, 0.01, sz, 0, st);
  rugM.rotation.x = -Math.PI / 2;
  // acoustic foam on the wall
  const foam = new THREE.MeshStandardMaterial({ color: '#202421', roughness: 1 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) box(0.12, 0.9, 0.9, foam, -ROOM.x + 0.08, 1.6 + j * 1, sz - 2 + i * 1, false, st);
  box(1.2, 0.08, 2.8, wood, sx, 0.8, sz, true, st); // desk against west wall
  for (const dz of [-1.3, 1.3]) box(1.1, 0.8, 0.08, darkSteel, sx, 0.4, sz + dz, false, st);
  const studioScreen = S.studioScreen(
    () => audioHooks.levels(),
    () => audioHooks.title(),
  );
  screens.push(studioScreen);
  const monitor = box(0.08, 0.7, 1.3, black, sx - 0.35, 1.35, sz, false, st);
  plane(1.18, 0.62, unlit(studioScreen.texture), sx - 0.3, 1.35, sz, Math.PI / 2, st);
  box(0.1, 0.3, 0.1, black, sx - 0.38, 0.95, sz, false, st);
  for (const dz of [-1.05, 1.05]) {
    box(0.35, 0.5, 0.35, black, sx - 0.2, 1.08, sz + dz, false, st); // monitors (speakers)
    add(new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), new THREE.MeshStandardMaterial({ color: '#333', metalness: 0.5 })), st).position.set(sx - 0.02, 1.13, sz + dz);
    st.children[st.children.length - 1].rotation.y = Math.PI / 2;
  }
  // beat machine pads
  box(0.4, 0.05, 0.5, new THREE.MeshStandardMaterial({ color: '#2a2a2a' }), sx + 0.25, 0.86, sz - 0.5, false, st);
  for (let i = 0; i < 16; i++) box(0.07, 0.02, 0.07, new THREE.MeshBasicMaterial({ color: i % 5 ? '#3a5a44' : PHOSPHOR, toneMapped: false }), sx + 0.12 + (i % 4) * 0.09, 0.9, sz - 0.65 + Math.floor(i / 4) * 0.1, false, st);
  // headphones on a stand
  const hpStand = box(0.04, 0.35, 0.04, darkSteel, sx + 0.3, 1.0, sz + 0.55, false, st);
  const headphones = add(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20, Math.PI), black), st);
  headphones.position.set(sx + 0.3, 1.18, sz + 0.55);
  headphones.rotation.y = Math.PI / 2;
  for (const d of [-0.13, 0.13]) {
    const cup = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14), black), st);
    cup.position.set(sx + 0.3, 1.16, sz + 0.55 + d);
    cup.rotation.x = Math.PI / 2;
  }
  // condenser mic on a boom stand, with a pop filter
  const micBase = v(sx + 1.6, 0, sz - 1.3);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6), darkSteel), st).position.set(micBase.x, 0.8, micBase.z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 16), darkSteel), st).position.set(micBase.x, 0.02, micBase.z);
  const mic = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 12), new THREE.MeshStandardMaterial({ color: '#b9b9b9', metalness: 0.8, roughness: 0.3 })), st);
  mic.position.set(micBase.x, 1.65, micBase.z);
  const pop = add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 24), black), st);
  pop.position.set(micBase.x + 0.18, 1.65, micBase.z);
  pop.rotation.y = Math.PI / 2;
  colliders.push({ minX: micBase.x - 0.25, maxX: micBase.x + 0.25, minZ: micBase.z - 0.25, maxZ: micBase.z + 0.25 });
  // couch along the back of the studio
  box(1, 0.45, 2.6, fabric, sx + 0.2, 0.25, sz + 3.4, true, st);
  box(0.25, 0.5, 2.6, fabric, sx - 0.3, 0.7, sz + 3.4, false, st);
  const onAir = plane(1.6, 0.4, unlit(T.signTexture('ON AIR', '#ff4b3a', 512, 128)), -ROOM.x + 0.1, 4.6, sz, Math.PI / 2, st);
  onAir.name = 'on-air';
  hotspots.push({
    id: 'headphones',
    zone: 'studio',
    label: 'Put on the headphones',
    pos: v(sx + 1.4, 0, sz + 0.5),
    focus: headphones.position.clone(),
    meshes: [headphones, hpStand],
    view: { pos: v(sx + 1.5, 1.55, sz + 0.2), look: v(sx - 0.3, 1.3, sz) },
  });
  hotspots.push({
    id: 'computer',
    zone: 'studio',
    label: 'Next track',
    pos: v(sx + 1.4, 0, sz - 0.4),
    focus: v(sx - 0.3, 1.35, sz),
    meshes: [monitor],
  });
  hotspots.push({
    id: 'mic',
    zone: 'studio',
    label: 'Step up to the mic',
    pos: v(micBase.x + 0.6, 0, micBase.z),
    focus: mic.position.clone(),
    meshes: [mic, pop],
    view: { pos: v(micBase.x + 0.9, 1.7, micBase.z + 0.3), look: mic.position.clone() },
  });

  // ---------- POSTER WALL (east, north) ----------
  const posterMeshes: THREE.Mesh[] = [];
  POSTERS.forEach((p, i) => {
    const pz = -12 + i * 1.75 + (i % 2) * 0.15, py = 2.3 + (i % 2) * 0.5;
    const m = plane(1.45, 2.05, new THREE.MeshStandardMaterial({ map: T.posterTexture(p), roughness: 0.95 }), ROOM.x - 0.04, py, pz, -Math.PI / 2);
    m.rotation.z = (Math.random() - 0.5) * 0.06;
    m.userData.poster = i;
    posterMeshes.push(m);
    // duplicate layered under it, like a wall that's been pasted over and over
    const under = plane(1.45, 2.05, new THREE.MeshStandardMaterial({ map: T.posterTexture(POSTERS[(i + 2) % POSTERS.length]), roughness: 1, color: '#8d877a' }), ROOM.x - 0.02, py + 0.6, pz + 0.5, -Math.PI / 2);
    under.rotation.z = 0.05;
  });
  POSTERS.forEach((p, i) => {
    const m = posterMeshes[i];
    hotspots.push({
      id: `poster-${i}`,
      zone: 'posters',
      label: `Read: ${p.head.replace('\n', ' ')}`,
      pos: v(ROOM.x - 2.2, 0, m.position.z),
      focus: m.position.clone(),
      meshes: [m],
      view: { pos: v(ROOM.x - 2.4, m.position.y, m.position.z), look: m.position.clone() },
      data: p,
    });
  });

  // ---------- REC CORNER (east, south) ----------
  const rc = new THREE.Group();
  scene.add(rc);
  // painted court lines
  const courtMat = new THREE.MeshBasicMaterial({ color: '#c9c2a8', transparent: true, opacity: 0.35 });
  const keyLine = plane(5, 0.08, courtMat, 17.5, 0.015, 3.3, 0, rc);
  keyLine.rotation.x = -Math.PI / 2;
  const arc = add(new THREE.Mesh(new THREE.RingGeometry(1.75, 1.83, 32, 1, Math.PI / 2, Math.PI), courtMat), rc);
  arc.rotation.x = -Math.PI / 2;
  arc.position.set(15, 0.016, 5);
  // hoop on the east wall
  const hoopX = ROOM.x - 0.95, hoopY = 3.05, hoopZ = 5;
  box(0.06, 1.05, 1.8, new THREE.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.4, transparent: true, opacity: 0.85 }), ROOM.x - 0.5, 3.55, hoopZ, false, rc);
  box(0.5, 0.08, 0.08, darkSteel, ROOM.x - 0.25, 3.3, hoopZ, false, rc);
  const rim = add(new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: '#e0471d', metalness: 0.5 })), rc);
  rim.position.set(hoopX, hoopY, hoopZ);
  rim.rotation.x = Math.PI / 2;
  const net = add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.4, 12, 3, true), new THREE.MeshBasicMaterial({ color: '#eee', wireframe: true, transparent: true, opacity: 0.6 })), rc);
  net.position.set(hoopX, hoopY - 0.2, hoopZ);
  const board = S.scoreboard(() => scores.get());
  screens.push(board);
  plane(2.2, 0.8, unlit(board.texture), ROOM.x - 0.06, 5.2, hoopZ, -Math.PI / 2, rc);
  const ball = add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#c8571f', roughness: 0.7 })), rc);
  ball.position.set(15.6, 0.12, 4.2);
  hotspots.push({
    id: 'hoop',
    zone: 'rec',
    label: 'Shoot around',
    pos: v(15, 0, hoopZ),
    focus: rim.position.clone(),
    meshes: [rim, net, ball],
  });
  // heavy bag hanging from the truss
  const bagPivot = add(new THREE.Group(), rc);
  bagPivot.position.set(12, ROOM.h - 1.5, 10.5);
  const chain = add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, ROOM.h - 1.5 - 2.3), darkSteel), bagPivot);
  chain.position.y = -(ROOM.h - 1.5 - 2.3) / 2;
  const bag = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 8, 16), new THREE.MeshStandardMaterial({ color: '#5c1d16', roughness: 0.55 })), bagPivot);
  bag.position.y = -(ROOM.h - 1.5 - 2.3) - 0.7;
  colliders.push({ minX: 11.6, maxX: 12.4, minZ: 10.1, maxZ: 10.9 });
  hotspots.push({ id: 'bag', zone: 'rec', label: 'Hit the bag', pos: v(12, 0, 9.4), focus: v(12, 1.4, 10.5), meshes: [bag] });
  // couch, TV on a crate stand, PS2-style tower and a handheld
  const tvx = 16.5, tvz = ROOM.z - 0.7;
  box(1.6, 0.7, 0.6, pallet, tvx, 0.35, tvz, true, rc);
  const tvBody = box(1.05, 0.85, 0.75, new THREE.MeshStandardMaterial({ color: '#2a2a28', roughness: 0.5 }), tvx, 1.13, tvz, false, rc);
  const tv = new TvGame();
  const tvScreen = plane(0.8, 0.6, unlit(tv.texture), tvx, 1.16, tvz - 0.38, Math.PI, rc);
  box(0.55, 0.12, 0.42, black, tvx - 0.45, 0.76, tvz + 0.05, false, rc).name = 'console'; // the console, lying flat
  box(0.22, 0.03, 0.14, new THREE.MeshStandardMaterial({ color: '#8f9aa6' }), tvx + 0.5, 0.72, tvz - 0.2, false, rc).name = 'handheld';
  box(2.4, 0.45, 1, new THREE.MeshStandardMaterial({ color: '#4b3a2a', roughness: 1 }), tvx, 0.25, tvz - 3, true, rc);
  box(2.4, 0.5, 0.25, new THREE.MeshStandardMaterial({ color: '#4b3a2a', roughness: 1 }), tvx, 0.7, tvz - 3.4, false, rc);
  hotspots.push({
    id: 'tv',
    zone: 'rec',
    label: 'Play SIGNAL RUN on the TV',
    pos: v(tvx, 0, tvz - 2),
    focus: tvScreen.position.clone(),
    meshes: [tvBody, tvScreen],
    view: { pos: v(tvx, 1.35, tvz - 1.55), look: v(tvx, 1.12, tvz) },
  });

  // ---------- DOCK (west, south) + bay door ----------
  const dk = new THREE.Group();
  scene.add(dk);
  const crates: THREE.Mesh[] = [];
  const crateGeo = new THREE.BoxGeometry(0.6, 0.45, 0.45);
  const palletSpots: [number, number][] = [[-17.5, 7], [-17.5, 10.5], [-14, 11.8]];
  palletSpots.forEach(([px, pz], pi) => {
    box(1.3, 0.14, 1.1, pallet, px, 0.07, pz, true, dk);
    for (let i = 0; i < 6 + pi; i++) {
      const c = add(new THREE.Mesh(crateGeo, crateMat), dk);
      c.position.set(px - 0.32 + (i % 2) * 0.64, 0.37 + Math.floor(i / 4) * 0.46, pz - 0.24 + (Math.floor(i / 2) % 2) * 0.48);
      c.rotation.y = (Math.random() - 0.5) * 0.15;
      c.userData.home = c.position.clone();
      crates.push(c);
    }
  });
  // a wall of shipping boxes against the west wall (set dressing, not pickable)
  const bigBox = new THREE.BoxGeometry(1, 0.8, 0.9);
  for (let i = 0; i < 18; i++) {
    const b = add(new THREE.Mesh(bigBox, crateMat), dk);
    b.position.set(-19.4 + (i % 2) * 0.05, 0.4 + Math.floor(i / 6) * 0.8, 3 + (i % 6) * 0.95);
    b.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.1;
  }
  colliders.push({ minX: -ROOM.x, maxX: -18.8, minZ: 2.4, maxZ: 8.6 });
  // garment rack (Shop)
  const rackX = -13, rackZ = 6;
  box(0.04, 1.7, 0.04, darkSteel, rackX - 1, 0.85, rackZ, false, dk);
  box(0.04, 1.7, 0.04, darkSteel, rackX + 1, 0.85, rackZ, false, dk);
  box(2.1, 0.04, 0.04, darkSteel, rackX, 1.7, rackZ, false, dk);
  colliders.push({ minX: rackX - 1.1, maxX: rackX + 1.1, minZ: rackZ - 0.35, maxZ: rackZ + 0.35 });
  const shirts: THREE.Mesh[] = [];
  ['#e9e2cf', '#111', SIGNAL, '#7a1f1a', '#e9e2cf', '#222'].forEach((c, i) => {
    const s = box(0.04, 0.8, 0.6, new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), rackX - 0.8 + i * 0.32, 1.25, rackZ, false, dk);
    s.rotation.y = 0.15;
    shirts.push(s);
  });
  hotspots.push({ id: 'shop', zone: 'dock', label: 'Check the rack (Shop)', pos: v(rackX, 0, rackZ - 1.2), focus: v(rackX, 1.2, rackZ), meshes: shirts });
  hotspots.push({ id: 'crate', zone: 'dock', label: 'Pick up a crate', pos: v(-16, 0, 9), focus: v(-17.5, 0.6, 9), meshes: crates });
  // roll-up door, half open
  const door = box(6, 2.6, 0.12, new THREE.MeshStandardMaterial({ map: T.metal('#4b5154'), roughness: 0.6, metalness: 0.5 }), -3.5, 4.2 + 1.3, ROOM.z - 0.05, false, dk);
  for (let i = 0; i < 9; i++) box(6.02, 0.03, 0.14, darkSteel, -3.5, 2.95 + i * 0.3, ROOM.z - 0.05, false, dk);
  door.name = 'door';
  colliders.push({ minX: -6.6, maxX: -0.4, minZ: ROOM.z - 0.3, maxZ: ROOM.z + 2 });
  const bay = plane(4.6, 2.2, new THREE.MeshBasicMaterial({ map: T.floorPaint('DISPATCH'), transparent: true, opacity: 0.85, depthWrite: false }), -3.5, 0.02, ROOM.z - 1.4);
  bay.rotation.x = -Math.PI / 2;
  const dispatch = S.dispatchBoard(() => dock.get());
  screens.push(dispatch);
  plane(2, 1.25, unlit(dispatch.texture), -8.3, 2.4, ROOM.z - 0.05, Math.PI, dk);
  hotspots.push({ id: 'dispatch', zone: 'dock', label: 'Dispatch the crate', pos: v(-3.5, 0, ROOM.z - 1.6), focus: v(-3.5, 1, ROOM.z), meshes: [bay] });

  // ---------- GRAFFITI ----------
  const tagMeshes: THREE.Mesh[] = [];
  const tagSpots: { x: number; y: number; z: number; ry: number; w: number }[] = [
    { x: 12, y: 3.2, z: ROOM.z - 0.03, ry: Math.PI, w: 5 }, // south wall, rec side
    { x: -12, y: 4.5, z: ROOM.z - 0.03, ry: Math.PI, w: 6 },
    { x: -ROOM.x + 0.03, y: 4.6, z: 8, ry: Math.PI / 2, w: 5 }, // west wall by the dock
    { x: 7.5, y: 2, z: 2 + 0.29, ry: 0, w: 1.9 }, // columns
    { x: -7.5, y: 2.3, z: -6 + 0.29, ry: 0, w: 1.9 },
    { x: -7.5 + 0.29, y: 1.8, z: 8.5, ry: Math.PI / 2, w: 1.9 },
    { x: 7.5 - 0.29, y: 2.2, z: -6, ry: -Math.PI / 2, w: 1.9 },
    { x: ROOM.x - 0.03, y: 7, z: -4, ry: -Math.PI / 2, w: 6 },
  ];
  TAGS.forEach((tag, i) => {
    const sp = tagSpots[i % tagSpots.length];
    const m = plane(sp.w, sp.w / 2, decal(T.tagTexture(tag)), sp.x, sp.y, sp.z, sp.ry);
    m.userData.tag = i;
    tagMeshes.push(m);
    const n = new THREE.Vector3(Math.sin(sp.ry), 0, Math.cos(sp.ry));
    const stand = m.position.clone().addScaledVector(n, 2.2);
    stand.y = 0;
    hotspots.push({
      id: `tag-${i}`,
      zone: 'walls',
      label: `Who did this? (${tag.text.replace('\n', ' ')})`,
      pos: stand.clamp(v(-ROOM.x + 0.8, 0, -ROOM.z + 0.8), v(ROOM.x - 0.8, 0, ROOM.z - 0.8)),
      focus: m.position.clone(),
      meshes: [m],
      data: tag,
    });
  });
  // the big pixel S mural on the south wall, high up
  plane(6, 6, decal(T.muralTexture(), 0.85), 3, 6.5, ROOM.z - 0.03, Math.PI);

  // ---------- dust ----------
  const dustN = quality === 'high' ? 1800 : 600;
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dp[i * 3] = (Math.random() - 0.5) * ROOM.x * 2;
    dp[i * 3 + 1] = Math.random() * ROOM.h;
    dp[i * 3 + 2] = (Math.random() - 0.5) * ROOM.z * 2;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, color: '#ffe8c0', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, map: radial('#ffffff') })));

  // ---------- state the screens read ----------
  const scores = {
    hoop: 0,
    best: Number(localStorage.getItem('hq:hoop-best') || 0),
    bag: Number(localStorage.getItem('hq:bag') || 0),
    get() {
      return { hoop: this.hoop, best: this.best, bag: this.bag };
    },
  };
  const dock = {
    sent: Number(localStorage.getItem('hq:sent') || 0),
    get() {
      return { sent: this.sent, last: this.sent ? STATIONS[(this.sent - 1) % STATIONS.length].code : '---', next: STATIONS[this.sent % STATIONS.length].name.toUpperCase() };
    },
  };
  const audioHooks = { levels: (): Uint8Array | null => null, title: () => 'OFF AIR' };

  const tmp = new THREE.Vector3();
  function update(t: number, dt: number) {
    for (const s of screens) {
      if (t - s.last >= 1 / s.fps) {
        s.last = t;
        s.draw(t);
      }
    }
    tv.update(dt, t);
    let flickerLevel = 0;
    for (const f of flickers) {
      if (f.mode !== 'flicker') continue;
      const p = t * 1.3 + f.phase;
      const on = Math.sin(p * 7.3) + Math.sin(p * 13.1) * 0.6 + Math.sin(p * 2.1) > -0.4 || Math.random() < 0.02;
      const level = on ? 1 : 0.05;
      f.mat.color.setScalar(level).multiply(new THREE.Color(f.base === 1 ? '#dff4ff' : '#ffd9a0'));
      if (f.light) f.light.intensity = f.base * level;
      flickerLevel = Math.max(flickerLevel, on ? 1 : 0);
    }
    for (const c of cables) {
      const pos = c.line.geometry.attributes.position as THREE.BufferAttribute;
      const sway = Math.sin(t * 0.6 + c.phase) * 0.15;
      for (let i = 0; i < 16; i++) {
        const k = i / 15;
        tmp.lerpVectors(c.a, c.b, k);
        const s = Math.sin(k * Math.PI);
        pos.setXYZ(i, tmp.x + s * sway, tmp.y - s * c.sag, tmp.z + s * sway * 0.5);
      }
      pos.needsUpdate = true;
    }
    const dpos = dustGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustN; i++) {
      let y = dpos.getY(i) + dt * 0.05;
      if (y > ROOM.h) y = 0;
      dpos.setY(i, y);
      dpos.setX(i, dpos.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.03);
    }
    dpos.needsUpdate = true;
    dust.rotation.y = Math.sin(t * 0.05) * 0.01;
    shafts.forEach((s, i) => ((s.material as THREE.MeshBasicMaterial).opacity = 0.018 + Math.sin(t * 0.4 + i) * 0.006));
    return flickerLevel;
  }

  return {
    colliders,
    hotspots,
    update,
    refs: { bagPivot, bag, ball, rim, net, crates, tv, hoop: v(hoopX, hoopY, hoopZ), door, columns },
    scores,
    dock,
    audioHooks,
  };
}

function radial(color: string) {
  const [c, g] = T.canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return T.tex(c);
}
