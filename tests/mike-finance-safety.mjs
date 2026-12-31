import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
const get=(a,e)=>JSON.parse(vm.runInContext('JSON.stringify('+e+')',a.c));
const p=a=>get(a,'state.paymentPlan||{}');
const rows=[];
async function check(label,setup,message,verify){
 const a=fake();await ready();vm.runInContext('state.paymentPlan='+JSON.stringify(setup),a.c);let error='';
 try{const count=a.models.length;const reply=await a.ask(message);verify(p(a),reply);assert.equal(a.models.length,count,'private financial figures must not go to generic model');}
 catch(e){error=e.message}
 rows.push({label,message,pass:!error,error});
}
const prices=[350000,500000,725000,850000];
for(const price of prices)for(const down of [10,15,20,25,30]){
 const base={active:true,price,rate:6,term:30,next:'down'};
 for(const message of [`I can't put ${down} percent down`,`I don't have $${Math.round(price*down/100).toLocaleString('en-US')} down`,`no not ${down}% down`,`I'd rather not put ${down} percent down`])await check('refused down',base,message,(s,r)=>{assert.equal(s.next,'down');assert.equal(s.down,undefined);assert.equal(s.downPct,undefined);assert.match(r,/how much|what.*down|amount/i)});
 for(const message of [`Not ${down} percent down, maybe 5 percent down`,`I can't put ${down} percent down but I could put 5 percent down`,`No not ${down}% down actually 5% down`])await check('corrected down',base,message,(s,r)=>{assert.equal(s.downPct,5);assert.equal(s.next,'done');assert.match(r,/principal and interest/)});
 await check('positive down',base,`yeah ${down} percent down`,s=>assert.equal(s.downPct,down));
}
for(const price of prices)for(const term of [15,20,30]){
 const base={active:true,price,rate:6,term,down:0,program:'VA',next:'done'};
 for(const message of ['what would the payment be on that same home if I went conventional instead?','actually let’s calculate the mortgage payment using a conventional loan instead','what if we use conventional financing for the payment','go back to the payment but conventional this time'])await check('loan program switch',base,message,(s,r)=>{assert.equal(s.price,price);assert.equal(s.program,'conventional');assert.equal(s.next,'down');assert.equal(s.down,undefined);assert.equal(s.rate,undefined);assert.match(r,/down/i);assert.doesNotMatch(r,/principal and interest/)});
 for(const message of ['use the national average','let’s use the example rate','go with the published rate'])await check('term-appropriate rate',{active:true,price,downPct:20,term,next:'rateChoice'},message,(s,r)=>{if(term===20){assert.equal(s.rate,undefined);assert.equal(s.next,'rate');assert.match(r,/20.year|20 year/);}else{assert.equal(s.rate,term===15?6.59:7.21);assert.equal(s.next,'done');assert.match(r,/principal and interest/);}});
}
const failed=rows.filter(x=>!x.pass);
console.log(JSON.stringify({total:rows.length,passed:rows.length-failed.length,failed:failed.length,examples:failed.slice(0,10)},null,2));if(failed.length)process.exitCode=1;
