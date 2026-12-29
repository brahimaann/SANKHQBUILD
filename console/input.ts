import * as THREE from 'three';
import { actx, audio, sfx } from './audio';
import { flash, gate, mark, panel, Q, ui } from './dom';
import { H, W } from './scene/layout';
import { camera } from './scene/sky';
import { icons } from './scene/wheel';
import { model, motion, moveCat, read, save, spring } from './state';
import { goCat, nav, setFocus } from './ui/menu';
function confirm() {
  if (model.state === 'gate') return start();
  if (model.state === 'boot') return skipBoot();
  nav('ok');
}
function back() {
  nav('back');
}
addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    if (model.state === 'panel') {
      const controls = Array.from(panel.querySelectorAll<HTMLElement>('a,button'));
      const index = controls.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      controls[(index + (e.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
    }
    return;
  }
  if (e.key === 'Enter' || e.key === ' ') {
    if ((e.target as HTMLElement).closest('button,a')) return;
  }
  if (model.state === 'gate') {
    start();
    return;
  }
  if (model.state === 'boot') {
    skipBoot();
    return;
  }
  const k = e.key;
  const m: Record<string, Parameters<typeof nav>[0]> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    Enter: 'ok',
    ' ': 'ok',
    Escape: 'back',
    Backspace: 'back',
  };
  if (m[k]) {
    if (model.state === 'menu' && k.startsWith('Arrow')) (document.activeElement as HTMLElement)?.blur();
    nav(m[k]);
    e.preventDefault();
  }
});
gate.addEventListener('click', () => start());
let tStart: { x: number; y: number; t: number } | null = null,
  wheelLock = 0;
let anchor = 0,
  last = 0,
  when = 0,
  blockClick = false;
function unlock() {
  const ctx = audio();
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}
addEventListener('keydown', unlock);
addEventListener(
  'click',
  (e) => {
    if (blockClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
      blockClick = false;
    }
  },
  true,
);
addEventListener('pointercancel', () => {
  tStart = null;
  spring.dragging = false;
});
addEventListener('pointermove', (e) => {
  if (!e.isPrimary || !tStart || model.state !== 'menu' || model.focus !== 'cats' || motion.matches)
    return;
  const dy = tStart.y - e.clientY;
  if (!spring.dragging && (Math.abs(dy) < 9 || Math.abs(dy) < Math.abs(tStart.x - e.clientX))) return;
  spring.dragging = true;
  const now = performance.now(),
    pos = anchor + dy / Math.max(70, H * 0.17);
  spring.velocity = THREE.MathUtils.clamp(((pos - last) * 1000) / Math.max(12, now - when), -10, 10);
  spring.position = last = pos;
  when = now;
  moveCat(Math.round(pos) - model.catGo);
});
addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  unlock();
  blockClick = false;
  anchor = last = spring.position;
  when = performance.now();
  tStart = { x: e.clientX, y: e.clientY, t: performance.now() };
});
const ray = new THREE.Raycaster(),
  ndc = new THREE.Vector2();
addEventListener('pointerup', (e) => {
  if (!e.isPrimary || !tStart) return;
  const dx = e.clientX - tStart.x,
    dy = e.clientY - tStart.y;
  tStart = null;
  if (spring.dragging) {
    spring.dragging = false;
    blockClick = true;
    if (performance.now() - when > 90) spring.velocity = 0;
    moveCat(Math.round(spring.position + spring.velocity * 0.16) - model.catGo);
    return;
  }
  blockClick = model.state === 'menu' && Math.max(Math.abs(dx), Math.abs(dy)) > 30;
  if (model.state === 'boot') {
    skipBoot();
    return;
  }
  if (model.state !== 'menu') return;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
    nav(dx < 0 ? 'right' : 'left');
    return;
  }
  if (Math.abs(dy) > 30) {
    const n = Math.max(1, Math.round(Math.abs(dy) / 90)),
      k = dy < 0 ? 'down' : 'up';
    for (let j = 0; j < n; j++) nav(k);
    return;
  }
  if ((e.target as HTMLElement).closest('button,.wlabel')) return; // tap on a 3D icon
  ndc.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(
    icons.filter((icon) => icon.visible && icon.userData.front > 0.2),
    true,
  )[0];
  if (hit) {
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.cat === undefined) o = o.parent;
    const i = icons.indexOf(o as THREE.Group);
    if (i >= 0) {
      if (i === model.cat) setFocus('items');
      else goCat(i);
    }
  }
});
addEventListener(
  'wheel',
  (e) => {
    if (model.state !== 'menu' || performance.now() < wheelLock) return;
    wheelLock = performance.now() + 160;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) nav(e.deltaX > 0 ? 'right' : 'left');
    else nav(e.deltaY > 0 ? 'down' : 'up');
  },
  { passive: true },
);
// pointer parallax
const par = new THREE.Vector2();
addEventListener('pointermove', (e) => {
  par.set(e.clientX / W - 0.5, e.clientY / H - 0.5);
});

// gamepad
let padLock = 0,
  padPrev: boolean[] = [];
function pollPad(now: number) {
  let p;
  try {
    p = navigator.getGamepads?.()[0];
  } catch {
    return;
  }
  if (!p) return;
  const b = (i: number) => !!p.buttons[i]?.pressed,
    ax = p.axes[0] ?? 0,
    ay = p.axes[1] ?? 0;
  const L = b(14) || ax < -0.5,
    R = b(15) || ax > 0.5,
    U = b(12) || ay < -0.5,
    D = b(13) || ay > 0.5;
  if (now > padLock && (L || R || U || D)) {
    nav(L ? 'left' : R ? 'right' : U ? 'up' : 'down');
    padLock = now + 200;
  }
  if (!L && !R && !U && !D) padLock = 0;
  if (b(0) && !padPrev[0]) confirm();
  if (b(1) && !padPrev[1]) back();
  if (b(9) && !padPrev[9]) confirm();
  padPrev = p.buttons.map((x) => x.pressed);
}
function start() {
  if (model.state !== 'gate') return;
  audio();
  actx!.resume();
  gate.classList.add('gone');
  model.state = 'boot';
  model.bootStart = performance.now();
  const short = read('seen') && !Q.has('boot');
  save('seen', '1');
  if (motion.matches) bootUI(6);
  else if (short) {
    model.bootStart -= 4200;
    sfx.ok();
  } else sfx.boot();
}
function skipBoot() {
  if (model.state === 'boot') bootUI(6);
}
function bootUI(t: number) {
  // 3.2s flash, 3.4-5.6 wordmark over the menu scene, then menu
  flash.style.opacity = String(
    t < 3.2 ? Math.max(0, (t - 2.7) / 0.5) : Math.max(0, 1 - (t - 3.25) / 0.9),
  );
  mark.style.opacity = String(
    t < 3.3 ? 0 : t < 4.8 ? Math.min(1, (t - 3.3) / 0.5) : Math.max(0, 1 - (t - 4.8) / 0.7),
  );
  mark.style.transform = `scale(${1 + (t - 3.3) * 0.015})`;
  if (t > 5.2) {
    model.state = 'menu';
    ui.classList.add('on');
    mark.style.opacity = '0';
    flash.style.opacity = '0';
  }
}
export { bootUI, par, pollPad };
