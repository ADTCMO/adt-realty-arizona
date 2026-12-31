import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
const initial=async(outcome='Showing-request preview')=>{const a=fake({showingOutcome:outcome});await ready();await a.ask('show me homes in Chandler under 800,000');a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Chandler');await a.ask('request a showing Saturday at 2 pm');return a};
const get=(a,t)=>vm.runInContext(t,a.c);
const filters=a=>a.events.filter(e=>e.data.type==='ace-widget-idx-link');
let count=0;
for(const reply of ['yes','I already have an agent','I signed a buyer broker agreement']){
 const a=await initial();assert.equal(get(a,'ownerShowingDraft.stage'),'representation','representation comes before contact or form');const out=await a.ask(reply);assert.match(out,/already have an agent|arrange the showing/);assert.equal(a.submitted,0);assert.equal(a.frames.filter(x=>x.includes('/ask-ace/showing')).length,0);count++;
}
for(const outcome of ['Showing-request preview','Test showing request recorded']){
 for(const financing of ['yes','no','cash']){
  const a=await initial(outcome);for(const t of ['no','text','QA Test Buyer'])await a.ask(t);const out=await a.ask('yeah you can send it');assert.equal(a.submitted,1);assert.match(out,/Are there any other homes you’d like to see/);assert.doesNotMatch(out.slice(-240),/pre-approved/);
  if(outcome==='Test showing request recorded')assert.match(out,/work on confirming the appointment.*once it’s official/i);
  const later=await a.ask('no I just want to see one home');assert.match(later,/agent can discuss the buyer-broker agreement/i);assert.match(later,/spoken with a lender.*pre-approved/);
  await a.ask(financing);if(financing==='yes'){assert.equal(get(a,'state.postShowingFinancing'),'confirm');await a.ask('yes');}assert.equal(get(a,'buyerProfile.financingStatus'),financing==='yes'?'approved':financing==='no'?'not_yet':'cash');assert.equal(a.submitted,1);const goodbye=await a.ask('no I am all set');assert.match(goodbye,/bookmark me and come back anytime/i);assert.equal(a.submitted,1);count++;
 }
}
{
 const a=await initial();for(const t of ['no','text','QA Test Buyer','yeah you can send it'])await a.ask(t);let before=filters(a).length;
 const r=await a.ask('yes');assert.match(r,/Which other home/);assert.equal(filters(a).length,before+1);assert.equal(a.submitted,1);
 a.setCurrent(origin+'/homes?embed=ace&qa=1&listing=20261229000000000000000001',[],'9102 East Synthetic Finch Lane, Chandler');
 await a.ask('request a showing Sunday at 3 pm');assert.equal(get(a,'ownerShowingDraft.stage'),'contact','prior no-agent response should be retained');
 for(const t of ['email','QA Test Buyer','yeah you can send it'])await a.ask(t);assert.equal(a.submitted,2);
 const q=await a.ask('no thanks');assert.match(q,/pre-approved/);assert.equal(a.submitted,2);count++;
}
{
 const a=await initial('Showing request status');for(const t of ['no','email','QA Test Buyer','yeah you can send it'])await a.ask(t);assert.equal(a.submitted,1);assert.equal(get(a,'ownerShowingDraft.stage'),'status_pending');await a.ask('yes');assert.equal(a.submitted,1);count++;
}
{
 const a=await initial();for(const t of ['no','email','QA Test Buyer','yeah you can send it'])await a.ask(t);
 await a.ask('who do you work for');await a.ask('yes');assert.equal(a.submitted,1,'unrelated affirmative must not make another request');count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
