import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fixtureExhibit} from './src/fixture-exhibit.mjs';
import {renderExhibit,citationPage} from './src/exhibit.mjs';
const dir=resolve(process.argv[2]??'dist');
mkdirSync(dir,{recursive:true});
writeFileSync(join(dir,'index.html'),renderExhibit(fixtureExhibit));
writeFileSync(join(dir,'citation.html'),citationPage({heading:'Fictional pool audit · citation example',identity:[['Base',fixtureExhibit.identity.base],['Quote',fixtureExhibit.identity.quote]],body:['Invented fixtures illustrate UTC ranges and provenance. They are not sourced, live, or suitable for a market claim. The refusal scene supplies no comparison.'],archived:false}));
console.log('Standalone synthetic demo built. No network or credentials.');
