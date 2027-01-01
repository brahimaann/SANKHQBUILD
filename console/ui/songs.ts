import { files } from './files';
import { published } from '../feeds';
import { media, playSongs, previewing, seekBar } from '../player';
import { $ } from '../dom';
import { member } from '../account';

type Credit = { name: string; role: string };
type Song = { publishedBounce?:string; assets?:Asset[]; cover?:string; id: string; title: string; status: string; credits: Credit[]; mentions: string[]; editable: boolean };
const statuses = ['Idea', 'Recording', 'Mixing', 'Mastered', 'Out'];
const dialog = $<HTMLDialogElement>('songs'), body = $('songs-body');
const api = '/api/tracks/songs';
let songs: Song[] = [], status = '', artist = '';
let session: AbortController;
$('songs-close').onclick = () => dialog.close();
dialog.onclose = () => {
  if(dialog.open) return;
  dialog.setAttribute('aria-label','Library');
  session.abort();
  albums = [];
  songs = [];
  status = artist = '';
  body.replaceChildren();
};
export async function openSongs() {
  if (!member) return $('account').click();
  session?.abort();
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
    const saved=await fetch(albumsApi,{signal,cache:'no-store'}).then(r=>r.json()).catch(()=>null);
    if(signal.aborted) return;
    albums=Array.isArray(saved)?saved:[];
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
  body.innerHTML = `<div class="song-heading"><h2>Projects</h2><button id="to-files">Files</button><button id="to-takes">Crew takes</button><button id="to-albums">Albums</button><button class="pill">New song</button></div>
    <div class="song-line"><select aria-label="Filter by status"><option value="">All statuses</option></select>
    <select aria-label="Filter by artist"><option value="">All artists</option></select></div><div id="song-list"></div>`;
  const [stage, person] = body.querySelectorAll('select');
  const names = new Set(songs.flatMap(s => s.credits.map(c => c.name)));
  if (!names.has(artist)) artist = '';
  options(stage, statuses, status);
  options(person, [...names].sort(), artist);
  $('to-files').onclick=()=>files(body,session.signal,list);
  $('to-takes').onclick=picks;
  $('to-albums').onclick=albumsList;
  body.querySelector<HTMLButtonElement>('.pill')!.onclick = () => edit();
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
    <small id="publish-info"></small><label id="replace-out" hidden><input type="checkbox" id="publish-latest">Publish newest bounce</label>
    <div class="song-heading"><b>Credits</b><button type="button" id="add-credit">+ Credit</button></div>
    <div id="credits"></div><label>Mentions<input id="mentions" placeholder="@nickname @nickname"></label>
    <small>Use account nicknames for credits. Credited and @mentioned members can edit.</small></fieldset>
    <p role="alert"></p><button class="pill">${song ? 'Save changes' : 'Create song'}</button></form>`;
  $('songs-back').onclick = list;
  const form = body.querySelector('form')!, title = $<HTMLInputElement>('song-title');
  const stage = $<HTMLSelectElement>('song-status'), mentions = $<HTMLInputElement>('mentions');
  title.value = song?.title || '';
  options(stage, statuses, song?.status || 'Idea');
  const info=()=>{
    const latest=song?.assets?.find(a=>a.kind==='Versions');
    const pending=stage.value==='Out' && song?.status==='Out' && latest && latest.id!==song.publishedBounce;
    $('replace-out').hidden=!pending||!!locked;
    $('publish-info').textContent=stage.value!=='Out'?'':!latest?'Out makes the title and credits public.':
      latest.id===song?.publishedBounce?'Public · '+latest.name:pending?'New bounce stays private until published.':'Save to publish '+latest.name+' with cover and credits.';
  };
  stage.onchange=info;
  info();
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
  if (song) materials(song);
  if (locked) {
    form.querySelector('fieldset')!.disabled = true;
    save.remove();
    error.textContent = 'You can upload files. Only credited or mentioned members can edit.';
    return;
  }
  if (!song) title.focus();
  form.onsubmit = async e => {
    e.preventDefault();
    const credits = Array.from($('credits').children, line => {
      const [name, role] = line.querySelectorAll('input');
      return { name: name.value, role: role.value };
    });
    const publishLatest=stage.value==='Out' && (song?.status!=='Out'||$<HTMLInputElement>('publish-latest').checked) ? song?.assets?.find(a=>a.kind==='Versions')?.id ?? null : undefined;
    const data = { publishLatest, title: title.value, status: stage.value, credits, mentions: mentions.value.split(/[\s,]+/).filter(Boolean) };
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

type Asset = {id:string; name:string; kind:string; notes:{id:string;seconds:number;text:string;by:string}[]};
function materials(song: Song) {
  const box = document.createElement('section'), url = api+'/'+song.id+'/assets';
  body.insertBefore(box,body.querySelector('form'));
  box.innerHTML = `<div id="take"></div><div id="drops">
    <label>＋ Bounce<input type="file" accept="audio/*" id="bounce"></label>
    <label>Drop files or browse<input type="file" multiple id="files"></label></div>
    <output aria-live="polite"></output><div id="attachments"></div>`;
  const output = box.querySelector('output')!, take = $('take'), files = $('attachments');
  const signal = session.signal;
  let busy = false, selected = '';
  async function change(task:()=>Promise<void>) {
    if (busy) return;
    busy = true;
    box.querySelectorAll('input,button').forEach(el=>el.setAttribute('disabled',''));
    output.textContent = 'Saving…';
    try { await task(); output.textContent = ''; }
    catch (e) { output.textContent = e instanceof Error ? e.message : 'Please retry.'; }
    finally { busy = false; box.querySelectorAll('input,button').forEach(el=>el.removeAttribute('disabled')); }
  }
  async function send(path:string, method:string, data?:BodyInit) {
    const res = await fetch(url+'?'+path,{method,body:data,signal});
    const result = await res.json();
    if (!res.ok) throw Error(result.error || 'Cannot save this change.');
    if (result.assets && box.isConnected && !signal.aborted) {
      if (method==='PUT' && path.includes('&bounce')) selected='';
      Object.assign(song,result);
      $('song-status').dispatchEvent(new Event('change'));
      render();
    }
  }
  function upload(list:File[], bounce=false) {
    void change(async()=>{
      for (const f of list) {
        if (!f.size) throw Error('Choose a nonempty file.');
        const chunkSize=8*1024*1024, chunks=Math.ceil(f.size/chunkSize), id=crypto.randomUUID();
        for(let i=0;i<chunks;i++){
          output.textContent = f.name+' · '+(i+1)+' / '+chunks;
          const params='upload='+id+'&name='+encodeURIComponent(f.name)+'&size='+f.size+'&chunkSize='+chunkSize+'&chunks='+chunks+'&chunk='+i;
          await send(params+(bounce?'&bounce':''),'PUT',f.slice(i*chunkSize,(i+1)*chunkSize));
        }
      }
    });
  }
  for(const input of box.querySelectorAll('input')) input.onchange=()=>{
    upload(Array.from(input.files || []),input.id==='bounce');
    input.value='';
  };
  const drop=$('drops');
  drop.ondragover=e=>e.preventDefault();
  drop.ondrop=e=>{e.preventDefault();upload(Array.from(e.dataTransfer?.files || []));};
  const clock=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  function button(parent:HTMLElement,text:string,run:()=>void){
    const b=document.createElement('button');
    b.textContent=text; b.onclick=run;parent.append(b);
  }
  function render(){
    const all=song.assets || [], versions=all.filter(a=>a.kind==='Versions');
    const active=versions.find(a=>a.id===selected)||versions[0];
    take.replaceChildren();files.replaceChildren();
    if(song.cover){
      const img=new Image();img.alt='Song cover';img.src=url+'?file='+song.cover;take.append(img);
    }
    if(active){
      const path='file='+active.id, src=url+'?'+path;
      const name=document.createElement('b');
      name.textContent='V'+(versions.length-versions.indexOf(active))+' · '+active.name;
      take.append(name);
      const listen=(at?:number)=>playSongs([entry(song,src)],0,at);
      button(take,'Play / Pause',()=>previewing(src)&&!media.paused?media.pause():listen());
      seekBar(take,src);
      let noteId = '';
      for(const n of active.notes) {
        const line = document.createElement('div');
        button(line,clock(n.seconds)+' · '+n.text+' — '+n.by,()=>listen(n.seconds));
        if(song.editable) button(line,'Edit',()=>{
          const [time,text]=take.querySelectorAll('input');
          time.value=clock(n.seconds); text.value=n.text; text.focus(); noteId=n.id;
          take.querySelector('form button')!.textContent='Save';
        });
        take.append(line);
      }
      if(song.editable){
        const notes=document.createElement('form');
        notes.innerHTML='<input aria-label="Time" placeholder="0:00" pattern="[0-9]+:[0-5][0-9]"><input required maxlength="1000" aria-label="Note" placeholder="Note at playhead"><button>Add</button>';
        const [at,text]=notes.querySelectorAll('input');
        notes.onsubmit=e=>{
          e.preventDefault();
          const [m,s]=at.value.split(':').map(Number);
          const seconds=at.value?m*60+s:previewing(src)?Math.floor(media.currentTime):0;
          void change(()=>send(path,'PATCH',JSON.stringify({noteId,seconds,text:text.value})));
        };
        take.append(notes);
      }
    }

    for(const kind of ['Versions','Stems','Sessions','Lyrics','Art']){
      const group=all.filter(a=>a.kind===kind);
      if(!group.length) continue;
      const d=document.createElement('details');
      d.innerHTML='<summary>'+kind+' · '+group.length+'</summary>';
      for(const a of group){
        const row=document.createElement('div'),path='file='+a.id;
        if(kind==='Versions') button(row,'V'+(group.length-group.indexOf(a))+' · '+a.name,()=>{selected=a.id;render()});
        else {
          const link=document.createElement('a');
          link.href=url+'?'+path+'&download';link.textContent=a.name;row.append(link);
        }
        if(song.editable){
          if(kind==='Art' && song.cover!==a.id) button(row,'Set cover',()=>change(()=>send(path,'PATCH','{}')));
          button(row,'Remove',()=>{if(confirm('Remove '+a.name+'?'))void change(()=>send(path,'DELETE'))});
        }
        d.append(row);
      }
      files.append(d);
    }
  }
  render();
}

type Album = {id:string;title:string;items:string[];cover:string;editable:boolean};
const albumsApi=api+'/albums';
let albums:Album[]=[];
const fileUrl=(s:Song,id:string)=>api+'/'+s.id+'/assets?file='+id;
function entry(s:Song, audio:string, station='Song Projects', art=s.cover && fileUrl(s,s.cover)){
  return {kind:'Song', title:s.title, audio, station, art, by:s.credits.map(c=>c.name).join(', ')};
}
function albumsList(){
  body.innerHTML='<button id="to-songs">‹ Songs</button><div class="song-heading"><h2>Albums</h2><button class="pill">New album</button></div><div id="song-list"></div>';
  $('to-songs').onclick=list;
  body.querySelector<HTMLButtonElement>('.pill')!.onclick=()=>albumPage();
  if(!albums.length) $('song-list').textContent='Add Mastered or Out songs and choose artwork from their files.';
  for(const a of albums){
    const row=document.createElement('button');
    row.textContent=a.title+' · '+a.items.length;
    row.onclick=()=>albumPage(a);
    $('song-list').append(row);
  }
}
function albumPage(album?:Album){
  const allowed=songs.filter(s=>['Mastered','Out'].includes(s.status));
  const items=(album?.items||[]).flatMap(id=>allowed.filter(s=>s.id===id));
  const editable=!album||album.editable;
  body.innerHTML=`<button id="back-albums">‹ Albums</button>
    <form id="album"><div class="song-heading"><img alt="Album cover" hidden>
    <input required maxlength="80" placeholder="Album title" aria-label="Album title"></div>
    <select aria-label="Choose cover"></select><div id="sequence"></div>
    <select aria-label="Add song"></select><p role="status"></p>
    <button type="button" id="play-all" class="pill">Play album</button>
    <button class="pill" type="submit">Save album</button></form>`;
  $('back-albums').onclick=albumsList;
  const form=$<HTMLFormElement>('album'), name=form.querySelector('input')!, img=form.querySelector('img')!;
  const [cover,add]=form.querySelectorAll('select'), error=form.querySelector('p')!;
  const save=form.querySelector<HTMLButtonElement>('[type=submit]')!;
  name.value=album?.title||'';
  name.readOnly=add.hidden=cover.hidden=save.hidden=!editable;
  let artwork=album?.cover||'';
  function render(){
    const arts=items.flatMap(s=>(s.assets||[]).filter(f=>f.kind==='Art').map(f=>({s,f})));
    const chosen=arts.find(x=>x.f.id===artwork)||arts[0];
    artwork=chosen?.f.id||'';
    cover.replaceChildren(new Option('Add artwork to a song first',''));
    for(const {s,f} of arts) cover.add(new Option(s.title+' · '+f.name,f.id));
    if(chosen) cover.options[0].remove();
    cover.value=artwork;
    img.hidden=!chosen;
    if(chosen) img.src=fileUrl(chosen.s,artwork);
    cover.onchange=()=>{artwork=cover.value;render()};
    add.replaceChildren(new Option('＋ Add a finished song',''));
    for(const s of allowed) if(!items.includes(s)) add.add(new Option(s.title,s.id));
    add.onchange=()=>{const s=allowed.find(x=>x.id===add.value);if(s) items.push(s);render()};
    error.textContent=!allowed.length?'Mark a song Mastered or Out first.':!chosen && items.length?'Upload artwork to an included song.':'';
    save.disabled=!chosen;
    const queue=items.flatMap(s=>{
      const bounce=s.assets?.find(f=>f.kind==='Versions');
      return bounce?[entry(s,fileUrl(s,bounce.id),name.value||'Album',chosen?img.src:undefined)]:[];
    });
    const start=$<HTMLButtonElement>('play-all');
    start.disabled=!queue.length;
    start.onclick=()=>playSongs(queue);
    $('sequence').replaceChildren();
    items.forEach((s,i)=>{
      const row=document.createElement('div');
      row.className='song-line';
      const index=queue.findIndex(t=>t.audio.startsWith(api+'/'+s.id+'/'));
      const control=(label:string,run:()=>void,disabled=false)=>{
        const b=document.createElement('button');
        b.type='button'; b.textContent=label; b.onclick=run; b.disabled=disabled; row.append(b);
        const action=label==='↑'?'Move up':label==='↓'?'Move down':label==='×'?'Remove':'';
        if(action) b.setAttribute('aria-label', action+' '+s.title);
      };
      control((i+1)+' · '+s.title+(index<0?' · No bounce':' ▶'),()=>playSongs(queue,index),index<0);
      if(editable){
        for(const d of [-1,1]) control(d<0?'↑':'↓',()=>{items.splice(i+d,0,...items.splice(i,1));render()},!items[i+d]);
        control('×',()=>{items.splice(i,1);render()});
      }
      $('sequence').append(row);
    });
  }
  render();
  const signal=session.signal;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!editable) return;
    save.disabled=true;
    try{
      const res=await fetch(albumsApi,{method:'POST',headers:{'Content-Type':'application/json'},signal,
        body:JSON.stringify({id:album?.id,title:name.value,items:items.map(s=>s.id),cover:artwork})});
      const result=await res.json();
      if(!res.ok || !Array.isArray(result)) throw Error(result.error||'Album unavailable');
      if(!signal.aborted){albums=result;albumsList()}
    }catch(e){save.disabled=false;error.textContent=String(e)}
  };
}

export async function releases(){
  session?.abort();
  dialog.showModal();
  session = new AbortController();
  const {signal} = session;
  body.innerHTML='<h2>Out now</h2><div id="song-list">Loading releases…</div>';
  const rows=$('song-list');
  try {
    const items=await published(signal);
    if(signal.aborted) return;
    rows.textContent=items.length?'':'No releases yet.';
    const queue=items.filter(t=>t.audio);
    for(const track of items){
      const row=document.createElement('button');
      row.innerHTML='<b></b><span></span><small></small>';
      row.children[0].textContent=track.title;
      row.children[1].textContent=track.audio?'▶ Play':'Out';
      row.children[2].textContent=track.by;
      if(track.art){
        const img=new Image();img.alt='';img.src=track.art;row.prepend(img);
      }
      row.disabled=!track.audio;
      row.onclick=()=>{playSongs(queue,queue.indexOf(track));dialog.close()};
      rows.append(row);
    }
  } catch { rows.textContent='Releases are unavailable right now.'; }
}
type Ref={space:string;path:string};
type Verse={canPick:boolean;id:string;title:string;by:string;picked:string|null;slots:{id:string;by:string;take:Ref|null}[]};
async function picks(){
  body.innerHTML='<button id="back-songs">‹ Songs</button><h2>Open Verse takes</h2><div id="picks">Loading…</div>';
  $('back-songs').onclick=list;
  const rows=$('picks'), signal=session.signal;
  try{
    const res=await fetch('/api/verses',{signal,cache:'no-store'});
    const {items}:{items:Verse[]}=await res.json();
    if(!res.ok || !Array.isArray(items)) throw Error();
    rows.replaceChildren();
    for(const v of items){
      if(v.picked) continue;
      for(const slot of v.slots){
        if(!slot.take) continue;
        const row=document.createElement('div');
        row.innerHTML='<b></b><small></small><button>Listen</button> <button>Pick take</button><output></output>';
        row.children[0].textContent=v.title;
        row.children[1].textContent=v.by+' · Verse by '+slot.by;
        const [listen,pick]=row.querySelectorAll('button');
        if(!v.canPick) pick.remove();
        const {space,path}=slot.take;
        const audio='/api/files/'+[space,...path.split('/')].map(encodeURIComponent).join('/');
        listen.onclick=()=>{
          if(previewing(audio)&&!media.paused){media.pause();listen.textContent='Listen';return}
          playSongs([{title:v.title,by:slot.by,station:'Open Verses',kind:'Take',audio}]);
          listen.textContent='Pause';
        };
        pick.onclick=async()=>{
          pick.disabled=true;
          try{
            const response=await fetch('/api/verses/'+encodeURIComponent(v.id),{method:'PATCH',signal,
              headers:{'Content-Type':'application/json'},body:JSON.stringify({promote:slot.id})});
            const result=await response.json();
            if(!response.ok) throw Error(result.error||'Could not pick this take.');
            const updated=await fetch(api,{signal,cache:'no-store'}).then(r=>r.json());
            if(signal.aborted || !rows.isConnected) return;
            if(!Array.isArray(updated)) throw Error('Picked. Reopen Songs to view.');
            songs=updated;
            const created=songs.find(s=>s.id===result.id);
            if(created) edit(created); else list();
          }catch(e){pick.disabled=false;row.querySelector('output')!.textContent=String(e)}
        };
        rows.append(row);
      }
    }
    if(!rows.childElementCount) rows.textContent='No takes waiting for a pick.';
  }catch{rows.textContent='Takes are unavailable right now.'}
}

type Post={id:string;title:string;by:string;bpm:string;key:string;beat:{path:string};picked:string|null;slots:{id:string;by:string;take:{path:string}}[]};
export function board(){
  session?.abort();
  dialog.showModal();
  dialog.setAttribute('aria-label','Open Verses');
  session=new AbortController();
  const {signal}=session, api='/api/verses/board';
  body.innerHTML=`<div class="song-heading"><h2>Open Verses</h2><button class="pill">+ Post</button></div>
    <small>Share a beat or hook. Hop on with your own verse.</small>
    <output role="status"></output><div id="board"></div>`;
  const rows=$('board'), notice=body.querySelector('output')!;
  body.querySelector('button')!.onclick=()=>compose();
  async function request(path:string,init:RequestInit={}){
    const res=await fetch(path,{...init,cache:'no-store',signal});
    if(!res.ok) throw Error((await res.text()).slice(0,140)||'Request failed.');
    if(!res.headers.get('content-type')?.includes('application/json')) throw Error('Board unavailable.');
    return res.json();
  }
  function compose(post?:Post){
    body.querySelector('form')?.remove();
    const form=document.createElement('form');
    form.innerHTML=`<b></b><label>Your name<input required maxlength="80" name="by"></label>
      ${post?'':'<label>Title<input required name="title" maxlength="80"></label><div class="song-line"><label>BPM (optional)<input name="bpm" inputmode="decimal" maxlength="5"></label><label>Key (optional)<input name="key" maxlength="20"></label></div>'}
      <label>Audio<input required type="file" accept=".mp3,.wav,.flac,.m4a,.aac"></label>
      <small>Public upload · MP3, WAV, FLAC, M4A or AAC · 25 MB max · 5 per hour</small>
      <button class="pill">Upload</button> <button type="button">Cancel</button><output role="alert"></output>`;
    form.querySelector('b')!.textContent=post?'Hop on · '+post.title:'New beat or hook';
    const [send,cancel]=form.querySelectorAll('button'), status=form.querySelector('output')!;
    cancel.onclick=()=>form.remove();
    form.onsubmit=async e=>{
      e.preventDefault();
      const file=form.querySelector<HTMLInputElement>('[type=file]')!.files![0];
      if(!file.size||file.size>25000000){status.textContent='Choose audio up to 25 MB.';return}
      const data={...Object.fromEntries(new FormData(form)),ext:file.name.slice(file.name.lastIndexOf('.')).toLowerCase()};
      send.disabled=cancel.disabled=true;
      status.textContent='Uploading…';
      try{
        await request(api+(post?'/'+post.id:''),{method:'POST',headers:{'X-Verse':encodeURIComponent(JSON.stringify(data))},body:file});
        form.remove();
        await refresh(post?'Take posted.':'Beat or hook posted.');
      }catch(e){status.textContent=String(e);send.disabled=cancel.disabled=false}
    };
    notice.before(form);
    form.querySelector('input')!.focus();
  }
  async function refresh(message=''){
    notice.textContent='Loading…';
    try{
      const {items}:{items:Post[]}=await request(api);
      rows.replaceChildren();
      notice.textContent=message;
      if(!items.length) rows.textContent='No posts yet. Be the first to share a beat.';
      for(const p of items){
        const card=document.createElement('section'), path=api+'/'+p.id;
        card.innerHTML='<h3></h3><small></small><div class="song-heading"></div>';
        card.querySelector('h3')!.textContent=p.title;
        card.querySelector('small')!.textContent=[p.by,p.bpm&&p.bpm+' BPM',p.key,p.picked?'Picked':'Open'].filter(Boolean).join(' · ');
        const actions=card.querySelector('div')!;
        function button(parent:Element,label:string,click:()=>void){
          const b=document.createElement('button');b.textContent=label;b.onclick=click;parent.append(b);return b;
        }
        function listen(parent:Element,file:string,by:string){
          const audio=path+'/'+file;
          const b=button(parent,'▶ Play',()=>{
            if(previewing(audio)&&!media.paused) media.pause();
            else playSongs([{title:p.title,by,station:'Open Verses',kind:'Verse',audio}]);
          });
          b.dataset.audio=audio;
        }
        async function change(slot?:string){
          if(!slot&&!confirm('Remove this post and its takes from Open Verses?')) return;
          try{
            await request(path,slot?{method:'PATCH',body:JSON.stringify({promote:slot})}:{method:'DELETE'});
            await refresh(slot?'Picked · Find the new Idea in Song Projects.':'Post removed.');
          }catch(e){notice.textContent=String(e)}
          notice.scrollIntoView({block:'nearest'});
        }
        listen(actions,p.beat.path,p.by);
        if(!p.picked) button(actions,'Hop on',()=>compose(p));
        if(member) button(actions,'Remove',()=>change());
        for(const s of p.slots){
          const line=document.createElement('div');line.className='song-heading';
          line.append('Verse · '+s.by+(p.picked===s.id?' ✓':''));
          listen(line,s.take.path,s.by);
          if(member&&!p.picked) button(line,'Pick take',()=>change(s.id));
          card.append(line);
        }
        rows.append(card);
      }
      sync();
    }catch(e){notice.textContent=String(e)}
  }
  function sync(){
    for(const b of rows.querySelectorAll<HTMLButtonElement>('[data-audio]'))
      b.textContent=previewing(b.dataset.audio!)&&!media.paused?'Ⅱ Pause':'▶ Play';
  }
  for(const event of ['play','pause','ended','playing']) media.addEventListener(event,sync,{signal});
  void refresh();
}
