import { $ } from '../dom';

type Post = { id:string; title:string; author:string; date:string; image?:string; external?:string; excerpt:string; body?:string };
const dialog = $<HTMLDialogElement>('cities');
const feed = $('journal'), reader = $('article'), back = $<HTMLButtonElement>('city-back');
let posts: Post[] = [], author = '', scroll = 0, ticket = 0;
const hash = (id='') => '#cities'+(id?'/'+encodeURIComponent(id):'');
function node<K extends keyof HTMLElementTagNameMap>(tag:K, text='') {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function cover(p:Post) {
  const art=node('div',p.title.slice(0,1));
  art.className='city-art';
  art.setAttribute('aria-hidden','true');
  art.style.setProperty('--h',String([...p.title].reduce((n,c)=>n+c.charCodeAt(0),0)%360));
  if (p.image && /^(https:\/\/|\/(?!\/))/.test(p.image)) {
    const img=node('img');
    img.alt='';
    img.onerror=()=>img.remove();
    img.src=p.image;
    art.append(img);
  }
  return art;
}
function byline(p:Post) {
  const date=new Date(p.date);
  return node('small',[p.author,isNaN(+date)?'':date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})].filter(Boolean).join(' · '));
}
function showFeed(writers=false) {
  feed.replaceChildren();
  dialog.scrollTop=0;
  if (!posts.length) { feed.append(node('p','No posts yet')); return; }
  const names=[...new Set(posts.map(p=>p.author).filter(Boolean))];
  const label=(s:string)=>s.replace(/^[^\p{L}\p{N}]+/u,'')||s;
  if(names.length>1) names.splice(1,names.length-1,...names.slice(1).sort((a,b)=>label(a).localeCompare(label(b))));
  const nav=node('nav');
  nav.className=writers?'writers':'chips';
  nav.setAttribute('aria-label','Writers');
  if(writers) feed.append(node('h2','Writers'));
  feed.append(nav);
  for(const name of writers?names:['',...names]){
    const b=node('button',label(name)||'All');
    if(writers) b.append(node('span','→'));
    else b.setAttribute('aria-pressed',String(author===name));
    b.onclick=()=>{author=name; showFeed();};
    nav.append(b);
  }
  if(writers) return;
  const grid=node('div');
  grid.className='city-grid';
  for(const p of posts.filter(p=>!author||p.author===author)){
    const card=node('button'), info=node('div');
    info.append(node('h2',p.title),byline(p),node('p',p.excerpt));
    card.append(cover(p),info);
    card.onclick=()=>{
      history.pushState({fromFeed:true},'',hash(p.id));
      void read(p.id);
    };
    grid.append(card);
  }
  feed.append(grid);
}
async function get(path='') {
  const res=await fetch('/api/blog'+path,{cache:'no-store'});
  if(!res.ok) throw Error();
  return res.json();
}
async function read(id:string) {
  const current=++ticket;
  if(!feed.hidden) scroll=dialog.scrollTop;
  feed.hidden=true;
  reader.hidden=back.hidden=false;
  reader.replaceChildren(node('p','Loading…'));
  dialog.scrollTop=0;
  back.focus({preventScroll:true});
  try {
    const item=posts.find(p=>p.id===id);
    const p:Post=item?.external?item:await get('/post/'+encodeURIComponent(id));
    if(ticket!==current) return;
    const share=node('button','Share');
    share.onclick=async()=>{
      const url=location.origin+'/console/'+hash(id);
      try { await navigator.clipboard.writeText(url); share.textContent='Link copied'; }
      catch { window.prompt('Copy link',url); }
    };
    reader.replaceChildren(cover(p),node('h1',p.title),byline(p),share);
    if(p.external){
      reader.append(node('p',p.excerpt));
      if(/^https:\/\//i.test(p.external)){
        const link=node('a','Read the full post on Substack');
        link.href=p.external; link.target='_blank'; link.rel='noopener noreferrer';
        reader.append(link);
      }
    } else {
      for(const block of (p.body||'').replace(/\r/g,'').split(/\n\s*\n|\n(?=### )/)){
        const [first,...lines]=block.split('\n');
        if(first.startsWith('### ')) reader.append(node('h3',first.slice(4)));
        else lines.unshift(first);
        if(lines.length) reader.append(node('p',lines.join('\n')));
      }
    }
  } catch { if(ticket===current) reader.replaceChildren(node('p','This post is unavailable.')); }
}
function restore(){
  ++ticket;
  reader.hidden=back.hidden=true;
  feed.hidden=false;
  dialog.scrollTop=scroll;
}
export async function cities(writers=false){
  if(!dialog.open) dialog.showModal();
  if(!location.hash.startsWith('#cities')) history.replaceState(null,'',hash());
  author=''; scroll=0;
  restore();
  const current=ticket;
  feed.replaceChildren(node('p','Loading…'));
  try {
    const data=await get();
    if(ticket!==current) return;
    posts=data.posts.sort((a:Post,b:Post)=>b.date.localeCompare(a.date));
    showFeed(writers);
    if(location.hash.startsWith('#cities/')) await read(decodeURIComponent(location.hash.slice(8)));
  } catch { if(ticket===current) feed.replaceChildren(node('p','Couldn’t load CITIES. Please reopen to retry.')); }
}
back.onclick=()=>{
  if(history.state?.fromFeed) history.back();
  else {history.replaceState(null,'',hash());restore();}
};
$('city-close').onclick=()=>dialog.close();
dialog.oncancel=e=>{if(!reader.hidden){e.preventDefault();back.click();}};
dialog.onclose=()=>{
  if(dialog.open) return;
  ++ticket;
  if(location.hash.startsWith('#cities')) history.replaceState(null,'',location.pathname+location.search);
};
addEventListener('hashchange',()=>{
  if(!/^#cities(\/|$)/.test(location.hash)) return dialog.close();
  if(!dialog.open) return void cities();
  if(location.hash===hash()) restore();
  else void read(decodeURIComponent(location.hash.slice(8)));
});
