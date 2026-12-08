// Standalone, opt-in judge reproduction path. The browser never imports this module.
import {bindExactPool,normalizePoolWindow} from './range-contract.mjs';
import {calculate} from './calculation.mjs';

const API='https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/';
const MAX_PAGES=5, PER_PAGE=100, MAX_BYTES=2*1024*1024, SETTLE_MS=300000;
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const require=(ok,code)=>{if(!ok)throw Error(code);};
const shape=(o,arr)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(' ')===arr.slice().sort().join(' ');

function address(s){
  if(typeof s!=='string'||!/^\w{32,44}$/.test(s))return false;
  let value=0n;
  for(const c of s){const ch=alphabet.indexOf(c);if(ch<0)return false;value=value*58n+BigInt(ch);}
  return (s.match(/^1*/)[0].length)+(value===0n?0:Math.ceil(value.toString(16).length/2))===32;
}
export function validateInput(input,now=Date.now()){
  require(shape(input,['base','quote','window','pools'])&&address(input.base)&&address(input.quote)&&input.base!==input.quote,'INPUT');
  require(shape(input.window,['start','end']),'WINDOW');
  const {start,end}=input.window;
  const ts=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:00Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000','')===s;
  require(ts(start)&&ts(end)&&Date.parse(start)%300000===0&&Date.parse(end)-Date.parse(start)===300000&&Date.parse(end)<=now,'WINDOW');
  require(Date.parse(end)+SETTLE_MS<=now,'WINDOW_NOT_SETTLED');
  require(Array.isArray(input.pools)&&input.pools.length===2&&input.pools.every(p=>shape(p,['address','dex'])&&address(p.address)&&typeof p.dex==='string'&&/^[a-z0-9_-]{1,64}$/.test(p.dex)),'POOLS');
  require(new Set([input.base,input.quote,...input.pools.map(p=>p.address)]).size===4,'POOL_DISTINCTNESS');
  return input;
}
const getUrl=(poolPath,query)=>{const u=new URL(API+poolPath);for(const [k,v] of Object.entries(query))u.searchParams.set(k,String(v));return u;};

async function readJson(url,key,transport){
  const response=await transport(url,{method:'GET',headers:{'x-cg-pro-api-key':key,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
  if(response.status===401||response.status===403)throw Error('PROVIDER_ACCESS');
  if(response.status===429)throw Error('PROVIDER_RATE_LIMIT');
  require(response.ok&&response.body,'PROVIDER_UNAVAILABLE');
  require(/^application\/json(?:\s*;|$)/i.test(response.headers?.get('content-type')??''),'RESPONSE_TYPE');
  const reader=response.body.getReader(), chunks=[];let bytes=0;
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
      if(bytes>MAX_BYTES){await reader.cancel();throw Error('RESPONSE_SIZE');}chunks.push(value);}
  }finally{reader.releaseLock();}
  let result;
  try{result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,bytes)));}catch{throw Error('RESPONSE_JSON');}
  require(result&&typeof result==='object'&&!Array.isArray(result)&&!result.error&&!result.status?.error_code,'RESPONSE_ENVELOPE');
  return result;
}

// Request inclusive end-minus-one seconds as used by the archived method.
// A returned out-of-window row is a fault, not a row to silently discard.
export async function providerAudit(input,{key,permit=false,transport=fetch,now=Date.now(),pageBudget=MAX_PAGES,pageSize=PER_PAGE}={}){
  require(permit===true&&typeof key==='string'&&/^[A-Za-z0-9_-]{10,256}$/.test(key),'EXPLICIT_ACCESS_REQUIRED');
  validateInput(input,now);
  require(Number.isInteger(pageBudget)&&pageBudget>=1&&pageBudget<=MAX_PAGES&&
    Number.isInteger(pageSize)&&pageSize>=1&&pageSize<=PER_PAGE,'PAGE_BUDGET');
  const sources=input.pools.map(({address,dex})=>({network:'solana',address,dex,base:input.base,quote:input.quote}));
  let requests=0;
  const read=(url)=>{requests++;return readJson(url,key,transport);};
  const bindings=[];
  const indexed=[], coverage=[];
  try{
    for(const pool of sources)bindings.push(bindExactPool(pool,await read(getUrl(pool.address,{include:'base_token,quote_token,dex'}))));
    require(bindings[0].baseDecimals===bindings[1].baseDecimals&&bindings[0].quoteDecimals===bindings[1].quoteDecimals,'DECIMAL_MISMATCH');
    for(const pool of bindings){
      const pages=[],cursors=new Set();let cursor=null;
      const from=Date.parse(input.window.start)/1000,to=Date.parse(input.window.end)/1000-1;
      for(let i=0;i<pageBudget;i++){
        const body=await read(getUrl(pool.address+'/trades/range',{from,to,token:'base',include_anomalous:true,per_page:pageSize,...(cursor===null?{}:{cursor})}));
        require(Array.isArray(body?.data)&&body.data.length<=pageSize,'PAGE_SHAPE');
        const next=body?.meta?.next_cursor;
        require(next===null||typeof next==='string'&&/^[\x21-\x7e]{1,2048}$/.test(next)&&!cursors.has(next)&&body.data.length>0,'CURSOR_CHAIN');
        pages.push({cursor,body:{data:body.data,meta:{next_cursor:next}}});
        if(next===null)break;
        cursors.add(next);cursor=next;
      }
      const normalized=normalizePoolWindow({window:input.window,pool,pages});
      indexed.push(normalized.events);
      coverage.push({pages:pages.length,rows:normalized.events.length,duplicates:normalized.duplicates,
        providerFlaggedRows:normalized.events.filter(x=>x.anomalous).length,terminal:normalized.terminal});
    }
    const result=calculate(input.window,indexed);
    return result.withheld?{state:'withheld',reason:'BOTH_POOLS_NEED_OBSERVATIONS',requests}:{state:'provider-index-only',result,coverage,requests};
  }catch(error){
    const msg=error instanceof Error?error.message:'';
    // Keep error output narrowly bounded even if the network adapter emits remote text.
    const safe=new Set('PROVIDER_ACCESS PROVIDER_RATE_LIMIT PROVIDER_UNAVAILABLE RESPONSE_SIZE RESPONSE_JSON RESPONSE_TYPE RESPONSE_ENVELOPE POOL_IDENTITY MINT_METADATA MINT_DECIMALS DECIMAL_MISMATCH PAGE_SHAPE CURSOR_CHAIN PAGE_BUDGET RANGE_NOT_TERMINAL TRADE_SHAPE TRADE_CLOCK TRADE_MINTS_OR_DIRECTION AMOUNT_SYNTAX AMOUNT_EXPONENT NON_WHOLE_ATOMS AMOUNT_RANGE DUPLICATE_CONFLICT TRADE_CONTRACT'.split(' '));
    return {state:'withheld',reason:safe.has(msg)?msg:'PROVIDER_READ_NOT_VERIFIED',requests};
  }
}
