import { drop } from './design/runtime';
import { model, watch } from './state';
let actx: AudioContext | null = null,
  master: GainNode,
  ambient: GainNode,
  effects: GainNode;
export function session(type: 'ambient' | 'playback') {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = type;
  } catch {}
}
session('ambient');
let ducked = false;
export function duck(value: boolean) {
  ducked = value;
  mix();
}
function mix() {
  if (!actx) return;
  master.gain.value = model.muted ? 0 : 0.8;
  effects.gain.value = model.sound ? 1 : 0;
  ambient.gain.setTargetAtTime(ducked || radio.on || !model.sound ? 0 : 0.4, actx.currentTime, 0.08);
}
watch('muted', mix);
watch('sound', mix);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && actx) void actx.suspend().catch(() => {});
});

function audio() {
  if (actx) return actx;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  actx = new AC();
  master = actx.createGain();
  effects = actx.createGain();
  ambient = actx.createGain();
  effects.connect(master);
  ambient.connect(master);
  mix();
  const comp = actx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.15;
  master.connect(comp).connect(actx.destination);
  return actx;
}
function tone(
  freq: number,
  dur: number,
  vol: number,
  type: OscillatorType = 'sine',
  at = 0,
  slideTo?: number,
  dest?: AudioNode,
) {
  if (!actx) return;
  const t = actx.currentTime + at,
    o = actx.createOscillator(),
    g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest ?? effects);
  o.start(t);
  o.stop(t + dur + 0.05);
}
export const originalSfx = {
  tick(speed: number) {
    if (model.sound) tone(960 + Math.min(speed, 12) * 80, 0.05, 0.035);
  },
  move() {
    if (model.sound) {
      tone(1760, 0.09, 0.05);
      tone(2637, 0.07, 0.02, 'sine', 0.01);
    }
  },
  cat() {
    if (model.sound) {
      tone(880, 0.16, 0.06, 'triangle');
      tone(1318.5, 0.2, 0.03, 'sine', 0.02);
    }
  },
  ok() {
    if (model.sound) {
      tone(1046.5, 0.12, 0.07, 'triangle');
      tone(1568, 0.22, 0.06, 'triangle', 0.07);
      tone(3136, 0.3, 0.02, 'sine', 0.07);
    }
  },
  back() {
    if (model.sound) {
      tone(1174.7, 0.1, 0.06, 'triangle');
      tone(784, 0.18, 0.05, 'triangle', 0.06);
    }
  },
  boot() {
    if (!actx) return;
    const t = actx.currentTime,
      f = actx.createBiquadFilter(),
      g = actx.createGain();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(180, t);
    f.frequency.exponentialRampToValueAtTime(5200, t + 3.6);
    f.Q.value = 6;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 2.6);
    g.gain.linearRampToValueAtTime(0.12, t + 3.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 7.5);
    f.connect(g).connect(ambient);
    for (const [n, d] of [
      [55, 0],
      [82.4, 4],
      [110, -6],
      [164.8, 7],
      [220, -3],
      [329.6, 5],
    ] as const) {
      const o = actx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = n;
      o.detune.value = d;
      o.connect(f);
      o.start(t);
      o.stop(t + 7.6);
    }
    // shimmer at the flash
    [2093, 2637, 3136, 4186, 3520].forEach((fr, i) => tone(fr, 2.4, 0.025, 'sine', 3.25 + i * 0.08));
    tone(523.25, 3, 0.05, 'triangle', 3.25);
    tone(784, 3, 0.04, 'triangle', 3.3);
  },
};

const sfx = { ...originalSfx };
const sounds = new Map<string, AudioBuffer>();
export function playDrop(key: string) {
  const url = drop['sound-' + key];
  if (!url || !model.sound || model.muted) return false;
  const ctx = audio();
  const play = (buf: AudioBuffer) => {
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.connect(effects);
    source.start();
  };
  const cached = sounds.get(url);
  if (cached) play(cached);
  else
    void fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buf) => {
        sounds.set(url, buf);
        play(buf);
      })
      .catch(() => {});
  return true;
}
for (const key of Object.keys(originalSfx) as (keyof typeof originalSfx)[]) {
  if (drop['sound-' + key])
    sfx[key] = (speed: number = 0) => {
      if (!playDrop(key)) originalSfx[key](speed);
    };
}
// generative "radio": three stations, scheduled with a lookahead loop
interface Station {
  name: string;
  bpm: number;
  chords: number[][];
  arp: boolean;
  drums: boolean;
  wave: OscillatorType;
}
const STATIONS: Station[] = [
  {
    name: 'ICE FM',
    bpm: 72,
    chords: [
      [50, 57, 62, 65, 69],
      [46, 53, 58, 62, 69],
      [43, 55, 58, 62, 67],
      [45, 52, 57, 61, 64],
    ],
    arp: false,
    drums: false,
    wave: 'triangle',
  },
  {
    name: 'MERCURY 2K',
    bpm: 124,
    chords: [
      [45, 57, 60, 64, 67],
      [41, 53, 57, 60, 64],
      [48, 55, 60, 64, 67],
      [43, 55, 59, 62, 67],
    ],
    arp: true,
    drums: true,
    wave: 'sawtooth',
  },
  {
    name: 'ORBIT',
    bpm: 96,
    chords: [
      [52, 59, 64, 66, 71],
      [48, 55, 62, 64, 67],
      [50, 57, 62, 66, 69],
      [47, 54, 59, 62, 66],
    ],
    arp: true,
    drums: false,
    wave: 'square',
  },
];
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const radio = {
  on: false,
  st: 0,
  step: 0,
  next: 0,
  timer: 0 as number | 0,
  bus: null as GainNode | null,
  an: null as AnalyserNode | null,
  startedAt: 0,
  ensure() {
    audio();
    if (!this.bus) {
      this.bus = actx!.createGain();
      this.bus.gain.value = 0.5;
      this.an = actx!.createAnalyser();
      this.an.fftSize = 2048;
      this.an.smoothingTimeConstant = 0.12;
      this.bus.connect(this.an);
      this.bus.connect(master);
    }
  },
  play(i?: number) {
    if (i === undefined) i = this.st;
    this.ensure();
    this.st = (i + STATIONS.length) % STATIONS.length;
    this.bus!.gain.value = 0.5;
    this.step = 0;
    this.next = actx!.currentTime + 0.05;
    this.startedAt = actx!.currentTime;
    if (!this.on) {
      this.on = true;
      mix();
      this.timer = window.setInterval(() => this.tick(), 25);
    }
  },
  stop() {
    this.on = false;
    mix();
    if (this.bus) this.bus.gain.value = 0;
    clearInterval(this.timer);
  },
  tick() {
    const S = STATIONS[this.st],
      sp = 60 / S.bpm / 2; // 8th notes
    while (this.next < actx!.currentTime + 0.15) {
      this.note(S, this.step, this.next, sp);
      this.next += sp;
      this.step++;
    }
  },
  note(S: Station, step: number, t: number, sp: number) {
    const ch = S.chords[Math.floor(step / 16) % S.chords.length],
      b = this.bus!,
      at = t - actx!.currentTime;
    if (step % 16 === 0)
      for (const m of ch) {
        tone(midi(m), sp * 16, 0.035, S.wave === 'square' ? 'triangle' : 'sine', at, undefined, b);
        tone(midi(m) * 1.003, sp * 16, 0.02, 'triangle', at, undefined, b);
      }
    if (S.arp) {
      const m = ch[1 + ((step * 3) % 4)] + (step % 8 > 3 ? 12 : 0);
      tone(midi(m + 12), sp * 1.6, 0.035, S.wave, at, undefined, b);
    } else if (step % 4 === 2)
      tone(midi(ch[2 + (step % 3)] + 24), sp * 6, 0.025, 'sine', at, undefined, b);
    if (S.drums) {
      if (step % 2 === 0) tone(110, 0.25, 0.22, 'sine', at, 40, b);
      if (step % 2 === 1) {
        const n = actx!.createBufferSource(),
          g = actx!.createGain(),
          f = actx!.createBiquadFilter();
        n.buffer = noise();
        f.type = 'highpass';
        f.frequency.value = 7000;
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        n.connect(f).connect(g).connect(b);
        n.start(t);
        n.stop(t + 0.06);
      }
    }
  },
};
let noiseBuf: AudioBuffer | null = null;
function noise() {
  if (!noiseBuf) {
    noiseBuf = actx!.createBuffer(1, 4096, actx!.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
export { actx, audio, radio, sfx, STATIONS };
