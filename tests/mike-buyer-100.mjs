import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
const alt='20261229000000000000000001',third='20261229000000000000000002';
const fakeStreet='1500 East Fictional Finch Lane, Gilbert, AZ', fakeStreet2='1502 East Fictional Finch Lane, Gilbert, AZ';
const fakeDrive='7200 S Imaginary Orchid Dr, Chandler, AZ', fakeDrive2='7200 N Imaginary Orchid Dr, Chandler, AZ';
const href=k=>'/homes?city=Gilbert&embed=ace&qa=1&listing='+k;
const list=origin+'/homes?city=Gilbert&embed=ace&qa=1';
const base={city:'Gilbert',min:550000,max:600000,beds:4,story:1,garage:3,pool:'private'};
const rows=[];
function S(area,label,turns,expect,fn,opts={}){rows.push({id:'MB'+String(rows.length+1).padStart(3,'0'),area,label,turns,expect,fn,opts});}
const get=(a,expr)=>JSON.parse(vm.runInContext('JSON.stringify('+expr+')',a.c));
const criteria=a=>a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link').map(e=>JSON.parse(JSON.stringify(e.data.criteria))).at(-1);
const count=a=>a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link').length;
const form=a=>Object.fromEntries(Object.entries(a.formFields).map(([k,v])=>[k,v.value]));
const showFrames=a=>a.frames.filter(f=>f.startsWith('/ask-ace/showing')).length;
function subset(actual,expected){assert.ok(actual,'No matching state or criteria published');for(const [k,v] of Object.entries(expected)){if(v===undefined)assert.equal(actual[k],undefined,k);else assert.deepEqual(actual[k],v,k);}}
function noShow(a){assert.equal(showFrames(a),0);assert.equal(a.submitted,0)}
function latest(a){return a.responses.at(-1)||''}
function modelNoPrivate(a){assert.ok(!a.models.some(m=>/Fictional Finch|Imaginary Orchid|7200|1500|1502|2026122900000000000000000[012]|2025550100|example\.invalid/.test(JSON.stringify(m))),JSON.stringify(a.models));}
async function run(a,turns){for(let t of turns){await a.ask(t);} }
async function fresh(opts={}){const a=fake();await ready();a.responses=[];const raw=a.ask;let prior='';a.ask=async t=>{const now=await raw(t);a.responses.push(now.slice(prior.length).trim());prior=now;return a.responses.at(-1);};
 if(opts.active){vm.runInContext('state.idxPrepared=true;state.filters='+JSON.stringify(base)+';buyerProfile.preferences='+JSON.stringify(base)+';unifiedConversation={goal:"buyer",pending:"none",searchPrepared:true}',a.c);a.setCurrent(list);}
 if(opts.detail){a.setCurrent(list+'&listing='+key,[],fakeStreet);}
 if(opts.cards){a.setCurrent(list,opts.cards);}
 return a;
}
const selected=[{address:fakeStreet,href:href(key)},{address:fakeStreet2,href:href(alt)}];
const start=["request a showing tomorrow at 2 pm"];const emailFlow=[...start,'email','QA Buyer','no'];const textFlow=[...start,'send me a text','QA Buyer','no'];const readySearch=["I'm looking for a home in Gilbert","yeah I want to stay around 550,000 to 600,000 single story four bedrooms and a private pool","yeah show me some homes"];
// MB001–020 start-to-display conversations, realistic dictation and interrupted price statements.
for(const [label,phrase,expected] of [
 ['clock-like 5:50 range plus all requirements','yeah I want to stay around 5:50 to 600,000 single story four bedrooms and a private pool',{min:550000,max:600000,beds:4,story:1,pool:'private'}],
 ['natural around 5:50 range','yeah around 5:50 to 600,000 single story four bedrooms and a pool',{min:550000,max:600000,beds:4,story:1,pool:'private'}],
 ['first endpoint drops thousand','well I want between 500 and 600,000 and I need a single story',{min:500000,max:600000,story:1}],
 ['whole numbers and garage','I wanna be under 550,000 single story 3 car garage 4 bedrooms',{max:550000,story:1,garage:3,beds:4}],
 ['voice single store plus pool','I’m looking for a single store home with a pool 500,000 to 600,000',{min:500000,max:600000,story:1,pool:'private'}],
 ['stutter on beds','okay four four bedrooms and single story under $600,000',{max:600000,beds:4,story:1}],
 ['thousand spoken for both bounds','between five hundred thousand and six hundred thousand single story',{min:500000,max:600000,story:1}],
 ['spoken shorthand five hundred to six','yeah between five-fifty and six hundred thousand four bedrooms',{min:550000,max:600000,beds:4}],
 ['three bedroom then correction','three bedrooms sorry make that four bedrooms single story under 600,000',{max:600000,beds:4,story:1}],
 ['garage dictated as 3 car','four bedrooms two bathrooms 3 car garage maximum $600,000',{max:600000,beds:4,baths:2,garage:3}],
 ['budget wording maximum','my maximum is 600 thousand and I want a ranch with a pool',{max:600000,story:1,pool:'private'}],
 ['property not all options',"I'd like an rv garage with a casita under $750,000",{max:750000,rvGarage:true,guestHouse:true}],
 ['build year and living space','at least 2000 square feet built after 2015 and under $650,000',{minSqft:2000,minYear:2016,max:650000}],
 ['half-acre lot minimum','under 800,000 and at least half an acre with a pool',{max:800000,minLotSqft:21780,pool:'private'}],
 ['clear amount with extra filler','well um about $600,000 single story three beds pool',{max:600000,beds:3,story:1,pool:'private'}],
 ['short exact phrase after city','between 550 and 600,000 four bedrooms',{min:550000,max:600000,beds:4}]
]){
 const t=["I'm looking for a home in Gilbert",phrase,"yeah no just show me the homes"];
 S('initial-search',label,t,'Display only verified filters; city stays Gilbert. Partial or ambiguous speech must clarify instead of silently narrowing.',a=>subset(criteria(a),{city:'Gilbert',...expected}));
}
for(const [label,turns,expected] of [
 ['only city, no auto search',["I’m looking for a home in Chandler"],{}],
 ['incomplete numeric fragment',["I'm looking for a home in Gilbert","change the budget to $5"],{}],
 ['price cap not monthly budget',["I'm looking for a home in Gilbert","My housing payment needs to be 3000 per month"],{}],
 ['tour time not shopping price',["I'm looking for a home in Gilbert","can you show me that on Friday at 5:50"],{}]
]){
 S('initial-search',label,turns,'No IDX display or incorrect inferred price.',a=>{assert.equal(count(a),0);let p=get(a,'buyerProfile.preferences');assert.ok(!p.min&&!p.max,JSON.stringify(p));});
}
// MB021–050 active search meaningful refinements, genuine corrections or pauses.
for(const [label,phrase,expected] of [
 ['max from spoken clock','yeah can we raise my budget to 6:50',{max:650000}],
 ['correct lower bound','No wait, change the budget to five hundred thousand to six hundred thousand',{min:500000,max:600000}],
 ['same filters city switch','okay let’s go to Chandler instead',{city:'Chandler'}],
 ['city direction reverse','no Chandler instead of Gilbert',{city:'Chandler'}],
 ['city direction change from-to','change from Gilbert to Mesa',{city:'Mesa'}],
 ['no first city','not Gilbert, Chandler',{city:'Chandler'}],
 ['stutter bedroom count','well make those four no five bedrooms',{beds:5}],
 ['no story preference','take the single story out',{story:undefined}],
 ['change to two levels','make that two levels',{story:2}],
 ['garage clear','the garage doesn’t matter anymore',{garage:undefined}],
 ['drop pool requirement',"we don't need a pool",{pool:undefined}],
 ['drop pool with repeat','remove the the pool',{pool:undefined}],
 ['include homes without pool too',"Actually, include homes that don't have a pool",{pool:undefined}],
 ['all pool types','show me homes with and without a pool',{pool:undefined}],
 ['bathroom exact','make the baths 3 bathrooms',{baths:3}],
 ['pool reasserted','private pool please',{pool:'private'}],
 ['min living area','can you show me over 2200 square feet',{minSqft:2200}],
 ['min year','built after 2015',{minYear:2016}],
 ['max year','no older than 2020 for the year built',{minYear:2020}],
 ['view preference','actually show me mountain views',{mountain:true}],
 ['golf lot preference','I’d like one on a golf course',{golf:true}],
 ['added basement','can we add a basement',{basement:true}],
 ['new lower budget with existing min conflict','okay max budget is $500,000',{max:500000,min:undefined}]
]){
 S('refine',label,[phrase],'Refresh IDX once using newest requested filter, retain other compatible criteria.',a=>{const expectedAll={...base,...expected};if(label==='new lower budget with existing min conflict'){assert.equal(count(a),0);assert.match(latest(a),/minimum.*maximum|range/i);subset(get(a,'state.filters'),base);return;}if(label==='pool reasserted'&&count(a)===0){subset(get(a,'state.filters'),base);return;}assert.equal(count(a),1);subset(criteria(a),expectedAll);}, {active:true});
}
for(const [label,phrase] of [
 ['don’t need exclusively no pool',"no I specifically want homes without a pool"],
 ['two cities cannot quietly switch',"add Chandler to Gilbert too"],
 ['unserved locale instead','actually show me homes in Riverside California'],
 ['clipped price fragment','change the budget to $5'],
 ['contradictory maximum','make the max below the minimum at $500,000'],
 ['not ready after a search','no I am not ready to look at homes'],
 ['financing detour not refinements','can the seller buy down my mortgage rate?']
]){
 S('refine-hold',label,[phrase],'Existing search unchanged; no new IDX navigation or booking on unsupported, ambiguous, stop, education turn.',a=>{assert.equal(count(a),0);subset(get(a,'state.filters'),base);noShow(a);},{active:true});
}
// MB051–075 showing from detail or verified address, date/time/representation/consent.
for(const [label,turns,expected] of [
 ['direct detailed request',["I'd like to request a showing tomorrow at 2:00 pm"],{time:'14:00'}],
 ['one-half fragmented turn',[ "can we schedule a showing", "Friday", "at one P M" ],{time:'13:00'}],
 ['voice numeric then am',["request a showing","Friday at 1","pm"],{time:'13:00'}],
 ['time corrected after date',["request a showing tomorrow at 2 pm","actually make it Friday at 3 pm"],{time:'15:00'}],
 ['day and time in words',["can we schedule a showing tomorrow at noon"],{time:'12:00'}],
 ['normal next day morning',["request a showing tomorrow at 10 am"],{time:'10:00'}],
 ['time first then date',["request a showing","1:30 p.m.","tomorrow"],{time:'13:30'}],
 ['missed chatter then repeat showing',["request a showing","no I want you to fill it out for me","tomorrow around 11 am"],{time:'11:00'}],
 ['contact direct email',emailFlow,{contact:'email',name:'QA Buyer',representation:'unrepresented',time:'14:00'}],
 ['contact direct text',textFlow,{contact:'text',phone:'2025550100',name:'QA Buyer',representation:'unrepresented',time:'14:00'}],
 ['contact phone with no personal data',[...start,'phone call','QA Buyer','no'],{contact:'call',phone:'2025550100',representation:'unrepresented'}],
 ['casual represented denial',[...start,'email','QA Buyer','nope'],{representation:'unrepresented'}],
 ['representation uncertainty',[...start,'email','QA Buyer','not sure'],{representation:'unsure'}],
 ['name requested prefix',[...start,'email','call me QA Buyer','no'],{name:'QA Buyer',representation:'unrepresented'}],
 ['show review after name with filler',[...start,'email','my name is QA Buyer','no agent'],{name:'QA Buyer',representation:'unrepresented'}],
 ['after review revise time',[...emailFlow,'actually change the time to 3 pm'],{time:'15:00',contact:'email'}],
 ['after review revise name',[...emailFlow,'no my name is QA Visitor'],{name:'QA Visitor'}],
 ['after review choose text instead',[...emailFlow,'actually text me instead'],{contact:'text',phone:'2025550100'}],
 ['after review choose email instead',[...textFlow,'actually email instead'],{contact:'email',phone:''}],
 ['mid flow contact exclusion',[...start,"don't text me use email"],{contact:'email'}],
 ['mid flow says email negative',[...start,'no email please just text'],{contact:'text'}],
 ['mixed representation correction',[...start,'email','QA Buyer','No, I already have an agent'],{}],
 ['time invalid must not normalize',[ "request a showing tomorrow at 25 pm"],{time:''}],
 ['minutes invalid must not normalize',["request a showing tomorrow at 1:99 pm"],{time:''}],
 ['am ambiguous requires time',["request a showing tomorrow at 8"],{time:''}]
]){
 S('showing',label,turns,'Private same-origin preview only. Correct date/time/contact fields and no submit before explicit reviewed consent.',a=>{assert.equal(showFrames(a),1);assert.equal(a.submitted,0);subset(form(a),expected);assert.equal(a.formFields.consent.checked,false);modelNoPrivate(a);},{detail:true});
}
// MB076–090 showing street matching, consent, refusals and ambiguity.
for(const [label,cards,turns,opens,expectedTime] of [
 ['spoken abbreviated directional address',[{address:fakeDrive,href:href(key)}],["okay 7200 South Imaginary Orchid Drive I'd like to see that on Friday at 1:00 p.m."],1,'13:00'],
 ['spoken street name without number',selected.slice(0,1),["the one on Fictional Finch Lane","I want to schedule a showing tomorrow at 2 pm"],1,'14:00'],
 ['ambiguous street nickname',selected,["the one on Fictional Finch Lane","I want to schedule a showing tomorrow at 2 pm"],0],
 ['wrong number',selected,["1510 East Fictional Finch Lane I’d like to see that Friday at 1 pm"],0],
 ['one phonetic letter needs explicit review',[{address:fakeStreet,href:href(key)}],["1500 East Fictional Fynch Lane I want to see it tomorrow at 2 pm","yes that would be great"],1,'14:00'],
 ['one phonetic letter not yet confirmed',[{address:fakeStreet,href:href(key)}],["1500 East Fictional Fynch Lane I'd like to see it tomorrow at 2 pm"],0],
 ['wrong compass direction',[{address:fakeDrive2,href:href(key)}],["7200 South Imaginary Orchid Drive I want to see that Friday at 1 pm"],0],
 ['near match dismissed',[{address:fakeStreet,href:href(key)}],["1500 East Fictional Fynch Lane I'd like to see that tomorrow at 2 pm","no"],0],
 ['near match then hold off',[{address:fakeStreet,href:href(key)}],["1500 East Fictional Fynch Lane I'd like to see that tomorrow at 2 pm","yes but hold off"],0],
 ['untrusted foreign result',[{address:fakeStreet,href:'https://example.invalid/homes?embed=ace&qa=1&listing='+key}],["1500 East Fictional Finch Lane I'd like to see that tomorrow at 2 pm"],0]
]){
 S('showing-address',label,turns,'Verify exactly one synthetic visible result; no guessing and no model/private listing data exposure.',a=>{assert.equal(showFrames(a),opens);assert.equal(a.submitted,0);if(expectedTime)assert.equal(form(a).time,expectedTime);modelNoPrivate(a);},{active:true,cards});
}
for(const [label,turns,submissions,check] of [
 ['natural final consent', [...emailFlow,'sounds good'],1,a=>assert.match(latest(a),/previewed.*Nothing was sent or booked/i)],
 ['explicit send once', [...emailFlow,'go ahead and send the request','yeah send it again'],1,a=>assert.equal(a.submitted,1)],
 ['not ready at review', [...emailFlow,'no thanks','okay thanks'],0,a=>assert.equal(a.submitted,0)],
 ['do not contact at contact stage',[...start,'please don’t contact me'],0,a=>assert.equal(get(a,'ownerShowingActive'),false)],
 ['already represented on review',[...start,'email','QA Buyer','yes I already have an agent'],0,a=>assert.match(latest(a),/already have an agent|ask them/i)]
]){
 S('showing-consent',label,turns,'Only a specific reviewed authorization may mock-submit. Respect refusal/repetition and representation.',a=>{assert.equal(a.submitted,submissions);check(a);modelNoPrivate(a);},{detail:true});
}
// MB091–100 cross-purpose and privacy. Model reply mock is not scored as natural conversation.
for(const [label,turns,fn,opts={}] of [
 ['open house education not a showing',["Can I see an open house without signing anything?"],a=>{noShow(a);assert.equal(a.submitted,0);}],
 ['who works for ACE during showing',[...start,'who do you work for','email'],a=>{assert.match(a.responses[1],/ADT Realty Arizona/i);assert.equal(form(a).contact,'email');assert.equal(a.models.length,0);},{detail:true}],
 ['owner estimate pivot during showing',[...start,'actually what is the value of my home'],a=>{assert.equal(a.submitted,0);assert.ok(!get(a,'ownerShowingActive')||get(a,'sellerLookup.stage'));},{detail:true}],
 ['explicit search pivot while showing',[...start,'actually I want to look at homes in Mesa under $700,000'],a=>{assert.equal(a.submitted,0);assert.equal(get(a,'ownerShowingActive'),false);subset(get(a,'buyerProfile.preferences'),{city:'Mesa',max:700000});},{detail:true}],
 ['buyer private finances no model',['I’m looking for a house in Chandler','I make 95000 income and carry 600 monthly debt'],a=>{assert.equal(a.models.filter(x=>/95000|600 monthly debt/.test(x.prompt)).length,0);noShow(a);}],
 ['buyer privacy dictated email',['I’m looking for a home in Gilbert','qa-buyer@example.invalid'],a=>{assert.ok(a.models.every(x=>!JSON.stringify(x).includes('example.invalid')));noShow(a);}],
 ['buyer search without contact registration',readySearch,a=>{assert.ok(criteria(a));assert.ok(a.models.every(x=>!JSON.stringify(x).includes('example.invalid')));noShow(a);}],
 ['buyer general objections no booking',['Do I need a real estate agent to buy a new construction?','okay so why do I need to sign something just to get in the door'],a=>{noShow(a);assert.equal(count(a),0);}],
 ['buyer seller goal shift preserves prior address',["I'd like to get the value of my home","it's 2779 East Synthetic Example Drive Chandler","yes that's correct but now I want to look at homes in Gilbert","go back to what's the value of my home I gave you the address before"],a=>{const p=get(a,'sellerLookup');assert.equal(p.address,'2779 East Synthetic Example Drive, Chandler, AZ');assert.equal(p.stage,'details');assert.ok(a.models.every(x=>!JSON.stringify(x).includes('2779 East Synthetic')));noShow(a);}],
 ['declines contact after browsing',["show me homes in Gilbert under $600,000","no I'm just browsing don't contact me","okay thanks"],a=>{assert.equal(a.submitted,0);assert.equal(showFrames(a),0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('example.invalid')))}]
]){
 S('mixed',label,turns,'Keep unrelated goals and private details isolated; no external contact or accidental showing.',fn,opts);
}
assert.equal(rows.length,100);
const results=[];
for(const {fn,opts,...row} of rows){
 let a;
 try{a=await fresh(opts);if(row.area==='initial-search'&&row.turns.length===3||row.id==='MB097'){a.plans.push({reply:'What price range and features are you looking for?',action:'answer',goal:'buyer',pending:'none'},{reply:'Would you like me to show you matching homes?',action:'answer',goal:'buyer',pending:'search'},{reply:'I can show you matching homes.',action:'search',goal:'buyer',pending:'none'});}if(row.id==='MB099'){a.plans.push({reply:'What is your property address?',action:'valuation',goal:'seller',pending:'none'},{reply:'What price range?',action:'answer',goal:'buyer',pending:'none'});}await run(a,row.turns);await fn(a);results.push({...row,pass:true,responses:a.responses,criteria:criteria(a),views:showFrames(a),submissions:a.submitted,models:a.models.map(m=>({prompt:m.prompt,prefs:m.profile?.preferences})),form:form(a)});}
 catch(e){results.push({...row,pass:false,error:e.message,responses:a?.responses||[],criteria:a?criteria(a):null,views:a?showFrames(a):null,submissions:a?.submitted,models:a?.models.map(m=>({prompt:m.prompt,prefs:m.profile?.preferences})),form:a?form(a):null});}
}
let groups={};for(const r of results){groups[r.area]??={total:0,passed:0};groups[r.area].total++;groups[r.area].passed+=r.pass?1:0;}
console.log(JSON.stringify({total:results.length,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,groups,scope:'Actual browser ask()+orb bridge/local unified server guards using mocked fake model plans, synthetic data and DOM. No network, external booking, LLM or paid TTS. Only text transcript simulations, not actual recognition or speaking.',results},null,2));
