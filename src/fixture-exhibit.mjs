import {calculate} from './calculation.mjs';
import {fixture} from './fixture.mjs';
const epoch=Date.parse('2031-04-07T09:00:00Z');
const iso=t=>new Date(t).toISOString(), clock=s=>s.slice(11,16);
const directions=new Map([['B above A','up'],['B below A','down'],['Equal','flat'],[null,'flat']]);
function fictionalWindow(i){
 const start=epoch+i*300000;
 const rows=['a','b'].map((side,k)=>Array.from({length:5},(_,m)=>[0,1].map(j=>{
  const utc=iso(start+m*60000+(j?35:k?19:13)*1000);
  const giant=i===2&&j===0&&m===(k?1:3), b=giant?(k?3000:6000):500;
  const price=i===0?(k?10015:10000):i===1?(k?(m<2?10070:9999):10000):(k?(giant?10035:10030):(giant?10100:10000));
  return {id:'example-'+i+'-'+side+'-'+m+'-'+j,utc,baseAtoms:String(b),quoteAtoms:String(b*price)};
 })).flat());
 const w=calculate({start:iso(start),end:iso(start+300000)},rows);
 const a={t:clock(w.start),end:clock(w.end),bp:w.gap,numeric:Number(w.gap.replace('−','-')),verdict:w.verdict,
  agree:w.matches,matched:w.shared,counts:w.counts,minutes:w.time.map(m=>({t:clock(m.utc),a:m.a,b:m.b,dir:directions.get(m.dir)}))};
 if(i!==2)return a;
 const ks=['a','b','both'];
 return {...a,rev:ks.filter(k=>w.scenarios[k].dir!==w.dir&&w.scenarios[k].dir!=='Equal'),variants:Object.fromEntries(ks.map(k=>[k,{bp:w.scenarios[k].gap,dir:directions.get(w.scenarios[k].dir),retained:w.scenarios[k].retained}])),
  excluded:Object.fromEntries(['a','b'].map(k=>[k,{utc:w.largest[k].utc.slice(11,19),share:parseFloat(w.largest[k].share).toFixed(3)+'%'}]))};
}
export const fixtureExhibit={
 edition:'fixture',identity:{a:fixture.poolIds[0],b:fixture.poolIds[1],base:fixture.mints[0],quote:fixture.mints[1]},
 pilot:[fictionalWindow(0),fictionalWindow(1)],reversal:fictionalWindow(2),refusal:{count:37,pages:4},
 copy:{ venueA:'Fictional venue A',venueB:'Fictional venue B',base:'EMBER',quote:'QUOTE',events:'fictional',
 findingTitle:'A bigger gap.<br><em>Weaker evidence.</em>',findingLead:'Two fictional windows. A wider hypothetical gap has less agreement across shared minutes.',pilotTag:'Invented clock · Apr 07, 2031 · EMBER / QUOTE',
 followLabel:'Fictional demonstration · Not a study',followTitle:'No replication claim.',followDetail:'No follow-up market sessions were observed.',omissionTitle:'Sensitivity is a separate test.',omissionDetail:'The next scene uses independently invented rows.',
 reversalKicker:'02 / Synthetic sign reversal',reversalTitle:'One omission test.<br><em>The direction flips.</em>',reversalLead:'A third fictional window shows how a large synthetic swap can change the calculated sign without upgrading the original verdict.',reversalTag:'Invented clock · Apr 07, 2031 · 09:10–09:15 UTC',
 withheldTitle:'37 fixture records.<br><em>No comparison.</em>',withheldLead:'A fictional bounded reread ends while the simulated index still indicates more pages.',withheldTag:'Invented clock · Apr 07, 2031 · 09:00–09:05 UTC',withheldNote:'Separate fictional reread of the same fictional pair'}
};
