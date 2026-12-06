import type { Track } from './data';

// One Web Audio graph for the building:
//   room tone + ballast hum -> roomBus ─┐
//   studio music -> muffle (lowpass) ───┼-> master
//   sfx ────────────────────────────────┘
// Putting the headphones on opens the muffle and ducks the room.

export class AudioEngine {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  headphones = false;
  muted = false;
  tracks: Track[] = [];
  trackIdx = 0;
  private master!: GainNode;
  private roomBus!: GainNode;
  private roomFilter!: BiquadFilterNode;
  private hum!: GainNode;
  private musicGain!: GainNode;
  private muffle!: BiquadFilterNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private el: HTMLAudioElement | null = null;
  private beatTimer = 0;
  private nextNote = 0;
  private stepN = 0;
  private levels = new Uint8Array(128);

  start(tracks: Track[]) {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    this.tracks = tracks;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);

    // room tone: brown noise, low and soft
    const len = ctx.sampleRate * 4;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) d[i] = last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    const room = ctx.createBufferSource();
    room.buffer = this.noise;
    room.loop = true;
    this.roomFilter = ctx.createBiquadFilter();
    this.roomFilter.type = 'lowpass';
    this.roomFilter.frequency.value = 500;
    this.roomBus = ctx.createGain();
    this.roomBus.gain.value = 1.2;
    room.connect(this.roomFilter).connect(this.roomBus).connect(this.master);
    room.start();

    // fluorescent ballast hum
    this.hum = ctx.createGain();
    this.hum.gain.value = 0.004;
    for (const f of [120, 240]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      o.connect(this.hum);
      o.start();
    }
    this.hum.connect(this.roomBus);

    // music, heard through the wall until you put the headphones on
    this.musicGain = ctx.createGain();
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 380;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.musicGain.connect(this.analyser);
    this.musicGain.connect(this.muffle).connect(this.master);
    this.musicGain.gain.value = 0.05;

    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.6;
    this.sfx.connect(this.master);
    this.play(0);
  }

  get title() {
    const t = this.tracks[this.trackIdx];
    return t ? `${t.title}${t.by ? ' · ' + t.by : ''}  [${t.station}]` : 'OFF AIR';
  }

  getLevels() {
    if (!this.analyser) return null;
    this.analyser.getByteFrequencyData(this.levels);
    return this.levels;
  }

  play(i: number) {
    if (!this.ctx) return;
    this.trackIdx = (i + this.tracks.length) % this.tracks.length;
    const t = this.tracks[this.trackIdx];
    clearInterval(this.beatTimer);
    this.el?.pause();
    if (t.audio) {
      if (!this.el) {
        this.el = new Audio();
        this.el.crossOrigin = 'anonymous';
        this.ctx.createMediaElementSource(this.el).connect(this.musicGain);
        this.el.onended = () => this.play(this.trackIdx + 1);
      }
      this.el.src = t.audio;
      this.el.play().catch(() => {});
    } else this.beat(this.trackIdx % 2);
  }

  next() {
    this.play(this.trackIdx + 1);
    this.blip(880);
  }

  /** Proximity to the studio: louder (still muffled) as you walk up to it. */
  setStudioDistance(d: number) {
    if (!this.ctx || this.headphones) return;
    const v = Math.max(0.03, Math.min(0.5, 2.2 / (d + 1.5)));
    this.musicGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2);
  }

  setHeadphones(on: boolean) {
    if (!this.ctx) return;
    this.headphones = on;
    const now = this.ctx.currentTime;
    this.muffle.frequency.setTargetAtTime(on ? 18000 : 380, now, 0.25);
    this.musicGain.gain.setTargetAtTime(on ? 0.9 : 0.2, now, 0.25);
    this.roomFilter.frequency.setTargetAtTime(on ? 120 : 500, now, 0.3);
    this.roomBus.gain.setTargetAtTime(on ? 0.3 : 1.2, now, 0.3);
  }

  setFlicker(level: number) {
    if (this.ctx) this.hum.gain.setTargetAtTime(0.002 + level * 0.01, this.ctx.currentTime, 0.02);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  // ---------- sfx ----------
  private env(node: AudioNode, gain: number, at: number, dur: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    node.connect(g);
    return g;
  }

  blip(freq = 660, dur = 0.06) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    this.env(o, 0.06, this.ctx.currentTime, dur).connect(this.sfx);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }

  thud(power = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(140, now);
    o.frequency.exponentialRampToValueAtTime(45, now + 0.15);
    this.env(o, 0.7 * power, now, 0.25).connect(this.sfx);
    o.start();
    o.stop(now + 0.3);
    this.noiseHit(0.25 * power, 900, 0.08);
  }

  bounce() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(220, now);
    o.frequency.exponentialRampToValueAtTime(90, now + 0.08);
    this.env(o, 0.4, now, 0.12).connect(this.sfx);
    o.start();
    o.stop(now + 0.15);
  }

  swish() {
    this.noiseHit(0.3, 4000, 0.35, 'bandpass');
    setTimeout(() => [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, 0.09), i * 70)), 150);
  }

  clank() {
    this.noiseHit(0.35, 2500, 0.2, 'bandpass');
    this.blip(180, 0.12);
  }

  private noiseHit(gain: number, freq: number, dur: number, type: BiquadFilterType = 'lowpass', at?: number, out?: AudioNode) {
    if (!this.ctx) return;
    const t0 = at ?? this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    s.connect(f);
    this.env(f, gain, t0, dur).connect(out ?? this.sfx);
    s.start(t0, Math.random() * 2);
    s.stop(t0 + dur + 0.05);
  }

  // ---------- the house beat (until the Library radio is wired) ----------
  private beat(variant: number) {
    const ctx = this.ctx!;
    const bpm = variant ? 74 : 88;
    const sixteenth = 60 / bpm / 4;
    const chords = variant
      ? [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2], [164.8, 207.7, 246.9, 329.6]]
      : [[146.8, 174.6, 220, 261.6], [130.8, 164.8, 196, 246.9], [116.5, 146.8, 174.6, 220], [110, 138.6, 164.8, 207.7]];
    const kick = variant ? [0, 7, 10] : [0, 3, 8, 11];
    this.nextNote = ctx.currentTime + 0.05;
    this.stepN = 0;
    const out = this.musicGain;
    const tick = () => {
      while (this.nextNote < ctx.currentTime + 0.12) {
        const s = this.stepN % 16, bar = Math.floor(this.stepN / 16) % 4, t = this.nextNote;
        const swing = s % 2 ? sixteenth * 0.12 : 0;
        if (kick.includes(s)) {
          const o = ctx.createOscillator();
          o.frequency.setValueAtTime(120, t);
          o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
          this.env(o, 0.9, t, 0.3).connect(out);
          o.start(t);
          o.stop(t + 0.35);
        }
        if (s === 4 || s === 12) this.noiseHit(0.45, 1800, 0.18, 'bandpass', t, out);
        if (s % 2 === 0 || Math.random() < 0.2) this.noiseHit(0.08, 8000, 0.03, 'highpass', t + swing, out);
        if (s === 0) {
          for (const f of chords[bar]) {
            const o = ctx.createOscillator();
            o.type = 'triangle';
            o.frequency.value = f;
            o.detune.value = (Math.random() - 0.5) * 12;
            this.env(o, 0.05, t, sixteenth * 15).connect(out);
            o.start(t);
            o.stop(t + sixteenth * 16);
          }
          const b = ctx.createOscillator();
          b.type = 'sine';
          b.frequency.value = chords[bar][0] / 2;
          this.env(b, 0.35, t, sixteenth * 7).connect(out);
          b.start(t);
          b.stop(t + sixteenth * 8);
        }
        this.nextNote += sixteenth;
        this.stepN++;
      }
    };
    this.beatTimer = window.setInterval(tick, 25);
    tick();
  }
}
