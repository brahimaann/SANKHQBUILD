import * as player from '../player';
import { catalogue, roster } from '../feeds';
import { save } from '../state';
import { radio, sfx } from '../audio';
import { CATS } from '../content';
import { $, panel, pBody, pKicker, pLcd, ui } from '../dom';
import { model } from '../state';
let previous: HTMLElement | null = null;
// ------------------------------------------------------------------ panel
let vizRaf = 0;
let spectrumSize: ResizeObserver | undefined;
$('mini').onclick = () => open(true);
function open(fromMini = false) {
  const it = fromMini
    ? CATS.find((c) => c.id === 'library')!.items.find((i) => i.kind === 'radio')!
    : CATS[model.cat].items[model.sel[model.cat]];
  sfx.ok();
  model.state = 'panel';
  pKicker.textContent = fromMini ? 'LIBRARY' : CATS[model.cat].label;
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
    return b as HTMLButtonElement;
  };
  if (it.kind === 'artists') {
    const entries = h('div', 'catalogue', '');
    pLcd.append(h('h2', '', it.t), entries);
    const a = h('a', 'pill', 'View roster') as HTMLAnchorElement;
    a.href = it.url!;
    a.target = '_blank';
    a.rel = 'noopener';
    pBody.append(a);
    void roster(entries, it.artists ?? []);
    btn('Back', close, true);
  } else if (it.kind === 'link') {
    pLcd.append(h('h2', '', it.t), h('p', '', it.body ?? it.s));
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
    const pp = btn('Play', () => (player.playing() ? player.pause() : player.play()));
    const next = btn('Next', () => player.play(1), true);
    btn('Minimize', close, true);
    const refresh = () => {
      name.textContent = player.title();
      pp.textContent = player.playing() ? 'Pause' : 'Play';
    };
    pp.disabled = next.disabled = true;
    void player.prepare(refresh).then(() => {
      pp.disabled = next.disabled = false;
      refresh();
      if (
        panel.classList.contains('on') &&
        pp.isConnected &&
        panel.contains(document.activeElement) === false
      )
        pp.focus();
    });
    const g = cv.getContext('2d')!,
      buf = new Uint8Array(64);
    spectrumSize = new ResizeObserver(([{ contentRect }]) => {
      cv.width = contentRect.width * 2;
      cv.height = contentRect.height * 2;
    });
    spectrumSize.observe(cv);
    const draw = () => {
      vizRaf = requestAnimationFrame(draw);
      g.clearRect(0, 0, cv.width, cv.height);
      if (radio.an) radio.an.getByteFrequencyData(buf);
      const n = 24,
        bw = cv.width / n;
      for (let i = 0; i < n; i++) {
        const v = player.playing() ? buf[i + 1] / 255 : 0.04;
        const segs = Math.max(1, Math.round(v * 10));
        for (let s = 0; s < segs; s++) {
          g.fillStyle = s > 7 ? '#e6f4ff' : '#4fa8ff';
          g.fillRect(i * bw + 2, cv.height - (s + 1) * (cv.height / 10) + 2, bw - 4, cv.height / 10 - 4);
        }
      }
      if (player.playing()) {
        const t = Math.floor(player.seconds());
        big.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      }
    };
    draw();
  } else if (it.kind === 'streams') {
    const entries = h('div', 'catalogue', 'Loading releases…');
    pLcd.append(h('h2', '', it.t), entries);
    void catalogue(entries);
    btn('Back', close);
  } else if (it.kind === 'motion') {
    pLcd.append(h('h2', '', it.t), h('p', '', it.s));
    for (const value of [true, false]) {
      const option = btn(
        value ? 'On' : 'Off',
        () => {
          model.reduced = value;
          save('motion', String(value));
          close();
        },
        true,
      );
      option.setAttribute('aria-pressed', String(value === model.reduced));
      option.classList.toggle('on', value === model.reduced);
    }
    btn('Back', close);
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
    pLcd.append(h('h2', '', it.t), h('p', '', it.body ?? it.s));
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
  spectrumSize?.disconnect();
  player.minimize();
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
