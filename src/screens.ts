import * as THREE from 'three';
import { EFFORTS, PHOSPHOR, SIGNAL, STATIONS } from './data';
import { canvas, drawMark, tex } from './textures';

// Live screens on the war-room wall, the CRTs and the TV. Each redraws a few times a second.

export type Screen = { texture: THREE.CanvasTexture; draw: (t: number) => void; fps: number; last: number };

function screen(w: number, h: number, fps: number, paint: (g: CanvasRenderingContext2D, t: number, w: number, h: number) => void): Screen {
  const [c, g] = canvas(w, h);
  const texture = tex(c);
  const s: Screen = {
    texture,
    fps,
    last: -1,
    draw: (t) => {
      paint(g, t, w, h);
      scan(g, w, h);
      texture.needsUpdate = true;
    },
  };
  return s;
}

function scan(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
}

function bg(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#020d06';
  g.fillRect(0, 0, w, h);
}

const project = (lat: number, lon: number, w: number, h: number) => [((lon + 140) / 210) * w, ((62 - lat) / 50) * h] as const;

/** The big map: stations, links, pulses running between them. */
export function warMap() {
  return screen(1024, 512, 15, (g, t, w, h) => {
    bg(g, w, h);
    g.strokeStyle = 'rgba(125,245,155,0.12)';
    g.lineWidth = 1;
    for (let lon = -140; lon <= 70; lon += 10) {
      const [x] = project(0, lon, w, h);
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    }
    for (let lat = 12; lat <= 62; lat += 5) {
      const [, y] = project(lat, 0, w, h);
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    // dotted landmass hint: a dither field that thins toward the ocean bands
    g.fillStyle = 'rgba(125,245,155,0.18)';
    for (let i = 0; i < 1400; i++) {
      const lon = -130 + ((i * 97) % 200), lat = 15 + ((i * 53) % 45);
      const land = (lon < -60 && lat > 18) || (lon > -12 && lon < 60 && lat > 14 && !(lon > 0 && lon < 30 && lat < 32 && lat > 30));
      if (!land) continue;
      const [x, y] = project(lat, lon, w, h);
      g.fillRect(x, y, 2, 2);
    }
    const hq = STATIONS[0];
    const [hx, hy] = project(hq.lat, hq.lon, w, h);
    STATIONS.forEach((s, i) => {
      const [x, y] = project(s.lat, s.lon, w, h);
      if (i) {
        g.strokeStyle = 'rgba(75,149,96,0.6)';
        g.setLineDash([6, 6]);
        g.beginPath();
        const mx = (x + hx) / 2, my = Math.min(y, hy) - 40 - Math.abs(x - hx) * 0.08;
        g.moveTo(hx, hy);
        g.quadraticCurveTo(mx, my, x, y);
        g.stroke();
        g.setLineDash([]);
        const k = (t * 0.25 + i * 0.17) % 1;
        const px = (1 - k) * (1 - k) * hx + 2 * (1 - k) * k * mx + k * k * x;
        const py = (1 - k) * (1 - k) * hy + 2 * (1 - k) * k * my + k * k * y;
        g.fillStyle = PHOSPHOR;
        g.fillRect(px - 2, py - 2, 5, 5);
      }
      const pulse = (Math.sin(t * 3 + i) + 1) / 2;
      g.strokeStyle = PHOSPHOR;
      g.globalAlpha = 0.3 + pulse * 0.5;
      g.beginPath();
      g.arc(x, y, 8 + pulse * 10, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = PHOSPHOR;
      g.fillRect(x - 4, y - 4, 8, 8);
      g.font = 'bold 18px "Courier New", monospace';
      g.fillText(s.code, x + 12, y - 8);
    });
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 22px "Courier New", monospace';
    g.fillText('SANKTUARY // STATION NETWORK', 18, 32);
    g.font = '16px "Courier New", monospace';
    g.fillText(`${STATIONS.length} STATIONS  ·  LINK OK`, 18, h - 18);
  });
}

export function opsBoard() {
  return screen(512, 512, 2, (g, t, w, h) => {
    bg(g, w, h);
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 24px "Courier New", monospace';
    g.fillText('OPERATIONS', 18, 36);
    g.font = '17px "Courier New", monospace';
    EFFORTS.forEach((e, i) => {
      const y = 76 + i * 50;
      const lit = Math.floor(t / 2 + i) % 5 === 0;
      g.fillStyle = lit ? PHOSPHOR : 'rgba(125,245,155,0.35)';
      g.fillRect(18, y - 12, 12, 12);
      g.fillStyle = PHOSPHOR;
      g.fillText(`${e.code}  ${e.title}`, 42, y);
      g.fillStyle = 'rgba(125,245,155,0.5)';
      g.fillText(e.station, 420, y);
    });
  });
}

export function radar() {
  return screen(512, 512, 20, (g, t, w, h) => {
    g.fillStyle = 'rgba(2,13,6,0.25)';
    g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = 220;
    g.strokeStyle = 'rgba(125,245,155,0.35)';
    for (let k = 1; k <= 4; k++) {
      g.beginPath();
      g.arc(cx, cy, (r * k) / 4, 0, Math.PI * 2);
      g.stroke();
    }
    const a = t * 1.4;
    g.strokeStyle = PHOSPHOR;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.stroke();
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const ba = i * 2.1, br = 50 + ((i * 37) % 160);
      const d = (((a - ba) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      g.globalAlpha = Math.max(0, 1 - d / 2);
      g.fillStyle = PHOSPHOR;
      g.fillRect(cx + Math.cos(ba) * br - 4, cy + Math.sin(ba) * br - 4, 8, 8);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#020d06';
    g.fillRect(0, 0, w, 40);
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 20px "Courier New", monospace';
    g.fillText('FIELD OPS // THIS WEEK', 16, 28);
  });
}

export function clocks() {
  return screen(512, 512, 1, (g, _t, w, h) => {
    bg(g, w, h);
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 22px "Courier New", monospace';
    g.fillText('STATION TIME', 18, 36);
    const now = new Date();
    STATIONS.forEach((s, i) => {
      const y = 92 + i * 58;
      g.font = '20px "Courier New", monospace';
      g.fillText(s.name.toUpperCase(), 18, y);
      g.font = 'bold 34px "Courier New", monospace';
      const time = now.toLocaleTimeString('en-GB', { timeZone: s.tz, hour: '2-digit', minute: '2-digit' });
      g.fillText(time, 380, y + 4);
    });
  });
}

export function logoScreen() {
  return screen(512, 512, 4, (g, t, w, h) => {
    bg(g, w, h);
    g.globalAlpha = 0.6 + Math.sin(t * 2) * 0.25;
    drawMark(g, 112, 90, 9, PHOSPHOR, '32');
    g.globalAlpha = 1;
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 30px "Courier New", monospace';
    g.textAlign = 'center';
    g.fillText('SANKTUARY', w / 2, 430);
    g.font = '18px "Courier New", monospace';
    g.fillText(Math.floor(t * 2) % 2 ? 'SECURE LINE' : 'SECURE LINE _', w / 2, 462);
    g.textAlign = 'left';
  });
}

/** The desk CRT before you sit down: a boot prompt that invites a click. */
export function deskCrt() {
  return screen(512, 384, 3, (g, t, w, h) => {
    bg(g, w, h);
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 22px "Courier New", monospace';
    const lines = ['SANKTUARY OS', '', 'FOUNDRY   DARKROOM', 'OPERATIONS  FILES', '', 'C:\\SANKTUARY>' + (Math.floor(t * 2) % 2 ? '_' : '')];
    lines.forEach((l, i) => g.fillText(l, 28, 60 + i * 40));
    drawMark(g, 400, 36, 3, SIGNAL);
  });
}

/** Studio monitor: the track that is on, plus a live waveform when music plays. */
export function studioScreen(getLevels: () => Uint8Array | null, getTitle: () => string) {
  return screen(512, 320, 20, (g, t, w, h) => {
    bg(g, w, h);
    g.fillStyle = PHOSPHOR;
    g.font = 'bold 20px "Courier New", monospace';
    g.fillText('RENAISSANCE RADIO', 18, 32);
    g.font = '18px "Courier New", monospace';
    g.fillText(getTitle(), 18, 62, w - 36);
    const lv = getLevels();
    const n = 48;
    for (let i = 0; i < n; i++) {
      const v = lv ? lv[i * 2] / 255 : 0.08 + 0.05 * Math.sin(t * 2 + i * 0.5);
      const bh = Math.max(2, v * 200);
      g.fillStyle = i % 2 ? PHOSPHOR : SIGNAL;
      g.fillRect(18 + i * 10, h - 24 - bh, 7, bh);
    }
  });
}

export function scoreboard(get: () => { hoop: number; best: number; bag: number }) {
  return screen(512, 192, 4, (g, _t, w, h) => {
    g.fillStyle = '#050505';
    g.fillRect(0, 0, w, h);
    const s = get();
    g.fillStyle = '#ff5a3c';
    g.font = 'bold 28px "Courier New", monospace';
    g.fillText('HOOP', 24, 50);
    g.fillText('BEST', 190, 50);
    g.fillText('BAG', 360, 50);
    g.font = 'bold 76px "Courier New", monospace';
    g.fillText(String(s.hoop).padStart(2, '0'), 24, 140);
    g.fillText(String(s.best).padStart(2, '0'), 190, 140);
    g.fillText(String(s.bag).padStart(3, '0'), 340, 140);
  });
}

export function dispatchBoard(get: () => { sent: number; last: string; next: string }) {
  return screen(512, 320, 2, (g, _t, w, h) => {
    g.fillStyle = '#0b0b08';
    g.fillRect(0, 0, w, h);
    const s = get();
    g.fillStyle = '#f2c14e';
    g.font = 'bold 24px "Courier New", monospace';
    g.fillText('DISPATCH // MANIFEST', 18, 36);
    g.font = '20px "Courier New", monospace';
    g.fillText(`CRATES OUT ....... ${String(s.sent).padStart(3, '0')}`, 18, 90);
    g.fillText(`LAST TO .......... ${s.last}`, 18, 130);
    g.fillText(`NEXT STATION ..... ${s.next}`, 18, 170);
    g.font = '16px "Courier New", monospace';
    g.fillText('CARRY A CRATE TO THE YELLOW BAY.', 18, h - 50);
    g.fillText('THE NETWORK DOES THE REST.', 18, h - 26);
  });
}

/** TV static, used when the TV is idle between channels. */
export function staticNoise(g: CanvasRenderingContext2D, w: number, h: number) {
  const img = g.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
