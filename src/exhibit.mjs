import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {scenes} from './exhibit-scenes.mjs';
const get=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const image=p=>'data:image/png;base64,'+readFileSync(new URL(p,import.meta.url)).toString('base64');
const icon=()=>'<link rel="icon" href="'+image('../assets/lerova-logo.png')+'">';
const expect=(ok,label)=>{if(!ok)throw Error('Invalid exhibit projection: '+label);};
const text=s=>typeof s==='string'&&s.length>0&&s.length<=512&&!/[<>&\x00-\x1f]/.test(s);
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keys=(o,k)=>o&&Object.keys(o).sort().join()===k.split(' ').sort().join();
const hh=s=>typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
const num=(n,max=200)=>Number.isInteger(n)&&n>=0&&n<=max;
export const LEASE_TOKEN='__ARCHIVE_NOT_AFTER__';
export const ATTRIBUTION='<span>Powered by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">CoinGecko</a> · On-chain data provided by <a href="https://www.geckoterminal.com/" target="_blank" rel="noopener noreferrer">GeckoTerminal</a></span>';
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const h64=s=>createHash('sha256').update(s).digest('base64');
function csp(css,js){return "default-src 'none'; img-src data:; style-src 'sha256-"+h64(css)+"'; script-src 'sha256-"+h64(js)+"'; base-uri 'none'; form-action 'none'; object-src 'none'";}
export function validate(d){
 expect(keys(d,'edition identity pilot reversal refusal copy')&&['fixture','archive'].includes(d.edition),'root');
 expect(keys(d.identity,'a b base quote')&&Object.values(d.identity).every(s=>text(s)&&/^[A-Za-z0-9_]{3,80}$/.test(s)),'identity');
 expect(new Set(Object.values(d.identity)).size===4,'distinct IDs');
 expect(d.edition==='archive'?Object.values(d.identity).every(s=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)):Object.values(d.identity).every(s=>s.startsWith('FIXTURE_')),'identity edition');
 const titles=['findingTitle','reversalTitle','withheldTitle'];
 const copyKeys=titles.concat('venueA venueB base quote findingLead pilotTag followLabel followTitle followDetail omissionTitle omissionDetail events reversalKicker reversalLead reversalTag withheldLead withheldTag withheldNote'.split(' '));
 expect(keys(d.copy,copyKeys.join(' '))&&copyKeys.every(k=>text(titles.includes(k)?d.copy[k].replace(/<br>|<\/?em>/g,''):d.copy[k])),'copy');
 expect(keys(d.refusal,'count pages')&&num(d.refusal.count,50000)&&num(d.refusal.pages,10)&&d.refusal.count>0&&d.refusal.pages>0,'refusal');
 expect(Array.isArray(d.pilot)&&d.pilot.length===2,'pilot');
 const bp=s=>typeof s==='string'&&/^[+−]\d{1,4}\.\d\d$/.test(s);
 const directions=['up','down','flat'];
 for(const [i,w] of [...d.pilot,d.reversal].entries()){
  expect(keys(w,'t end bp numeric verdict agree matched counts minutes'+(i===2?' rev variants excluded':''))&&hh(w.t)&&hh(w.end)&&bp(w.bp)&&Number.isFinite(w.numeric)&&w.numeric!==0&&text(w.verdict),'original facts');
  expect(w.bp===(w.numeric<0?'−':'+')+Math.abs(w.numeric).toFixed(2),'printed original matches');
  expect(Array.isArray(w.counts)&&w.counts.length===2&&w.counts.every(x=>num(x,50000))&&Array.isArray(w.minutes)&&w.minutes.length===5,'five enclosed minutes');
  const total=s=>60*Number(s.slice(0,2))+Number(s.slice(3,5));
  expect(w.minutes.every((m,j)=>keys(m,'t a b dir')&&hh(m.t)&&total(m.t)===(total(w.t)+j)%1440&&num(m.a,1000)&&num(m.b,1000)&&directions.includes(m.dir))&&total(w.end)===(total(w.t)+5)%1440,'ordered minute grid');
  expect(w.counts.every((x,j)=>x===w.minutes.reduce((s,m)=>s+m[j?'b':'a'],0))&&num(w.matched,5)&&num(w.agree,w.matched)&&w.matched===w.minutes.filter(m=>m.a>0&&m.b>0).length&&w.agree===w.minutes.filter(m=>m.a>0&&m.b>0&&m.dir===(w.numeric<0?'down':'up')).length,'count and agreement conservation');
  if(i!==2) continue;
  expect(keys(w.variants,'a b both')&&keys(w.excluded,'a b')&&Array.isArray(w.rev)&&new Set(w.rev).size===w.rev.length,'sensitivity candidates');
  expect(Object.entries(w.variants).every(([k,v])=>keys(v,'bp dir retained')&&bp(v.bp)&&v.dir===(v.bp[0]==='−'?'down':'up')&&num(v.retained,w.matched)&&w.rev.includes(k)===(Number(v.bp.slice(1))>0&&((w.numeric<0)!==(v.bp[0]==='−')))),'strict sign and retained semantics');
  expect(Object.values(w.excluded).every(m=>keys(m,'utc share')&&typeof m.utc==='string'&&/^\d\d:\d\d:[0-5]\d$/.test(m.utc)&&w.minutes.some(z=>z.t===m.utc.slice(0,5))&&typeof m.share==='string'&&/^\d{1,3}\.\d{3}%$/.test(m.share)&&parseFloat(m.share)<=100),'marker position');
 }
 expect(d.pilot[0].end===d.pilot[1].t,'adjacent windows');
 return d;
}
export function renderExhibit(data){
 const d=validate(data), archive=d.edition==='archive', js=get('./exhibit-ui.js');
 const numer=(e,k,v)=>e+'{--'+k+':'+v+'}';
 let css=get('./exhibit.css')+d.pilot.map((w,i)=>numer('.gap-fill-'+i,'width',Math.min(100,Math.abs(w.numeric)*2).toFixed(5)+'%')).join('');
 css+=Array.from({length:5},(_,i)=>numer('#timeline[data-pos="'+i+'"]','pos',i)).join('');
 css+=[...new Set(d.reversal.minutes.flatMap(m=>[m.a,m.b]))].map(v=>numer('.bar[data-count="'+v+'"]','c',v)).join('');
 css+=Object.values(d.reversal.excluded).map(m=>Number(m.utc.slice(6))).map(s=>numer('.diamond[data-second="'+s+'"]','time',(100*s/60).toFixed(6)+'%')).join('');
 css+='.diamond[data-side="a"]{--lane:102px}.diamond[data-side="b"]{--lane:161px}';
 const labels={
  MARK:image('../assets/lerova-logo.png'),WORD:image('../assets/lerova-wordmark.png'),
  BADGE:archive?'DATED RESEARCH EXHIBIT':'SYNTHETIC DEMO',
  STAMP:archive?'Archived provider evidence · Provisional':'Fictional markets · Not live evidence',
  START:'',FOOT:archive?'<span>Dated research · Not live or executable · No independent Solana finality · <a href="/citation">Citation</a></span>'+ATTRIBUTION:'<span>Synthetic demonstration · All data invented · No market data or network needed.</span>'
 };
 const shell=get('./exhibit-shell.html').replace(/@@([A-Z]+)@@/g,(_,k)=>labels[k]);
 const header=archive?'<meta name="exhibit-not-after" content="'+LEASE_TOKEN+'">':'';
 const template=scenes(d);
 return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+icon()+header+
 '<meta http-equiv="Content-Security-Policy" content="'+csp(css,js)+'"><title>LEROVA · Solana Pool Evidence Audit · '+(archive?'Dated research exhibit':'Synthetic demonstration')+'</title><style>'+css+'</style></head><body data-edition="'+d.edition+'">'+shell+
 '<noscript><div class="shell">This presentation requires JavaScript. No market requests are made.</div></noscript>'+template.templates+'<script>'+js+'</script></body></html>\n';
}
export function citationPage({heading,identity,body,archived}){
 expect(text(heading)&&Array.isArray(identity)&&identity.every(x=>Array.isArray(x)&&x.length===2&&x.every(text))&&Array.isArray(body)&&body.every(text),'citation inputs');
 const js=archived?get('./citation-cutoff.js'):'';
 const css='html{background:#f5f1eb;color:#101724;font:18px/1.55 system-ui,sans-serif}main{max-width:48rem;margin:auto;padding:2rem 1rem}h1{line-height:1.1}code{overflow-wrap:anywhere}a{color:#563318}@media print{main{padding:0}a{color:black}}';
 const header=archived?'<meta name="exhibit-not-after" content="'+LEASE_TOKEN+'">':'';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+icon()+header+'<meta http-equiv="Content-Security-Policy" content="'+csp(css,js)+'"><title>'+safe(heading)+'</title><style>'+css+'</style></head><body><main'+(archived?' hidden':'')+'><p>'+(archived?'DATED RESEARCH EXHIBIT · ARCHIVED PROVIDER EVIDENCE':'SYNTHETIC FIXTURE · NOT MARKET EVIDENCE')+'</p><h1>'+safe(heading)+'</h1><dl>'+identity.map(([k,v])=>'<dt>'+safe(k)+'</dt><dd><code>'+safe(v)+'</code></dd>').join('')+'</dl>'+body.map(v=>'<p>'+safe(v)+'</p>').join('')+(archived?'<p>'+ATTRIBUTION+'</p>':'')+'</main>'+(archived?'<script>'+js+'</script>':'')+'</body></html>\n';
}
