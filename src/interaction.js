'use strict';
const box=document.getElementById('work'), controls=document.getElementById('nav-controls'), announce=document.getElementById('announcer');
const initial='finding', state={route:initial,stageFrom:'finding',reportFrom:'finding',positions:new Map(),opener:new Map()};
history.scrollRestoration='manual';
const screen=id=>document.getElementById('view-'+id);
const isStage=id=>/^stage[0-3]$/.test(id);
const first=(q)=>box.querySelector(q);
const listen=(node,event,fn)=>node.addEventListener(event,fn);
const srv=route=>screen(route)?route:initial;
const getRoute=()=>srv(location.hash.slice(1));
function changeMinute(root,n,focus=false) {
  const buttons=[...root.querySelectorAll('[data-minute]')],target=buttons[n];
  if(!target)return;
  for(const item of buttons){const on=item===target;item.tabIndex=on?0:-1;item.setAttribute('aria-pressed',String(on));}
  root.querySelector('[data-minute-detail]').replaceChildren(root.querySelector('template[data-detail="'+n+'"]').content.cloneNode(true));
  if(focus)target.focus();
}
function changeOmission(root,key){
  const template=root.querySelector('template[data-scenario="'+key+'"]');
  if(!template)return;
  for(const item of root.querySelectorAll('[data-omit]'))item.setAttribute('aria-pressed',String(item.dataset.omit===key));
  root.querySelector('[data-scenario-slot]').replaceChildren(template.content.cloneNode(true));
  const marks=template.dataset.positions.split(',').filter(Boolean);
  for(const m of root.querySelectorAll('[data-marker]'))m.toggleAttribute('hidden',!marks.includes(m.dataset.marker));
}
function link(id,copy,label){
  const b=document.createElement('button');b.type='button';b.textContent=copy;b.dataset.route=id;
  if(label)b.className=label;
  return b;
}
function setupNav(id){
  controls.replaceChildren();
  const nav=document.createElement('nav');nav.className='mode-nav';nav.setAttribute('aria-label','Page controls');
  if(isStage(id)){
    const i=Number(id.slice(-1));
    const prev=link('stage'+Math.max(i-1,0),'Previous');prev.disabled=i===0;
    const next=link('stage'+Math.min(i+1,3),'Next','primary');next.disabled=i===3;
    const label=document.createElement('span');label.textContent='Step '+(i+1)+' of 4';
    nav.append(link(state.stageFrom,'Exit presentation','return'),prev,label,next);
  }else if(id==='report')nav.append(link(state.reportFrom,'Close citation','return'));
  else if(id!=='finding')nav.append(link('finding','Back to finding','return'));
  controls.append(nav);
}
function render(id,{restore=false,focus=true}={}){
  state.route=id;
  box.replaceChildren(screen(id).content.cloneNode(true));
  document.body.classList.toggle('presenting',isStage(id));
  document.body.dataset.view=id;
  const root=first('[data-inspector]');
  if(root){changeMinute(root,Number(root.dataset.defaultMinute));changeOmission(root,'all');}
  setupNav(id);
  const remembered=restore&&state.opener.get(id);
  const target=remembered?[...document.querySelectorAll('[data-route]')].find(e=>e.dataset.route===remembered&&e.getBoundingClientRect().height):null;
  if(focus)(target??first('h1'))?.focus({preventScroll:true});
  scrollTo(0,restore?(state.positions.get(id)??0):0);
  announce.textContent=first('h1')?.textContent??'Evidence view changed';
}
function go(id,trigger=null,restore=false){
  id=srv(id);
  if(id===state.route)return;
  state.positions.set(state.route,scrollY);
  if(trigger)state.opener.set(state.route,id);
  if(id==='stage0'&&!isStage(state.route)){state.stageFrom=state.route;}
  if(id==='report'){state.reportFrom=state.route;}
  history.pushState(null,'','#'+id);
  render(id,{restore});
}
listen(document,'click',async e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.route){go(b.dataset.route,b,b.classList.contains('return'));return;}
  const root=b.closest('[data-inspector]');
  if(root&&b.dataset.minute!==undefined){changeMinute(root,Number(b.dataset.minute),true);return;}
  if(root&&b.dataset.omit){changeOmission(root,b.dataset.omit);return;}
  if(b.dataset.copy){
    try{await navigator.clipboard.writeText(b.dataset.copy);announce.textContent='Exact address copied.';}
    catch{const range=document.createRange();range.selectNodeContents(b.previousElementSibling);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);announce.textContent='Exact address selected. Use your copy shortcut.';}
  }
});
listen(document,'keydown',e=>{
  if(e.key==='Escape'){
    if(state.route==='report'){e.preventDefault();go(state.reportFrom,null,true);}
    else if(isStage(state.route)){e.preventDefault();go(state.stageFrom,null,true);}
    return;
  }
  const target=e.target.closest('[data-minute]');
  if(!target)return;
  const i=Number(target.dataset.minute);
  const to={Home:0,End:4,ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(4,i+1)}[e.key];
  if(to!==undefined){e.preventDefault();changeMinute(target.closest('[data-inspector]'),to,true);}
});
listen(window,'popstate',()=>render(getRoute(),{restore:true}));
render(getRoute(),{focus:false});
