'use strict';
const stopAt=Number(document.querySelector('meta[name="exhibit-not-after"]').content);
let ended=false,timer;
function check(){
 if(ended)return;
 const main=document.querySelector('main');
 clearTimeout(timer);
 if(Number.isSafeInteger(stopAt)&&stopAt>Date.now()){main.hidden=false;timer=setTimeout(check,Math.min(1000,stopAt-Date.now()));return;}
 ended=true;
 const h=document.createElement('h1'),u=document.createElement('a');
 h.textContent='Archived citation unavailable';u.href='/fixture/';u.textContent='Open the separate synthetic demonstration';
 main.replaceChildren(h,u);main.hidden=false;
}
addEventListener('pageshow',check);addEventListener('focus',check);document.addEventListener('visibilitychange',check);check();
