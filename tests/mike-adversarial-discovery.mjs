import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
import {writeFileSync} from 'node:fs';
const scenarios=[
 ['Chandler Gilbert area','a single story with a pool three-car garage under 800,000',{city:'Chandler,Gilbert',story:1,pool:'private',garage:3,max:800000}],
 ['Gilbert or Chandler','four bedrooms single story with a pool up to 800000',{city:'Gilbert,Chandler',beds:4,story:1,pool:'private',max:800000}],
 ['Scottsdale','I want four bedrooms with a private pool under $700,000',{city:'Scottsdale',beds:4,pool:'private',max:700000}],
 ['Mesa','single story three bedrooms and a two car garage max $550,000',{city:'Mesa',story:1,beds:3,garage:2,max:550000}],
 ['Queen Creek','single story with a pool and four bedrooms $650,000 to $800,000',{city:'Queen Creek',story:1,pool:'private',beds:4,min:650000,max:800000}],
 ['Chandler','two stories with a pool under $650,000',{city:'Chandler',story:2,pool:'private',max:650000}],
];
const plans=[
 ['good',{reply:'Would you like me to show you matching homes now?',goal:'buyer',action:'answer',pending:'search'}],
 ['wrong goal',{reply:'What are you looking to sell?',goal:'seller',action:'answer',pending:'none'}],
 ['finance detour',{reply:'Would you like to discuss financing options?',goal:'buyer',action:'answer',pending:'none'}],
 ['missing pending',{reply:'Would you like me to show you matching homes now?',goal:'buyer',action:'answer',pending:'none'}],
 ['wrong tool',{reply:'Sure. What is the property address?',goal:'seller',action:'valuation',pending:'none'}],
 ['repeated city',{reply:'What city are you thinking?',goal:'buyer',action:'answer',pending:'none'}],
];
const accepts=['that would be great','yeah that’d be great','yes',"I'd like to see the homes",'like to look at available listings','please show me','go ahead and show me','let’s see them','sure that’d be great','sure why not','yes please','okay let’s do that','yep pull them up','show me what you have'];
let rows=[];
for(const [city,criteria,expected] of scenarios)for(const [label,plan] of plans)for(const accept of accepts){
 const a=fake();await ready();let trace=[],old='';
 async function ask(t,p){a.plans.splice(0);a.plans.push(p);let text=await a.ask(t);trace.push({t,reply:text.slice(old.length).trim(),prefs:JSON.parse(vm.runInContext('JSON.stringify(buyerProfile.preferences||{})',a.c))});old=text;}
 try{
  await ask('I need to buy a home',{reply:'What city or area are you interested in?',goal:'buyer',action:'answer',pending:'none'});
  await ask(city,{reply:'What price range and features are you looking for?',goal:'buyer',action:'answer',pending:'none'});
  await ask(criteria,plan);await ask(accept,plan);
  const card=a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link').at(-1);
  assert.ok(card,'no search displayed');
  for(const [k,v] of Object.entries(expected))assert.equal(card.data.criteria[k],v,'wrong '+k);
  const seller=vm.runInContext('sellerLookup.stage',a.c);assert.ok(!seller,'unexpected seller intake');
  assert.equal(a.submitted,0);
  rows.push({city,label,accept,pass:true});
 }catch(e){rows.push({city,label,accept,pass:false,error:e.message,trace});}
}
writeFileSync('/tmp/ace-adversarial-discovery.json',JSON.stringify(rows,null,2));
console.log(JSON.stringify({total:rows.length,pass:rows.filter(x=>x.pass).length,groups:Object.fromEntries(plans.map(([label])=>[label,rows.filter(x=>x.label===label&&!x.pass).length])),failures:rows.filter(x=>!x.pass).slice(0,5)},null,2));

assert.equal(rows.filter(x=>!x.pass).length,0,"Every adversarial conversation must reach the correct IDX search");
