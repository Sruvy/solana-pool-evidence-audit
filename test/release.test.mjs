import assert from 'node:assert/strict';
import test from 'node:test';
import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtemp,rm,writeFile,chmod,symlink,link} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createReleaseHandler,AUTH_LEASE,DAY,SCOPE_REVISION} from '../src/release-handler.mjs';
import {signedPolicy,protectedDirectory} from '../src/release-files.mjs';
import {HARD_STOP} from '../src/display-policy.mjs';
import {renderExhibit,citationPage,validate,LEASE_TOKEN,sha256} from '../src/exhibit.mjs';
import {fixtureExhibit} from '../src/fixture-exhibit.mjs';
const target=Buffer.from('<meta name="exhibit-not-after" content="'+LEASE_TOKEN+'">PRIVATE TEST ARTIFACT');
function setup(changes={}){
 let t=HARD_STOP-60000,reads=0,checks=0;
 let cfg={sequence:1,scopeRevision:SCOPE_REVISION,ownerApproved:true,displayScope:'limited-dated-event-exhibit',grantState:'active',revoked:false,enabledAt:t-500,receiptAt:t-500,authorityCheckedAt:t-500,expiry:HARD_STOP+10000,
  artifacts:Object.fromEntries(['/exhibit','/citation','/film.mp4','/film.vtt'].map(p=>[p,sha256(target)]))};
 let file=()=>target, next=()=>cfg;
 const handler=createReleaseHandler({now:()=>t,readPolicy:()=>{checks++;return next(cfg,checks);},readFixture:()=>Buffer.from('SYNTHETIC ONLY'),readProtected:async()=>{reads++;return file();},...changes});
 return {handler,counts:()=>[reads,checks],at:ms=>{t=ms;},policy:o=>{cfg={...cfg,...o};},file:fn=>{file=fn;},config:()=>cfg,next:fn=>{next=fn;}};
}
test('synthetic edition deterministic and explicitly disconnected',()=>{
 const h=renderExhibit(fixtureExhibit);
 assert.equal(h,renderExhibit(fixtureExhibit));assert.match(h,/SYNTHETIC DEMO/);
 assert.doesNotMatch(h,/__ARCHIVE_NOT_AFTER__|CoinGecko|geckoterminal|type="application\/json"|<script src=|style="/);
 assert.match(h,/Strict sign reversal/);assert.match(h,/No comparison/);
 assert.ok(fixtureExhibit.pilot[1].numeric>fixtureExhibit.pilot[0].numeric&&fixtureExhibit.pilot[1].agree<fixtureExhibit.pilot[0].agree);
});
test('refuses extra payload, mixed-edition IDs, nonconserved counts and invalid seconds',()=>{
 for(const alter of [p=>p.pilot[0].tradeIds=['not allowed'],p=>p.identity.a='UNLABELED',p=>p.pilot[0].minutes[0].a++,p=>p.reversal.excluded.a.utc='09:13:60',p=>p.reversal.rev=[]]){
  const p=structuredClone(fixtureExhibit);alter(p);assert.throws(()=>validate(p),/Invalid exhibit projection/);
 }
});
test('rejects unsanitized markup and limited citation includes no transport',()=>{
 const p=structuredClone(fixtureExhibit);p.copy.findingTitle='<img src=x>';assert.throws(()=>renderExhibit(p));
 assert.doesNotMatch(citationPage({heading:'Fixture citation',identity:[['Pool','FIXTURE']],body:['Invented proof'],archived:false}),/<script|application\/json/);
});
test('exact route/method inventory, no network on missing policy',async()=>{
 const q=setup();q.next(()=>null);
 for(const route of ['/exhibit','/citation','/film.mp4','/film.vtt'])assert.equal((await q.handler('GET',route)).status,410);
 for(const route of ['/archive.json','/exhibit?cache=1','/exhibit.html','/%65xhibit','/grant-allowlist.signed','/../citation','/forecast'])assert.equal((await q.handler('GET',route)).status,404);
 assert.equal((await q.handler('POST','/exhibit')).status,405);assert.equal((await q.handler('GET','/fixture/')).status,200);assert.equal(q.counts()[0],0);
});
test('actual response protected by hash, lease, no-store and no HTML token substitution for media',async()=>{
 const q=setup();
 for(const route of ['/exhibit','/citation','/film.mp4','/film.vtt']){
  const o=await q.handler('GET',route);assert.equal(o.status,200);assert.equal(o.headers['CDN-Cache-Control'],'no-store');
  if(route.includes('.'))assert.equal(o.body,target);
  else assert.ok(o.body.includes(String(HARD_STOP))&&!o.body.includes(LEASE_TOKEN));
 }
 assert.equal((await q.handler('HEAD','/exhibit')).body,null);
 assert.deepEqual(q.counts(),[5,10]);
});
test('no restricted read at expiry, escrow denial, revoked, unknown or unreviewed scope',async()=>{
 for(const patch of [{expiry:HARD_STOP-60000},{ownerApproved:false},{revoked:true},{grantState:'unknown'},{scopeRevision:'08'},{artifacts:{}},{authorityCheckedAt:HARD_STOP-60000-AUTH_LEASE},{receiptAt:HARD_STOP-60000-DAY}]){
  const q=setup();q.policy(patch);assert.equal((await q.handler('GET','/exhibit')).status,410);assert.equal(q.counts()[0],0);
 }
});
test('hard stop exact and synthetic stays available',async()=>{
 const q=setup();q.at(HARD_STOP-1);assert.equal((await q.handler('GET','/exhibit')).status,200);
 q.at(HARD_STOP);assert.equal((await q.handler('GET','/exhibit')).status,410);
 assert.equal((await q.handler('GET','/fixture/')).status,200);assert.equal(q.counts()[0],1);
});
test('reject tampering, empty file, transit expiry and revoked handoff without releasing bytes',async()=>{
 for(const tweak of [q=>q.file(()=>Buffer.from('changed')),q=>q.file(()=>Buffer.alloc(0)),q=>q.file(()=>{q.at(HARD_STOP);return target;}),q=>q.file(()=>{q.policy({sequence:2,revoked:true});return target;})]){
  const q=setup();tweak(q);const r=await q.handler('GET','/exhibit');assert.equal(r.status,410);assert.doesNotMatch(r.body,/PRIVATE TEST/);
 }
});
test('clock regression, same-sequence mutation and replay of older active policy fail shut',async()=>{
 let q=setup(), old=q.config();assert.equal((await q.handler('GET','/exhibit')).status,200);
 q.policy({sequence:2,revoked:true});assert.equal((await q.handler('GET','/exhibit')).status,410);
 q.next(()=>old);assert.equal((await q.handler('GET','/exhibit')).status,410);
 q=setup();await q.handler('GET','/exhibit');q.policy({expiry:HARD_STOP-1});assert.equal((await q.handler('GET','/exhibit')).status,410);
 q=setup();await q.handler('GET','/exhibit');q.at(HARD_STOP-60001);assert.equal((await q.handler('GET','/exhibit')).status,410);
});
test('Ed25519 authenticates exact policy body and rejects forged, malformed and unavailable files',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const pem=publicKey.export({type:'spki',format:'pem'}), body=Buffer.from(JSON.stringify({sequence:7}));
 const envelope={body:body.toString('base64url'),signature:sign(null,body,privateKey).toString('base64url')};
 const reader=async o=>signedPolicy(async()=>Buffer.from(JSON.stringify(o)),pem)();
 assert.deepEqual(await reader(envelope),{sequence:7});
 assert.equal(await reader({...envelope,body:Buffer.from('{"sequence":8}').toString('base64url')}),null);
 assert.equal(await reader({body:'aa',signature:null}),null);assert.equal(await signedPolicy(async()=>{throw Error('offline');},pem)(),null);
});
test('protected directory rejects insecure permissions, symlinks, hardlinks, path escapes and growing size',async()=>{
 const root=await mkdtemp(join(tmpdir(),'pool-evidence-test-'));
 try {
  const path=join(root,'exhibit.html');await writeFile(path,target,{mode:0o600});
  const read=await protectedDirectory(root);assert.equal((await read('exhibit.html',1000)).compare(target),0);
  await assert.rejects(read('exhibit.html',1));await assert.rejects(read('../exhibit.html',1000));
  await symlink(path,join(root,'sym.html'));await assert.rejects(read('sym.html',1000));
  await link(path,join(root,'hard.html'));await assert.rejects(read('hard.html',1000));
  await chmod(root,0o755);await assert.rejects(protectedDirectory(root));
 }finally{await rm(root,{recursive:true,force:true});}
});
