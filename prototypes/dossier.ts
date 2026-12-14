// Culture dossiers: a manila folder that slides up into the reading plane, with paper tabs.
// Plain DOM on top of the canvas, so text and photos stay sharp and skip the grime lens.
import type { HQData, Artist, Venue } from './station';

type Tab = 'OVERVIEW' | 'MEDIA' | 'EVENTS' | 'CONNECTIONS';
const TABS: Tab[] = ['OVERVIEW', 'MEDIA', 'EVENTS', 'CONNECTIONS'];

let ac: AudioContext | null = null;
// paper rustle: a short burst of filtered noise, no sample file needed
export function rustle(len = 0.18, gain = 0.25) {
  try {
    ac ??= new AudioContext();
    const n = Math.floor(ac.sampleRate * len);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2) * (0.4 + 0.6 * Math.random() ** 3);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2400 + Math.random() * 1600;
    f.Q.value = 0.7;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(ac.destination);
    src.start();
  } catch {
    /* no audio: fine */
  }
}

// a halftone stand-in portrait until real photos come from the OS
function portrait(seed: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 220;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e9e2cf';
  g.fillRect(0, 0, 220, 220);
  const lum = (x: number, y: number) => {
    const head = Math.hypot(x - 110, y - 88) < 46 ? 0.75 : 0;
    const body = y > 140 && Math.abs(x - 110) < 70 + (y - 140) * 0.6 ? 0.85 : 0;
    const light = 0.35 * (1 - x / 220) + ((seed * 37) % 10) / 60;
    return Math.min(1, Math.max(head, body) - (head || body ? light : 0) + (head || body ? 0 : 0.08));
  };
  g.fillStyle = '#141414';
  for (let y = 4; y < 220; y += 7)
    for (let x = 4 + ((y / 7) % 2) * 3.5; x < 220; x += 7) {
      const r = Math.sqrt(lum(x, y)) * 4;
      if (r > 0.4) {
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      }
    }
  return c;
}

export function dossiers(data: HQData, opts: { flyers: string[]; station: (id: string) => void }) {
  const root = document.createElement('div');
  root.id = 'dossier';
  root.hidden = true;
  root.innerHTML = `<div class="folder"><div class="tabs"></div><div class="sheet"><div class="clip"></div><div class="body"></div></div><button class="exit">[EXIT]</button></div>`;
  document.body.appendChild(root);
  const tabsEl = root.querySelector('.tabs') as HTMLElement;
  const body = root.querySelector('.body') as HTMLElement;
  let cur: { kind: 'artist'; a: Artist } | { kind: 'venue'; v: Venue } | { kind: 'index' } | null = null;
  let tab: Tab = 'OVERVIEW';

  const st = (id: string) => data.stations.find((s) => s.id === id);
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
  const link = (kind: 'artist' | 'venue' | 'station', id: string, label: string) => `<a class="x" data-k="${kind}" data-id="${id}">${esc(label)}</a>`;
  const date = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  function render() {
    tabsEl.innerHTML = cur?.kind === 'index' ? '' : TABS.map((t) => `<button class="${t === tab ? 'on' : ''}" data-t="${t}">${t}</button>`).join('');
    if (!cur) return;
    let h = '';
    if (cur.kind === 'index') {
      h = `<small class="stamp">CULTURE DOSSIERS</small><h2>The file</h2><h4>OPERATIVES</h4><ul>${data.artists
        .map((a) => `<li>${link('artist', a.id, a.name)} <span>${esc(a.craft)} · ${st(a.station)?.code}</span></li>`)
        .join('')}</ul><h4>LOCATIONS</h4><ul>${data.venues.map((v) => `<li>${link('venue', v.id, v.name)} <span>${esc(v.hood)} · ${st(v.station)?.code}</span></li>`).join('')}</ul>`;
    } else if (cur.kind === 'artist') {
      const a = cur.a, s = st(a.station);
      const evs = data.events.filter((e) => e.station === a.station);
      if (tab === 'OVERVIEW') h = `<div class="pic" data-seed="${a.id.length * 7 + a.name.charCodeAt(a.name.length - 1)}"></div><small class="stamp">ARTIST DOSSIER${a.sample ? ' · SAMPLE' : ''}</small><h2>${esc(a.name)}</h2><p class="meta">${esc(a.craft)} · ${link('station', a.station, `Station ${s?.code}`)} · <b>${esc(a.status)}</b></p><p>${esc(a.bio)}</p>`;
      if (tab === 'MEDIA') h = `<h4>TRACKS</h4>${a.tracks.length ? `<ul>${a.tracks.map((t) => `<li>${esc(t.title)} ${t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">[PLAY]</a>` : '<span>link comes from the OS</span>'}</li>`).join('')}</ul>` : '<p class="dim">No tracks filed yet.</p>'}`;
      if (tab === 'EVENTS') h = `<h4>PAST OPERATIONS</h4><ul>${a.ops.map((o) => `<li>${esc(o)}</li>`).join('')}</ul><h4>NEAR THEIR STATION</h4><ul>${evs.map((e) => `<li>${date(e.date)} · ${esc(e.title)} <span>${e.kind}</span></li>`).join('') || '<li class="dim">Nothing booked.</li>'}</ul>`;
      if (tab === 'CONNECTIONS') {
        const venues = data.venues.filter((v) => v.artists.includes(a.id));
        h = `<h4>WORKS WITH</h4><ul>${a.links.map((id) => data.artists.find((x) => x.id === id)).filter(Boolean).map((x) => `<li>${link('artist', x!.id, x!.name)} <span>${esc(x!.craft)}</span></li>`).join('')}</ul><h4>LOCATIONS</h4><ul>${venues.map((v) => `<li>${link('venue', v.id, v.name)} <span>${esc(v.hood)}</span></li>`).join('') || '<li class="dim">None on file.</li>'}</ul>`;
      }
    } else {
      const v = cur.v, s = st(v.station);
      const evs = data.events.filter((e) => e.venue === v.id).sort((a, b) => a.date.localeCompare(b.date));
      const today = new Date().toISOString().slice(0, 10);
      if (tab === 'OVERVIEW') h = `<small class="stamp">FIELD REPORT${v.sample ? ' · SAMPLE' : ''}</small><h2>${esc(v.name)}</h2><p class="meta">${esc(v.hood)} · ${link('station', v.station, `${s?.name} (${s?.code})`)}</p><p>${esc(v.report)}</p><p class="dim">${esc(s?.dispatch ?? '')}</p>`;
      if (tab === 'MEDIA') h = `<h4>ARCHIVED FLYERS</h4><div class="flyers">${opts.flyers.slice(0, 4).map((f, i) => `<img src="${f}" style="--r:${(i % 2 ? 1 : -1) * (1 + i)}deg" alt="">`).join('')}</div>`;
      if (tab === 'EVENTS') h = `<h4>UPCOMING</h4><ul>${evs.filter((e) => e.date >= today).map((e) => `<li>${date(e.date)} · ${esc(e.title)} <span>${e.kind}</span></li>`).join('') || '<li class="dim">Nothing booked.</li>'}</ul><h4>PAST</h4><ul>${evs.filter((e) => e.date < today).map((e) => `<li>${date(e.date)} · ${esc(e.title)}</li>`).join('') || '<li class="dim">No log yet.</li>'}</ul>`;
      if (tab === 'CONNECTIONS') h = `<h4>RESIDENT ARTISTS</h4><ul>${v.artists.map((id) => data.artists.find((x) => x.id === id)).filter(Boolean).map((x) => `<li>${link('artist', x!.id, x!.name)} <span>${esc(x!.craft)}</span></li>`).join('')}</ul>`;
    }
    body.innerHTML = h;
    const pic = body.querySelector('.pic') as HTMLElement | null;
    if (pic) pic.appendChild(portrait(Number(pic.dataset.seed)));
  }
  function show(next: typeof cur) {
    const was = !root.hidden;
    cur = next;
    tab = 'OVERVIEW';
    root.hidden = false;
    root.classList.remove('up');
    if (was) root.classList.add('flip');
    requestAnimationFrame(() => root.classList.add('up'));
    setTimeout(() => root.classList.remove('flip'), 260);
    rustle(0.32, 0.3);
    render();
  }
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.dataset.t) {
      tab = t.dataset.t as Tab;
      rustle();
      render();
    } else if (t.classList.contains('x')) {
      const { k, id } = t.dataset;
      if (k === 'artist') api.artist(id!);
      if (k === 'venue') api.venue(id!);
      if (k === 'station') {
        api.close();
        opts.station(id!);
      }
    } else if (t.classList.contains('exit') || t === root) api.close();
  });
  const api = {
    artist(id: string) {
      const a = data.artists.find((x) => x.id === id);
      if (a) show({ kind: 'artist', a });
    },
    venue(id: string) {
      const v = data.venues.find((x) => x.id === id);
      if (v) show({ kind: 'venue', v });
    },
    index() {
      show({ kind: 'index' });
    },
    close() {
      if (root.hidden) return false;
      rustle(0.2, 0.2);
      root.classList.remove('up');
      setTimeout(() => (root.hidden = true), 280);
      cur = null;
      return true;
    },
    get open() {
      return !root.hidden;
    },
  };
  return api;
}
