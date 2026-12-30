import test from 'node:test';
import assert from 'node:assert/strict';
import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
const p={city:'Gilbert',min:550000,max:650000,beds:4,pool:'private'},state={goal:'buyer',pending:'none',searchPrepared:true};
const wrong=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Here are some matching homes.',action:'search',goal:'buyer',pending:'search'})}}]})});
for(const text of ['Why does a four bedroom home cost more?','What is a garage worth?','How do I schedule a showing?','Okay','Thanks','What does the price mean?','I am just curious about financing','How can I find out more about buying a home?']){
 test(text,async()=>{const d=unifiedInput({prompt:text,profile:{preferences:p},conversationState:state});const out=await unifiedConverse('mock',d,wrong);assert.equal(out.action,'answer');assert.equal(out.pending,'none');assert.deepEqual(out.cards,[]);assert.doesNotMatch(out.reply,/Here are some matching homes/);});
}
for(const text of ['Show me more homes','show those','find me something in Gilbert','what’s available','what you have']){
 test('Valid browse: '+text,async()=>{const d=unifiedInput({prompt:text,profile:{preferences:p},conversationState:state});const out=await unifiedConverse('mock',d,wrong);assert.equal(out.action,'search');assert.deepEqual(out.cards[0].criteria,p);});
}
