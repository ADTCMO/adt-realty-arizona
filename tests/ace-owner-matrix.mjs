import assert from 'node:assert/strict';
import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
const idx=globalThis.ACE_IDX_LINK;
const base={city:'Gilbert',min:550000,max:650000,beds:4,baths:3,story:1,garage:3,pool:'private',mountain:true,golf:true,basement:true,guestHouse:true,waterfront:true,rvGarage:true,minYear:2000,maxYear:2020,minSqft:2000,maxSqft:3000,minLotSqft:8000};
const active={goal:'buyer',pending:'none',searchPrepared:true};
const cases=[];
function add(id,phrase,exp,prior=base,opts={}){cases.push({id,phrase,exp,prior,...opts});}
function change(id,phrases,k,v,prior=base){for(const p of phrases)add(id,p,{...prior,[k]:v},prior);}
function remove(id,phrases,keys,prior=base){const exp={...prior};for(const k of keys)delete exp[k];for(const p of phrases)add(id,p,exp,prior);}
function hold(id,phrases,prior=base,reason='clarify'){for(const p of phrases)add(id,p,null,prior,{reason});}
change('city',['change city to Chandler','how about Mesa','let’s do Tempe instead','now try Phoenix','make that Scottsdale','switch to Queen Creek','actually San Tan Valley','Gilbert no make that Mesa'],'city','Mesa'); // corrected below per location
const cityValues=['Chandler','Mesa','Tempe','Phoenix','Scottsdale','Queen Creek','San Tan Valley','Mesa'];cases.slice(0,8).forEach((x,i)=>{x.exp.city=cityValues[i]});
change('max',['raise budget to 700k','actually make $700,000 my maximum','max price 700k','make that under 700k','up to 700k','make my maximum 700k','my max should be 700k','not more than 700k','okay the max is is 700,000','raise it to 7:00'], 'max',700000);
change('min',['lower my minimum to 500k','make $500,000 our minimum','at least 500k','min price 500k','minimum should be 500k','now from 500k'], 'min',500000);
for(const p of ['between 600 and 700,000','600k to 700k','yes 600,000 to 700,000','between 6:00 and 7:00','homes between six hundred thousand and seven hundred thousand'])add('range',p,{...base,min:600000,max:700000});
change('beds',['make that five or more bedrooms','5+ bedrooms','bedrooms to five','with five bedrooms','I want five beds','five bedrooms or more','bedrooms bedrooms five','make 5 bedrooms the minimum'],'beds',5);
change('baths',['three baths','bathrooms: four','make it four bathrooms','at least four bathrooms','four baths or more','I need four bathrooms','make 4 baths the minimum'],'baths',4);cases.at(-7).exp.baths=3;
change('story',['two stories','change to two story','2-story','I want two levels','make those two-story homes'],'story',2);
change('garage',['garage to four cars','with a four car garage','4 garage spaces','four garage bays','make that a 4 car garage','garage garage four cars'],'garage',4);
remove('remove rooms',['remove bedroom filter','remove the the bedroom filter','drop bedrooms','bedrooms don’t matter','any number of bedrooms'],['beds']);
remove('remove baths',['remove bathroom filter','drop bath requirement','any number of bathrooms','bathrooms don’t matter'],['baths']);
remove('remove garage',['remove garage','take the garage away','drop garage requirement','garage does not matter'],['garage']);
remove('remove story',['remove story filter','any stories','take single story away','stories don’t matter'],['story']);
remove('pool',['remove pool','include homes without a pool','but remove the the pool','I want you to take the pool away','pool optional'],['pool']);
hold('pool exclusion',['only homes without a pool','I prefer no pool','only ones that do not have a pool','community pool only'],base,'pool');
for(const [k,n] of [['mountain','mountain views'],['golf','golf-course lot'],['basement','basement'],['guestHouse','casita'],['waterfront','waterfront'],['rvGarage','RV garage']]){
 const prior={...base};delete prior[k];
 change('feature add '+k,['add a '+n,'with '+n,'I want '+n],k,true,prior);
 remove('feature remove '+k,['remove '+n,'drop the '+n,'remove the the '+n,'take '+n+' away',n+' is optional'],[k]);
 hold('feature exclude '+k,['only homes without '+n],base,'clarify');
}
change('year min',['built after 2010','min year built 2010','change minimum year built to 2010'],'minYear',2010);cases.at(-3).exp.minYear=2011;
change('year max',['built before 2015','max year built 2015','change maximum year built to 2015'],'maxYear',2015);cases.at(-3).exp.maxYear=2014;
remove('year remove',['remove year built filter','drop year built','year built doesn’t matter'],['minYear','maxYear']);
change('sqft min',['at least 2500 square feet','minimum square footage 2500','change minimum square footage to 2500'],'minSqft',2500);
change('sqft max',['up to 2800 square feet','maximum square footage 2800','change max square footage to 2800'],'maxSqft',2800);
remove('sqft remove',['remove square footage filter','drop size','remove the the square footage range'],['minSqft','maxSqft']);
change('lot min',['at least 10000 square foot lot','minimum lot size 10000 square feet','at least quarter of an acre'],'minLotSqft',10000);cases.at(-1).exp.minLotSqft=10890;
remove('lot remove',['remove lot size','drop lot size filter',"lot size doesn't matter"],['minLotSqft']);
hold('ambiguous counts',['exactly five bedrooms','4 bedrooms or fewer','between 3 and 4 bedrooms','three and a half bathrooms','no more than 3 bathrooms'],base);
hold('unsupported filters',['only homes listed 30 days or more','in Ocotillo subdivision','within 10 miles of Gilbert','only townhouses','only homes with heated pools','change city to Tucson','lot size under 7000 square feet'],base);
hold('partial budget',['okay change my budget from $600','make my maximum higher','between 450 and 500','raise budget to 7','max price to a little higher'],base);
hold('refusals/education',['don’t change the price','do not remove pool','what is a pool worth','why do houses with more bedrooms cost more','what would my mortgage payment be on a 600k home','I’m not ready to see homes'],base,'no action');
for(const p of ['please','yes please','yeah','go ahead','uh yeah please','show me','I’d love to'])add('confirm search',p,base,base,{state:{goal:'buyer',pending:'search',searchPrepared:false},history:[{role:'assistant',content:'Would you like me to show you matching homes?'}],model:'search'});
for(const p of ['no thanks','not now','sure','okay','thanks'])add('courtesy after unrelated',p,null,base,{state:{goal:'buyer',pending:'none',searchPrepared:false},history:[{role:'assistant',content:'A tour requires an agreement; let me know if you have other questions.'}],reason:'no action'});
for(const x of cases)if(['raise it to 7:00','now from 500k','between 6:00 and 7:00'].includes(x.phrase)){x.exp=null;x.reason='clarify';}

change('direction: choose first',['Gilbert instead of Chandler','Gilbert rather than Chandler','Gilbert, not Chandler','Gilbert but not Chandler'],'city','Gilbert');
change('direction: choose Chandler',['Chandler instead of Gilbert','Chandler not Gilbert','Chandler, not Gilbert','not Gilbert, Chandler','change from Gilbert to Chandler','Gilbert no make that Chandler','Gilbert actually Chandler','Gilbert, switch to Chandler'],'city','Chandler');
change('direction: change plus price',['switch from Gilbert to Chandler and raise max to 700k','Chandler instead of Gilbert and raise max to 700k'],'city','Chandler');cases.at(-2).exp.max=700000;cases.at(-1).exp.max=700000;
hold('city union',['raise max to 700k and include Chandler','include Chandler','add Mesa','also show homes in Chandler','show Chandler too','Chandler as well','Gilbert and Chandler','Chandler or Gilbert','both Gilbert and Mesa','include the East Valley','not Gilbert','exclude Chandler','avoid Mesa'],base);

const results=[];
for(const x of cases){
 const body={prompt:x.phrase,profile:{preferences:x.prior},history:x.history||[],conversationState:x.state||active};
 const input=unifiedInput(body);
 const modelAction=x.model||(x.exp===null&&x.reason!=='no action'?'search':'answer');
 const model=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Synthetic response.',action:modelAction,goal:'buyer',pending:'none'})}}]})});
 let r;try{r=await unifiedConverse('mock',input,model);if(x.exp){assert.equal(r.action,'search');assert.deepEqual(r.cards[0]?.criteria,x.exp);}else{assert.notEqual(r.action,'search');assert.equal(r.cards.length,0);assert.deepEqual(input.profile.preferences,x.prior);if(x.reason!=='no action')assert.match(r.reply,/not |can’t|cannot|clarify|which|what |please|would|did you mean|do you mean|did you want|only supports|accepts a minimum|minimum.*maximum/i);}results.push({...x,status:'pass'});}catch(e){results.push({...x,status:'fail',actual:r?.cards?.[0]?.criteria,action:r?.action,reply:r?.reply,input:input.profile.preferences,error:e.message.slice(0,200)});}
}
const failed=results.filter(r=>r.status==='fail');console.log(JSON.stringify({total:results.length,passed:results.length-failed.length,failed:failed.length,failures:failed,all:results},null,2));
