'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const live=$('#ann'), screen=$('#screen'), lease=$('meta[name="exhibit-not-after"]');
const archived=document.body.dataset.edition==='archive';
const deadline=lease?Number(lease.content):0;
const narrow=matchMedia('(max-width:760px)'), steps=['Finding','Reversal','Withheld'];
let stage=0,present=false,savedScroll=0,timer=null,closed=false;
const clone=id=>document.getElementById(id).content.cloneNode(true);
const say=t=>{live.textContent=t;};
function boundary(){
 if(!archived)return true;
 if(!closed&&Number.isSafeInteger(deadline)&&deadline>Date.now())return true;
 if(!closed){
  closed=true;clearTimeout(timer);
  all('template').forEach(t=>t.remove());all('#screen,#exhibit-footer,#stagebar,.cta-row,#present').forEach(e=>e.remove());
  document.body.dataset.stage='closed';document.body.classList.remove('presenting');
  const panel=document.createElement('section'), title=document.createElement('h1'), link=document.createElement('a');
  panel.className='preview-boundary';title.textContent='Archived exhibit unavailable';link.href='/fixture/';link.textContent='Open the separate synthetic demonstration';
  panel.append(title,link);$('main').append(panel);live.textContent='';
 }
 return false;
}
function arm(){
 if(!boundary()||!archived)return;
 clearTimeout(timer);timer=setTimeout(arm,Math.min(1000,deadline-Date.now()));
}
addEventListener('pageshow',arm);document.addEventListener('visibilitychange',arm);addEventListener('focus',arm);
function order(){
 const pane=$('.reversal');if(!pane)return;
 const control=pane.querySelector('.sensitivity');
 if(narrow.matches)pane.prepend(control);else pane.append(control);
}
function omission(choice,announce=false){
 if(!boundary())return;
 all('[data-omit]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.omit===choice)));
 const dst=$('#derived');dst.classList.remove('sensitivity-in');dst.replaceChildren(clone('omit-'+choice));
 $('#resultmeaning').replaceChildren();$('#marker-details').replaceChildren();all('.diamond').forEach(d=>d.remove());
 if(choice!=='all'){
  $('#resultmeaning').append(clone('meaning-'+choice));$('#marker-details').append(clone('marks-'+choice));
  clone('diamonds-'+choice).querySelectorAll('.diamond').forEach(d=>$('#timeline [data-slot="'+d.dataset.at+'"]').append(d));
 }
 void dst.offsetWidth;dst.classList.add('sensitivity-in');
 if(announce)say(dst.innerText+' '+$('#resultmeaning').innerText+' Original verdict is unchanged.');
}
function buttonCopy(){
 $('#next').textContent=stage===2?(present?'Exit presentation':'Back to finding'):(steps[stage+1]+' →');
}
function show(n,focus=true){
 if(!boundary()||n<0||n>2)return;
 stage=n;screen.className='';screen.replaceChildren(clone('scene-'+n));void screen.offsetWidth;screen.className='enter';
 document.body.dataset.stage=String(n);
 all('[data-go]').forEach(b=>Number(b.dataset.go)===n?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
 $('#stagebar').dataset.present='Presentation / 0'+(n+1)+' of 03';
 $('#steps').textContent='0'+(n+1)+' / 03';$('#prev').disabled=n===0;buttonCopy();
 if(n===1){order();omission('all');}
 if(focus){window.scrollTo(0,0);$('#heading').focus({preventScroll:true});}
}
function activateMinute(b){
 const {lane,minute}=b.dataset, note=b.getAttribute('aria-label');
 if(lane==='r'){$('#timeline').dataset.pos=minute;$('#rdetail').textContent=note;}
 else $('#pdetail'+lane).textContent=note;
 all('[data-lane="'+lane+'"]').forEach(q=>{q.tabIndex=q===b?0:-1;q.setAttribute('aria-pressed',String(q===b));});
 say(note);
}
function presentation(next){
 if(!boundary())return;
 if(next)savedScroll=scrollY;
 present=next;document.body.classList.toggle('presenting',present);
 $('#present').textContent=next?'Exit presentation':'Present ↗';
 $('#present').setAttribute('aria-pressed',String(next));buttonCopy();
 if(next){window.scrollTo(0,0);$('#heading').focus({preventScroll:true});}
 else{window.scrollTo(0,savedScroll);$('#present').focus({preventScroll:true});}
}
document.addEventListener('click',ev=>{
 if(!boundary())return;
 const b=ev.target.closest('button');if(!b)return;
 if('go' in b.dataset)return show(Number(b.dataset.go));
 if('minute' in b.dataset)return activateMinute(b);
 if('omit' in b.dataset)return omission(b.dataset.omit,true);
 if(b.id==='present')return presentation(!present);
 if(b.id==='prev')return show(stage-1);
 if(b.id==='next')return stage<2?show(stage+1):present?presentation(false):show(0);
});
document.addEventListener('keydown',ev=>{
 if(!boundary())return;
 if(ev.key==='Escape'&&present){ev.preventDefault();return presentation(false);}
 const b=ev.target.closest('button[data-minute]');
 if(b&&['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)){
  ev.preventDefault();const i=Number(b.dataset.minute), n=ev.key==='Home'?0:ev.key==='End'?4:Math.max(0,Math.min(4,i+(ev.key==='ArrowRight'?1:-1)));
  const move=$('[data-lane="'+b.dataset.lane+'"][data-minute="'+n+'"]');move.focus();return activateMinute(move);
 }
 if(present&&(ev.target===document.body||ev.target===$('#heading'))&&['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();show(stage+(ev.key==='ArrowRight'?1:-1));}
});
narrow.addEventListener('change',order);
if(boundary()){show(0,false);arm();}
