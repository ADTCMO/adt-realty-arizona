import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const child=readFileSync(new URL('../public/ace-full/ace.js',import.meta.url),'utf8');
const src=child.slice(child.indexOf('// Buyer-controlled, half-duplex'),child.indexOf('function localTestChatText'));
const orb=readFileSync(new URL('../public/ace-full/orb.js',import.meta.url),'utf8');
const statusSrc=orb.slice(orb.indexOf('const ownerVoiceStatus='),orb.indexOf('function monitor(){'));
function speechFake(owner=true){const recs=[],utts=[],timers=new Map(),asks=[],nodes=new Map();let id=0,now=1000;const q=k=>{if(!nodes.has(k))nodes.set(k,{textContent:'',value:'',setAttribute(){}});return nodes.get(k)};
 class Recognition{constructor(){recs.push(this)}start(){this.started=true;this.onstart?.()}abort(){this.aborted=true;this.onend?.()}stop(){this.onend?.()}result(text,final=false){const a=[{transcript:text}];a.isFinal=final;this.onresult?.({results:[a],resultIndex:0})}segments(parts){const results=parts.map(text=>Object.assign([{transcript:text}],{isFinal:true}));this.onresult?.({results,resultIndex:0})}}
 class Utterance{constructor(text){this.text=text;utts.push(this)}}
 let speaking=null;const speechSynthesis={getVoices(){return[{name:'Microsoft David',lang:'en-US',localService:true}]},speak(u){speaking=u;u.onstart?.()},cancel(){const u=speaking;speaking=null;u?.onerror?.({error:'canceled'})}};
 const c={q,document:{hidden:false,body:{classList:{add(){}}}},globalThis:null,window:null,navigator:{},speechSynthesis,SpeechSynthesisUtterance:Utterance,SpeechRecognition:Recognition,unifiedMode:owner,busy:false,widgetMode:true,dialogue:[{role:'user'}],sellerLookup:{stage:null},state:{},ask:t=>asks.push(t),say(){},scrollLatest(){},stopDictation(){},URL,Date:class extends Date{static now(){return now}},console,setTimeout(fn,ms){timers.set(++id,{fn,ms,due:now+ms});return id},clearTimeout(n){timers.delete(n)}};c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(src+'\n'+statusSrc,c);const run=s=>vm.runInContext(s,c);const tick=ms=>{for(const [k,t] of [...timers])if(t.ms===ms){timers.delete(k);t.fn()}};const advance=ms=>{const until=now+ms;for(let i=0;i<1000;i++){const next=[...timers].filter(([,t])=>t.due<=until).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;const [k,t]=next;now=t.due;timers.delete(k);t.fn()}now=until};return{c,run,tick,advance,q,recs,utts,asks,timers}}



import {fake,ready,key,origin} from './mike-buyer-harness.mjs';
const incidents=[
 "oh shit I spilled my coffee","oops I just spilled my coffee","hang on I dropped my phone","hold on my phone is ringing","oh my dog is barking","wait somebody's at the door","sorry I need to answer the door","one second my doorbell rang","oh crap I spilled water","sorry I just sneezed","hang on I need to take this call","hold on someone's calling me","sorry I need a tissue","oops I dropped my keys","hang on my dog needs to go out","give me a second I spilled my drink","oh no my coffee went everywhere","sorry my phone just rang","wait my kids need me","hang on I have to grab my charger"
];
const get=(a,e)=>JSON.parse(vm.runInContext('JSON.stringify('+e+')',a.c));
const contexts=[
 ['seller address confirmation',"sellerLookup.stage='addressConfirm';sellerLookup.known=true;sellerLookup.pendingAddress='123 Fictional Sample Drive Chandler Arizona'"],
 ['price confirmation',"state.paymentPlan={active:true,next:'priceConfirm',priceCandidate:550000}"],
 ['similar listing confirmation',"ownerShowingActive=true;ownerShowingNear=true"],
 ['seller address',"sellerLookup.stage='address';sellerLookup.known=true;sellerLookup.brainGoal='seller'"],
 ['seller property',"sellerLookup.stage='details';sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.address='123 Fictional Sample Drive Chandler Arizona';sellerLookup.facts={beds:'5'};sellerLookup.detailKey='baths'"],
 ['CMA name',"sellerLookup.stage='cmaName';sellerLookup.known=true;sellerLookup.cma={email:'nigeltest@example.invalid'}"],
 ['CMA review',"sellerLookup.stage='cmaReview';sellerLookup.known=true;sellerLookup.cma={email:'nigeltest@example.invalid',name:'QA Test',requestId:'test-uuid'}"],
 ['buyer search',"buyerProfile.preferences={city:'Gilbert',max:600000,beds:4,pool:'private'};state.idxPendingSearch={...buyerProfile.preferences};unifiedConversation={goal:'buyer',pending:'search'}"],
 ['mortgage rate',"state.paymentPlan={active:true,price:580000,downPct:10,next:'rate'}"],
 ['showing name',"ownerShowingActive=true;ownerShowingOpened=true;ownerShowingDraft={stage:'name',date:'2027-01-08',time:'13:00',contact:'email'}"],
 ['showing review',"ownerShowingActive=true;ownerShowingOpened=true;ownerShowingDraft={stage:'review',date:'2027-01-08',time:'13:00',contact:'email',name:'QA Buyer',representation:'unrepresented'}"]
];
const snap=a=>get(a,'({prefs:buyerProfile.preferences,seller:{stage:sellerLookup.stage,address:sellerLookup.address,facts:sellerLookup.facts,cma:sellerLookup.cma},payment:state.paymentPlan,showing:ownerShowingDraft,pending:state.idxPendingSearch,goal:unifiedConversation.goal})');
const rows=[];
for(const [label,setup] of contexts)for(const incident of incidents){
 const a=fake();await ready();vm.runInContext(setup,a.c);
 const before=snap(a),count=a.models.length;let err='';
 try{
  const reply=await a.ask(incident);
  assert.match(reply,/Take your time/);
  assert.deepEqual(snap(a),before,'private state changed');
  assert.equal(a.models.length,count,'incidental words sent to generic model');
  assert.equal(a.submitted,0);
  const back=await a.ask('okay I’m back');
  assert.match(back,/Welcome back/);assert.deepEqual(snap(a),before);
  assert.equal(a.models.length,count);
  assert.equal(a.submitted,0);
  if(/review|confirmation/.test(label)){
   const result=await a.ask('yeah');
   assert.match(result,/review|confirm|details shown here correct|one you meant/i);
   assert.equal(a.submitted,0);
   assert.equal(a.models.length,count);
  }
 }catch(e){err=e.message}
 rows.push({label,incident,pass:!err,error:err});
}
// Vary the real recognizer event timing; a short exclamation alone must
// not dispatch when the person is still speaking or recognition restarts.
for(const first of ['oh shit','oops','oh crap','oh no'])for(const gap of [1200,2400,3800,4800])for(const restart of [false,true]){
 const f=speechFake();let err='';
 try{
  f.run('routeSpokenBudget=()=>false;startHandsFree()');let r=f.recs.at(-1);
  r.onspeechstart();r.result(first,true);r.onspeechend();
  if(restart){f.advance(100);r.onend();f.advance(gap-100);r=f.recs.at(-1);}else f.advance(gap);
  assert.equal(f.asks.length,0,'exclamation sent before rest of sentence');
  r.onspeechstart();r.segments(restart?['I spilled my coffee']:[first,'I spilled my coffee']);r.onspeechend();f.advance(5000);
  assert.equal(f.asks.length,1);assert.match(f.asks[0],/spilled my coffee/i);
  const a=fake();await ready();const reply=await a.ask(f.asks[0]);assert.match(reply,/Take your time/);assert.equal(a.models.length,0);
 }catch(e){err=e.message}
 rows.push({label:'timed speech',incident:first+' '+gap+' '+restart,pass:!err,error:err});
}
for(const phrase of ['Is there a coffee shop near this house?','My dog is barking; do HOAs restrict pets?','I spilled my coffee but show me homes in Gilbert','I dropped my phone so can you text me the listing?','Can you find a home with a dog door?','My phone number is 202-555-0100','Do I have to allow buyers when the doorbell rings?','My dog needs a fenced yard','no cancel that showing','I just spilled coffee in the house I am selling; does that stain need to be disclosed?']){
 const a=fake();await ready();let err='';
 try{assert.equal(get(a,'ownerIncidentalKind('+JSON.stringify(phrase)+')'),'','legitimate real-estate intent was swallowed')}catch(e){err=e.message}
 rows.push({label:'non-incidental guard',incident:phrase,pass:!err,error:err});
}
const failed=rows.filter(r=>!r.pass);
console.log(JSON.stringify({total:rows.length,passed:rows.length-failed.length,failed:failed.length,examples:failed.slice(0,5)},null,2));if(failed.length)process.exitCode=1;
