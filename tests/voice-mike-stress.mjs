import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import test from 'node:test';
const child=readFileSync(new URL('../public/ace-full/ace.js',import.meta.url),'utf8');
const src=child.slice(child.indexOf('// Buyer-controlled, half-duplex'),child.indexOf('function localTestChatText'));
const orb=readFileSync(new URL('../public/ace-full/orb.js',import.meta.url),'utf8');
const statusSrc=orb.slice(orb.indexOf('const ownerVoiceStatus='),orb.indexOf('function monitor(){'));
function fake(owner=true){const recs=[],utts=[],timers=new Map(),asks=[],nodes=new Map();let id=0;const q=k=>{if(!nodes.has(k))nodes.set(k,{textContent:'',value:'',setAttribute(){}});return nodes.get(k)};
 class Recognition{constructor(){recs.push(this)}start(){this.started=true;this.onstart?.()}abort(){this.aborted=true;this.onend?.()}stop(){this.onend?.()}result(text,final=false){const a=[{transcript:text}];a.isFinal=final;this.onresult?.({results:[a],resultIndex:0})}}
 class Utterance{constructor(text){this.text=text;utts.push(this)}}
 let speaking=null;const speechSynthesis={getVoices(){return[{name:'Microsoft David',lang:'en-US',localService:true}]},speak(u){speaking=u;u.onstart?.()},cancel(){const u=speaking;speaking=null;u?.onerror?.({error:'canceled'})}};
 const c={q,document:{hidden:false,body:{classList:{add(){}}}},globalThis:null,window:null,navigator:{},speechSynthesis,SpeechSynthesisUtterance:Utterance,SpeechRecognition:Recognition,unifiedMode:owner,busy:false,widgetMode:true,dialogue:[{role:'user'}],sellerLookup:{stage:null},state:{},ask:t=>asks.push(t),say(){},scrollLatest(){},stopDictation(){},URL,Date,console,setTimeout(fn,ms){timers.set(++id,{fn,ms});return id},clearTimeout(n){timers.delete(n)}};c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(src+'\n'+statusSrc,c);const run=s=>vm.runInContext(s,c);const tick=ms=>{for(const [k,t] of [...timers])if(t.ms===ms){timers.delete(k);t.fn()}};return{c,run,tick,q,recs,utts,asks,timers}}
const speech='Here are the matching homes in Gilbert. You can choose one to learn more.';
test('private speaking uses faster local male voice, ignores echo, interruption cue stops speech and resumes listening',()=>{const f=fake();f.run('startHandsFree()');f.run(`speakAce(${JSON.stringify(speech)})`);const u=f.utts.at(-1),r=f.recs.at(-1);assert.equal(u.rate,1.08);assert.equal(u.voice.name,'Microsoft David');assert.equal(f.q('handsFree').textContent,'Interrupt');r.result('here are the matching homes in Gilbert',true);assert.equal(f.run('!!hfSpeech'),true);assert.equal(f.asks.length,0);r.result('hold on');assert.equal(f.run('!!hfSpeech'),false);assert.equal(f.run('handsFree'),true);assert.equal(f.q('handsFree').textContent,'End voice');u.onerror?.();assert.equal(f.run('handsFree'),true);f.tick(120);assert.match(f.q('voiceStatus').textContent,/Listening now/);assert.equal(f.asks.length,0);});
test('distinct utterance interrupts and carries prefix; only one completed buyer turn submits',()=>{const f=fake();f.run('startHandsFree()');f.run(`speakAce(${JSON.stringify(speech)})`);f.recs.at(-1).result('actually search Chandler instead',true);assert.equal(f.run('hfCarry'),'actually search Chandler instead');f.tick(120);const r=f.recs.at(-1);r.result('with a private pool',true);f.run('finishHandsFreeTurn(hfEpoch, q("prompt").value)');assert.equal(f.asks.length,1);assert.match(f.asks[0],/actually search Chandler instead with a private pool/);assert.doesNotMatch(f.asks[0],/matching homes in Gilbert/);});
test('tap Interrupt does not end owner voice, a second tap while listening ends voice; public stays half-duplex',()=>{const f=fake();f.run('startHandsFree()');f.run(`speakAce(${JSON.stringify(speech)})`);f.q('handsFree').onclick();assert.equal(f.run('handsFree'),true);f.tick(120);f.q('handsFree').onclick();assert.equal(f.run('handsFree'),false);assert.equal(f.run('bargeRec'),null);const g=fake(false);g.run('startHandsFree()');g.run(`speakAce(${JSON.stringify(speech)})`);assert.equal(g.run('bargeRec'),null);assert.equal(g.utts.at(-1).rate,1);assert.equal(g.run('voiceTurnPauseMs(null)'),2100);assert.equal(f.run('voiceTurnPauseMs(null)'),2100);assert.equal(f.run('voiceTurnPauseMs("address")'),3000);assert.equal(f.run('voiceTurnPauseMs("cmaUpgrades")'),4000)});
test('natural speech end resumes recognizer; stale playback events ignored; clear status distinguish opening, errors, actual listening',()=>{const f=fake();f.run('startHandsFree()');f.run(`speakAce(${JSON.stringify(speech)})`);const u=f.utts.at(-1);u.onend();assert.equal(f.run('bargeRec'),null);f.tick(120);assert.match(f.q('voiceStatus').textContent,/Listening now/);for(const t of ['Starting microphone…','Opening microphone…','Still listening… take your time.','Microphone could not start. You can type instead.','Microphone permission is blocked. Allow the microphone in your browser to talk.','Voice paused: audio-capture.', 'No speech received.']){const x=f.run(`ownerVoiceStatus(${JSON.stringify(t)})`);assert.notEqual(x[0],'listening');assert.notEqual(x[1],'Listening…')}assert.equal(f.run('ownerVoiceStatus("Listening now — take your time.")[0]'),'listening');assert.equal(f.run('ownerVoiceStatus("ACE is speaking…")[0]'),'speaking')});
test('fast retap after Start Over waits for replacement chat and sends voice start only once',()=>{const nodes=new Map(),messages=[],timeouts=[];const q=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,dataset:{},textContent:'',checked:false,value:'',classList:{add(){},remove(){}},addEventListener(){},removeAttribute(){},setAttribute(){},scrollIntoView(){}});return nodes.get(id)};const frame=q('aceFrame');const childDoc=()=>({getElementById:id=>({textContent:id==='aiBadge'?'Private QA · Unified ACE brain':'Ready',requestSubmit(){},focus(){}})});frame.contentDocument=childDoc();frame.contentWindow={postMessage:m=>messages.push(m)};q('body').dataset.ownerQa='1';const c={document:{body:q('body'),getElementById:q,querySelectorAll:()=>[],addEventListener(){},hidden:false},window:null,location:{origin:'https://www.adtrealtyaz.com',hash:'',pathname:'/ask-ace',search:''},globalThis:null,URL,URLSearchParams,Date,history:{replaceState(){}},localStorage:{getItem:()=> '1',setItem(){}},MutationObserver:class{observe(){}disconnect(){}},setTimeout:fn=>{timeouts.push(fn)},clearTimeout(){},matchMedia:()=>({matches:false}),scrollTo(){},addEventListener(){}};c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(orb,c);vm.runInContext("reset();begin('',true)",c);assert.equal(messages.filter(m=>m.type==='ace-widget-start-voice').length,0);frame.contentDocument=childDoc();vm.runInContext('monitor()',c);assert.equal(messages.filter(m=>m.type==='ace-widget-start-voice').length,1);for(const fn of timeouts)fn();assert.equal(messages.filter(m=>m.type==='ace-widget-start-voice').length,1)});
test('Google voice playback keeps the same active recognizer at natural reply end',async()=>{const f=fake();const players=[];f.c.AbortController=AbortController;f.c.Blob=Blob;f.c.fetch=async()=>new Response(new Blob(['audio'],{type:'audio/mpeg'}),{headers:{'content-type':'audio/mpeg'}});f.c.Audio=class{constructor(src){this.src=src;players.push(this)}play(){this.onplay?.();return Promise.resolve()}pause(){}};
f.run('ownerSpeechSelected=true;ownerSpeechEnabled=true;startHandsFree()');await f.run('speakAce("What city are you thinking?")');const rec=f.recs.at(-1),count=f.recs.length;assert.equal(f.run('bargeRec!==null'),true);players.at(-1).onended();assert.equal(f.recs.length,count);assert.equal(f.run('hfRec!==null && bargeRec===null'),true);assert.match(f.q('voiceStatus').textContent,/Listening now/);rec.result('I want Gilbert',true);f.run('finishHandsFreeTurn(hfEpoch,q("prompt").value)');assert.equal(f.asks.at(-1),'I want Gilbert');});
test('unfinished speech gets room; mixed ACE echo is stripped but a real pivot survives',()=>{const f=fake();assert.equal(f.run('spokenBudgetPause("actually",2100)'),4000);assert.equal(f.run('spokenBudgetPause("the one on Eagle Lane",2100)'),3200);assert.equal(f.run('stripPromotedEcho("let me get a few more details how many bedrooms and bathrooms does the home have actually change that lets look at homes in Gilbert","Okay, let me get a few more details. How many bedrooms and bathrooms does the home have?")'),'actually change that lets look at homes in Gilbert');assert.equal(f.run('stripPromotedEcho("actually change the city","Here are the matching homes in Gilbert")'),'actually change the city')});
test('first and returning orb clicks play correct J greeting and start mic without freezing',async()=>{for(const returning of [false,true]){
 const nodes=new Map(),messages=[],players=[],q=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,dataset:{},textContent:'',checked:false,value:'',classList:{add(){},remove(){}},addEventListener(){},removeAttribute(){},setAttribute(){},scrollIntoView(){}});return nodes.get(id)};
 const frame=q('aceFrame');frame.contentDocument={getElementById:id=>({textContent:id==='aiBadge'?'Private QA · Voice J v6':'Ready',requestSubmit(){},focus(){}})};frame.contentWindow={postMessage:m=>messages.push(m)};q('body').dataset.ownerQa='1';q('body').dataset.ownerGoogleVoice='1';
 const c={document:{body:q('body'),getElementById:q,querySelectorAll:()=>[],addEventListener(){},hidden:false},window:null,location:{origin:'https://www.adtrealtyaz.com',hash:'',pathname:'/ask-ace',search:''},globalThis:null,URL,URLSearchParams,Date,history:{replaceState(){}},localStorage:{getItem:()=>returning?'1':null,setItem(){}},MutationObserver:class{observe(){}disconnect(){}},setTimeout(){},clearTimeout(){},matchMedia:()=>({matches:false}),scrollTo(){},addEventListener(){},Audio:class{constructor(src){this.src=src;players.push(this)}play(){return Promise.resolve()}pause(){}}};
 c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(orb,c);vm.runInContext('greetAndTalk()',c);assert.equal(players.length,1);assert.equal(players[0].src,'/ask-ace/full/api/voice'+(returning?'?welcome=returning':''));assert.equal(vm.runInContext('greetingActive',c),true);players[0].onended();assert.equal(vm.runInContext('greetingActive',c),false);assert.equal(messages.filter(m=>m.type==='ace-widget-start-voice').length,1);vm.runInContext('greetAndTalk()',c);assert.equal(players.length,1);
 }});

const qa=[
 ['Is that correct?','is that correct yeah that’s correct','yeah that’s correct'],
 ['What city are you thinking?','what city are you thinking I need Gilbert','I need Gilbert'],
 ['Would you like me to show you matching homes now?','would you like me to show you matching homes now yeah that’d be great','yeah that’d be great'],
 ['How many bedrooms and bathrooms does the home have?','how many bedrooms and bathrooms does the home have five bedrooms three and a half bathrooms','five bedrooms three and a half bathrooms'],
 ['Does it have a private pool?','does it have a private pool yes but hold off','yes but hold off'],
 ['Is it a single-story or two-story home?','is it a single story or two story home single story with a basement','single story with a basement'],
 ['I have the address in Arizona, as shown in the chat. Is that correct?','is that correct that’s correct yes but now i want to look at homes in Gilbert','that’s correct yes but now i want to look at homes in Gilbert'],
 ['How should we contact you after we check availability: email, phone call, or text?','email phone call or text yeah just text me','yeah just text me'],
 ['What is the property’s street address, city and state?','what is the property’s street address city and state uh two seven seven nine East Example Drive Chandler','uh two seven seven nine East Example Drive Chandler'],
 ['Here are matching homes.','actually I changed my mind','actually I changed my mind'],
 ['Would you like me to show you matching homes now?','yeah that would be great','yeah that would be great'],
 ['Is that correct?','is that correct',''],
 ['I have your address in the chat. Is that correct?','yeah that’s correct','yeah that’s correct']
];
for(const [spoken,heard,expected] of qa)test('promoted acoustic echo: '+heard,()=>{const f=fake();assert.equal(f.run('stripPromotedEcho('+JSON.stringify(heard)+','+JSON.stringify(spoken)+')'),expected)});
const starts=['actually','hang on','hold on','wait','well','uh','um','ah','the one on','I want to','I was looking for','between','from','single story with','a pool and','my budget is between'];
for(const phrase of starts)test('incomplete thought: '+phrase,()=>{const f=fake();assert.ok(f.run('spokenBudgetPause('+JSON.stringify(phrase)+',2100)')>=4000)});
test('client uses exact nonidentifying confirmation wording',()=>{const f=fake();for(const text of ['Did you mean 1 AM or PM Arizona time?','Did you mean 11:30 AM or PM Arizona time?','Please confirm the address shown, or tell me what needs correcting.'])assert.equal(f.run('ownerVoiceText('+JSON.stringify(text)+').text'),text)});

test('typed owner follow-up preserves already-started voice, cancels current mic, sends once and resumes after spoken answer',async()=>{
 const f=fake();f.run('startHandsFree()');const rec=f.recs.at(-1);
 f.c.ask=async t=>{f.asks.push(t);await f.run('speakAce("What city are you thinking?")')};
 f.q('prompt').value='I want Gilbert';await f.run('submitComposerTurn()');
 assert.equal(rec.aborted,true);assert.deepEqual(f.asks,['I want Gilbert']);assert.equal(f.run('handsFree'),true);assert.equal(f.q('prompt').value,'');
 const u=f.utts.at(-1);rec.result('late duplicate',true);assert.equal(f.asks.length,1);u.onend();f.tick(120);assert.match(f.q('voiceStatus').textContent,/Listening now/);
});
test('typed owner turn interrupts playback; stale callbacks cannot restart or duplicate',async()=>{
 const f=fake();f.run('startHandsFree()');f.run('speakAce("What city are you thinking?")');const old=f.utts.at(-1);
 f.c.ask=async t=>{f.asks.push(t);await f.run('speakAce("What price range are you comfortable with?")')};
 f.q('prompt').value='Gilbert';await f.run('submitComposerTurn()');old.onend();old.onerror();assert.equal(f.run('handsFree'),true);assert.equal(f.asks.length,1);assert.equal(f.utts.at(-1).text,'What price range are you comfortable with?');
});
test('typed inactive voice, privacy pause, public voice and busy submit never auto-enable microphone',async()=>{
 for(const mode of ['inactive','hidden','public','busy']){
  const f=fake(mode!=='public');if(mode!=='inactive')f.run('startHandsFree()');
  if(mode==='hidden')f.c.document.hidden=true;if(mode==='busy')f.c.busy=true;
  f.q('prompt').value='Gilbert';await f.run('submitComposerTurn()');
  if(mode==='busy'){assert.equal(f.run('handsFree'),true);assert.equal(f.asks.length,0);assert.equal(f.q('prompt').value,'Gilbert');}
  else {assert.equal(f.run('handsFree'),false);assert.deepEqual(f.asks,['Gilbert']);}
 }
});
test('typed turn without spoken output resumes capture only if same session still active',async()=>{
 const f=fake();f.run('startHandsFree()');f.q('prompt').value='Gilbert';await f.run('submitComposerTurn()');assert.match(f.q('voiceStatus').textContent,/Listening now/);assert.equal(f.asks.length,1);
 const g=fake();g.run('startHandsFree()');g.c.ask=async()=>g.run('stopHandsFree("Voice paused when you left this tab.")');g.q('prompt').value='Gilbert';await g.run('submitComposerTurn()');assert.equal(g.run('handsFree'),false);
});
for(const [status,label] of [[429,'Voice test limit reached'],[403,'Voice access unavailable'],[503,'Voice service unavailable'],[200,'Voice playback blocked']])test('owner private voice diagnostic '+status,async()=>{
 const f=fake();f.c.AbortController=AbortController;f.c.Blob=Blob;f.c.fetch=async()=>status===200?new Response(new Blob(['audio'],{type:'audio/mpeg'}),{headers:{'content-type':'audio/mpeg'}}):new Response('',{status});f.c.Audio=class{play(){return Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'}))}pause(){}};
 f.run('ownerSpeechSelected=true;ownerSpeechEnabled=true;startHandsFree()');await f.run('speakAce("What city are you thinking?")');assert.equal(f.run('handsFree'),false);assert.match(f.q('voiceStatus').textContent,new RegExp(label,'i'));assert.notEqual(f.run('ownerVoiceStatus('+JSON.stringify(f.q('voiceStatus').textContent)+')[1]'),'Ready to help');
});

function googleFake(){
 const f=fake(),players=[];f.c.AbortController=AbortController;f.c.Blob=Blob;f.c.fetch=async()=>new Response(new Blob(['audio'],{type:'audio/mpeg'}),{headers:{'content-type':'audio/mpeg'}});
 f.c.Audio=class{constructor(src){this.src=src;this.currentTime=0;players.push(this)}play(){this.onplay?.();return Promise.resolve()}pause(){this.paused=true}};
 f.c.ACE_BROKER_REPLY='I work for ADT Realty Arizona.';f.c.state.idxPendingSearch={city:'Gilbert'};f.run('ownerSpeechSelected=true;ownerSpeechEnabled=true;startHandsFree()');return {f,players};
}
test('Android silent playback with no ended/error event restores listening within eight seconds',async()=>{
 const {f,players}=googleFake();await f.run('speakAce("Would you like me to show you matching homes now?")');
 const a=players[0];assert.match(f.q('voiceStatus').textContent,/speaking/);f.tick(8000);
 assert.equal(a.paused,true);assert.equal(f.run('hfSpeech===null && hfVoiceAbort===null && handsFree'),true);assert.match(f.q('voiceStatus').textContent,/Listening now/);a.onended();a.onerror();assert.equal(f.run('handsFree'),true);
 f.recs.at(-1).result("yeah that'd be great",true);f.run('finishHandsFreeTurn(hfEpoch,q("prompt").value)');assert.deepEqual(f.asks,["yeah that'd be great"]);
});
test('Google voice never starts: stalled play promise cannot freeze an active call',async()=>{
 const {f,players}=googleFake();f.c.Audio.prototype.play=function(){return new Promise(()=>{})};f.c.fetch=async()=>({ok:true,blob:async()=>new Blob(["audio"],{type:"audio/mpeg"})});
 void f.run('speakAce("What city are you thinking?")');await new Promise(r=>setImmediate(r));assert.equal(players.length,1);f.tick(8000);assert.match(f.q('voiceStatus').textContent,/Listening now/);
});
test('Google voice fetch never resolves: recover and abort the request',async()=>{
 const {f}=googleFake();let signal;f.c.fetch=(_url,o)=>{signal=o.signal;return new Promise(()=>{})};void f.run('speakAce("What city are you thinking?")');f.tick(10000);assert.equal(signal.aborted,true);assert.match(f.q('voiceStatus').textContent,/Listening now/);
});
test('normal time updates extend watchdog, end clears it; explicit stop never restarts mic',async()=>{
 const {f,players}=googleFake();await f.run('speakAce("What city are you thinking?")');const a=players[0];const before=[...f.timers].find(([,t])=>t.ms===8000)[0];a.currentTime=1;a.ontimeupdate();assert.equal(f.timers.has(before),false);a.onended();assert.equal([...f.timers].some(([,t])=>t.ms===8000),false);
 await f.run('speakAce("Would you like me to show you matching homes now?")');f.run('stopHandsFree()');f.tick(8000);assert.equal(f.run('handsFree'),false);
});
test('recognizer which never starts releases the call instead of showing opening microphone indefinitely',()=>{
 const f=fake();f.c.SpeechRecognition.prototype.start=function(){};f.run('startHandsFree()');f.tick(8000);assert.equal(f.run('handsFree'),false);assert.match(f.q('voiceStatus').textContent,/Microphone did not start/);
});
test('Android does not listen to its own output, then reopens mic and rejects exact reported misheard ADT echo',async()=>{
 const {f,players}=googleFake();f.c.navigator.userAgent='Android Chrome';
 const phrase='I work for ADT Realty Arizona. I’m here to answer your questions about buying and selling real estate, without obligation.';
 f.c.ACE_BROKER_REPLY=phrase;
 await f.run('speakAce('+JSON.stringify(phrase)+')');const a=players[0];
 assert.equal(f.run('bargeRec'),null);assert.equal(f.run('hfRec'),null);
 a.onended();assert.equal(f.run('hfRec'),null);f.tick(300);assert.match(f.q('voiceStatus').textContent,/Listening now/);
 const rec=f.recs.at(-1);rec.result("I work for a DT Realty Arizona I'm here to answer your questions about buying and selling real estate without obligation",true);
 assert.equal(f.q('prompt').value,'');assert.deepEqual(f.asks,[]);
 rec.result("I work for a DT Realty Arizona I'm here to answer your questions about buying and selling real estate without obligation yeah that's great",true);
 assert.equal(f.q('prompt').value,"yeah that's great");
 f.run('finishHandsFreeTurn(hfEpoch,q("prompt").value)');assert.deepEqual(f.asks,["yeah that's great"]);
});
test('Android tap interrupt still stops audio and opens microphone immediately; user is in control',async()=>{
 const {f,players}=googleFake();f.c.navigator.userAgent='Android Chrome';await f.run('speakAce("Would you like me to show you matching homes now?")');
 f.q('handsFree').onclick();assert.equal(players[0].paused,true);assert.equal(f.run('handsFree'),true);f.tick(120);assert.match(f.q('voiceStatus').textContent,/Listening now/);
});
test('listing fact uses explicitly local speech only when full listing disclosure link is supplied',async()=>{
 const {f}=googleFake();f.c.location={origin:'https://www.adtrealtyaz.com'};let calls=0;f.c.fetch=async()=>{calls++;throw Error('listing values never sent to Google')};
 const phrase="The listing shows 37 days on market. Source: the displayed ARMLS listing.";
 const opts={localListingFact:true,listingDisclosureUrl:'https://www.adtrealtyaz.com/homes?listing=20261229000000000000000000'};
 await f.run('speakAce('+JSON.stringify(phrase)+','+JSON.stringify(opts)+')');
 assert.equal(calls,0);assert.equal(f.utts.at(-1).voice.localService,true);assert.match(f.utts.at(-1).text,/37 days/);assert.equal(f.run('bargeRec'),null);
 f.utts.at(-1).onend();f.tick(300);assert.match(f.q('voiceStatus').textContent,/Listening now/);
});
test('J disabled: missing disclosure, foreign link and missing local voice always substitute safe pointer',async()=>{
 const {f}=googleFake();f.c.location={origin:'https://www.adtrealtyaz.com'};f.run('ownerSpeechSelected=false;ownerSpeechEnabled=false');let calls=0;f.c.fetch=async()=>{calls++;throw Error('no provider request')};
 const fact='The listing shows 37 days on market.';
 for(const opts of [{localListingFact:true},{localListingFact:true,listingDisclosureUrl:'https://other.example/homes?listing=20261229000000000000000000'}]){
  await f.run('speakAce('+JSON.stringify(fact)+','+JSON.stringify(opts)+')');assert.equal(f.utts.at(-1).text,"I’ve put the listing information in our conversation.");
 }
 const opts={localListingFact:true,listingDisclosureUrl:'https://www.adtrealtyaz.com/homes?listing=20261229000000000000000000'};
 for(const voices of [[{name:"Remote",lang:"en-US",localService:false}],[]]){
  f.c.speechSynthesis.getVoices=()=>voices;
  await f.run('speakAce('+JSON.stringify(fact)+','+JSON.stringify(opts)+')');assert.equal(f.utts.at(-1).text,"I’ve put the listing information in our conversation.");
 }
 assert.equal(calls,0);
});
test('if device has no offline speech, Google J receives only fixed generic fallback and no listing fact',async()=>{
 const {f}=googleFake();f.c.location={origin:'https://www.adtrealtyaz.com'};f.c.speechSynthesis.getVoices=()=>[];let voiceBody;
 f.c.ACE_BROKER_REPLY='I work for ADT Realty Arizona.';f.c.SHOW_DATE='What day would you like to request the showing?';
 for(const k of ['SHOW_TIME','SHOW_REP','SHOW_NAME','SHOW_QA_PHONE_NAME','SHOW_CONTACT','SHOW_PHONE','SHOW_REVIEW','SHOW_WAIT','SHOW_FILLED','SHOW_NEAR'])f.c[k]='safe';
 f.c.fetch=async(_url,o)=>{voiceBody=JSON.parse(o.body);return {ok:true,blob:async()=>new Blob(['audio'],{type:'audio/mpeg'})}};
 await f.run('speakAce("The listing shows 37 days on market. Source: the displayed ARMLS listing.",{localListingFact:true,listingDisclosureUrl:"https://www.adtrealtyaz.com/homes?listing=20261229000000000000000000",spokenFallback:"I’ve put the listing information in our conversation."})');
 assert.deepEqual(voiceBody,{text:'I’ve put the listing information in our conversation.'});
});
