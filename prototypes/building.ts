// The building, v2 (2026-12-15, after Brahima's cutaway refs: a chemist's lair, a boxing gym, a biker hideout).
// Not one hall any more: a sunken command pit around the war table, a steel loft over the entrance with a
// stair up the south wall, rooms carved out with a chain-link cage, a stud wall, a glass booth and a brick
// half wall, and a ceiling full of pipe, tray and tube light. Everything here is in world metres (it is
// built before the room shrink). The overview becomes a cutaway: from above the roof, everything over the
// cut height is clipped away and the wall tops get caps, like the drawings.
import * as THREE from 'three';

export type Kit = {
  scene: THREE.Scene;
  pbr: (set: string, rx: number, ry: number, o?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial;
  floor: THREE.Mesh;
  floorMat: THREE.Material;
  RX: number;
  RZ: number;
  H: number;
};

// the pit, in world metres
export const PIT = { x0: -1.6, x1: 2.8, z0: -3.7, z1: -1.1, d: 0.45 };
// the loft deck
export const LOFT = { x0: -2.4, x1: 2.6, z0: 3.0, y: 2.6 };
export const CUT = 3.75;

let seed = 5;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...rep);
  t.anisotropy = 8;
  return t;
}

export function building(k: Kit) {
  const { scene, pbr, RX, RZ, H } = k;
  const root = new THREE.Group();
  root.name = 'building-v2';
  scene.add(root);
  const add = <T extends THREE.Object3D>(o: T) => (root.add(o), o);
  const bx = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return add(m);
  };
  const cyl = (rad: number, len: number, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, seg = 10) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, a.distanceTo(b), seg), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.receiveShadow = true;
    return add(m);
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ---- materials ----
  const galv = new THREE.MeshStandardMaterial({ color: '#868b90', metalness: 0.8, roughness: 0.45 });
  const blackSteel = pbr('rusty_metal_02', 1, 2, { color: '#3b3733', roughness: 0.75 });
  const concrete = pbr('concrete_floor_worn_001', 2, 0.5, { metalness: 0, roughness: 1, color: '#77726a' });
  const planks = pbr('dark_wooden_planks', 3, 1, { metalness: 0, roughness: 0.9 });
  const ply = pbr('plywood', 2, 1, { metalness: 0, roughness: 0.9 });
  const halfBrick = pbr('red_brick_03', 1.6, 0.55, { metalness: 0 });
  const hazard = canvasTex(256, 32, (g) => {
    g.fillStyle = '#d9b22a';
    g.fillRect(0, 0, 256, 32);
    g.fillStyle = '#141210';
    for (let x = -32; x < 288; x += 32) {
      g.beginPath();
      g.moveTo(x, 32);
      g.lineTo(x + 16, 32);
      g.lineTo(x + 32, 0);
      g.lineTo(x + 16, 0);
      g.fill();
    }
    // worn by boots
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) g.fillRect(r() * 256, r() * 32, 1 + r() * 5, 1 + r() * 2);
  });
  const hazardMat = (len: number) => {
    const t = hazard.clone();
    t.needsUpdate = true;
    t.repeat.set(len / 0.5, 1);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: true, alphaTest: 0.2 });
  };
  const strip = (x: number, z: number, len: number, w: number, rotY: number, y = 0.003) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), hazardMat(len));
    m.rotation.set(-Math.PI / 2, rotY, 0, 'YXZ');
    m.position.set(x, y, z);
    m.receiveShadow = true;
    return add(m);
  };

  // ======== the floor gets a hole: the command pit ========
  {
    const W = RX * 2 + 4, D = RZ * 2 + 6;
    const ly = (z: number) => 1 - z; // plane local y for a world z (floor centre z = 1, rotated -90° on x)
    const shape = new THREE.Shape([V(-W / 2, -D / 2, 0), V(W / 2, -D / 2, 0), V(W / 2, D / 2, 0), V(-W / 2, D / 2, 0)].map((v) => new THREE.Vector2(v.x, v.y)));
    shape.holes.push(new THREE.Path([new THREE.Vector2(PIT.x0, ly(PIT.z1)), new THREE.Vector2(PIT.x1, ly(PIT.z1)), new THREE.Vector2(PIT.x1, ly(PIT.z0)), new THREE.Vector2(PIT.x0, ly(PIT.z0))]));
    const uvFix = (g: THREE.BufferGeometry) => {
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / D + 0.5);
      return g;
    };
    k.floor.geometry.dispose();
    k.floor.geometry = uvFix(new THREE.ShapeGeometry(shape));
    // pit floor, same material so the concrete and the wet spots run on
    const pf = new THREE.Mesh(uvFix(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(PIT.x0, ly(PIT.z1)), new THREE.Vector2(PIT.x1, ly(PIT.z1)), new THREE.Vector2(PIT.x1, ly(PIT.z0)), new THREE.Vector2(PIT.x0, ly(PIT.z0))]))), k.floorMat);
    pf.rotation.x = -Math.PI / 2;
    pf.position.set(0, -PIT.d, 1);
    pf.receiveShadow = true;
    add(pf);
    // poured walls of the pit
    const wx = PIT.x1 - PIT.x0, wz = PIT.z1 - PIT.z0, cx = (PIT.x0 + PIT.x1) / 2, cz = (PIT.z0 + PIT.z1) / 2;
    bx(wx + 0.2, PIT.d, 0.1, concrete, cx, -PIT.d / 2, PIT.z0 - 0.05);
    bx(wx + 0.2, PIT.d, 0.1, concrete, cx, -PIT.d / 2, PIT.z1 + 0.05);
    bx(0.1, PIT.d, wz, concrete, PIT.x0 - 0.05, -PIT.d / 2, cz);
    bx(0.1, PIT.d, wz, concrete, PIT.x1 + 0.05, -PIT.d / 2, cz);
    // three risers down on the south side, toward the lounge
    const sx = 0.6, sw = 1.3, step = PIT.d / 3;
    for (let i = 0; i < 2; i++) {
      const top = -step * (i + 1), z0 = PIT.z1 - 0.26 * i, z1 = z0 - 0.26;
      bx(sw, PIT.d + top, z0 - z1, concrete, sx, (top - PIT.d) / 2, (z0 + z1) / 2, true);
      strip(sx, z0 - 0.035, sw, 0.06, 0, top + 0.002);
    }
    // hazard edge around the rim (not across the stair mouth) and on the floor above the steps
    strip(cx, PIT.z0 - 0.06, wx + 0.24, 0.1, 0);
    strip(PIT.x0 - 0.06, cz, wz, 0.1, Math.PI / 2);
    strip(PIT.x1 + 0.06, cz, wz, 0.1, Math.PI / 2);
    strip((PIT.x0 + sx - sw / 2) / 2 - 0.06, PIT.z1 + 0.06, sx - sw / 2 - PIT.x0 + 0.12, 0.1, 0);
    strip((PIT.x1 + sx + sw / 2) / 2 + 0.06, PIT.z1 + 0.06, PIT.x1 - sx - sw / 2 + 0.12, 0.1, 0);
    strip(sx, PIT.z1 + 0.05, sw, 0.06, 0);
    // pipe railing on the rim, open at the steps
    const rail = (a: THREE.Vector3, b: THREE.Vector3) => {
      const n = Math.max(1, Math.round(a.distanceTo(b) / 1.1));
      for (let i = 0; i <= n; i++) cyl(0.022, 1, galv, a.clone().lerp(b, i / n), a.clone().lerp(b, i / n).setY(1.02), 8);
      cyl(0.024, 1, galv, a.clone().setY(1.0), b.clone().setY(1.0), 8);
      cyl(0.018, 1, galv, a.clone().setY(0.52), b.clone().setY(0.52), 8);
    };
    const e = 0.14;
    rail(V(PIT.x0 - e, 0, PIT.z1 + e), V(PIT.x0 - e, 0, PIT.z0 - e));
    rail(V(PIT.x0 - e, 0, PIT.z0 - e), V(PIT.x1 + e, 0, PIT.z0 - e));
    rail(V(PIT.x1 + e, 0, PIT.z0 - e), V(PIT.x1 + e, 0, PIT.z1 + e));
    rail(V(PIT.x0 - e, 0, PIT.z1 + e), V(sx - sw / 2 - 0.05, 0, PIT.z1 + e));
    rail(V(sx + sw / 2 + 0.05, 0, PIT.z1 + e), V(PIT.x1 + e, 0, PIT.z1 + e));
    // a floor drain in the pit, everything runs to it
    const drain = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#1a1a19'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#55524d'; g.lineWidth = 5; for (let i = 18; i < 120; i += 14) { g.beginPath(); g.moveTo(i, 14); g.lineTo(i, 114); g.stroke(); } }), roughness: 0.5, metalness: 0.6 }));
    drain.rotation.x = -Math.PI / 2;
    drain.position.set(PIT.x1 - 0.5, -PIT.d + 0.003, PIT.z0 + 0.45);
    add(drain);
  }

  // ======== the loft over the entrance ========
  {
    const { x0, x1, z0, y } = LOFT;
    const z1 = RZ, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    bx(w, 0.05, d, planks, cx, y - 0.025, cz, true);
    // steel channel edge and joists underneath
    bx(w, 0.22, 0.08, blackSteel, cx, y - 0.13, z0 + 0.04, true);
    bx(0.08, 0.22, d, blackSteel, x0 + 0.04, y - 0.13, cz, true);
    bx(0.08, 0.22, d, blackSteel, x1 - 0.04, y - 0.13, cz, true);
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.6) bx(0.05, 0.16, d, blackSteel, x, y - 0.13, cz);
    // two posts with base plates
    for (const px of [x0 + 0.12, x1 - 0.12]) {
      bx(0.12, y - 0.24, 0.12, blackSteel, px, (y - 0.24) / 2, z0 + 0.1, true);
      bx(0.3, 0.02, 0.3, blackSteel, px, 0.01, z0 + 0.1);
    }
    // railing on the open edges, a gap at the top of the stair
    const post = (x: number, z: number) => cyl(0.02, 1, galv, V(x, y, z), V(x, y + 1.02, z), 8);
    for (let x = x0 + 0.05; x <= x1; x += 0.83) post(x, z0 + 0.05);
    cyl(0.024, 1, galv, V(x0 + 0.05, y + 1.0, z0 + 0.05), V(x1 - 0.05, y + 1.0, z0 + 0.05), 8);
    cyl(0.016, 1, galv, V(x0 + 0.05, y + 0.5, z0 + 0.05), V(x1 - 0.05, y + 0.5, z0 + 0.05), 8);
    // kick plate with a banner zip-tied to the rail
    bx(w, 0.12, 0.01, blackSteel, cx, y + 0.06, z0 + 0.01);
    post(x0 + 0.05, z0 + 0.8);
    cyl(0.024, 1, galv, V(x0 + 0.05, y + 1.0, z0 + 0.05), V(x0 + 0.05, y + 1.0, z0 + 0.8), 8);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.55),
      new THREE.MeshStandardMaterial({
        map: canvasTex(512, 166, (g) => {
          g.fillStyle = '#0e0f0d';
          g.fillRect(0, 0, 512, 166);
          g.fillStyle = '#4b9560';
          g.font = '900 74px "Arial Black", Impact, sans-serif';
          g.textAlign = 'center';
          g.fillText('SANKTUARY', 256, 98);
          g.font = 'bold 22px "Courier New", monospace';
          g.fillStyle = '#d8d2c2';
          g.fillText('TWIN CITIES · STATION 01', 256, 138);
        }),
        roughness: 0.95,
        side: THREE.FrontSide,
      }),
    );
    // hung under the deck edge, facing the room
    banner.position.set(cx + 0.4, y - 0.55, z0 - 0.03);
    add(banner);

    // the stair: up the south wall, from the painter's side
    const sx0 = -5.4, sx1 = x0, sz0 = RZ - 0.92, sz1 = RZ - 0.04, n = 13;
    const run = (sx1 - sx0) / n, rise = y / n, szc = (sz0 + sz1) / 2;
    for (let i = 0; i < n; i++) {
      const tx = sx0 + run * (i + 0.5);
      bx(run + 0.03, 0.035, sz1 - sz0, planks, tx, rise * (i + 1) - 0.018, szc, true);
      strip(tx + run / 2 - 0.02, szc, sz1 - sz0, 0.04, Math.PI / 2, rise * (i + 1) + 0.001);
    }
    const len = Math.hypot(sx1 - sx0, y), ang = Math.atan2(y, sx1 - sx0);
    for (const zz of [sz0 + 0.03, sz1 - 0.03]) {
      const s = bx(len, 0.22, 0.04, blackSteel, (sx0 + sx1) / 2, y / 2 - 0.08, zz, true);
      s.rotation.z = ang;
    }
    // handrail on the open side
    for (let i = 0; i <= 4; i++) {
      const t = i / 4, x = sx0 + 0.15 + (sx1 - sx0 - 0.3) * t, yy = (x - sx0) / (sx1 - sx0) * y;
      cyl(0.02, 1, galv, V(x, yy, sz0 + 0.03), V(x, yy + 0.95, sz0 + 0.03), 8);
    }
    cyl(0.024, 1, galv, V(sx0 + 0.15, 0.95 + 0.15 / (sx1 - sx0) * y, sz0 + 0.03), V(sx1 - 0.15, y - 0.03 + 0.95, sz0 + 0.03), 8);
    // a south wall behind the loft: brick, seen from inside only (the cutaway looks straight through it)
    const sw = pbr('red_brick_03', 6, 2.6, { metalness: 0 });
    const south = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, H), sw);
    south.position.set(0, H / 2, RZ);
    south.rotation.y = Math.PI;
    south.receiveShadow = true;
    add(south);
    // and the dado on it
    bx(RX * 2, 1.2, 0.08, concrete, 0, 0.6, RZ - 0.04);
    // a bare bulb over the loft
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(5), toneMapped: false }));
    bulb.position.set(cx - 0.6, y + 1.9, cz + 0.2);
    add(bulb);
    cyl(0.004, 1, new THREE.MeshBasicMaterial({ color: '#111' }), V(cx - 0.6, y + 1.95, cz + 0.2), V(cx - 0.6, H - 0.2, cz + 0.2), 4);
    const pl = new THREE.PointLight('#ffbf78', 2.2, 5, 2);
    pl.position.copy(bulb.position).add(V(0, -0.1, 0));
    add(pl);
  }

  // ======== rooms: walls inside the warehouse ========
  // the athlete's cage: chain link on pipe posts, open toward the middle
  {
    const link = canvasTex(128, 128, (g) => {
      g.strokeStyle = '#a7abad';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 64);
      g.lineTo(64, 0);
      g.lineTo(128, 64);
      g.lineTo(64, 128);
      g.closePath();
      g.stroke();
    }, [1, 1]);
    const fence = (a: THREE.Vector3, b: THREE.Vector3, h: number) => {
      const len = a.distanceTo(b);
      const t = link.clone();
      t.needsUpdate = true;
      t.repeat.set(len / 0.11, h / 0.11);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, transparent: false, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }));
      m.position.copy(a).add(b).multiplyScalar(0.5).setY(h / 2 + 0.05);
      m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      add(m);
      const n = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= n; i++) {
        const p = a.clone().lerp(b, i / n);
        cyl(0.03, 1, galv, p.clone().setY(0), p.clone().setY(h + 0.1), 8);
      }
      cyl(0.022, 1, galv, a.clone().setY(h + 0.08), b.clone().setY(h + 0.08), 8);
    };
    fence(V(3.4, 0, 0.9), V(RX, 0, 0.9), 2.5);
    // a rubber mat on the court side
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshStandardMaterial({ color: '#1d1e1d', roughness: 0.85 }));
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(4.6, 0.004, 1.5);
    add(mat);
  }
  // the painter's stud wall: plywood one side, bare studs and the pegboard the other
  {
    const z = -2.05, x0 = -RX, x1 = -3.4, h = 2.55, len = x1 - x0, cx = (x0 + x1) / 2;
    bx(len, h, 0.018, ply, cx, h / 2, z + 0.06, true);
    for (let x = x0 + 0.05; x <= x1; x += 0.4) bx(0.045, h, 0.09, new THREE.MeshStandardMaterial({ color: '#b48a5a', roughness: 0.9 }), x, h / 2, z, true);
    bx(len, 0.045, 0.09, new THREE.MeshStandardMaterial({ color: '#b48a5a', roughness: 0.9 }), cx, h, z);
    // pegboard with brushes, knives, tape and rags on the painter side
    const peg = canvasTex(512, 256, (g) => {
      g.fillStyle = '#b79a6e';
      g.fillRect(0, 0, 512, 256);
      g.fillStyle = '#4a3a26';
      for (let x = 8; x < 512; x += 16) for (let y = 8; y < 256; y += 16) g.fillRect(x - 2, y - 2, 4, 4);
      const tool = (x: number, y: number, w: number, h: number, c: string) => {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + 4, y + 4, w, h);
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
      };
      for (let i = 0; i < 9; i++) {
        tool(20 + i * 22, 30, 8, 90 + r() * 40, ['#2c5f8a', '#b33a2a', '#e1c044', '#4b9560', '#ddd'][i % 5]);
        tool(18 + i * 22, 26, 12, 22, '#c2c2c2');
      }
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = '#d9c38f';
        g.lineWidth = 12;
        g.beginPath();
        g.arc(280 + i * 60, 70, 22, 0, 7);
        g.stroke();
      }
      tool(260, 140, 160, 12, '#8a8a8a');
      tool(440, 40, 40, 150, '#7b2b1f');
      g.fillStyle = 'rgba(40,30,20,0.25)';
      for (let i = 0; i < 40; i++) g.fillRect(r() * 512, r() * 256, 3 + r() * 30, 2 + r() * 12);
    });
    const pb = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshStandardMaterial({ map: peg, roughness: 0.85 }));
    pb.position.set(cx + 0.1, 1.55, z + 0.075);
    add(pb);
  }
  // the artist's glass booth front: aluminium mullions, a door gap, smoky glass
  {
    const x = 3.35, z0 = -RZ, z1 = -1.5, h = 2.7;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#9fb3ad', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const alu = new THREE.MeshStandardMaterial({ color: '#9a9c9c', metalness: 0.85, roughness: 0.35 });
    const door0 = -2.55, door1 = -1.75;
    const panes: [number, number][] = [[z0, door0]];
    for (const [a, b] of panes) {
      const n = Math.round((b - a) / 0.9);
      for (let i = 0; i < n; i++) {
        const pa = a + ((b - a) * i) / n, pb = a + ((b - a) * (i + 1)) / n;
        const p = new THREE.Mesh(new THREE.PlaneGeometry(pb - pa, h - 0.1), glass);
        p.position.set(x, h / 2, (pa + pb) / 2);
        p.rotation.y = Math.PI / 2;
        p.renderOrder = 3;
        add(p);
      }
      for (let i = 0; i <= n; i++) bx(0.05, h, 0.05, alu, x, h / 2, a + ((b - a) * i) / n);
    }
    bx(0.05, 0.06, z1 - z0, alu, x, h, (z0 + z1) / 2);
    bx(0.05, 0.06, door0 - z0, alu, x, 0.03, (z0 + door0) / 2);
    bx(0.05, 0.06, door0 - z0, alu, x, 1.05, (z0 + door0) / 2);
    bx(0.05, h, 0.05, alu, x, h / 2, door1);
    bx(0.05, h, 0.05, alu, x, h / 2, z1);
    // ON AIR lamp over the door
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.34), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b2f').multiplyScalar(3), toneMapped: false }));
    lamp.position.set(x - 0.04, h + 0.12, (door0 + door1) / 2);
    add(lamp);
  }
  // the scholar's half wall: brick, 1.1 m, with a plank cap for books and a mug
  {
    const x = -3.05, z0 = -RZ, z1 = -2.7, h = 1.1;
    bx(0.24, h, z1 - z0, halfBrick, x, h / 2, (z0 + z1) / 2, true);
    bx(0.32, 0.05, z1 - z0 + 0.06, planks, x, h + 0.025, (z0 + z1) / 2, true);
  }

  // ======== the ceiling gets busy ========
  {
    const pipeMat = new THREE.MeshStandardMaterial({ color: '#5a5f55', metalness: 0.55, roughness: 0.55 });
    const copper = new THREE.MeshStandardMaterial({ color: '#8a5a38', metalness: 0.8, roughness: 0.4 });
    const flange = (p: THREE.Vector3, dir: THREE.Vector3, rad: number) => {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.45, rad * 1.45, 0.04, 14), pipeMat);
      f.position.copy(p);
      f.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
      add(f);
    };
    const pipe = (pts: THREE.Vector3[], rad: number, mat: THREE.Material, flanges = true) => {
      for (let i = 0; i < pts.length - 1; i++) {
        cyl(rad, 1, mat, pts[i], pts[i + 1], 12);
        const dir = pts[i + 1].clone().sub(pts[i]);
        if (flanges) for (let t = 1.4; t < dir.length(); t += 1.6) flange(pts[i].clone().addScaledVector(dir.clone().normalize(), t), dir, rad);
        if (i) {
          const el = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.15, 12, 8), mat);
          el.position.copy(pts[i]);
          add(el);
        }
      }
    };
    // a fat main along the north and west walls, dropping into a valve station by the artist's booth
    pipe([V(RX - 0.25, 4.55, -RZ + 0.25), V(-RX + 0.25, 4.55, -RZ + 0.25), V(-RX + 0.25, 4.55, RZ - 0.3)], 0.09, pipeMat);
    pipe([V(RX - 0.25, 4.55, -RZ + 0.25), V(RX - 0.25, 0.4, -RZ + 0.25)], 0.09, pipeMat);
    // valve wheel + gauge on the drop
    {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24), new THREE.MeshStandardMaterial({ color: '#8f1f16', roughness: 0.5, metalness: 0.4 }));
      wheel.position.set(RX - 0.45, 1.45, -RZ + 0.25);
      wheel.rotation.y = Math.PI / 2;
      add(wheel);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), wheel.material);
        sp.position.copy(wheel.position);
        sp.rotation.set(0, Math.PI / 2, (i * Math.PI) / 3, 'YXZ');
        add(sp);
      }
      cyl(0.02, 1, galv, V(RX - 0.34, 1.45, -RZ + 0.25), V(RX - 0.45, 1.45, -RZ + 0.25), 8);
      const g = new THREE.Mesh(
        new THREE.CircleGeometry(0.07, 24),
        new THREE.MeshStandardMaterial({
          map: canvasTex(128, 128, (c) => {
            c.fillStyle = '#e8e2d0';
            c.beginPath();
            c.arc(64, 64, 62, 0, 7);
            c.fill();
            c.strokeStyle = '#222';
            c.lineWidth = 3;
            for (let a = -2.4; a <= 2.4; a += 0.4) {
              c.beginPath();
              c.moveTo(64 + Math.sin(a) * 48, 64 - Math.cos(a) * 48);
              c.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58);
              c.stroke();
            }
            c.strokeStyle = '#a3261b';
            c.beginPath();
            c.moveTo(64, 64);
            c.lineTo(64 + Math.sin(1.1) * 50, 64 - Math.cos(1.1) * 50);
            c.stroke();
          }),
          roughness: 0.3,
        }),
      );
      g.position.set(RX - 0.35, 2.1, -RZ + 0.36);
      add(g);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 6, 24), galv);
      rim.position.copy(g.position);
      add(rim);
    }
    // copper lines in pairs along the east wall high up
    pipe([V(RX - 0.12, 4.0, -RZ + 0.4), V(RX - 0.12, 4.0, RZ - 0.4)], 0.025, copper, false);
    pipe([V(RX - 0.2, 4.0, -RZ + 0.4), V(RX - 0.2, 4.0, RZ - 0.4)], 0.025, copper, false);
    // ladder cable tray across the room, cables sagging in it
    {
      const y = 4.15, z = -0.9;
      bx(RX * 2 - 0.6, 0.06, 0.012, galv, 0, y, z - 0.18);
      bx(RX * 2 - 0.6, 0.06, 0.012, galv, 0, y, z + 0.18);
      for (let x = -RX + 0.5; x < RX - 0.4; x += 0.3) bx(0.025, 0.012, 0.36, galv, x, y - 0.025, z);
      for (let x = -RX + 1.2; x < RX; x += 2.4) cyl(0.006, 1, galv, V(x, y, z - 0.18), V(x, H - 0.2, z - 0.18), 4), cyl(0.006, 1, galv, V(x, y, z + 0.18), V(x, H - 0.2, z + 0.18), 4);
      const cableM = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.6 });
      for (let i = 0; i < 6; i++) {
        const zz = z - 0.12 + i * 0.045;
        const pts: THREE.Vector3[] = [];
        for (let x = -RX + 0.4; x <= RX - 0.4; x += 0.6) pts.push(V(x, y + 0.01 + i * 0.012 + Math.abs(Math.sin(x * 2.7 + i)) * 0.015, zz));
        const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.011 + (i % 3) * 0.004, 5), cableM);
        add(c);
      }
    }
    // caged twin-tube fluorescents, cold and a little green, over the pit and the rooms
    const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8fff0').multiplyScalar(2.2), toneMapped: false });
    const housing = new THREE.MeshStandardMaterial({ color: '#cfd2cf', roughness: 0.5, metalness: 0.3 });
    const fixture = (x: number, z: number, y: number, rotY = 0) => {
      const g = new THREE.Group();
      const hb = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.2), housing);
      g.add(hb);
      for (const dz of [-0.05, 0.05]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.18, 8), tubeMat);
        t.rotation.z = Math.PI / 2;
        t.position.set(0, -0.045, dz);
        g.add(t);
      }
      for (let i = -2; i <= 2; i++) {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.004, 4, 12, Math.PI), galv);
        w.position.set(i * 0.28, -0.02, 0);
        w.rotation.set(Math.PI, Math.PI / 2, 0);
        g.add(w);
      }
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      add(g);
      cyl(0.003, 1, galv, V(x - 0.5, y, z), V(x - 0.5, H - 0.2, z), 3);
      cyl(0.003, 1, galv, V(x + 0.5, y, z), V(x + 0.5, H - 0.2, z), 3);
      return g;
    };
    fixture(0.6, -2.4, 3.3);
    fixture(-4.6, -3.3, 3.4, Math.PI / 2);
    fixture(4.7, 2.4, 3.5, Math.PI / 2);
    const cold = new THREE.RectAreaLight('#cffff0', 2.4, 1.2, 0.2);
    cold.position.set(0.6, 3.25, -2.4);
    cold.lookAt(0.6, 0, -2.4);
    add(cold);
  }

  // ======== walls get dressed: boxes, signs, a hydrant, drums ========
  {
    const panel = new THREE.MeshStandardMaterial({ color: '#7a7f7a', metalness: 0.55, roughness: 0.55 });
    // fuse boxes on the north wall, left of the screens
    for (const [x, y, w, h] of [[-3.2, 1.8, 0.4, 0.55], [-2.7, 1.95, 0.3, 0.35], [-2.7, 1.5, 0.3, 0.3]]) {
      bx(w, h, 0.12, panel, x, y, -RZ + 0.06);
      bx(w * 0.6, 0.06, 0.01, new THREE.MeshStandardMaterial({ color: '#d8b326' }), x, y + h / 2 - 0.08, -RZ + 0.125);
    }
    cyl(0.014, 1, galv, V(-3.2, 2.08, -RZ + 0.05), V(-3.2, 4.25, -RZ + 0.05), 6);
    // green EXIT over the south stair, the signal colour, lit
    const exit = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.16),
      new THREE.MeshBasicMaterial({
        map: canvasTex(256, 96, (g) => {
          g.fillStyle = '#0c1a10';
          g.fillRect(0, 0, 256, 96);
          g.fillStyle = '#7df59b';
          g.font = 'bold 64px Arial, sans-serif';
          g.textAlign = 'center';
          g.fillText('EXIT', 128, 72);
        }),
        color: new THREE.Color(2.2, 2.2, 2.2),
        toneMapped: false,
      }),
    );
    exit.position.set(-5.0, 2.35, RZ - 0.02);
    exit.rotation.y = Math.PI;
    add(exit);
    // a red extinguisher on a bracket by the pit
    const ext = new THREE.Group();
    ext.add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.48, 14), new THREE.MeshStandardMaterial({ color: '#a51d16', roughness: 0.4, metalness: 0.2 })));
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.09, 8), new THREE.MeshStandardMaterial({ color: '#111' }));
    nozzle.position.y = 0.28;
    ext.add(nozzle);
    ext.position.set(-RX + 0.12, 0.9, -0.3);
    add(ext);
    // oil drums: one by the loft post, two in the athlete's corner
    const drumM = pbr('rusty_metal_02', 1, 1, { color: '#3f5a46', roughness: 0.7 });
    const drum = (x: number, z: number, c?: string) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), c ? pbr('rusty_metal_02', 1, 1, { color: c, roughness: 0.7 }) : drumM);
      body.position.y = 0.44;
      body.castShadow = true;
      g.add(body);
      for (const y of [0.3, 0.6]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.012, 6, 24), body.material);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = y;
        g.add(rib);
      }
      g.position.set(x, 0, z);
      return add(g);
    };
    drum(x0Loft() + 0.5, LOFT.z0 + 0.45);
    drum(RX - 0.4, 1.25, '#8a6a22');
    drum(RX - 0.95, 1.2);
    // gas cylinders chained to the north wall by the glass booth
    for (const [x, c] of [[3.0, '#2c4f76'], [2.82, '#6a6f74']] as [number, string][]) {
      const cy = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.4 }));
      cy.position.set(x, 0.6, -RZ + 0.18);
      cy.castShadow = true;
      add(cy);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cy.material);
      top.position.set(x, 1.2, -RZ + 0.18);
      add(top);
    }
  }

  // ======== cutaway caps: wall tops where the cut slices them, shown from above only ========
  const caps = new THREE.Group();
  {
    const capM = new THREE.MeshStandardMaterial({ color: '#1a1714', roughness: 0.9 });
    const t = 0.3;
    caps.add(new THREE.Mesh(new THREE.BoxGeometry(RX * 2 + t * 2, 0.04, t), capM).translateZ(-RZ - t / 2).translateY(CUT));
    caps.add(new THREE.Mesh(new THREE.BoxGeometry(t, 0.04, RZ * 2), capM).translateX(-RX - t / 2).translateY(CUT));
    caps.add(new THREE.Mesh(new THREE.BoxGeometry(t, 0.04, RZ * 2), capM).translateX(RX + t / 2).translateY(CUT));
    caps.visible = false;
    add(caps);
  }
  return { root, caps };

  function x0Loft() {
    return LOFT.x0;
  }
}

// After the room shrink: anything that stands inside the pit goes down with the floor.
export function sinkPit(objs: THREE.Object3D[]) {
  const b = new THREE.Box3(), c = new THREE.Vector3();
  const inRect = (x: number, z: number, m = 0) => x > PIT.x0 - m && x < PIT.x1 + m && z > PIT.z0 - m && z < PIT.z1 + m;
  for (const o of objs) {
    if (o.userData.noShrink || o.name === 'building-v2' || o.name === 'floor') continue;
    const L = o as THREE.SpotLight;
    if (L.isLight) {
      if (inRect(o.position.x, o.position.z) && o.position.y < 2.2) {
        o.position.y -= PIT.d;
        if (L.target) L.target.position.y -= PIT.d;
      }
      continue;
    }
    b.setFromObject(o);
    if (b.isEmpty()) continue;
    b.getCenter(c);
    if (b.min.y > 1.5 || b.min.y < -0.1) continue;
    if (inRect(c.x, c.z) && inRect(b.min.x, b.min.z, 0.2) && inRect(b.max.x, b.max.z, 0.2)) o.position.y -= PIT.d;
  }
}
