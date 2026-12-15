// The merch corner: a rolling steel garment rack. Hangers part when you hover, swing on the bar, and a
// pulled garment comes off for inspection beside a Polaroid strip and a hangtag. The photos and the tag
// are DOM, so product pictures stay clean and full resolution (no grime lens). Checkout stays in the Shop.
import * as THREE from 'three';

export type Merch = { id: string; sample?: boolean; name: string; kind: 'tee' | 'hoodie' | 'longsleeve' | 'jacket'; color: string; ink: string; print: string; gsm: number; fit: string; sizes: Record<string, boolean>; edition: string; url: string; photos: string[] };

let ac: AudioContext | null = null;
// metal hanger dragged along a steel pipe: a short band of filtered noise with a ringing partial
function scrape() {
  try {
    ac ??= new AudioContext();
    const len = 0.22, n = Math.floor(ac.sampleRate * len);
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI) * (0.5 + 0.5 * Math.sin(i * 0.31));
    const s = ac.createBufferSource();
    s.buffer = b;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800 + Math.random() * 1200;
    f.Q.value = 6;
    const g = ac.createGain();
    g.gain.value = 0.18;
    s.connect(f).connect(g).connect(ac.destination);
    s.start();
  } catch {
    /* no audio */
  }
}

function fabric(m: Merch) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = m.color;
  g.fillRect(0, 0, 256, 256);
  // knit: fine rows of slightly lighter and darker threads
  for (let y = 0; y < 256; y += 2) {
    g.fillStyle = `rgba(${y % 4 ? '255,255,255' : '0,0,0'},${0.03 + Math.random() * 0.03})`;
    g.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2);
  }
  // chest print, slightly cracked
  g.fillStyle = m.ink;
  g.textAlign = 'center';
  const big = m.print.length <= 3;
  g.font = `900 ${big ? 64 : m.print.length > 7 ? 22 : 30}px Impact, "Arial Black", sans-serif`;
  g.fillText(m.print, 128, big ? 130 : 112);
  g.globalCompositeOperation = 'destination-over';
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = m.color;
  g.lineWidth = 0.6;
  for (let i = 0; i < 30; i++) {
    const x = 70 + Math.random() * 116, y = 70 + Math.random() * 70;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 12, y + (Math.random() - 0.5) * 12);
    g.stroke();
  }
  if (m.kind === 'jacket') {
    g.fillStyle = '#2a2a28';
    g.fillRect(126, 40, 4, 216);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a flat garment silhouette, extruded a few cm and bevelled soft (about 400-800 triangles)
function garmentGeo(kind: Merch['kind']) {
  const s = new THREE.Shape();
  const long = kind !== 'tee';
  const L = kind === 'jacket' ? 0.74 : 0.7, half = 0.27;
  s.moveTo(-0.08, 0);
  s.quadraticCurveTo(0, -0.07, 0.08, 0); // neck
  s.lineTo(0.2, -0.02);
  if (long) {
    s.lineTo(0.42, -0.42);
    s.lineTo(0.36, -0.46);
    s.lineTo(half, -0.2);
  } else {
    s.lineTo(0.38, -0.14);
    s.lineTo(0.33, -0.25);
    s.lineTo(half, -0.21);
  }
  s.lineTo(half - 0.01, -L);
  s.quadraticCurveTo(0, -L - 0.015, -half + 0.01, -L);
  s.lineTo(-half, long ? -0.2 : -0.21);
  if (long) {
    s.lineTo(-0.36, -0.46);
    s.lineTo(-0.42, -0.42);
  } else {
    s.lineTo(-0.33, -0.25);
    s.lineTo(-0.38, -0.14);
  }
  s.lineTo(-0.2, -0.02);
  s.lineTo(-0.08, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, 0, -0.015);
  // planar UVs over the whole garment so the print lands on the chest
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const p = geo.attributes.position, uv = geo.attributes.uv;
  // the back half reads the print mirrored unless its u runs the other way
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
    uv.setXY(i, p.getZ(i) < 0 ? 1 - u : u, (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  }
  // a soft belly so it doesn't read as a cut-out
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, p.getZ(i) * (1 + 0.8 * Math.cos(x * 4) * Math.sin(Math.min(1, -y * 3))));
  }
  geo.computeVertexNormals();
  return geo;
}

export function merchRack(items: Merch[]) {
  const rack = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#8d9194', metalness: 0.85, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.6 });
  const W = 1.6, BAR = 1.62;
  const tube = (len: number, x: number, y: number, z: number, rz = 0, rx = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 12), steel);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    rack.add(m);
  };
  tube(W + 0.06, 0, BAR, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    tube(BAR, (sx * W) / 2, BAR / 2, 0);
    tube(0.5, (sx * W) / 2, 0.09, 0, 0, Math.PI / 2);
    for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), dark);
      w.rotation.x = Math.PI / 2;
      w.position.set((sx * W) / 2, 0.04, sz * 0.23);
      rack.add(w);
    }
  }
  const hangerMat = new THREE.MeshStandardMaterial({ color: '#b8b8b2', metalness: 0.9, roughness: 0.3 });
  const garments: { g: THREE.Group; m: Merch; x: number; off: number; ang: number; vel: number }[] = [];
  const n = items.length;
  items.forEach((m, i) => {
    const g = new THREE.Group();
    // wire hanger: hook over the bar and a triangle for the shoulders
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16, Math.PI * 1.3), hangerMat);
    hook.rotation.set(Math.PI / 2, 0, Math.PI * 0.85);
    hook.rotation.order = 'YXZ';
    hook.rotation.y = Math.PI / 2;
    hook.position.y = 0.01;
    g.add(hook);
    const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(-0.2, -0.1, 0), new THREE.Vector3(0.2, -0.1, 0), new THREE.Vector3(0, -0.02, 0)], true);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 24, 0.003, 5, true), hangerMat));
    // the garment hangs side-on to the bar, front facing along the rack like a real rail
    const body = new THREE.Mesh(garmentGeo(m.kind), new THREE.MeshStandardMaterial({ map: fabric(m), roughness: 0.95 }));
    body.position.y = -0.06;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    g.rotation.order = 'ZYX'; // swing (z) is about the room's axis across the bar, applied after the fan (y)
    g.rotation.y = Math.PI / 2 - 0.25; // a slight fan so the fronts catch the light
    const x = -W / 2 + 0.2 + (i * (W - 0.4)) / Math.max(1, n - 1);
    g.position.set(x, BAR, 0);
    rack.add(g);
    garments.push({ g, m, x, off: 0, ang: 0, vel: 0 });
  });

  // DOM: Polaroid strip and the hangtag
  const root = document.createElement('div');
  root.id = 'merch';
  root.hidden = true;
  document.body.appendChild(root);
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
  // stand-in photos until real editorial / fit / macro shots are in the feed
  const standIn = (m: Merch, kind: string) => {
    const c = document.createElement('canvas');
    c.width = c.height = 600;
    const g = c.getContext('2d')!;
    g.fillStyle = kind === 'MACRO' ? m.color : '#d8d2c4';
    g.fillRect(0, 0, 600, 600);
    if (kind === 'MACRO') {
      for (let y = 0; y < 600; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < 600; x += 6) {
        g.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.06})`;
        g.fillRect(x, y, 4, 3);
      }
    } else {
      g.fillStyle = m.color;
      g.beginPath();
      g.moveTo(220, 150); g.lineTo(380, 150); g.lineTo(470, 230); g.lineTo(430, 290); g.lineTo(400, 270); g.lineTo(400, 520); g.lineTo(200, 520); g.lineTo(200, 270); g.lineTo(170, 290); g.lineTo(130, 230);
      g.fill();
      if (kind === 'FIT') {
        g.fillStyle = '#6b5440';
        g.beginPath(); g.arc(300, 110, 46, 0, 7); g.fill();
      }
      g.fillStyle = m.ink;
      g.font = '900 40px Impact, sans-serif';
      g.textAlign = 'center';
      g.fillText(m.print.slice(0, 8), 300, 300);
    }
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.font = '22px "Courier New", monospace';
    g.fillText(`${kind} · photo to come`, 30, 575);
    return c.toDataURL('image/jpeg', 0.85);
  };
  function show(m: Merch) {
    const photos = m.photos.length ? m.photos.map((u, i) => ({ u, cap: ['editorial', 'on body', 'fabric up close', 'detail', 'back'][i] ?? '' })) : [
      { u: standIn(m, 'EDITORIAL'), cap: 'editorial' },
      { u: standIn(m, 'FIT'), cap: 'on body' },
      { u: standIn(m, 'MACRO'), cap: 'fabric up close' },
    ];
    const sizes = Object.entries(m.sizes).map(([s, ok]) => `<span class="${ok ? '' : 'out'}">${s}</span>`).join('');
    root.innerHTML = `<div class="strip">${photos.map((p, i) => `<figure style="--r:${[-3, 2, -1.5, 3, -2][i]}deg" data-i="${i}"><img src="${p.u}" alt=""><figcaption>${esc(p.cap)}</figcaption></figure>`).join('')}</div>
      <div class="tag"><i class="hole"></i><small>SANKTUARY DISPATCH${m.sample ? ' · SAMPLE' : ''}</small><h3>${esc(m.name)}</h3>
      <dl><dt>WEIGHT</dt><dd>${m.gsm} GSM</dd><dt>FIT</dt><dd>${esc(m.fit)}</dd><dt>SIZES</dt><dd class="sizes">${sizes}</dd><dt>EDITION</dt><dd>${esc(m.edition)}</dd></dl>
      <a href="${esc(m.url)}" target="_blank" rel="noopener" class="stampbtn">[VIEW IN SHOP]</a><span class="hint">drag to turn it · Esc puts it back</span></div>
      <div class="full" hidden><img alt=""><button>[CLOSE]</button></div>`;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('up'));
    root.querySelectorAll('figure').forEach((f) =>
      f.addEventListener('click', () => {
        const full = root.querySelector('.full') as HTMLElement;
        (full.querySelector('img') as HTMLImageElement).src = photos[Number((f as HTMLElement).dataset.i)].u;
        full.hidden = false;
      }),
    );
    (root.querySelector('.full button') as HTMLElement).onclick = () => ((root.querySelector('.full') as HTMLElement).hidden = true);
  }

  let hot = -1;
  let lifted: number = -1;
  return {
    rack,
    garments,
    indexOf: (o: THREE.Object3D) => garments.findIndex((x) => x.g === o),
    // hovering parts the neighbours: they slide away along the bar and swing
    hover(i: number) {
      if (i !== hot) {
        if (i >= 0) scrape();
        garments.forEach((x, k) => {
          const before = x.off;
          x.off = i < 0 || k === i ? 0 : Math.sign(k - i) * 0.1 * Math.max(0, 1 - (Math.abs(k - i) - 1) * 0.35);
          x.vel += (x.off - before) * 6;
        });
        hot = i;
      }
    },
    tick(dt: number) {
      for (const [k, x] of garments.entries()) {
        x.g.position.x += (x.x + x.off - x.g.position.x) * Math.min(1, dt * 8);
        // damped pendulum about the bar
        x.vel += (-x.ang * 30 - x.vel * 2.6) * dt;
        x.ang += x.vel * dt;
        x.g.rotation.z = x.ang;
        const ty = k === lifted ? 0.18 : 0;
        x.g.position.y += (1.62 + ty - x.g.position.y) * Math.min(1, dt * 6);
      }
    },
    pull(i: number) {
      lifted = i;
      scrape();
      show(garments[i].m);
    },
    putBack() {
      if (root.hidden) return false;
      lifted = -1;
      root.classList.remove('up');
      setTimeout(() => (root.hidden = true), 250);
      return true;
    },
  };
}
