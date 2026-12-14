// The live tagging wall: one CanvasTexture over a buffed brick bay. A raycast gives the UV, the UV
// gives the canvas pixel, an aerosol brush is stamped there. Ink settles into the mortar (the AO map
// says where the recesses are), reads wet and glossy for a few seconds, and drips if you hold still.
import * as THREE from 'three';

export type Can = { color: string; cap: 'fat' | 'skinny'; name: string };
export const CANS: Can[] = [
  { color: '#4b9560', cap: 'fat', name: 'Signal green · fat cap' },
  { color: '#f1ede4', cap: 'skinny', name: 'Bone white · skinny cap' },
  { color: '#ff8fa3', cap: 'fat', name: 'Bubblegum · fat cap' },
  { color: '#111111', cap: 'skinny', name: 'Black · skinny cap' },
  { color: '#e2c044', cap: 'fat', name: 'Chrome yellow · fat cap' },
];
const KEY = 'hqp-wall';
const S = 1024, WS = 128;

let ac: AudioContext | null = null;
function audio() {
  try {
    ac ??= new AudioContext();
    return ac;
  } catch {
    return null;
  }
}
function noiseBuf(a: AudioContext, len: number) {
  const b = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
// the mixing ball: a few hard clicks in a can
export function rattle() {
  const a = audio();
  if (!a) return;
  for (let i = 0; i < 6; i++) {
    const t = a.currentTime + i * 0.085 + Math.random() * 0.02;
    const o = a.createOscillator();
    o.type = 'square';
    o.frequency.value = 2600 + Math.random() * 900;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.05);
  }
}

export function sprayWall(brick: { map: THREE.Texture; normalMap: THREE.Texture; aoMap: THREE.Texture }, w: number, h: number) {
  const paint = document.createElement('canvas');
  paint.width = paint.height = S;
  const pg = paint.getContext('2d')!;
  const wet = document.createElement('canvas');
  wet.width = wet.height = WS;
  const wg = wet.getContext('2d')!;
  wg.fillStyle = '#000';
  wg.fillRect(0, 0, WS, WS);
  const paintTex = new THREE.CanvasTexture(paint);
  paintTex.colorSpace = THREE.SRGBColorSpace;
  const wetTex = new THREE.CanvasTexture(wet);
  // restore the last session's wall
  const saved = localStorage.getItem(KEY);
  if (saved) {
    const im = new Image();
    im.onload = () => {
      pg.drawImage(im, 0, 0);
      paintTex.needsUpdate = true;
    };
    im.src = saved;
  }

  const mat = new THREE.MeshStandardMaterial({ map: brick.map, normalMap: brick.normalMap, aoMap: brick.aoMap, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.paintMap = { value: paintTex };
    sh.uniforms.wetMap = { value: wetTex };
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvPaintUv = uv;').replace('void main() {', 'varying vec2 vPaintUv;\nvoid main() {');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform sampler2D paintMap; uniform sampler2D wetMap; varying vec2 vPaintUv;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float cav = texture2D(aoMap, vAoMapUv).r;
        // a buffed bay: grey-white primer rolled over the brick, thinner in the mortar
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .6, .56), .78 * smoothstep(.35, .9, cav));
        vec4 pt = texture2D(paintMap, vPaintUv);
        // ink pools in the recesses: denser where the AO says the mortar is
        // aerosol is opaque once it builds up; the mortar takes a little more
        float a = smoothstep(.03, .5, pt.a * mix(1.25, .9, smoothstep(.4, .95, cav)));
        diffuseColor.rgb = mix(diffuseColor.rgb, pt.rgb, a);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .22, texture2D(wetMap, vPaintUv).r * pt.a);`,
      );
  };
  mat.customProgramCacheKey = () => 'spraywall';
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.receiveShadow = true;

  let can = CANS[0];
  let last: { x: number; y: number; t: number; still: number } | null = null;
  const drips: { x: number; y: number; len: number; max: number; v: number; color: string; r: number }[] = [];
  let hiss: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  let dirty = false;

  function stamp(x: number, y: number, dt: number) {
    const r = can.cap === 'fat' ? 30 : 10;
    const n = can.cap === 'fat' ? 90 : 34;
    pg.fillStyle = can.color;
    // soft core plus overspray
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.pow(Math.random(), 1.7) * r * (Math.random() < 0.15 ? 2.2 : 1);
      pg.globalAlpha = 0.22 + Math.random() * 0.3;
      const s = Math.random() * (can.cap === 'fat' ? 2.4 : 1.4) + 0.5;
      pg.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, s, s);
    }
    // the solid core of the cone: a radial falloff that builds up as you hold
    const grad = pg.createRadialGradient(x, y, 0, x, y, r);
    const c = new THREE.Color(can.color);
    const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
    grad.addColorStop(0, `rgba(${rgb},${Math.min(0.9, 0.35 + dt * 4)})`);
    grad.addColorStop(0.55, `rgba(${rgb},${Math.min(0.5, 0.18 + dt * 2)})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    pg.globalAlpha = 1;
    pg.fillStyle = grad;
    pg.beginPath();
    pg.arc(x, y, r, 0, 7);
    pg.fill();
    // wet sheen where the paint just landed
    wg.fillStyle = '#fff';
    wg.globalAlpha = 0.6;
    wg.beginPath();
    wg.arc((x / S) * WS, (y / S) * WS, (r / S) * WS * 1.4 + 1, 0, 7);
    wg.fill();
    wg.globalAlpha = 1;
    // holding still loads the wall: after a moment a drip starts running
    if (last && Math.hypot(x - last.x, y - last.y) < r * 0.3) {
      last.still += dt;
      if (last.still > 0.45 && drips.length < 60) {
        drips.push({ x: x + (Math.random() - 0.5) * r, y: y + r * 0.4, len: 0, max: 40 + Math.random() * 140, v: 30 + Math.random() * 40, color: can.color, r: can.cap === 'fat' ? 2.2 : 1.3 });
        last.still = 0;
      }
    } else last = { x, y, t: 0, still: 0 };
    dirty = true;
  }

  return {
    mesh,
    get can() {
      return can;
    },
    setCan(i: number) {
      can = CANS[i] ?? can;
      rattle();
    },
    spray(uv: THREE.Vector2, dt: number) {
      stamp(uv.x * S, (1 - uv.y) * S, dt);
      const a = audio();
      if (a && !hiss) {
        const src = a.createBufferSource();
        src.buffer = noiseBuf(a, 1.5);
        src.loop = true;
        const f = a.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = can.cap === 'fat' ? 3000 : 5200;
        const g = a.createGain();
        g.gain.setValueAtTime(0, a.currentTime);
        g.gain.linearRampToValueAtTime(0.12, a.currentTime + 0.05);
        src.connect(f).connect(g).connect(a.destination);
        src.start();
        hiss = { src, g };
      }
    },
    stop() {
      last = null;
      if (hiss && ac) {
        hiss.g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.08);
        const h = hiss;
        setTimeout(() => h.src.stop(), 120);
        hiss = null;
      }
      this.save();
    },
    tick(dt: number) {
      // drips crawl down and thin out
      for (let i = drips.length - 1; i >= 0; i--) {
        const d = drips[i];
        const step = d.v * dt * (1 - d.len / d.max);
        if (step < 0.05 || d.len >= d.max) {
          drips.splice(i, 1);
          continue;
        }
        pg.strokeStyle = d.color;
        pg.lineWidth = d.r * (1 - (d.len / d.max) * 0.5);
        pg.lineCap = 'round';
        pg.beginPath();
        pg.moveTo(d.x, d.y + d.len);
        d.len += step;
        pg.lineTo(d.x + (Math.random() - 0.5) * 0.4, d.y + d.len);
        pg.stroke();
        dirty = true;
      }
      // the wet sheen dries over ~6 s
      wg.fillStyle = '#000';
      wg.globalAlpha = Math.min(1, dt * 0.5);
      wg.fillRect(0, 0, WS, WS);
      wg.globalAlpha = 1;
      wetTex.needsUpdate = true;
      if (dirty) {
        paintTex.needsUpdate = true;
        dirty = false;
      }
    },
    clear() {
      pg.clearRect(0, 0, S, S);
      paintTex.needsUpdate = true;
      localStorage.removeItem(KEY);
    },
    save() {
      try {
        localStorage.setItem(KEY, paint.toDataURL('image/webp', 0.8));
      } catch {
        /* storage full: the wall still stays for this visit */
      }
    },
  };
}
