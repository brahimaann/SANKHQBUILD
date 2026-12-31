import bounds from './bounds.json';
import { loopControl, stopLoop, isPlaying } from './loop-control.js';
import cards from './cards.json';
import slots from '../design/slots.json';
import tokens from '../design/tokens.json';
import { drop } from '../design/runtime';
const patches = import.meta.glob('../design/drop/*.json', { eager: true, import: 'default' });
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const button = (name, fn) => {
  const b = el('button', name);
  b.onclick = fn;
  return b;
};
const notes = {},
  previews = new Map();
const tabs = {
  Components:
    'Inspect one asset at a time. Save a PNG or a JSON kit with the reference, specs and prompts.',
  Screens: 'Play a silent loop or open a shot to enlarge it. Drop an image to test placement.',
  Content: 'Select an area to inspect its section, panel text and destinations.',
  Functions: 'Inspect the code behind a behavior and see how to try it.',
  Design: 'Compare defaults with design/drop/. Temporary previews stay in this tab.',
  Planned: 'Gaps and suggestions · Ranked by priority. S, M and L indicate effort.',
};
const path = 'sanktuary.atlas.';
for (const c of cards)
  try {
    notes[c.id] = localStorage.getItem(path + c.id) || '';
  } catch {
    notes[c.id] = '';
  }
const filters = ['area', 'kind', 'status'];
let tab = Object.keys(tabs).find((t) => t === location.hash.slice(1).split('/')[0]) || 'Components',
  timer;
function message(text) {
  $('toast').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($('toast').textContent = ''), 3200);
}
const base = 'https://github.com/brahimaann/SANKHQBUILD/blob/claude/project-thread-4905tf/';
function fileUrl(file) {
  return base + (file.startsWith('../') ? file.slice(3) : 'console/' + file);
}
function shot(c) {
  return './atlas/shots/' + $('theme').value + '-' + $('device').value + '/' + c.shot + '.jpg';
}
function prompt(c, build) {
  const slot = c.slot ? c : slots.find((s) => s.id === c.target);
  const target = cards.find((item) => item.id === c.target);
  const context = [
    c.title + ' · ' + c.id,
    c.description,
    c.family && c.recipe,
    c.selector &&
      'CSS selector ' +
        c.selector +
        ' · Measured box [x,y,width,height] ' +
        JSON.stringify(dimensions(c)) +
        ' in ' +
        $('device').value +
        ' / ' +
        $('theme').value,
    c.family && 'Reference ' + (c.image || shot(c)) + ' · Used in ' + c.uses.join(', '),
    'Area ' + c.area,
    'Target ' + (c.target || c.id),
    'Sources ' +
      [...new Set([...c.files, ...(slot?.files || [])])].map((f) => 'console/' + f).join(', '),
    slot
      ? 'Drop path console/' +
        slot.path +
        ' (' +
        slot.format +
        '). Current default ' +
        JSON.stringify(slot.default)
      : c.family
        ? c.format +
          '. Recreate only this component in the named source files. Supply a separate isolated reference and match the existing motion and scale.'
        : 'Integration task. No file override exists. For a visual study use opaque PNG mockups at 960 × 540 and 390 × 844. Show the neighboring controls and the affected state.',
    slot?.rule,
    slot?.description,
    target &&
      !slot &&
      'Current implementation ' +
        target.description +
        ' · ' +
        (target.key || target.fn || target.shot || ''),
    notes[c.id] && 'Owner notes — ' + notes[c.id],
  ].filter(Boolean);
  return [
    build
      ? 'Implement this Sanktuary Console change.'
      : 'Design an original Sanktuary asset or concept study for this placement.',
    ...context,
    'Ice and Mercury palette ' +
      JSON.stringify(tokens.themes) +
      '. ' +
      (slot?.kind === 'icon-2d' ? 'Transparent background.' : 'Use a background suited to the target.'),
    'Preserve readability, reduced motion and the 60 fps iPhone target. No prices, checkout or copied IP.',
    build
      ? 'Work only on claude/project-thread-4905tf. Leave prototypes/ and src/ alone. Preserve defaults without overrides. Run strict TypeScript, Vite build and node smoke.mjs in console/. Compare laptop and phone screenshots in both themes.'
      : 'Show the design in context next to ' +
        (c.shot || c.target || c.area) +
        ' and deliver a clean standalone asset.',
  ].join('\n');
}
async function copy(c, build) {
  const text = prompt(c, build);
  try {
    await navigator.clipboard.writeText(text);
    message('Copied ' + c.title);
  } catch {
    const area = el('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    if (ok) {
      area.remove();
      message('Copied');
    } else message('Select the text at the bottom to copy it.');
  }
}
function output(md) {
  const all = cards.map((c) => ({
    ...c,
    measurements: c.selector
      ? Object.fromEntries(Object.entries(bounds).map(([k, v]) => [k, v[c.id]]))
      : undefined,
    note: notes[c.id],
    screens: c.shot
      ? ['ice', 'mercury'].flatMap((theme) =>
          ['phone', 'laptop'].map(
            (device) => 'atlas/shots/' + theme + '-' + device + '/' + c.shot + '.jpg',
          ),
        )
      : undefined,
    override: drop[c.id] ? 'present' : patches['../design/drop/' + c.id + '.json'],
  }));
  const data = md
    ? '# Sanktuary Console Atlas\n\n' +
      all
        .map(
          (c) =>
            '## ' +
            c.title +
            ' · ' +
            c.id +
            '\n\n' +
            Object.entries(c)
              .filter(([k, v]) => v != null && v !== '')
              .map(([k, v]) => '- **' + k + '** ' + (typeof v === 'object' ? JSON.stringify(v) : v))
              .join('\n'),
        )
        .join('\n\n') +
      '\n\n## Tokens\n' +
      JSON.stringify(tokens, null, 2)
    : JSON.stringify({ cards: all, slots, notes, tokens }, null, 2);
  const a = el('a');
  a.download = md ? 'atlas.md' : 'atlas.json';
  a.href = URL.createObjectURL(new Blob([data], { type: md ? 'text/markdown' : 'application/json' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('json').onclick = () => output(false);
$('md').onclick = () => output(true);
function droppable(box, c) {
  box.classList.add('drop');
  const input = el('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.hidden = true;
  const controls = el('div', undefined, 'trial');
  const range = el('input');
  range.type = 'range';
  range.min = 5;
  range.max = 100;
  range.value = 32;
  range.ariaLabel = 'Preview width';
  const layer = el('img', undefined, 'overlay');
  layer.alt = 'Temporary design';
  function paint() {
    const p = previews.get(c.id);
    controls.hidden = layer.hidden = !p;
    if (p) {
      layer.src = p.url;
      range.value = p.w;
      Object.assign(layer.style, { left: p.x + '%', top: p.y + '%', width: p.w + '%' });
    }
  }
  function move(e) {
    const r = box.getBoundingClientRect(),
      p = previews.get(c.id);
    p.x = ((e.clientX - r.left) * 100) / r.width;
    p.y = ((e.clientY - r.top) * 100) / r.height;
    paint();
  }
  function load(file, e) {
    if (!file?.type.startsWith('image/')) return message('Choose an image.');
    const old = previews.get(c.id);
    if (old) URL.revokeObjectURL(old.url);
    previews.set(c.id, { url: URL.createObjectURL(file), x: 50, y: 50, w: c.slot ? 80 : 30 });
    if (e) move(e);
    else paint();
  }
  layer.draggable = false;
  layer.onpointerdown = (e) => {
    layer.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };
  layer.onpointermove = (e) => {
    if (layer.hasPointerCapture(e.pointerId)) move(e);
  };
  layer.onclick = (e) => e.stopPropagation();
  box.ondragover = (e) => e.preventDefault();
  box.ondrop = (e) => {
    e.preventDefault();
    load(e.dataTransfer.files[0], e);
  };
  input.onchange = () => load(input.files[0]);
  range.oninput = () => {
    previews.get(c.id).w = range.value;
    paint();
  };
  controls.append(
    range,
    button('Remove', () => {
      URL.revokeObjectURL(previews.get(c.id).url);
      previews.delete(c.id);
      paint();
    }),
  );
  box.append(layer);
  box.after(input, controls);
  paint();
  return button('Try image', () => input.click());
}
function img(src, alt) {
  const image = el('img');
  image.alt = alt;
  image.loading = 'lazy';
  image.src = src;
  return image;
}
function swatches(value) {
  const row = el('div', undefined, 'chips');
  for (const [k, v] of Object.entries(value)) {
    const chip = el('span', k + ' ' + (typeof v === 'object' ? JSON.stringify(v) : v));
    if (String(v).startsWith('#')) {
      const dot = el('i');
      dot.style.backgroundColor = v;
      chip.prepend(dot);
    }
    row.append(chip);
  }
  return row;
}
function cue(id) {
  return button('▶ Play ' + id, async () => {
    const { model } = await import('../state');
    if (model.muted || !model.sound) return message('Sound is off in Console settings.');
    const { audio, originalSfx } = await import('../audio');
    const ctx = audio();
    await ctx.resume();
    originalSfx[id](4);
  });
}
function dimensions(c) {
  return bounds[$('theme').value + '-' + $('device').value]?.[c.id];
}
function contextView(screen, play = false) {
  const d = $('zoom');
  stopLoop();
  d.querySelector('img').src = shot(screen);
  d.querySelector('h2').textContent = screen.title;
  const big = loopControl(
    d.querySelector('.zoom-view'),
    screen,
    $('theme').value,
    $('device').value,
    message,
  );
  d.append(big);
  d.onclose = () => {
    stopLoop();
    big.remove();
  };
  d.showModal();
  if (play) big.click();
}
function referenceReady(cv) {
  if (cv.getContext('2d').getImageData(Math.floor(cv.width/2), Math.floor(cv.height/2), 1, 1).data[3]) return true;
  message('The reference is still loading. Try again in a moment.');
  return false;
}
function downloadKit(c, cv) {
  if (!referenceReady(cv)) return;
  const name = c.id + '-' + $('theme').value + '-' + $('device').value;
  const kit = {
    component: c,
    theme: $('theme').value,
    device: $('device').value,
    reference: cv.toDataURL('image/png'),
    referenceType: c.selector ? 'Screen detail including backdrop' : 'Rendered sample',
    measurements: c.selector
      ? Object.fromEntries(Object.entries(bounds).map(([k, v]) => [k, v[c.id]]))
      : undefined,
    screens: c.uses.map((id) => ({
      id,
      title: cards.find((x) => x.id === 'screen-' + id).title,
      image: shot({ shot: id }),
    })),
    sources: c.files.map(fileUrl),
    tokens,
    notes: notes[c.id],
    designBrief: prompt(c, false),
    buildPrompt: prompt(c, true),
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(kit, null, 2)], { type: 'application/json' }),
  );
  const a = el('a');
  a.download = name + '.json';
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function reference(c, block) {
  const cv = el('canvas');
  cv.ariaLabel = c.title + ' reference';
  const surface = el('div', undefined, 'plate');
  const controls = el('div', undefined, 'actions');
  const stage = el('div', undefined, 'reference');
  const box = dimensions(c);
  block.append(stage, controls);
  stage.append(surface);
  surface.append(cv);
  if (c.live) {
    cv.dataset.live = c.live;
    const pause = button('Pause', () => {
      const held = cv.toggleAttribute('data-held');
      pause.textContent = held ? 'Resume' : 'Pause';
    });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) controls.append(pause);
  } else {
    const source = new Image();
    source.onload = () => {
      const [x, y, w, h] = box || [0, 0, source.width, source.height];
      const pad = c.id === 'gate-light' ? 26 : c.id === 'rail' ? 18 : box ? 5 : 0;
      const left = Math.max(0, x - pad),
        top = Math.max(0, y - pad);
      cv.width = Math.min(source.width, x + w + pad) - left;
      cv.height = Math.min(source.height, y + h + pad) - top;
      cv.getContext('2d').drawImage(source, -left, -top);
    };
    source.src = c.image || shot(c);
  }
  if (drop[c.id]) {
    const custom = el('div', undefined, 'plate');
    stage.append(custom);
    custom.append(img(drop[c.id], c.title + ' override'));
    block.append(el('small', 'Default / Your file'));
  }
  if (!c.image) controls.append(droppable(drop[c.id] ? stage.lastChild : surface, c));
  controls.append(
    button(c.image ? 'Save asset' : 'Save PNG', () => {
      const a = el('a');
      a.download = c.image
        ? c.image.split('/').pop()
        : c.id + '-' + $('theme').value + '-' + $('device').value + '.png';
      if (!c.image && !referenceReady(cv)) return;
      a.href = c.image || cv.toDataURL('image/png');
      a.click();
    }),
  );
  controls.append(button('Save kit', () => downloadKit(c, cv)));
  if (box) block.append(el('code', box[2] + ' × ' + box[3] + ' px · ' + c.selector));
  if (c.uses.length) {
    const row = el('div', undefined, 'context');
    const menu = el('select');
    menu.ariaLabel = 'Where ' + c.title + ' appears';
    const screens = c.uses.map((id) => cards.find((s) => s.id === 'screen-' + id));
    for (const s of screens) menu.add(new Option(s.title, s.shot));
    if (c.uses.includes(c.shot)) menu.value = c.shot;
    row.append(
      menu,
      button('View in scene', () => contextView(screens[menu.selectedIndex])),
    );
    block.append(row);
  }
  return block;
}
function preview(c) {
  const block = el('div', undefined, 'sample');
  if (c.family) return reference(c, block);
  if (c.slot) {
    const pair = el('div', undefined, 'pair');
    block.append(pair);
    for (const custom of [false, true]) {
      const col = el('div'),
        box = el('div', undefined, 'spec');
      col.append(el('small', custom ? 'Your file' : 'Default'), box);
      pair.append(col);
      const url = drop[c.id],
        data = patches['../design/drop/' + c.id + '.json'];
      if (custom) {
        if (data) box.append(swatches(data));
        else if (!url) box.append(el('span', 'No override · Try image'));
        else if (c.kind === 'sound') {
          const audio = el('audio');
          audio.controls = true;
          audio.src = url;
          box.append(audio);
        } else if (c.kind === 'font') {
          const face = new FontFace(c.id, 'url(' + url + ')');
          document.fonts.add(face);
          face.load();
          box.style.fontFamily = c.id;
          box.append('Sanktuary 123');
        } else box.append(img(url, c.title));
        block.append(droppable(box, c));
      } else if (c.kind === 'font') {
        box.style.fontFamily = c.default;
        box.style.fontSize = '18px';
        box.append('Sanktuary 123');
      } else if (c.kind === 'sound') box.append(cue(c.default));
      else if (typeof c.default === 'object') box.append(swatches(c.default));
      else if (c.id.startsWith('icon-')) {
        const cv = el('canvas');
        cv.dataset.live = c.id;
        box.append(cv);
      } else box.append(img(shot(c), c.title));
    }
  } else if (c.shot) {
    const box = el('div', undefined, 'shot ' + $('device').value);
    const control = loopControl(box, c, $('theme').value, $('device').value, message);
    const full = button('', () => contextView(c, isPlaying(control)));
    full.append(img(shot(c), c.title));
    box.append(full);
    block.append(box);
    block.append(control, droppable(box, c));
  } else if (c.live) {
    const cv = el('canvas');
    cv.dataset.live = c.live;
    block.append(cv);
  } else if (c.image) block.append(img(c.image, c.title));
  else if (c.sound) block.append(cue(c.sound));
  else if (c.default) block.append(swatches(c.default));
  return block;
}

function link(label, url) {
  const a = el('a', label);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}
function card(c) {
  const a = el('article'),
    head = el('div', undefined, 'meta');
  head.append(
    el('span', c.area + ' / ' + (c.id.startsWith('icon-') ? '3D icon' : c.kind)),
    el('strong', c.status, c.status),
  );
  a.append(
    head,
    el('h2', (c.rank ? String(c.rank).padStart(2, '0') + ' · ' : '') + c.title),
    preview(c),
    el('p', c.recipe || c.description),
  );
  if (c.issue) a.append(el('p', 'Check · ' + c.issue, 'issue'));
  for (const str of [
    c.key,
    c.path,
    c.format,
    c.rule,
    c.target && 'Target · ' + c.target + (c.effort ? ' / Effort ' + c.effort : ''),
  ])
    if (str) a.append(el('div', str, 'detail'));
  if (c.link) a.append(/^(https?:|\.\/\?)/.test(c.link) ? link(c.link, c.link) : el('code', c.link));
  if (c.fn) a.append(el('code', c.fn));
  const row = el('div', undefined, 'files');
  for (const f of c.files) row.append(link(f, fileUrl(f)));
  a.append(row);
  if (c.components?.length)
    a.append(
      button('View components · ' + c.components.length, () => {
        location.hash = 'Components/' + c.shot;
        window.scrollTo(0, 0);
      }),
    );
  if (c.slot || c.family || c.tab === 'Planned') {
    const actions = el('div', undefined, 'actions');
    actions.append(
      button('Copy design brief', () => copy(c, false)),
      button('Copy AI build prompt', () => copy(c, true)),
    );
    a.append(actions);
  }
  const details = el('details'),
    summary = el('summary'),
    field = el('textarea');
  const label = () => (summary.textContent = (notes[c.id] ? 'Notes • ' : 'Notes ') + ' / ' + c.id);
  field.value = notes[c.id];
  field.placeholder = 'Add notes on this device…';
  field.ariaLabel = c.id + ' notes';
  field.oninput = () => {
    notes[c.id] = field.value;
    label();
    try {
      localStorage.setItem(path + c.id, field.value);
    } catch {
      message('Storage unavailable. Export to keep your notes.');
    }
  };
  label();
  details.append(summary, field);
  a.append(details);
  return a;
}
let stop,
  version = 0;
function render() {
  const current = ++version;
  stopLoop();
  stop?.();
  document.body.classList.toggle('night', $('theme').value === 'mercury');
  const q = $('search').value.trim().toLowerCase();
  const screen = tab === 'Components' && location.hash.split('/')[1];
  if (screen)
    $('info').textContent =
      'Parts used in ' +
      (cards.find((c) => c.id === 'screen-' + screen)?.title || screen) +
      ' · Clear to see all components.';
  const list = cards.filter(
    (c) =>
      c.tab === tab &&
      (!screen || c.uses?.includes(screen)) &&
      filters.every((k) => !$(k).value || fieldValue(c, k) === $(k).value) &&
      JSON.stringify([c, notes[c.id]]).toLowerCase().includes(q),
  );
  $('count').textContent = list.length + ' of ' + cards.filter((c) => c.tab === tab).length;
  const grid = $('grid');
  grid.dataset.view = tab;
  grid.replaceChildren();
  const groups = new Map();
  for (const c of list) {
    const group =
      tab === 'Components'
        ? c.family
        : tab === 'Content'
          ? c.area
          : tab === 'Design'
            ? c.kind
            : tab === 'Planned'
              ? c.rank
                ? 'Gaps and suggestions'
                : 'Roadmap and ideas'
              : '';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(c);
  }
  for (const [title, items] of groups) {
    if (title) grid.append(el('h3', title + '  /  ' + items.length));
    grid.append(...items.map(card));
  }
  if (!list.length) grid.append(el('p', 'No matches. Clear filters to see all cards.'));
  const live = grid.querySelectorAll('canvas[data-live]');
  if (live.length)
    import('./live.js')
      .then((m) => {
        if (current === version) stop = m.run(live, $('theme').value);
      })
      .catch((err) => {
        console.warn(err);
        for (const cv of live)
          cv.replaceWith(
            img(
              shot({ shot: cv.dataset.live.startsWith('icon-') ? cv.dataset.live.slice(5) : 'cities' }),
              'WebGL unavailable · Console view',
            ),
          );
      });
}
function fieldValue(c, k) {
  return k === 'kind' && c.family ? c.family : c[k];
}
function selectTab(next) {
  tab = next;
  $('info').textContent = tabs[tab];
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.textContent === tab);
  $('search').value = '';
  for (const k of filters) {
    const values = [...new Set(cards.filter((c) => c.tab === tab).map((c) => fieldValue(c, k)))].sort();
    $(k).replaceChildren(
      new Option('All ' + (k === 'status' ? 'statuses' : k + 's'), ''),
      ...values.map((v) => new Option(v, v)),
    );
  }
  render();
}
for (const t of Object.keys(tabs))
  $('tabs').append(
    button(t, () => {
      location.hash = t;
      window.scrollTo(0, 0);
    }),
  );
window.onhashchange = () =>
  selectTab(Object.keys(tabs).find((t) => t === location.hash.slice(1).split('/')[0]) || 'Components');
$('close').onclick = () => $('zoom').close();
$('summary').textContent = cards.length + ' cards   /   ' + slots.length + ' design slots';
$('reset').onclick = () => {
  if (location.hash.includes('/')) location.hash = tab;
  else selectTab(tab);
};
for (const k of [...filters, 'theme', 'device']) $(k).onchange = render;
$('search').oninput = render;
selectTab(tab);
