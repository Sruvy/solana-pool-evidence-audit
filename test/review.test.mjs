import assert from 'node:assert/strict';
import test from 'node:test';
import {calculate,print,gap} from '../src/calculation.mjs';
import {fixture} from '../src/fixture.mjs';
import {renderExperience,renderCitation} from '../src/render.mjs';
import {archivedResponsePolicy,HARD_STOP} from '../src/display-policy.mjs';
import {bindExactPool,normalizePoolWindow} from '../src/range-contract.mjs';
const instant=Date.parse('2026-12-15T12:00:00Z');
const artifact='a'.repeat(64);
const policy={ownerApproved:true,displayScope:'limited-dated-event-exhibit',grantState:'active',revoked:false,
  receiptAt:instant-5000,enabledAt:instant-6000,expiry:instant+100000,allowlistSha:artifact};

test('licensing switch is default denied, not a hosted action',()=>{
 assert.equal(archivedResponsePolicy(null,instant).serveArchivedBytes,false);
 assert.equal(archivedResponsePolicy(policy,instant,artifact).serveArchivedBytes,true);
 assert.equal(archivedResponsePolicy(policy,instant,'b'.repeat(64)).serveArchivedBytes,false);
 assert.equal(archivedResponsePolicy({...policy,grantState:'unknown'},instant,artifact).serveArchivedBytes,false);
 assert.equal(archivedResponsePolicy({...policy,revoked:true},instant,artifact).serveArchivedBytes,false);
 for(const k of ['ownerApproved','allowlistSha','displayScope','enabledAt','expiry','receiptAt']){
   const q={...policy};delete q[k];assert(!archivedResponsePolicy(q,instant,artifact).serveArchivedBytes);
 }
});
test('stale, exact cutoff, future receipt and early time fail before real bytes',()=>{
 assert(!archivedResponsePolicy({...policy,receiptAt:instant-86400000},instant,artifact).serveArchivedBytes);
 assert(!archivedResponsePolicy({...policy,receiptAt:instant+1},instant,artifact).serveArchivedBytes);
 assert(!archivedResponsePolicy({...policy,expiry:instant},instant,artifact).serveArchivedBytes);
 assert(!archivedResponsePolicy({...policy,expiry:HARD_STOP+1,enabledAt:instant,receiptAt:HARD_STOP-100},HARD_STOP,artifact).serveArchivedBytes);
 assert.equal(archivedResponsePolicy(policy,instant).cacheControl,'no-store');
});
test('fixture produces two adjacent windows with separate evidence and scenario state',()=>{
 const [a,b]=fixture.windows;
 assert.equal(a.end,b.start);assert.equal(a.verdict,'Supported in this sample');
 assert.equal(b.verdict,'Fragile');assert.notEqual(b.gap,b.scenarios.a.gap);assert.equal(a.time.length,5);
 assert.equal(a.counts.join('/'),'10/10');assert.equal(a.shared,5);assert.equal(a.matches,5);
});
test('exact arithmetic signed rounding uses ratio of amounts, not mean price',()=>{
 const a=[{baseAtoms:'20',quoteAtoms:'201'},{baseAtoms:'1',quoteAtoms:'15'}];
 const b=[{baseAtoms:'21',quoteAtoms:'217'}];
 assert.equal(print(gap(a,b)),'+46.30');
 assert.equal(print(gap(b,a)),'−46.08');
});
test('boundary, invalid amounts and duplicates refuse',()=>{
 const w=fixture.windows[0],a={id:'1',utc:w.start,baseAtoms:'1',quoteAtoms:'100'};
 assert.throws(()=>calculate(w,[[{...a,utc:w.end}],[a]]),/TRADE_CONTRACT/);
 assert.throws(()=>calculate(w,[[{...a,quoteAtoms:'0.1'}],[a]]),/TRADE_CONTRACT/);
 assert.throws(()=>calculate(w,[[a,a],[a]]),/TRADE_CONTRACT/);
 assert.equal(calculate(w,[[],[a]]).withheld,true);
});
test('standalone fixture explicitly has no archive, downloadable payload, or provider requests',()=>{
 const a=renderExperience(fixture);
 assert(a.includes('SYNTHETIC FIXTURE'));
 assert(!/api\.coingecko\.com|geckoterminal|<a[^>]+download|application\/json|node_modules|market-beta/i.test(a));
 assert.equal(a.match(/<template id="view-stage[0-3]">/g).length,4);
 assert(a.includes("connect-src &#39;none&#39;"));
 assert(a.includes('data:image/png;base64,'));
});
test('citation is readable with no script and refuses to present fictional data as provider data',()=>{
 const s=renderCitation(fixture);
 assert(!s.includes('<script>'));
 assert(s.includes('Original and derived results'));
 assert(s.includes('FIXTURE_EMBER_MINT'));
 assert(s.includes('Fictional inputs'));
});
test('offline API contract requires exact ordered pool tokens, venue and decimals',()=>{
 const token=m=>({id:'solana_'+m,type:'token',attributes:{address:m,decimals:6}});
 const ref=m=>({data:{id:'solana_'+m}});
 const scope={network:'solana',address:'FIXTURE',base:'BASE',quote:'QUOTE',dex:'fiction-dex'};
 const d={data:{id:'solana_FIXTURE',type:'pool',attributes:{address:'FIXTURE'},
   relationships:{base_token:ref('BASE'),quote_token:ref('QUOTE'),dex:{data:{id:'fiction-dex'}}}},included:[token('BASE'),token('QUOTE')]};
 assert.equal(bindExactPool(scope,d).baseDecimals,6);
 assert.throws(()=>bindExactPool({...scope,base:'QUOTE',quote:'BASE'},d),/POOL_IDENTITY/);
});
test('offline API contract refuses partial pages and fractional atoms without rounding',()=>{
 const w=fixture.windows[0],p={base:'BASE',quote:'QUOTE',baseDecimals:6,quoteDecimals:6};
 const item={id:'solana_FICTION',type:'trade',attributes:{tx_hash:'3'.repeat(86),block_number:1000,block_timestamp:w.start,kind:'sell',is_anomalous:false,from_token_address:'BASE',to_token_address:'QUOTE',from_token_amount:'1',to_token_amount:'2'}};
 const make=(row,cursor)=>[{cursor:null,body:{data:[row],meta:{next_cursor:cursor}}}];
 assert.equal(normalizePoolWindow({window:w,pool:p,pages:make(item,null)}).events[0].quoteAtoms,'2000000');
 assert.throws(()=>normalizePoolWindow({window:w,pool:p,pages:make(item,'more')}),/RANGE_NOT_TERMINAL/);
 assert.throws(()=>normalizePoolWindow({window:w,pool:p,pages:make({...item,attributes:{...item.attributes,to_token_amount:'2.0000001'}},null)}),/NON_WHOLE_ATOMS/);
});
