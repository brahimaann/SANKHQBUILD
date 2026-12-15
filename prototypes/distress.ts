// Step 5: paper and paint that has lived on a wall. Wheat-pasted posters get torn edges, a curled corner,
// masking tape and the brick showing through the paper (the wall's own AO map, sampled in world space,
// darkens the paste where the mortar is). Tags are generated: throw-ups, handstyles and stickers with
// drips, layered over each other and over the posters. Canvases get weave, drips, scuffs and tape.
import * as THREE from 'three';

let seed = 1;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// where a wall's brick texture sits in world space: u = (ax·x + az·z + c)·rep.x, v = y / h · rep.y
export type WallMap = { ao: THREE.Texture; ax: number; az: number; c: number; rep: [number, number]; h: number };

function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// a ragged edge: walk the outline in small steps with a random inward offset
function raggedRect(g: CanvasRenderingContext2D, w: number, h: number, amp: number) {
  const step = 6;
  g.beginPath();
  const pts: [number, number][] = [];
  for (let x = 0; x <= w; x += step) pts.push([x, r() * amp]);
  for (let y = 0; y <= h; y += step) pts.push([w - r() * amp, y]);
  for (let x = w; x >= 0; x -= step) pts.push([x, h - r() * amp]);
  for (let y = h; y >= 0; y -= step) pts.push([r() * amp, y]);
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

// a torn-off chunk: an irregular blob from an edge point inward
function chunk(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number) {
  g.beginPath();
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = rad * (0.55 + r() * 0.6);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}

// age a printed sheet in place: yellowing, paste stains, creases, edge wear
function age(g: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = `rgba(222,200,150,${0.35 * amount})`;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    const x = r() * w, y = r() * h, rad = 30 + r() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(150,120,70,${0.25 * amount})`);
    gr.addColorStop(1, 'rgba(150,120,70,0)');
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // grime collects toward the bottom where hands and rain reach
  const v = g.createLinearGradient(0, h * 0.55, 0, h);
  v.addColorStop(0, 'rgba(80,65,45,0)');
  v.addColorStop(1, `rgba(80,65,45,${0.45 * amount})`);
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  // creases from the paste brush: light and dark line pairs
  for (let i = 0; i < 7; i++) {
    const y0 = r() * h, y1 = y0 + (r() - 0.5) * h * 0.4;
    g.lineWidth = 1 + r() * 2;
    g.strokeStyle = `rgba(255,248,230,${0.25 * amount})`;
    g.beginPath();
    g.moveTo(0, y0);
    g.quadraticCurveTo(w / 2, (y0 + y1) / 2 + (r() - 0.5) * 60, w, y1);
    g.stroke();
    g.strokeStyle = `rgba(40,30,20,${0.22 * amount})`;
    g.beginPath();
    g.moveTo(0, y0 + 2);
    g.quadraticCurveTo(w / 2, (y0 + y1) / 2 + 2, w, y1 + 2);
    g.stroke();
  }
  // scuffed print: tiny flecks where the ink came off
  g.fillStyle = `rgba(235,225,200,${0.5 * amount})`;
  for (let i = 0; i < 260 * amount; i++) g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
}

// tear the sheet: ragged outline, a few chunks out of the edges, white fibre where it ripped
function tear(g: CanvasRenderingContext2D, w: number, h: number, chunks: number) {
  const holes: [number, number, number, number][] = [];
  for (let i = 0; i < chunks; i++) {
    const side = Math.floor(r() * 4);
    const t = 0.15 + r() * 0.7;
    const [x, y] = side === 0 ? [t * w, 0] : side === 1 ? [w, t * h] : side === 2 ? [t * w, h] : [0, t * h];
    holes.push([x, y, 40 + r() * 90, Math.floor(r() * 1e6) + 1]);
  }
  // fibre rim first: a slightly bigger chunk painted paper-white, then cut the real chunk inside it
  g.fillStyle = 'rgba(238,232,214,0.95)';
  for (const [x, y, rad, hs] of holes) {
    seed = hs;
    chunk(g, x, y, rad * 1.12);
    g.fill();
  }
  g.globalCompositeOperation = 'destination-out';
  for (const [x, y, rad, hs] of holes) {
    seed = hs;
    chunk(g, x, y, rad);
    g.fill();
  }
  // ragged outer edge
  g.globalCompositeOperation = 'destination-in';
  raggedRect(g, w, h, 7);
  g.fill();
  g.globalCompositeOperation = 'source-over';
}

// a poster from an image URL: drawn, aged and torn once the image arrives
export function posterTexture(url: string, s: number, wear = 1, w = 512, h = 720) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const t = tex(c);
  const img = new Image();
  img.onload = () => {
    seed = s * 977 + 3;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0, w, h);
    age(g, w, h, wear);
    tear(g, w, h, 1 + Math.floor(r() * 2 * wear));
    t.needsUpdate = true;
  };
  img.src = url;
  return t;
}

// what is left of an older poster after the next one went over it: one irregular scrap
export function scrapTexture(url: string, s: number, w = 512, h = 720) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const t = tex(c);
  const img = new Image();
  img.onload = () => {
    seed = s * 613 + 11;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0, w, h);
    age(g, w, h, 1.6);
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = '#000';
    chunk(g, w * (0.3 + r() * 0.4), h * (0.3 + r() * 0.4), Math.min(w, h) * 0.45);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    t.needsUpdate = true;
  };
  img.src = url;
  return t;
}

// a paper plane that lifts at one corner; `bleed` (vertex attribute) is 1 where the paper is pasted flat
export function curledPlane(w: number, h: number, curl: number, corner: 0 | 1 | 2 | 3) {
  const geo = new THREE.PlaneGeometry(w, h, 14, 18);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const bleed = new Float32Array(p.count);
  const sx = corner === 1 || corner === 2 ? 1 : -1, sy = corner >= 2 ? -1 : 1;
  const reach = Math.min(w, h) * 0.42;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    // distance from the corner along the diagonal
    const d = (w / 2 - sx * x + (h / 2 - sy * y)) / reach;
    const t = Math.max(0, 1 - d);
    const lift = t * t * curl;
    // bubbles in the paste: small random lumps everywhere
    const bub = Math.max(0, Math.sin(x * 23 + y * 17) * Math.sin(x * 11 - y * 29)) * 0.0025;
    p.setZ(i, lift + bub);
    // the lifted flap also rolls back toward the middle
    p.setX(i, x - sx * lift * 0.35);
    p.setY(i, y - sy * lift * 0.35);
    bleed[i] = 1 - Math.min(1, t * 3);
  }
  geo.setAttribute('bleed', new THREE.BufferAttribute(bleed, 1));
  geo.computeVertexNormals();
  return geo;
}

// paste on brick: the mortar reads through the paper, the back of the sheet is plain paper
export function pasteMat(map: THREE.Texture, wall: WallMap, through = 0.55, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, ...extra });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAO = { value: wall.ao };
    sh.uniforms.uW = { value: new THREE.Vector4(wall.ax * wall.rep[0], wall.az * wall.rep[0], wall.c * wall.rep[0], wall.rep[1] / wall.h) };
    sh.uniforms.uThrough = { value: through };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bleed;\nvarying float vBleed;\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBleed = bleed;\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uAO;\nuniform vec4 uW;\nuniform float uThrough;\nvarying float vBleed;\nvarying vec3 vWP;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 bu = vec2(uW.x * vWP.x + uW.y * vWP.z + uW.z, vWP.y * uW.w);
        float bao = texture2D(uAO, bu).r;
        diffuseColor.rgb *= mix(1.0, smoothstep(0.25, 0.95, bao), uThrough * vBleed);
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.70, 0.66, 0.58) * mix(1.0, 0.8, vBleed);`,
      );
  };
  m.customProgramCacheKey = () => 'paste' + through;
  return m;
}
// flat geometry needs the attribute too
export function flatPlane(w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h);
  g.setAttribute('bleed', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  return g;
}

// masking tape: a translucent cream strip with torn ends
let tapeTex: THREE.Texture | null = null;
export function tapeMat() {
  if (!tapeTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d')!;
    seed = 4242;
    g.fillStyle = 'rgba(219,201,152,0.86)';
    g.beginPath();
    g.moveTo(10, 8);
    for (let y = 8; y <= 88; y += 8) g.lineTo(4 + r() * 12, y);
    for (let y = 88; y >= 8; y -= 8) g.lineTo(244 + r() * 10, y);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(120,100,60,0.18)';
    for (let i = 0; i < 60; i++) g.fillRect(r() * 256, 10 + r() * 76, 2 + r() * 10, 1);
    tapeTex = tex(c);
  }
  return new THREE.MeshStandardMaterial({ map: tapeTex, transparent: true, alphaTest: 0.1, roughness: 0.6, depthWrite: false });
}

// ---------------- tags ----------------
const WRITERS = ['KAYO', 'DRE', 'NIA', 'SOL', 'B.A.', 'SANK', 'MRND', '651', 'TWINZ', 'OMNI', 'RUEL', 'KEEP GOING', 'ZOWE', 'MHOTC', 'SIGNAL', 'BOKA'];
const INKS = ['#4b9560', '#f1ede4', '#111111', '#ff8fa3', '#e2c044', '#d64a2b', '#5ab0e0', '#c0c0c0'];
export type TagStyle = 'throwup' | 'hand' | 'sticker' | 'stencil';

function drips(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, color: string, n: number, w: number) {
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const len = 15 + r() * r() * 140;
    g.lineWidth = w * (0.5 + r());
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x + (r() - 0.5) * 3, y + len);
    g.stroke();
    g.beginPath();
    g.arc(x, y + len, g.lineWidth * 0.75, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  }
}

export function tagTexture(s: number, style: TagStyle) {
  seed = s * 7919 + 1;
  const W = style === 'sticker' ? 256 : 1024, Hh = style === 'sticker' ? 160 : 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Hh;
  const g = c.getContext('2d')!;
  const word = WRITERS[Math.floor(r() * WRITERS.length)];
  const ink = INKS[Math.floor(r() * INKS.length)];
  let out = INKS[Math.floor(r() * INKS.length)];
  if (out === ink) out = ink === '#111111' ? '#f1ede4' : '#111111';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (style === 'throwup') {
    // bubble letters: fat outline, fill, a quick highlight, drips off the bottom
    const size = word.length > 6 ? 150 : 230;
    g.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    g.setTransform(1, 0, -0.18 + r() * 0.1, 1, 60, 0);
    g.lineWidth = 34;
    g.strokeStyle = out;
    g.strokeText(word, W / 2, Hh / 2);
    g.fillStyle = ink;
    g.fillText(word, W / 2, Hh / 2);
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.strokeText(word, W / 2 - 6, Hh / 2 - 8);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const tw = Math.min(W - 80, g.measureText(word).width);
    drips(g, W / 2 - tw / 2, W / 2 + tw / 2, Hh / 2 + size * 0.36, out, 7, 5);
  } else if (style === 'hand') {
    // a handstyle: one fast line, slanted, with an underline swoosh and a crown or a star
    g.font = `italic 700 ${190 + r() * 60}px "Brush Script MT", "Segoe Script", cursive`;
    g.setTransform(1, -0.12 + r() * 0.08, -0.35, 1, 40, 30);
    g.lineWidth = 9;
    g.strokeStyle = ink;
    g.strokeText(word, W / 2, Hh / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath();
    g.moveTo(W * 0.2, Hh * 0.8);
    g.bezierCurveTo(W * 0.45, Hh * 0.95, W * 0.7, Hh * 0.62, W * 0.92, Hh * 0.7);
    g.lineWidth = 7;
    g.stroke();
    if (r() > 0.5) {
      g.beginPath();
      const x = W * 0.78, y = Hh * 0.18;
      g.moveTo(x - 40, y + 30);
      g.lineTo(x - 30, y - 20);
      g.lineTo(x - 5, y + 10);
      g.lineTo(x + 15, y - 30);
      g.lineTo(x + 30, y + 10);
      g.lineTo(x + 50, y - 20);
      g.lineTo(x + 55, y + 30);
      g.stroke();
    }
    drips(g, W * 0.25, W * 0.8, Hh * 0.62, ink, 3, 3);
  } else if (style === 'sticker') {
    // a "HELLO my name is" slap: torn label, red band, marker name
    const red = r() > 0.4;
    g.fillStyle = '#f4f1e8';
    raggedRect(g, W, Hh, 4);
    g.fill();
    g.fillStyle = red ? '#c8262c' : '#2a5aa8';
    g.fillRect(0, 0, W, 46);
    g.fillRect(0, Hh - 16, W, 16);
    g.fillStyle = '#fff';
    g.font = 'bold 26px Arial, sans-serif';
    g.fillText('HELLO', W / 2, 18);
    g.font = '13px Arial, sans-serif';
    g.fillText('my name is', W / 2, 38);
    g.fillStyle = '#111';
    g.font = 'italic 700 64px "Brush Script MT", cursive';
    g.fillText(word, W / 2, 100);
    age(g, W, Hh, 0.8);
  } else {
    // stencil: hard-edged block letters with overspray
    g.font = `900 ${word.length > 6 ? 130 : 200}px "Courier New", monospace`;
    g.shadowColor = ink;
    g.shadowBlur = 18;
    g.fillStyle = ink;
    g.fillText(word, W / 2, Hh / 2);
    g.shadowBlur = 0;
    // stencil bridges
    g.globalCompositeOperation = 'destination-out';
    for (let x = 60; x < W; x += 70 + r() * 30) g.fillRect(x, 0, 7, Hh);
    g.globalCompositeOperation = 'source-over';
  }
  // weathering: the wall shows through worn paint
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`;
    g.fillRect(r() * W, r() * Hh, 1 + r() * 4, 1 + r() * 3);
  }
  g.globalCompositeOperation = 'source-over';
  return tex(c);
}

// ---------------- canvases ----------------
// layer studio wear over a painting canvas: weave, drips, gesso edges, scuffs, a little tape
export function wearCanvas(t: THREE.CanvasTexture, s: number) {
  const c = t.image as HTMLCanvasElement;
  const g = c.getContext('2d')!;
  const w = c.width, h = c.height;
  seed = s * 331 + 5;
  // raw gesso margin where the paint stopped short of the edge
  g.strokeStyle = 'rgba(236,230,214,0.9)';
  g.lineWidth = 10 + r() * 10;
  g.strokeRect(0, 0, w, h);
  // drips running down from the strokes
  for (let i = 0; i < 9; i++) {
    const x = r() * w, y = r() * h * 0.7;
    const px = g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    g.strokeStyle = `rgb(${px[0]},${px[1]},${px[2]})`;
    g.lineWidth = 2 + r() * 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 2, y + 30 + r() * 160);
    g.stroke();
  }
  // weave: a fine cross grid
  g.globalAlpha = 0.07;
  g.fillStyle = '#000';
  for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
  g.globalAlpha = 1;
  // floor scuffs and dust at the bottom where it leans
  const v = g.createLinearGradient(0, h * 0.75, 0, h);
  v.addColorStop(0, 'rgba(70,58,44,0)');
  v.addColorStop(1, 'rgba(70,58,44,0.55)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  // a strip of tape from an old crit
  if (r() > 0.4) {
    g.save();
    g.translate(w * (0.15 + r() * 0.6), h * (0.05 + r() * 0.2));
    g.rotate((r() - 0.5) * 0.9);
    g.fillStyle = 'rgba(219,201,152,0.85)';
    g.fillRect(-60, -14, 120, 28);
    g.restore();
  }
  // one has a slash, repaired badly
  if (s % 3 === 0) {
    g.strokeStyle = 'rgba(20,16,12,0.9)';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w * 0.3, h * 0.35);
    g.lineTo(w * 0.42, h * 0.48);
    g.lineTo(w * 0.47, h * 0.55);
    g.stroke();
    g.strokeStyle = 'rgba(240,232,214,0.7)';
    g.lineWidth = 2;
    g.stroke();
  }
  t.needsUpdate = true;
  return t;
}
