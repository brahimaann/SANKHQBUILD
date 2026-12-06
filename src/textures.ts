import * as THREE from 'three';
import mark from './brand/mark.json';
import { PHOSPHOR, SIGNAL, type Poster, type Tag } from './data';

// Every texture in the prototype is drawn in code, so the first load is tiny.
// Phase 2 swaps these for baked Blender textures and real tag scans.

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

export function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, size: number, dark: string, light: string, alpha: number) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rnd() * alpha;
    g.fillStyle = rnd() < 0.5 ? dark : light;
    const s = size * (0.3 + rnd());
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
  g.globalAlpha = 1;
}

export function concrete() {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#4a4a47';
  g.fillRect(0, 0, 1024, 1024);
  speckle(g, 1024, 1024, 900, 90, '#3a3a38', '#5a5955', 0.18);
  speckle(g, 1024, 1024, 6000, 6, '#2c2c2a', '#6a6964', 0.35);
  // oil stains and tyre marks
  for (let i = 0; i < 14; i++) {
    const x = rnd() * 1024, y = rnd() * 1024, r = 30 + rnd() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(20,18,16,0.35)');
    gr.addColorStop(1, 'rgba(20,18,16,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // expansion joints
  g.strokeStyle = 'rgba(20,20,18,0.8)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 2); g.lineTo(1024, 2);
  g.moveTo(2, 0); g.lineTo(2, 1024);
  g.stroke();
  // hairline cracks
  g.strokeStyle = 'rgba(25,25,22,0.5)';
  g.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    let x = rnd() * 1024, y = rnd() * 1024;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 12; k++) g.lineTo((x += (rnd() - 0.5) * 40), (y += (rnd() - 0.5) * 40));
    g.stroke();
  }
  return tex(c);
}

export function brick() {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#2b2522';
  g.fillRect(0, 0, 1024, 1024);
  const bw = 128, bh = 48;
  for (let row = 0; row < 1024 / bh + 1; row++) {
    for (let col = -1; col < 1024 / bw + 1; col++) {
      const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
      const v = 0.75 + rnd() * 0.35;
      const r = Math.floor(96 * v), gg = Math.floor(52 * v), b = Math.floor(40 * v);
      g.fillStyle = `rgb(${r},${gg},${b})`;
      g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }
  speckle(g, 1024, 1024, 5000, 5, '#1b1513', '#7a5446', 0.3);
  // soot and whitewash ghosts
  for (let i = 0; i < 8; i++) {
    g.globalAlpha = 0.12 + rnd() * 0.15;
    g.fillStyle = rnd() < 0.6 ? '#0d0b0a' : '#9a948a';
    g.fillRect(rnd() * 1024, rnd() * 1024, 100 + rnd() * 300, 60 + rnd() * 200);
  }
  g.globalAlpha = 1;
  return tex(c);
}

export function metal(base = '#3c4144') {
  const [c, g] = canvas(256, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    g.globalAlpha = rnd() * 0.08;
    g.fillStyle = rnd() < 0.5 ? '#000' : '#fff';
    g.fillRect(0, y, 256, 1);
  }
  g.globalAlpha = 1;
  speckle(g, 256, 256, 200, 10, '#5b3a22', '#2a2a2a', 0.25); // rust
  return tex(c);
}

export function cardboard() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#9a7650';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 600, 4, '#7d5d3e', '#b08a60', 0.4);
  g.fillStyle = '#c9b48a';
  g.fillRect(0, 118, 256, 20); // tape
  g.fillStyle = '#1c1c1c';
  g.font = 'bold 22px monospace';
  g.fillText('SANKTUARY', 14, 52);
  g.font = '14px monospace';
  g.fillText('THIS SIDE UP  ^^', 14, 76);
  g.fillText('FRAGILE // NETWORK', 14, 200);
  drawMark(g, 196, 172, 2, '#1c1c1c');
  return tex(c);
}

/** Brahima's pixel S, from brand/pixel-logo/mark.json. */
export function drawMark(g: CanvasRenderingContext2D, x: number, y: number, px: number, color: string, size: '16' | '24' | '32' = '24') {
  g.fillStyle = color;
  const path = (mark as Record<string, string>)[size];
  for (const m of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) g.fillRect(x + +m[1] * px, y + +m[2] * px, +m[3] * px, px);
}

export function markTexture(color = PHOSPHOR, bg = 'transparent', px = 16) {
  const [c, g] = canvas(32 * px, 32 * px);
  if (bg !== 'transparent') {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  drawMark(g, 0, 0, px, color, '32');
  return tex(c);
}

/** A spray-painted tag with overspray and drips. Replaced by real scans later. */
export function tagTexture(tag: Tag, w = 1024, h = 512) {
  const [c, g] = canvas(w, h);
  const lines = tag.text.split('\n');
  const size = Math.min(h / (lines.length * 1.05), w / (Math.max(...lines.map((l) => l.length)) * 0.62));
  g.font = `italic 900 ${size}px Impact, "Arial Black", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const skew = -0.18 + rnd() * 0.12;
  g.setTransform(1, skew * 0.3, skew, 1, 0, 0);
  lines.forEach((l, i) => {
    const y = h / 2 + (i - (lines.length - 1) / 2) * size * 0.92;
    const x = w / 2 + 40;
    // overspray
    g.shadowColor = tag.color;
    g.shadowBlur = 18;
    g.lineWidth = size * 0.16;
    g.strokeStyle = '#0b0b0b';
    g.strokeText(l, x, y);
    g.shadowBlur = 8;
    g.fillStyle = tag.color;
    g.fillText(l, x, y);
    g.shadowBlur = 0;
    // highlight
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.strokeText(l, x - 3, y - 3);
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  // drips
  g.fillStyle = tag.color;
  for (let i = 0; i < 10; i++) {
    const x = w * 0.15 + rnd() * w * 0.7, y = h * 0.55 + rnd() * h * 0.2, len = 20 + rnd() * 90;
    g.globalAlpha = 0.8;
    g.fillRect(x, y, 3 + rnd() * 3, len);
    g.beginPath();
    g.arc(x + 3, y + len, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return tex(c);
}

/** A big green pixel S mural, sprayed through a stencil. */
export function muralTexture() {
  const [c, g] = canvas(1024, 1024);
  g.shadowColor = SIGNAL;
  g.shadowBlur = 24;
  drawMark(g, 112, 112, 25, SIGNAL, '32');
  g.shadowBlur = 0;
  speckle(g, 1024, 1024, 3000, 4, SIGNAL, '#2f6b43', 0.35);
  return tex(c);
}

const POSTER_INKS = [
  ['#e9e2cf', '#111'],
  [SIGNAL, '#0c0c0c'],
  ['#d94a3a', '#f1ead8'],
  ['#f2c14e', '#111'],
];

/** Wheat-pasted poster: torn edges, glue wrinkles, big type. */
export function posterTexture(p: Poster) {
  const [c, g] = canvas(512, 720);
  const [bg, ink] = POSTER_INKS[p.style % POSTER_INKS.length];
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(6, 8);
  for (let x = 6; x < 506; x += 22) g.lineTo(x, 4 + rnd() * 12);
  for (let y = 8; y < 712; y += 26) g.lineTo(500 + rnd() * 10, y);
  for (let x = 506; x > 6; x -= 22) g.lineTo(x, 706 + rnd() * 12);
  for (let y = 712; y > 8; y -= 26) g.lineTo(2 + rnd() * 10, y);
  g.fill();
  g.fillStyle = ink;
  g.font = '900 108px Impact, "Arial Black", sans-serif';
  g.textBaseline = 'top';
  p.head.split('\n').forEach((l, i) => g.fillText(l, 34, 40 + i * 112, 444));
  g.fillRect(34, 300, 444, 8);
  g.font = 'bold 34px "Courier New", monospace';
  g.fillText(p.sub, 34, 330, 444);
  g.font = 'bold 30px "Courier New", monospace';
  g.fillText(p.when, 34, 560, 444);
  g.fillText(p.where, 34, 600, 444);
  drawMark(g, 380, 400, 4, ink);
  // glue wrinkles and wear
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 18; i++) {
    g.lineWidth = 1 + rnd() * 3;
    g.beginPath();
    const x = rnd() * 512, y = rnd() * 720;
    g.moveTo(x, y);
    g.quadraticCurveTo(x + rnd() * 80 - 40, y + rnd() * 80 - 40, x + rnd() * 160 - 80, y + rnd() * 160 - 80);
    g.stroke();
  }
  speckle(g, 512, 720, 800, 3, '#000', '#fff', 0.15);
  return tex(c);
}

export function effortCard(code: string, title: string, body: string) {
  const [c, g] = canvas(384, 256);
  g.fillStyle = '#e6dfcc';
  g.fillRect(0, 0, 384, 256);
  g.fillStyle = '#1a1a1a';
  g.font = 'bold 22px "Courier New", monospace';
  g.fillText(code + ' // ACTIVE', 18, 36);
  g.fillRect(18, 46, 348, 3);
  g.font = '900 34px Impact, "Arial Black", sans-serif';
  g.fillText(title, 18, 92, 348);
  g.font = '18px "Courier New", monospace';
  wrap(g, body, 18, 128, 348, 22);
  g.fillStyle = 'rgba(180,40,30,0.75)';
  g.font = 'bold 24px "Courier New", monospace';
  g.save();
  g.translate(250, 220);
  g.rotate(-0.12);
  g.strokeStyle = 'rgba(180,40,30,0.75)';
  g.lineWidth = 3;
  g.strokeRect(-8, -24, 128, 34);
  g.fillText('CLEARED', 0, 0);
  g.restore();
  return tex(c);
}

export function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number) {
  let line = '';
  for (const word of text.split(' ')) {
    if (g.measureText(line + word).width > w && line) {
      g.fillText(line, x, y);
      y += lh;
      line = '';
    }
    line += word + ' ';
  }
  g.fillText(line, x, y);
  return y;
}

export function signTexture(text: string, color = PHOSPHOR, w = 1024, h = 192) {
  const [c, g] = canvas(w, h);
  g.fillStyle = '#060806';
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  g.font = `bold ${h * 0.5}px "Courier New", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2);
  return tex(c);
}

export function floorPaint(text: string) {
  const [c, g] = canvas(512, 256);
  g.strokeStyle = '#d9b437';
  g.lineWidth = 14;
  g.strokeRect(10, 10, 492, 236);
  for (let x = -256; x < 512; x += 48) {
    g.beginPath();
    g.moveTo(x, 246);
    g.lineTo(x + 40, 10);
    g.lineWidth = 6;
    g.globalAlpha = 0.35;
    g.stroke();
  }
  g.globalAlpha = 0.9;
  g.fillStyle = '#d9b437';
  g.font = 'bold 54px "Courier New", monospace';
  g.textAlign = 'center';
  g.fillText(text, 256, 148);
  g.globalAlpha = 1;
  return tex(c);
}
