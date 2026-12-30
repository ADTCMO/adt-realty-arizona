import test from 'node:test';
import assert from 'node:assert/strict';
import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
const idx=globalThis.ACE_IDX_LINK;
const original={city:'Gilbert',min:550000,max:600000,story:1,beds:4,pool:'private'};
const active={goal:'buyer',pending:'none',searchPrepared:true};
const corrected={...original,min:600000,max:650000};
const broad={...corrected};delete broad.pool;
const model=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Could you clarify?',action:'answer',goal:'buyer',pending:'none'})}}]})});
const wrongModel=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Here are homes.',action:'search',goal:'buyer',pending:'none'})}}]})});
async function run(p,prefs=corrected,state=active,history=[],fetcher=model){const input=unifiedInput({prompt:p,profile:{preferences:prefs},conversationState:state,history});return{input,result:await unifiedConverse('mock',input,fetcher)}}
test('Exact transcript including price correction and repeated pool removal',async()=>{
 let prefs={city:'Gilbert'},state={goal:'buyer',pending:'none',searchPrepared:false},history=[];
 const a=await run('yeah I want to stay around 550,000 to 600,000 single story four bedrooms and a private pool',prefs,state,history);
 assert.deepEqual(a.input.profile.preferences,original);assert.equal(a.result.pending,'search');
 prefs=a.input.profile.preferences;state={goal:'buyer',pending:'search',searchPrepared:false};
 const b=await run('yes',prefs,state,[{role:'assistant',content:a.result.reply}],wrongModel);
 assert.deepEqual(b.result.cards[0].criteria,original);
 const c=await run('okay change my budget from $600',original,active,[{role:'assistant',content:b.result.reply}]);
 // Incomplete correction must not change prior range.
 assert.deepEqual(c.input.profile.preferences,original);
 const d=await run('yes 600,000 to 650,000',original,active,[{role:'assistant',content:'What price range should I use?'}]);
 assert.deepEqual(d.result.cards[0].criteria,corrected);
 prefs=d.result.cards[0].criteria;
 for(const p of ['okay include houses that do not have a pool','but remove the the pool','but I want you to take the pool away is not an option']){
  const x=await run(p,prefs);assert.equal(x.input.ownerPoolAction,'remove');assert.deepEqual(x.result.cards[0].criteria,broad);assert.match(x.result.reply,/removed the pool requirement.*with or without/i);prefs=x.result.cards[0].criteria;
 }
});
for(const p of ['include houses without pools','include homes that don’t have a pool','include homes with and without a pool','both homes with a pool and without','remove the pool','remove the the pool','take the pool out','drop my pool requirement','no longer require a pool','I don’t need a pool','pool is optional']){
 test('Broaden '+p,async()=>{const{input,result}=await run(p);assert.equal(input.ownerPoolAction,'remove');assert.deepEqual(result.cards[0].criteria,broad);assert.match(result.reply,/removed the pool requirement/i);});
}
for(const p of ['only show homes without a pool','only homes that do not have a pool','only homes with no private pool','I prefer homes without pools','I prefer no pool','I don’t want a pool','no pool','show me homes without a pool']){
 test('Unsupported exclusive/pref no pool: '+p,async()=>{const{input,result}=await run(p,corrected,active,[],wrongModel);assert.equal(input.ownerPoolAction,'exclude');assert.deepEqual(input.profile.preferences,corrected);assert.equal(result.action,'answer');assert.deepEqual(result.cards,[]);assert.match(result.reply,/can’t filter specifically.*unchanged/i);});
}
test('Drop pool and explicitly change another criterion',async()=>{const{result}=await run('remove the pool and change the maximum to 700k');assert.deepEqual(result.cards[0].criteria,{...broad,max:700000});});
test('No owner pool context in neutral conversation, finance, negation, public parser',()=>{
 for(const p of ['Don’t remove the pool','What happens if I remove the pool filter?','What is a pool worth?','How much mortgage payment with a pool?'])assert.equal(idx.ownerPoolIntent(p),'',p);
 const x=unifiedInput({prompt:'remove the pool',profile:{preferences:{}},conversationState:{goal:'seller',searchPrepared:false}});assert.equal(x.ownerPoolAction,'');
 assert.equal(idx.extract('include homes that do not have a pool').pool,'private'); // public parser baseline unchanged, owner-only adapter opts in.
});
test('Pool removal plus unsupported feature does not silently widen results',async()=>{
 const {input,result}=await run('remove pool and show only homes in a gated community');
 assert.deepEqual(input.profile.preferences,corrected);assert.equal(result.action,'answer');assert.deepEqual(result.cards,[]);assert.match(result.reply,/not supported|verified/i);
});
