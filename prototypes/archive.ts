import * as THREE from 'three';

// The living archive: the crew's own posters, books and props, listed in a/data/archive.json.
// Each entry takes the next free spot of its kind. Nothing listed = the bare move-in room.
export type ArchiveEntry = { src: string; title: string; note?: string; by?: string; link?: string };
export type Archive = { posters: ArchiveEntry[]; books: ArchiveEntry[]; props: ArchiveEntry[] };
type Spot = { p: [number, number, number]; ry: number; size: number; tilt?: number };

// world metres. Walls: west between the windows, north beside the screens, the loft wall, east by the breaker
export const SPOTS: Record<keyof Archive, Spot[]> = {
  posters: [
    { p: [-6.995, 1.75, 1.95], ry: Math.PI / 2, size: 0.95 },
    { p: [-4.9, 2.0, -5.435], ry: 0, size: 0.9 },
    { p: [5.6, 2.1, -5.435], ry: 0, size: 0.8 },
    { p: [-0.6, 3.65, 5.435], ry: Math.PI, size: 0.75 },
    { p: [0.6, 3.55, 5.435], ry: Math.PI, size: 0.75 },
    { p: [1.9, 3.7, 5.435], ry: Math.PI, size: 0.75 },
    { p: [6.995, 1.7, -3.4], ry: -Math.PI / 2, size: 0.85 },
  ],
  books: [
    { p: [-4.45, 0.79, -4.38], ry: 0.15, size: 0.24, tilt: -0.25 },
    { p: [-4.1, 0.79, -4.3], ry: -0.2, size: 0.24, tilt: -0.25 },
    { p: [0.95, 0.55, -1.25], ry: 0.4, size: 0.22, tilt: -1.5 },
    { p: [-5.0, 0.79, -4.4], ry: 0.3, size: 0.24, tilt: -0.25 },
  ],
  props: [
    { p: [0.15, 0.79, -2.55], ry: 0.25, size: 0.16, tilt: -0.2 },
    { p: [0.4, 0.55, -1.0], ry: -0.3, size: 0.16, tilt: -0.2 },
    { p: [1.7, 2.93, 4.15], ry: Math.PI - 0.2, size: 0.16, tilt: -0.2 },
    { p: [4.4, 0.79, -4.55], ry: 0.1, size: 0.16, tilt: -0.2 },
    { p: [-4.7, 0.79, -4.15], ry: 0.5, size: 0.16, tilt: -0.2 },
  ],
};

const loader = new THREE.TextureLoader();
function tex(url: string) {
  return new Promise<THREE.Texture | null>((res) => loader.load(url, (t) => ((t.colorSpace = THREE.SRGBColorSpace), res(t)), undefined, () => res(null)));
}

// a sheet of paper / a book / a polaroid that knows its picture's shape
export async function archivePiece(kind: keyof Archive, e: ArchiveEntry, spot: Spot, base: string) {
  const t = await tex(base + e.src);
  if (!t) return null;
  const img = t.image as { width: number; height: number };
  const asp = img.height / img.width;
  const g = new THREE.Group();
  g.position.set(...spot.p);
  g.rotation.y = spot.ry;
  if (kind === 'posters') {
    const w = spot.size, h = w * asp;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
    m.rotation.z = (Math.random() - 0.5) * 0.04;
    g.add(m);
    const tape = new THREE.MeshStandardMaterial({ color: '#d7c9a0', roughness: 0.9, transparent: true, opacity: 0.85 });
    for (const [x, y, r] of [[-w / 2, h / 2, 0.7], [w / 2, h / 2, -0.7], [-w / 2, -h / 2, -0.6], [w / 2, -h / 2, 0.6]]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.03), tape);
      s.position.set(x * 0.94, y * 0.96, 0.002);
      s.rotation.z = r;
      m.add(s);
    }
  } else if (kind === 'books') {
    // a hardback standing open-faced: cover image on the front, paper block, spine
    const w = spot.size, h = w * asp, d = 0.03;
    const paper = new THREE.MeshStandardMaterial({ color: '#e7dfcb', roughness: 0.95 });
    const board = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.8 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [paper, board, paper, paper, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), board]);
    b.position.y = h / 2;
    const pivot = new THREE.Group();
    pivot.rotation.x = spot.tilt ?? -0.25;
    if ((spot.tilt ?? 0) < -1) pivot.position.y = 0, (b.position.y = 0), (b.position.z = 0), (pivot.rotation.x = -Math.PI / 2), (g.position.y += d / 2);
    pivot.add(b);
    g.add(pivot);
  } else {
    // a polaroid propped against whatever is behind it
    const w = spot.size, img2 = w * 0.86;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, w * 1.18, 0.004), new THREE.MeshStandardMaterial({ color: '#efeadf', roughness: 0.8 }));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(img2, img2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }));
    t.repeat.set(asp > 1 ? 1 : asp, asp > 1 ? 1 / asp : 1);
    t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2);
    pic.position.set(0, w * 0.08, 0.0025);
    frame.add(pic);
    const pivot = new THREE.Group();
    pivot.rotation.x = spot.tilt ?? -0.2;
    frame.position.y = (w * 1.18) / 2;
    pivot.add(frame);
    g.add(pivot);
  }
  g.traverse((o) => ((o as THREE.Mesh).isMesh && ((o.castShadow = kind !== 'posters'), (o.receiveShadow = true))));
  return g;
}
