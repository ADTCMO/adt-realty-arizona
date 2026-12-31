import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const rows=[];
const state=a=>JSON.parse(vm.runInContext('JSON.stringify({criteria:state.filters,prefs:buyerProfile.preferences,stage:sellerLookup.stage,facts:sellerLookup.facts})',a.c));
const params=a=>Object.fromEntries(new URL(a.homesWindow.location.href).searchParams);
const searchCount=a=>a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link').length;
for(const city of ['Gilbert','Mesa','Scottsdale','Glendale','Peoria','Casa Grande','Florence','Surprise'])for(const confirm of ["absolutely that'd be great","yeah that sounds good","sure go ahead","yes","of course that would be great"]){
 const a=fake();await ready();let err='',trace=[];
 async function say(t){a.plans.splice(0);a.plans.push({reply:'Your current home search is unchanged. What else would you like to know?',goal:'buyer',action:'answer',pending:'none'});const before=searchCount(a);const txt=await a.ask(t);trace.push({text:t,criteria:state(a).criteria,events:searchCount(a)-before,url:a.homesWindow.location.href,reply:txt.slice(-220)});}
 try{
  // Confirmed price, fresh offer to display results; never depend on model saying "search".
  vm.runInContext('buyerProfile.preferences='+JSON.stringify({city,min:750000,max:800000,story:1,pool:'private'})+';unifiedConversation={goal:"buyer",pending:"search",searchPrepared:false};state.idxPendingSearch={...buyerProfile.preferences};sellerLookup.brainGoal="buyer";',a.c);
  await say(confirm);assert.equal(searchCount(a),1);assert.equal(params(a).city,city);assert.equal(params(a).minPrice,'750000');assert.equal(params(a).maxPrice,'800000');assert.equal(params(a).stories,'1');assert.equal(params(a).pool,'private');
  await say("okay narrow it down to homes that are three car garages");assert.equal(searchCount(a),2);assert.equal(params(a).garage,'3');
  await say("well I just want ones that are on the golf course");assert.equal(searchCount(a),3);assert.equal(params(a).golf,'1');
  // Results count is intentionally absent/zero: still run a fresh search.
  await say("Maybe if I only ask for a two-car garage");assert.equal(searchCount(a),4);assert.equal(params(a).garage,'2');assert.equal(params(a).golf,'1');
  await say("Okay so let's look in Chandler the same parameters");assert.equal(searchCount(a),5);assert.equal(params(a).city,'Chandler');assert.equal(params(a).minPrice,'750000');assert.equal(params(a).golf,'1');assert.equal(params(a).garage,'2');
  await say("okay switch it to two stories");assert.equal(searchCount(a),6);assert.equal(params(a).stories,'2');
  await say("okay change it from Golf Course lot to Waterfront lot");assert.equal(searchCount(a),7);assert.equal(params(a).golf,undefined);assert.equal(params(a).waterfront,'1');
  await say("let's take the pool away");assert.equal(searchCount(a),8);assert.equal(params(a).pool,undefined);
  await say("Add Sun City West as the city to search in");assert.equal(searchCount(a),9);assert.equal(params(a).city,'Sun City West');assert.equal(params(a).waterfront,'1');assert.equal(params(a).garage,'2');
 }catch(e){err=e.message}
 rows.push({city,confirm,pass:!err,error:err,trace});
}
for(const text of ["it's a single story with a basement I also have a three-car garage and a pool","it's single story, I have a basement and a 3 car garage and a pool","it's single story with a three car garage and no pool"]){
 const a=fake();await ready();let error='';
 try{const f=JSON.parse(vm.runInContext('JSON.stringify(collectSellerFacts('+JSON.stringify(text)+',{beds:"5",baths:"3.5"},"stories"))',a.c));assert.equal(f.stories,'1');assert.equal(f.garage,'3');assert.equal(f.pool,/no pool/.test(text)?'No':'Yes');assert.equal(f.beds,'5');assert.equal(f.baths,'3.5');}catch(e){error=e.message}
 rows.push({text,pass:!error,error});
}
const p=readFileSync(new URL('../lib/idx-search.ts',import.meta.url),'utf8');const module=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(p,{mode:'strip'})).toString('base64'));const a=fake();await ready();const list=JSON.parse(vm.runInContext('JSON.stringify(ACE_IDX_LINK.cities)',a.c));for(const city of list){let error='';try{assert.equal(module.parseSearchCriteria({city}).criteria.city,city);assert.equal(JSON.parse(vm.runInContext('JSON.stringify(ACE_IDX_LINK.extract('+JSON.stringify('show homes in '+city)+'))',a.c)).city,city);}catch(e){error=e.message}rows.push({city,pass:!error,error});}
assert.equal(module.parseSearchCriteria({city:'Tucson'}).errors.length,1);
const failed=rows.filter(r=>!r.pass);console.log(JSON.stringify({total:rows.length,pass:rows.length-failed.length,fail:failed.length,examples:failed.slice(0,7)},null,2));if(failed.length)process.exitCode=1;
