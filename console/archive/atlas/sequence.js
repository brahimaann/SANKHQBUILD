import '../main';
import { CATS } from '../content';
import { model, select, spring } from '../state';
import { gate, ui } from '../dom';
import { goCat, setFocus } from '../ui/menu';
import * as panel from '../ui/panel';
import { radio } from '../audio';
import { miniOrb, title } from '../player';
const shot = new URLSearchParams(location.search).get('shot') || 'boot';
const [section, item] = shot.split('-');
const radioShot = ['playing', 'mini'].includes(shot);
const target = CATS.findIndex((c) => c.id === (radioShot ? 'library' : section));
const menu = target >= 0 && !item && !radioShot;
const start = Math.max(target, 0);
model.cat = model.catGo = spring.position = start;

function every(period, action) {
  action();
  setInterval(action, period);
}
if (shot !== 'gate') gate.classList.add('gone');
if (target < 0 && shot !== 'gate') {
  const offset = { boot: 0, rise: 1650, wordmark: 3200, repeat: 4200 }[shot] ?? 0;
  every(6700 - offset, () => {
    ui.classList.remove('on');
    model.bootStart = performance.now() - offset;
    model.state = 'boot';
  });
} else if (target >= 0) {
  model.state = 'menu';
  ui.classList.add('on');
  if (menu) {
    // Give each spring time to settle even on slower devices.
    const previous = (target + CATS.length - 1) % CATS.length;
    function spin(next) {
      goCat(next);
      function settle() {
        if (spring.position !== model.catGo) requestAnimationFrame(settle);
        else setTimeout(() => spin(next === target ? previous : target), next === target ? 1700 : 650);
      }
      requestAnimationFrame(settle);
    }
    setTimeout(() => spin(previous), 750);
  } else if (item === 'list') {
    every(4000, () => {
      setFocus('items');
      select(0);
      setTimeout(() => select(Math.min(1, CATS[target].items.length - 1)), 950);
      setTimeout(() => select(0), 2100);
      setTimeout(() => setFocus('cats'), 3150);
    });
  } else {
    select(radioShot ? 0 : Number(item));
    setFocus('items');
    const isRadio = CATS[target].items[model.sel[target]].kind === 'radio';
    if (isRadio) {
      // Show the actual idle mesh. No transport or song is started.

      radio.on = radioShot;
      panel.open();
      if (shot === 'mini') {
        const mini = document.getElementById('mini');
        mini.hidden = false;
        mini.dataset.playing = 'true';
        mini.replaceChildren(miniOrb, 'Playing · ' + title());
        every(6200, () => {
          if (model.state !== 'panel') panel.open();
          setTimeout(() => panel.close(), 1350);
        });
      }
    } else {
      every(4800, () => {
        setTimeout(() => document.querySelectorAll('#list .row')[model.sel[target]].click(), 450);
        setTimeout(() => {
          if (model.state === 'panel') panel.close();
          goCat(target);
          select(Number(item));
          setFocus('items');
        }, 3900);
      });
    }
  }
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => parent.postMessage('atlas-loop-ready', location.origin)),
);
