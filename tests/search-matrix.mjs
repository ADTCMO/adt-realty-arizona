import assert from 'node:assert/strict';
import { unifiedInput, unifiedConverse } from '../lib/ace-full/unified-brain.js';
const cities=['Chandler','Gilbert','Mesa','Tempe','Scottsdale','Queen Creek','San Tan Valley','Phoenix'];
const ranges=[[350,450],[400,500],[450,550],[550,600],[600,750],[750,900]];
const beds=[2,3,4,5,6],stories=[1,2],pools=['private','community','none'];
const word={2:'two',3:'three',4:'four',5:'five',6:'six'};
const rangeClock=n=>Math.floor(n/100)+':'+String(n%100).padStart(2,'0');
const poolText={private:'with a private pool',community:'with a community pool',none:'without a pool'};
const mock=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Here are the matching homes.',action:'search',goal:'buyer',pending:'none'})}}]})});
let total=0,passed=0,supportedPassed=0,unsupportedPassed=0,failed=[];
for(const city of cities)for(const [min,max] of ranges)for(const bed of beds)for(const story of stories)for(const pool of pools){
 const desc=story===1?'single story':'two story';
 const p=poolText[pool];
 const variants=[`Show me ${bed} bedroom ${desc} homes in ${city} between $${min},000 and $${max},000 ${p}.`,`Find me homes in ${city} from ${min}k to ${max}k with ${word[bed]} bedrooms, ${desc}, ${p}.`,`Show me homes in ${city} between ${rangeClock(min)} and ${rangeClock(max)} ${word[bed]} bedrooms ${desc} ${p}.`];
 for(let v=0;v<variants.length;v++){
  const prompt=variants[v];total++;const expected={city,min:min*1000,max:max*1000,beds:bed,story,pool};
  try {const r=await unifiedConverse('mock',unifiedInput({prompt,idx:true,conversationState:{goal:'buyer',pending:'none'}}),mock);const actual=r.cards?.[0]?.criteria;
   const valid=pool==='private'?r.action==='search'&&Object.keys(expected).every(k=>expected[k]===actual?.[k]):r.action==='answer'&&!r.cards?.length&&/supports a private.pool filter, but not other pool options/i.test(r.reply);
   if(!valid)failed.push({v,prompt,expected,actual,action:r.action,reply:r.reply});else {passed++;if(pool==='private')supportedPassed++;else unsupportedPassed++;}
  }catch(e){failed.push({v,prompt,expected,error:String(e)});}
 }
}
const summaries=Object.fromEntries([0,1,2].map(v=>[v,failed.filter(f=>f.v===v).length]));console.log(JSON.stringify({total,passed,supportedPassed,unsupportedPassed,failed:failed.length,failuresByWording:summaries,examples:failed.slice(0,12)},null,2));
if(failed.length)process.exitCode=1;
