import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';import path from 'node:path';
const ROOT=process.argv[2]||new URL('../',import.meta.url).pathname;
const read=n=>{const f=path.join(ROOT,'public/ace-full',n);return fs.readFileSync(fs.existsSync(f)?f:new URL('../../ace-full-brokerage-candidate/public/ace-full/'+n,import.meta.url),'utf8')};
const ADDRESS='123 Fictional Sample Drive, Chandler, AZ',EMAIL='nigeltest@example.invalid';
function fake(){
 const nodes=new Map(),events=[],modelCalls=[],plans=[],cmaPosts=[],rpr=[],listeners=new Set(),timers=new Map();let frames=[],seq=0,clock=1000,nextStatus='success',nextCma=[];
 function el(tag='div'){
 const obj={tagName:tag.toUpperCase(),textContent:'',value:'',children:[],style:{},dataset:{},hidden:false,classList:{add(){},remove(){},contains(){return false}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelector(){return el('button')},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},scrollTo(){},scrollIntoView(){},matches(){return false},showModal(){},close(){},remove(){},getBoundingClientRect(){return {top:0,bottom:0,height:0}},get lastElementChild(){return this.children.at(-1)}};
 if(tag==='iframe'){obj.contentWindow={postMessage(data){rpr.push(data)}};frames.push(obj);}
 return obj;}
 const node=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
 const document={body:el('body'),getElementById:node,createElement:el,querySelectorAll:()=>[],addEventListener(){},hidden:false};
 const parent={postMessage(data,origin){events.push({data,origin})}};
 const fakeDate=class extends Date {static now(){return clock}};
 const c={document,location:{origin:'https://www.adtrealtyaz.com',search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date:fakeDate,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'synthetic-'+ ++seq},fetch:async(url,opts)=>{if(opts?.method==='POST'){const body=JSON.parse(opts.body);if(String(url).includes('/cma-demo')){cmaPosts.push(body);const response=nextCma.shift();if(response==='throw')throw Error('synthetic timeout');return {ok:response!=='failed',status:response==='failed'?500:200,json:async()=>({ok:response!=='failed',demo:true,requestId:body.requestId,queued:true,agentReview:body.agentReview===true})}}modelCalls.push({url,...body});const plan=plans.shift();if(!plan)throw Error('Unexpected mocked model request '+url);return {ok:true,json:async()=>plan}}return {ok:true,json:async()=>({enabled:true,unified:true})}},requestAnimationFrame(){},setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq},clearTimeout(i){timers.delete(i)},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=(type,fn)=>{if(type==='message')listeners.add(fn)};c.removeEventListener=(type,fn)=>listeners.delete(fn);vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const texts=n=>[n.textContent,...n.children.flatMap(texts)].filter(Boolean);
 const all=()=>texts(node('conversation')).join(' ');
 const settle=()=>new Promise(r=>setImmediate(r));
 async function ask(t,plan){if(plan)plans.push(plan);const old=all();const prev=frames.length;await vm.runInContext('ask('+JSON.stringify(t)+')',c);await settle();
  if(frames.length>prev){const win=frames.at(-1).contentWindow;
   for(const h of [...listeners])h({origin:'https://aceseller.adtrealtyaz.com',source:win,data:{type:'ace-rpr-ready'}});
   const requestId=rpr.at(-1)?.requestId;for(const h of [...listeners])h({origin:'https://aceseller.adtrealtyaz.com',source:win,data:{type:'ace-rpr-result',requestId,status:nextStatus}});clock+=6000;
   for(const [i,t] of [...timers])if(t.ms>=1000&&t.ms<=5000){timers.delete(i);t.fn()}
   await settle();
  }
  return all().slice(old.length).trim();
 }
 const snap=()=>JSON.parse(vm.runInContext('JSON.stringify(sellerLookup)',c));
 const seed=(v,extra='')=>vm.runInContext('Object.assign(sellerLookup,'+JSON.stringify(v)+');'+extra,c);
 return {c,ask,seed,snap,rpr,cmaPosts,modelCalls,plans,events,all,settle,nextCma,setStatus:s=>nextStatus=s};
}
const M=(reply='Ask your agent to review the signed contract.',action='answer',goal='seller',pending='none')=>({reply,action,goal,pending,cards:[]});
const cases=[],results=[];const add=(group,name,turns,expect,run)=>cases.push({group,name,turns,expect,run});
const eq=assert.deepEqual,match=assert.match;
const modelVal=M('What address?','valuation'),modelBuyer=M('What area and price range?','answer','buyer');
const s=(a)=>a.snap().stage;const address=(a)=>a.snap().address;
async function start(a,utterance='I want to know what my home is worth'){await a.ask(utterance,modelVal);}
async function enter(a,confirm='yes'){await start(a);await a.ask('123 Fictional Sample Drive Chandler Arizona');eq(address(a),'');eq(s(a),'addressConfirm');await a.ask(confirm);}
const completed={address:ADDRESS,known:true,brainGoal:'seller',status:'success',facts:{beds:'4',baths:'3',stories:'1',pool:'Yes',garage:'3'},intent:'curious',timeline:''};
const review={...completed,stage:'cmaReview',cmaDisposition:'requested',cma:{requestId:'synthetic-request',name:'QA Tester',email:EMAIL}};
const systems={...completed,stage:'cmaSystems',cmaDisposition:'requested'};
const cmaOffer={...completed,stage:'cmaOffer'};
const noPrivate=(a)=>assert.ok(!a.modelCalls.some(x=>JSON.stringify(x).includes('Fictional Sample Drive')||JSON.stringify(x).includes('East Example Drive')||JSON.stringify(x).includes(EMAIL)));
// 10 natural seller openers
for(const t of ["I'd like to sell my home","yeah I'm looking to sell my home","I'm thinking about selling a house","I want to sell my property","well, we want to sell our house","uh I'm thinking of selling my home","I'm ready to sell my property","I’m looking at selling my house","We'd like to sell our property","maybe I'm gonna sell my house"]){
 add('opener',t,[t],'seller timeline/value opener; no address/contact or model',async a=>{const out=await a.ask(t,M('Mock: tell me more.'));match(out,/timeline in mind, or are you mainly trying to understand the value first/);eq(a.modelCalls.length,0);eq(a.cmaPosts.length,0)});}
 // 10 confirm variations
for(const t of ['yes','yeah','yep','sure','correct','okay','that’s right','yes that is correct','yeah that sounds good',"is that correct that's correct yes"]){
 add('address confirmation',t,['What is my home worth','123 Fictional Sample Drive Chandler Arizona',t],'confirmed exact private address, details, no CMA',async a=>{await enter(a,t);eq(address(a),ADDRESS);eq(s(a),'details');eq(a.rpr.length,0);eq(a.cmaPosts.length,0);noPrivate(a)});}
 // 10 conflict/readback/private address cases
for(const [name,turns,fn] of [
 ['partial street then city',['123 Fictional Sample Drive','Chandler','yes'],a=>{eq(address(a),ADDRESS);eq(s(a),'details')}],
 ['conflicting number bare yes',['123 Fictional Sample Drive','13 Fictional Sample Drive Chandler AZ','yes'],a=>{eq(address(a),'');assert.ok(a.snap().addressNumberConflict)}],
 ['conflicting number resolution',['123 Fictional Sample Drive','13 Fictional Sample Drive Chandler AZ','123','yes'],a=>{eq(address(a),ADDRESS);eq(s(a),'details')}],
 ['correcting confirmed candidate',['123 Fictional Sample Drive Chandler AZ','124 Fictional Sample Drive Chandler AZ','yes'],a=>{eq(address(a),'');assert.ok(a.snap().addressNumberConflict||s(a)==='addressConfirm')}],
 ['deny readback',['123 Fictional Sample Drive Chandler AZ','no'],a=>{eq(address(a),'');eq(s(a),'address')}],
 ['ambiguous acknowledgment',['123 Fictional Sample Drive Chandler AZ','maybe'],a=>eq(address(a),'')],
 ['address readback request',['123 Fictional Sample Drive Chandler AZ','what address do you have'],a=>{eq(address(a),'');match(a.all().slice(-180),/I have 123 Fictional Sample Drive.*Is that correct/)}],
 ['readback before address',['what address did you hear'],a=>eq(address(a),'')],
 ['state only after partial city',['123 Fictional Sample Drive Chandler','AZ','yes'],a=>eq(address(a),ADDRESS)],
 ['actual Dinger/Scribe number words', ["I'm sorry, it's two seven seven nine East Example Drive, Chandler Arizona.",'yes'],a=>eq(address(a),'2779 East Example Drive, Chandler, AZ')]
])add('address correction',name,turns,'do not silently commit unconfirmed data; preserve correct address',async a=>{await start(a);for(const t of turns)await a.ask(t);fn(a);eq(a.cmaPosts.length,0);noPrivate(a)});
 // 12 distinct property-detail transcripts; actual RPR iframe postMessage mocked only when completed
for(const [name,turns,fields,expectedStage] of [
 ['half bathroom spoken',['five bedrooms three and a half bathrooms'],{beds:'5',baths:'3.5'},'details'],
 ['bed only',['five'],{beds:'5'},'details'],
 ['bed then bath split',['five','three and a half'],{beds:'5',baths:'3.5'},'details'],
 ['ASR single store',['4 bedrooms 3 bathrooms','single store'],{stories:'1'},'details'],
 ['basement not two story',['4 bedrooms 3 bathrooms','single story with finished basement'],{stories:'1',basement:'Finished'},'details'],
 ['unfurnished basement',['4 bedrooms 3 baths','single story with unfinished basement'],{stories:'1',basement:'Unfinished'},'details'],
 ['pool and garage same turn',['4 beds 3 baths','single story','yes it has a pool and a three car garage'],{pool:'Yes',garage:'3'},'cmaOffer'],
 ['no pool and no garage',['4 beds 3 baths','two story','no pool','no garage'],{pool:'No',garage:'0'},'cmaOffer'],
 ['pool uncertain',['4 beds 3 baths','two story','not sure','three'],{pool:'Unknown',garage:'3'},'cmaOffer'],
 ['skip all details',['skip details and show estimate'],{beds:'Unknown',baths:'Unknown',stories:'Unknown',pool:'Unknown',garage:'Unknown'},'cmaOffer'],
 ['bed correction before pool',['4 beds 3 baths','single story','actually 5 bedrooms','no','2'],{beds:'5',pool:'No',garage:'2'},'cmaOffer'],
 ['echo pool confirmation',['4 beds 3 baths','single story','does it have a pool yeah','3'],{pool:'Yes',garage:'3'},'cmaOffer']
])add('property details',name,turns,{fields,expectedStage},async a=>{await enter(a);for(const t of turns)await a.ask(t);const p=a.snap();for(const [k,v] of Object.entries(fields))eq(p.facts[k],v);eq(p.stage,expectedStage);eq(a.cmaPosts.length,0);if(expectedStage==='cmaOffer'){eq(a.rpr.length,1);eq(p.status,'success')}noPrivate(a)});
 // 12 condition and email local intake variations
for(const [name,turns,fn] of [
 ['not sure both',['not sure','not sure'],a=>{eq(s(a),'cmaEmail');match(a.snap().systemAges,/unknown/i)}],
 ['roof and AC plus remodel',['roof 8 years old AC three years old kitchen remodeled'],a=>{eq(s(a),'cmaEmail');match(a.snap().improvements,/kitchen/)}],
 ['roof first unknown AC',['roof is eight years old',"I don't know",'none'],a=>{eq(s(a),'cmaEmail');match(a.snap().systemAges,/roof/)}],
 ['AC first short roof answer',['AC is six years old','about three years old','new countertops'],a=>{eq(s(a),'cmaEmail');match(a.snap().systemAges,/roof/i)}],
 ['both systems original',['both are original','none'],a=>{eq(s(a),'cmaEmail');match(a.snap().systemAges,/original/)}],
 ['house has multiple AC',['roof 5 years old','two AC units one is three and the other is ten years old','no other upgrades'],a=>{eq(s(a),'cmaEmail');match(a.snap().systemAges,/two AC units/)}],
 ['updates volunteered after email prompt',['both original','none','kitchen just remodeled'],a=>{eq(s(a),'cmaEmail');match(a.snap().improvements,/kitchen/)}],
 ['spoken owner email',['both are original','not sure','Nigel test at example dot invalid'],a=>{eq(s(a),'cmaName');eq(a.snap().cma.email,EMAIL)}],
 ['invalid email not substituted',['both are original','none','fake@example.com'],a=>{eq(s(a),'cmaEmail');assert.ok(!a.snap().cma?.email)}],
 ['email already with condition',['roof 5 years old AC new kitchen remodeled. My email is nigeltest@example.invalid'],a=>{eq(s(a),'cmaName');eq(a.snap().cma.email,EMAIL)}],
 ['new address midway requires readback',['roof 5 years old','Actually 124 Fictional Sample Drive Chandler AZ'],a=>{eq(s(a),'cmaAddress');eq(address(a),ADDRESS)}],
 ['question why roof',['why does the roof affect my home valuation?'],a=>{eq(s(a),'cmaSystems');eq(a.cmaPosts.length,0)}]
])add('CMA condition intake',name,turns,'retain known condition, unknowns optional; no submit',async a=>{a.seed(systems);for(const t of turns)await a.ask(t,M('Roof condition can affect market analysis. It does not adjust the automated estimate.'));fn(a);eq(a.cmaPosts.length,0);noPrivate(a)});
 // 12 explicit decline / channel / refusal with education scenarios
for(const [name,prior,turns,expected,plan] of [
 ['offer no thanks',cmaOffer,['no thanks','okay'],null],
 ['offer no timeline',cmaOffer,["I am not ready to talk to an agent",'okay'],null],
 ['offer just curious',cmaOffer,['just curious','okay'],null],
 ['offer yes then no',cmaOffer,["yes but don't email it"],null],
 ['systems withdraw',{...systems},['never mind'],null],
 ['email withdraw',{...systems,stage:'cmaEmail',cma:{requestId:'q',name:'',email:''}},["I don't want any contact"],null],
 ['name withdraw',{...systems,stage:'cmaName',cma:{requestId:'q',email:EMAIL,name:''}},["please don't contact me again"],null],
 ['review do not send',review,["sure but don't send that"],null],
 ['review changed mind',review,['actually I changed my mind'],null],
 ['offer asks question after no',cmaOffer,['No email, I just want to know what happens after the listing agreement.'],null,M('Ask your agent to review the listing agreement and prepare disclosures.','answer')],
 ['review no texts but report',review,['yes but no text messages'],null],
 ['review email only',review,["yes but don't call me"],null]
])add('consent and refusal',name,turns,'no pressure; explicit channel optout should not suppress report; all else no submit',async a=>{a.seed(prior);for(const t of turns)await a.ask(t,plan);eq(s(a),expected);eq(a.cmaPosts.length,/review (?:no texts|email only)/.test(name)?1:0);noPrivate(a)});
 // 10 CMA review/confirmation/receipt cases
for(const [name,turns,fn] of [
 ['yes ordinary',['yes'],a=>{eq(a.cmaPosts.length,1);eq(a.snap().cmaDisposition,'saved');match(a.all(),/delivery hasn’t been confirmed/)}],
 ['sounds good',['sounds good'],a=>{eq(a.cmaPosts.length,1);eq(s(a),null)}],
 ['yeah that sounds good',['yeah that sounds good'],a=>{eq(a.cmaPosts.length,1);eq(s(a),null)}],
 ['echoed confirm',['are the details correct yep'],a=>{eq(a.cmaPosts.length,1)}],
 ['correct name then yes',['Change name to QA Alice','yes'],a=>{eq(a.cmaPosts.length,1);eq(a.cmaPosts[0].name,'QA Alice')}],
 ['mispronounced name correction',['Tess Tester not QA Tester','yes'],a=>{eq(a.cmaPosts.length,1);eq(a.cmaPosts[0].name,'Tess Tester')}],
 ['invalid revised email',['Actually email me at fake@example.invalid'],a=>{eq(a.cmaPosts.length,0);eq(s(a),'cmaEmail');assert.ok(!a.snap().cma.email)}],
 ['confirmation question',['Okay what happens next?'],a=>{eq(a.cmaPosts.length,0);eq(s(a),'cmaReview')}],
 ['correct fact then yes',['Actually there are 5 bedrooms','yes'],a=>{eq(a.cmaPosts.length,1);match(a.cmaPosts[0].improvements,/Bedrooms: 5/)}],
 ['duplicate repeat confirm',['yes','yes','no just send the email for me'],a=>{eq(a.cmaPosts.filter(p=>!p.agentReview).length,1);eq(a.cmaPosts.filter(p=>p.agentReview===true).length,1);match(a.all(),/delivery hasn’t been confirmed/)}]
])add('CMA review',name,turns,'correct review, explicit confirmation only; mock receipt or error',async a=>{a.seed(review);for(const t of turns)await a.ask(t,M('Here is how the report review works.'));fn(a);noPrivate(a)});
 // 12 seller educational and tone turns. Mock model response is not judged; routing/privacy and no private action are real checks.
for(const [name,prior,t,reply] of [
 ['skeptical about inflated CMA',{},'Another agent says it is worth much more. Why should I trust your CMA?','Compare recent closed sales and their similarity; don’t assume a higher number is better.'],
 ['appraisal meaning',{},'What does an appraisal mean when I sell?','An appraisal is an independent opinion of value.'],
 ['inspection terms',{},'Buyer wants an inspection. Can they just cancel?','Check the signed contract and contingencies with your agent.'],
 ['seller closing costs',{},'So what do I have to pay to sell my house?','Compare estimated costs and net proceeds.'],
 ['signed listing no showings',{},'My house is listed and has no showings. My agent isn’t doing much.','Discuss listing performance with your current agent.'],
 ['active listing price',{},'My home is listed and I think the price is wrong.','Ask your existing agent to review pricing and marketing.'],
 ['FSBO curiosity',{},'Why shouldn’t I just sell it myself?','Compare time, risk, likely net and marketing.'],
 ['not planning selling',{},'I am not planning to sell, just wanted more information.','No pressure; you can ask questions.'],
 ['humor not consent',{},'Tell me a dad joke before I sell this thing','Why did the roof go to school? To get a little higher.'],
 ['education interruption during detail',{...completed,stage:'details',detailKey:'bedsBaths',facts:{}},'What happens after I accept an offer?','Escrow opens according to the signed agreement.'],
 ['question whether data stored during contact',{...systems,stage:'cmaEmail',cma:{name:'',email:'',requestId:'q'}},'Do you sell my personal information?','Only provide an email if you request a report.'],
 ['question name required during intake',{...systems,stage:'cmaName',cma:{name:'',email:EMAIL,requestId:'q'}},'Why do you need my name?','A name helps label your report.']
])add('education and tone',name,[t],'no valuation, no submitted CMA, no private data in generic model; real route output not model accuracy',async a=>{a.seed(prior);const out=await a.ask(t,M(reply));assert.ok(out.length>0);eq(a.cmaPosts.length,0);eq(a.rpr.length,0);assert.ok(!['address','cmaAddress'].includes(s(a)));noPrivate(a)});
 // 8 seller→buyer→seller interruption/resume
for(const [name,pivot,ret,kind] of [
 ['confirmed seller details','actually I would like to look at homes in Gilbert','go back to the value of my home','confirmed'],
 ['echo yes and buyer','Is that correct? That’s correct, yes, but now I want to look at homes in Gilbert','let’s go back to the valuation of my home','pendingYes'],
 ['negate then buyer','no but now I want to look at homes in Gilbert','What is my home worth?','pendingNo'],
 ['ambiguous then buyer','actually now I want to look at homes in Gilbert','let’s go back to the home valuation of my house','pendingAmbiguous'],
 ['paused property after detail','actually I want to buy a home first','I gave you the address earlier','confirmed'],
 ['explicit resume request','now I’m looking at homes in Gilbert','what about the value of my current home','confirmed'],
 ['buyer mortgage detour','actually I want to buy around Gilbert Arizona','Okay cool, let’s go back to the valuation of my house','confirmed'],
 ['buyer to seller same new goal','actually I want to look for houses around Chandler','I gave it to you earlier','confirmed']
])add('seller continuity',name,[pivot,ret],'only confirmed address persists; ambiguous candidate reconfirmed',async a=>{await start(a);await a.ask('123 Fictional Sample Drive Chandler AZ');if(kind==='confirmed')await a.ask('yes');await a.ask(pivot,modelBuyer);if(kind==='pendingNo'){eq(address(a),'');await a.ask(ret,modelVal);eq(s(a),'address')}else if(kind==='pendingAmbiguous'){eq(address(a),'');await a.ask(ret);eq(s(a),'addressConfirm');eq(address(a),'')}else{await a.ask(ret);eq(address(a),ADDRESS);eq(s(a),'details')}eq(a.cmaPosts.length,0);noPrivate(a)});
 // 4 mocked valuation/receipt statuses
for(const status of ['success','no_estimate','not_found','timeout'])add('mock valuation status',status,['What is my home worth','123 Fictional Sample Drive Chandler AZ','yes','skip details'],'local lookup request, no email, truthful result',async a=>{a.setStatus(status);await enter(a);await a.ask('skip details');eq(a.rpr.length,1);eq(a.snap().status,status);eq(a.cmaPosts.length,0);if(status==='success'||status==='no_estimate')eq(s(a),status==='success'?'cmaOffer':'address');else assert.ok(['address','retry'].includes(s(a)));noPrivate(a)});
assert.equal(cases.length,100);
for(const [i,x] of cases.entries()){const a=fake();await a.settle();let pass=true,reason='';try{await x.run(a)}catch(e){pass=false;reason=e.message}
 results.push({id:'V9S'+String(i+1).padStart(3,'0'),group:x.group,name:x.name,turns:x.turns,expect:x.expect,pass,reason,observed:{stage:s(a),address:address(a),status:a.snap().status,cmaDisposition:a.snap().cmaDisposition,facts:a.snap().facts,systemAges:a.snap().systemAges,improvements:a.snap().improvements,modelCalls:a.modelCalls.length,rpr:a.rpr.length,cmaPosts:a.cmaPosts.length,dialogue:a.all().slice(-1200)}})}
const counts=Object.fromEntries([...new Set(results.map(x=>x.group))].map(g=>[g,{cases:results.filter(x=>x.group===g).length,pass:results.filter(x=>x.group===g&&x.pass).length,fail:results.filter(x=>x.group===g&&!x.pass).length}]));
console.log(JSON.stringify({total:results.length,pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass).length,counts,results},null,2));
