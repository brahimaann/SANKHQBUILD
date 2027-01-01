import { member, admin } from '../account';
import { $ } from '../dom';

type Draft = {
  id:string; title:string; author:string; body:string; preface?:string; image?:string;
  owner:string; submitted?:string; published?:string; updated?:string;
};
const dialog = $<HTMLDialogElement>('write'), page = $('drafts');
let session:AbortController, dirty=false, busy=false;

function leave() {
  return !busy && (!dirty || confirm('Discard unsaved changes?'));
}
$('write-close').onclick=()=>{if(leave()) dialog.close()};
dialog.oncancel=e=>{if(!leave()) e.preventDefault()};
dialog.onclose=()=>{
  if(dialog.open) return;
  session.abort();
  page.replaceChildren();
};
addEventListener('membership',()=>dialog.close());

export function write(){
  if(!member) return $('account').click();
  session?.abort();
  session=new AbortController();
  const {signal}=session;
  dialog.showModal();
  async function request(path:string,data?:object){
    const res=await fetch('/api/blog/'+path,{
      signal,cache:'no-store',method:!data?'GET':path==='posts'?'POST':'PATCH',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    });
    if(!res.ok) throw Error((await res.text()).slice(0,160)||'Request failed.');
    const result=await res.json();
    signal.throwIfAborted();
    return result;
  }
  async function drafts():Promise<Draft[]>{
    return admin?(await request('admin')).posts:await request('mine');
  }
  function button(parent:Element,label:string,click:()=>void){
    const b=document.createElement('button');
    b.type='button'; b.textContent=label; b.onclick=click;
    parent.append(b);
    return b;
  }
  async function list(message=''){
    busy=dirty=false;
    page.innerHTML='<div class="write-bar"><h2>Writing</h2></div><output role="status"></output>';
    dialog.scrollTop=0;
    const bar=page.firstElementChild!, note=page.querySelector('output')!;
    note.textContent='Loading drafts…';
    try{
      const items=(await drafts()).filter(p=>!p.published);
      note.textContent=message;
      button(bar,'New draft',()=>edit()).className='primary';
      function group(title:string,entries:Draft[],review=false){
        const heading=document.createElement('h3');
        heading.textContent=title;page.append(heading);
        if(!entries.length) page.append(review?'Nothing waiting for review.':'No drafts yet.');
        for(const p of entries){
          const b=button(page,p.title,()=>edit(p,review));
          b.className='draft-row';
          const detail=document.createElement('small');
          detail.textContent=p.author+(p.submitted?' · Submitted':' · Draft');
          b.append(detail);
        }
      }
      if(admin) group('For review',items.filter(p=>p.submitted&&p.owner!==member),true);
      group('My drafts',items.filter(p=>p.owner===member));
    }catch(e){if(!signal.aborted){note.textContent=[message,String(e)].join(' ');button(bar,'Retry',()=>list(message))}}
  }

  function edit(draft?:Draft,review=false){
    dirty=false;
    page.replaceChildren();
    const bar=document.createElement('div');
    bar.className='write-bar';
    button(bar,'‹ Drafts',()=>{if(leave()) void list()});
    bar.append(review?'Review':draft?.submitted?'Submitted':'Draft');
    const form=document.createElement('form');
    form.innerHTML=`<fieldset>
      <label>Title<input name="title" maxlength="200" required></label>
      <label>Byline<input name="author" maxlength="80" required></label>
      <label>Excerpt (optional)<textarea name="preface" rows="2" maxlength="300"></textarea></label>
      <label>Post<textarea name="body" rows="7" maxlength="100000"></textarea></label>
      <small>Line breaks are preserved. Start a heading with ### and a space.</small>
      <div class="write-bar"></div></fieldset><output role="status"></output>`;
    page.append(bar,form);
    const fields=form.querySelector('fieldset')!, actions=form.querySelector('div')!, note=form.querySelector('output')!;
    for(const input of form.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('input,textarea')){
      const key=input.name as 'title'|'author'|'preface'|'body';
      input.value=draft?.[key]??(key==='author'?member:'');

    }
    if(review && draft){
      const title=document.createElement('h2'), byline=document.createElement('small');
      const intro=document.createElement('strong'), text=document.createElement('p');
      title.textContent=draft.title;
      byline.textContent='By '+draft.author+' · Submitted by '+draft.owner;
      intro.textContent=draft.preface||'';
      text.textContent=draft.body;
      fields.replaceChildren(title,byline,intro,text,actions);
    }
    if(draft?.image){
      const img=new Image();img.alt='Cover';img.src=draft.image;fields.prepend(img);
    }
    form.oninput=()=>{dirty=true;note.textContent='Unsaved changes'};
    form.onsubmit=e=>e.preventDefault();
    if(!review) button(actions,'Save draft',()=>save(false));
    if(admin || !draft?.submitted)
      button(actions,admin?'Publish':'Send to editors',()=>save(true)).className='primary';
    if(draft?.submitted&&!review) note.textContent='Editors can see your saved changes.';
    dialog.scrollTop=0;
    if(!draft) form.querySelector('input')!.focus();
    async function save(send:boolean){
      if(busy||!form.reportValidity()) return;
      const data=review?draft!:Object.fromEntries(new FormData(form)) as Record<string,string>;
      if(!data.title.trim()||!data.author.trim()||(send&&!data.body.trim())){
        note.textContent='Enter a title and byline. Include the post before sending.';return;
      }
      if(send&&admin&&!confirm('Publish “'+data.title.trim()+'” publicly in CITIES?')) return;
      busy=fields.disabled=true;
      note.textContent='Saving…';
      try{
        if(draft&&send&&admin){
          const latest=(await drafts()).find(p=>p.id===draft!.id);
          if(!latest||latest.published||latest.updated!==draft.updated)
            throw Error('This post changed. Reopen it from Drafts to review the latest version.');
        }
        if(!review){
          draft=await request(draft?'posts/'+encodeURIComponent(draft.id):'posts',data);
          dirty=false;
        }
        if(send){
          const result=await request('posts/'+encodeURIComponent(draft!.id),admin?{published:true}:{submitted:true});
          if(admin?!result.published:!result.submitted) throw Error('Draft saved. Check your publishing permissions.');
        }
        await list(!send?'Draft saved.':admin?'Published in CITIES.':'Sent to editors.');
      }catch(e){
        if(!signal.aborted){busy=fields.disabled=false;note.textContent=String(e)}
      }
    }
  }
  void list();
}