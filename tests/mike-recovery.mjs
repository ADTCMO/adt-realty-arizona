import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const child=readFileSync(new URL('../public/ace-full/ace.js',import.meta.url),'utf8');
const src=child.slice(child.indexOf('// Buyer-controlled, half-duplex'),child.indexOf('function localTestChatText'));
const orb=readFileSync(new URL('../public/ace-full/orb.js',import.meta.url),'utf8');
const statusSrc=orb.slice(orb.indexOf('const ownerVoiceStatus='),orb.indexOf('function monitor(){'));
function speechFake(owner=true){const recs=[],utts=[],timers=new Map(),asks=[],replies=[],nodes=new Map();let id=0,now=1000;const q=k=>{if(!nodes.has(k))nodes.set(k,{textContent:'',value:'',setAttribute(){}});return nodes.get(k)};
 class Recognition{constructor(){recs.push(this)}start(){this.started=true;this.onstart?.()}abort(){this.aborted=true;this.onend?.()}stop(){this.onend?.()}result(text,final=false,confidence){const a=[{transcript:text,confidence}];a.isFinal=final;this.onresult?.({results:[a],resultIndex:0})}segments(parts){const results=parts.map(text=>Object.assign([{transcript:text}],{isFinal:true}));this.onresult?.({results,resultIndex:0})}}
 class Utterance{constructor(text){this.text=text;utts.push(this)}}
 let speaking=null;const speechSynthesis={getVoices(){return[{name:'Microsoft David',lang:'en-US',localService:true}]},speak(u){speaking=u;u.onstart?.()},cancel(){const u=speaking;speaking=null;u?.onerror?.({error:'canceled'})}};
 const c={q,document:{hidden:false,body:{classList:{add(){}}}},globalThis:null,window:null,navigator:{},speechSynthesis,SpeechSynthesisUtterance:Utterance,SpeechRecognition:Recognition,unifiedMode:owner,busy:false,widgetMode:true,dialogue:[{role:'user'}],sellerLookup:{stage:null},state:{},ask:t=>asks.push(t),say(t){replies.push(t)},scrollLatest(){},stopDictation(){},URL,Date:class extends Date{static now(){return now}},console,setTimeout(fn,ms){timers.set(++id,{fn,ms,due:now+ms});return id},clearTimeout(n){timers.delete(n)}};c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(src+'\n'+statusSrc,c);const run=s=>vm.runInContext(s,c);const tick=ms=>{for(const [k,t] of [...timers])if(t.ms===ms){timers.delete(k);t.fn()}};const advance=ms=>{const until=now+ms;for(let i=0;i<1000;i++){const next=[...timers].filter(([,t])=>t.due<=until).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;const [k,t]=next;now=t.due;timers.delete(k);t.fn()}now=until};return{c,run,tick,advance,q,recs,utts,asks,replies,timers}}



import {fake,ready,key,origin} from './mike-buyer-harness.mjs';
const get=(a,e)=>JSON.parse(vm.runInContext('JSON.stringify('+e+')',a.c));
const setups=[
 "sellerLookup.stage='address';sellerLookup.known=true;sellerLookup.brainGoal='seller'",
 "sellerLookup.stage='addressConfirm';sellerLookup.known=true;sellerLookup.pendingAddress='123 Fictional Sample Drive Chandler Arizona'",
 "sellerLookup.stage='cmaName';sellerLookup.known=true;sellerLookup.cma={email:'nigeltest@example.invalid'}",
 "sellerLookup.stage='cmaReview';sellerLookup.known=true;sellerLookup.cma={email:'nigeltest@example.invalid',name:'QA Test',requestId:'test-uuid'}",
 "buyerProfile.preferences={city:'Gilbert',max:600000,beds:4,pool:'private'};state.idxPendingSearch={...buyerProfile.preferences};unifiedConversation={goal:'buyer',pending:'search'}",
 "state.paymentPlan={active:true,price:580000,downPct:10,next:'rate'}",
 "ownerShowingActive=true;ownerShowingOpened=true;ownerShowingDraft={stage:'name',date:'2027-01-08',time:'13:00',contact:'email'}",
 "ownerShowingActive=true;ownerShowingOpened=true;ownerShowingDraft={stage:'review',date:'2027-01-08',time:'13:00',contact:'email',name:'QA Buyer',representation:'unrepresented'}"
];
const snap=a=>get(a,'({prefs:buyerProfile.preferences,seller:{stage:sellerLookup.stage,address:sellerLookup.address,facts:sellerLookup.facts,cma:sellerLookup.cma},payment:state.paymentPlan,showing:ownerShowingDraft,pending:state.idxPendingSearch,goal:unifiedConversation.goal})');
const rows=[];
for(const setup of setups)for(const phrase of ['[unintelligible]','[background noise]','[inaudible]','[speech unclear]','[noise]','you’re repeating yourself','we are going in circles','you keep asking me the same question','we’re caught in a loop','I already answered that question']){
 const a=fake();await ready();vm.runInContext(setup,a.c);const before=snap(a),n=a.models.length;let error='';
 try{const reply=await a.ask(phrase);assert.match(reply,/didn.t understand|caught in a loop/i);assert.deepEqual(snap(a),before);assert.equal(a.models.length,n);assert.equal(a.submitted,0);}catch(e){error=e.message}
 rows.push({group:'typed interruption',phrase,pass:!error,error});
}
for(const setup of setups)for(const prompt of ['What’s the property address?','Would you like me to show you matching homes now?','How much were you thinking of putting down?']){
 const a=fake();await ready();vm.runInContext(setup,a.c);let error='';const before=snap(a);
 try{for(let i=0;i<3;i++)vm.runInContext('sellerTurn("I already said it");sellerReply('+JSON.stringify(prompt)+')',a.c);
 // Extract the last visible bubble by calling directly through the document fake.
 const result=get(a,'q("conversation").children.at(-1).children.at(-1).children[0].textContent');
 assert.match(result,/caught in a loop/i);assert.match(result,/Let me regroup/i);assert.deepEqual(snap(a),before);assert.equal(a.submitted,0);
 }catch(e){error=e.message}rows.push({group:'repeat detector',phrase:prompt,pass:!error,error});
}
for(const text of ['yes','send it','five fifty thousand','123 Fictional Drive','my name is QA Buyer','no','four bedrooms','change my budget'])for(const confidence of [0.1,0.26,0.34,0.85,0,undefined]){
 const f=speechFake();let error='';
 try{f.run('sellerCmaQaEnabled=true;routeSpokenBudget=()=>false;startHandsFree()');const r=f.recs.at(-1);r.onspeechstart();r.result(text,true,confidence);r.onspeechend();f.advance(5500);
 if(confidence>0&&confidence<0.35){assert.equal(f.asks.length,0);assert.match(f.replies.at(-1)||'',/didn.t understand/i)}
 else assert.deepEqual(f.asks,[text]);
 }catch(e){error=e.message}rows.push({group:'recognition confidence',phrase:text+' '+confidence,pass:!error,error});
}
for(const event of ['nomatch','no-speech','silent','recover after repeat']){
 const f=speechFake();let error='';
 try{f.run('sellerCmaQaEnabled=true;routeSpokenBudget=()=>false;startHandsFree()');let r=f.recs.at(-1);
 if(event!=='silent')r.onspeechstart();
 if(event==='nomatch')r.onnomatch?.({});
 else if(event==='recover after repeat'){r.result('maybe',true,0.1);r.onspeechend();f.advance(5500);f.run('listenHandsFree(hfEpoch)');r=f.recs.at(-1);r.onspeechstart();r.result('maybe',true,0.1);r.onspeechend();f.advance(5500);assert.match(f.replies.at(-1)||'',/caught in a loop/i)}
 else r.onerror({error:'no-speech'});
 assert.equal(f.asks.length,0);if(event==='silent')assert.equal(f.replies.length,0);else if(event!=='recover after repeat')assert.match(f.replies.at(-1)||'',/didn.t understand/i);
 }catch(e){error=e.message}rows.push({group:'no-match or noise',phrase:event,pass:!error,error});
}
// After a bad recognition, the next clear reply is not discarded. A third
// successive unsuccessful attempt pauses the mic rather than causing a loop.
for (const label of ['recovery','three-strikes','restart-low']) {
 const f=speechFake();let error='';
 try {
  f.run('sellerCmaQaEnabled=true;routeSpokenBudget=()=>false;startHandsFree()');
  let r=f.recs.at(-1);
  if(label==='restart-low'){r.onspeechstart();r.result('five',true,0.2);r.onspeechend();f.advance(100);r.onend();f.advance(500);r=f.recs.at(-1);r.onspeechstart();r.result('hundred thousand',true,0.8);r.onspeechend();f.advance(5500);assert.equal(f.asks.length,0);assert.match(f.replies.at(-1),/didn.t understand/);}
  else {
   r.onspeechstart();r.result('yeah',true,0.2);r.onspeechend();f.advance(5500);assert.equal(f.asks.length,0);
   f.run('listenHandsFree(hfEpoch)');r=f.recs.at(-1);
   if(label==='recovery'){r.onspeechstart();r.result('four bedrooms',true,0.95);r.onspeechend();f.advance(5500);assert.deepEqual(f.asks,['four bedrooms']);}
   else{for(let i=0;i<2;i++){r.onspeechstart();r.onnomatch({});if(i===0){f.run('listenHandsFree(hfEpoch)');r=f.recs.at(-1);}}assert.equal(f.run('handsFree'),false);assert.match(f.q('voiceStatus').textContent,/Voice paused/);assert.equal(f.asks.length,0);}
  }
 }catch(e){error=e.message}
 rows.push({group:'recovery holdout',phrase:label,pass:!error,error});
}
const failed=rows.filter(r=>!r.pass);console.log(JSON.stringify({total:rows.length,passed:rows.length-failed.length,failed:failed.length,examples:failed.slice(0,5)},null,2));if(failed.length)process.exitCode=1;
