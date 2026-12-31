import assert from 'node:assert/strict';
import {spdsDeadlineQuestion,SPDS_DEADLINE_REPLY} from '../lib/ace-full/az-forms.js';
import {unifiedConverse,contractReminder,CONTRACT_REMINDER} from '../lib/ace-full/unified-brain.js';
const prior={goal:'seller',pending:'cma',searchPrepared:false};
const h=[{role:'user',content:'Can I lie on the spuds?'},{role:'assistant',content:'The SPDS must be accurate and truthful.'}];
const questions=['In the contract how many days do I have to provide that to the buyer I’ll stay out of ACE','How many days do I have to deliver the spuds?','how long does the seller have to provide SPDS','When is the SPDS due?','What is the S-P-S-D delivery deadline?','When does the seller have to give me the SPDS?','how soon do I give the seller disclosure to the buyer?'];
let passed=0;
for(const prompt of questions){const data={prompt,history:h,conversationState:prior};assert.equal(spdsDeadlineQuestion(data),true,prompt);let calls=0;const result=await unifiedConverse('test',data,()=>{calls++;throw Error('Unexpected call')});assert.equal(calls,0);assert.equal(result.reply,SPDS_DEADLINE_REPLY+' '+CONTRACT_REMINDER);assert.equal(result.action,'answer');assert.equal(result.pending,'none');passed++}
for(const prompt of ['How many days do I have to deliver HOA?','How long does the buyer have to respond to SPDS?','How many days is my inspection period?','Can you give me the blank SPDS form?','How many days does the seller of vacant land have to deliver SPDS?','How soon can I see homes?','yes','what is my home worth?','how many days on market?','what if the appraisal comes in low?']){assert.equal(spdsDeadlineQuestion({prompt,history:h}),false,prompt);passed++}
for(const prompt of ['What happens if the inspection contingency fails?','How do I cancel a buyer broker agreement?','What is earnest money?','Can I lie on the spuds?']){assert.match(contractReminder({prompt,history:h},{action:'answer',reply:'Check the actual circumstances.'}).reply,/licensed real estate agent or broker/);passed++}
for(const prompt of ['Show me homes in Chandler','How much should I spend on new countertops?','How many bedrooms do I need?','No thanks']){const result=contractReminder({prompt,history:[]},{action:'answer',reply:'We can discuss it.'});assert.equal(result.reply,'We can discuss it.');passed++}
console.log(JSON.stringify({passed,failed:0}));
