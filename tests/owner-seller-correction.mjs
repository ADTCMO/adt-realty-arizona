import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=n=>{const local=new URL('../public/ace-full/'+n,import.meta.url);return fs.readFileSync(fs.existsSync(local)?local:new URL('../../ace-full-brokerage-candidate/public/ace-full/'+n,import.meta.url),'utf8');};
function fake(ai=true){
 const messages=[],nodes=new Map(),events=[],modelCalls=[],plans=[],cmaPosts=[];
 function el(tag='div'){
  return {tagName:tag.toUpperCase(),textContent:'',value:'',children:[],style:{},dataset:{},hidden:false,classList:{add(){},remove(){},contains(){return false}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelector(){return el('button')},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},scrollTo(){},scrollIntoView(){},matches(){return false},showModal(){},close(){},getBoundingClientRect(){return {top:0,bottom:0,height:0}},get lastElementChild(){return this.children.at(-1)}};
 }
 const node=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
 const document={body:el('body'),getElementById:node,createElement:el,querySelectorAll:()=>[],addEventListener(){},hidden:false};
 const parent={postMessage(data,origin){events.push({data,origin})}};
 const c={document,location:{origin:'https://www.adtrealtyaz.com',search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'test-uuid'},fetch:async (url,opts)=>{if(opts?.method==='POST'){let body=JSON.parse(opts.body);if(String(url).includes('/cma-demo')){cmaPosts.push(body);return {ok:true,json:async()=>({ok:true,demo:true,requestId:body.requestId,queued:true,agentReview:body.agentReview===true})}};modelCalls.push({url,...body});const plan=plans.shift();if(!plan)throw Error('Unexpected model request '+url);return {ok:true,json:async()=>plan}}return {ok:true,json:async()=>({enabled:ai,unified:true})}},requestAnimationFrame(){},setTimeout(){return 0},clearTimeout(){},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=()=>{};vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const allText=n=>[n.textContent,...n.children.flatMap(allText)].filter(Boolean);
 return {modelCalls,plans,cmaPosts,ask:async t=>{await vm.runInContext('ask('+JSON.stringify(t)+')',c);return allText(node('conversation')).join(' ')},events,c,node};
}
const a=fake();await new Promise(r=>setImmediate(r));
const state=()=>vm.runInContext('JSON.parse(JSON.stringify(sellerLookup))',a.c);
await a.ask('like you to do a new market analysis');assert.equal(state().stage,'cmaAddress');assert.equal(a.modelCalls.length,0);
let reply=await a.ask('2779 East Example Drive Chandler');assert.match(reply,/2779 East Example Drive, Chandler, AZ.*Is that correct/);assert.equal(state().stage,'cmaAddress');assert.equal(state().address,'');
reply=await a.ask('779 East Example Drive Chandler Arizona');assert.match(reply,/two different addresses.*2779.*779.*Which is correct/);assert.equal(state().stage,'cmaAddress');assert.equal(a.cmaPosts.length,0);
reply=await a.ask('yes');assert.match(reply,/repeat the correct street number/);assert.equal(state().stage,'cmaAddress');
reply=await a.ask('2779 East Example Drive Chandler Arizona');assert.match(reply,/2779 East Example Drive, Chandler, AZ.*Is that correct/);assert.equal(state().stage,'cmaAddress');
await a.ask('yes');assert.equal(state().address,'2779 East Example Drive, Chandler, AZ');assert.equal(state().stage,'cmaSystems');
await a.ask('roof is 10 years old AC is 5 years old kitchen remodeled');if(state().stage==='cmaUpgrades')await a.ask('no');
assert.equal(state().stage,'cmaEmail');
await a.ask('nigeltest@example.invalid');assert.equal(state().stage,'cmaName');
await a.ask('base seller');assert.equal(state().cma.name,'base seller');assert.equal(state().stage,'cmaReview');
reply=await a.ask('case seller not base Ace');assert.equal(state().cma.name,'case seller');assert.equal(state().stage,'cmaReview');assert.match(reply,/Name: case seller/);assert.equal(a.cmaPosts.length,0);
reply=await a.ask('yes');await new Promise(r=>setImmediate(r));assert.equal(a.cmaPosts.length,1);assert.equal(a.cmaPosts[0].name,'case seller');assert.equal(a.cmaPosts[0].address,'2779 East Example Drive, Chandler, AZ');assert.equal(state().cmaDisposition,'saved');
reply=await a.ask('no just send the email for me');assert.match(reply,/already recorded.*delivery hasn’t been confirmed/);assert.doesNotMatch(reply.slice(-200),/would you like an agent/);assert.equal(a.cmaPosts.length,1);assert.equal(state().agentReview.status,'declined');assert.equal(a.modelCalls.length,0);
console.log('Owner CMA full browser flow: explicit request, inferred city/state, conflicting street, forced confirmation, local name correction, one simulated submit, no extra review or AI calls.');
const b=fake();await new Promise(r=>setImmediate(r));
await b.ask('like you to make a market analysis');await b.ask('124 Test Street');reply=await b.ask('Chandler');assert.match(reply,/124 Test Street, Chandler, AZ.*Is that correct/);
await b.ask('yes');assert.equal(vm.runInContext('sellerLookup.address',b.c),'124 Test Street, Chandler, AZ');assert.equal(b.cmaPosts.length,0);
console.log('Partial street then city retains earlier street and requires confirmation.');
const c=fake();await new Promise(r=>setImmediate(r));await c.ask('but like you make a market analysis');assert.equal(vm.runInContext('sellerLookup.stage',c.c),'cmaAddress');assert.equal(c.modelCalls.length,0);
await c.ask('124 Test Street Chandler Arizona');assert.equal(vm.runInContext('sellerLookup.stage',c.c),'cmaAddress');await c.ask('yes');assert.equal(vm.runInContext('sellerLookup.stage',c.c),'cmaSystems');await c.ask('125 Test Street Chandler Arizona');assert.equal(vm.runInContext('sellerLookup.stage',c.c),'cmaAddress');assert.equal(vm.runInContext('sellerLookup.address',c.c),'124 Test Street, Chandler, AZ');assert.equal(c.cmaPosts.length,0);
console.log('Dropped speech word variant accepted; new address correction during condition collection cannot bypass confirmation.');
const d=fake();await new Promise(r=>setImmediate(r));
d.plans.push({reply:"What's the property address?",action:'valuation',goal:'seller',pending:'none',cards:[]});
await d.ask("I'd like to get the value of my home");await d.ask("oh it's 2779 East Example Drive Chandler");await d.ask("yeah");
assert.equal(vm.runInContext('sellerLookup.address',d.c),'2779 East Example Drive, Chandler, AZ');
assert.equal(vm.runInContext('sellerLookup.stage',d.c),'details');
d.plans.push({reply:'Great, focusing on Gilbert homes. What price range and key features are you looking for?',action:'answer',goal:'buyer',pending:'none',cards:[]});
await d.ask("actually I'd like to look at homes in Gilbert");
assert.equal(vm.runInContext('sellerLookup.address',d.c),'2779 East Example Drive, Chandler, AZ');
let before=d.modelCalls.length;
reply=await d.ask("go back to what's the value of my home I gave you the address before");
assert.match(reply,/I still have the address you gave me\. How many bedrooms and bathrooms/);
assert.equal(vm.runInContext('sellerLookup.stage',d.c),'details');
assert.equal(d.modelCalls.length,before);
assert.equal(d.cmaPosts.length,0);
console.log('Exact seller to buyer to seller interruption resumes confirmed address locally.');
const e=fake();await new Promise(r=>setImmediate(r));e.plans.push({reply:'What address?',action:'valuation',goal:'seller',pending:'none',cards:[]});await e.ask("I want to know the value of my home");await e.ask("2779 East Example Drive Chandler");assert.equal(vm.runInContext('sellerLookup.stage',e.c),'addressConfirm');e.plans.push({reply:'What kind of homes in Gilbert?',action:'answer',goal:'buyer',pending:'none',cards:[]});await e.ask("yes but hold off on that I want to look at homes in Gilbert");assert.equal(vm.runInContext('sellerLookup.address',e.c),'2779 East Example Drive, Chandler, AZ');assert.equal(vm.runInContext('sellerLookup.stage',e.c),null);const bb=e.modelCalls.length;await e.ask("go back to what's the value of my home I gave you the address before");assert.equal(vm.runInContext('sellerLookup.stage',e.c),'details');assert.equal(e.modelCalls.length,bb);console.log('Mixed yes/hold-off and buyer pivot preserves just-confirmed address, no valuation or CRM call.');

const f=fake();await new Promise(r=>setImmediate(r));f.plans.push({reply:'What address?',action:'valuation',goal:'seller',pending:'none',cards:[]});await f.ask("I'm just looking for the value of my home");await f.ask("it is 2779 East Example Drive");reply=await f.ask("I'm sorry 277 East Example Drive Chandler Arizona");assert.match(reply,/two street numbers: 2779 and 277/);assert.equal(vm.runInContext('sellerLookup.address',f.c),'');await f.ask('yes');assert.equal(vm.runInContext('sellerLookup.address',f.c),'');reply=await f.ask('2779');assert.match(reply,/2779 East Example Drive, Chandler, AZ.*Is that correct/);await f.ask('yes');assert.equal(vm.runInContext('sellerLookup.address',f.c),'2779 East Example Drive, Chandler, AZ');assert.equal(f.cmaPosts.length,0);console.log('Conflicting spoken house numbers require explicit correction; bare yes never accepts the wrong address.');

const opener=fake();await new Promise(r=>setImmediate(r));
for(const phrase of ["I'd like to sell my home","yeah I'm looking to sell my home","I'm thinking about selling a house","I want to sell my property"]){let response=await opener.ask(phrase);assert.match(response,/timeline in mind, or are you mainly trying to understand the value first/);}
assert.equal(opener.modelCalls.length,0);console.log("Natural seller openers take the broker-approved route without model improvisation.");
const g=fake();await new Promise(r=>setImmediate(r));
await g.ask("I'm looking to sell my home");
g.plans.push({reply:"What’s the property address?",action:'valuation',goal:'seller',pending:'none',cards:[]});
await g.ask("yeah I'm trying to get a value of my property");
await g.ask("2779 East Example Drive Chandler");
assert.equal(vm.runInContext('sellerLookup.stage',g.c),'addressConfirm');
g.plans.push({reply:"What price range and key features are you looking for?",action:'answer',goal:'buyer',pending:'none',cards:[]});
await g.ask("is that correct that's correct yes but now I want to look at homes in Gilbert Arizona");
assert.equal(vm.runInContext('sellerLookup.address',g.c),'2779 East Example Drive, Chandler, AZ');assert.equal(vm.runInContext('sellerLookup.stage',g.c),null);
g.plans.push({reply:"Would you like to see matching homes?",action:'answer',goal:'buyer',pending:'search',cards:[]});
await g.ask("yeah I'd like to see home single Story 4 bedrooms with a pool between 700,000 and $800,000");
await g.ask('yes');
g.plans.push({reply:'Here are matching homes.',action:'search',goal:'buyer',pending:'none',cards:[{type:'idx-link',criteria:{city:'Gilbert',min:700000,max:800000,beds:4,story:1,pool:'private'}}]});
await g.ask("yeah that'd be great");
assert.equal(vm.runInContext('state.idxPrepared',g.c),true);
const beforeReturn=g.modelCalls.length;reply=await g.ask("okay cool let's go back to the home valuation of my house");assert.match(reply,/I still have the address you gave me.*bedrooms and bathrooms/);assert.equal(vm.runInContext('sellerLookup.stage',g.c),'details');assert.equal(g.modelCalls.length,beforeReturn);
assert.equal(vm.runInContext('sellerLookup.address',g.c),'2779 East Example Drive, Chandler, AZ');
assert.ok(!g.modelCalls.some(x=>JSON.stringify(x).includes('2779 East Example Drive')));
assert.equal(g.cmaPosts.length,0);
console.log('Exact v8 echo-confirm/active buyer search/seller return transcript resumes confirmed address and private details.');
// Negative and ambiguous confirmations must not commit an address.
for(const [utterance,expectPending] of [["no but now I want to look at homes in Gilbert Arizona",false],["actually now I want to look at homes in Gilbert Arizona",true]]){
 const h=fake();await new Promise(r=>setImmediate(r));h.plans.push({reply:'What address?',action:'valuation',goal:'seller',pending:'none'});await h.ask('What is the value of my home?');await h.ask('2779 East Example Drive Chandler');
 h.plans.push({reply:'What price range?',action:'answer',goal:'buyer',pending:'none'});await h.ask(utterance);
 assert.equal(vm.runInContext('sellerLookup.address',h.c),'');assert.equal(Boolean(vm.runInContext('sellerLookup.pausedAddressCandidate',h.c)),expectPending);
 if(expectPending){reply=await h.ask("let's go back to the home valuation of my house");assert.match(reply,/2779 East Example Drive, Chandler, AZ.*Is that correct/);assert.equal(vm.runInContext('sellerLookup.address',h.c),'');}
}
// Stale results must not intercept a repeated property when address intake is open.
const j=fake();await new Promise(r=>setImmediate(r));vm.runInContext("state.idxPrepared=true; sellerLookup.stage='address'; sellerLookup.brainGoal='seller'; sellerLookup.known=true",j.c);
reply=await j.ask('2779 East Example Drive Chandler');assert.match(reply,/2779 East Example Drive, Chandler, AZ.*Is that correct/);assert.equal(vm.runInContext('sellerLookup.stage',j.c),'addressConfirm');assert.equal(j.modelCalls.length,0);assert.doesNotMatch(reply,/request a showing/);
console.log('Negative/ambiguous pivots do not commit address; stale search results cannot capture seller address.');
const bc=g.modelCalls.length;reply=await g.ask("I gave it to you earlier");assert.match(reply,/I still have the address you gave me.*bedrooms and bathrooms/);assert.equal(g.modelCalls.length,bc);reply=await g.ask("2779 East Example Drive Chandler");assert.equal(vm.runInContext('sellerLookup.stage',g.c),'details');assert.doesNotMatch(reply.slice(-125),/request a showing/);assert.equal(g.modelCalls.length,bc);
// Reconfirm the newest paused candidate B instead of silently reusing
// previously confirmed A. A later explicit denial clears any prior pause.
const k=fake();await new Promise(r=>setImmediate(r));vm.runInContext("sellerLookup.address='111 Old Test Drive, Chandler, AZ';sellerLookup.pendingAddress='222 New Test Drive, Gilbert, AZ';sellerLookup.stage='addressConfirm';sellerLookup.brainGoal='seller';sellerLookup.known=true",k.c);
k.plans.push({reply:'What price range?',action:'answer',goal:'buyer',pending:'none'});await k.ask("actually now I want to look at homes in Gilbert Arizona");assert.equal(vm.runInContext('sellerLookup.pausedAddressCandidate',k.c),'222 New Test Drive, Gilbert, AZ');reply=await k.ask("let's go back to the home valuation of my house");assert.match(reply,/222 New Test Drive, Gilbert, AZ.*Is that correct/);assert.equal(vm.runInContext('sellerLookup.address',k.c),'111 Old Test Drive, Chandler, AZ');
vm.runInContext("sellerLookup.pausedAddressCandidate='333 Stale Test Drive, Chandler, AZ'",k.c);k.plans.push({reply:'What price range?',action:'answer',goal:'buyer',pending:'none'});await k.ask("no but now I want to look at homes in Gilbert Arizona");assert.equal(vm.runInContext('sellerLookup.pausedAddressCandidate',k.c),'');
console.log('Exact address reminder and repeat stay local; newest unconfirmed candidate wins over old confirmed address, explicit denial clears stale pause.');
