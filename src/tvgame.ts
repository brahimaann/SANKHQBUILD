import * as THREE from 'three';
import { STATIONS } from './data';
import { canvas, tex } from './textures';
import { staticNoise } from './screens';

// SIGNAL RUN: the cartridge in the TV corner. Route the signal through the grid,
// pick up each station, don't cross your own line. Arrow keys / WASD, or the pad on phones.

const W = 32, H = 24, CELL = 16;

export class TvGame {
  texture: THREE.CanvasTexture;
  playing = false;
  best = Number(localStorage.getItem('hq:tv-best') || 0);
  private g: CanvasRenderingContext2D;
  private body: [number, number][] = [];
  private dir: [number, number] = [1, 0];
  private queued: [number, number] | null = null;
  private food: [number, number] = [10, 10];
  private station = 0;
  private score = 0;
  private acc = 0;
  private over = false;
  private channelT = 0;

  constructor() {
    const [c, g] = canvas(W * CELL, H * CELL);
    this.g = g;
    this.texture = tex(c);
    this.texture.magFilter = THREE.NearestFilter;
  }

  start() {
    this.playing = true;
    this.over = false;
    this.body = [[8, 12], [7, 12], [6, 12]];
    this.dir = [1, 0];
    this.score = 0;
    this.station = 0;
    this.place();
  }

  stop() {
    this.playing = false;
  }

  steer(dx: number, dy: number) {
    if (!this.playing) return;
    if (this.over) return this.start();
    const [cx, cy] = this.queued ?? this.dir;
    if (dx === -cx && dy === -cy) return;
    this.queued = [dx, dy];
  }

  private place() {
    do this.food = [1 + Math.floor(Math.random() * (W - 2)), 3 + Math.floor(Math.random() * (H - 4))];
    while (this.body.some(([x, y]) => x === this.food[0] && y === this.food[1]));
  }

  private step() {
    if (this.queued) (this.dir = this.queued), (this.queued = null);
    const [hx, hy] = this.body[0];
    const nx = (hx + this.dir[0] + W) % W, ny = hy + this.dir[1];
    if (ny < 2 || ny >= H || this.body.some(([x, y]) => x === nx && y === ny)) {
      this.over = true;
      if (this.score > this.best) localStorage.setItem('hq:tv-best', String((this.best = this.score)));
      return;
    }
    this.body.unshift([nx, ny]);
    if (nx === this.food[0] && ny === this.food[1]) {
      this.score++;
      this.station = (this.station + 1) % STATIONS.length;
      this.place();
    } else this.body.pop();
  }

  update(dt: number, t: number) {
    const g = this.g;
    if (!this.playing) {
      // attract mode: static with a channel card that drifts in and out
      this.channelT += dt;
      if (this.channelT < 0.06) return;
      this.channelT = 0;
      staticNoise(g, W * CELL, H * CELL);
      if (Math.floor(t / 3) % 2) {
        g.fillStyle = '#000';
        g.fillRect(60, 140, 392, 110);
        g.fillStyle = '#7df59b';
        g.font = 'bold 34px "Courier New", monospace';
        g.textAlign = 'center';
        g.fillText('SIGNAL RUN', 256, 190);
        g.font = '18px "Courier New", monospace';
        g.fillText('PRESS E TO PLAY', 256, 226);
        g.textAlign = 'left';
      }
      this.texture.needsUpdate = true;
      return;
    }
    this.acc += dt;
    const speed = Math.max(0.055, 0.11 - this.score * 0.003);
    while (this.acc > speed) {
      this.acc -= speed;
      if (!this.over) this.step();
    }
    g.fillStyle = '#020d06';
    g.fillRect(0, 0, W * CELL, H * CELL);
    g.fillStyle = 'rgba(125,245,155,0.08)';
    for (let x = 0; x < W; x++) for (let y = 2; y < H; y++) g.fillRect(x * CELL + 7, y * CELL + 7, 2, 2);
    g.fillStyle = '#7df59b';
    g.font = 'bold 18px "Courier New", monospace';
    g.fillText(`SIGNAL RUN   ${String(this.score).padStart(2, '0')}   BEST ${String(this.best).padStart(2, '0')}`, 8, 22);
    const st = STATIONS[this.station];
    const blink = Math.floor(t * 4) % 2;
    g.fillStyle = blink ? '#7df59b' : '#4b9560';
    g.fillRect(this.food[0] * CELL + 2, this.food[1] * CELL + 2, CELL - 4, CELL - 4);
    g.font = 'bold 12px "Courier New", monospace';
    g.fillText(st.code, Math.min(this.food[0] * CELL + 18, W * CELL - 30), this.food[1] * CELL + 12);
    this.body.forEach(([x, y], i) => {
      g.fillStyle = i ? '#4b9560' : '#d6ffe0';
      g.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    });
    if (this.over) {
      g.fillStyle = 'rgba(0,0,0,0.8)';
      g.fillRect(60, 150, 392, 100);
      g.fillStyle = '#7df59b';
      g.textAlign = 'center';
      g.font = 'bold 30px "Courier New", monospace';
      g.fillText('LINK LOST', 256, 196);
      g.font = '16px "Courier New", monospace';
      g.fillText('ANY ARROW TO RETRY', 256, 228);
      g.textAlign = 'left';
    }
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 0; y < H * CELL; y += 3) g.fillRect(0, y, W * CELL, 1);
    this.texture.needsUpdate = true;
  }
}
