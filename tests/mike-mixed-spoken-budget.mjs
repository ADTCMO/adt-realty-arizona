import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
let count=0;
for(const city of ['Chandler','Gilbert','Chandler,Gilbert'])for(const cap of [100000,800000]){
 const a=fake();await ready();vm.runInContext('unifiedConversation={goal:"buyer",pending:"none",searchPrepared:false};buyerProfile.preferences='+JSON.stringify({city}),a.c);
 const t='I want to keep it under '+cap.toLocaleString('en-US')+' I want a single story four bedroom with a private pool';
 assert.equal(vm.runInContext('spokenBudgetContext('+JSON.stringify(t)+')',a.c),true);
 assert.equal(vm.runInContext('routeSpokenBudget('+JSON.stringify(t)+')',a.c),true);
 const draft=JSON.parse(vm.runInContext('JSON.stringify(spokenBudgetDraft)',a.c));
 assert.equal(draft.criteria.max,cap);assert.equal(draft.criteria.beds,4);assert.equal(draft.criteria.story,1);assert.equal(draft.criteria.pool,'private');
 assert.equal(a.events.filter(e=>e.data.type==='ace-widget-idx-link').length,0);
 assert.equal(JSON.parse(vm.runInContext('JSON.stringify(buyerProfile.preferences)',a.c)).max,undefined);
 await a.ask('no');assert.equal(a.events.filter(e=>e.data.type==='ace-widget-idx-link').length,0);count++;
}
console.log(JSON.stringify({passed:count,failed:0}));
