import * as THREE from 'three';
import { Liquid, names } from './liquid';
import { Timeline, type Score } from './listen';
const tracks = (window as any).songs as { name: string; src: string; score: Score; start: number }[];
document.body.innerHTML = `<main><header><b>SANKTUARY</b><small>RENAISSANCE RADIO　 /　 LIQUID FLOW　 /　 01</small></header>
<nav></nav>
<section><canvas width="960" height="620"></canvas></section>
<footer><audio controls></audio><label>Visual offset <input id="offset" type="range" min="-200" max="200" step="10" value="0"> <output>0 ms</output></label></footer>
<p>One continuous surface　 ·　 Levitated Star　 /　 Twin Merge　 /　 Ferro Bloom</p></main>`;
const audio = document.querySelector('audio')!,
  canvas = document.querySelector('canvas')!;
const g = canvas.getContext('2d')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(540, 540);
renderer.setClearColor(0, 0);
const liquid = new Liquid(76);
let song = tracks[0],
  timeline = new Timeline(song.score),
  offset = 0;
const buttons = tracks.map((track, i) => {
  const b = document.createElement('button');
  b.textContent = '0' + (i + 1) + '　' + track.name;
  b.onclick = () => {
    load(i);
    void audio.play();
  };
  document.querySelector('nav')!.append(b);
  return b;
});
function load(i: number) {
  song = tracks[i];
  timeline = new Timeline(song.score);
  // Blob URLs let the media decoder seek without re-reading the inline data URL.
  if(song.src.startsWith('data:')){
    const raw=atob(song.src.split(',')[1])
    const bytes=new Uint8Array(raw.length)
    for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
    song.src=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}))
  }
  if(audio.src!==song.src)audio.src=song.src;
  audio.currentTime = song.start;
  buttons.forEach((b, j) => b.classList.toggle('active', i === j));
  draw(song.start);
}
const bg = g.createLinearGradient(0, 0, 0, 550);
bg.addColorStop(0, '#060a21');
bg.addColorStop(0.58, '#17245a');
bg.addColorStop(1, '#060918');
function draw(t: number) {
  const m = timeline.at(Math.max(0, t + offset / 1000));
  g.fillStyle = bg;
  g.fillRect(0, 0, 960, 620);
  const aura = g.createRadialGradient(480, 280, 0, 480, 280, 380);
  aura.addColorStop(0, song === tracks[1] ? '#946cffd4' : '#568affcf');
  aura.addColorStop(1, '#19256800');
  g.fillStyle = aura;
  g.fillRect(0, 0, 960, 560);
  g.strokeStyle = '#becfff2c';
  for (const radius of [218, 234]) {
    g.beginPath();
    g.arc(480, 277, radius, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#adcbff';
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    g.fillRect(480 + 234 * Math.sin(a), 277 + 234 * Math.cos(a), i % 5 ? 1 : 3, i % 5 ? 1 : 3);
  }
  canvas.dataset.mix = m.weights.map((x) => x.toFixed(3)).join(',');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  liquid.pose(m, -1, song === tracks[1], calm);
  renderer.render(liquid.scene, liquid.camera);
  g.drawImage(renderer.domElement, 210, 7, 540, 540);
  g.fillStyle = '#070d23';
  g.fillRect(0, 553, 960, 67);
  g.font = 'bold 20px Arial';
  g.fillStyle = '#e0ebff';
  g.fillText(song.name, 28, 594);
  g.font = '14px monospace';
  names.forEach((name, i) => {
    const x = 225 + i * 196;
    g.fillStyle = '#2a355d';
    g.fillRect(x, 595, 150, 3);
    g.fillStyle = '#83dfff';
    g.fillRect(x, 595, 150 * (calm ? 0 : m.weights[i]), 3);
    g.fillStyle = m.weights[i] > 0.5 ? '#f2f8ff' : '#8ba0c7';
    g.fillText(name.toUpperCase(), x, 584);
  });
  g.fillStyle = '#a6baff';
  g.fillText(t.toFixed(1) + ' s', 865, 592);
}
const slider = document.querySelector('input')!;
slider.oninput = () => {
  offset = Number(slider.value);
  document.querySelector('output')!.textContent = offset + ' ms';
  draw(audio.currentTime);
};
audio.onseeked = () => draw(audio.currentTime);
let drawn=-1;
function animate() {
  if (!audio.paused && !document.hidden && audio.readyState>=2 && drawn!==audio.currentTime){drawn=audio.currentTime;draw(drawn)}
  requestAnimationFrame(animate);
}
load(0);
animate();
(window as any).capture = (i: number, t: number) => {
  if (song !== tracks[i]) load(i);
  draw(t);
  return canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
};
