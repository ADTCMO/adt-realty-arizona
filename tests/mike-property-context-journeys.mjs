import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
const rows=[];const attempt=async(label,fn)=>{try{await fn();rows.push({label,pass:true});}catch(e){rows.push({label,pass:false,error:e.message});}};
const own='2779 East Sample Drive Chandler',other='2361 East Fictional Street Chandler',third='500 West Example Court Gilbert';
const get=(a,x)=>{const v=vm.runInContext('JSON.stringify('+x+')',a.c);return v===undefined?undefined:JSON.parse(v)};
function setUp(outcomes=['no_match']){const a=fake(),calls=[],base=a.c.fetch;a.c.fetch=async(url,opts)=>{if(url==='/ask-ace/full/api/property-status'){calls.push(JSON.parse(opts.body));const state=outcomes[Math.min(calls.length-1,outcomes.length-1)];return {ok:true,json:async()=>state==='found'?{state,key:'12345678901234567890'}:{state}};}return base(url,opts);};let before='';return {a,calls,async ask(t,plan){if(plan){a.plans.splice(0);a.plans.push(plan);}const result=await a.ask(t);const diff=result.slice(before.length);before=result;return diff;}};}
const plans={seller:{reply:'The best comparable properties are recent nearby sales.',goal:'seller',action:'answer',pending:'none'},finance:{reply:'A lender can discuss down payment and loan options. Your eligibility and quoted terms may vary.',goal:'buyer',action:'answer',pending:'none'},buyer:{reply:'We can talk about your next home.',goal:'buyer',action:'answer',pending:'none'}};
const addr=(a,expected)=>assert.match(get(a,'sellerLookup.address'),expected);
const privateSafe=a=>{assert.equal(a.submitted,0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Sample Drive')&&!JSON.stringify(x).includes('Fictional Street')&&!JSON.stringify(x).includes('Example Court')));};
for(const [lookup,value] of [['yeah I want to know if '+own+' is up for sale','okay what would be the value for that home'],['Is '+own+' currently listed?','Well what’s it worth?'],['See if '+own+' is on the market','Actually what would that property be worth?'],['Is '+own+' active?','Could you estimate the value of that house?'],['Okay what about '+own+'? Is that home for sale?','How much would that one be worth?']])await attempt('status -> value '+value,async()=>{const s=setUp();await ready();assert.match(await s.ask(lookup),/couldn’t find an active/);const r=await s.ask(value);assert.match(r,/address you already gave me|bedrooms and bathrooms/i);assert.doesNotMatch(r,/what.s the property address/i);addr(s.a,/2779 East Sample Drive/);assert.equal(get(s.a,'sellerLookup.stage'),'details');assert.equal(s.calls.length,1);privateSafe(s.a);});
await attempt('own address, financing, separate property lookup and valuation, back to own facts',async()=>{const s=setUp(['no_match','found']);await ready();await s.ask("I'm looking to sell my home");await s.ask('Probably two months but what is my home worth');await s.ask(own);await s.ask('yes');await s.ask('5 bedroom 3.5 bath');addr(s.a,/2779 East Sample Drive/);assert.equal(get(s.a,'sellerLookup.facts.beds'),'5');
 await s.ask('Hang on, how do I get preapproved for a mortgage?',plans.finance);
 assert.match(await s.ask('Okay is '+other+' up for sale?'),/couldn’t find an active/);
 assert.match(await s.ask('what would be the value for that home'),/address you already gave me/);addr(s.a,/2361 East Fictional Street/);assert.equal(get(s.a,'sellerLookup.facts.beds')??null,null);
 await s.ask('4 bedrooms two bathrooms');assert.equal(get(s.a,'sellerLookup.facts.beds'),'4');
 await s.ask('You know what, is '+third+' on the market?');assert.equal(s.calls.length,2);
 await s.ask('What is the value of that home?');addr(s.a,/500 West Example Court/);assert.equal(get(s.a,'sellerLookup.facts.beds')??null,null);
 await s.ask('Okay let’s go back to the value of my home');addr(s.a,/2779 East Sample Drive/);assert.equal(get(s.a,'sellerLookup.facts.beds'),'5');assert.equal(get(s.a,'sellerLookup.facts.baths'),'3.5');privateSafe(s.a);
});
await attempt('market status answer survives two educational detours and no new property reference',async()=>{const s=setUp(['found']);await ready();await s.ask('Is '+other+' up for sale?');await s.ask('What is the buyer broker agreement?',plans.buyer);await s.ask('What is earnest money?',plans.buyer);await s.ask('Okay and what is that house worth?');addr(s.a,/2361 East Fictional Street/);assert.equal(s.calls.length,1);privateSafe(s.a);});
await attempt('search filters do not become a selected property or override old owner',async()=>{const s=setUp();await ready();await s.ask('Is '+other+' for sale?');await s.ask('Okay actually look at homes in Gilbert under $850,000');await s.ask('What did I say my budget was?',plans.buyer);const r=await s.ask('What is that home worth?',{reply:'Which property do you mean?',goal:'buyer',action:'answer',pending:'none'});assert.doesNotMatch(r,/address you already gave me/);assert.equal(get(s.a,'sellerLookup.address'),'');privateSafe(s.a);});
await attempt('different home reference does not imply estimated value or submit a request',async()=>{const s=setUp(['unavailable']);await ready();await s.ask('Is '+other+' for sale?');await s.ask("No I don't want a valuation, explain what a CMA is",plans.seller);assert.equal(get(s.a,'sellerLookup.address'),'');assert.equal(s.calls.length,1);privateSafe(s.a);});
await attempt('status from remembered property without retransmitting to model',async()=>{const s=setUp(['no_match','found']);await ready();await s.ask('Is '+other+' for sale?');let r=await s.ask('Can you check if that home is still available?');assert.match(r,/I found an active listing/);assert.equal(s.calls.length,2);assert.deepEqual(s.calls[0],s.calls[1]);privateSafe(s.a);});
await attempt('new chat clears property reference and no stale consent',async()=>{const s=setUp();await ready();await s.ask('Is '+other+' for sale?');await s.ask('start over');const r=await s.ask('What is that home worth?',{reply:'Which home are you asking about?',goal:'seller',action:'answer',pending:'none'});assert.doesNotMatch(r,/address you already gave me/);assert.equal(get(s.a,'sellerLookup.address'),'');privateSafe(s.a);});
// Multi-turn mixed-topic curves: varied colloquial, self-correcting queries
// rather than a grid of single-turn synonyms. Explicit address and property
// identity are the assertions, not an arbitrary exact model sentence.
const detours=[
 ["Wait, what does the SPDS say about disclosure timing?",{reply:'Check the signed contract and discuss disclosure timing with your REALTOR.',goal:'seller',action:'answer',pending:'none'}],
 ["Actually, how do I get preapproved?",plans.finance],
 ["Oh hang on, I spilled my coffee",plans.buyer],
 ["What if the inspection finds termites?",{reply:'Review the findings and discuss repair options with your agent.',goal:'buyer',action:'answer',pending:'none'}],
 ["Do I need a buyer broker agreement just to see a listing online?",plans.buyer],
 ["With a mortgage, does preapproval mean I am guaranteed a loan?",plans.finance],
 ["What do I need to know about earnest money?",plans.buyer],
 ["If I sell as-is, do I still have to disclose problems?",plans.seller],
 ["How much do I save if I negotiate closing costs?",plans.finance],
 ["If I remodel my kitchen, will I get dollar for dollar back?",plans.seller]
];
for(let i=0;i<20;i++)await attempt('messy buyer/seller context '+i,async()=>{const s=setUp([i%2?'found':'no_match','no_match']);await ready();await s.ask("Well I'm thinking about selling my home");await s.ask('I might sell in three months, what do you think my home is worth?');await s.ask(own);await s.ask(i%2?'that is correct':'yes');await s.ask('five bedrooms, three and a half bathrooms');addr(s.a,/2779 East Sample Drive/);
 await s.ask('Actually hold off, is '+other+' in Arizona up for sale?'); // malformed duplicate region may clarify; be human and finish naturally
 if(!s.calls.length)await s.ask(other);
 assert.equal(s.calls.length,1);for(let j=0;j<3;j++){const [t,p]=detours[(i+j*3)%detours.length];await s.ask(t,p);}
 await s.ask(i%2?'What would that home be worth?':'Well what’s it worth?');addr(s.a,/2361 East Fictional Street/);await s.ask('Four bedrooms and two baths');assert.equal(get(s.a,'sellerLookup.facts.beds'),'4');
 await s.ask('Okay, wait, what about '+third+'? Is that home on the market?');assert.equal(s.calls.length,2);
 await s.ask('What is the value of the first property we checked?');addr(s.a,/2361 East Fictional Street/);assert.equal(get(s.a,'sellerLookup.facts.beds'),'4');
 await s.ask('All right, back to what my home is worth');addr(s.a,/2779 East Sample Drive/);assert.equal(get(s.a,'sellerLookup.facts.beds'),'5');privateSafe(s.a);
});
await attempt('clicked listing is a valid property reference, not a new seller address prompt',async()=>{const s=setUp();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation={goal:'buyer',pending:'none',searchPrepared:true}",s.a.c);s.a.setCurrent('https://www.adtrealtyaz.com/homes?listing=12345678901234567890&embed=ace&qa=1',[], '700 W SAMPLE Street, Chandler AZ');const r=await s.ask('What would that home be worth?');assert.match(r,/address you already gave me/);addr(s.a,/700 W SAMPLE Street/);privateSafe(s.a);});
await attempt('unselected search grid never guesses which home',async()=>{const s=setUp();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation={goal:'buyer',pending:'none',searchPrepared:true}",s.a.c);s.a.setCurrent('https://www.adtrealtyaz.com/homes?city=Chandler&embed=ace&qa=1');const r=await s.ask('What would that home be worth?');assert.match(r,/Which property would you like me to check/);assert.equal(get(s.a,'sellerLookup.address'),'');privateSafe(s.a);});
const failed=rows.filter(x=>!x.pass);console.log(JSON.stringify({total:rows.length,passed:rows.length-failed.length,failed},null,2));assert.equal(failed.length,0);
