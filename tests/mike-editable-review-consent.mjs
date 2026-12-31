import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
const draft=a=>JSON.parse(vm.runInContext('JSON.stringify(ownerShowingDraft)',a.c));
const initial=async()=>{const a=fake();await ready();await a.ask('show me homes in Chandler under 800,000');a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Chandler');for(const t of ['request a showing Friday at 1 pm','email','QA Test Buyer','no'])await a.ask(t);assert.equal(draft(a).stage,'review');assert.equal(a.submitted,0);return a};
let count=0;
for(const [field,value] of [['name','Other Test Buyer'],['time','15:30'],['date','2027-01-04'],['representation','unsure']]){
 const a=await initial();a.formFields[field].value=value;
 await a.ask('yes');
 assert.equal(a.submitted,0,'a manual correction must invalidate previous approval: '+field);
 assert.equal(a.formFields[field].value,value,'must not overwrite form');
 assert.equal(draft(a)[field],value,'read back current local field');
 await a.ask('yes');
 assert.equal(a.submitted,1,'second approval should apply to the exact reviewed values');count++;
}
{
 const a=await initial();a.formFields.representation.value='represented';
 const reply=await a.ask('yes');
 assert.equal(a.submitted,0,'must not send for represented buyer');
 assert.match(reply,/already have an agent|your (?:own )?agent/i);
 assert.equal(vm.runInContext('buyerProfile.represented',a.c),true);count++;
}
{
 const a=await initial();a.formFields.contact.value='text';
 await a.ask('yes');assert.equal(a.submitted,0);assert.equal(a.formFields.contact.value,'text');
 a.formFields.phone.value='2025550100';
 await a.ask('yes');assert.equal(a.submitted,0);assert.equal(draft(a).contact,'text');assert.equal(draft(a).phone,'2025550100');
 await a.ask('yes');assert.equal(a.submitted,1);count++;
}
{
 const a=await initial();a.formFields.time.value='15:30';await a.ask('actually use the name Other Test Buyer');
 assert.equal(a.submitted,0);assert.equal(a.formFields.time.value,'15:30','unrelated voice edit must not erase manual changes');count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
