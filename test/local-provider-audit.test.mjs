import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerAudit,validateInput} from '../src/local-provider-audit.mjs';

// These generated values are provider-shaped test doubles, not market addresses or records.
function address(byte){let n=BigInt('0x'+byte.repeat(32)),s='';const a='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';while(n){s=a[Number(n%58n)]+s;n/=58n;}return s;}
const input={base:address('11'),quote:address('22'),window:{start:'2026-01-01T00:00:00Z',end:'2026-01-01T00:05:00Z'},pools:[{address:address('33'),dex:'fixture_a'},{address:address('44'),dex:'fixture_b'}]};
const opts={key:'mock-test-not-a-real-key',permit:true,now:Date.parse('2026-01-02T00:00:00Z')};
const id=s=>'solana_'+s, data=id=>({data:{id}});
const meta=(p)=>({data:{id:id(p.address),type:'pool',attributes:{address:p.address},relationships:{base_token:data(id(input.base)),quote_token:data(id(input.quote)),dex:data(p.dex)}},included:[input.base,input.quote].map(m=>({id:id(m),type:'token',attributes:{address:m,decimals:6}}))});
const trade=(i,px,clock=`2026-01-01T00:0${i}:01Z`)=>({id:`solana_fixture_${i}`,type:'trade',attributes:{tx_hash:'3'.repeat(86),block_number:1000+i,block_timestamp:clock,from_token_address:input.base,to_token_address:input.quote,kind:'sell',from_token_amount:'1',to_token_amount:String(px),is_anomalous:false}});
const page=(rows,next_cursor=null)=>({data:rows,meta:{next_cursor}});
const json=x=>Response.json(x);
function mock(range,metaOverride){
  const seen=[];
  return {seen,transport:async(u,o)=>{
    assert.equal(u.origin,'https://pro-api.coingecko.com');assert.equal(o.redirect,'error');assert.equal(o.headers['x-cg-pro-api-key'],opts.key);
    const match=u.pathname.match(/^\/api\/v3\/onchain\/networks\/solana\/pools\/([^/]+)(\/trades\/range)?$/);assert.ok(match);
    const p=input.pools.find(p=>p.address===match[1]);assert.ok(p);seen.push(u.href);
    if(!match[2]){assert.equal(u.searchParams.get('include'),'base_token,quote_token,dex');return json(metaOverride?metaOverride(p):meta(p));}
    assert.equal(u.searchParams.get('from'),String(Date.parse(input.window.start)/1000));assert.equal(u.searchParams.get('to'),String(Date.parse(input.window.end)/1000-1));assert.equal(u.searchParams.get('include_anomalous'),'true');
    return range(p,u.searchParams.get('cursor'));
  }};
}
test('explicit access and exact closed UTC input before network',async()=>{
  const t=()=>assert.fail('unexpected call');
  await assert.rejects(providerAudit(input,{...opts,permit:false,transport:t}),/EXPLICIT_ACCESS_REQUIRED/);
  await assert.rejects(providerAudit({...input,pools:[input.pools[0],input.pools[0]]},{...opts,transport:t}),/POOL_DISTINCTNESS/);
  assert.throws(()=>validateInput({...input,window:{...input.window,start:'2026-01-01T00:01:00Z'}},opts.now),/WINDOW/);
});
test('complete exact pages use the original calculator and inclusive end minus one',async()=>{
  const a=mock((p,c)=>{
    if(p.dex==='fixture_a'&&!c)return json(page([trade(0,100),trade(1,100)],'next-A'));
    if(p.dex==='fixture_a'){assert.equal(c,'next-A');return json(page([trade(2,100),trade(3,100),trade(4,100)]));}
    assert.equal(c,null);return json(page([0,1,2,3,4].map(i=>trade(i,101))));
  });
  const result=await providerAudit(input,{...opts,transport:a.transport});
  assert.equal(result.state,'provider-index-only');assert.equal(result.result.gap,'+100.00');assert.deepEqual(result.result.counts,[5,5]);assert.equal(result.result.matches,5);assert.equal(result.requests,5);
});
test('wrong identity withholds before requesting trade ranges',async()=>{
  const a=mock(()=>assert.fail('unexpected range'),p=>({...meta(p),data:{...meta(p).data,id:'wrong'}}));
  const r=await providerAudit(input,{...opts,transport:a.transport});assert.deepEqual(r,{state:'withheld',reason:'POOL_IDENTITY',requests:1});
});
test('nonterminal read stops at five pages and does not calculate',async()=>{
  const a=mock((_,c)=>{const i=c===null?0:Number(c.split('-')[1]);return json(page([trade(i%5,100)],'next-'+(i+1)));});
  const r=await providerAudit(input,{...opts,transport:a.transport});assert.deepEqual(r,{state:'withheld',reason:'RANGE_NOT_TERMINAL',requests:7});
});
test('an observation even fractionally after the exact end is not silently dropped',async()=>{
  const a=mock(()=>json(page([trade(5,100,'2026-01-01T00:05:00.000000001Z')])));
  const r=await providerAudit(input,{...opts,transport:a.transport});assert.deepEqual(r,{state:'withheld',reason:'TRADE_CLOCK',requests:3});
});
test('rate limit and raw transport errors never bring a partial value or leak a body',async()=>{
  const a=mock(()=>new Response('Not for output',{status:429}));
  assert.deepEqual(await providerAudit(input,{...opts,transport:a.transport}),{state:'withheld',reason:'PROVIDER_RATE_LIMIT',requests:3});
  assert.deepEqual(await providerAudit(input,{...opts,transport:async()=>{throw Error('test private transport text');}}),{state:'withheld',reason:'PROVIDER_READ_NOT_VERIFIED',requests:1});
});


test('an unsettled index window and invalid paging ceilings issue zero requests',async()=>{
  const unexpected=()=>assert.fail('unexpected request');
  await assert.rejects(providerAudit(input,{...opts,now:Date.parse(input.window.end)+299999,transport:unexpected}),/WINDOW_NOT_SETTLED/);
  await assert.rejects(providerAudit(input,{...opts,pageBudget:6,transport:unexpected}),/PAGE_BUDGET/);
  await assert.rejects(providerAudit(input,{...opts,pageSize:101,transport:unexpected}),/PAGE_BUDGET/);
});

test('provider-flagged trades remain in the exact gap and are explicitly counted',async()=>{
  const flagged=trade(1,160);
  flagged.id='solana_fixture_flagged';flagged.attributes.is_anomalous=true;
  const a=mock(p=>json(page([0,1,2,3,4].map(i=>trade(i,100)).concat(p.dex==='fixture_b'?[flagged]:[]))));
  const r=await providerAudit(input,{...opts,transport:a.transport});
  assert.equal(r.state,'provider-index-only');assert.equal(r.result.gap,'+1000.00');
  assert.deepEqual(r.coverage.map(x=>[x.rows,x.providerFlaggedRows,x.terminal]),[[5,0,true],[6,1,true]]);
});

test('a trade exactly at the intentionally excluded closing second is refused',async()=>{
  const a=mock(()=>json(page([trade(5,100,'2026-01-01T00:05:00.000Z')])));
  assert.deepEqual(await providerAudit(input,{...opts,transport:a.transport}),{state:'withheld',reason:'TRADE_CLOCK',requests:3});
});

test('terminal empty evidence is withheld even though both cursors completed',async()=>{
  const a=mock(p=>json(page(p.dex==='fixture_a'?[]:[trade(0,100)])));
  assert.deepEqual(await providerAudit(input,{...opts,transport:a.transport}),{state:'withheld',reason:'BOTH_POOLS_NEED_OBSERVATIONS',requests:4});
});

test('provider error and non-JSON body withhold without releasing partial results',async()=>{
  for(const [make,reason] of [
    [()=>Response.json({error:'not for output'}),'RESPONSE_ENVELOPE'],
    [()=>new Response('{"data":[],"meta":{"next_cursor":null}}'),'RESPONSE_TYPE'],
    [()=>new Response(Uint8Array.of(255),{headers:{'Content-Type':'application/json'}}),'RESPONSE_JSON']
  ]){
    const a=mock(make);
    assert.deepEqual(await providerAudit(input,{...opts,transport:a.transport}),{state:'withheld',reason,requests:3});
  }
});

test('a duplicated trade ID with conflicting transaction or slot is refused',async()=>{
  const first=trade(1,100), duplicate=structuredClone(first);
  duplicate.attributes.tx_hash='4'.repeat(86);
  const a=mock(()=>json(page([first,duplicate])));
  assert.deepEqual(await providerAudit(input,{...opts,transport:a.transport}),{state:'withheld',reason:'DUPLICATE_CONFLICT',requests:3});
});

test('an out-of-contract continuation marker cannot trigger another request',async()=>{
  const a=mock(()=>json(page([trade(1,100)],'bad cursor')));
  assert.deepEqual(await providerAudit(input,{...opts,transport:a.transport}),{state:'withheld',reason:'CURSOR_CHAIN',requests:3});
});
