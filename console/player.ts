import { actx, audio, duck, radio, session, STATIONS } from './audio';
import { origin, uploads, type Upload } from './feeds';
import { model, motion, watch } from './state';
import { $ } from './dom';

export const media = new Audio();
let preview = '';
export const previewing = (src:string) => preview===src;
export function previewTake(src:string, parent:HTMLElement, at?:number) {
  if (!preview) { pause(); mini.hidden=true; }
  if (preview!==src) media.src=preview=src;
  media.controls=true;
  parent.append(media);
  media.onloadedmetadata=null;
  if (at!==undefined) {
    if (media.readyState) media.currentTime=at;
    else media.onloadedmetadata=()=>{media.currentTime=at;};
  }
  session('playback');
  void media.play().catch(()=>{});
}
export function stopPreview(){
  if (!preview) return;
  media.pause();
  media.onloadedmetadata=null;
  media.removeAttribute('src');
  media.load();
  media.remove();
  preview='';
  sync();
}
media.preload = 'none';
const mute = $('mute'),
  mini = $('mini');
let tracks: Upload[] = [],
  index = 0,
  started = false,
  loading: Promise<void> | undefined;
let notify = () => {};
export const miniOrb = document.createElement('canvas');
miniOrb.width = miniOrb.height = 96;
miniOrb.setAttribute('aria-hidden', 'true');
export function current() {
  return tracks[index];
}
export function playing() {
  return current() ? !media.paused : radio.on;
}
export function seconds() {
  return current() ? media.currentTime : Math.max(0, (actx?.currentTime ?? 0) - radio.startedAt);
}
export function title() {
  return current()?.title ?? STATIONS[radio.st].name + ' · Synthesized preview';
}
function sync() {
  if (preview) return;
  const active = playing();
  mini.hidden = !started;
  mini.textContent = (active ? 'Playing · ' : 'Paused · ') + title();
  mini.setAttribute('aria-label', 'Open radio. ' + mini.textContent);
  if (active) mini.prepend(miniOrb);
  mini.dataset.playing = String(active);
  duck(active);
  notify();
  if (started && 'mediaSession' in navigator) {
    try {
      const track = current();
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title(),
        artist: track?.by || 'Sanktuary',
        album: track?.station || 'Renaissance Radio',
        artwork: [
          { src: new URL(track?.art || './icon-512.png', track?.art ? origin : document.baseURI).href },
        ],
      });
      navigator.mediaSession.playbackState = active ? 'playing' : 'paused';
    } catch {}
  }
}
function applyMute() {
  media.muted = model.muted;
  mute.textContent = model.muted ? 'Unmute' : 'Mute';
  mute.setAttribute('aria-pressed', String(model.muted));
}
mute.onclick = () => {
  model.muted = !model.muted;
};
watch('muted', applyMute);
applyMute();

export function prepare(render: () => void) {
  session('playback');
  radio.ensure();
  duck(true);
  notify = render;
  loading ??= uploads().then((items) => {
    tracks = items;
    sync();
  });
  return loading;
}
export function minimize() {
  notify = () => {};
  duck(playing());
  if (!playing()) session('ambient');
}
export function play(step = 0) {
  if (preview) return void media.play().catch(()=>{});
  session('playback');
  if (!started) registerMediaControls();
  started = true;
  if (tracks.length) {
    index = (index + step + tracks.length) % tracks.length;
    const url = origin + current().audio;
    if (media.src !== url) media.src = url;
    void media.play().catch(() => {
      if (media.paused) sync();
    });
  } else {
    void audio()
      .resume()
      .catch(() => {});
    radio.play(radio.st + step);
  }
  sync();
}
export function pause() {
  media.pause();
  radio.stop();
  sync();
}
// Keep the native media element playing in the background. Analyse a copy when supported.
let tapped = false;
media.addEventListener('playing', () => {
  const source = media as HTMLAudioElement & { captureStream?: () => MediaStream };
  if (tapped || !source.captureStream || !radio.an) return;
  try {
    const stream = source.captureStream();
    if (stream.getAudioTracks().length) {
      audio().createMediaStreamSource(stream).connect(radio.an);
      tapped = true;
    }
  } catch {}
});
media.onended = () => { if (!preview) play(1); };
media.onplay = media.onpause = sync;
media.onerror = () => {
  if (preview || !tracks.length) return;
  tracks.splice(index, 1);
  index = 0;
  play();
};
function registerMediaControls() {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.setActionHandler('seekto', ({ seekTime }) => {
      if (current() && seekTime !== undefined) media.currentTime = seekTime;
    });
  } catch {}
  const actions: Partial<Record<MediaSessionAction, () => void>> = {
    play: () => play(),
    pause,
    previoustrack: () => play(-1),
    nexttrack: () => play(1),
    stop: pause,
  };
  for (const [action, handler] of Object.entries(actions)) {
    try {
      navigator.mediaSession.setActionHandler(action as MediaSessionAction, handler);
    } catch {}
  }
}

const spectrum = new Uint8Array(256);
export function drawMeter(preview: HTMLCanvasElement | null) {
  const full = document.querySelector<HTMLCanvasElement>('#panel.on .meter');
  if (!full && !preview && !miniOrb.isConnected) return;
  if (full) {
    const time = Math.floor(seconds());
    const stamp = document.querySelector('#panel .big')!;
    const label = [Math.floor(time / 60), time % 60].map((n) => String(n).padStart(2, '0')).join(':');
    if (stamp.textContent !== label) stamp.textContent = label;
  }
  const live = playing() && !motion.matches && radio.an;
  if (live) live.getByteFrequencyData(spectrum);
  for (const canvas of [full, preview, miniOrb]) {
    if (!canvas?.isConnected) continue;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(canvas.width / 96, 0, 0, canvas.height / 96, 0, 0);
    ctx.fillStyle = '#081845';
    ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = model.theme === 'ice' ? '#70faff' : '#c1b7ff';
    for (let i = 0; i < 13; i++) {
      const h = live ? 3 + spectrum[i * i + 1] * 0.24 : 8 + 24 * Math.sin((i * Math.PI) / 12) ** 2;
      ctx.fillRect(10 + i * 6, 48 - h / 2, 4, h);
    }
  }
}
