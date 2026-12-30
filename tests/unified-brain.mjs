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
