import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL(n,import.meta.url));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>x?esc(x)+' bp':'Unavailable';
const span=t=>esc(t.slice(11,16));
const times=w=>span(w.start)+'–'+span(w.end)+' UTC';
const date=w=>esc(w.start.slice(0,10))+' UTC';
const names={all:'All swaps',a:'Omit A',b:'Omit B',both:'Omit both'};
const to64=x=>x.toString('base64');
const hash=s=>createHash('sha256').update(s).digest('base64');
const logo=to64(read('../assets/lerova-logo.png')),word=to64(read('../assets/lerova-wordmark.png'));
const button=(caption,route,kind='')=>'<button class="'+kind+'" data-route="'+esc(route)+'">'+esc(caption)+'</button>';
const title=(k,h)=>'<p class="kicker">'+esc(k)+'</p><h1 tabindex="-1">'+esc(h)+'</h1>';
const shortClass=v=>v.startsWith('Supported')?'supported':v==='Fragile'?'fragile':'neutral';
const source=d=>d.mode==='archived'?
  '<p class="source"><strong>Powered by <a href="https://www.coingecko.com/en/api">CoinGecko</a></strong> · On-chain data provided by <a href="https://www.geckoterminal.com/">GeckoTerminal</a> · Historical provider index, not independently verified Solana finality.</p>':
  '<p class="source"><strong>SYNTHETIC FIXTURE · OFFLINE VALIDATION · NOT LIVE MARKET EVIDENCE</strong> · No provider data in this example.</p>';
const brand='<div class="brand"><img class="mark" src="data:image/png;base64,'+logo+'" alt=""><img class="word" src="data:image/png;base64,'+word+'" alt="LEROVA"><span>RESEARCH LABS</span></div>';
const badge=(v)=>'<span class="badge '+shortClass(v)+'">'+esc(v)+'</span>';
const follow=d=>'<aside class="follow"><strong>PREDECLARED FOLLOW-UP</strong><p>'+esc(d.follow)+'</p></aside>';
const identity=d=>'<div class="identity">'+[...d.poolIds.map((v,i)=>[d.poolNames[i],v]),['Base mint',d.mints[0]],['Quote mint',d.mints[1]]].map(([k,v])=>
  '<div><span>'+esc(k)+'</span><code tabindex="0">'+esc(v)+'</code><button data-copy="'+esc(v)+'" aria-label="Copy '+esc(k)+' address">Copy</button></div>').join('')+'</div>';
const description=(w)=>w.matches===w.shared&&w.shared>=3?'All shared minutes agree.':
  'Only '+w.matches+' of '+w.shared+' shared minutes agree with this direction.';
const classification=d=>d.mode==='archived'?'ARCHIVED PROVIDER EVIDENCE · PROVISIONAL':'SYNTHETIC FIXTURE · OFFLINE VALIDATION';

function findingCards(d,controls=true){
  const bound=Math.max(1,...d.windows.map(w=>Math.abs(Number(w.gap.replace('−','-')))));
  return '<div class="windows">'+d.windows.map((w,i)=>{
    const value=Math.abs(Number(w.gap.replace('−','-')));
    const ticks=w.time.map(m=>'<li class="'+(m.dir===null?'unknown':m.dir===w.dir?'agree':'vary')+'"><b>'+span(m.utc)+'</b><span>'+(m.dir===null?'No overlap':m.dir===w.dir?'Agrees':'Differs')+'</span></li>').join('');
    return '<article class="window '+shortClass(w.verdict)+'"><p class="kicker">WINDOW 0'+(i+1)+'</p><h2>'+times(w)+'</h2><p class="metric">'+fmt(w.gap)+'</p>'+
      '<p>'+esc(w.dir)+' · original signed gap</p><meter min="0" max="'+bound+'" value="'+value+'" aria-label="Gap magnitude on common scale"></meter>'+
      '<div class="verdict">'+badge(w.verdict)+'<span>'+w.matches+'/'+w.shared+' agreeing</span></div><ol class="mini" aria-label="Original shared minute directions">'+ticks+'</ol>'+
      '<p class="note">Indexed swaps A / B · '+w.counts.join(' / ')+'</p>'+(controls?button('Inspect window','inspect'+i,'primary'):'')+'</article>';
  }).join('')+'</div><p class="seam-label">Shared seam · '+span(d.windows[0].end)+' UTC</p>';
}
function finding(d){
  return '<div class="hero">'+title(classification(d),'A wider gap. Weaker evidence.')+
    '<p>'+esc(d.pair)+' · '+esc(d.poolNames.join(' vs '))+' · '+date(d.windows[0])+'</p>'+source(d)+'</div>'+
    findingCards(d)+follow(d)+'<details><summary>Exact pool and mint identities</summary>'+identity(d)+'</details>';
}
function windowInspect(d,i,stage=false){
  const w=d.windows[i],max=Math.max(1,...w.time.flatMap(m=>[m.a??0,m.b??0]));
  const first=Math.max(0,w.time.findIndex(m=>m.dir!==null));
  const mins=w.time.map((m,j)=>{
    const count=k=>Number.isSafeInteger(m[k])?m[k]:null;
    return '<div class="minute"><button data-minute="'+j+'" aria-pressed="'+(j===first)+'" tabindex="'+(j===first?'0':'-1')+'" aria-label="'+span(m.utc)+' UTC">'+span(m.utc)+'</button>'+
      ['a','b'].map(k=>'<div class="track '+k+'">'+(count(k)===null?'<span>Unknown</span>':'<meter min="0" max="'+max+'" value="'+count(k)+'" aria-label="Pool '+k.toUpperCase()+' · '+count(k)+' indexed swaps"></meter><span>'+count(k)+'</span>')+'</div>').join('')+
      '<div class="marker-track">'+['a','b'].map((k,row)=>{
        const offset=(Date.parse(w.largest[k].utc)-Date.parse(m.utc))/1000;
        if(offset<0||offset>=60)return '';
        const x=Number((offset+4).toFixed(3)), y=5+row*8;
        return '<svg class="marker" data-marker="'+k+'" viewBox="0 0 68 19" role="img" aria-label="Largest swap in pool '+k.toUpperCase()+' at '+esc(w.largest[k].utc)+'" hidden><path d="M'+x+' '+(y-3)+' l3 3 -3 3 -3 -3 Z"/></svg>';
      }).join('')+'</div></div>';
  }).join('');
  const rows=w.time.map(m=>'<tr><th scope="row">'+span(m.utc)+' UTC</th><td>'+esc(m.a??'Unknown')+'</td><td>'+esc(m.b??'Unknown')+'</td><td>'+esc(m.dir??'No shared direction')+'</td></tr>').join('');
  const detail=w.time.map((m,j)=>'<template data-detail="'+j+'"><strong>'+span(m.utc)+' UTC</strong> · A '+esc(m.a??'unknown')+' / B '+esc(m.b??'unknown')+' indexed swaps · '+esc(m.dir??'No shared direction')+'</template>').join('');
  const excerpt=namesKey=>{
    const s=w.scenarios[namesKey],keys=namesKey==='both'?['a','b']:namesKey==='all'?[]:[namesKey];
    const markers=keys.join(',');
    const events=keys.map(k=>'<p>Pool '+k.toUpperCase()+' · '+esc(w.largest[k].utc.slice(11,19))+' UTC · '+esc(w.largest[k].share)+' of base amount</p>').join('');
    return '<template data-scenario="'+namesKey+'" data-positions="'+markers+'"><p class="kicker">'+(namesKey==='all'?'ORIGINAL · ALL':'DERIVED COUNTERFACTUAL')+'</p>'+
      '<p class="derived">'+fmt(s.gap)+'</p><p>'+esc(s.dir??'Unavailable')+'</p>'+events+
      '<p>'+s.retained+'/'+w.shared+' original shared minutes retained · fixed set direction '+esc(s.fixed??'unavailable')+'</p>'+
      '<p class="note">Retained minutes are not minute agreement. The original result does not change.</p></template>';
  };
  const original='<div class="original"><p class="kicker">ORIGINAL RESULT · NEVER REPLACED</p><p class="derived">'+fmt(w.gap)+'</p><div class="verdict">'+badge(w.verdict)+'<span>'+w.matches+'/'+w.shared+' agreeing</span></div><p class="note">'+esc(description(w))+'</p></div>';
  return title('WINDOW 0'+(i+1)+' · '+classification(d),'Inspect the evidence')+'<p>'+date(w)+' · '+times(w)+' · '+esc(d.pair)+'</p>'+source(d)+
    '<div class="investigator" data-inspector data-default-minute="'+first+'"><section class="panel"><h2>Original indexed swaps</h2><p class="note">Pool A '+esc(d.poolNames[0])+' · Pool B '+esc(d.poolNames[1])+' · both lanes use one scale</p><div class="minutes">'+mins+'</div>'+
    '<p class="minute-detail" aria-live="polite" data-minute-detail></p>'+detail+
    '<details><summary>Read the minute table</summary><table><caption>Original minute counts and direction</caption><thead><tr><th>Minute</th><th>Pool A</th><th>Pool B</th><th>Direction</th></tr></thead><tbody>'+rows+'</tbody></table></details></section>'+
    '<section class="panel sensitivity"><h2>Largest-swap sensitivity</h2>'+original+'<div class="omissions" role="group" aria-label="Omission scenario">'+Object.entries(names).map(([k,v])=>'<button data-omit="'+k+'" aria-pressed="'+(k==='all')+'">'+esc(v)+'</button>').join('')+'</div>'+
    '<div aria-live="polite" class="scenario" data-scenario-slot></div>'+Object.keys(names).map(excerpt).join('')+'</section></div>'+
    (!stage?'<details><summary>Exact identities and method</summary>'+identity(d)+'<p class="note">VWAP uses total quote divided by total base, in matching units. Signed gap is (B − A) / A × 10,000. Largest means highest base amount; the original consistent ID breaks ties.</p></details>':'');
}
function withheld(d){
  const w=d.withheld;
  return title('DISTINCT MARKET · '+classification(d),'Withheld. No usable comparison.')+
    '<p>'+esc(w.pair)+' · '+date(w)+' · '+times(w)+'</p>'+
    '<article class="panel refusal"><p class="kicker">AMOUNT PRECISION · NOT A NO-TRADE FINDING</p><h2>No rounding to force a gap.</h2><p>'+esc(w.reason)+'</p><p>No price, difference, minute plot, omission or carried-forward value is shown for this case.</p></article>'+
    '<details><summary>Exact withheld-market identities</summary>'+identity(w)+'</details>'+source(d);
}
export function reportBody(d){return title(classification(d),'Adjacent-window research citation')+
  '<p>'+esc(d.pair)+' · '+date(d.windows[0])+' · Solana exact-pool comparison</p>'+source(d)+identity(d)+
  '<p>Windows include start and exclude end. Basis: total quote divided by total base. Signed gap: (B − A) / A × 10,000 basis points. Shared minutes have observations in both pools; agreement means the direction matches the full window.</p>'+
  '<h2>Original and derived results</h2><div class="report-windows">'+d.windows.map(w=>'<section><h3>'+times(w)+'</h3><p>Original '+fmt(w.gap)+' · '+esc(w.verdict)+' · '+w.matches+'/'+w.shared+' original shared minutes agreeing · '+w.counts.join('/')+' indexed swaps A/B.</p>'+
    '<p>Derived largest swap tests. Omit A '+fmt(w.scenarios.a.gap)+', omit B '+fmt(w.scenarios.b.gap)+', omit both '+fmt(w.scenarios.both.gap)+'.</p>'+
    (w.retrieved?'<p>Retrieval UTC A '+esc(w.retrieved[0])+' / B '+esc(w.retrieved[1])+'. Observed A '+esc(w.observed[0].join(' → '))+' / B '+esc(w.observed[1].join(' → '))+'. Source cursors reached terminal state.</p>':'')+'</section>').join('')+'</div>'+
  follow(d)+(d.mode==='archived'?'<p><a href="https://docs.coingecko.com/reference/pool-trades-contract-address-range">Exact historical range endpoint and cursor contract</a>. Recorded windows, not live or executable quotes, causal evidence, market-wide prevalence, or independently complete Solana history.</p>':'<p>Fictional inputs are for offline usability and calculation checks only.</p>');
}
const templates=d=>[
  ['finding',finding(d)],
  ['inspect0',windowInspect(d,0)],['inspect1',windowInspect(d,1)],
  ['withheld',withheld(d)],['report',reportBody(d)],
  ['stage0',title('01 / EXACT MARKET · '+classification(d),'Can you cite this gap?')+'<p>'+esc(d.pair)+' · '+date(d.windows[0])+' · Two identical price bases, adjacent five-minute UTC windows.</p>'+identity(d)+source(d)],
  ['stage1',title('02 / ADJACENT WINDOWS · '+classification(d),'The larger number had weaker support.')+findingCards(d,false)+follow(d)+source(d)],
  ['stage2',windowInspect(d,1,true)],
  ['stage3',withheld(d)+'<div class="next-report"><p>Separate '+(d.mode==='archived'?'archived-window':'synthetic-window')+' citation. It is not the withheld case’s report.</p>'+button('Open separate citation','report','primary')+'</div>']
].map(([k,v])=>'<template id="view-'+k+'">'+v+'</template>').join('');
function page(body,d,{script='',printing=false}={}){
  const s=read('./style.css').toString('utf8');
  const policy="default-src 'none'; style-src 'sha256-"+hash(s)+"'; "+(script?"script-src 'sha256-"+hash(script)+"'; ":"")+"img-src data:; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'";
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow,noarchive">'+
    '<meta http-equiv="Content-Security-Policy" content="'+esc(policy)+'"><title>Solana Pool Evidence Audit'+(printing?' · Research citation':'')+
    '</title><style>'+s+'</style></head><body>'+body+(script?'<script>'+script+'</script>':'')+'</body></html>\n';
}
export function renderExperience(d){
  if(d.mode!=='fixture'&&d.mode!=='archived')throw Error('EVIDENCE_CLASS_NOT_SET');
  const archived=d.mode==='archived';
  const head='<a class="skip" href="#main">Skip to content</a><header class="top"><div class="shell mast">'+brand+
    '<nav aria-label="Research views">'+button('Finding','finding')+button('Withheld case','withheld')+button('Presentation','stage0','launch')+'</nav></div></header>';
  const footer='<footer class="shell">'+(archived?'PRIVATE QUALIFICATION ONLY · NOT AUTHORIZED FOR PUBLIC RELEASE':'SYNTHETIC FIXTURE · NOT LIVE MARKET EVIDENCE')+'</footer>';
  return page(head+'<main class="shell" id="main"><div id="work"></div><div id="nav-controls"></div><div class="sr" role="status" id="announcer"></div></main>'+footer+templates(d),d,{script:read('./interaction.js').toString('utf8')});
}
export function renderCitation(d){
  return page('<main class="print">'+brand+(d.mode==='archived'?'<p class="kicker">PRIVATE CITATION SPECIMEN · NOT APPROVED FOR DISTRIBUTION</p>':'')+reportBody(d)+'</main>',d,{printing:true});
}
