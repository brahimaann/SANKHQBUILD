// Event lanes are transient estimates from the mix, not isolated stems.
export type Frame = number[]; // kick, clap, hats, melody attack, energy, brightness, pitch class, flatness, novelty
export type Score = { fps: number; bpm: number; offset: number; frames: Frame[]; id: string };
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export class Listener {
  previous: number[] = [];
  means = [0, 0, 0, 0];
  variance = [0, 0, 0, 0];
  last = [-1, -1, -1, -1];
  peak = 0.004;
  slow = 0;
  pitch = 0;
  chroma = new Float32Array(12);
  read(mag: Float32Array, hz: number, t: number, rms: number, dt: number): Frame {
    const flux = [0, 0, 0, 0];
    let mass = 0,
      moment = 0,
      logs = 0,
      n = 0;
    const decay = Math.exp(-dt * 8);
    for (let i = 0; i < 12; i++) this.chroma[i] *= decay;
    for (let i = 1; i < mag.length && i * hz < 11500; i++) {
      const f = i * hz,
        a = mag[i],
        v = Math.log1p(700 * a);
      const d = Math.max(0, v - (this.previous[i] ?? v));
      this.previous[i] = v;
      if (f < 145) flux[0] += d;
      if ((f >= 155 && f < 410) || (f > 2050 && f < 4900)) flux[1] += d * (f < 410 ? 3 : 1);
      if (f > 5450) flux[2] += d;
      if (f > 180 && f < 1800) {
        flux[3] += d;
        this.chroma[(Math.round(12 * Math.log2(f / 440)) + 129) % 12] += a * a;
      }
      mass += a;
      moment += a * f;
      logs += Math.log(a + 1e-8);
      n++;
    }
    this.peak = Math.max(0.003, rms, this.peak * Math.exp(-dt / 4));
    const energy = clamp(rms / this.peak);
    const novelty = Math.abs(energy - this.slow);
    this.slow += (energy - this.slow) * (1 - Math.exp(-dt * 0.8));
    const note = this.chroma.indexOf(Math.max(...this.chroma));
    if (this.chroma[note] > this.chroma[this.pitch] * 1.38) this.pitch = note;
    const events = flux.map((v, i) => {
      const diff = v - this.means[i],
        z = diff / (Math.sqrt(this.variance[i]) + 0.04);
      const a = 1 - Math.exp(-dt * 1.45);
      this.means[i] += diff * a;
      this.variance[i] += (diff * diff - this.variance[i]) * a;
      if (t - this.last[i] < [0.135, 0.11, 0.062, 0.095][i] || z < 1.25 || energy < 0.035) return 0;
      this.last[i] = t;
      return clamp(z * 0.33) * Math.sqrt(energy);
    });
    return [
      ...events,
      energy,
      clamp(moment / (mass + 0.00001) / 4000),
      this.pitch,
      clamp(Math.exp(logs / n) / (mass / n + 1e-8)),
      novelty,
    ];
  }
}
export const quiet = [0, 0, 0, 0, 0, 0, 0, 0, 0];
export class Motion {
  x = new Float32Array(10);
  v = new Float32Array(10);
  time = -1;
  seed = 1;
  angle = 0;
  phase = 0;
  pitch = 0;
  lastNote = -2;
  from = 0;
  to = 0;
  transition = 0;
  duration = 1;
  changed = 0;
  lastBeat = -1;
  weights = [1, 0, 0];
  order = 3;
  oldOrder = 3;
  hit = 0;
  ripple = 2;
  energy = 0;
  light = 0;
  constructor(id: string) {
    for (const c of id) this.seed = (Math.imul(this.seed, 31) + c.charCodeAt(0)) >>> 0;
    this.angle = (this.seed % 628) / 100;
    this.from = this.to = this.seed % 3;
    this.weights = this.weights.map((_, i) => +(i === this.to));
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  step(f: Frame, t: number, bpm: number, offset = 0) {
    const dt = this.time < 0 ? 1 / 60 : Math.max(0, Math.min(0.06, t - this.time));
    if (!dt) return;
    this.time = t;
    const [kick, clap, hat, note, energy, bright, pitch, noise, change] = f;
    this.phase = ((t - offset) * bpm) / 60;
    this.energy += (energy - this.energy) * (1 - Math.exp(-dt * 14));
    this.light += (bright + 0.3 * noise - this.light) * (1 - Math.exp(-dt * 5));
    // Prefer a strong attack near a bar line, with a phrase-length ceiling.
    const beat = Math.floor(this.phase + 0.1);
    const since = t - this.changed;
    const bar = beat !== this.lastBeat && beat % 4 === 0;
    const accent = kick + 0.7 * clap + 0.42 * change;
    if (
      energy > 0.025 &&
      since > 3.2 &&
      ((bar && since > 4.1) ||
        (accent > 0.82 && since > 4.7) ||
        (since > 6.6 && note + hat + accent > 0.15))
    ) {
      this.from = this.to;
      this.to = (this.to + 1) % 3;
      this.changed = t;
      this.duration = clamp(105 / (bpm || 90) - 0.4) + 0.46;
    }
    this.lastBeat = beat;
    const q = clamp((t - this.changed) / this.duration);
    this.transition = q * q * (3 - 2 * q);
    for (let i = 0; i < 3; i++)
      this.weights[i] =
        (this.from === i ? 1 - this.transition : 0) + (this.to === i ? this.transition : 0);
    const axis = this.random() * 6.28;
    this.hit = Math.max(kick, this.hit * Math.exp(-dt * 10));
    this.ripple = clap > 0.22 ? 0 : this.ripple + dt;
    if (t - this.lastNote > 1.6 && (note > 0.15 || change > 0.45)) {
      this.oldOrder = this.order;
      this.order = 3 + ((pitch + Math.round(3 * bright)) % 4);
      this.lastNote = t;
    }
    this.pitch +=
      Math.atan2(Math.sin(pitch * 0.524 - this.pitch), Math.cos(pitch * 0.524 - this.pitch)) *
      (1 - Math.exp(-dt * 3));
    this.angle += ((dt * bpm) / 60) * (0.17 + 0.33 * this.energy + 0.16 * this.light) + 0.07 * note;
    for (let i = 0; i < 10; i++) {
      const impulse =
        i === 0
          ? kick * 15
          : i === 1
            ? clap * 13
            : i === 2
              ? hat * 17
              : (kick * 5 + note * 7 + clap * 4 + hat * 2) * Math.sin(axis * i + pitch);
      this.v[i] += impulse;
      const k = 125 + 40 * i;
      for (let left = dt; left > 0; left -= 0.008) {
        const h = Math.min(left, 0.008);
        this.v[i] -= h * (k * this.x[i] + (8 + i * 0.72) * this.v[i]);
        this.x[i] += h * this.v[i];
      }
    }
  }
}
export class Timeline {
  motion: Motion;
  score: Score;
  cursor = -1;
  constructor(score: Score) {
    this.score = score;
    this.motion = new Motion(score.id);
  }
  at(time: number) {
    const { frames, fps, bpm, offset, id } = this.score;
    const target = Math.min(frames.length - 1, Math.floor(time * fps));
    if (target < this.cursor) {
      this.cursor = -1;
      this.motion = new Motion(id);
    }
    while (this.cursor < target) {
      const i = ++this.cursor;
      this.motion.step(frames[i], i / fps, bpm, offset);
    }
    return this.motion;
  }
}
