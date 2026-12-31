import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
import fs from 'node:fs';
const {transcript}=JSON.parse(fs.readFileSync(new URL('./mike-dinger-audio-transcript.json',import.meta.url),'utf8'));
const lines=transcript.split('\n').map(t=>t.trim()).filter(Boolean);
assert.equal(lines.length,6);
const a=fake();await ready();
const active={city:'Gilbert',min:450000,max:700000,beds:4,story:1,pool:'private'};
vm.runInContext('state.idxPrepared=true;state.filters='+JSON.stringify(active)+';buyerProfile.preferences='+JSON.stringify(active)+';unifiedConversation={goal:"buyer",pending:"none",searchPrepared:true};Object.assign(sellerLookup,{address:"123 East Synthetic Sample Drive, Chandler, AZ",known:true,brainGoal:"buyer",status:"success",stage:null,facts:{beds:"5"}})',a.c);
const run=s=>vm.runInContext(s,a.c), read=s=>JSON.parse(run('JSON.stringify('+s+')'));
for (const line of lines.slice(0,2)){
 assert.equal(run('routeSpokenBudget('+JSON.stringify(line)+')'),true);
 assert.equal(read('spokenBudgetDraft').criteria.max,600000);
}
assert.equal(read('spokenBudgetDraft').criteria.min,500000);
assert.equal(run('routeSpokenBudget('+JSON.stringify(lines[2])+')'),true);
assert.deepEqual([read('buyerProfile.preferences').min,read('buyerProfile.preferences').max],[500000,600000]);
a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'1700 East Synthetic Finch Lane, Gilbert');
const doc=a.homesFrame.contentDocument;const old=doc.querySelectorAll.bind(doc);doc.querySelectorAll=s=>s==='article.detail #facts .infoRow'?[{querySelector:k=>({textContent:k==='dt'?'On market date':'2026-12-12'})}]:old(s);
const result=await a.ask(lines[3]);assert.match(result,/on-market date of December 12, 2026/);
await a.ask(lines[4]);assert.equal(a.formFields.time.value,'13:00');
const out=await a.ask(lines[5]);assert.match(out,/estimate is already shown/i);
assert.equal(read('sellerLookup').address,'123 East Synthetic Sample Drive, Chandler, AZ');
assert.equal(a.submitted,0);
assert.equal(a.models.length,0);
console.log(JSON.stringify({actual_audio_transcription:'One actual cloned voice recording transcribed, six sequential utterances replayed through local ACE routes',passed:6,total:6,model_or_crm_requests:0,not_device_ASR:true}));
