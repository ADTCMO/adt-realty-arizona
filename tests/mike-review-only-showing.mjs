import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
const draft=a=>JSON.parse(vm.runInContext('JSON.stringify(ownerShowingDraft)',a.c));
let count=0;
for(const deferShowing of [false,true])for(const contact of ['email','text'])for(const cancel of [false,true]){
 const a=fake({deferShowing});await ready();
 await a.ask('show me homes in Chandler under 800,000');
 a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Chandler');
 await a.ask('I want to see this home Friday at 1 pm');
 assert.equal(a.frames.filter(x=>x.includes('/ask-ace/showing')).length,0);
 assert.equal(draft(a).time,'13:00');
 await a.ask(contact==='email'?'email me':'text me');
 await a.ask('QA Test Buyer');
 if(contact==='text')await a.ask('202-555-0100');
 assert.equal(a.frames.filter(x=>x.includes('/ask-ace/showing')).length,0,'form opens prematurely');
 assert.equal(a.submitted,0);
 await a.ask('no'); // unrepresented
 if(deferShowing){assert.equal(a.panelHidden,true,'partial form exposed during navigation');assert.equal(a.submitted,0);a.tickParent();assert.equal(a.panelHidden,true);a.finishNavigation();}
 assert.equal(a.panelHidden,false,'completed review not visible');
 assert.equal(draft(a).stage,'review');
 assert.equal(a.formFields.time.value,'13:00');assert.equal(a.formFields.name.value,'QA Test Buyer');assert.equal(a.formFields.contact.value,contact);assert.equal(a.submitted,0);assert.ok(a.scrolled>0);
 if(cancel){await a.ask("no thanks");assert.equal(a.submitted,0);assert.ok(a.homesWindow.location.href.includes('/homes'));}else{await a.ask('yes');assert.equal(a.submitted,1);}
 count++;
}
// Cancellation during the actual loading window invalidates queued writes.
{
 const a=fake({deferShowing:true});await ready();await a.ask('show me homes in Chandler under 800,000');
 a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Chandler');
 for(const p of ['request a showing Friday at 1 pm','email','QA Test Buyer','no'])await a.ask(p);
 assert.equal(a.panelHidden,true);
 await a.ask('cancel the showing');a.finishNavigation();
 assert.ok(a.homesWindow.location.href.includes('/homes'));assert.equal(a.submitted,0);count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
