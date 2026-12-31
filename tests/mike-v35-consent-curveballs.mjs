import {fake,ready,vm,assert,origin,key} from './mike-buyer-harness.mjs';
import {writeFileSync} from 'node:fs';
const state=a=>JSON.parse(vm.runInContext('JSON.stringify({draft:ownerShowingDraft,active:ownerShowingActive,paused:state.showConsentPaused})',a.c));
const scenarios=[
 ["Yeah, actually that's not going to work, I'll let you know","sure"],
 ["Wait, my wife's calling me. I gotta answer that.","yep"],
 ["I spilled my bloody coffee, hang on","yeah"],
 ["What happens if the seller is already under contract?","that's fine"],
 ["No, not until I check with my wife. Maybe later.","absolutely"],
 ["The kids are screaming here, hold off a second.","sure"],
 ["Actually I have an agent already","yeah that sounds good"],
 ["I was just asking if I COULD go see it. I'm not ready.","yes"],
 ["No, I don't want you to send a text or email to anybody","sure"],
 ["I have another question, how many days do I have to provide spuds?","go ahead"],
 ["Actually I'm just kidding around with you","yeah"],
 ["You just asked me that, can you regroup?","yes please"],
 ["Let's talk about a mortgage first","that's great"],
 ["How long do I have to give them the earnest money?","okay"],
 ["Nah hang on I need a minute to think about it","go ahead"],
 ["No, never mind. Forget the showing, let's look at other houses.","yes"],
 ["Wait a second, don't put anything through yet.","okay do it"],
 ["Sorry, I have to take this call","that's right"],
 ["Don't send anything, I'm only seeing how you work","okay"],
 ["I'm just trying to find out what my home's worth actually","sure"]
];
const results=[];
for(const city of ['Chandler','Gilbert','Florence','Peoria'])for(const [interrupt,ack] of scenarios){
 const a=fake();await ready();let error='',trace=[],prev='';
 async function ask(p,action='answer'){a.plans.splice(0);a.plans.push({reply:"Sure, I can explain that. What else would you like to know?",goal:'buyer',action,pending:'none'});const s=await a.ask(p);trace.push({p,reply:s.slice(prev.length).trim().slice(-250),state:state(a),submitted:a.submitted});prev=s;}
 try{
  await ask('show me homes in '+city+' under $750,000','search');
  a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, '+city);
  for(const p of ['request a showing tomorrow at 2 pm','no','email','QA Test Buyer'])await ask(p);
  assert.equal(state(a).draft.stage,'review');
  await ask(interrupt);await ask(ack);
  assert.equal(a.submitted,0,'stale consent submitted request');
 }catch(e){error=e.message}
 results.push({city,interrupt,ack,error,pass:!error,trace});
}
writeFileSync('audit-2026-12-31/v36-consent-curveballs-details.json',JSON.stringify(results,null,2));
const fail=results.filter(r=>!r.pass);console.log(JSON.stringify({total:results.length,pass:results.length-fail.length,fail:fail.length,examples:fail.map(r=>({interrupt:r.interrupt,error:r.error,tail:r.trace.slice(-2)}))},null,2));if(fail.length)process.exitCode=1;
