import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=n=>{for(const dir of ['../public/ace-full/','../../ace-owner-voice-integrated/public/ace-full/','../../ace-buyer-clock-candidate/public/ace-full/','../../ace-full-brokerage-candidate/public/ace-full/']){const p=new URL(dir+n,import.meta.url);if(fs.existsSync(p))return fs.readFileSync(p,'utf8')}throw Error(n)};
const origin='https://www.adtrealtyaz.com',key='20261229000000000000000000';
function fake({owner=true}={}){
 const models=[],plans=[],events=[],frames=[],chatListeners=[],parentListeners=[],timers=[];
 function el(tag='div'){
  return {tagName:tag.toUpperCase(),textContent:'',value:'',children:[],style:{},dataset:{},hidden:false,classList:{add(){},remove(){},contains(){return false}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelector(){return el('button')},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},scrollTo(){},scrollIntoView(){},matches(){},showModal(){},close(){},getBoundingClientRect(){return {top:0,bottom:0,height:0}},get lastElementChild(){return this.children.at(-1)}};
 }
 function doc(){const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};return {body:el('body'),getElementById:node,createElement:el,querySelectorAll:()=>[],addEventListener(){},hidden:false}}
 const parentDoc=doc(),chatDoc=doc(),homesFrame=parentDoc.getElementById('homesFrame'),aceFrame=parentDoc.getElementById('aceFrame');
 parentDoc.body.dataset.ownerQa=owner?'1':'0';parentDoc.getElementById('results').hidden=true;
 const homesWindow={location:{href:'about:blank'}};let displayed=[],detailAddress='',submitted=0,scrolled=0,loadCallback=null,formFields={},resultHeading='';
 const initForm=()=>{formFields={};for(const f of ['date','time','representation','name','contact','phone','listing','email','consent'])formFields[f]={value:f==='listing'?new URL(homesWindow.location.href).searchParams.get('listing'):f==='email'?'nigeltest@example.invalid':'',checked:false,dispatchEvent(){}};resultHeading='';};
 const form={querySelector(sel){if(sel==='button[type=submit]')return {scrollIntoView(){scrolled++}};return formFields[sel.match(/\[name=(.*?)\]/)?.[1]]},checkValidity(){return ['date','time','name','contact','representation'].every(k=>formFields[k].value)&&formFields.consent.checked},requestSubmit(){submitted++;resultHeading='Showing-request preview';loadCallback?.();}};
 homesFrame.addEventListener=(type,cb)=>{if(type==='load')loadCallback=cb};
 homesFrame.contentDocument={get URL(){return homesWindow.location.href},getElementById(id){return id==='showingForm'&&homesWindow.location.href.includes('/ask-ace/showing')&&!resultHeading?form:null},querySelector(sel){if(sel==='h1')return {textContent:resultHeading};assert.equal(sel,'article.detail #overview p.address');return detailAddress?{textContent:detailAddress}:null},querySelectorAll(sel){assert.equal(sel,'article.card > a.propertyLink');return displayed.map(c=>({getAttribute(n){assert.equal(n,'href');return c.href},querySelector(n){assert.equal(n,'p');return {textContent:c.address}}}))}};
 homesFrame.contentWindow=homesWindow;Object.defineProperty(homesFrame,'src',{get(){return homesWindow.location.href},set(v){frames.push(v);homesWindow.location.href=new URL(v,origin).href;if(homesWindow.location.href.includes('/ask-ace/showing'))initForm();}});
 const parent={postMessage(data,target){events.push({direction:'chat-parent',data,target});for(const cb of parentListeners)cb({origin,source:aceWindow,data})}};
 const aceWindow={postMessage(data,target){events.push({direction:'parent-chat',data,target});for(const cb of chatListeners)cb({origin,source:parent,data})}};
 aceFrame.contentWindow=aceWindow;aceFrame.contentDocument=chatDoc;
 const c={document:chatDoc,location:{origin,search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'test-uuid'},fetch:async (url,opts)=>{if(opts?.method==='POST'){let body=JSON.parse(opts.body);models.push({url,...body});if(url!='/ask-ace/full/api/chat')throw Error('Unexpected mutation '+url);const plan=plans.shift();if(!plan)throw Error('Unexpected model request '+url);return {ok:true,json:async()=>plan}}return {ok:true,json:async()=>({enabled:url.includes('cma-demo')?owner:true,unified:true})}},requestAnimationFrame(){},setTimeout(fn){timers.push(fn);return 1},clearTimeout(){},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=(type,f)=>{if(type==='message')chatListeners.push(f)};vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const o={Event:class{},document:parentDoc,location:{origin,hash:'',pathname:'/ask-ace',search:''},window:null,globalThis:null,URL,URLSearchParams,setTimeout(){},clearTimeout(){},matchMedia:()=>({matches:false}),history:{replaceState(){}},console,fetch(){throw Error('no parent network')},addEventListener:(type,f)=>{if(type==='message')parentListeners.push(f)}};
 o.window=o;o.globalThis=o;vm.createContext(o);vm.runInContext(read('idx-link.js'),o);vm.runInContext(read('orb.js'),o,{filename:'orb.js'});
 const allText=n=>[n.textContent,...n.children.flatMap(allText)].filter(Boolean);
 return{models,plans,events,frames,c,o,homesWindow,homesFrame,fireLoad(){loadCallback?.()},get formFields(){return formFields},get submitted(){return submitted},get scrolled(){return scrolled},ask:async t=>{await vm.runInContext('ask('+JSON.stringify(t)+')',c);return allText(chatDoc.getElementById('conversation')).join(' ')},setCurrent(uri,cards=[],address=''){homesWindow.location.href=uri;displayed=cards;detailAddress=address;parentDoc.getElementById('results').hidden=false},parentListeners,aceWindow,timers};
}
const ready=()=>new Promise(r=>setImmediate(r));
test('Mike exact conversation, results list stays in ACE, local showing details/requests no model leakage',async()=>{
 const a=fake();await ready();
 a.plans.push({reply:'Would you like to see homes?',action:'answer',goal:'buyer',pending:'search',cards:[]});
 await a.ask("I'm looking for a home in Chandler under $500,000");
 a.plans.push({reply:'Here are matching homes.',action:'search',goal:'buyer',pending:'none',cards:[{type:'idx-link',criteria:{city:'Chandler',max:500000}}]});
 await a.ask('no just show me the homes');
 const calls=a.models.length;
 a.setCurrent(origin+'/homes?city=Chandler&embed=ace&qa=1');
 assert.match(await a.ask('the one on 94th Street can you show me that on Friday'),/couldn’t uniquely match/);
 assert.match(await a.ask('what details do I need to'),/preferred Arizona date and time/);
 assert.match(await a.ask('no I want you to schedule the appointment'),/No request or appointment has been made/);
 a.setCurrent(origin+'/homes?city=Chandler&embed=ace&qa=1&listing='+key,[],'123 E 94th Street, Chandler');
 assert.match(await a.ask('show me how to book the appointment'),/I’m opening the showing-request form right here/);
 const requested=new URL(a.frames.at(-1),origin);assert.equal(requested.pathname,'/ask-ace/showing');assert.equal(requested.searchParams.get('listing'),key);assert.equal(requested.searchParams.get('embed'),'ace');assert.equal(new URL(requested.searchParams.get('returnTo'),origin).searchParams.get('city'),'Chandler');
 assert.match(await a.ask('request a showing'),/What time in Arizona|How should we contact/);
 assert.equal(a.models.length,calls);
 assert.doesNotMatch(JSON.stringify(a.models),/94th|Friday|20261229000000000000000000/);
 assert.doesNotMatch(JSON.stringify(a.events.filter(x=>x.direction==='parent-chat')),/94th|Friday|20261229000000000000000000/);
});
test('owner verified URL only; malformed, public, foreign, wrong path, duplicate param or wrong origin/source rejected',async()=>{
 const a=fake();await ready();
 for(const uri of [origin+'/homes?embed=ace&listing='+key,origin+'/homes?embed=ace&qa=1&listing=abc',origin+'/homes?embed=ace&qa=1&listing='+key+'&listing='+key,origin+'/fake?embed=ace&qa=1&listing='+key,'https://other.example/homes?embed=ace&qa=1&listing='+key]){
  a.setCurrent(uri);const x=a.frames.length;await a.ask('request a showing');assert.equal(a.frames.length,x);
 }
 a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key);
 const x=a.frames.length;
 for(const cb of a.parentListeners){cb({origin:'https://evil.example',source:a.aceWindow,data:{type:'ace-widget-owner-showing-open',nonce:999}});cb({origin,source:{},data:{type:'ace-widget-owner-showing-open',nonce:999}})}
 assert.equal(a.frames.length,x);
});
test('represented or decline no message; public owner gate does not navigate',async()=>{
 const a=fake();await ready();a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key);vm.runInContext('buyerProfile.represented=true',a.c);
 assert.match(await a.ask('request a showing'),/your.*agent|already have an agent/);assert.equal(a.frames.length,0);
 const b=fake();await ready();b.setCurrent(origin+'/homes?embed=ace&qa=1');
 await b.ask('schedule a showing');const count=b.frames.length;await b.ask("don't book a showing");assert.equal(b.frames.length,count);
 const c=fake({owner:false});await ready();c.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key);
 for(const cb of c.parentListeners)cb({origin,source:c.aceWindow,data:{type:'ace-widget-owner-showing-open',nonce:1}});assert.equal(c.frames.length,0);
});

test("Mike address request matches exactly one visible listing without model or CRM",async()=>{
 const a=fake();await ready();const page=origin+'/homes?city=Chandler&maxPrice=500000&embed=ace&qa=1';
 a.setCurrent(page,[{address:'6590 S CORAL GABLE DR, Chandler',href:'/homes?city=Chandler&maxPrice=500000&embed=ace&qa=1&listing='+key},{address:'6591 South Coral Gable Drive, Chandler',href:'/homes?embed=ace&qa=1&listing=20261229000000000000000001'}]);
 const before=a.models.length;
 const out=await a.ask("okay 6590 South Coral Gable Drive I'd like to see that on Friday at 1:00 p.m.");
 assert.match(out,/opening the showing-request form right here/);assert.match(out,/How should we contact/);
 const u=new URL(a.frames.at(-1),origin);assert.equal(u.pathname,'/ask-ace/showing');assert.equal(u.searchParams.get('listing'),key);
 assert.doesNotMatch(u.href,/Friday|6590|GABLE|1%3A00/i);
 assert.match(await a.ask('request a showing'),/What time in Arizona|How should we contact/);
 assert.match(await a.ask('I did that'),/What time in Arizona|How should we contact/);
 assert.equal(a.models.length,before);
 assert.doesNotMatch(JSON.stringify(a.events.filter(x=>x.direction==='parent-chat')),/6590|CORAL|20261229000000000000000000/i);
});
test("ambiguous, absent, wrong street number or untrusted detail link never opens; clicked correct detail recheck works",async()=>{
 const a=fake();await ready();const page=origin+'/homes?embed=ace&qa=1',entry={address:'6590 S Coral Gable Dr, Chandler',href:'/homes?embed=ace&qa=1&listing='+key},second={...entry,href:'/homes?embed=ace&qa=1&listing=20261229000000000000000001'};
 for(const cards of [[entry,second],[],[{...entry,address:'6591 S Coral Gable Dr, Chandler'}],[{...entry,href:'https://evil.example/homes?embed=ace&qa=1&listing='+key}],[{...entry,href:'/homes?embed=ace&listing='+key}]]){
  a.setCurrent(page,cards);const n=a.frames.length;
  assert.match(await a.ask("6590 South Coral Gable Drive I'd like to see that on Friday"),/couldn’t uniquely match/);assert.equal(a.frames.length,n);
  assert.match(await a.ask('I did that'),/couldn’t uniquely match/);assert.equal(a.frames.length,n);
 }
 a.setCurrent(page+'&listing='+key,[],'6590 S CORAL GABLE DR, Chandler AZ');
 assert.match(await a.ask('I did that'),/opening the showing-request form/);assert.equal(a.models.length,0);
});
test("explicit address must match selected detail; no guessing different property",async()=>{
 const a=fake();await ready();a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'6591 S Coral Gable Drive, Chandler AZ');
 assert.match(await a.ask("6590 South Coral Gable Drive I'd like to see that on Friday"),/couldn’t uniquely match/);assert.equal(a.frames.length,0);assert.equal(a.models.length,0);
});

test('Eagle Lane conversational request fills verified form, asks remaining details and only submits after explicit review',async()=>{const a=fake();await ready();
 vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer';buyerProfile.preferences={city:'Gilbert'}",a.c);
 const page=origin+'/homes?city=Gilbert&embed=ace&qa=1';a.setCurrent(page,[{address:'1350 E Eagle Lane, Gilbert',href:'/homes?city=Gilbert&embed=ace&qa=1&listing='+key}]);
 assert.match(await a.ask('the one on Eagle Lane'),/more information.*request a showing/);assert.equal(a.frames.length,0);
 assert.match(await a.ask('I would like to schedule a showing'),/What day/);assert.equal(a.frames.length,1);
 assert.match(await a.ask("no I'd like to see it at Friday at 1:00 p.m."),/How should we contact/);assert.equal(a.formFields.time.value,'13:00');assert.match(a.formFields.date.value,/^\d{4}-\d{2}-\d{2}$/);
 await a.ask('no I want you to fill it out for me');assert.equal(a.formFields.time.value,'13:00');assert.equal(a.submitted,0);
 assert.match(await a.ask('email'),/fictional test name/);assert.match(await a.ask('QA Buyer'),/Are you already working/);assert.match(await a.ask('no'),/Should I send the test request/);assert.equal(a.submitted,0);assert.equal(a.formFields.name.value,'QA Buyer');assert.equal(a.formFields.contact.value,'email');
 assert.match(await a.ask('yes send the test request'),/previewed.*Nothing was sent or booked/);assert.equal(a.submitted,1);assert.equal(a.models.length,0);
});
test('street nickname matching multiple visible properties does not open a showing form',async()=>{const a=fake();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer'",a.c);a.setCurrent(origin+'/homes?embed=ace&qa=1',[{address:'1350 E Eagle Lane, Gilbert',href:'/homes?embed=ace&qa=1&listing='+key},{address:'1352 E Eagle Lane, Gilbert',href:'/homes?embed=ace&qa=1&listing=20261229000000000000000001'}]);await a.ask('the one on Eagle Lane');assert.match(await a.ask('schedule a showing'),/couldn’t uniquely match/);assert.equal(a.frames.length,0);});

test('Barwick versus Berwick transcription: one exact house number and one spelling edit requires confirmation before form opens',async()=>{const a=fake();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer';buyerProfile.preferences={city:'Scottsdale'}",a.c);
 const page=origin+'/homes?city=Scottsdale&embed=ace&qa=1';a.setCurrent(page,[{address:'15525 E Barwick Drive, Scottsdale',href:'/homes?city=Scottsdale&embed=ace&qa=1&listing='+key}]);
 assert.match(await a.ask("15525 East Berwick Drive I'd like to set up a showing on Friday at 1:00 p.m."),/Did you mean 15525 E Barwick Drive, Scottsdale/);assert.equal(a.frames.length,0);
 assert.match(await a.ask('yes that would be great'),/Arizona time.*How should we contact you/);assert.equal(a.frames.length,1);assert.equal(a.formFields.time.value,'13:00');assert.equal(a.submitted,0);
 const m=a.models.length;assert.match(await a.ask('who do you work for'),/I work for ADT Realty Arizona/);assert.equal(a.models.length,m);assert.match(await a.ask('email'),/fictional test name/);assert.equal(a.submitted,0);
});
test('wrong house number and ambiguous near matches never select property',async()=>{const a=fake();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer'",a.c);const page=origin+'/homes?embed=ace&qa=1';a.setCurrent(page,[{address:'15526 E Barwick Drive, Scottsdale',href:'/homes?embed=ace&qa=1&listing='+key}]);assert.match(await a.ask("15525 East Berwick Drive I'd like to set up a showing"),/couldn’t uniquely match/);assert.equal(a.frames.length,0);});

test('Page Court natural one-turn showing request keeps Friday 1 PM, fills fictional test phone and scrolls to approval',async()=>{const a=fake();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer';buyerProfile.preferences={city:'Gilbert'}",a.c);const page=origin+'/homes?city=Gilbert&embed=ace&qa=1';a.setCurrent(page,[{address:'3545 E Page Court, Gilbert',href:'/homes?city=Gilbert&embed=ace&qa=1&listing='+key}]);assert.match(await a.ask("okay there's one on 3545 East page court that I'd like to see at Friday at 1:00 p.m."),/How should we contact you/);assert.equal(a.formFields.time.value,'13:00');assert.match(await a.ask('yeah you can send me a text'),/reserved fictional phone number/);assert.equal(a.formFields.phone.value,'2025550100');assert.match(await a.ask('ACE Buyer Test'),/Are you already working/);assert.match(await a.ask('no'),/Should I send the test request/);assert.equal(a.scrolled,1);assert.equal(a.submitted,0);assert.equal(a.formFields.consent.checked,false);});

test('selected listing days on market, exact local readback; no model or search filter',async()=>{
 const a=fake();await ready();a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'123 E 94th Street, Chandler');
 vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer'",a.c);
 const doc=a.homesFrame.contentDocument,old=doc.querySelectorAll.bind(doc);let val='37';
 doc.querySelectorAll=s=>s==='article.detail #facts .infoRow'?[{querySelector:k=>({textContent:k==='dt'?'Days on market':val})}]:old(s);
 const calls=a.models.length,frames=a.frames.length;
 const displayedAnswer=await a.ask('how many days on market');assert.match(displayedAnswer,/The listing shows 37 days on market/);assert.match(displayedAnswer,/View full listing and ARMLS disclosures/);assert.equal(a.events.find(e=>e.data.type==='ace-widget-owner-listing-facts-result').data.listingUrl,origin+'/homes?listing='+key);
 assert.equal(a.models.length,calls);assert.equal(a.frames.length,frames);
 val='0';assert.match(await a.ask('how long has this been on the market'),/0 days on market/);
 val='1';assert.match(await a.ask('how many days on market'),/1 day on market/);
 val='not provided';assert.match(await a.ask('how many days on market'),/Days on market isn’t shown on this listing/);
 assert.equal(a.models.length,calls);assert.doesNotMatch(JSON.stringify(a.models),/37 days|94th Street/);
});
test('unselected listing, malformed DOM, wrong specific street and search requests stay separate',async()=>{
 const a=fake();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer'",a.c);
 a.setCurrent(origin+'/homes?embed=ace&qa=1',[]);const before=a.models.length;
 assert.match(await a.ask('how many days on market'),/Open the home you mean/);
 a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'123 E 94th Street, Chandler');
 assert.match(await a.ask('how many days on market for 124 East 94th Street'),/Open the home you mean/);
 assert.equal(a.models.length,before);
 const classify=s=>JSON.parse(vm.runInContext('JSON.stringify(requestedListingFacts('+JSON.stringify(s)+'))',a.c));
 for(const s of ['show me homes on the market for 30 days','find homes with 4 bedrooms','how many days on market for my home','show homes on market more than 30 days'])assert.deepEqual(classify(s),[]);
 for(const s of ['how many days on market','how long has it been on the market','what is the days on market'])assert.deepEqual(classify(s),['dom']);
 assert.deepEqual(classify('how many bedrooms and bathrooms does this home have?'),['beds','baths']);
});
test('visible listing facts read only approved labels, no arbitrary text, no conflicting duplicates',async()=>{
 const a=fake();await ready();const c=a.o;
 c.fakeDoc={querySelector:()=>null,querySelectorAll:s=>s.endsWith('.infoRow')?[{querySelector:k=>({textContent:k==='dt'?'Days on market':'19'})},{querySelector:k=>({textContent:k==='dt'?'Private remarks':'Never share me'})},{querySelector:k=>({textContent:k==='dt'?'Days on market':'20'})}]:[]};
 assert.equal(vm.runInContext('ownerVisibleListingFacts(fakeDoc,["dom"]).length',c),0);
});
test('when DOM is not displayable, read the authorized on-market date, never compute a count',async()=>{
 const a=fake();await ready();a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'123 E 94th Street, Chandler');vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer'",a.c);
 const d=a.homesFrame.contentDocument,old=d.querySelectorAll.bind(d);
 d.querySelectorAll=s=>s==='article.detail #facts .infoRow'?[{querySelector:k=>({textContent:k==='dt'?'On market date':'2026-12-12'})}]:old(s);
 const b=a.models.length;
 const answer=await a.ask('how many days on market');
 assert.match(answer,/Days on market isn’t shown on this listing/);
 assert.match(answer,/on-market date of December 12, 2026/);
 assert.doesNotMatch(answer,/\d+ days on market/);
 assert.equal(a.models.length,b);
});
test('uniquely named visible listing opens verified detail then returns complete disclosure link',async()=>{
 const a=fake();await ready();vm.runInContext("state.idxPrepared=true;unifiedConversation.goal='buyer'",a.c);
 const detail=origin+'/homes?embed=ace&qa=1&listing='+key;
 a.setCurrent(origin+'/homes?embed=ace&qa=1',[{address:'123 East 94th Street, Chandler',href:detail}]);
 const pending=a.ask('how many days on market for 123 East 94th Street');await ready();
 assert.equal(a.homesWindow.location.href,detail);
 a.setCurrent(detail,[],'123 East 94th Street, Chandler');
 const doc=a.homesFrame.contentDocument;doc.querySelectorAll=s=>s==='article.detail #facts .infoRow'?[{querySelector:k=>({textContent:k==='dt'?'On market date':'2026-12-12'})}]:[];
 a.fireLoad();const reply=await pending;
 assert.match(reply,/December 12, 2026/);assert.match(reply,/View full listing and ARMLS disclosures/);
 assert.equal(a.events.find(e=>e.data.type==='ace-widget-owner-listing-facts-result').data.listingUrl,origin+'/homes?listing='+key);
 assert.equal(a.models.length,0);
});
