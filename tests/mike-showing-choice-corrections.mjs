import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
const get=(a,x)=>JSON.parse(vm.runInContext('JSON.stringify('+x+')',a.c));
let count=0;
for(const choice of ['showing','a showing','the showing','request showing','schedule a showing']){
 const a=fake();await ready();
 async function ask(t){a.plans.splice(0);a.plans.push({reply:'Would you like to discuss financing?',goal:'buyer',action:'answer',pending:'none'});return a.ask(t);}
 await ask('I am looking to buy a home');await ask('Chandler and Gilbert');await ask('under 800,000 four bedrooms single story with a pool');
 // Speech-confirmed price and ordinary read-only assent.
 await ask("yes I'd be great");
 assert.ok(a.events.some(e=>e.data.type==='ace-widget-idx-link'),'recognize noisy affirmative search reply');
 a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Chandler');
 await ask('I like the one on 9100 East Synthetic Finch Lane in Chandler');await ask(choice);
 assert.equal(get(a,'ownerShowingDraft.stage'),'representation',choice+' should start showing locally');
 for(const t of ['no','Friday at 1 pm','text','QA Wrong Name'])await ask(t);
 assert.equal(get(a,'ownerShowingDraft.stage'),'review');
 for(const t of ['the name is QA Correct Name','the name to QA New Name','name should be QA Final Name']){
  const before=a.models.length;await ask(t);assert.equal(a.models.length,before,'private name correction entered model');
  assert.equal(a.formFields.name.value,t.split('QA ')[1]?'QA '+t.split('QA ')[1]:'');
  assert.equal(get(a,'ownerShowingDraft.stage'),'review');
  assert.equal(a.submitted,0);
 }
 count++;
}
for(const detour of ['who do you work for','what do I need to know about a mortgage','actually let’s talk about selling']){
 const a=fake();await ready();
 await a.ask('show me homes in Chandler under 800,000');a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Chandler');
 await a.ask('I like the one on 9100 East Synthetic Finch Lane in Chandler');await a.ask(detour);await a.ask('showing');
 assert.equal(get(a,'state.ownerShowingChoicePending'),false);assert.notEqual(vm.runInContext('ownerShowingDraft.stage',a.c),'representation','unrelated topic must expire old showing offer');
 assert.equal(a.frames.filter(x=>x.includes('/ask-ace/showing')).length,0);assert.equal(a.submitted,0);count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
