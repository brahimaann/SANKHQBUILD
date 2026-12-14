// The 3 x 2 monitor wall as a live index: the network map, and a station readout when a node is clicked.
// Everything is drawn into one canvas that the six monitors share through their UV slices, so new data
// in hq.json changes the wall with no 3D rebuild.
import * as THREE from 'three';

export type Station = { id: string; code: string; name: string; tz: string; x: number; y: number; status: string; dispatch: string; hood: string };
export type Artist = { id: string; sample?: boolean; name: string; station: string; craft: string; status: string; bio: string; tracks: { title: string; url: string }[]; ops: string[]; links: string[] };
export type Venue = { id: string; sample?: boolean; name: string; station: string; hood: string; report: string; artists: string[] };
export type HQEvent = { id: string; sample?: boolean; station: string; venue: string; title: string; kind: string; date: string; radius: string };
export type HQData = { stations: Station[]; artists: Artist[]; venues: Venue[]; events: HQEvent[] };

// one tile per monitor; the canvas matches the 3 x 2 wall's aspect
const TW = 544, TH = 496, W = TW * 3, H = TH * 2;
const PH = '#7df59b', DIM = 'rgba(125,245,155,0.45)', BG = '#020a05';
type Hit = { x: number; y: number; w: number; h: number; act: () => void };

export function stationWall(data: HQData, on: { artist: (id: string) => void; venue: (id: string) => void; changed?: () => void }) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  let sel: Station | null = null;
  let hover = -1;
  let hits: Hit[] = [];
  let lastClock = '';

  const mono = (px: number, bold = false) => `${bold ? 'bold ' : ''}${px}px "Courier New", monospace`;
  const text = (s: string, x: number, y: number, px: number, col = PH, bold = false) => {
    g.font = mono(px, bold);
    g.fillStyle = col;
    g.fillText(s, x, y);
  };
  const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const wrap = (s: string, x: number, y: number, px: number, maxW: number, lines: number, col = PH) => {
    g.font = mono(px);
    const words = s.split(' ');
    let line = '', n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) {
        text(line, x, y + n * px * 1.3, px, col);
        line = w;
        if (++n >= lines) return;
      } else line = t;
    }
    if (line) text(line, x, y + n * px * 1.3, px, col);
  };
  const button = (label: string, x: number, y: number, act: () => void, w?: number) => {
    g.font = mono(26, true);
    const bw = w ?? g.measureText(label).width + 28;
    const i = hits.length;
    const hv = hover === i;
    g.fillStyle = hv ? PH : 'rgba(125,245,155,0.12)';
    g.fillRect(x, y, bw, 40);
    g.strokeStyle = PH;
    g.lineWidth = 2;
    g.strokeRect(x, y, bw, 40);
    text(label, x + 14, y + 29, 26, hv ? BG : PH, true);
    hits.push({ x, y, w: bw, h: 40, act });
  };
  const row = (x: number, y: number, w: number, h: number, act: () => void) => {
    const i = hits.length;
    if (hover === i) {
      g.fillStyle = 'rgba(125,245,155,0.16)';
      g.fillRect(x, y, w, h);
    }
    hits.push({ x, y, w, h, act });
  };
  const timeIn = (tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
  const scan = () => {
    g.fillStyle = 'rgba(0,0,0,0.2)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  };

  function drawMap() {
    // grid and land dots
    g.strokeStyle = 'rgba(125,245,155,0.08)';
    g.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    text('SANKTUARY // STATION NETWORK', 30, 52, 34, PH, true);
    text('CLICK A STATION', 30, 92, 22, DIM);
    const msp = data.stations[0];
    // links from home station
    g.setLineDash([6, 8]);
    g.strokeStyle = DIM;
    for (const s of data.stations.slice(1)) {
      const ax = msp.x * W, ay = msp.y * H, bx = s.x * W, by = s.y * H;
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 120, bx, by);
      g.stroke();
    }
    g.setLineDash([]);
    const t = performance.now() / 1000;
    for (const s of data.stations) {
      const x = s.x * W, y = s.y * H;
      const i = hits.length;
      const hv = hover === i;
      const pulse = 22 + ((t * 18 + x) % 26);
      g.strokeStyle = s.status === 'QUIET' ? DIM : PH;
      g.globalAlpha = 1 - (pulse - 22) / 26;
      g.beginPath(); g.arc(x, y, pulse, 0, 7); g.stroke();
      g.globalAlpha = 1;
      g.lineWidth = hv ? 4 : 2;
      g.beginPath(); g.arc(x, y, 20, 0, 7); g.stroke();
      g.lineWidth = 1;
      g.fillStyle = PH;
      g.fillRect(x - 6, y - 6, 12, 12);
      text(s.code, x + 30, y - 8, 30, PH, true);
      text(s.name.toUpperCase(), x + 30, y + 20, 18, hv ? PH : DIM);
      hits.push({ x: x - 40, y: y - 40, w: 220, h: 80, act: () => open(s) });
    }
    text(`${data.stations.length} STATIONS  ·  LINK OK`, 30, H - 30, 22, DIM);
  }

  function drawStation(s: Station) {
    // left column: the node close up, its clock, dispatch status
    const x0 = 30;
    text(`STATION ${s.code}`, x0, 60, 40, PH, true);
    text(s.name.toUpperCase(), x0, 96, 24, DIM);
    const cx = TW / 2, cy = 290;
    g.strokeStyle = 'rgba(125,245,155,0.18)';
    for (let i = -6; i <= 6; i++) {
      g.beginPath(); g.moveTo(cx + i * 34, cy - 160); g.lineTo(cx + i * 34 + 30, cy + 160); g.stroke();
      g.beginPath(); g.moveTo(cx - 200, cy + i * 28); g.lineTo(cx + 200, cy + i * 28 - 18); g.stroke();
    }
    g.strokeStyle = PH;
    for (const r of [30, 70, 120]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    g.fillStyle = PH;
    g.fillRect(cx - 9, cy - 9, 18, 18);
    text(s.hood.toUpperCase(), cx - 130, cy + 150, 20, DIM);
    // bottom-left tile
    const y1 = TH + 20;
    text('LOCAL TIME', x0, y1 + 40, 22, DIM);
    text(timeIn(s.tz), x0, y1 + 120, 84, PH, true);
    text('DISPATCH', x0, y1 + 190, 22, DIM);
    text(s.status, x0 + 150, y1 + 190, 26, s.status === 'QUIET' ? DIM : PH, true);
    wrap(s.dispatch, x0, y1 + 232, 22, TW - 60, 3);
    button('< NETWORK', x0, H - 80, () => open(null));

    // centre column: operatives tied to this station
    const xc = TW + 30;
    text('OPERATIVES', xc, 60, 32, PH, true);
    const ops = data.artists.filter((a) => a.station === s.id);
    if (!ops.length) text('No contacts yet.', xc, 120, 24, DIM);
    ops.slice(0, 7).forEach((a, i) => {
      const y = 100 + i * 120;
      row(xc - 14, y, TW - 32, 108, () => on.artist(a.id));
      text(a.name.toUpperCase(), xc, y + 38, 30, PH, true);
      text(`${a.craft.toUpperCase()}  ·  ${a.status}`, xc, y + 72, 20, DIM);
      text('OPEN DOSSIER >', xc + TW - 230, y + 72, 18, PH);
      if (a.sample) text('SAMPLE', xc + TW - 140, y + 38, 16, DIM);
    });

    // right column: events in and near the station
    const xr = TW * 2 + 30;
    text('NEAR THE STATION', xr, 60, 32, PH, true);
    const evs = data.events.filter((e) => e.station === s.id).sort((a, b) => a.date.localeCompare(b.date));
    if (!evs.length) text('Nothing on the board.', xr, 120, 24, DIM);
    evs.slice(0, 6).forEach((e, i) => {
      const v = data.venues.find((v) => v.id === e.venue);
      const y = 100 + i * 140;
      row(xr - 14, y, TW - 32, 128, () => v && on.venue(v.id));
      const d = new Date(e.date + 'T12:00:00');
      text(d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).toUpperCase(), xr, y + 40, 30, PH, true);
      text(e.kind, xr + 150, y + 40, 20, DIM);
      text(clip(e.title.toUpperCase(), 26), xr, y + 78, 24, PH);
      text(clip(`${v?.name ?? ''} · ${v?.hood ?? ''} · ${e.radius}`, 40), xr, y + 110, 18, DIM);
    });
  }

  function draw() {
    hits = [];
    g.fillStyle = BG;
    g.fillRect(0, 0, W, H);
    if (sel) drawStation(sel);
    else drawMap();
    scan();
    tex.needsUpdate = true;
  }
  function open(s: Station | null) {
    sel = s;
    hover = -1;
    draw();
    on.changed?.();
  }
  const at = (uv: THREE.Vector2) => {
    const px = uv.x * W, py = (1 - uv.y) * H;
    return hits.findIndex((h) => px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h);
  };
  draw();
  return {
    tex,
    // the map pulses and the clock ticks: redraw a few times a second, not every frame
    tick() {
      const k = sel ? timeIn(sel.tz) : String(Math.floor(performance.now() / 120));
      if (k !== lastClock) {
        lastClock = k;
        draw();
      }
    },
    hover(uv: THREE.Vector2 | null) {
      const i = uv ? at(uv) : -1;
      if (i !== hover) {
        hover = i;
        draw();
      }
      return i >= 0;
    },
    click(uv: THREE.Vector2) {
      const i = at(uv);
      if (i >= 0) hits[i].act();
      return i >= 0;
    },
    open: (id: string | null) => open(data.stations.find((s) => s.id === id) ?? null),
    get station() {
      return sel;
    },
  };
}
