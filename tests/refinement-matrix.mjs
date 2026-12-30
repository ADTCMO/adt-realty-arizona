import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
const cities=['Chandler','Gilbert','Mesa','Tempe','Scottsdale','Queen Creek','San Tan Valley','Phoenix'];
const ranges=[[350,450],[400,500],[450,550],[550,600],[600,750],[750,900]];
let total=0,pass=0;const failed=[];
for(let ci=0;ci<cities.length;ci++)for(const [lo,hi] of ranges)for(const beds of [2,3,4,5,6])for(const story of [1,2]){
 const city=cities[ci],prior={city,min:lo*1000,max:hi*1000,beds,story,pool:'private'};
 const checks=[
  {p:`Actually make the maximum ${hi+50}k`,expected:{...prior,max:(hi+50)*1000},action:'search',model:'answer'},
  {p:`Make it ${beds===6?5:beds+1} bedrooms`,expected:{...prior,beds:beds===6?5:beds+1},action:'search',model:'answer'},
  {p:`How about ${cities[(ci+1)%cities.length]} instead`,expected:{...prior,city:cities[(ci+1)%cities.length]},action:'search',model:'answer'},
  {p:'Remove the pool filter',expected:Object.fromEntries(Object.entries(prior).filter(([k])=>k!=='pool')),action:'search',model:'answer'},
  {p:`No thanks, don't show me homes right now`,action:'answer',model:'search'},
  {p:'What would the mortgage payment be?',action:'answer',model:'answer'},
  {p:'I only want homes with a community pool',action:'answer',model:'search'},
 ];
 for(const t of checks){total++;const d=unifiedInput({prompt:t.p,idx:true,profile:{preferences:prior},conversationState:{goal:'buyer',pending:'none',searchPrepared:true}});const mock=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Synthetic model reply.',action:t.model,goal:'buyer',pending:'none'})}}]})});try{const r=await unifiedConverse('mock',d,mock),actual=r.cards?.[0]?.criteria;const valid=r.action===t.action&&(t.expected?Object.keys(t.expected).every(k=>t.expected[k]===actual?.[k])&&Object.keys(actual||{}).every(k=>Object.hasOwn(t.expected,k)):!r.cards?.length);if(valid)pass++;else failed.push({prompt:t.p,prior,expected:t.expected,expectedAction:t.action,actual,actualAction:r.action,reply:r.reply});}catch(e){failed.push({prompt:t.p,prior,error:String(e)});}}
}
const reasons={};for(const f of failed){const k=f.prompt.replace(/\b\d+\b/g,'N');reasons[k]=(reasons[k]||0)+1;}
console.log(JSON.stringify({total,passed:pass,failed:failed.length,reasons,examples:failed.slice(0,8)},null,2));if(failed.length)process.exitCode=1;
