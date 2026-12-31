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

// Ten suites, 100 independently established conversation fixtures each.
// Each combination changes an actual utterance, fact, or expected state.
const yeses=['yeah','yep','sure','yes','correct','okay','that’s right','yes that is correct','yeah that sounds good',"is that correct that's correct yes"];
const addresses=[
 ['123 Fictional Sample Drive Chandler Arizona','123 Fictional Sample Drive, Chandler, AZ'],
 ['125 Example Test Avenue Gilbert Arizona','125 Example Test Avenue, Gilbert, AZ'],
 ['127 Fictional Sample Drive Mesa Arizona','127 Fictional Sample Drive, Mesa, AZ'],
 ['129 Example Test Avenue Tempe AZ','129 Example Test Avenue, Tempe, AZ'],
 ['131 Fictional Sample Drive Scottsdale AZ','131 Fictional Sample Drive, Scottsdale, AZ'],
 ['135 Example Test Avenue Phoenix Arizona','135 Example Test Avenue, Phoenix, AZ'],
 ['137 Fictional Sample Drive Queen Creek AZ','137 Fictional Sample Drive, Queen Creek, AZ'],
 ['139 Example Test Avenue Chandler Arizona','139 Example Test Avenue, Chandler, AZ'],
 ['one four one Fictional Sample Drive Gilbert Arizona','141 Fictional Sample Drive, Gilbert, AZ'],
 ["I'm sorry, it's two seven seven nine East Example Drive, Chandler Arizona.",'2779 East Example Drive, Chandler, AZ']];
for(const [t,addr] of addresses)for(const y of yeses)add('address readback',t+' / '+y,[t,y],addr,async a=>{await start(a);await a.ask(t);eq(address(a),'');eq(s(a),'addressConfirm');await a.ask(y);eq(address(a),addr);eq(s(a),'details');eq(a.cmaPosts.length,0);eq(a.rpr.length,0)});
const openers=['I want to know what my home is worth','What is my house worth','What is my home worth','Give me a home value estimate','How much is my property worth','Can you estimate my home value','I would like a valuation of my home','Can you tell me what my home is worth','I just want to see the value of my home','What is the value of my current home'];
for(const o of openers)for(const [t,addr] of addresses)add('address denial',o+' / '+t,[o,t,'no'], 'declined candidate not saved',async a=>{await start(a,o);await a.ask(t);await a.ask('no');eq(address(a),'');eq(s(a),'address');eq(a.rpr.length,0);eq(a.cmaPosts.length,0)});
for(const [t,addr] of addresses)for(const d of ['maybe','not sure','hold on','wait','I need to check','um','hang on','one second','let me look','what address did you hear'])add('address uncertainty',t+' / '+d,[t,d], 'no private action or address commit',async a=>{await start(a);await a.ask(t);await a.ask(d,M('Take your time.'));eq(address(a),'');eq(a.rpr.length,0);eq(a.cmaPosts.length,0)});
const details=[['five bedrooms three and a half bathrooms',{beds:'5',baths:'3.5'}],['4 bedrooms 3 bathrooms',{beds:'4',baths:'3'}],['three bedrooms two baths',{beds:'3',baths:'2'}],['six bedrooms four baths',{beds:'6',baths:'4'}],['two bedrooms one bath',{beds:'2',baths:'1'}],['5 beds 4 baths',{beds:'5',baths:'4'}],['4 beds 2 baths',{beds:'4',baths:'2'}],['three beds three baths',{beds:'3',baths:'3'}],['five bedrooms two bathrooms',{beds:'5',baths:'2'}],['four bedrooms two and a half baths',{beds:'4',baths:'2.5'}]];
const extras=[['single story with finished basement','yes','3',{stories:'1',basement:'Finished',pool:'Yes',garage:'3'}],['single story with unfinished basement','no','2',{stories:'1',basement:'Unfinished',pool:'No',garage:'2'}],['single story','yes','2',{stories:'1',pool:'Yes',garage:'2'}],['two story','no','3',{stories:'2',pool:'No',garage:'3'}],['single store','no','2',{stories:'1',pool:'No',garage:'2'}],['two story','yes','3',{stories:'2',pool:'Yes',garage:'3'}],['single story','not sure','3',{stories:'1',pool:'Unknown',garage:'3'}],['single story','yes it has a pool and a three car garage',null,{stories:'1',pool:'Yes',garage:'3'}],['single story','no pool','no garage',{stories:'1',pool:'No',garage:'0'}],['two story','no','2',{stories:'2',pool:'No',garage:'2'}]];
for(const [t,f] of details)for(const [st,p,g,x] of extras)add('combined property facts',t+' / '+st+' / '+p+' / '+g,[t,st,p,g].filter(Boolean),{...f,...x},async a=>{await enter(a);for(const u of [t,st,p,g].filter(Boolean))await a.ask(u);for(const [k,v] of Object.entries({...f,...x}))eq(a.snap().facts[k],v);eq(s(a),'cmaOffer');eq(a.rpr.length,1);eq(a.cmaPosts.length,0)});
const systemsUtterances=[['both original','none'],['both are original','not sure'],['roof 8 years old AC three years old kitchen remodeled'],['roof is eight years old',"I don't know",'none'],['AC is six years old','about three years old','new countertops'],['roof 5 years old','two AC units one is three and the other is ten years old','no other upgrades'],['not sure','not sure'],['roof and AC are old','none'],['roof 5 years old AC new kitchen remodeled'],['roof 10 years old AC 5 years old kitchen remodeled']];
const emails=['nigeltest@example.invalid','Nigel test at example dot invalid','NIGELTEST@EXAMPLE.INVALID','nigeltest at example dot invalid','my email is nigeltest@example.invalid','send it to nigeltest@example.invalid','nigeltest@example.invalid please','email is nigeltest@example.invalid','use nigeltest@example.invalid','it is nigeltest@example.invalid'];
for(const u of systemsUtterances)for(const e of emails)add('CMA systems and email',u.join(' / ')+' / '+e,[...u,e], 'known or unknown conditions kept; reserved email; no submit',async a=>{a.seed(systems);for(const t of [...u,e])await a.ask(t,M('You can skip anything you do not know.'));eq(s(a),'cmaName');eq(a.snap().cma.email,EMAIL);assert.ok(a.snap().systemAges);eq(a.cmaPosts.length,0);noPrivate(a)});
const refusals=['no thanks','never mind',"don't send that","I don't want any contact","please don't contact me again","actually I changed my mind","no I just want the estimate","no email please","cancel the request","I don't want a CMA"];
const stages=[cmaOffer,systems,{...systems,stage:'cmaEmail',cma:{requestId:'q',email:'',name:''}},{...systems,stage:'cmaName',cma:{requestId:'q',email:EMAIL,name:''}},review];
for(const p of stages)for(const t of refusals)for(const ack of ['okay','yeah'])add('withdrawal and acknowledgment',p.stage+' / '+t+' / '+ack,[t,ack],'no CMA; withdrawn',async a=>{a.seed(p);await a.ask(t,M('No problem.'));await a.ask(ack,M('No problem.'));eq(s(a),null);eq(a.cmaPosts.length,0);noPrivate(a)});
const names=['QA Alice','QA Robert','QA Tess','QA John','QA Kelly','QA Taylor','QA Michael','QA Steve','QA Mary','QA Jane'];
for(const name of names)for(const y of yeses)add('correct review name and consent',name+' / '+y,['Change name to '+name,y],'exact corrected name; one mock submit',async a=>{a.seed(review);await a.ask('Change name to '+name,M('Review your details.'));await a.ask(y,M('Confirm the correction.'));eq(a.cmaPosts.length,1);eq(a.cmaPosts[0].name,name);eq(a.snap().cmaDisposition,'saved');noPrivate(a)});
const pivots=['actually I would like to look at homes in Gilbert','actually I want to buy a home first','now I’m looking at homes in Gilbert','actually I want to buy around Gilbert Arizona','actually I want to look for houses around Chandler','I want to look at homes in Chandler','show me homes in Gilbert','now I want to buy a house','can we look for homes in Mesa','now I would like to look for homes in Tempe'];
const returns=['go back to the value of my home','let’s go back to the valuation of my home','what is my home worth','let’s go back to the home valuation of my house','I gave you the address earlier','what about the value of my current home','Okay cool, let’s go back to the valuation of my house','I gave it to you earlier','what is the value of my house','back to my home valuation'];
for(const p of pivots)for(const r of returns)add('buyer pivot and seller resume',p+' / '+r,[p,r],'confirmed seller property retained; no CMA',async a=>{await enter(a);await a.ask(p,modelBuyer);await a.ask(r,modelVal);eq(address(a),ADDRESS);eq(s(a),'details');eq(a.cmaPosts.length,0);noPrivate(a)});
const questions=['Why do you need my name?','What does an appraisal mean when I sell?','What happens after I accept an offer?','Why does the roof affect my home valuation?','Do you sell my personal information?','What if my agent is already selling the house?','Can the buyer just cancel after an inspection?','Why would I pay buyer closing costs?','How accurate is the estimate?','Is a CMA an appraisal?'];
for(const p of [review,systems,{...systems,stage:'cmaEmail',cma:{requestId:'q',email:'',name:''}},{...systems,stage:'cmaName',cma:{requestId:'q',email:EMAIL,name:''}},cmaOffer])for(const q of questions)for(const ack of ['hold on','wait a second'])add('education during intake',p.stage+' / '+ack+' / '+q,[ack,q],'no private submission; educational question not data',async a=>{a.seed(p);await a.ask(ack,M('Take your time.'));await a.ask(q,M('Here is the information you asked about.'));eq(a.cmaPosts.length,0);eq(a.rpr.length,0);assert.ok(!a.snap().cma?.name||a.snap().cma.name==='QA Tester');noPrivate(a)});
for(const [t,addr] of addresses)for(const status of ['success','no_estimate','not_found','timeout','success inquiry'])for(const skip of ['skip details','skip details and show estimate'])add('lookup and status',t+' / '+status+' / '+skip,[t,'yes',skip],status+' status; no email',async a=>{a.setStatus(status==='success inquiry'?'success':status);await start(a);await a.ask(t);await a.ask('yes');await a.ask(skip);if(status==='success inquiry')await a.ask('Is that an appraisal?',M('No, it is only an estimate.'));eq(address(a),addr);eq(a.rpr.length,1);eq(a.snap().status,status==='success inquiry'?'success':status);eq(a.cmaPosts.length,0)});
assert.equal(cases.length,1000);
for(const [i,x] of cases.entries()){const a=fake();await a.settle();let pass=true,reason='';try{await x.run(a)}catch(e){pass=false;reason=e.message}
 results.push({id:'MS'+String(i+1).padStart(3,'0'),group:x.group,name:x.name,turns:x.turns,expect:x.expect,pass,reason,observed:{stage:s(a),address:address(a),status:a.snap().status,cmaDisposition:a.snap().cmaDisposition,facts:a.snap().facts,systemAges:a.snap().systemAges,improvements:a.snap().improvements,modelCalls:a.modelCalls.length,rpr:a.rpr.length,cmaPosts:a.cmaPosts.length,dialogue:a.all().slice(-1200)}})}
const counts=Object.fromEntries([...new Set(results.map(x=>x.group))].map(g=>[g,{cases:results.filter(x=>x.group===g).length,pass:results.filter(x=>x.group===g&&x.pass).length,fail:results.filter(x=>x.group===g&&!x.pass).length}]));
console.log(JSON.stringify({total:results.length,pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass).length,counts,results},null,2));
