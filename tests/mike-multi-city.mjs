import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import {idxSearchDecision,sanitize} from '../lib/ace-full/chat.js';
import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
const plain=JSON.parse(JSON.stringify({city:'Chandler,Gilbert',story:1,beds:4,pool:'private',max:800000}));
const cases=['yeah I need a Chandler and Gilbert area single story with a pool four bedrooms','Chandler or Gilbert single story with a pool and at least four bedrooms','I’m thinking both Gilbert and Chandler, four bedrooms, single story with a private pool','Chandler, Gilbert and Mesa, 4 bedrooms single story private pool'];
let count=0;
for(const p of cases){
 const a=fake();await ready();let prev='';async function ask(t,goal='buyer',action='answer',pending='none'){a.plans.splice(0);a.plans.push({reply:'Would you like to talk financing?',goal,action,pending});const s=await a.ask(t);let part=s.slice(prev.length);prev=s;return part;}
 await ask('I need to buy a house');
 await ask(p);await ask('keep it under 800,000');
 const prefs=JSON.parse(vm.runInContext('JSON.stringify(buyerProfile.preferences)',a.c));
 assert.equal(prefs.max,800000);assert.equal(prefs.beds,4);assert.equal(prefs.story,1);assert.equal(prefs.pool,'private');assert.ok(prefs.city.includes('Chandler')&&prefs.city.includes('Gilbert'),JSON.stringify(prefs));
 await ask("I'd like to see the homes",'seller','answer','none');
 const last=a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link').at(-1);
 assert.ok(last,'explicit show request must not rely on a model choosing search');
 assert.equal(last.data.criteria.city,prefs.city);assert.equal(last.data.criteria.max,800000);assert.equal(last.data.criteria.beds,4);assert.equal(last.data.criteria.pool,'private');assert.equal(last.data.criteria.story,1);
 count++;
}
for(const q of ["I'd like to see the homes",'like to look at available listings','show me the homes','can you show me available properties']){
 const d=sanitize({prompt:q,profile:{preferences:plain},history:[{role:'user',content:cases[0]},{role:'assistant',content:'What price?'}]});
 assert.equal(d.profile.preferences.city,'Chandler,Gilbert');
 const x=idxSearchDecision(d);assert.equal(x.type,'idx-link');assert.deepEqual(x.criteria,plain);count++;
}
const src=readFileSync(new URL('../lib/idx-search.ts',import.meta.url),'utf8');
const p=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(src)).toString('base64'));
for(const city of ['Chandler,Gilbert','Gilbert,Chandler,Mesa','chandler, gilbert']){assert.equal(p.parseSearchCriteria({city}).errors.length,0);count++}
for(const city of ['Chandler,Chandler','Chandler,Tucson','Chandler,','Chandler,Gilbert,Mesa,Tempe,Phoenix,Scottsdale',"Chandler Or 1 Eq 1"]){assert.ok(p.parseSearchCriteria({city}).errors.length);count++}
let s=readFileSync(new URL('../lib/spark-idx.ts',import.meta.url),'utf8');
s=s.replace(/import \{ EAST_VALLEY_CITIES,[^\n]+\n/,'const EAST_VALLEY_CITIES='+JSON.stringify(p.EAST_VALLEY_CITIES)+';\n').replace(/import \{ ADVANCED_KEYS,[^\n]+\n/,'const ADVANCED_KEYS=[],advancedTerms=()=>[],resolveAdvancedOptions=()=>({}),EMPTY_ADVANCED={};\n').replace(/import \{ publicDetailMetadata,[^\n]+\n/,'const publicDetailMetadata=()=>[],publicDetailLabels=()=>({}),projectDetailFields=()=>({});\n');
const spark=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(s)).toString('base64'));
const profile={mlsId:'123',residentialType:'A',searchFields:['MlsId','PropertyType','StandardStatus','City','ListPrice','BedsTotal','StoriesTotal','PoolPrivateYN'],displayFields:['City','ListPrice'],poolFilter:{field:'PoolPrivateYN',value:true}};
const url=spark.buildSparkQuery({city:'Chandler,Gilbert',maxPrice:800000,beds:4,stories:1,pool:'private'},profile);
const f=url.searchParams.get('_filter');assert.match(f,/\(City Eq 'Chandler' Or City Eq 'Gilbert'\)/);for(const pat of [/ListPrice Le 800000/,/BedsTotal Ge 4/,/StoriesTotal Eq 1/,/PoolPrivateYN Eq true/])assert.match(f,pat);count++;
console.log(JSON.stringify({passed:count,failed:0}));
