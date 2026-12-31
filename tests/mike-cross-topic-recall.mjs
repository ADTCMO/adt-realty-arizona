import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
const get=(a,x)=>JSON.parse(vm.runInContext('JSON.stringify('+x+')',a.c));
const cities=['Chandler','Gilbert','Mesa','Scottsdale','Queen Creek','Tempe'];
let count=0;
for(const city of cities){
 const a=fake();await ready();let previous='';
 async function ask(t,goal='buyer',action='answer'){a.plans.splice(0);a.plans.push({reply:'Could you tell me more?',goal,action,pending:'none'});const s=await a.ask(t);const reply=s.slice(previous.length);previous=s;return reply;}
 await ask('I need to buy a home');await ask(city);await ask('single story four bedrooms with a pool under 800,000');
 const saved=get(a,'buyerProfile.preferences');
 assert.equal(saved.city,city);
 let r=await ask('what did I tell you my budget was','seller','valuation');
 assert.match(r,/800,000/);assert.equal(get(a,'sellerLookup.stage'),null);
 await ask('actually I want to know what my home is worth','seller','valuation');
 await ask('1500 Fictional Sample Drive Chandler Arizona','seller');await ask('yes','seller');await ask('five bedrooms three bathrooms','seller');
 const address=get(a,'sellerLookup.address');
 assert.match(address,/1500 Fictional Sample Drive/);
 r=await ask('remind me what my buyer search criteria were','seller','valuation');
 assert.match(r,/800,000/);assert.match(r,/4\+ beds/);assert.deepEqual(get(a,'buyerProfile.preferences'),saved);
 await ask('show me homes in '+city+' under 800,000','buyer','search');
 for(let j=0;j<12;j++)await ask("what are some things to look for when touring a home?");
 r=await ask('what address did I give you earlier','buyer','answer');assert.match(r,/1500 Fictional Sample Drive/);
 r=await ask('remind me how many bedrooms I said my home has','buyer','answer');assert.match(r,/5 bedrooms/);
 r=await ask('what did I tell you I was looking for in my search','seller','valuation');assert.match(r,/800,000/);assert.match(r,/4\+ beds/);
 await ask('remove pool filter','buyer','search');
 r=await ask('repeat my search criteria','buyer','answer');assert.doesNotMatch(r,/Private pool/i);
 assert.equal(a.submitted,0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Sample Drive')));count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
