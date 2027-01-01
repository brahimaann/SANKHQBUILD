import { pause, playing } from '../player';

type Space = { id: string; name: string; online: boolean };
type Entry = { name: string; isDir: boolean; size: number; offline?: boolean };
type Folder = { entries: Entry[]; rights: string; combined?: boolean; lockedBy?: { user: string } };

function size(bytes: number) {
  const unit = bytes ? Math.min(4, Math.floor(Math.log(bytes) / Math.log(1024))) : 0;
  return +(bytes / 1024 ** unit).toFixed(1) + ' ' + ['B','KB','MB','GB','TB'][unit];
}

export function files(body: HTMLElement, signal: AbortSignal, back: ()=>void) {
  body.innerHTML = `<div id="team-files">
    <div class="song-heading"><button id="to-projects">‹ Projects</button><h2>Files</h2><button class="pill" hidden>Upload</button></div>
    <input type="file" multiple hidden aria-label="Upload files">
    <nav aria-label="Folder path"></nav><output role="status"></output>
    <div id="file-list"></div></div>`;
  const root = body.firstElementChild as HTMLElement;
  root.querySelector<HTMLButtonElement>('#to-projects')!.onclick=()=>{if(!busy){stop();back()}};
  const upload = root.querySelector<HTMLButtonElement>('.pill')!, picker = root.querySelector('input')!;
  const trail = root.querySelector('nav')!, status = root.querySelector('output')!, list = root.querySelector<HTMLDivElement>('#file-list')!;
  let space: Space | undefined, path: string[] = [], busy = false, view = 0;
  const url = (...extra: string[]) => '/api/files/' + encodeURIComponent(space!.id) + '/' +
    [...path,...extra].map(encodeURIComponent).join('/');
  async function request(src: string, data?: Blob) {
    const res = await fetch(src,{signal,cache:'no-store',method:data?'PUT':'GET',body:data});
    if (!res.ok) throw Error(res.status===401?'Sign in again to open Files.':(await res.text()).slice(0,150) || 'Drive unavailable.');
    return res.json();
  }
  function stop() {
    const media = list.querySelector<HTMLMediaElement>('audio,video');
    if (media) { media.pause(); media.removeAttribute('src'); media.load(); }
  }
  signal.addEventListener('abort',stop,{once:true});
  function crumb(name: string, depth: number) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => {
      if (busy) return;
      if (depth < 0) space = undefined;
      path = path.slice(0,Math.max(0,depth));
      void browse();
    };
    trail.append(b);
  }
  function row(name: string, label: string, folder: boolean, open: () => void, offline=false) {
    const b = document.createElement('button');
    b.innerHTML = '<span></span><b></b><small></small>';
    b.children[0].textContent = folder ? '▰' : name.split('.').pop()!.slice(0,4).toUpperCase();
    b.children[1].textContent = name;
    b.children[2].textContent = offline ? 'Offline' : label;
    b.disabled = offline;
    b.onclick = open;
    list.append(b);
  }
  async function browse(message='') {
    const token = ++view;
    stop();
    list.replaceChildren();
    trail.replaceChildren();
    crumb('Team',-1);
    if (space) crumb(space.name,0);
    path.forEach((part,i)=>crumb(part,i+1));
    upload.hidden = true;
    status.textContent = 'Loading…';
    try {
      if (!space) {
        const {spaces}: {spaces:Space[]} = await request('/api/me');
        if (token!==view || signal.aborted) return;
        for (const s of spaces) if (s.id!=='me')
          row(s.name,'Open ›',true,()=>{ space=s; void browse(); },!s.online);
        status.textContent = list.childElementCount?'Team folders':'No team folders available.';
        return;
      }
      const folder: Folder = await request(url()+'?list');
      if (token!==view || signal.aborted) return;
      upload.hidden = !!folder.combined || !!folder.lockedBy || !['upload','edit'].includes(folder.rights);
      const hint = folder.lockedBy ? 'Locked by '+folder.lockedBy.user : folder.combined ? 'Choose a folder' :
        upload.hidden ? 'View only' : message;
      status.textContent = [hint,!folder.entries.length?'Empty folder':''].filter(Boolean).join(' · ');
      for (const e of folder.entries.sort((a,b)=>Number(b.isDir)-Number(a.isDir)||a.name.localeCompare(b.name)))
        row(e.name,e.isDir?'Open ›':size(e.size),e.isDir,()=>{
          if (e.isDir) { path.push(e.name); void browse(); }
          else preview(e);
        },e.offline);
    } catch (e) { if(token===view) status.textContent=String(e); }
  }

  function preview({name,size:bytes}: Entry) {
    upload.hidden = true;
    list.innerHTML = '<section><div class="song-heading"><button>‹ Back</button><a download>Download ↓</a></div><b></b></section>';
    const panel = list.querySelector('section')!, src = url(name);
    panel.querySelector('button')!.onclick = ()=>void browse();
    const download=panel.querySelector('a')!;
    download.href=src+'?download'; download.download=name;
    panel.querySelector('b')!.textContent = name;
    status.textContent = size(bytes);
    const kind = /\.(png|jpe?g|gif|webp|avif|heic|tiff?|bmp)$/i.test(name)?'img':
      /\.(mp3|wav|flac|aiff?|m4a|aac|ogg)$/i.test(name)?'audio':
      /\.(webm|mp4|mov|m4v)$/i.test(name)?'video':/\.pdf$/i.test(name)?'iframe':null;
    if (!kind) { status.textContent+=' · Download to open this file.'; return; }
    const el = document.createElement(kind);
    el.title = name;
    if (el instanceof HTMLMediaElement) {
      el.controls = true;
      el.preload = 'metadata';
      el.onplay = ()=>{ if(playing()) pause(); };
      if (el instanceof HTMLVideoElement) el.playsInline = true;
    }
    if (el instanceof HTMLImageElement) el.alt = name;
    el.onerror = ()=>{ if(panel.isConnected) status.textContent='Preview unavailable. Download the original to open it.'; };
    el.src = src + (/\.(heic|tiff?|bmp)$/i.test(name)?'?preview=1600':/\.(aiff?|mov|m4v)$/i.test(name)?'?preview':'');
    panel.append(el);
    panel.querySelector('button')!.focus();
  }

  upload.onclick = ()=>picker.click();
  picker.onchange = async ()=>{
    const selected = Array.from(picker.files || []);
    picker.value = '';
    if (!selected.length || busy) return;
    busy = true;
    list.inert = trail.inert = upload.disabled = true;
    const saved: string[] = [];
    let error = '';
    try {
      for (const file of selected) {
        const chunkSize = 8*1024*1024, chunks = Math.max(1,Math.ceil(file.size/chunkSize));
        const upload = crypto.randomUUID();
        for (let chunk=0; chunk<chunks; chunk++) {
          status.textContent = 'Uploading '+file.name+' · '+(chunk+1)+' / '+chunks;
          const query = new URLSearchParams({upload,chunk:String(chunk),chunks:String(chunks),size:String(file.size),chunkSize:String(chunkSize)});
          const result = await request(url(file.name)+'?'+query,file.slice(chunk*chunkSize,(chunk+1)*chunkSize));
          if (chunk===chunks-1) saved.push(result.name || file.name);
        }
      }
    } catch (e) { error=String(e); }
    busy = false;
    list.inert = trail.inert = upload.disabled = false;
    if (!signal.aborted) await browse([saved.length?'Uploaded '+saved.join(', '):'',error].filter(Boolean).join(' · '));
  };
  void browse();
}
