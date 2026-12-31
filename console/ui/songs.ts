import { $ } from '../dom';
import { member } from '../account';

type Credit = { name: string; role: string };
type Song = { id: string; title: string; status: string; credits: Credit[]; mentions: string[]; editable: boolean };
const statuses = ['Idea', 'Recording', 'Mixing', 'Mastered', 'Out'];
const dialog = $<HTMLDialogElement>('songs'), body = $('songs-body');
const api = '/api/tracks/songs';
let songs: Song[] = [], status = '', artist = '';
let session: AbortController;
$('songs-close').onclick = () => dialog.close();
dialog.onclose = () => {
  session.abort();
  songs = [];
  status = artist = '';
  body.replaceChildren();
};
export async function openSongs() {
  if (!member) return $('account').click();
  dialog.showModal();
  body.textContent = 'Loading songs…';
  session = new AbortController();
  const { signal } = session;
  try {
    const res = await fetch(api, { signal, cache: 'no-store' });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (!Array.isArray(data)) throw Error();
    if (signal.aborted) return;
    songs = data;
    list();
  } catch {
    if (!signal.aborted) body.textContent = 'Couldn’t load songs. Check your connection and reopen Library.';
  }
}
function options(select: HTMLSelectElement, choices: string[], value: string) {
  for (const choice of choices) select.add(new Option(choice, choice));
  select.value = value;
}
function list() {
  body.innerHTML = `<div class="song-heading"><h2>Songs</h2><button class="pill">New song</button></div>
    <div class="song-line"><select aria-label="Filter by status"><option value="">All statuses</option></select>
    <select aria-label="Filter by artist"><option value="">All artists</option></select></div><div id="song-list"></div>`;
  const [stage, person] = body.querySelectorAll('select');
  const names = new Set(songs.flatMap(s => s.credits.map(c => c.name)));
  if (!names.has(artist)) artist = '';
  options(stage, statuses, status);
  options(person, [...names].sort(), artist);
  body.querySelector('button')!.onclick = () => edit();
  function filter() {
    status = stage.value;
    artist = person.value;
    const rows = $('song-list');
    rows.replaceChildren();
    for (const song of songs) {
      if (status && status !== song.status || artist && !song.credits.some(c => c.name === artist)) continue;
      const row = document.createElement('button');
      row.innerHTML = '<b></b><span></span><small></small>';
      row.children[0].textContent = song.title;
      row.children[1].textContent = song.status;
      row.children[2].textContent = song.credits.map(c => c.name).join(' · ');
      row.onclick = () => edit(song);
      rows.append(row);
    }
    if (!rows.childElementCount) rows.textContent = songs.length ? 'No songs match these filters.' : 'Create your first song.';
  }
  stage.onchange = person.onchange = filter;
  filter();
}
function edit(song?: Song) {
  const locked = song && !song.editable;
  body.innerHTML = `<button id="songs-back">‹ Songs</button><form>
    <fieldset><label>Song title<input required maxlength="80" id="song-title"></label>
    <label>Status<select id="song-status"></select></label>
    <div class="song-heading"><b>Credits</b><button type="button" id="add-credit">+ Credit</button></div>
    <div id="credits"></div><label>Mentions<input id="mentions" placeholder="@nickname @nickname"></label>
    <small>Use account nicknames for credits. Credited and @mentioned members can edit.</small></fieldset>
    <p role="alert"></p><button class="pill">${song ? 'Save changes' : 'Create song'}</button></form>`;
  $('songs-back').onclick = list;
  const form = body.querySelector('form')!, title = $<HTMLInputElement>('song-title');
  const stage = $<HTMLSelectElement>('song-status'), mentions = $<HTMLInputElement>('mentions');
  title.value = song?.title || '';
  options(stage, statuses, song?.status || 'Idea');
  mentions.value = song?.mentions.join(' ') || '';
  function credit(c?: Credit) {
    const line = document.createElement('div');
    line.className = 'song-line';
    line.innerHTML = `<input required maxlength="80" aria-label="Name" placeholder="Name"><input required maxlength="80" aria-label="Role" placeholder="Role">
      <button type="button" aria-label="Remove credit">×</button>`;
    const [name, role] = line.querySelectorAll('input');
    name.value = c?.name || '';
    role.value = c?.role || '';
    line.querySelector('button')!.onclick = () => line.remove();
    $('credits').append(line);
    if (!c) name.focus();
  }
  (song?.credits || [{ name: member, role: '' }]).forEach(credit);
  $('add-credit').onclick = () => credit();
  const save = form.querySelector<HTMLButtonElement>('.pill')!, error = form.querySelector('p')!;
  if (locked) {
    form.querySelector('fieldset')!.disabled = true;
    save.remove();
    error.textContent = 'View only';
    return;
  }
  if (!song) title.focus();
  form.onsubmit = async e => {
    e.preventDefault();
    const credits = Array.from($('credits').children, line => {
      const [name, role] = line.querySelectorAll('input');
      return { name: name.value, role: role.value };
    });
    const data = { title: title.value, status: stage.value, credits, mentions: mentions.value.split(/[\s,]+/).filter(Boolean) };
    const { signal } = session;
    save.disabled = true;
    $<HTMLButtonElement>('songs-back').disabled = true;
    try {
      const res = await fetch(api + (song ? '/' + song.id : ''), {
        method: song ? 'PATCH' : 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data), signal,
      });
      const result = await res.json();
      if (!res.ok || !result.id) throw Error(result.error || 'Couldn’t save this song.');
      if (signal.aborted) return;
      if (song) Object.assign(song, result);
      else songs.unshift(result);
      status = artist = '';
      list();
    } catch (err) {
      if (signal.aborted) return;
      save.disabled = false;
      $<HTMLButtonElement>('songs-back').disabled = false;
      error.textContent = err instanceof Error ? err.message : 'Couldn’t save this song.';
    }
  };
}
