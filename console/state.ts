import { CATS } from './content';
import { Q } from './dom';
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
export function read(key: string) {
  try {
    return localStorage.getItem('skc-' + key);
  } catch {
    return null;
  }
}
export function save(key: string, value: string) {
  try {
    localStorage.setItem('skc-' + key, value);
  } catch {}
}
const initial = location.hash.startsWith('#cities') ? 0 : Math.max(
  0,
  CATS.findIndex((c) => c.id === read('section')),
);
const events = new EventTarget();
export function watch(key: keyof typeof data, fn: () => void) {
  events.addEventListener(key, fn);
}
const data = {
  reduced: read('motion') === null ? systemMotion.matches : read('motion') === 'true',
  muted: read('muted') === 'true',
  cat: initial,
  catGo: initial,
  sel: CATS.map(() => 0),
  focus: 'cats' as 'cats' | 'items',
  state: 'gate' as 'gate' | 'boot' | 'menu' | 'panel',
  bootStart: 0,
  theme: (Q.get('theme') ?? read('theme')) === 'mercury' ? 'mercury' : 'ice',
  sound: read('sound') !== 'false',
};
export const model = new Proxy(data, {
  set(obj, key: string, value) {
    if (Reflect.get(obj, key) === value) return true;
    Reflect.set(obj, key, value);
    events.dispatchEvent(new Event(key));
    return true;
  },
});
watch('cat', () => save('section', CATS[model.cat].id));
watch('sound', () => save('sound', String(model.sound)));
watch('theme', () => save('theme', model.theme));
export function select(index: number) {
  const next = model.sel.slice();
  next[model.cat] = index;
  model.sel = next;
}
export function moveCat(delta: number) {
  model.focus = 'cats';
  model.catGo += delta;
  model.cat = ((model.catGo % CATS.length) + CATS.length) % CATS.length;
}
export const spring = { position: initial, velocity: 0, dragging: false };

export const motion = {
  get matches() {
    return model.reduced;
  },
};
function applyMotion() {
  document.body.classList.toggle('reduced', model.reduced);
}
systemMotion.addEventListener('change', () => {
  if (read('motion') === null) model.reduced = systemMotion.matches;
});
watch('reduced', applyMotion);
applyMotion();
watch('muted', () => save('muted', String(model.muted)));
