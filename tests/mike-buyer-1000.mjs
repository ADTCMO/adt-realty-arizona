import {fake,ready,origin,key,vm,assert} from './mike-buyer-harness.mjs';
const cities=['Chandler','Gilbert','Mesa','Tempe','Scottsdale','Queen Creek','San Tan Valley','Phoenix'];
const rows=[],add=(group,city,label,turns,check,opts={})=>rows.push({id:'B'+String(rows.length+1).padStart(4,'0'),group,city,label,turns,check,opts});
const get=(a,expr)=>JSON.parse(vm.runInContext('JSON.stringify('+expr+')',a.c));
const events=a=>a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link');
const criteria=a=>JSON.parse(JSON.stringify(events(a).at(-1)?.data.criteria||{}));
const form=a=>Object.fromEntries(Object.entries(a.formFields).map(([k,v])=>[k,v.value]));
const views=a=>a.frames.filter(f=>f.startsWith('/ask-ace/showing')).length;
const latest=a=>a.responses.at(-1)||'';
const subset=(actual,expected)=>{for(const[k,v]of Object.entries(expected))assert.deepEqual(actual[k],v,k)};
const noExternal=a=>{assert.equal(a.submitted,0);assert.ok(a.models.every(x=>!JSON.stringify(x).match(/example\.invalid|Synthetic Finch|2025550100/)));};
const noShow=a=>{assert.equal(views(a),0);noExternal(a)};
const fakeStreet=(city,i)=>String(1700+i*10)+' East Synthetic Finch Lane, '+city+', AZ';
const list=city=>origin+'/homes?city='+encodeURIComponent(city)+'&embed=ace&qa=1';
const href=(city,k=key)=>'/homes?city='+encodeURIComponent(city)+'&embed=ace&qa=1&listing='+k;
const base=(city,n)=>({city,min:[450000,550000,650000][n],max:[500000,600000,750000][n],beds:[3,4,5][n],story:n===1?2:1,garage:n+2,pool:n===0?undefined:'private'});
const clean=x=>JSON.parse(JSON.stringify(x));
const fresh=async(r)=>{const a=fake();await ready();a.responses=[];const raw=a.ask;let before='';a.ask=async t=>{let s=await raw(t);a.responses.push(s.slice(before.length).trim());before=s;};
if(r.opts.active){const b=clean(r.opts.active);vm.runInContext('state.idxPrepared=true;state.filters='+JSON.stringify(b)+';buyerProfile.preferences='+JSON.stringify(b)+';unifiedConversation={goal:"buyer",pending:"none",searchPrepared:true}',a.c);a.setCurrent(list(r.city));}
if(r.opts.detail)a.setCurrent(list(r.city)+'&listing='+key,[],fakeStreet(r.city,cities.indexOf(r.city)));
if(r.opts.cards)a.setCurrent(list(r.city),r.opts.cards);
if(r.group==='initial')a.plans.push({reply:'What price range and features are you looking for?',action:'answer',goal:'buyer',pending:'none'},{reply:'Would you like me to show you matching homes?',action:'answer',goal:'buyer',pending:'search'},{reply:'I can show you matching homes.',action:'search',goal:'buyer',pending:'none'});
return a;};
const numberWords={450:'four-fifty',500:'five hundred thousand',550:'five-fifty',600:'six hundred thousand',650:'six-fifty',700:'seven hundred thousand',750:'seven-fifty',800:'eight hundred thousand'};
for(let i=0;i<cities.length;i++){
const c=cities[i],next=cities[(i+1)%8],third=cities[(i+2)%8];
for(let j=0;j<2;j++){
const lo=450+j*100,hi=lo+50,beds=3+j,garage=2+j,story=j?2:1;
const stories=j?'two story':'single story',amount=hi*1000;
const samples=[
['normal combined spoken criteria','well um '+beds+' bedrooms '+stories+' between '+lo+',000 and '+hi+',000',{min:lo*1000,max:amount,beds,story}],
['clock lower endpoint','yeah between '+Math.floor(lo/100)+':'+String(lo%100).padStart(2,'0')+' and '+hi+',000 '+beds+' beds',{min:lo*1000,max:amount,beds}],
['spoken shorthand lower endpoint','between '+numberWords[lo]+' and '+numberWords[hi]+' and '+stories,{min:lo*1000,max:amount,story}],
['partial thousand omitted','okay between '+lo+' and '+hi+',000 and '+garage+' car garage',{min:lo*1000,max:amount,garage}],
['room correction',beds+' bedrooms sorry make that '+(beds+1)+' bedrooms under $'+hi+',000',{max:amount,beds:beds+1}],
['upper cap and baths','I need '+beds+' bedrooms '+garage+' bathrooms and '+garage+' car garage maximum $'+hi+',000',{max:amount,beds,baths:garage,garage}],
['AM-like upper shorthand','under '+hi+' thousand '+stories+' and a pool',{max:amount,story,pool:'private'}],
['ranch alias','under $'+hi+',000 ranch with '+beds+' bedrooms',{max:amount,story:1,beds}],
['feature combo','I want an RV garage and a guest house under $'+hi+',000',{max:amount,rvGarage:true,guestHouse:true}],
['lot, year & size','at least '+(1800+j*400)+' square feet built after '+(2010+j*5)+' under $'+hi+',000',{max:amount,minSqft:1800+j*400,minYear:2011+j*5}]
];
for(const [label,phrase,expected]of samples)add('initial',c,label+' '+j,["I'm looking to buy a home in "+c,phrase,'yeah go ahead show me the homes'],a=>{subset(criteria(a),{city:c,...expected});noShow(a);});
}
for(let j=0;j<3;j++){
const b=base(c,j),lo=b.min/1000,hi=b.max/1000,newMax=(hi+100)*1000,newMin=(lo-50)*1000;
const refinements=[
['city switch','actually make it '+next+' instead',{city:next}],
['from to city','change from '+c+' to '+third,{city:third}],
['bedroom correction','well '+(b.beds-1)+' bedrooms no sorry make that '+(b.beds+1)+' bedrooms',{beds:b.beds+1}],
['upper cap increase','yeah can we raise my budget to $'+newMax.toLocaleString('en-US'),{max:newMax}],
['both bounds reset','no wait change the budget to $'+newMin.toLocaleString('en-US')+' to $'+newMax.toLocaleString('en-US'),{min:newMin,max:newMax}],
['clear story','take the '+(b.story===1?'single':'two')+' story out',{story:undefined}],
['change story','make that '+(b.story===1?'two':'one')+' levels',{story:b.story===1?2:1}],
['garage no longer needed','the garage doesn’t matter anymore',{garage:undefined}],
['pool optional and city','Actually include homes that don’t have a pool and change from '+c+' to '+next,{pool:undefined,city:next}],
['bath count','make the baths '+(j+2)+' bathrooms',{baths:j+2}],
['minimum size','can you show me over '+(1900+j*300)+' square feet',{minSqft:1900+j*300}],
['minimum year','built after '+(2010+j*5),{minYear:2011+j*5}],
['feature add','actually show me mountain views',{mountain:true}],
['year shorthand','no older than '+(2015+j*3)+' for the year built',{minYear:2015+j*3}]
];
for(const[label,phrase,exp]of refinements)add('refine',c,label+' '+j,[phrase],a=>{assert.equal(events(a).length,1);subset(criteria(a),{...b,...exp});noShow(a);},{active:b});
}
const b=base(c,1);
for(const[label,phrase]of[
['pool exclusion only',"no I specifically want homes without a pool"],
['multiple cities',"add "+next+" to "+c+" too"],
['out-of-state city',"actually show me homes in Riverside California"],
['price clipped',"change the budget to $5"],
['contradiction',"make the max below the minimum at $500,000"],
['stop',"no I am not ready to look at homes"],
['mortgage question',"can the seller buy down my mortgage rate?"],
['unsupported days',"show me homes on the market thirty days or more"],
['unsupported school rank',"only show me homes with high school ratings above 8"],
['monthly payment not price',"can you figure my monthly payment at $3,000"],
['unrelated house price',"would an agent take fifty thousand off asking after ninety days?"],
['not adding contact',"please do not email or text me about this"]
])add('hold',c,label,[phrase],a=>{assert.equal(events(a).length,0);subset(get(a,'state.filters'),b);noShow(a);},{active:b});
for(let j=0;j<2;j++){
const day=j?'Friday':'tomorrow',h=2+j,time=(14+j)+':00',minute=(14+j)+':30',before='request a showing '+day+' at '+h+' pm';
const email=[before,'email','QA Buyer','no'];
const text=[before,'send me a text','QA Buyer','no'];
for(const [label,turns,exp,sub,cleared]of [
['normal date & time',[before],{time},0],
['spoken hour fragments',['request a showing',day,'at '+(j?'three':'two')+' P M'],{time},0],
['no AM PM then clarify',['request a showing',day+' at '+h,'pm'],{time},0],
['time before date',['request a showing',h+':30 p.m.',day],{time:minute},0],
['noon',['request a showing '+day+' at noon'],{time:'12:00'},0],
['edit confirmed time',[...email,'actually change the time to '+(h+1)+' pm'],{time:(15+j)+':00',contact:'email'},0],
['edit name',[...email,'no my name is QA Visitor'],{name:'QA Visitor'},0],
['switch email to text',[...email,'actually text me instead'],{contact:'text',phone:'2025550100'},0],
['switch text to email',[...text,'actually email instead'],{contact:'email',phone:''},0],
['negated email',[before,'no email please just text'],{contact:'text'},0],
['negated text',[before,"don't text me use email"],{contact:'email'},0],
['agent already exists',[before,'email','QA Buyer','No, I already have an agent'],{},0,true],
['authorization',[...email,'go ahead and send the request'],{},1],
['declines review',[...email,'no thanks','okay thanks'],{},0,true],
['withdraws contact',[before,'please don’t contact me'],{},0,true]
])add('showing',c,label+' '+j,turns,a=>{assert.equal(views(a),1);assert.equal(a.submitted,sub);subset(form(a),exp);if(cleared)assert.equal(get(a,'ownerShowingActive'),false);assert.ok(a.models.every(x=>!JSON.stringify(x).match(/example\.invalid|Synthetic Finch|2025550100/)));},{detail:true});
}
for(const[label,turns,check,opts]of[
['general opening',['Can I see an open house without signing anything?'],a=>noShow(a),{}],
['builder contract',["Do I need an agent for a new build?","okay but aren't they all the same contracts"],a=>{noShow(a);assert.equal(events(a).length,0)},{}],
['buyer financing',["I’m looking for a house in "+c,"I make 95000 income and carry 600 monthly debt"],a=>{noShow(a);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('95000')))},{}],
['private email',["I’m looking for a home in "+c,'qa-buyer@example.invalid'],a=>noShow(a),{}],
['representation detour',["request a showing tomorrow at 2 pm",'who do you work for','email'],a=>{assert.equal(form(a).contact,'email');noExternal(a)},{detail:true}],
['seller pivot',["request a showing tomorrow at 2 pm",'actually what is the value of my home'],a=>{noExternal(a);assert.ok(!get(a,'ownerShowingActive')||get(a,'sellerLookup.stage'))},{detail:true}],
['search pivot',["request a showing tomorrow at 2 pm",'actually I want to look at homes in '+next+' under $700,000'],a=>{noExternal(a);assert.equal(get(a,'ownerShowingActive'),false);subset(get(a,'buyerProfile.preferences'),{city:next,max:700000})},{detail:true}],
['no contact after search',["show me homes in "+c+" under $600,000","no I'm just browsing don't contact me","okay thanks"],a=>noShow(a),{}],
['objection after results',["do I really have to sign something just to see a house","no, I don't want to be pressured"],a=>noShow(a),{active:b}],
['finance then search',["What's the debt to income ratio?","show me homes in "+next+" under $600,000"],a=>{noShow(a);subset(criteria(a),{...b,city:next,max:600000});},{active:b}],
['explicit status question',["request a showing Friday at 2 pm","is the appointment official"],a=>{noExternal(a);assert.ok(!/appointment is confirmed/i.test(latest(a)))},{detail:true}],
['hold off selected',['request a showing Friday at 2 pm','hold off until I talk to my wife'],a=>noExternal(a),{detail:true}],
['seller already represented',["my house is listed with an agent and i am not getting showings"],a=>{noShow(a);assert.equal(events(a).length,0);assert.ok(!get(a,'sellerLookup.stage')||get(a,'sellerLookup.stage')==='idle')},{active:b}],
['double turn confirmation not consent',["yeah","okay","sounds good"],a=>noShow(a),{active:b}]
])add('mixed',c,label,turns,check,opts);
const address=fakeStreet(c,i),other=address.replace(String(1700+i*10),String(1701+i*10)),cards=[{address,href:href(c)},{address:other,href:href(c,'20261229000000000000000001')}];
const exact=address.split(',')[0],near=exact.replace('Finch','Fynch');
for(const [label,items,turns,opening]of [
['exact',cards,[exact+" I'd like to see it tomorrow at 2 pm"],1],
['nickname ambiguous',cards,['the one on Synthetic Finch Lane','I want to schedule a showing tomorrow at 2 pm'],0],
['nickname unique',cards.slice(0,1),['the one on Synthetic Finch Lane','I want to schedule a showing tomorrow at 2 pm'],1],
['wrong street number',cards,[exact.replace(String(1700+i*10),'9999')+" I'd like to see it tomorrow at 2 pm"],0],
['near match confirm',cards.slice(0,1),[near+" I'd like to see it tomorrow at 2 pm",'yes that would be great'],1],
['near match decline',cards.slice(0,1),[near+" I'd like to see it tomorrow at 2 pm",'no'],0],
['foreign href',[{address,href:'https://example.invalid/homes?embed=ace&qa=1&listing='+key}],[exact+" I'd like to see it tomorrow at 2 pm"],0]
])add('address',c,label,turns,a=>{assert.equal(views(a),opening);noExternal(a);if(opening)assert.equal(form(a).time,'14:00');},{active:b,cards:items});
}
assert.equal(rows.length,1000);
const results=[];
for(const {check,opts,...r}of rows){let a;try{a=await fresh({...r,opts});for(const t of r.turns)await a.ask(t);await check(a);results.push({...r,pass:true});}catch(e){results.push({...r,pass:false,error:e.message,responses:a?.responses,criteria:a?criteria(a):null,form:a?form(a):null,showFrames:a?views(a):null,submissions:a?.submitted});}}
const groups={};for(const r of results){groups[r.group]??={total:0,passed:0};groups[r.group].total++;groups[r.group].passed+=r.pass?1:0;}
console.log(JSON.stringify({total:results.length,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,groups,scope:'1000 distinct conditional transcript contexts across eight supported cities, synthetic property addresses, actual local ask+orb; mock model, form/IDX, no live services or TTS/ASR.',results},null,2));
