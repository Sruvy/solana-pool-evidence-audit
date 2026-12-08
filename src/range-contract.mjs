// Offline normalizer for authorized CoinGecko responses supplied by the operator.
// It does not fetch, discover pairs, read keys or certify Solana finality.
function require(ok,code){if(!ok)throw Error(code);}
const id=m=>'solana_'+m;
export function bindExactPool(scope,body) {
  const d=body?.data,r=d?.relationships;
  require(scope.network==='solana'&&d?.id===id(scope.address)&&d?.attributes?.address===scope.address&&d.type==='pool'&&
    r?.base_token?.data?.id===id(scope.base)&&r?.quote_token?.data?.id===id(scope.quote)&&r?.dex?.data?.id===scope.dex,'POOL_IDENTITY');
  const decimal=m=>{
    const token=(body.included??[]).filter(t=>t?.id===id(m)&&t.type==='token');
    require(token.length===1&&token[0].attributes?.address===m,'MINT_METADATA');
    const n=token[0].attributes.decimals;require(Number.isInteger(n)&&n>=0&&n<=18,'MINT_DECIMALS');return n;
  };
  return {...scope,baseDecimals:decimal(scope.base),quoteDecimals:decimal(scope.quote)};
}
function atom(value,n){
  require(typeof value==='string'&&value.length<=54&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d{1,2})?$/.test(value),'AMOUNT_SYNTAX');
  const [v,e='0']=value.toLowerCase().split('e'), [i,f='']=v.split('.'), exponent=n+Number(e)-f.length;
  require(Number.isInteger(exponent)&&Math.abs(exponent)<=54,'AMOUNT_EXPONENT');
  let x=BigInt(i+f);
  if(exponent<0){const d=10n**BigInt(-exponent);require(x%d===0n,'NON_WHOLE_ATOMS');x/=d;}else x*=10n**BigInt(exponent);
  require(x>0n&&String(x).length<=30,'AMOUNT_RANGE');return String(x);
}
export function normalizePoolWindow({window,pool,pages}) {
  const start=Date.parse(window.start),end=Date.parse(window.end);
  require(start%300000===0&&end-start===300000,'WINDOW');
  require(Array.isArray(pages)&&pages.length>0&&pages.length<=6,'PAGE_BUDGET');
  const events=new Map(),seen=new Set();
  let expected=null,duplicates=0;
  for(const [index,page] of pages.entries()){
    const next=page?.body?.meta?.next_cursor;
    require(page?.cursor===expected&&Array.isArray(page.body?.data)&&page.body.data.length<=100,'CURSOR_CHAIN');
    require(index===pages.length-1?next===null:typeof next==='string'&&/^[\x21-\x7e]{1,2048}$/.test(next)&&!seen.has(next)&&page.body.data.length>0,'RANGE_NOT_TERMINAL');
    if(next!==null)seen.add(next);
    for(const x of page.body.data){
      const a=x?.attributes;
      require(x?.type==='trade'&&typeof x.id==='string'&&/^solana_[a-z0-9_.:-]{1,256}$/i.test(x.id)&&
        typeof a?.tx_hash==='string'&&/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(a.tx_hash)&&
        Number.isSafeInteger(a.block_number)&&a.block_number>=0&&typeof a.block_timestamp==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(a.block_timestamp)&&typeof a.is_anomalous==='boolean','TRADE_SHAPE');
      const at=Date.parse(a.block_timestamp);
      require(at>=start&&at<end&&new Date(at).toISOString().slice(0,19)===a.block_timestamp.slice(0,19),'TRADE_CLOCK');
      const forward=a.from_token_address===pool.base&&a.to_token_address===pool.quote;
      require((forward||a.from_token_address===pool.quote&&a.to_token_address===pool.base)&&a.kind===(forward?'sell':'buy'),'TRADE_MINTS_OR_DIRECTION');
      const y={id:x.id,utc:a.block_timestamp,tx:a.tx_hash,slot:a.block_number,baseAtoms:atom(forward?a.from_token_amount:a.to_token_amount,pool.baseDecimals),
        quoteAtoms:atom(forward?a.to_token_amount:a.from_token_amount,pool.quoteDecimals),anomalous:a.is_anomalous};
      if(events.has(y.id)){require(JSON.stringify(events.get(y.id))===JSON.stringify(y),'DUPLICATE_CONFLICT');duplicates++;}
      else events.set(y.id,y);
    }
    expected=next;
  }
  return {class:'provider-index-only',events:[...events.values()],duplicates,terminal:true,independentFinality:false};
}
