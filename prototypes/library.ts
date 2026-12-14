// The scholar's reading library: catalog books with spines drawn into one shared atlas, a slide-out on
// hover, and an open paper spread with the shelf note, margin marks and the [OPEN READ] link.
// Adding a read means adding a line to hq.json: no modelling.
import * as THREE from 'three';
import { rustle } from './dossier';

export type Read = { id: string; title: string; author: string; year: number; color: string; note: string; excerpts: string[]; marks: string[]; url: string; tags: string[] };
const AW = 1024, SW = 64, SH = 512; // 16 spines a row, two rows

function spineAtlas(reads: Read[]) {
  const c = document.createElement('canvas');
  c.width = c.height = AW;
  const g = c.getContext('2d')!;
  reads.forEach((r, i) => {
    const x = (i % 16) * SW, y = Math.floor(i / 16) * SH;
    g.fillStyle = r.color;
    g.fillRect(x, y, SW, SH);
    // cloth grain and shelf wear: lighter at the top edge, rubbed corners
    for (let k = 0; k < 220; k++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
      g.fillRect(x + Math.random() * SW, y + Math.random() * SH, 1 + Math.random() * 2, 1);
    }
    const wear = g.createLinearGradient(0, y, 0, y + SH);
    wear.addColorStop(0, 'rgba(255,240,210,.18)');
    wear.addColorStop(0.1, 'rgba(0,0,0,0)');
    wear.addColorStop(0.92, 'rgba(0,0,0,0)');
    wear.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = wear;
    g.fillRect(x, y, SW, SH);
    g.fillStyle = 'rgba(214,190,130,.75)';
    g.fillRect(x + 6, y + 26, SW - 12, 3);
    g.fillRect(x + 6, y + SH - 30, SW - 12, 3);
    // title runs up the spine, author small at the foot
    g.save();
    g.translate(x + SW / 2, y + SH - 44);
    g.rotate(-Math.PI / 2);
    g.fillStyle = '#efe4c8';
    let px = 26;
    g.font = `bold ${px}px Georgia, serif`;
    while (g.measureText(r.title).width > SH - 130 && px > 12) g.font = `bold ${--px}px Georgia, serif`;
    g.textBaseline = 'middle';
    g.fillText(r.title, 0, -4);
    g.font = '13px Georgia, serif';
    g.globalAlpha = 0.75;
    g.fillText(r.author.split(' (')[0].toUpperCase(), 0, 18);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function library(reads: Read[]) {
  const atlas = spineAtlas(reads);
  const spineMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.8 });
  const books: { mesh: THREE.Mesh; read: Read; base: number; out: number }[] = [];

  // books stand on a shelf row: x along the shelf from x0, base y, spine facing +z at front z
  function place(parent: THREE.Object3D, x0: number, y: number, back: number, maxW: number, from = 0, count = reads.length) {
    let x = x0;
    for (let i = from; i < Math.min(reads.length, from + count); i++) {
      const r = reads[i];
      const w = 0.034 + (r.title.length % 4) * 0.005, h = 0.23 + (r.id.length % 5) * 0.012, d = 0.17 + (r.title.length % 3) * 0.02;
      if (x + w > x0 + maxW) break;
      const geo = new THREE.BoxGeometry(w, h, d);
      // the +z face (spine) reads its slice of the atlas
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const u0 = ((i % 16) * SW) / AW, u1 = u0 + SW / AW, v1 = 1 - (Math.floor(i / 16) * SH) / AW, v0 = v1 - SH / AW;
      for (let k = 16; k < 20; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
      const cover = new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.85 });
      const pages = new THREE.MeshStandardMaterial({ color: '#d9cfb6', roughness: 0.95 });
      const mesh = new THREE.Mesh(geo, [cover, cover, pages, pages, spineMat, pages]); // sides, top/bottom, spine, fore-edge
      const base = back + d / 2;
      mesh.position.set(x + w / 2, y + h / 2 + 0.002, base);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      parent.add(mesh);
      books.push({ mesh, read: r, base, out: 0 });
      x += w + 0.003;
    }
  }

  // the open spread: plain DOM so the text stays sharp under the grime lens
  const root = document.createElement('div');
  root.id = 'spread';
  root.hidden = true;
  document.body.appendChild(root);
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
  function openRead(r: Read) {
    root.innerHTML = `<div class="book"><div class="page l"><small>SHELF NOTE</small><h2>${esc(r.title)}</h2><p class="by">${esc(r.author)} · ${r.year}</p><p class="note">${esc(r.note)}</p><p class="tags">${r.tags.map((t) => `<span>#${esc(t)}</span>`).join(' ')}</p></div><div class="page r"><small>KEY EXCERPTS · MARGIN MARKS</small>${r.excerpts.map((e) => `<blockquote>${esc(e)}</blockquote>`).join('')}<ul>${r.marks.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">[OPEN READ]</a>` : ''}<button class="exit">[PUT BACK]</button></div></div>`;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('up'));
    rustle(0.45, 0.3);
  }
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.classList.contains('exit') || t === root) api.close();
  });
  let hot: Read | null = null;
  const api = {
    books,
    place,
    readOf: (o: THREE.Object3D) => books.find((b) => b.mesh === o)?.read ?? null,
    open: openRead,
    // slide the hovered spine 4-5 cm out; a dry scrape when a new one starts to move
    hover(r: Read | null, dt: number) {
      if (r !== hot && r) rustle(0.12, 0.08);
      hot = r;
      for (const b of books) {
        const target = b.read === r ? 0.045 : 0;
        b.out += (target - b.out) * Math.min(1, dt * 10);
        b.mesh.position.z = b.base + b.out;
      }
    },
    close() {
      if (root.hidden) return false;
      root.classList.remove('up');
      rustle(0.2, 0.15);
      setTimeout(() => (root.hidden = true), 250);
      return true;
    },
    get isOpen() {
      return !root.hidden;
    },
  };
  return api;
}
