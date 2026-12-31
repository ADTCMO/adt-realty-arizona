import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
const flows=['the Chandler Gilbert area','Gilbert Chandler','the Chandler-Gilbert area','Chandler Gilbert area','Chandler Gilbert Mesa area','Chandler Gilbert','yeah Chandler Gilbert'];
let count=0;
for (const p of flows){
 const a=fake();await ready();let prev='';
 async function ask(t,reply='I have your preferences. Would you like to see matching homes now?',pending='search'){a.plans.splice(0);a.plans.push({reply,goal:'buyer',action:'answer',pending});const s=await a.ask(t);const part=s.slice(prev.length);prev=s;return part;}
 await ask('I need to buy a home','Great, what city or area are you interested in for your home purchase?','none');await ask(p,'What price range and key features are you looking for?','none');await ask('a single story with a pool three-car garage under 800,000');
 const prefs=JSON.parse(vm.runInContext('JSON.stringify(buyerProfile.preferences)',a.c));
 assert.ok(prefs.city?.includes('Chandler')&&prefs.city?.includes('Gilbert'),JSON.stringify(prefs));
 assert.equal(prefs.story,1);assert.equal(prefs.pool,'private');assert.equal(prefs.garage,3);assert.equal(prefs.max,800000);
 await ask('that would be great');
 const found=a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link').at(-1);
 assert.ok(found,'city phrase must browse after natural yes');assert.equal(found.data.criteria.city,prefs.city);assert.equal(found.data.criteria.garage,3);
 assert.equal(found.data.criteria.max,800000);assert.equal(found.data.criteria.pool,'private');assert.equal(found.data.criteria.story,1);
 count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
