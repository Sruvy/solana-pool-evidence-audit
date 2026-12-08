import {calculate} from './calculation.mjs';
// All names, timestamps, IDs, quantities and trial outcomes here are invented.
const start=Date.parse('2031-04-07T09:00:00Z'), iso=ms=>new Date(ms).toISOString();
function sides(index){
  const origin=start+index*300000;
  const generate=(p)=>Array.from({length:5},(_,i)=>{
    const base=(p===0&&i===2&&index===1)?10000n:BigInt(400+i*25+(p?35:0));
    const unitPrice=index===0?(p===0?10000n:10019n):(p===0?(i===2?9910n:10000n):(i<2?10035n:9982n));
    return [{id:'fiction-'+p+'-'+i,utc:iso(origin+i*60000+16000+p*1000),baseAtoms:String(base),quoteAtoms:String(base*unitPrice)},
      {id:'fiction-extra-'+p+'-'+i,utc:iso(origin+i*60000+41000),baseAtoms:'45',quoteAtoms:String(45n*unitPrice)}];
  }).flat();
  return [generate(0),generate(1)];
}
const result=Array.from({length:2},(_,i)=>calculate({start:iso(start+i*300000),end:iso(start+(i+1)*300000)},sides(i)));
export const fixture = {
  mode:'fixture', pair:'EMBER / QUOTE',
  poolNames:['Fictional venue A','Fictional venue B'],poolIds:['FIXTURE_POOL_A_NOT_AN_ADDRESS','FIXTURE_POOL_B_NOT_AN_ADDRESS'],
  mints:['FIXTURE_EMBER_MINT','FIXTURE_QUOTE_MINT'], windows:result,
  follow:'Holdout replication is not evaluated in this fictional example.',
  withheld:{pair:'OTHER / QUOTE',poolNames:['Fictional venue C','Fictional venue D'],poolIds:['FIXTURE_POOL_C_NOT_AN_ADDRESS','FIXTURE_POOL_D_NOT_AN_ADDRESS'],mints:['FIXTURE_OTHER_MINT','FIXTURE_QUOTE_MINT'],
    start:iso(start),end:iso(start+300000),reason:'In this synthetic scenario, the reported quote amounts do not resolve to whole atomic units.'}
};
