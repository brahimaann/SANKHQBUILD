import { build } from 'vite';
import fs from 'node:fs';
import { resolve } from 'node:path';
const dir = resolve(process.argv[2]);
const songs = ['Dawn', 'void', 'AfterHours'].map((name, i) => ({
  name,
  start: [30, 16, 6][i],
  score: JSON.parse(fs.readFileSync(resolve(dir, name + '.viz.json'))),
  src: 'data:audio/mpeg;base64,' + fs.readFileSync(resolve(dir, name + '.mp3')).toString('base64'),
}));
const result = await build({
  configFile: false,
  build: { write: false, lib: { entry: 'radio/lab.ts', name: 'OrbLab', formats: ['iife'] } },
});
const code = result[0].output[0].code;
fs.writeFileSync(
  resolve(dir, 'Flow.html'),
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Liquid flow · Sanktuary</title>
<style>*{box-sizing:border-box}body{margin:0;color:#edf7ff;background:radial-gradient(ellipse at 60% 30%,#223068,#060919 75%);min-height:100vh;font:15px system-ui;display:grid;place-items:center}main{width:min(94vw,920px);padding:12px 0}header,footer,nav{display:flex;gap:12px;align-items:center;flex-wrap:wrap}header,footer{justify-content:space-between}header{margin-bottom:12px}b{letter-spacing:.28em;font: bold 22px Arial;letter-spacing:.28em}small,p{color:#abbfe9;font-size:13px}small{letter-spacing:.14em}button{border:1px solid #869ee566;border-radius:32px;padding:13px 21px;color:white;background:#101b3d;cursor:pointer}button.active{background:linear-gradient(#fff,#aacbff);color:#112458}canvas{width:100%;border-radius:24px;border:1px solid #90baff77;}section{margin:12px auto;width:min(100%,102vh)}label{display:flex;align-items:center;gap:10px;font-size:13px}output{min-width:55px}audio{flex:1;min-width:210px}p{text-align:center}@media(max-width:580px){button{padding:12px 9px}nav{gap:4px}small{font-size:10px}}</style><body><script>window.songs=${JSON.stringify(songs)};<\/script><script>${code}<\/script>`,
);
