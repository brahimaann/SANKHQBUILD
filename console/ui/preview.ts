import { CATS } from '../content';
import { list, ui } from '../dom';
import { model, motion, watch } from '../state';

const deck = document.createElement('div');
deck.id = 'deck';
const screen = document.createElement('div');
screen.id = 'scope';
screen.setAttribute('aria-hidden', 'true');
const telemetry = document.createElement('span');
telemetry.id = 'telemetry';
const narrow = matchMedia('(orientation:portrait), (max-height:460px)');
export let previewOrb: HTMLCanvasElement | null = null;
let last = '';
const symbols: Record<string, string[]> = {
  cities: [
    '',
    'M16 18H64V64H16Z M25 28H53 M25 39H55 M25 50H44',
    'M20 12H60V67H20Z M29 12V67 M37 28H53 M37 39H53',
    'M8 24H25L30 17H50L55 24H72V64H8Z M56 44A16 16 0 1 1 24 44A16 16 0 1 1 56 44',
  ],
  system: [
    'M40 10A12 12 0 1 1 39.99 10 M15 68Q15 40 40 40T65 68Z',
    'M66 40A26 26 0 1 1 14 40A26 26 0 1 1 66 40 M40 14Q10 40 40 66Z',
    'M9 33V47H20L36 60V20L20 33Z M46 30Q56 40 46 50 M56 19Q79 40 56 61',
    'M10 23H46 M10 40H32 M10 57H46 M39 26L66 40L39 54Z',
  ],
};
export function refresh() {
  const section = CATS[model.cat],
    id = section.id,
    n = model.sel[model.cat],
    item = section.items[n];
  const key = id + n;
  if (last === key) return;
  last = key;
  telemetry.textContent =
    'SECTION ' + String(model.cat + 1).padStart(2, '0') + '/' + String(CATS.length).padStart(2, '0');
  const frame = document.createElement('div');
  frame.className = 'scope-frame ' + id;
  const path = symbols[id]?.[n];
  const figure = path
    ? '<svg viewBox="0 0 80 80" fill="none" stroke="white" stroke-linejoin="round" stroke-width="3"><path d="' +
      path +
      '"/></svg>'
    : id === 'cities'
      ? '<img src="./cities-cover.webp" alt="" decoding="async">'
      : '<i></i>';
  frame.innerHTML =
    '<div class="art">' + figure + '</div><div class="caption"><small></small><b></b><em></em></div>';
  previewOrb = null;
  if (item.kind === 'radio') {
    previewOrb = document.createElement('canvas');
    previewOrb.width = previewOrb.height = 96;
    frame.querySelector('.art')!.replaceChildren(previewOrb);
  }
  frame.querySelector('small')!.textContent = section.label + '   /   ' + String(n + 1).padStart(2, '0');
  frame.querySelector('b')!.textContent = item.t;
  frame.querySelector('em')!.textContent = item.s;
  const before = screen.firstElementChild;
  screen.append(frame);
  if (before) {
    if (motion.matches) before.remove();
    else {
      before.animate([{ opacity: 1 }, { opacity: 0 }], 220).finished.then(() => before.remove());
      frame.animate([{ opacity: 0 }, { opacity: 1 }], 220);
    }
  }
}
export function installPreview(bar: HTMLElement) {
  ui.append(deck);
  deck.append(list);
  bar.append(telemetry);
  function adapt() {
    if (narrow.matches) bar.append(screen);
    else deck.prepend(screen);
  }
  adapt();
  narrow.addEventListener('change', adapt);
  watch('cat', refresh);
  watch('sel', refresh);
  refresh();
}
