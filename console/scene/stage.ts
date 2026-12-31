import * as T from 'three';
import { model, motion, spring, watch } from '../state';
import { camera, scene } from './sky';
import { halo, haloTex } from './wheel';
import { ribbons, spkMat } from './background';
import { list, ui } from '../dom';

const moods = [
  ['#5cc8ff', '#9d6bff', 1, 1, 0, 0, 0, 0.05, 0.22, 0.33],
  ['#2e9bff', '#b47cff', 1.35, 1.38, 2.5, 0, 0, 0.05, 0.67, 0.4],
  ['#38d4ff', '#4ce6ff', 0.8, 0.86, 0, 0, -0.15, 0.05, 0.24, 0.6],
  ['#d6eeff', '#d6bfff', 0.75, 0.84, 0, -3, 0, 0.05, 0.34, 0.4],
  ['#0070e0', '#4ce6ff', 0.9, 0.93, -2.5, 0, 0, 0.14, 0.26, 0.45],
  ['#a8d4ff', '#8b74d6', 0.6, 0.66, 0, 0, 0, 0.14, 0.12, 0.85],
] as const;
function profile(): {
  color: T.Color;
  speed: number;
  amp: number;
  pitch: number;
  yaw: number;
  z: number;
  grid: number;
  rays: number;
  rings: number;
} {
  const [ice, night, speed, amp, pitch, yaw, z, grid, rays, rings] = moods[model.cat];
  const color = model.theme === 'ice' ? ice : night;
  ui.style.setProperty('--signal', color);
  return { color: new T.Color(color), speed, amp, pitch, yaw, z, grid, rays, rings };
}
let target = profile(),
  current = { ...target, color: target.color.clone() };
const update = () => {
  target = profile();
};
watch('cat', update);
watch('theme', update);
const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
const bokeh = new T.InstancedMesh(
  new T.PlaneGeometry(),
  new T.MeshBasicMaterial({ ...additive, map: haloTex, opacity: 0.5 }),
  20,
);
bokeh.frustumCulled = false;
const dummy = new T.Object3D();
const beams = new T.Mesh(
  new T.PlaneGeometry(),
  new T.ShaderMaterial({
    ...additive,
    uniforms: { accent: { value: current.color }, strength: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform vec3 accent; uniform float strength;
 void main(){float r=length(v);float a=atan(v.y,v.x);
 float rays=pow(.5+.5*sin(a*21.+2.*sin(7.*a)),4.)+.3*pow(.5+.5*sin(a*33.),8.);
 gl_FragColor=vec4(mix(accent,vec3(1.),.36),strength*(.07+rays)*(1.-smoothstep(.18,1.,r))*smoothstep(.04,.24,r));}`,
  }),
);
const points: T.Vector3[] = [];
for (let i = 0; i < 96; i++)
  for (const k of [0, 1, 2]) {
    for (const j of [0, 1]) {
      const a = ((i + j) * Math.PI) / 48;
      points.push(
        new T.Vector3(Math.cos(a), Math.sin(a) * (k === 0 ? 1 : 0.44), 0).applyAxisAngle(
          new T.Vector3(0, 0, 1),
          k === 1 ? 0.62 : -0.62,
        ),
      );
    }
  }
const gyro = new T.LineSegments(
  new T.BufferGeometry().setFromPoints(points),
  new T.LineBasicMaterial({ transparent: true, depthWrite: false }),
);
const floor = new T.Mesh(
  new T.PlaneGeometry(80, 48),
  new T.ShaderMaterial({
    ...additive,
    uniforms: {
      clock: { value: 0 },
      strength: { value: 0 },
      accent: { value: current.color },
      shine: { value: 0 },
    },
    vertexShader:
      'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float clock,strength,shine;uniform vec3 accent;
 void main(){vec2 p=v*.65+vec2(0.,clock*.18);vec2 d=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
 float line=1.-min(1.,min(d.x,d.y));float fog=smoothstep(-24.,-8.,v.y)*(1.-smoothstep(0.,19.,v.y));
 gl_FragColor=vec4(mix(accent,vec3(1.),.65),fog*(strength*line+shine*.19*exp(-abs(v.x+3.))*pow(.5+.5*cos(v.y*8.),3.)));}`,
  }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -3, -15);
scene.add(floor, beams, gyro, bokeh);
export function trimEffects() {
  if (!bokeh.visible) return false;
  bokeh.visible = beams.visible = false;
  return true;
}
const packet = document.createElement('b');
import { rail } from '../ui/menu';
rail.append(packet);
let lastPulse = -1000,
  burst = -1000,
  lastSlot = model.catGo,
  lastSnap = model.catGo,
  entry = -1000;
let bank = 0,
  velocity = 0,
  dolly = 0,
  pointerX = 0,
  pointerY = 0,
  wave = 0,
  glint = 0,
  aperture = 0;
const bases = ribbons.map((r) => r.material.uniforms.amp.value as number);
function ignite(now: number) {
  if (now - lastPulse < 510) return;
  lastPulse = now;
  packet.animate(
    [
      { transform: 'translate3d(-100%,0,0)', opacity: 0 },
      { opacity: 0.8, offset: 0.2 },
      { transform: 'translate3d(100vw,0,0)', opacity: 0 },
    ],
    { duration: 240 },
  );
}
export function welcome() {
  if (motion.matches || model.state !== 'menu') return;
  entry = performance.now();
  spring.position = model.catGo - 1;
  lastSlot = lastSnap = model.catGo - 1;
  rail.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 280);
  [...list.children, document.getElementById('bar')!].forEach((node, i) =>
    node.animate(
      [
        { opacity: 0, transform: 'translate3d(18px,0,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' },
      ],
      { duration: 450, delay: 150 + 40 * i, fill: 'backwards', easing: 'cubic-bezier(.22,1,.36,1)' },
    ),
  );
}
watch('reduced', () => {
  if (motion.matches) {
    for (const node of [packet, rail, ...list.children, document.getElementById('bar')!])
      node.getAnimations().forEach((a) => a.cancel());
  }
});
watch('state', () => {
  if (model.state === 'menu' && !ui.classList.contains('on')) welcome();
});
// Remaining distance on cubic-bezier(.22,1,.36,1).
function entryDistance(remaining: number) {
  if (remaining <= 0 || remaining >= 1) return remaining;
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) {
    const t = (lo + hi) / 2;
    if (t * (0.66 + t * (-0.24 + 0.58 * t)) < 1 - remaining) lo = t;
    else hi = t;
  }
  return (1 - (lo + hi) / 2) ** 3;
}
const rad = Math.PI / 180;
export function stage(now: number, t: number, dt: number, par: T.Vector2, scale: number) {
  const reduced = motion.matches;
  const mix = reduced ? 1 : 1 - Math.exp(-dt * 9);
  current.color.lerp(target.color, mix);
  for (const k of ['speed', 'amp', 'pitch', 'yaw', 'z', 'grid', 'rays', 'rings'] as const)
    current[k] += (target[k] - current[k]) * mix;
  const slot = Math.round(spring.position);
  if (slot !== lastSlot && !reduced) ignite(now);
  lastSlot = slot;
  if (!spring.dragging && spring.position === model.catGo && lastSnap !== model.catGo) {
    lastSnap = model.catGo;
    if (!reduced && now - burst > 500) burst = now;
  }
  if (reduced) {
    entry = lastPulse = burst = -1000;
    bank = velocity = 0;
  }
  const age = now - burst;
  const pulse = age < 180 ? age / 180 : Math.max(0, 1 - (age - 180) / 320);
  const ripple = Math.max(0, 1 - (now - lastPulse) / 440);
  const turn = T.MathUtils.clamp(spring.velocity * 1.08, -4.7, 4.7);
  for (let left = dt; !reduced && left > 0; left -= 0.008) {
    const h = Math.min(left, 0.008);
    velocity += (220 * (turn - bank) - 24 * velocity) * h;
    bank += velocity * h;
  }
  dolly += ((model.focus === 'items' ? 1 : 0) - dolly) * (reduced ? 1 : 1 - Math.exp(-dt * 16));
  pointerX += ((reduced ? 0 : par.x * 0.24) - pointerX) * mix;
  pointerY += ((reduced ? 0 : -par.y * 0.24) - pointerY) * mix;
  const offset = Math.max(0, 1 - (now - entry) / 900);
  const x = 0.08 * Math.sin(1.131 * t),
    y = 0.08 * Math.sin(0.691 * t);
  camera.position.set(
    x + dolly * 0.25 + Math.sin((current.yaw + bank * 0.62) * rad) * 10,
    y - 10 * Math.sin(current.pitch * rad),
    10 + current.z - 0.45 * dolly + 1.4 * entryDistance(offset),
  );
  camera.lookAt(pointerX + 0.16 * dolly, pointerY, 0);
  camera.rotateZ((0.6 * Math.sin(0.87 * t) + bank) * rad);
  glint += ((model.cat === 3 ? 1 : 0) - glint) * mix;
  aperture += ((model.cat === 2 ? 1 : 0) - aperture) * mix;
  if (!reduced) wave += dt * current.speed;
  else wave = 0;
  ribbons.forEach((r, i) => {
    const u = r.material.uniforms;
    u.time.value = wave;
    u.amp.value = bases[i] * current.amp * (1 + ripple * 0.38);
    u.col.value.lerp(current.color, 0.32);
  });
  spkMat.uniforms.col.value.multiplyScalar(1 + 0.9 * glint);
  floor.material.uniforms.clock.value = t;
  floor.material.uniforms.strength.value = current.grid;
  floor.material.uniforms.shine.value = glint;
  if (bokeh.visible) {
    bokeh.material.color.copy(current.color);
    for (let i = 0; i < 20; i++) {
      const size = 0.28 + (i % 6) * 0.17;
      dummy.position.set(
        Math.sin(i * 34) * 8 + Math.sin(t * 0.23 + i) * 0.62,
        Math.cos(i * 8.7) * 4 + Math.sin(i + t * 0.3) * 0.44,
        -3 - (i % 5),
      );
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      bokeh.setMatrixAt(i, dummy.matrix);
    }
    bokeh.instanceMatrix.needsUpdate = true;
  }
  beams.position.copy(halo.position);
  beams.rotation.z = t * 0.08;
  beams.scale.setScalar(scale * 5 * (1 + 0.25 * pulse));
  beams.material.uniforms.strength.value = current.rays * (1 + 0.25 * pulse);
  gyro.position.copy(halo.position);
  gyro.rotation.z = -t * 0.14;
  gyro.rotation.x = 0.2 * Math.sin(t * 0.55) + 0.06 * bank;
  gyro.scale.setScalar(scale * (1.03 + 0.07 * pulse + 0.04 * aperture * Math.sin(3 * t)));
  gyro.material.color.copy(current.color).lerp(white, 0.44);
  gyro.material.opacity = current.rings;
  halo.material.color.copy(current.color).lerp(white, 0.5);
  halo.scale.multiplyScalar(1 + 0.25 * pulse);
}
const white = new T.Color(0xffffff);
