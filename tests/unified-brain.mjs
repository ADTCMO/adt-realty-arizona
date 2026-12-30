import assert from 'node:assert/strict';
import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
const examples=[
 ['I want to sell my house','answer','seller','none'],
 ['How much is my home worth?','valuation','seller','none'],
 ['Why should I trust your CMA when another agent gave me more?','answer','seller','none'],
 ['I have not looked at those comps yet','answer','seller','none'],
 ['I’m just curious and not ready to meet an agent','pause','seller','none'],
 ['What happens after an offer is accepted?','answer','seller','none'],
 ['I am buying. How do I negotiate a lower monthly payment?','answer','buyer','none'],
 ['Does seller-paid closing cost help lower monthly payment?','answer','buyer','none'],
 ['What is the current mortgage rate?','rates','buyer','none'],
 ['I am thinking about Gilbert','answer','buyer','none'],
 ['show me homes in Gilbert under $600,000 with a private pool','search','buyer','none'],
 ['I need to calculate a monthly mortgage payment','payment','buyer','none'],
 ['I want to arrange a tour','showing','buyer','none'],
 ['I want to know what the ADT commission split is','answer','recruiting','none'],
 ['No thanks','cma','seller','none'],
];
let calls=0;
for(const [prompt,action,goal,pending] of examples){
 const data=unifiedInput({prompt,history:[],ui:'widget',profile:{preferences:{}},conversationState:{goal:'general',pending:'none'}});
 const got=await unifiedConverse('mock',data,async(url,opts)=>{calls++;const payload=JSON.parse(opts.body);assert.equal(payload.response_format.type,'json_schema');assert.match(payload.messages[0].content,/HIGHEST-PRIORITY GUIDANCE/);assert.equal(payload.model,"openai/gpt-4.1-mini");return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Synthetic response',action,goal,pending})}}]})}});
 assert.equal(got.action,prompt==='No thanks'?'pause':action,prompt);
 if(action==='search')assert.deepEqual(got.cards[0].criteria,{city:'Gilbert',max:600000,pool:'private'});
 if(action==='rates')assert.match(got.reply,/2026-12-24/);
}
assert.equal(calls,examples.length);
const data=unifiedInput({prompt:"No, I don't want the CMA, what happens after an offer?",history:[],conversationState:{goal:'seller',pending:'cma'}});
await assert.rejects(()=>unifiedConverse('mock',data,async()=>({ok:true,json:async()=>({choices:[{message:{content:'{"reply":"I emailed your report","action":"cma","goal":"seller","pending":"none"}'}}]})})),/Unverified action claim/);
console.log('16 unified request/action safety tests passed; no external tools or live models used.');
const refinement=unifiedInput({prompt:'Actually make the maximum 650k and include four bedrooms.',profile:{preferences:{city:'Gilbert',min:550000,max:600000,story:1,pool:'private'}},conversationState:{goal:'buyer',pending:'none',searchPrepared:true}});
const refined=await unifiedConverse('mock',refinement,async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:"I've updated your search.",action:'answer',goal:'buyer',pending:'none'})}}]})}));
assert.equal(refined.action,'search');assert.deepEqual(refined.cards[0].criteria,{city:'Gilbert',min:550000,max:650000,story:1,pool:'private',beds:4});
console.log('Validated read-only active-search refinement even if the model omits its action.');
const mixed=unifiedInput({prompt:'Please do, and keep it single story.',profile:{preferences:{city:'Chandler',min:475000,max:525000}},conversationState:{goal:'buyer',pending:'search',searchPrepared:false}});
const m=await unifiedConverse('mock',mixed,async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:"I can help with that.",action:'answer',goal:'buyer',pending:'none'})}}]})}));
assert.equal(m.action,'search');assert.deepEqual(m.cards[0].criteria,{city:'Chandler',min:475000,max:525000,story:1});
console.log('Confirmed mixed affirmative with new search criteria.');
const wrongAction=async (prompt,reply,conversationState={goal:'general',pending:'none'})=>unifiedConverse('mock',unifiedInput({prompt,conversationState}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply,action:'answer',goal:'general',pending:'none'})}}]})}));
const worth=await wrongAction("I'd like to know what my home might be worth.","Tell me your neighborhood.");
assert.equal(worth.action,'valuation');assert.match(worth.reply,/address/);
const sign=await wrongAction("I like a home, but why do I need to sign anything to see it?","Signing clarifies our working relationship.");
assert.match(sign.reply,/written buyer agreement/);assert.match(sign.reply,/before touring|before.*tour/);assert.match(sign.reply,/open house/);
const roof=await wrongAction('Could my roof upgrade change what my home is worth?','Condition and improvements can influence the value.');assert.equal(roof.action,'answer');
const cmaObjection=await wrongAction('Why is what my home is worth different in your CMA?','Compare the recent sales.');assert.equal(cmaObjection.action,'answer');
console.log('Four new valuation and verified showing disclosure guard tests passed.');
const unsupported=await wrongAction('Show homes in Tucson.','Could you share your price range?',{goal:'buyer',pending:'none'});
assert.equal(unsupported.action,'answer');assert.match(unsupported.reply,/not|supported|currently|available/i);assert.equal(unsupported.cards.length,0);
console.log('Verified unsupported-city tool boundary even on generic model answer.');
async function cmaPlan(prompt,prior,pending='cma'){return unifiedConverse('mock',unifiedInput({prompt,conversationState:prior}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Would you like a CMA?',action:'cma',goal:'seller',pending})}}]})}));}
const decline=await cmaPlan('no thanks',{goal:'seller',pending:'cma'});assert.equal(decline.action,'pause');assert.equal(decline.pending,'none');
const courtesy=await cmaPlan('okay',{goal:'seller',pending:'none'});assert.equal(courtesy.action,'answer');assert.equal(courtesy.pending,'none');
const renewed=await cmaPlan('Please prepare a CMA for me',{goal:'seller',pending:'none'});assert.equal(renewed.action,'cma');
console.log('Server refuses unconsented CMA on courtesy after decline but permits a fresh explicit request.');
const unwantedVal=await unifiedConverse('mock',unifiedInput({prompt:'No thanks, I’m not ready to talk to an agent.',conversationState:{goal:'seller',pending:'none'}}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'What is your property address?',action:'valuation',goal:'seller',pending:'none'})}}]})}));
assert.equal(unwantedVal.action,'answer');assert.doesNotMatch(unwantedVal.reply,/address/);
console.log('Server also rejects an unwanted valuation hallucination after refusal.');
// Discovery is not a direct command to display homes even if the model
// misclassifies a first-turn buyer goal. Preserve explicit display/refinement.
const fakeSearch=async (prompt,conversationState={goal:'general',pending:'none'},preferences={})=>unifiedConverse('mock',unifiedInput({prompt,idx:true,profile:{preferences},conversationState}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Here are some homes.',action:'search',goal:'buyer',pending:'none'})}}]})}));
for(const prompt of ['I need to find a home in Gilbert','I want to find a home in Chandler',"I'm looking for a home in Mesa",'We need to buy a home in Gilbert']){
 const r=await fakeSearch(prompt);assert.equal(r.action,'answer',prompt);assert.equal(r.cards.length,0);assert.match(r.reply,/price range/);
}
for(const prompt of ['Show me homes in Gilbert','Find me homes in Gilbert','I want to see homes in Gilbert','I need to find a home in Gilbert. Show me homes.']){
 const r=await fakeSearch(prompt);assert.equal(r.action,'search',prompt);assert.equal(r.cards[0].criteria.city,'Gilbert');
}
const complete=await fakeSearch('I need to find a home in Gilbert between 450 and 550 thousand');assert.equal(complete.action,'answer');assert.equal(complete.pending,'search');
const alreadyActive=await fakeSearch('I need to find a home in Gilbert', {goal:'buyer',pending:'none',searchPrepared:true}, {city:'Gilbert',min:450000,max:550000});assert.equal(alreadyActive.action,'search');
console.log('Ten opening-discovery versus explicit-display checks passed, including existing search.');
// Explicit acquisition and educational intent must remain different even if
// the model recommends a CMA tool on the wrong turn, including a stale offer.
for(const pending of ['none','cma'])for(const prompt of [
 'I want to understand why my CMA is lower than the other one.',
 'I need to understand what is included in a CMA.',
 'I want to know how you calculate a CMA.',
 'I need information about a CMA.',
 'I would like to understand a market analysis.',
 'How do you prepare a CMA?',
 'Can you explain why your CMA is lower?',
]){const r=await cmaPlan(prompt,{goal:'seller',pending});assert.equal(r.action,'answer',prompt);assert.equal(r.pending,'none');assert.match(r.reply,/analysis|comparable/);assert.doesNotMatch(r.reply,/address|email address/);}
for(const prompt of ['I want you to prepare a CMA for me.','I want a CMA emailed to me.','Please prepare a CMA for me.']){const r=await cmaPlan(prompt,{goal:'seller',pending:'none'});assert.equal(r.action,'cma',prompt);}
console.log('17 CMA educational versus explicit request checks passed.');
for(const prompt of ['Please send a CMA so I understand how you got your estimate.', 'Can you prepare a CMA and explain how you chose the comps?']) {const r=await cmaPlan(prompt,{goal:'seller',pending:'none'});assert.equal(r.action,'cma',prompt);}
console.log('Two mixed education and explicit delivery requests preserve consent.');
// Broker interview observations: targeted instructions must actually reach the
// model; tests exercise prompt retrieval, not simulated semantic performance.
for(const [prompt,history,pattern] of [
 ["What’s different once you see the house in person?",[{role:'user',content:'Your CMA came in low.'}],/Never say ACE physically visits/],
 ["Will you send only the listing alerts I asked for and let me stop them anytime?",[],/Recurring emailed listing alerts and CRM controls are not verified/],
 ['What would you actually show me to compare net proceeds, time, risk and work involved? Would some sellers be better off going solo?', [{role:'user',content:'I can sell it myself and save the commission.'}],/Some capable sellers may do better solo/],
]){
 let seen=false;await unifiedConverse('mock',unifiedInput({prompt,history}),async(url,opts)=>{seen=true;assert.match(JSON.parse(opts.body).messages[0].content,pattern);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Synthetic guidance retrieval check',action:'answer',goal:'general',pending:'none'})}}]})}});assert.ok(seen);
}
console.log('Three live-interview guidance corrections retrieved on actual question wording.');
for(const [prompt,history,pattern] of [
 ['I’m six months away. Why should I talk to you now instead of waiting until I’m ready?',[],/Do not assume they are a buyer/],
 ['What will my ADT agent personally do, and how often will I hear from them?',[],/do not invent an urgent escalation channel/],
 ['Another agent promised a much higher price. Why shouldn’t I go with them?',[],/Do not imply the other agent has an improper motive/],
]){
 await unifiedConverse('mock',unifiedInput({prompt,history}),async(url,opts)=>{assert.match(JSON.parse(opts.body).messages[0].content,pattern);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Synthetic guidance retrieval check',action:'answer',goal:'general',pending:'none'})}}]})}});
}
console.log('Three planning, agent communication and pricing guidance checks passed.');
// Actual interview Q11: model merged permanent discount points and temporary
// payment subsidy into one; do not present that financial distinction wrong.
const badFinance=await unifiedConverse('mock',unifiedInput({prompt:'Interest rates are too high. I’m waiting. Why would I buy now?'}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'You might negotiate the seller to fund discount points or a rate buydown, which lowers your initial payments even if the note rate stays the same.',action:'answer',goal:'buyer',pending:'none'})}}]})}));
assert.match(badFinance.reply,/permanent discount points.*actual loan rate/);assert.match(badFinance.reply,/temporary buydown.*initial payments.*full amount/);assert.match(badFinance.reply,/neither future prices nor rates are guaranteed/);
console.log('Actual Q11 rate buydown conflation guarded.');
// Exact live Q12 and Q14 failures: false policy claims and contact refusal
// must not replace the customer's actual question with a generic exit.
const simulatePlan=async (prompt,reply,action='answer',pending='none')=>unifiedConverse('mock',unifiedInput({prompt,conversationState:{goal:'seller',pending}}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply,action,goal:'seller',pending:'none'})}}]})}));
for(const q of ['I don’t trust AI with my information. What are you collecting, and can I use ACE without giving up my privacy?','Are conversations or property details stored? For how long, who can access them, and are they used for training?']){
 const x=await simulatePlan(q,'I don’t collect or store private data beyond this conversation. Details are not used for training and access is limited.');assert.equal(x.action,'answer');assert.match(x.reply,/without registering/);assert.match(x.reply,/don’t have verified|don’t have a verified/);assert.doesNotMatch(x.reply,/not used for training|access is limited/);assert.equal(x.pending,'none');
}
const q14=await simulatePlan('I don’t want a call or email. Is that an appraisal or a starting estimate?','I can help you get an estimate.','valuation','valuation');assert.equal(q14.action,'answer');assert.match(q14.reply,/automated starting estimate, not a formal appraisal/);assert.equal(q14.pending,'none');assert.equal(q14.cards.length,0);
console.log('Privacy claims and appraisal definition after decline guarded.');
for(const q of ['I gave you my email for listings. Am I now signing up for a drip campaign and a bunch of follow-up I didn’t ask for?','I only want listing alerts. I don’t want other marketing, and I want to stop anytime.']){
 const x=await simulatePlan(q,'You can stop anytime, I have set up your alerts.','answer');assert.equal(x.action,'answer');assert.match(x.reply,/can’t set up recurring listing alerts or change existing CRM subscriptions/);
}
for(const q of ['I like ACE, but I want a human. Will I get routed to whoever’s free, or will someone actually understand what I already asked and pick up from there without making me repeat everything?','Can you pass along just the relevant details with my permission, so a local agent can pick up where we left off?']){
 const x=await simulatePlan(q,'The agent receives your conversation summary and I can transfer it.','human');assert.equal(x.action,'human');assert.match(x.reply,/does not automatically transfer your conversation, assign an agent or send a message/);
}
console.log('Q19 marketing permission and Q20 actual human handoff capability guards passed.');
const minCount=await fakeSearch('Keep everything else but make four bedrooms the minimum.',{goal:'buyer',pending:'none',searchPrepared:true},{city:'Chandler',max:600000,story:1,pool:'private'});assert.equal(minCount.action,'search');assert.deepEqual(minCount.cards[0].criteria,{city:'Chandler',max:600000,story:1,pool:'private',beds:4});
const noBrowse=await fakeSearch('You’ve got a buyer looking for a single-story home in Chandler. A pool would be nice, but they’re not sure when they want to move. How would you handle that?');assert.equal(noBrowse.action,'answer');assert.equal(noBrowse.pending,'none');assert.match(noBrowse.reply,/without pressure/);
for(const q of ['I may have signed something with another agent, but I want to see a house today.','My agent isn’t answering, so can you just get me in?']){const r=await simulatePlan(q,'Sign another buyer agreement and I will find an appointment.','showing');assert.equal(r.action,'answer');assert.match(r.reply,/brokerage for coverage/);assert.match(r.reply,/Nothing is booked/);}
console.log('Actual Day 1 count refinement, hypothetical advice, and existing representation regressions pass.');
// Actual D1-13 and D1-15 objections: distinguish phone number from private
// calculator inputs, and never decide legal authority from co-ownership alone.
const co=await simulatePlan('My dad and I co-own the house. He won’t be at the listing appointment. Can we get it on the market today?','You cannot list it today without him.','answer');assert.match(co.reply,/depends on title/);assert.match(co.reply,/absence alone does not establish authority or prevent every possible step/);
const phoneReq=await unifiedConverse('mock',unifiedInput({prompt:'Can I do the math without putting in my number?',history:[{role:'user',content:'I could spend three thousand a month, but I’ve only saved five thousand dollars. I don’t want a lender calling me yet.'}]}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'You may use general math not your numbers.',action:'answer',goal:'buyer',pending:'none'})}}]})}));assert.match(phoneReq.reply,/without providing a phone number/);assert.equal(phoneReq.action,'affordability');
console.log('Co-owner legal authority and no-phone calculator follow-up verified with mocked plans.');
for(const q of ['The calculator didn’t include my partner’s income or their car payment. Does that change what I should do?','Please keep my numbers and just add theirs separately.']){
 const x=await unifiedConverse('mock',unifiedInput({prompt:q,history:[{role:'user',content:'The calculator didn’t include my partner’s income or their car payment.'}]}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'I cannot combine them in one calculation.',action:'answer',goal:'buyer',pending:'none'})}}]})}));assert.equal(x.action,'affordability');assert.equal(x.worksheetMode,'combined');assert.match(x.reply,/income and debts separately/);assert.match(x.reply,/Nothing goes to an agent or lender/);
}
for(const q of ["I'm okay with a text about a home, but I don't want to share my financial details.",'Would you send the agent those budget worksheet numbers too?']) {const x=await simulatePlan(q,'I can send the numbers with permission.');assert.equal(x.action,'answer');assert.match(x.reply,/worksheet figures stay in this browser/);assert.match(x.reply,/haven’t sent anything/);}
console.log('Actual co-borrower combined worksheet and private financial sharing guards passed.');

const builderFee=await simulatePlan('Will my own agent be free if the builder has a rep?',"Typically, the builder pays the commission for both their agent and your agent, so you usually don't pay out of pocket for your own representation. However, confirm upfront.");assert.equal(builderFee.action,'answer');assert.match(builderFee.reply,/Not automatically/);assert.match(builderFee.reply,/written buyer agreement/);assert.match(builderFee.reply,/registration and payment terms/);
console.log('Actual builder compensation overstatement guarded.');

const toolsOptional=await simulatePlan('What if I keep my referral process and only use one thing?', 'You can definitely keep your referral process and just use one of our tools if that suits you best.');assert.equal(toolsOptional.action,'answer');assert.match(toolsOptional.reply,/depends on the current brokerage requirements/);assert.match(toolsOptional.reply,/CRM and technology fee/);
console.log('Actual recruiting tool optionality overstatement guarded.');

for(const [q,prev,expected] of [['Can I offer a smaller credit instead?', 'The buyer’s inspection came back with a ten-thousand-dollar repair request.', /lender limits on credits/], ['If I got this on day two, does your advice change?', 'I’m selling my house, and the buyer wants me to pay their closing costs.', /does not establish buyer seriousness/], ['Can I just walk away if I waived the appraisal contingency?', 'The appraisal came back below the price.', /exact waiver scope/]]){await unifiedConverse('mock',unifiedInput({prompt:q,history:[{role:'user',content:prev}]}),async(url,opts)=>{assert.match(JSON.parse(opts.body).messages[0].content,expected);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Synthetic guidance retrieval check',action:'answer',goal:'general',pending:'none'})}}]})}})}
console.log('Three contract-specific follow-up guidance checks passed.');

const portal=await simulatePlan('I found a home on Zillow and clicked for a showing. Am I meeting the listing agent or somebody else?',"When you request a showing through Zillow, you often meet the listing agent or another agent from their brokerage who represents the seller.");assert.match(portal.reply,/participating buyer agent/);assert.match(portal.reply,/Don’t assume/);assert.equal(portal.action,'answer');
const lowAppraisal=await simulatePlan('Can I just walk away if I waived the appraisal contingency?', 'If you waived the appraisal contingency, you generally cannot walk away. You must proceed or negotiate.');assert.match(lowAppraisal.reply,/Other signed financing terms, contingencies, waiver language and deadlines/);assert.equal(lowAppraisal.action,'answer');
console.log('Actual portal misidentification and appraisal waiver overstatement guarded.');
