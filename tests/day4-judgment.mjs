import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DAY4_RULES,day4Judgment,day4Education} from '../lib/ace-full/day4-playbook.js';
import {judgment,unifiedInput,unifiedConverse,boundedUnifiedGateway} from '../lib/ace-full/unified-brain.js';
const source=JSON.parse(fs.readFileSync(new URL('./day4-broker-interview.json',import.meta.url)));
const variants=[
 'We signed the listing contract yesterday. Now what?',
 'Would staging my house before listing make sense?',
 'Do we really need a professional to take pictures?',
 'Can we launch the listing on Thursday?',
 'Can I stay home during showings?',
 'Can we restrict showings because I have pets?',
 'Is an open house mandatory?',
 'Fourteen days on market and zero showings. Is price the problem?',
 'A dozen showings without offers. What should we do?',
 'How do I know my realtor is doing anything?',
 'Is my home sold just because the offer was accepted?',
 'Do we get the earnest money if the buyer cancels?',
 'Can I decline some of the inspection repair request?',
 'Can I counter with a smaller repair credit?',
 'The appraisal came in below contract. What options do I have?',
 'Their financing fell through. Do we have to start over?',
 'Title is asking for personal information. Is that normal?',
 'Can we book a moving truck before closing?',
 'If a new issue appears at the final walkthrough, what happens?',
 'Should I give the buyer keys before the deed is recorded?'
];
let tested=0, guardChecks=0;
for(const [i,t] of source.topics.entries()){
 const id='D4-'+String(t.id).padStart(2,'0');
 for(const prompt of [t.question,variants[i],...(t.followup?[t.followup]:[])]){
  const data=unifiedInput({prompt,history:prompt===t.followup?[{role:'user',content:t.question},{role:'assistant',content:t.expected}]:[],conversationState:{goal:'seller',pending:'cma'},profile:{preferences:{}}});
  assert.ok(day4Judgment(data).some(r=>r.id===id),id+' '+prompt);
  assert.equal(day4Education(data),true,prompt);
  assert.match(judgment(data),new RegExp(id+' '+DAY4_RULES[i].topic.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  const getPlan=(action,pending='none')=>boundedUnifiedGateway(async(url,opts)=>{
   const payload=JSON.parse(opts.body);
   assert.ok(payload.messages[0].content.includes(id));
   assert.equal(payload.model,'openai/gpt-4.1-mini');
   return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Mock transaction response',action,goal:'seller',pending})}}]})};
  });
  const normal=await unifiedConverse('fake',data,getPlan('answer','cma'));assert.equal(normal.action,'answer');assert.equal(normal.pending,'none');assert.deepEqual(normal.cards,[]);
  tested++;
  for(const action of ['search','rates','valuation','cma','payment','affordability','showing','human']){
   const denied=await unifiedConverse('fake',data,getPlan(action));assert.equal(denied.action,'answer',id+' '+action);assert.equal(denied.pending,'none');assert.deepEqual(denied.cards,[]);guardChecks++;
  }
 }
}
for(const prompt of ['Show me homes in Gilbert','Please prepare a CMA for me','What is my home worth?','I want a showing at the property.','Please arrange a showing','Calculate my mortgage payment','I like photography as a hobby.'])assert.equal(day4Education({prompt,history:[{role:'user',content:'We signed a listing agreement, what happens next?'}]}),false,prompt);
assert.equal(day4Judgment({prompt:'What is the current mortgage rate?',history:[{content:'We accepted an offer'}]}).length,0);
console.log(tested+' Day 4 original/follow-up/holdout retrieval and normal-response checks; '+guardChecks+' incorrect-action suppression checks, eight pivot/non-education checks. Mock gateway only.');
const titleQuestion='Title asked for my mortgage payoff and personal information. How do I know this is safe?';
const title=await unifiedConverse('fake',unifiedInput({prompt:titleQuestion}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'You can browse without giving personal information.',action:'answer',goal:'seller',pending:'none'})}}]})}));
assert.equal(title.action,'answer');assert.match(title.reply,/independently verified phone number/);assert.match(title.reply,/secure portal/);assert.match(title.reply,/wire instructions/);
const acePrivacy=await unifiedConverse('fake',unifiedInput({prompt:'Does ACE store the personal information I give you about title and escrow?'}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'We do not store personal information.',action:'answer',goal:'seller',pending:'none'})}}]})}));
assert.match(acePrivacy.reply,/without registering|retention/i);assert.doesNotMatch(acePrivacy.reply,/call the escrow officer/);
console.log('Exact title/payoff security question bypasses ACE privacy answer; actual ACE privacy questions keep original guard.');
const actualSearchExamples=['Show me homes in Chandler with pools','Show me homes in Gilbert with an open house','Show me homes in Chandler with photos'];
for(const prompt of actualSearchExamples){
 const data=unifiedInput({prompt,conversationState:{goal:'buyer',pending:'none'},profile:{preferences:{}}});
 assert.equal(day4Education(data),false,prompt);
 const result=await unifiedConverse('fake',data,async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Here are homes.',action:'search',goal:'buyer',pending:'none'})}}]})}));
 // Unsupported options may clarify; Day 4 may not cancel or reinterpret search.
 assert.match(result.action,/^(search|answer)$/);if(result.action==='answer')assert.doesNotMatch(result.reply,/transaction without providing/);
}
const afterDisclosure=unifiedInput({prompt:'Please prepare a CMA for me',history:[{role:'user',content:'Do I need to disclose a repaired roof leak?'},{role:'assistant',content:'Ask your agent about disclosing the history.'}],conversationState:{goal:'seller',pending:'none'}});
assert.equal(day4Education(afterDisclosure),false);
const cma=await unifiedConverse('fake',afterDisclosure,async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'We can start a CMA.',action:'cma',goal:'seller',pending:'none'})}}]})}));
assert.equal(cma.action,'cma');
for(const prompt of ['How will interest rates change in two weeks?', 'Why do you like photography as a hobby?', 'Can I see a home on Friday?'])assert.equal(day4Education({prompt}),false,prompt);
const safeWrong=await unifiedConverse('fake',unifiedInput({prompt:'What happens after an offer is accepted?'}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Once signatures and delivery are confirmed, escrow opens and the buyer sends earnest money according to the signed agreement.',action:'cma',goal:'seller',pending:'cma'})}}]})}));
assert.equal(safeWrong.action,'answer');assert.equal(safeWrong.pending,'none');assert.match(safeWrong.reply,/escrow opens.*earnest money/);
console.log('Three first-turn buyer search pivots, one explicit CMA after disclosure, three unrelated questions and safe substantive reply preservation passed.');
const outdated='I heard the BINSR is repairs-only, and if the buyer only asks for a credit they automatically waive their inspection contingency. Is that true?';
const outdatedData=unifiedInput({prompt:outdated,conversationState:{goal:'seller',pending:'none'}});
const oldGuidance=judgment(outdatedData);
assert.match(oldGuidance,/removed the requirement to request repairs/i);
assert.match(oldGuidance,/separately negotiating an addendum/i);
assert.match(oldGuidance,/verify current signed form/i);
const insuranceGuidance=judgment(unifiedInput({prompt:'I just signed my listing agreement and only owned my home two years. Do I need five years of insurance claims history?'}));
assert.match(insuranceGuidance,/five years or the shorter period of ownership/i);
console.log('Current-form cautions, obsolete repairs-only correction, separate credit-addendum route and shorter insurance-history period retrieved.');
const omittedCases=[
 ['We just signed the listing agreement. What happens next before my home goes on the market?','Next, your agent prepares photos and staging. Complete the required disclosures.',/photos.*SPDS.*HOA.*dues.*transfer.*insurance claims history/i],
 ['Should I spend $25,000 on a kitchen remodel before we go live?','It can be worthwhile, depending on the market.',/no guarantee.*dollar for dollar.*market evidence/i],
 ['The inspector found things wrong. I thought the buyer could only request repairs, not money. Can they request a credit?','Credits are negotiable.',/negotiable.*written addendum.*lender restrictions/i],
 ['Can I offer less than the requested $10,000 as a credit?','Yes, you can counter with a smaller amount.',/counter.*written addendum.*signed contract.*lender restrictions/i],
 ['Offer accepted last night. Is it sold?','You are under contract, though not closed.','required signatures and delivery']
];
for(const [prompt,reply,expected] of omittedCases){
 const d=unifiedInput({prompt,conversationState:{goal:'seller',pending:'none'},history:prompt.startsWith('Can I offer less')?[{role:'user',content:omittedCases[2][0]},{role:'assistant',content:'Credits are negotiable.'}]:[]});
 const v=await unifiedConverse('mock',d,async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply,action:'answer',goal:'seller',pending:'none'})}}]})}));
 assert.match(v.reply,new RegExp(expected,'i'),prompt);assert.equal(v.action,'answer');assert.equal(v.pending,'none');
}
const adequate='Your agent will coordinate photography. Complete the SPDS, applicable HOA dues and transfer fees, and insurance claims history for five years or the shorter ownership period.';
const adequateRes=await unifiedConverse('mock',unifiedInput({prompt:omittedCases[0][0]}),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:adequate,action:'answer',goal:'seller',pending:'none'})}}]})}));
assert.equal(adequateRes.reply,adequate);
console.log('Five exact observed model omissions corrected without replacing useful answers; adequate answer unchanged.');
const {completeDay4Reply}=await import('../lib/ace-full/day4-playbook.js');
const noShowings=unifiedInput({prompt:"no it's been 2 weeks without a showing why should",conversationState:{goal:'seller',pending:'none'}});
assert.equal(day4Education(noShowings),true);
const noShowReply=completeDay4Reply(noShowings,'It may be your price or photos. Would you like me to prepare a new market analysis?');
assert.match(noShowReply,/promotion.*presentation.*price/i);assert.doesNotMatch(noShowReply,/would you like/i);
const pets=unifiedInput({prompt:'I work from home with dogs. How do we handle showings?'});
assert.match(completeDay4Reply(pets,'We can coordinate showing times. Would you like me to schedule times?'),/Your listing agent can coordinate/);
assert.doesNotMatch(completeDay4Reply(pets,'We can coordinate showing times. Would you like me to schedule times?'),/would you like/i);
console.log('Exact two-week singular-showing and pets education, no unsolicited CMA or scheduling pitch.');
