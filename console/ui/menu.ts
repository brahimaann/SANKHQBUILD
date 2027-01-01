import { member } from '../account';
import { write } from './write';
import { board, openSongs, releases } from './songs';
import { installPreview } from './preview';
import { cities } from './cities';
import * as THREE from 'three';
import { sfx } from '../audio';
import { CATS } from '../content';
import { $, catLabel, gate, isTouch, list, panel, ui } from '../dom';
import { H, iconScale, R, W } from '../scene/layout';
import { camera } from '../scene/sky';
import { icons, wheel } from '../scene/wheel';
import { model, motion, moveCat, select, watch } from '../state';
import { close, open as showPanel } from './panel';

const cache = new WeakMap<HTMLElement, Record<string, string>>();
function paint(el: HTMLElement, key: 'transform' | 'opacity', value: string) {
  const prev = cache.get(el) ?? {};
  if (prev[key] === value) return;
  prev[key] = value;
  cache.set(el, prev);
  el.style[key] = value;
}
// one label per section, riding next to its icon
const labels = CATS.map((c, i) => {
  const e = document.createElement('div');
  e.className = 'wlabel';
  e.textContent = c.label;
  e.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (model.state !== 'menu') return;
    if (i === model.cat) {
      setFocus('items');
    } else goCat(i);
  });
  catLabel.appendChild(e);
  return e;
});
export const rail = document.createElement('div');
rail.id = 'rail';
rail.innerHTML = '<i></i>';
ui.insertBefore(rail, ui.firstChild);

const chevUp = document.createElement('button'),
  chevDn = document.createElement('button');
chevUp.className = chevDn.className = 'chev';
chevUp.setAttribute('aria-label', 'Spin up');
chevDn.setAttribute('aria-label', 'Spin down');
chevDn.classList.add('dn');
chevUp.addEventListener('click', (e) => {
  e.stopPropagation();
  nav('up');
});
chevDn.addEventListener('click', (e) => {
  e.stopPropagation();
  nav('down');
});
ui.append(chevUp, chevDn);
const bar = document.createElement('div');
bar.id = 'bar';
bar.innerHTML = '<div class="orbs"></div><div class="desc"><b></b><span></span></div>';
ui.appendChild(bar);
const orbs = bar.querySelector('.orbs') as HTMLElement,
  descB = bar.querySelector('.desc b') as HTMLElement,
  descS = bar.querySelector('.desc span') as HTMLElement;
CATS.forEach((_, i) => {
  const o = document.createElement('button');
  o.className = 'orb';
  o.setAttribute('aria-label', CATS[i].label);
  o.addEventListener('click', (e) => {
    e.stopPropagation();
    if (model.state === 'menu') goCat(i);
  });
  orbs.appendChild(o);
});
let announceTimer = 0;

function describe() {
  const c = CATS[model.cat],
    it = c.items[model.sel[model.cat]];
  [...orbs.children].forEach((o, i) =>
    o.setAttribute('aria-current', String(o.classList.toggle('on', i === model.cat))),
  );
  clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    $('announcement').textContent =
      c.label +
      ' — ' +
      (model.cat + 1) +
      ' of ' +
      CATS.length +
      '. ' +
      (model.focus === 'items' ? it.t + ' ' + it.s : c.blurb);
  }, 180);
  descB.dataset.index =
    String(model.cat + 1).padStart(2, '0') + '/' + String(CATS.length).padStart(2, '0');
  descB.textContent = model.focus === 'cats' ? c.label : it.t;
  descS.textContent = model.focus === 'cats' ? c.blurb : W < H ? it.s : (it.body ?? it.s);
}
function open() {
  const kind=CATS[model.cat].items[model.sel[model.cat]].kind;
  if(kind==='blog'||kind==='writers') return void cities(kind==='writers');
  if(kind==='write') return write();
  if(kind==='account') return $('account').click();
  if(kind==='verses') return board();
  if(kind==='releases') return void releases();
  if(kind==='songs') return void openSongs();
  showPanel();
}
function renderList() {
  list.scrollTop = 0;
  list.innerHTML = '';

  CATS[model.cat].items.forEach((it, i) => {
    const r = document.createElement('button');
    r.className = 'row';
    r.innerHTML = `<div class="bead"></div><div><div class="t"></div><div class="s"></div></div>`;
    (r.querySelector('.t') as HTMLElement).textContent = it.t;
    (r.querySelector('.s') as HTMLElement).textContent = it.s;
    r.addEventListener('click', (e) => {
      e.stopPropagation();
      if (model.state !== 'menu') return;
      if ((model.sel[model.cat] === i && model.focus === 'items') || isTouch || e.detail === 0) {
        model.focus = 'items';
        select(i);
        open();
      } else {
        select(i);
        setFocus('items');
        sfx.move();
      }
    });
    list.appendChild(r);
  });
  placeList();
}
function placeList() {
  document.body.classList.toggle('in-items', model.focus === 'items');
  describe();
  [...list.children].forEach((el, i) => {
    const e = el as HTMLElement,
      d = i - model.sel[model.cat];
    e.classList.toggle('current', d === 0);
    e.classList.toggle('sel', d === 0 && model.focus === 'items');

    e.setAttribute('aria-current', String(d === 0 && model.focus === 'items'));
    if (!d && model.focus === 'items') e.scrollIntoView({ block: 'nearest' });
  });
}
function setFocus(f: 'cats' | 'items') {
  if (model.focus !== f) {
    model.focus = f;
    f === 'items' ? sfx.ok() : sfx.back();
  }
}
const V = new THREE.Vector3(),
  projected = new THREE.Vector3();
function placeDom() {
  const portrait = W < H;
  // up/down arrows at the top and bottom of the loop
  wheel.getWorldPosition(V);
  V.y += R * 1.02;
  const top = projected.copy(V).project(camera);
  wheel.getWorldPosition(V);
  V.y -= R * 1.02;
  const bot = V.project(camera);
  paint(
    chevUp,
    'transform',
    `translate(${(top.x * 0.5 + 0.5) * W}px, ${(-top.y * 0.5 + 0.5) * H - 26}px) translateX(-50%)`,
  );
  paint(
    chevDn,
    'transform',
    `translate(${(bot.x * 0.5 + 0.5) * W}px, ${(-bot.y * 0.5 + 0.5) * H + 6}px) translateX(-50%)`,
  );
  icons.forEach((ic, i) => {
    if (!ic.visible) {
      paint(labels[i], 'opacity', '0');
      if (labels[i].classList.contains('available')) labels[i].classList.remove('available');
      return;
    }
    ic.getWorldPosition(V);
    const front = ic.userData.front as number;
    V.project(camera);
    const sx = Math.round((V.x * 0.5 + 0.5) * W),
      sy = Math.round((-V.y * 0.5 + 0.5) * H),
      on = front > 0.86,
      e = labels[i];
    // labels ride a drum: they tip back and shrink as they turn away from the front
    const prominence = front * front;
    const full = CATS[i].label.length >= 6 && !portrait ? 0.76 : 1;
    const sc = 0.45 + (full - 0.45) * prominence;
    const tip = -(ic.userData.side as number) * 62 * (1 - prominence);
    paint(
      e,
      'transform',
      `translate(${sx + (24 + 34 * prominence) * iconScale * (H / 760) + 10}px, ${sy}px) translateY(-50%) perspective(500px) rotateX(${Math.round(tip)}deg) scale(${sc.toFixed(2)})`,
    );
    const alpha =
      portrait && sy > H / 2
        ? 0
        : Math.pow(front, 1.3) * (model.focus === 'items' ? 0.3 + 0.7 * prominence : 1);
    paint(e, 'opacity', alpha.toFixed(2));
    if (e.classList.contains('available') !== alpha > 0.15)
      e.classList.toggle('available', alpha > 0.15);
    if (e.classList.contains('on') !== on) e.classList.toggle('on', on);
  });
}
function goCat(i: number) {
  let d = i - model.cat;
  if (d > CATS.length / 2) d -= CATS.length;
  if (d < -CATS.length / 2) d += CATS.length;
  moveCat(d);
}
function moveSel(d: number) {
  const n = THREE.MathUtils.clamp(model.sel[model.cat] + d, 0, CATS[model.cat].items.length - 1);
  if (n !== model.sel[model.cat]) {
    select(n);
    sfx.move();
  }
}
// up/down spins the wheel; right steps into the section's layer of items; left steps back out
function nav(k: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back') {
  if (model.state === 'panel' && k !== 'left' && k !== 'back') {
    const buttons = Array.from(panel.querySelectorAll<HTMLElement>('a,button'));
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    if (k === 'ok') buttons[i]?.click();
    else buttons[(i + (k === 'up' ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    return;
  }
  if (model.state !== 'menu') {
    if (model.state === 'panel' && (k === 'back' || k === 'left')) close();
    return;
  }
  if (model.focus === 'cats') {
    if (k === 'up') moveCat(-1);
    else if (k === 'down') moveCat(1);
    else if (k === 'right' || k === 'ok') setFocus('items');
  } else {
    if (k === 'up') moveSel(-1);
    else if (k === 'down') moveSel(1);
    else if (k === 'left' || k === 'back') setFocus('cats');
    else if (k === 'ok' || k === 'right') open();
  }
}

addEventListener('membership',()=>{
  const index=CATS.findIndex(c=>c.id==='cities'), items=CATS[index].items;
  const at=items.findIndex(i=>i.kind==='write');
  if(member&&at<0) items.push({kind:'write',t:'Write',s:'Draft a post for CITIES.'});
  if(!member&&at>=0){
    items.splice(at,1);
    if(model.sel[index]>=items.length) model.sel=model.sel.map((n,i)=>i===index?0:n);
  }
  if(model.cat===index) renderList();
});
watch('cat', renderList);
watch('focus', placeList);
watch('sel', placeList);
watch('state', () => {
  ui.inert = model.state !== 'menu';
  gate.inert = model.state !== 'gate';
});
const mirror = document.createElement('nav');
mirror.setAttribute('aria-label', 'Sections');
mirror.className = 'mirror';
for (const [index, c] of CATS.entries()) {
  const button = document.createElement('button');
  button.textContent = c.label;
  button.onfocus = () => goCat(index);
  button.onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.stopPropagation();
    e.preventDefault();
    const step = ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1;
    (mirror.children[(index + step + CATS.length) % CATS.length] as HTMLElement).focus();
  };
  button.onclick = () => {
    goCat(index);
    setFocus('items');
    (list.firstElementChild as HTMLElement).focus();
  };
  mirror.append(button);
}
function rove() {
  Array.from(mirror.children).forEach((el, i) => {
    (el as HTMLElement).tabIndex = i === model.cat ? 0 : -1;
    el.setAttribute('aria-current', String(i === model.cat));
  });
}
watch('cat', rove);
rove();
ui.insertBefore(mirror, list);
installPreview(bar);
let previous = model.catGo;
watch('catGo', () => {
  const arrow = model.catGo > previous ? chevDn : chevUp;
  previous = model.catGo;
  if (!motion.matches) arrow.animate([{ scale: 1 }, { scale: 1.15 }, { scale: 1 }], 120);
});
renderList();
export { goCat, nav, placeDom, setFocus };
