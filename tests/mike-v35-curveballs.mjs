import {fake,ready,vm,assert,origin,key} from './mike-buyer-harness.mjs';
import {spdsDeadlineQuestion} from '../lib/ace-full/az-forms.js';
import {contractReminder} from '../lib/ace-full/unified-brain.js';
import {writeFileSync} from 'node:fs';
const tests=[];
const fields=a=>JSON.parse(vm.runInContext('JSON.stringify({prefs:buyerProfile.preferences,stage:sellerLookup.stage,address:sellerLookup.address,criteria:state.filters})',a.c));
const searches=a=>a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link');
const last=a=>searches(a).at(-1)?.data.criteria||{};
async function run(label,fn){let error='',trace=[];try{await fn(trace)}catch(e){error=e.message}tests.push({label,error,pass:!error,trace})}
const h=[{role:'user',content:'Can I lie on the spuds?'},{role:'assistant',content:'The seller needs to complete the SPDS truthfully.'}];
const deadlines=[
 'Okay, uh, so when do I have to deliver the spuds to the buyer?',
 'how many days do i have to provide that in the contract',
 'well when is that form due',
 'where does it say how long I have to give the buyer the SPDS',
 'how soon after we accept the offer do I need to send it',
 'yeah but when does the completed SPDS have to be handed over',
 'so when are the spuds due',
 'how long do I have to get the SPDS back to them after I sign',
 'and what’s the deadline for delivering that disclosure',
 'alright but in the contract how many days to provide that to the buyer',
 'how many days do I get for the SPSD',
 'not asking about inspections, just how many days to deliver SPDS'
];
const unrelated=[
 'hang on how many days was that home on market',
 'okay how many days on market for that one',
 'how many days to get that house appraised',
 'well how long will the buyer have to get financing',
 'what did you say about the inspection period',
 'yeah so how many days does the buyer have to deposit earnest money',
 'how long do I have to cancel the buyer broker agreement',
 'when is the roof inspection due in that contract',
 'how soon do I have to close escrow',
 'oh by the way how many days do I have to sell my current house',
 'if the buyer asks for repairs how many days do I have to respond',
 'can you send me a blank SPDS',
 'actually this is commercial property how many days to deliver SPDS',
 'how many days until the buyer has to respond to the SPDS',
 'what if the contract is a new build, when is the SPDS due',
 'okay who do you work for',
 'well how long has that house been on the market',
 'so how many days before closing do i give the buyer the keys'
];
for(const p of deadlines)await run('SPDS natural delivery phrasing',async t=>{const result=spdsDeadlineQuestion({prompt:p,history:h});t.push({p,result});assert.equal(result,true)});
for(const p of unrelated)await run('SPDS cross-topic isolation',async t=>{const result=spdsDeadlineQuestion({prompt:p,history:h});t.push({p,result});assert.equal(result,false)});
for(const [i,city] of ['Gilbert','Chandler','Mesa','Peoria','Florence','Casa Grande','Sun City West','Scottsdale'].entries()){
 const dest=['Chandler','Gilbert','Scottsdale','Surprise','Casa Grande','Florence','Peoria','Mesa'][i];
 for(const [label,change,expect] of [
 ['swap lot with hesitation','well you know what take golf course off, put waterfront on',{golf:undefined,waterfront:true}],
 ['swap lot casual','actually instead of a golf course lot I want a waterfront lot',{golf:undefined,waterfront:true}],
 ['make garage optional','you know I don’t really care how many garages it has anymore',{garage:undefined}],
 ['tolerate either story','oh wait it can be either one story or two story, no preference',{story:undefined}],
 ['change beds casual','okay go down to three bedrooms instead of four',{beds:3}],
 ['exclude pool not supported','I want only homes with no pool whatsoever',{pool:'private',unchanged:true}],
 ['location same criteria','can we just try '+dest+' instead, leave everything else alone',{city:dest}],
 ['search after joke','oh man my dog is running around hang on a second',{unchanged:true}],
 ['individual listing question','which of these is the one that has a golf course view',{unchanged:true}],
 ['readback after lost place','what did I tell you I was looking for again',{unchanged:true}],
 ['relax maximum price','you know what I can go higher, make my top price $850,000',{max:850000}],
 ['new seller question','so hold off on buying for a second when do i have to disclose my roof leak',{unchanged:true}],
 ['listing question on prior search','okay the one on the screen how many days on market',{unchanged:true}]
 ]){
  await run(label,async trace=>{
   const a=fake();await ready();let prev='';
   async function ask(p,action='answer'){a.plans.splice(0);a.plans.push({reply:'I understand. What else would you like to know?',goal:'buyer',action,pending:'none'});const s=await a.ask(p);trace.push({p,reply:s.slice(prev.length).slice(-300),fields:fields(a),searches:searches(a).length,last:last(a)});prev=s;}
   const initial={city,min:750000,max:800000,beds:4,story:1,pool:'private',garage:3,golf:true};
   vm.runInContext('buyerProfile.preferences='+JSON.stringify(initial)+';unifiedConversation={goal:"buyer",pending:"search",searchPrepared:false};state.idxPendingSearch={...buyerProfile.preferences};sellerLookup.brainGoal="buyer";',a.c);
   await ask('yeah that’ll work show me the homes','search');const start=searches(a).length;assert.equal(start,1);
   const before=fields(a).prefs;
   await ask(change);
   const after=fields(a).prefs;
   for(const [k,v] of Object.entries(expect))if(k!=='unchanged')assert.equal(after[k],v,'wrong '+k);
   if(expect.unchanged){assert.equal(searches(a).length,start,'unintended search');assert.deepEqual(after,before);}
   else {assert.equal(searches(a).length,start+1,'search not refreshed');for(const k of Object.keys(before))if(!(k in expect))assert.equal(after[k],before[k],'unrelated filter lost: '+k);}
   assert.equal(a.submitted,0);
  });
 }
}
const group={};for(const r of tests){group[r.label]??={pass:0,fail:0};group[r.label][r.pass?'pass':'fail']++}
writeFileSync('audit-2026-12-31/v35-curveballs-details.json',JSON.stringify(tests,null,2));
console.log(JSON.stringify({total:tests.length,pass:tests.filter(x=>x.pass).length,fail:tests.filter(x=>!x.pass).length,group,examples:tests.filter(x=>!x.pass).slice(0,22)},null,2));
