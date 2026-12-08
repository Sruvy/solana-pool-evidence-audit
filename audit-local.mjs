// Intentionally separate from browser and default npm scripts. No real key or pool is bundled.
import {open} from 'node:fs/promises';
import {providerAudit,validateInput} from './src/local-provider-audit.mjs';

const args=process.argv.slice(2);
const guidance='Usage: node audit-local.mjs --permit-provider-read /path/to/audit-input.json\nSee docs/REPRODUCE.md. This is an interactive local read using your own authorized API access.';
if(args.length!==2||args[0]!=='--permit-provider-read'){
  console.log(guidance);
  process.exitCode=args.length?2:0;
}else if(!process.stdout.isTTY||!process.stdin.isTTY){
  console.error('A local interactive terminal is required. No requests were made.');process.exitCode=2;
}else{
  let input,fh,key=process.env.COINGECKO_API_KEY;
  try{
    if(typeof key!=='string'||!/^[A-Za-z0-9_-]{10,256}$/.test(key))throw Error('KEY');
    fh=await open(args[1],'r');
    const info=await fh.stat();if(!info.isFile()||info.size>16384)throw Error('INPUT');
    const bytes=Buffer.alloc(16385),read=await fh.read(bytes,0,bytes.length,0);
    if(read.bytesRead>16384)throw Error('INPUT');
    input=validateInput(JSON.parse(bytes.subarray(0,read.bytesRead).toString()));
  }catch{
    console.error('Set your authorized key in the environment and supply valid exact identities and an aligned five-minute UTC window closed for at least five minutes. No requests were made.');process.exitCode=2;
  }finally{await fh?.close();}
  if(input){
    const a=await providerAudit(input,{key,permit:true});
    console.log('LOCAL RESEARCH VIEW | Powered by CoinGecko API https://www.coingecko.com/en/api');
    console.log('On-chain data provided by GeckoTerminal https://www.geckoterminal.com/');
    console.log('Provider indexing only. Not independent Solana finality or an executable quote.');
    if(a.state==='withheld'){console.log(`WITHHELD (${a.reason}) · ${a.requests} request(s). No comparison shown.`);process.exitCode=3;}
    else{
      const {result:r}=a;
      console.log(`${r.start} → ${r.end} (end excluded)`);
      console.log(`A ${input.pools[0].dex} / ${input.pools[0].address}`);
      console.log(`B ${input.pools[1].dex} / ${input.pools[1].address}`);
      console.log(`Ordered SOLANA mints ${input.base} / ${input.quote}`);
      console.log('Method: provider-flagged trades retained and counted; no price is carried forward.');
      for(const [i,c] of a.coverage.entries())console.log(`Pool ${i?'B':'A'} coverage: ${c.pages} page(s), explicit terminal cursor, ${c.rows} unique trades, ${c.providerFlaggedRows} provider-flagged, ${c.duplicates} duplicate rows.`);
      console.log(`Original: ${r.gap} bp · ${r.verdict} · ${r.matches}/${r.shared} shared minutes agree`);
      for(const [label,id] of [['Omit largest A','a'],['Omit largest B','b'],['Omit both','both']]){
        const v=r.scenarios[id];console.log(`${label}: ${v.gap===null?'withheld':v.gap+' bp'} · ${v.retained}/${r.shared} original shared minutes retained`);
      }
      console.log(`Request count: ${a.requests}. No data file written.`);
    }
  }
}
