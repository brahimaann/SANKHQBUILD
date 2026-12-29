const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('gl');
const gate = $('gate'),
  flash = $('flash'),
  mark = $('mark'),
  ui = $('ui');
const catLabel = $('cat-label'),
  list = $('list'),
  clock = $('clock');
const panel = $('panel'),
  pKicker = $('p-kicker'),
  pLcd = $('p-lcd'),
  pBody = $('p-body');
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
const Q = new URLSearchParams(location.search);
export {
  $,
  Q,
  canvas,
  catLabel,
  clock,
  flash,
  gate,
  isTouch,
  list,
  mark,
  pBody,
  pKicker,
  pLcd,
  panel,
  ui,
};
