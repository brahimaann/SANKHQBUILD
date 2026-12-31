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
    'M13 67L17 51L56 12L68 24L29 63Z M19 50L30 61 M48 21L59 32',
  ],
  mrnd: ['', 'M40 41A14 14 0 1 0 40 13A14 14 0 1 0 40 41 M14 68Q15 46 40 46T66 68'],
  library: ['', 'M10 14H25V65H10Z M27 20H40V65H27Z M42 19L55 15L70 62L57 66Z'],
  shop: [
    'M26 12Q40 23 54 12L74 24L64 40L56 35V68H24V35L16 40L6 24Z M31 37L40 46L49 37',
    'M11 12H69V68H11Z M58 40A18 18 0 1 1 22 40A18 18 0 1 1 58 40 M40 28V52 M28 40H52',
    'M8 19H72V62H8Z M10 21L40 45L70 21',
  ],
  hq: ['M7 14H73V56H7Z M40 56V67 M23 67H57 M8 24H72 M20 32L28 39L20 46 M35 46H48'],
  system: [
    'M66 40A26 26 0 1 1 14 40A26 26 0 1 1 66 40 M40 14Q10 40 40 66Z',
    'M9 33V47H20L36 60V20L20 33Z M46 30Q56 40 46 50 M56 19Q79 40 56 61',
    'M10 23H46 M10 40H32 M10 57H46 M39 26L66 40L39 54Z',
    'M69 40A29 29 0 1 1 11 40A29 29 0 1 1 69 40 M40 36V55 M40 24V26',
    'M10 19Q27 12 40 24Q55 12 70 19V62Q54 55 40 66Q25 55 10 62Z M40 24V65',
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
  document.querySelector('#top')!.append(telemetry);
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
