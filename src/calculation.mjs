// Standalone research formulas. No production imports, transport or env reads.
const zero = 0n;
function totals(rows) {
  return rows.reduce(([base,quote],r)=>[base+BigInt(r.baseAtoms),quote+BigInt(r.quoteAtoms)],[zero,zero]);
}
export function gap(a,b) {
  if(!a.length||!b.length)return null;
  const [ab,aq]=totals(a),[bb,bq]=totals(b);
  if(ab<=0n||aq<=0n||bb<=0n||bq<=0n)throw Error('EXPECTED_POSITIVE_ATOMS');
  return {n:(bq*ab-aq*bb)*10000n,d:aq*bb};
}
export const direction=r=>r===null?null:r.n>0n?'B above A':r.n<0n?'B below A':'Equal';
export function print(r,precision=2) {
  if(!r)return null;
  const m=r.n<0n?-r.n:r.n;
  const scale=10n**BigInt(precision);
  const h=m*scale/r.d+(2n*(m*scale%r.d)>=r.d?1n:0n);
  const text=String(h).padStart(precision+1,'0');
  return (r.n<0n&&h?'−':r.n>0n&&h?'+':'')+text.slice(0,-precision)+'.'+text.slice(-precision);
}
const biggest=rows=>[...rows].sort((a,b)=>BigInt(a.baseAtoms)>BigInt(b.baseAtoms)?-1:BigInt(a.baseAtoms)<BigInt(b.baseAtoms)?1:a.id<b.id?-1:a.id>b.id?1:0)[0];
export function calculate(window,sides) {
  const start=Date.parse(window.start),end=Date.parse(window.end);
  if(end-start!==300000||start%300000!==0)throw Error('WINDOW');
  for(const side of sides) {
    const seen=new Set();
    for(const x of side) {
      if(seen.has(x.id)||!/^\d+$/.test(x.baseAtoms)||!/^\d+$/.test(x.quoteAtoms)||BigInt(x.baseAtoms)<=0n||BigInt(x.quoteAtoms)<=0n||
        !(Date.parse(x.utc)>=start&&Date.parse(x.utc)<end))throw Error('TRADE_CONTRACT');
      seen.add(x.id);
    }
  }
  const [a,b]=sides,base=gap(a,b);
  if(!base)return {withheld:true};
  const startFor=i=>new Date(start+i*60000).toISOString();
  const minute=(rows,i)=>rows.filter(r=>Math.floor((Date.parse(r.utc)-start)/60000)===i);
  const time=Array.from({length:5},(_,i)=>{const aa=minute(a,i),bb=minute(b,i);return {utc:startFor(i),a:aa.length,b:bb.length,dir:direction(gap(aa,bb))};});
  const shared=time.map((x,i)=>x.dir===null?-1:i).filter(x=>x>=0);
  const dir=direction(base),matches=shared.filter(i=>time[i].dir===dir).length;
  const aa=biggest(a),bb=biggest(b),an=a.filter(r=>r!==aa),bn=b.filter(r=>r!==bb);
  const share=(row,set)=>print({n:BigInt(row.baseAtoms)*100n,d:totals(set)[0]}).replace(/^\+/,'')+'%';
  const largest={a:{utc:aa.utc,share:share(aa,a)},b:{utc:bb.utc,share:share(bb,b)}};
  const scenarios={};
  for(const [key,x,y] of [['all',a,b],['a',an,b],['b',a,bn],['both',an,bn]]){
    const kept=shared.filter(i=>minute(x,i).length&&minute(y,i).length);
    const fixed=kept.length===shared.length?gap(kept.flatMap(i=>minute(x,i)),kept.flatMap(i=>minute(y,i))):null;
    const own=gap(x,y);
    scenarios[key]={gap:print(own),dir:direction(own),retained:kept.length,fixed:direction(fixed)};
  }
  const strong=dir!=='Equal'&&shared.length>=3&&matches===shared.length&&Object.values(scenarios).every(x=>x.dir===dir&&x.retained===shared.length&&x.fixed===dir);
  return {...window,gap:print(base),dir,verdict:dir==='Equal'?'No gap':strong?'Supported in this sample':'Fragile',
    matches,shared:shared.length,time,largest,scenarios,counts:[a.length,b.length]};
}
