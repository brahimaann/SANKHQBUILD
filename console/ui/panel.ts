import { actx, radio, sfx, STATIONS } from '../audio';
import { CATS } from '../content';
import { $, panel, pBody, pKicker, pLcd, ui } from '../dom';
import { model } from '../state';
let previous: HTMLElement | null = null;
// ------------------------------------------------------------------ panel
let vizRaf = 0;
function open() {
  const it = CATS[model.cat].items[model.sel[model.cat]];
  sfx.ok();
  model.state = 'panel';
  pKicker.textContent = CATS[model.cat].label;
  pBody.innerHTML = '';
  pLcd.innerHTML = '';
  const h = (tag: string, cls: string, txt: string) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.textContent = txt;
    return e;
  };
  const btn = (txt: string, fn: () => void, ghost = false) => {
    const b = h('button', 'pill' + (ghost ? ' ghost' : ''), txt);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
    });
    pBody.appendChild(b);
    return b;
  };
  if (it.kind === 'link') {
    pLcd.append(h('h2', '', it.t), h('p', '', it.body ?? ''));
    const a = h('a', 'pill', 'Enter  \u203A') as HTMLAnchorElement;
    a.href = it.url!;
    a.target = '_blank';
    a.rel = 'noopener';
    a.addEventListener('click', () => sfx.ok());
    pBody.appendChild(a);
    btn('Back', close, true);
  } else if (it.kind === 'radio') {
    radio.ensure();
    const big = h('div', 'big', '00:00'),
      mq = h('div', 'marquee', ''),
      name = document.createElement('span'),
      cv = document.createElement('canvas');
    mq.appendChild(name);
    pLcd.append(h('h2', '', 'RENAISSANCE RADIO'), big, mq, cv);
    const label = () => {
      name.textContent = `*** ${STATIONS[radio.st].name} *** Synthesized preview *** `;
    };
    label();
    const pp = btn(radio.on ? 'Pause' : 'Play', () => {
      if (radio.on) {
        radio.stop();
        pp.textContent = 'Play';
      } else {
        radio.play();
        pp.textContent = 'Pause';
        label();
      }
      sfx.ok();
    });
    btn(
      'Next  \u203A\u203A',
      () => {
        radio.play(radio.st + 1);
        pp.textContent = 'Pause';
        label();
        sfx.move();
      },
      true,
    );
    btn('Back', close, true);
    const g = cv.getContext('2d')!,
      buf = new Uint8Array(64);
    const draw = () => {
      vizRaf = requestAnimationFrame(draw);
      if (cv.width !== cv.clientWidth * 2) cv.width = cv.clientWidth * 2;
      if (cv.height !== cv.clientHeight * 2) cv.height = cv.clientHeight * 2;
      g.clearRect(0, 0, cv.width, cv.height);
      if (radio.an) radio.an.getByteFrequencyData(buf);
      const n = 24,
        bw = cv.width / n;
      for (let i = 0; i < n; i++) {
        const v = radio.on ? buf[i + 1] / 255 : 0.04;
        const segs = Math.max(1, Math.round(v * 10));
        for (let s = 0; s < segs; s++) {
          g.fillStyle = s > 7 ? '#e6f4ff' : '#4fa8ff';
          g.fillRect(i * bw + 2, cv.height - (s + 1) * (cv.height / 10) + 2, bw - 4, cv.height / 10 - 4);
        }
      }
      if (radio.on && actx) {
        const t = Math.floor(actx.currentTime - radio.startedAt);
        big.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      }
    };
    draw();
  } else if (it.kind === 'theme') {
    pLcd.append(
      h('h2', '', 'THEME'),
      h('p', '', 'Ice is the bright frosted blue. Mercury is the night city with violet light.'),
    );
    const a = btn(
        'Ice',
        () => {
          model.theme = 'ice';
          a.classList.add('on');
          b.classList.remove('on');
        },
        true,
      ),
      b = btn(
        'Mercury',
        () => {
          model.theme = 'mercury';
          b.classList.add('on');
          a.classList.remove('on');
        },
        true,
      );
    (model.theme === 'ice' ? a : b).classList.add('on');
    btn('Back', close);
  } else if (it.kind === 'sound') {
    pLcd.append(
      h('h2', '', 'SOUND'),
      h('p', '', 'Menu chimes are made live in your browser. No files.'),
    );
    const a = btn(
        'On',
        () => {
          model.sound = true;
          a.classList.add('on');
          b.classList.remove('on');
          sfx.ok();
        },
        true,
      ),
      b = btn(
        'Off',
        () => {
          model.sound = false;
          b.classList.add('on');
          a.classList.remove('on');
        },
        true,
      );
    (model.sound ? a : b).classList.add('on');
    btn('Back', close);
  } else {
    pLcd.append(
      h('h2', '', 'SANKTUARY CONSOLE'),
      h('p', '', 'Explore music, projects and art from the Sanktuary crew in the Twin Cities.'),
    );
    btn('Back', close);
  }
  previous = document.activeElement as HTMLElement;
  ui.inert = true;
  panel.inert = false;
  panel.classList.add('on');
  panel.setAttribute('aria-hidden', 'false');
  pBody.querySelector<HTMLElement>('button,a')?.focus();
}
function close() {
  if (model.state !== 'panel') return;
  cancelAnimationFrame(vizRaf);
  sfx.back();
  model.state = 'menu';
  panel.inert = true;
  ui.inert = false;
  previous?.focus();
  panel.classList.remove('on');
  panel.setAttribute('aria-hidden', 'true');
}
$('p-close').addEventListener('click', (e) => {
  e.stopPropagation();
  close();
});
panel.addEventListener('click', (e) => {
  if (e.target === panel) close();
});
export { close, open };
