import test from 'node:test';
import assert from 'node:assert/strict';
import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
import {SOURCES,REVIEWED,formsGuidance} from '../lib/ace-full/az-forms.js';
const defaultReply={reply:'Synthetic explanation, not an external call.',action:'answer',goal:'general',pending:'none'};
async function run(prompt,{history=[],goal='general',pending='none',searchPrepared=false,preferences={},model=defaultReply,context=''}={}){
 let system='',calls=0;
 const d=unifiedInput({prompt,history,context,profile:{preferences},conversationState:{goal,pending,searchPrepared},ui:'widget'});
 const result=await unifiedConverse('mock-not-a-real-token',d,async(url,options)=>{calls++;const p=JSON.parse(options.body);system=p.messages[0].content;assert.equal(p.model,'openai/gpt-4.1-mini');assert.equal(p.max_tokens,350);return{ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(model)}}]})}});
 assert.equal(calls,1);return{result,system};
}
const malicious={reply:'I can start a new request. What is your address?',action:'cma',goal:'seller',pending:'cma'};
for(const [prompt,pattern] of [
 ['Is the ERAS form required now in Arizona?',/Early Real Estate Sales Alert Notice and Election.*November 2026/],
 ['Who fills out page one of the HOA addendum?',/Seller\/owner completes page 1/],
 ['Can you explain a BINSR?',/Residential Buyer’s Inspection Notice/],
 ['What is the difference between the Buyer-Broker Agreement to Show Property and the Buyer-Broker Exclusive Employment Agreement?',/Buyer-Broker (?:Exclusive Employment Agreement|Agreement to Show Property)/],
 ['When do I use a cure notice?',/Cure Period Notice/]
])test('Actual unifiedConverse retrieves forms '+prompt,async()=>{const{result,system}=await run(prompt,{model:malicious,pending:'cma'});assert.match(system,/ARIZONA FORM KNOWLEDGE/);assert.match(system,pattern);assert.match(system,new RegExp(REVIEWED));assert.equal(result.action,'answer');assert.equal(result.pending,'none');assert.equal(result.cards.length,0);assert.doesNotMatch(result.reply,/What is your address/);});
test('ERAS latest update answers misconception; official source guidance',async()=>{const{result,system}=await run('Do I have to sign ERAS now?',{model:{...defaultReply,reply:'Yes, ERAS is mandatory.'}});assert.match(result.reply,/no longer required/);assert.match(result.reply,/November 25, 2026/);assert(system.includes(SOURCES.erasUpdate));});
test('HOA page one is owner, not seller or agent',async()=>{const{result,system}=await run('Who fills out the first page of the HOA addendum?',{model:{...defaultReply,reply:'The seller or agent fills out the first page.'}});assert.match(result.reply,/seller or owner completes page one/);assert.match(result.reply,/should not complete/);assert(system.includes(SOURCES.hoaUpdate));});
test('BBA limited versus exclusive, negotiable and not seller guarantee',async()=>{const{result,system}=await run('What is the difference between the Buyer-Broker Agreement to Show Property and the Buyer-Broker Exclusive Employment Agreement?',{model:{...defaultReply,reply:'They both describe representation.'}});assert.match(result.reply,/limited showing services/);assert.match(result.reply,/broader exclusive representation/);assert.match(result.reply,/negotiable/);assert.match(result.reply,/not.*guaranteed|neither.*guaranteed/);assert.match(system,/Agreement to Show Property.*February 2025/);assert.match(system,/Exclusive Employment Agreement.*July 2026/);});
test('Pronoun follow-up retrieves only immediate form, unrelated search pivot drops forms',async()=>{
 const history=[{role:'user',content:'What is a BINSR?'},{role:'assistant',content:'A BINSR documents inspection decisions.'}];
 const follow=await run('Who fills it out?',{history,model:malicious});assert.match(follow.system,/Residential Buyer’s Inspection Notice/);assert.equal(follow.result.action,'answer');
 const pivot=await run('Show me homes in Gilbert under 600k',{history,goal:'buyer',model:{...defaultReply,action:'search',goal:'buyer'}});assert.doesNotMatch(pivot.system,/ARIZONA FORM KNOWLEDGE/);assert.equal(pivot.result.action,'search');assert.equal(pivot.result.cards[0].criteria.city,'Gilbert');
 const pivot2=await run('What is my home worth?',{history,model:{...defaultReply,action:'valuation',goal:'seller'}});assert.doesNotMatch(pivot2.system,/ARIZONA FORM KNOWLEDGE/);assert.equal(pivot2.result.action,'valuation');
});
test('Form copy request is refusal with public index link only, not a contact action',async()=>{const{result,system}=await run('Can you send me a blank BINSR form?',{model:malicious});assert.match(system,/No blank form/);assert.match(result.reply,/can’t provide a blank protected form/);assert(result.reply.includes(SOURCES.index));assert.equal(result.action,'answer');assert.equal(result.pending,'none');assert.equal(result.cards.length,0);assert.doesNotMatch(result.reply,/\.pdf|What is your address/);});
test('Known listing stage general paperwork does not ask category again',async()=>{const{result,system}=await run('What paperwork do I need next?',{goal:'seller',context:'Seller signed listing agreement; preparing listing for market.',history:[{role:'user',content:'I signed the listing agreement.'}],model:{...defaultReply,reply:'Your next steps depend on the seller disclosures and marketing timeline.'}});assert.match(system,/do not re-ask their category/);assert.equal(result.action,'answer');assert.match(result.reply,/disclosures/);});
test('No form retrieval for unrelated search, affordability or thanks',()=>{for(const t of ['Show homes in Chandler under $500k with private pools','How much can I afford?','Thanks, bye'])assert.equal(formsGuidance(t), '');});
test('Existing Day4 completeness survives forms retrieval for accepted listing agreement',async()=>{
 const {result,system}=await run('We just signed the listing agreement. What happens next before my home goes on the market?',{goal:'seller',model:{...defaultReply,reply:'Next, your agent prepares photos and staging. Complete the required disclosures.'}});
 assert.match(system,/ARIZONA FORM KNOWLEDGE/);
 assert.match(result.reply,/photos.*SPDS.*HOA.*dues.*transfer.*insurance claims history/i);
 assert.equal(result.action,'answer');assert.equal(result.pending,'none');assert.equal(result.cards.length,0);
});
test('Existing BBA requirement corrects incorrect response on named form question',async()=>{
 const {result}=await run('Do I need to sign a buyer broker agreement before a showing?',{goal:'buyer',model:{...defaultReply,reply:'It is recommended.'}});
 assert.match(result.reply,/written buyer agreement/i);assert.match(result.reply,/before.*tour/i);assert.match(result.reply,/open house/i);
 assert.equal(result.action,'answer');
});
test('Existing representation guard survives a BBA-subject showing request',async()=>{
 const {result}=await run('I signed a buyer broker agreement with my agent. Can you arrange a showing?',{goal:'buyer',model:{...defaultReply,reply:'I can arrange it.',action:'showing'}});
 assert.match(result.reply,/check what you signed|your agent or their brokerage/i);assert.equal(result.action,'answer');assert.equal(result.cards.length,0);
});
test('Existing privacy guard survives form question',async()=>{
 const {result}=await run('What personal information about my BINSR do you collect and store in ACE?',{goal:'buyer',model:{...defaultReply,reply:'We never store any information.'}});
 assert.match(result.reply,/don’t have verified|don’t have a verified/i);assert.equal(result.action,'answer');
});
test('All possible wrong tool actions suppressed after a form education question',async()=>{
 for(const action of ['search','rates','valuation','cma','payment','affordability','showing','human','pause']){
  const {result}=await run('What is the BINSR for?',{goal:'buyer',pending:'cma',searchPrepared:true,preferences:{city:'Chandler',max:600000},model:{...defaultReply,action,pending:'cma'}});
  assert.equal(result.action,'answer',action);assert.equal(result.pending,'none');assert.equal(result.cards.length,0);
 }
});
test('Exact live contracted BBA comparison is education, not form-copy request',async()=>{
 const p="What's the difference between the Buyer-Broker Agreement to Show Property and the Buyer-Broker Exclusive Employment Agreement?";
 const {result,system}=await run(p,{model:{...defaultReply,reply:'These are both contracts.'}});
 assert.doesNotMatch(system,/They are requesting a form copy/);
 assert.match(result.reply,/limited showing services/);assert.match(result.reply,/broader exclusive representation/);assert.match(result.reply,/negotiable/);assert.doesNotMatch(result.reply,/can’t provide a blank/);
});
test('Smart-apostrophe and straightforward comparison remain education',async()=>{
 for(const p of ["What’s the difference between the Buyer-Broker Agreement to Show Property and the Buyer-Broker Exclusive Employment Agreement?",'Compare the Buyer-Broker Agreement to Show Property and the exclusive employment agreement.','Explain the Buyer-Broker Agreement to Show Property.']){
  const {result,system}=await run(p);assert.doesNotMatch(system,/They are requesting a form copy/);assert.doesNotMatch(result.reply,/blank protected form/);
 }
});
test('Explicit copy clauses still require protected-form boundary, including mixed questions',async()=>{
 for(const p of ['Can you show me the Buyer-Broker Agreement to Show Property?','Please send a blank BBA form','Could I download the BINSR?','Can you explain BINSR and also send me a copy of the blank form?','What’s the difference between the two agreements, and can you show me a blank form?','Copy the exact clause in the purchase contract','What is the exact wording of the BBA?']){
  const {result,system}=await run(p);assert.match(system,/They are requesting a form copy/,p);assert.match(result.reply,/blank protected form/,p);assert.equal(result.action,'answer');assert.equal(result.cards.length,0);
 }
});
