import {archivedResponsePolicy,HARD_STOP} from './display-policy.mjs';
import {LEASE_TOKEN,sha256} from './exhibit.mjs';
const display=new Map([
 ['/exhibit',['exhibit.html','text/html; charset=utf-8',1500000,true]],
 ['/citation',['citation.html','text/html; charset=utf-8',200000,true]],
 ['/film.mp4',['film.mp4','video/mp4',32000000,false]],
 ['/film.vtt',['film.vtt','text/vtt; charset=utf-8',100000,false]]
]);
const durable=new Map([
 ['/',['index.html','text/html; charset=utf-8']],['/fixture/',['index.html','text/html; charset=utf-8']],
 ['/fixture/citation.html',['citation.html','text/html; charset=utf-8']]
]);
const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, noarchive','Content-Security-Policy':"frame-ancestors 'none'"};
const reply=(status,contentType,body)=>({status,headers:{...headers,'Content-Type':contentType},body});
const deny=()=>reply(410,'text/html; charset=utf-8','<!doctype html><title>Exhibit unavailable</title><h1>Archived exhibit unavailable</h1><p><a href="/fixture/">Open the separate synthetic demonstration</a>.</p>');
export const SCOPE_REVISION='09-three-scenes-and-dated-media';
export const DAY=86400000, AUTH_LEASE=300000;
function lease(a,route,now){
 if(!a||typeof a!=='object'||a.scopeRevision!==SCOPE_REVISION||!a.artifacts||
    !Object.hasOwn(a.artifacts,route)||!Number.isSafeInteger(a.authorityCheckedAt)||
    !Number.isSafeInteger(a.sequence)||a.sequence<1||now<a.authorityCheckedAt||
    now>=a.authorityCheckedAt+AUTH_LEASE)return null;
 const digest=a.artifacts[route];
 const qualified=archivedResponsePolicy({...a,allowlistSha:digest},now,digest);
 return qualified.serveArchivedBytes?{digest,sequence:a.sequence,stop:Math.min(HARD_STOP,a.expiry,a.receiptAt+DAY,a.authorityCheckedAt+AUTH_LEASE)}:null;
}
// readPolicy must verify authenticity independently of any user request. Policy is checked
// before the first protected file read and again before returning verified bytes.
export function createReleaseHandler({readPolicy,readProtected,readFixture,now=Date.now}){
 let seen=0,observed=0, fingerprint=null;
 const sample=()=>{
  const t=now();
  if(!Number.isSafeInteger(t)||t<observed)throw Error('clock unavailable');
  observed=t;return t;
 };
 const policyOn=async route=>{
  const a=await readPolicy?.(), t=sample();
  if(!a||!Number.isSafeInteger(a.sequence)||a.sequence<1||a.sequence<seen)return null;
  const mark=sha256(JSON.stringify(a));
  if(seen===a.sequence&&fingerprint!==null&&mark!==fingerprint)return null;
  seen=a.sequence;fingerprint=mark;
  return lease(a,route,t);
 };
 return async function dispatch(method,path){
  if(!['GET','HEAD'].includes(method))return reply(405,'text/plain; charset=utf-8','Method not allowed');
  const synthetic=durable.get(path);
  if(synthetic){
   try{
    const result=await readFixture(synthetic[0]);
    if(!Buffer.isBuffer(result)||result.length>1500000||!result.includes('SYNTHETIC')||result.includes(LEASE_TOKEN))throw Error('unbound fixture');
    return reply(200,synthetic[1],method==='HEAD'?null:result);
   }catch{return reply(503,'text/plain; charset=utf-8','Synthetic demonstration unavailable');}
  }
  const item=display.get(path);
  if(!item)return reply(404,'text/plain; charset=utf-8','Not found');
  try{
   const initial=await policyOn(path);if(!initial)return deny();
   const [name,type,max,html]=item;
   const bytes=await readProtected(name,max);
   if(!Buffer.isBuffer(bytes)||bytes.length===0||bytes.length>max||sha256(bytes)!==initial.digest)return deny();
   const latest=await policyOn(path);if(!latest||latest.sequence!==initial.sequence||latest.digest!==initial.digest||latest.stop!==initial.stop||sample()>=latest.stop)return deny();
   let send=bytes;
   if(html){
    const content=bytes.toString('utf8'), needle='content="'+LEASE_TOKEN+'"';
    if(content.split(needle).length!==2)return deny();
    send=content.replace(needle,'content="'+latest.stop+'"');
   }
   return reply(200,type,method==='HEAD'?null:send);
  }catch{return deny();}
 };
}
