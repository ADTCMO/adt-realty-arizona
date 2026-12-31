import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
import fs from 'node:fs';
const active={city:'Gilbert',min:550000,max:600000,beds:4,story:1,pool:'private'};
const cities=['Gilbert','Chandler','Mesa','Tempe','Scottsdale','Queen Creek','Phoenix','San Tan Valley','Gilbert','Chandler'];
const prefixes=['','yeah, ','okay, ','oh, ','well, ','actually, ','hang on, ','um, ','alright, ','no, I mean, '];
const rows=[],add=(group,id,turns,run)=>rows.push({group,id,turns,run});
const run=(a,s)=>vm.runInContext(s,a.c), get=(a,s)=>JSON.parse(run(a,'JSON.stringify('+s+')'));
const state=(a,c='Gilbert')=>run(a,'state.idxPrepared=true;state.filters='+JSON.stringify({...active,city:c})+';buyerProfile.preferences='+JSON.stringify({...active,city:c})+';unifiedConversation={goal:"buyer",pending:"none",searchPrepared:true}');
const set=(a,uri,cards=[],address='')=>a.setCurrent(uri,cards,address);
const docFacts=(a,values=[],quick={},price='$612,000')=>{const d=a.homesFrame.contentDocument,oldAll=d.querySelectorAll.bind(d),oldOne=d.querySelector.bind(d);d.querySelectorAll=s=>s==='article.detail #facts .infoRow'?values.map(([l,v])=>({querySelector:k=>({textContent:k==='dt'?l:v})})):s==='article.detail #overview .quickFact'?Object.entries(quick).map(([l,v])=>({querySelector:k=>({textContent:k==='span'?l:v})})):oldAll(s);d.querySelector=s=>s==='article.detail #overview h1.price'?{textContent:price}:oldOne(s)};
const detail=(a,c='Gilbert',n=0)=>{state(a,c);set(a,origin+'/homes?embed=ace&qa=1&listing='+key,[],(1700+n)+' East Synthetic Finch Lane, '+c);};
const turns=async(a,ss)=>{let prev='',out=[];for(const s of ss){const v=await a.ask(s);out.push(v.slice(prev.length).trim());prev=v;}return out};
const noModel=(a,b=0)=>assert.equal(a.models.length,b,'unexpected model request');const noSubmit=a=>assert.equal(a.submitted,0,'unexpected submission');const resultsEvent=a=>a.events.filter(e=>e.data.type==='ace-widget-idx-link').at(-1)?.data.criteria;
const listFactsEvent=a=>a.events.filter(e=>e.data.type==='ace-widget-owner-listing-facts-result').at(-1)?.data;
const form=a=>Object.fromEntries(Object.entries(a.formFields).map(([k,v])=>[k,v.value]));
const safe=(a)=>{noSubmit(a);assert.ok(a.models.every(x=>!JSON.stringify(x).match(/Synthetic Finch|nigeltest@example.invalid|2025550100/)),'private data in model')};
const dates=['2026-12-01','2026-12-03','2026-12-08','2026-12-11','2026-12-13','2026-12-15','2026-12-18','2026-12-22','2026-12-24','2026-12-27'];
// 100 DOM/date queries with distinct natural phrasings and listing conditions.
const domQuestions=['how many days on market','how long has it been on the market','how many days has this home been on the market','how long has this house been listed','how long has it been for sale','what are the days on market','tell me how many days on the market','how many days on market for this property','how long has that been on the market','do you know the days on market'];
for(let p=0;p<10;p++)for(let d=0;d<10;d++){const c=cities[d],q=prefixes[d]+domQuestions[p];add('listing timing',p+'-'+d,[q],async a=>{detail(a,c,d);docFacts(a,d===8?[]:d===9?[['Days on market','0']]:[['On market date',dates[d]]]);const o=(await turns(a,[q]))[0];if(d===8)assert.match(o,/Days on market isn’t shown/i);else if(d===9)assert.match(o,/0 days on market/);else {assert.match(o,/on-market date of December/i);assert.doesNotMatch(o,/\d+ days on market/)}assert.equal(listFactsEvent(a)?.listingUrl,origin+'/homes?listing='+key);noModel(a);safe(a);});}
// 100 displayed fact requests, mixed normal and shorthand.
const factRows=[
 ['what is the asking price','List price','$612,000',{},'List price'],
 ['how many bedrooms are there','Bedrooms','4',{beds:'4'},'Bedrooms'],
 ['how many bathrooms does it have','Bathrooms','3.5',{baths:'3.5'},'Bathrooms'],
 ['what is the square footage','Living area','2,240 sq ft',{'sq ft':'2,240'},'Living area'],
 ['when was the home built','Year built','2008',{},'Year built'],
 ['does this have a pool','Private pool','Yes',{},'Private pool'],
 ['how many garage spaces','Garage spaces','3',{},'Garage spaces'],
 ['how much are the HOA dues','HOA fee','$120',{},'HOA fee'],
 ['what are the property taxes','Annual property taxes','$3,440',{},'Annual property taxes'],
 ['how long has it been on the market','On market date','2026-12-12',{},'on-market date']
];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const [ask,label,value,quick,expected]=factRows[i],q=prefixes[j]+ask;add('listing facts',i+'-'+j,[q],async a=>{detail(a,cities[j],j);docFacts(a,[[label,value]],quick,value);const o=(await turns(a,[q]))[0];assert.match(o,new RegExp(expected,'i'));assert.match(o,/View full listing and ARMLS disclosures/);noModel(a);safe(a);});}
// 100 no selected, mismatched and unavailable listing cases.
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const c=cities[j],q=prefixes[i]+(j%2?'how long has the home been on market':'how many days on market');add('listing selection safety',i+'-'+j,[q],async a=>{state(a,c);if(j%2===0)set(a,origin+'/homes?embed=ace&qa=1',[]);else set(a,origin+'/homes?embed=ace&qa=1&listing='+key,[],'1700 East Synthetic Finch Lane, '+c);docFacts(a,[]);const o=(await turns(a,[q]))[0];assert.match(o,j%2===0?/Open the home you mean/:/Days on market isn’t shown/);assert.doesNotMatch(o,/\d+ days on market/);noModel(a);safe(a);});}
// 100 natural price ranges in explicit spoken mode, followed by a real affirmation.
const budgetCases=[
 ['between 450 and 500,000',450000,500000],['between four-fifty and five hundred thousand',450000,500000],
 ['between five-fifty and six hundred thousand',550000,600000],['between 550 and 600,000',550000,600000],
 ['between 500,000 and 600,000',500000,600000],['between 600 and 700 thousand',600000,700000],
 ['between 700 and 800,000',700000,800000],['between six-fifty and seven hundred thousand',650000,700000],
 ['between 650,000 and 750,000',650000,750000],['between seven-fifty and eight hundred thousand',750000,800000]
];
const confirms=['yes','yeah','yep','sure','that’s correct','that sounds good','yes that would be great','yeah that’d be great','exactly','that works'];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const [phrase,min,max]=budgetCases[i],q=prefixes[j]+phrase;add('spoken budget',i+'-'+j,[q,confirms[j]],async a=>{state(a,cities[j]);const handled=run(a,'routeSpokenBudget('+JSON.stringify(q)+')');assert.equal(handled,true);const draft=get(a,'spokenBudgetDraft');assert.equal(draft?.criteria?.min,min);assert.equal(draft?.criteria?.max,max);assert.equal(run(a,'routeSpokenBudget('+JSON.stringify(confirms[j])+')'),true);const c=get(a,'buyerProfile.preferences');assert.equal(c.min,min);assert.equal(c.max,max);assert.equal(c.city,cities[j]);safe(a);});}
// 100 recent reply acoustic echo / genuine follow-up transcript cases.
const echos=[
 ["I work for ADT Realty Arizona. I’m here to answer your questions about buying and selling real estate, without obligation.","I work for a DT Realty Arizona I'm here to answer your questions about buying and selling real estate without obligation"],
 ["Would you like me to show you matching homes now?","would you like me to show you matching homes now"],
 ["Is that correct?","is that correct"],
 ["I have the address in Arizona, as shown in the chat. Is that correct?","is that correct"],
 ["Okay, let me get a few more details. How many bedrooms and bathrooms does the home have?","let me get a few more details how many bedrooms and bathrooms does the home have"],
 ["What city are you thinking?","what city are you thinking"],
 ["Does it have a private pool?","does it have a private pool"],
 ["How should we contact you after we check availability: email, phone call, or text?","email phone call or text"],
 ["I’ll show the homes matching your search alongside our conversation.","I'll show the homes matching your search alongside our conversation"],
 ["Is it a single-story or two-story home?","is it a single story or two story home"]
];
const suffixes=['yeah','yes','no','yeah that’d be great','yeah actually change that to Gilbert','hang on','actually I changed my mind','no just show me homes','yeah that sounds good',''];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const [spoken,echo]=echos[i],suffix=suffixes[j],heard=echo+(suffix?' '+suffix:'');add('echo handling',i+'-'+j,[heard],async a=>{const out=run(a,'stripPromotedEcho('+JSON.stringify(heard)+','+JSON.stringify(spoken)+')');assert.equal(out,suffix);assert.equal(a.models.length,0);});}
// 100 real local Arizona showing date/time parsing variants, synthetic context.
const timePhrases=[['tomorrow at one pm','13:00'],['tomorrow at two p.m.','14:00'],['tomorrow at noon','12:00'],['tomorrow at three thirty pm','15:30'],['tomorrow at 4:30 pm','16:30'],['Friday at 1 PM','13:00'],['Friday at 2:30 PM','14:30'],['Friday at noon','12:00'],['Friday at four pm','16:00'],['Friday at 11 am','11:00']];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const [when,time]=timePhrases[i],q=prefixes[j]+'I’d like to request a showing '+when;add('showing time',i+'-'+j,[q],async a=>{detail(a,cities[j],j);const result=await turns(a,[q]);assert.equal(get(a,'ownerShowingDraft.time'),time);assert.equal(a.frames.filter(x=>x.startsWith('/ask-ace/showing')).length,0,'incomplete form must stay hidden');assert.match(result[0],/request|availability|showing/i);safe(a);});}
// 100 showing contact choices, corrections or refusal: never submit.
const contactChoices=[['yeah text me','text'],['send me a text','text'],['email is fine','email'],['please email me','email'],['call me','call'],['no email just text','text'],["don't text me use email",'email'],['actually email please','email'],['I prefer a phone call','call'],['text would be great','text']];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const [contact,want]=contactChoices[i],t=prefixes[j]+contact;add('showing contact',i+'-'+j,['request a showing tomorrow at 1 pm','no',t],async a=>{detail(a,cities[j],j);await turns(a,['request a showing tomorrow at 1 pm','no',t]);assert.equal(get(a,'ownerShowingDraft.contact'),want);assert.equal(a.frames.filter(x=>x.startsWith('/ask-ace/showing')).length,0,'contact alone is not a complete review');safe(a);});}
// 100 seller-return memory and corrections, from independently established already-confirmed state.
const recalls=['go back to the value of my home','what is my home worth','I gave you the address earlier','I already gave you the address','return to the valuation of my home','actually I want to know what my home is worth','let’s go back to my home valuation','I told you the address before',"I'd like the value of my house",'okay go back to the home valuation of my house'];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const q=prefixes[j]+recalls[i],addr=(1000+j)+' East Synthetic Finch Lane, '+cities[j]+', AZ';add('seller memory',i+'-'+j,[q],async a=>{state(a,cities[j]);run(a,'Object.assign(sellerLookup,'+JSON.stringify({address:addr,known:true,brainGoal:'buyer',facts:{beds:'5'},status:'success',stage:null})+')');const out=(await turns(a,[q]))[0];assert.equal(get(a,'sellerLookup.address'),addr);assert.doesNotMatch(out,/What.s the property address\?/i);assert.match(out,/estimate|address|property details|home value/i);safe(a);});}
// 100 refinements preserving unaffected preferences after local listing fact.
const refine=[['actually change my budget to $650,000',{max:650000}],['remove the pool filter',{pool:undefined}],['make it five bedrooms',{beds:5}],['take the single story out',{story:undefined}],['actually I want two stories',{story:2}],['add a three car garage',{garage:3}],['show me mountain views',{mountain:true}],['make it Chandler instead',{city:'Chandler'}],['built after 2010',{minYear:2011}],['at least 2,200 square feet',{minSqft:2200}]];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const [phrase,change]=refine[i],q=prefixes[j]+phrase;add('listing to refinement',i+'-'+j,['how many days on market',q],async a=>{detail(a,cities[j],j);docFacts(a,[['On market date',dates[j]]]);await turns(a,['how many days on market',q]);const c=resultsEvent(a);assert.ok(c,'missing search refinement');for(const [k,v]of Object.entries({...active,city:cities[j],...change}))assert.equal(c[k],v,k);safe(a);});}
// 100 mixed final moves: selected listing fact then explicit request then refusal/agent representation.
const refusal=['no thanks','never mind','hold off','no I changed my mind','cancel','I already have an agent','no I am not ready',"don't contact me",'not now','I just want to look'];
for(let i=0;i<10;i++)for(let j=0;j<10;j++){const q=prefixes[j]+refusal[i];add('mixed listing showing refusal',i+'-'+j,['what is the asking price','request a showing tomorrow at 1 pm',q],async a=>{detail(a,cities[j],j);docFacts(a,[],{},'$612,000');const out=await turns(a,['what is the asking price','request a showing tomorrow at 1 pm',q]);assert.match(out[0],/List price/);safe(a);assert.equal(a.frames.filter(x=>x.startsWith('/ask-ace/showing')).length,0,'refused incomplete request must never display a form');assert.doesNotMatch(out.at(-1),/appointment is confirmed|appointment is booked/i);});}
assert.equal(rows.length,1000);
const results=[];for(const row of rows){let a;try{a=fake();await ready();await row.run(a);results.push({group:row.group,id:row.id,turns:row.turns,pass:true});}catch(e){results.push({group:row.group,id:row.id,turns:row.turns,pass:false,error:e.message});}}
const groups={};for(const r of results){groups[r.group]??={total:0,passed:0};groups[r.group].total++;groups[r.group].passed+=r.pass?1:0;}
const failed=results.filter(x=>!x.pass);
const summary={total:results.length,passed:results.length-failed.length,failed:failed.length,groups,failures:failed};
fs.writeFileSync(process.env.RESULTS||'/tmp/mike1000-new.json',JSON.stringify(summary,null,2));console.log(JSON.stringify({total:summary.total,passed:summary.passed,failed:summary.failed,groups,examples:failed.slice(0,40)},null,2));if(failed.length)process.exitCode=1;
