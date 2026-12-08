const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const opt=[['all','All'],['a','Omit A'],['b','Omit B'],['both','Omit both']];
export function scenes(d){
const stamp=(text,kind='')=>`<span class="state ${kind}">${esc(text)}</span>`;
const band=(k,ttl,desc)=>`<header class="hero"><div><div class="cap ember">${k}</div><h1 id="heading" tabindex="-1">${ttl}</h1></div><p>${desc}</p></header>`;
const labeldir=x=>x==='up'?'B above A':x==='down'?'B below A':'Unavailable';
const arrow=x=>`<span class="stampdir ${x}" aria-hidden="true">${x==='up'?'↑':x==='down'?'↓':'–'}</span>`;
const minCopy=(m,withLetter=true)=>`${m.t} UTC · ${m.a} A / ${m.b} B · ${labeldir(m.dir)}`;
const minbtn=(m,i,p,a,full=false)=>`<button type="button" class="minbtn" data-minute="${i}" data-lane="${a}" aria-label="${esc(minCopy(m))}" aria-pressed="${p===i}" tabindex="${p===i?0:-1}">${m.t}${full?arrow(m.dir):''}</button>`;
function identities(){return `<details class="drawer"><summary>Exact pool and ordered mint identities</summary><div class="drawer-content identities">${[['Pool A · '+d.copy.venueA,d.identity.a],['Pool B · '+d.copy.venueB,d.identity.b],['Base mint · '+d.copy.base,d.identity.base],['Quote mint · '+d.copy.quote,d.identity.quote]].map(([a,b])=>`<div><div class="small">${a}</div><code class="idcode">${b}</code></div>`).join('')}</div></details>`;}
function limits(){return `<details class="drawer"><summary>Method, dates and evidence limits</summary><div class="drawer-content small">Five-minute ranges include the start and exclude the end. VWAP is total quote units divided by total base units. Gap = 10,000 × (B − A) / A. Compare the direction in shared, nonempty minutes. Provider-index coverage and a reproducible calculation do not establish independent Solana ledger completeness or finality. No executable quote or market-wide claim.</div></details>`;}
function finding(){
 return band('01 / Adjacent-window finding',d.copy.findingTitle,d.copy.findingLead)
 + `<div class="pair"><span class="cap">Signed window VWAP gap · B relative to A</span><span class="small">${esc(d.copy.pilotTag)}</span></div>
 <div class="two">${d.pilot.map((w,i)=>`<article class="panel seam ${i?'fragile':''}" id="p${i}">
  <div class="cardtop"><span class="date">${w.t}–${w.end} UTC</span>${stamp(w.verdict,i?'fragile':'')}</div>
  <div class="figure">${w.bp} <small>bp</small></div>
  <div class="meter"><span class="gap-fill-${i}"></span></div><div class="axis"><span>0</span><span>50 bp</span></div>
  <div class="row tile-rule"><span class="cap">Minutes matching window direction</span><strong class="tnum">${w.agree} / ${w.matched}</strong></div>
  <div class="minutegrid" role="group" aria-label="Window ${i+1} minute directions">${w.minutes.map((m,j)=>minbtn(m,j,0,i,true)).join('')}</div>
  <p class="min-detail" id="pdetail${i}">${minCopy(w.minutes[0])}</p>
  <div class="small">Original indexed swaps · A ${w.counts[0]} / B ${w.counts[1]}</div>
 </article>`).join('')}</div>
 <div class="small copy-row">↑ B above A · ↓ B below A · Separate five-minute windows, not executable spreads.</div>
 <aside class="panel caveat">
 <div><div class="cap">${esc(d.copy.followLabel)}</div><b>${esc(d.copy.followTitle)}</b><div class="small">${esc(d.copy.followDetail)}</div></div>
 <div class="separate"><div class="cap">Different test · Swap omission</div><b>${esc(d.copy.omissionTitle)}</b><div class="small">${esc(d.copy.omissionDetail)}</div></div>
 </aside>
 <div class="case-details">${identities()}${limits()}</div>`;
}
const R=d.reversal;
function timeline(){
 return `<article class="panel"><div class="cap">Synchronized original evidence</div><h2>Swaps by minute</h2><div class="small">Both pool lanes, same count scale. Bars are counts, not price or sentiment.</div>
 <div class="swaps-wrap"><div class="swaps-labels" aria-hidden="true"><span></span><span>A<span class="long"> / ${esc(d.copy.venueA)}</span></span><span>B<span class="long"> / ${esc(d.copy.venueB)}</span></span><span class="long">Direction</span></div>
 <div class="swaps-grid" id="timeline" role="group" aria-label="Select a holdout minute" data-pos="0"><div class="cursor" aria-hidden="true"></div>
 ${R.minutes.map((m,j)=>`<div class="slot" data-slot="${j}">
  ${minbtn(m,j,0,'r')}<div class="bar-cell" aria-hidden="true"><i class="bar" data-count="${m.a}"><span class="count">${m.a}</span></i></div>
  <div class="bar-cell" aria-hidden="true"><i class="bar b" data-count="${m.b}"><span class="count">${m.b}</span></i></div>${arrow(m.dir)}
 </div>`).join('')}</div></div>
 <p class="min-detail tile-rule" id="rdetail">${minCopy(R.minutes[0])}</p>
 <div class="small">↑ B above A · ↓ B below A · A ${esc(d.copy.venueA)} / B ${esc(d.copy.venueB)}</div>
 <p class="mark-key">◇ Selected exclusions are marked at ${esc(d.copy.events)} seconds. Original bars stay intact.</p><details class="drawer count-table"><summary>Read the original counts as a table</summary><div class="drawer-content twrap"><table><thead><tr><th scope="col">Minute UTC</th><th scope="col">Pool A</th><th scope="col">Pool B</th><th scope="col">Direction</th></tr></thead><tbody>${R.minutes.map(m=>`<tr><th scope="row">${m.t}</th><td>${m.a}</td><td>${m.b}</td><td>${labeldir(m.dir)}</td></tr>`).join("")}</tbody></table></div></details>
 </article>`;
}
function sensitivity(){
 return `<article class="panel sensitivity"><div class="cap">Sensitivity · Derived comparison</div><h2>Remove the largest swap</h2><p class="small">Largest by base amount per pool. Event ID breaks ties.</p><div class="segments" role="group" aria-label="Swap omission">${opt.map(([k,l])=>`<button type="button" class="control" data-omit="${k}" aria-pressed="${k==='all'}">${l}</button>`).join('')}</div>
 <div class="dual"><section aria-label="Original result"><div class="small">Original · all swaps</div><div class="figure">${R.bp} <small>bp</small></div><div class="small">${R.numeric<0?'B below A':'B above A'} · ${R.agree}/${R.matched} agree</div><div class="copy-row">${stamp(R.verdict,'fragile')}</div></section>
 <section class="derived" id="derived" aria-label="Selected sensitivity result"></section></div>
 <p class="result-meaning" id="resultmeaning"></p><div class="marker-details" id="marker-details"></div>
 <p class="small tile-rule">Original verdict remains ${esc(R.verdict)}. Minutes retained are not necessarily minutes agreeing.</p>
 </article>`;
}
function reversal(){
 return band(d.copy.reversalKicker,d.copy.reversalTitle,d.copy.reversalLead)
 + `<div class="pair"><span class="cap">${esc(d.copy.reversalTag)}</span><span class="small">${R.counts[0]} A / ${R.counts[1]} B original swaps</span></div>
 <div class="reversal">${timeline()+sensitivity()}</div>
 <div class="case-details">${identities()}${limits()}</div>`;
}
function withheld(){
 return band('03 / Incomplete acquisition',d.copy.withheldTitle,d.copy.withheldLead)
 + `<div class="pair"><span class="cap">${esc(d.copy.withheldTag)}</span><span class="small">${esc(d.copy.withheldNote)}</span></div>
 <div class="withheld-panels">
  <article class="panel seam"><div class="cap">Source coverage · Pool A / ${esc(d.copy.venueA)}</div><div class="big-n">${d.refusal.count}</div><h2>Distinct trades returned</h2><div class="small">${d.refusal.pages} pages received. The last cursor was not terminal.</div>
  <div class="pages" aria-label="Pages received; continuation still available">${Array.from({length:d.refusal.pages},(_,i)=>`<div class="pagebox">P${i+1}</div>`).join('')}<div class="pagebox open" aria-hidden="true">···</div></div>
  <div class="small">Continuation available · Total coverage unknown.</div></article>
  <article class="panel article refusal-in"><div class="cap ember">Evidence verdict</div><div class="no-number">Withheld.</div>
  <p class="muted">The audit did not calculate a gap or sensitivity result. It did not substitute a previous price.</p>
  <div class="alertbox"><strong>This is incomplete coverage, not inactivity.</strong><p class="small">A different, complete acquisition can support its own result. It cannot retroactively qualify this read.</p></div></article>
 </div>
 <div class="case-details">${identities()}${limits()}</div>`;
}

function scenarios(){
 return opt.slice(1).map(([k,label])=>{
  const v=R.variants[k], keys=k==='both'?['a','b']:[k], flipped=R.rev.includes(k);
  const rows=keys.map(l=>{
   const m=R.excluded[l], slot=R.minutes.findIndex(x=>x.t===m.utc.slice(0,5)), n=Number(m.utc.slice(6,8));
   if(slot<0||!Number.isInteger(n)||n<0||n>59) throw Error('Unbound omission marker');
   return [l,m,slot,n];
  });
  return `<template id="omit-${k}"><div class="small">Derived · ${esc(label)}</div><div class="figure">${v.bp} <small>bp</small></div><div class="small">${labeldir(v.dir)} · ${v.retained}/${R.matched} original shared minutes retained</div></template>
  <template id="meaning-${k}">${flipped?'Strict sign reversal · '+labeldir(R.numeric<0?'down':'up')+' → '+labeldir(v.dir):'Same direction as the original result.'}</template>
  <template id="marks-${k}">${rows.map(([l,m])=>`<div>◇ Pool ${l.toUpperCase()} · ${m.utc} UTC · ${m.share} of its base quantity</div>`).join('')}</template>
  <template id="diamonds-${k}">${rows.map(([l,m,slot,n])=>`<span class="diamond" data-at="${slot}" data-second="${n}" data-side="${l}" aria-hidden="true"></span>`).join('')}</template>`;
 }).join('');
}
const initial='<template id="omit-all"><div class="small">Selected sensitivity</div><div class="science"><strong>No swaps omitted</strong><br>Select an omission to test the same window.</div></template>';
return {primary:finding(),templates:`<template id="scene-0">${finding()}</template><template id="scene-1">${reversal()}</template><template id="scene-2">${withheld()}</template>${initial}${scenarios()}`};
}
