import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=n=>{const local=new URL('../public/ace-full/'+n,import.meta.url);return fs.readFileSync(fs.existsSync(local)?local:new URL('../../ace-full-brokerage-candidate/public/ace-full/'+n,import.meta.url),'utf8');};
function fake(ai=true){
 const messages=[],nodes=new Map(),events=[],modelCalls=[],plans=[];
 function el(tag='div'){
  return {tagName:tag.toUpperCase(),textContent:'',value:'',children:[],style:{},dataset:{},hidden:false,classList:{add(){},remove(){},contains(){return false}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelector(){return el('button')},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},scrollTo(){},scrollIntoView(){},matches(){return false},showModal(){},close(){},getBoundingClientRect(){return {top:0,bottom:0,height:0}},get lastElementChild(){return this.children.at(-1)}};
 }
 const node=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
 const document={body:el('body'),getElementById:node,createElement:el,querySelectorAll:()=>[],addEventListener(){},hidden:false};
 const parent={postMessage(data,origin){events.push({data,origin})}};
 const c={document,location:{origin:'https://www.adtrealtyaz.com',search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'test-uuid'},fetch:async (url,opts)=>{if(opts?.method==='POST'){let body=JSON.parse(opts.body);modelCalls.push({url,...body});const plan=plans.shift();if(!plan)throw Error('Unexpected model request '+url);return {ok:true,json:async()=>plan}}return {ok:true,json:async()=>({enabled:ai,unified:true})}},requestAnimationFrame(){},setTimeout(){return 0},clearTimeout(){},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=()=>{};vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const allText=n=>[n.textContent,...n.children.flatMap(allText)].filter(Boolean);
 return {modelCalls,plans,ask:async t=>{await vm.runInContext('ask('+JSON.stringify(t)+')',c);return allText(node('conversation')).join(' ')},events,c,node};
}
function results(a){return a.events.filter(e=>e.data.type==='ace-widget-idx-link').map(e=>JSON.parse(JSON.stringify(e.data.criteria)))}

const a=fake();await new Promise(r=>setImmediate(r));
const add=(reply,action='answer',goal='seller',pending='none',cards=[])=>a.plans.push({reply,action,goal,pending,cards});
async function turn(user,expected,plan){if(plan)add(...plan);const before=a.modelCalls.length;const out=await a.ask(user);assert.match(out.slice(-1100),expected,user);if(plan){assert.equal(a.modelCalls.length,before+1,user);assert.equal(a.modelCalls.at(-1).url,'/ask-ace/full/api/chat');assert.equal(a.modelCalls.at(-1).unified,true);}else assert.equal(a.modelCalls.length,before,user);}
await turn('I am thinking of selling',/What would be most useful/,["What would be most useful to you first?",'answer','seller']);
await turn('Another agent has a higher estimate. Why should I trust your CMA?',/ask them why/,['Compare closed sales and ask them why they selected those comps.','answer','seller']);
await turn('I have not looked at the comps yet',/Review the evidence/,['Review the evidence with your agent first.','answer','seller']);
await turn('I am not ready to talk to an agent',/No pressure/,['No pressure. We can keep talking here.','pause','seller']);
assert.equal(vm.runInContext('sellerLookup.stage',a.c),null);
await turn('I actually want to know what my home is worth now',/property address/,['I can help with a starting estimate.','valuation','seller']);
await turn('123 Example Street Chandler',/Is that correct/,null);
assert.ok(!a.modelCalls.some(x=>JSON.stringify(x).includes('123 Example Street')));
await turn('yes',/bedrooms and bathrooms/,null);
await turn('actually I want to buy a home instead',/What city/,['What city are you thinking?','answer','buyer']);
await turn('Gilbert 550 to 600,000 single story',/Would you like to see/,['Would you like to see matching homes?','answer','buyer','search']);
await turn('please',/matching homes/,['I’ll show matching homes.','search','buyer','none',[{type:'idx-link',criteria:{city:'Gilbert',min:550000,max:600000,story:1}}]]);
assert.deepEqual(results(a).at(-1),{city:'Gilbert',min:550000,max:600000,story:1});
await turn('Can seller credits lower my monthly payment?',/cash to close/,['Ordinary credits lower cash to close, not monthly payments.','answer','buyer']);
await turn('How do I negotiate with them for a lower payment?',/rate buydown/,['Ask for a seller-funded rate buydown in the offer.','answer','buyer']);
const count=a.modelCalls.length;await a.ask('I make 90000 income and have 600 monthly debt');assert.equal(a.modelCalls.length,count);
assert.equal(a.plans.length,0);console.log('13 integrated browser routing tests passed with mocked model decisions and local tools. No real RPR, IDX or submission.');
// An affirmative can start intake, then a refusal with an educational request
// cancels the private draft without intercepting the public question.
const b=fake();await new Promise(r=>setImmediate(r));
b.plans.push({reply:'Would you like a market analysis?',action:'answer',goal:'seller',pending:'cma',cards:[]});await b.ask('What is a CMA?');
b.plans.push({reply:'I can start the requested analysis.',action:'cma',goal:'seller',pending:'none',cards:[]});await b.ask('Could you email me one?');
assert.equal(vm.runInContext('sellerLookup.stage',b.c),'cmaAddress');
const n=b.modelCalls.length;b.plans.push({reply:'After a listing agreement, we prepare disclosures and market the home.',action:'answer',goal:'seller',pending:'none',cards:[]});
const text=await b.ask('No email, I just want to know what happens after the listing agreement.');assert.equal(b.modelCalls.length,n+1);assert.match(text,/prepare disclosures/);assert.equal(vm.runInContext('sellerLookup.stage',b.c),null);
console.log('CMA request and contact refusal with education passed without sending or capturing private data.');
const d=fake();await new Promise(r=>setImmediate(r));
d.plans.push({reply:'I can help estimate your home.',action:'valuation',goal:'seller',pending:'none',cards:[]});await d.ask('What is my home worth');
assert.equal(vm.runInContext('sellerLookup.stage',d.c),'address');
d.plans.push({reply:'After acceptance escrow opens and deadlines begin.',action:'answer',goal:'seller',pending:'none',cards:[]});
let out=await d.ask('I just want to know the process after I accept an offer');assert.match(out,/escrow opens/);assert.equal(d.modelCalls.length,2);
assert.equal(vm.runInContext('sellerLookup.stage',d.c),'address');
console.log('General education interruption bypasses active private intake without exposing data.');
// Model and local offer states may coexist after an RPR/local prompt. Consume
// both on a local reply, and verify that a courtesy okay can't reopen CMA.
const e=fake();await new Promise(r=>setImmediate(r));
e.plans.push({reply:'Would you like a market analysis?',action:'answer',goal:'seller',pending:'cma',cards:[]});await e.ask('What is a CMA?');
vm.runInContext("sellerLookup.stage='cmaOffer'; sellerLookup.known=true; sellerLookup.brainGoal='seller'",e.c);
await e.ask('no thanks');assert.equal(vm.runInContext('sellerLookup.stage',e.c),null);assert.equal(vm.runInContext('unifiedConversation.pending',e.c),'none');
const beforeCourtesy=e.modelCalls.length;await e.ask('okay');assert.equal(e.modelCalls.length,beforeCourtesy);assert.equal(vm.runInContext('unifiedConversation.pending',e.c),'none');assert.equal(vm.runInContext('sellerLookup.stage',e.c),null);
e.plans.push({reply:'I can help start a market analysis.',action:'cma',goal:'seller',pending:'none',cards:[]});await e.ask('Please prepare a new CMA for me.');assert.equal(vm.runInContext('sellerLookup.stage',e.c),'cmaAddress');
const f=fake();await new Promise(r=>setImmediate(r));
f.plans.push({reply:'Would you like a market analysis?',action:'answer',goal:'seller',pending:'cma',cards:[]});await f.ask('What is a CMA?');
vm.runInContext("sellerLookup.stage='cmaOffer'; sellerLookup.known=true; sellerLookup.brainGoal='seller'",f.c);
await f.ask('okay');assert.equal(vm.runInContext('unifiedConversation.pending',f.c),'none');assert.equal(vm.runInContext('sellerLookup.stage',f.c),'cmaAddress');
console.log('Local CMA offer accept, decline then courtesy, and fresh explicit request keep consent synchronized.');
// The actual RPR result can create a local-only CMA offer. A mixed refusal and
// subsequent courtesy must resolve it without a new valuation, address, or AI call.
const g=fake();await new Promise(r=>setImmediate(r));
vm.runInContext("sellerLookup.stage='cmaOffer'; sellerLookup.known=true; sellerLookup.brainGoal='seller'; sellerLookup.status='success'; unifiedConversation.pending='none'",g.c);
let refused=await g.ask('No thanks, I’m not ready to talk to an agent.');
assert.match(refused,/No problem/);assert.equal(g.modelCalls.length,0);assert.equal(vm.runInContext('sellerLookup.stage',g.c),null);assert.equal(vm.runInContext('sellerLookup.status',g.c),'success');
let courtesy2=await g.ask('Okay.');assert.match(courtesy2,/Of course/);assert.equal(g.modelCalls.length,0);assert.equal(vm.runInContext('sellerLookup.stage',g.c),null);
g.plans.push({reply:'Escrow starts and deadlines are tracked.',action:'answer',goal:'seller',pending:'none',cards:[]});await g.ask('I need to understand what happens after I accept an offer.');
assert.equal(g.modelCalls.length,1);assert.equal(vm.runInContext('sellerLookup.stage',g.c),null);
console.log('Actual RPR-offer refusal pattern and subsequent courtesy stay closed; new question reaches AI.');
const coBorrowerBrowser=fake();await new Promise(r=>setImmediate(r));
coBorrowerBrowser.plans.push({reply:'Add the other borrower privately.',action:'affordability',goal:'buyer',pending:'none',worksheetMode:'combined',cards:[]});
const cbReply=await coBorrowerBrowser.ask('The calculator didn’t include my partner’s income or their car payment. Does that change what I should do?');
assert.match(cbReply,/Add co-borrower and recalculate/);
assert.doesNotMatch(JSON.stringify(coBorrowerBrowser.modelCalls),/coIncome|coDebt/);
console.log('Owner-only combined worksheet button rendered; no co-borrower values sent.');
