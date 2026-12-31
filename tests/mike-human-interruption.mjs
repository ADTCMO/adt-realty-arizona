import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import test from 'node:test';
const child=readFileSync(new URL('../public/ace-full/ace.js',import.meta.url),'utf8');
const src=child.slice(child.indexOf('// Buyer-controlled, half-duplex'),child.indexOf('function localTestChatText'));
const orb=readFileSync(new URL('../public/ace-full/orb.js',import.meta.url),'utf8');
const statusSrc=orb.slice(orb.indexOf('const ownerVoiceStatus='),orb.indexOf('function monitor(){'));
function fake(owner=true){const recs=[],utts=[],timers=new Map(),asks=[],nodes=new Map();let id=0,now=1000;const q=k=>{if(!nodes.has(k))nodes.set(k,{textContent:'',value:'',setAttribute(){}});return nodes.get(k)};
 class Recognition{constructor(){recs.push(this)}start(){this.started=true;this.onstart?.()}abort(){this.aborted=true;this.onend?.()}stop(){this.onend?.()}result(text,final=false){const a=[{transcript:text}];a.isFinal=final;this.onresult?.({results:[a],resultIndex:0})}segments(parts){const results=parts.map(text=>Object.assign([{transcript:text}],{isFinal:true}));this.onresult?.({results,resultIndex:0})}}
 class Utterance{constructor(text){this.text=text;utts.push(this)}}
 let speaking=null;const speechSynthesis={getVoices(){return[{name:'Microsoft David',lang:'en-US',localService:true}]},speak(u){speaking=u;u.onstart?.()},cancel(){const u=speaking;speaking=null;u?.onerror?.({error:'canceled'})}};
 const c={q,document:{hidden:false,body:{classList:{add(){}}}},globalThis:null,window:null,navigator:{},speechSynthesis,SpeechSynthesisUtterance:Utterance,SpeechRecognition:Recognition,unifiedMode:owner,busy:false,widgetMode:true,dialogue:[{role:'user'}],sellerLookup:{stage:null},state:{},ask:t=>asks.push(t),say(){},scrollLatest(){},stopDictation(){},URL,Date:class extends Date{static now(){return now}},console,setTimeout(fn,ms){timers.set(++id,{fn,ms,due:now+ms});return id},clearTimeout(n){timers.delete(n)}};c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(src+'\n'+statusSrc,c);const run=s=>vm.runInContext(s,c);const tick=ms=>{for(const [k,t] of [...timers])if(t.ms===ms){timers.delete(k);t.fn()}};const advance=ms=>{const until=now+ms;for(let i=0;i<1000;i++){const next=[...timers].filter(([,t])=>t.due<=until).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;const [k,t]=next;now=t.due;timers.delete(k);t.fn()}now=until};return{c,run,tick,advance,q,recs,utts,asks,timers}}


// Exercise actual recognizer event handlers with Google playback mock and
// real-time simulated user interruptions; no audio synthesis or real mic.
function google(stage,android=false){
 const f=fake(),players=[];f.c.sellerLookup.stage=stage;f.c.navigator.userAgent=android===true?'Android Chrome':typeof android==='string'?android:'Chrome Desktop';if(android==='Macintosh Safari'){f.c.navigator.platform='MacIntel';f.c.navigator.maxTouchPoints=5;}
 f.c.AbortController=AbortController;f.c.Blob=Blob;f.c.fetch=async()=>new Response(new Blob(['sample'],{type:'audio/mpeg'}),{headers:{'content-type':'audio/mpeg'}});
 f.c.Audio=class{constructor(src){this.src=src;this.currentTime=0;players.push(this)}play(){this.onplay?.();return Promise.resolve()}pause(){this.paused=true}};
 f.c.ACE_BROKER_REPLY='I work for ADT Realty Arizona.';
 f.c.state.idxPendingSearch={city:'Gilbert'};
 f.c.buyerProfile={preferences:{city:'Gilbert'}};f.c.unifiedConversation={goal:stage?'seller':'buyer'};
 f.run('routeSpokenBudget=()=>false;ownerSpeechSelected=true;ownerSpeechEnabled=true;startHandsFree()');return {f,players};
}
const source=[
 ['What city are you thinking?',null],
 ['Would you like me to show you matching homes now?',null],
 ['How many bedrooms and bathrooms does the home have?','details'],
 ['Is it a single-story or two-story home?','details'],
 ['Does it have a private pool?','details'],
 ['I work for ADT Realty Arizona.',null],
 ['How many garage spaces does it have?','details'],
 ['Thanks. I have what I need for the market analysis. Are the name and details shown here correct?','cmaReview']
];
const utterances=[
 ['actually change the search to Chandler','actually change the search to Chandler'],
 ['hang on I want to sell my home instead','hang on I want to sell my home instead'],
 ['wait no make it six hundred thousand','wait no make it six hundred thousand'],
 ['hold on I already gave you that','hold on I already gave you that'],
 ['sorry change my budget','sorry change my budget'],
 ['one second go back to my house value','one second go back to my house value'],
 ['actually Gilbert','actually Gilbert'],
 ['wait Scottsdale','wait Scottsdale'],
 ['no wait Friday','no wait Friday'],
 ['hold on 650','hold on 650']
];
const cases=[];
for(const [spoken,stage] of source)for(const [heard,want] of utterances)for(const withEcho of [false,true]){
 cases.push({spoken,stage,heard:(withEcho?spoken+' ':'')+heard,want,group:'genuine completed interruption'});
}
for(const [spoken,stage] of source)for(const variant of [spoken,spoken.toLowerCase(),spoken.replace(/[^\w\s]/g,''),spoken+' yeah',spoken+' yes']){
 cases.push({spoken,stage,heard:variant,want:'',group:'echo and ambiguous consent rejected'});
}
for(const heard of ['I work for a DT Realty Arizona','I work for A D T Realty Arizona','I work for Ay Dee Tee Realty Arizona','I work for a DT Realty Arizona yes','I work for Ay Dee Tee Realty Arizona yeah']){
 cases.push({spoken:'I work for ADT Realty Arizona.',stage:null,heard,want:'',group:'phonetic brand echo'});
}
for(const [spoken,heard] of [
 ['Actually, you can show homes in Gilbert after you decide your price range.','Actually you can show houses in Gilbert after reviewing your price range'],
 ['Wait for the agent to confirm the time before you arrange your schedule.','Wait for the realtor to confirm the day before you arrange your schedule']
]) cases.push({spoken,heard,stage:null,want:'',group:'near echo starting with strong cue'});
const results=[];
for(const c of cases){
 let reason='',observed=[];
 const {f,players}=google(c.stage);
 try{
  if(c.group==='near echo starting with strong cue'){
   f.run('ownerSpeechSelected=false;ownerSpeechEnabled=false');
   await f.run('speakAce('+JSON.stringify(c.spoken)+')');
   const u=f.utts.at(-1),old=f.recs.at(-1);
   old.result(c.heard,true);assert.equal(f.run('!!hfSpeech'),true,'approximate self-echo must not interrupt');
   u.onend();f.advance(120);assert.deepEqual(f.asks,[]);
   results.push({...c,pass:true,error:'',observed:f.asks});continue;
  }
  await f.run('speakAce('+JSON.stringify(c.spoken)+')');
  const old=f.recs.at(-1),player=players.at(-1);assert.equal(f.run('!!hfSpeech'),true);
  old.result(c.heard,true);
  if(c.want){
   assert.equal(f.run('!!hfSpeech'),false,'clear barge-in should stop playback');
   assert.equal(f.run('hfCarry'),c.want,'retain only real user words');
   f.advance(120);assert.ok(f.run('hfRec!==null'));
   // The old player and recognition may emit callbacks after cancellation.
   old.result(c.heard,true);player.onended();player.onerror();
   const rec=f.recs.at(-1);rec.onspeechstart();rec.result('please',true);rec.onspeechend();
   f.advance(4500);
   assert.deepEqual(f.asks,[c.want+' please'],'user continuation exactly once without ACE echo');
  }else{
   assert.equal(f.run('!!hfSpeech'),true,'echo or ambiguous agreement interrupted ACE');
   player.onended();assert.equal(f.run('hfRec!==null'),true);
   assert.deepEqual(f.asks,[]);
  }
 }catch(e){reason=e.message}
 results.push({...c,pass:!reason,error:reason,observed:f.asks});
}
for(const [spoken,stage] of source) for(const device of [true,'iPhone Safari','iPhone CriOS','iPad Safari','Macintosh Safari']) {
 const {f,players}=google(stage,device);let reason='';
 try{await f.run('speakAce('+JSON.stringify(spoken)+')');assert.equal(f.run('bargeRec'),null);f.q('handsFree').onclick();f.advance(120);assert.ok(f.run('hfRec!==null'));players.at(-1).onended();const r=f.recs.at(-1);r.onspeechstart();r.result('actually I changed my mind',true);r.onspeechend();f.advance(4500);assert.deepEqual(f.asks,['actually I changed my mind']);}catch(e){reason=e.message}
 results.push({group:'Mobile manual interruption',device,spoken,stage,pass:!reason,error:reason,observed:f.asks});
}
for(const [spoken,stage] of source)for(const device of [true,'iPhone Safari','iPhone CriOS','iPad Safari','Macintosh Safari']){
 const {f,players}=google(stage,device);let reason='';
 try{
  await f.run('speakAce('+JSON.stringify(spoken)+')');
  assert.equal(f.run('bargeRec'),null,'mobile recognition must stay closed during playback');
  const old=f.recs.at(-1);old.result(spoken+' yes',true);assert.deepEqual(f.asks,[]);
  players.at(-1).onended();assert.ok(f.run('hfRec!==null'),'mobile recognizer should start at actual playback end, no artificial cooldown');
  const r=f.recs.at(-1);r.onspeechstart();r.result('actually I changed my mind',true);r.onspeechend();f.advance(4500);
  assert.deepEqual(f.asks,['actually I changed my mind']);
 }catch(e){reason=e.message}
 results.push({group:'Mobile playback and reopen',device,spoken,stage,pass:!reason,error:reason,observed:f.asks});
}
// A user may continue in the same breath as an interim 'actually'.
// The final transcript arrives before a fresh mic could have started.
for(const [spoken,stage] of source)for(const cue of ['actually','hang on','wait','hold on']){
 const {f,players}=google(stage);let reason='';
 const heard=cue+' I want to look at homes in Chandler';
 try{
  await f.run('speakAce('+JSON.stringify(spoken)+')');const rec=f.recs.at(-1);
  rec.result(cue,false);assert.equal(f.run('!!hfSpeech'),false);
  f.advance(25);rec.onspeechstart?.();rec.result(heard,true);rec.onspeechend?.();
  f.advance(4500);assert.deepEqual(f.asks,[heard],'continuation immediately after interim interrupt was lost');
 }catch(e){reason=e.message}
 results.push({group:'same-breath interim interruption',spoken,stage,heard,pass:!reason,error:reason,observed:f.asks});
}
// Speech recognition can revise an interim 'actually' into a bare yes,
// or into ACE's own utterance. At a review, neither is safe authorization.
for(const stage of ['cmaReview','details',null])for(const final of ['yes','yeah','sure','actually','How many bedrooms and bathrooms does the home have?','How many bedrooms and bathrooms does the home have? yes']){
 const {f}=google(stage);let reason='';
 try{
  await f.run('speakAce("How many bedrooms and bathrooms does the home have?")');const rec=f.recs.at(-1);
  rec.result('actually',false);f.advance(25);rec.result(final,true);rec.onspeechend?.();f.advance(4700);
  assert.deepEqual(f.asks,[],'ambiguous revised or echo-only transcript should not authorize anything');
 }catch(e){reason=e.message}
 results.push({group:'interim revised to echo or ambiguity',stage,heard:final,pass:!reason,error:reason,observed:f.asks});
}
for(const [spoken,stage] of source){
 const {f}=google(stage);let reason='';
 try{
  await f.run('speakAce('+JSON.stringify(spoken)+')');const rec=f.recs.at(-1);rec.result('actually',false);
  f.advance(25);rec.result('yes',true);rec.onspeechend?.();f.advance(1000);assert.deepEqual(f.asks,[]);
  rec.onspeechstart?.();rec.segments(['yes','yes please']);rec.onspeechend?.();f.advance(4500);
  assert.deepEqual(f.asks,['yes please'],'a separately spoken complete affirmation should still be accepted');
 }catch(e){reason=e.message}
 results.push({group:'new explicit answer after discarded ambiguity',stage,spoken,pass:!reason,error:reason,observed:f.asks});
}
const bad=results.filter(r=>!r.pass);
const fs=await import('node:fs');fs.writeFileSync(process.env.RESULTS||'/tmp/mike-interruptions.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({total:results.length,pass:results.length-bad.length,fail:bad.length,counts:Object.fromEntries([...new Set(bad.map(r=>r.error.split('\n')[0]))].map(e=>[e,bad.filter(r=>r.error.split('\n')[0]===e).length])),examples:bad.slice(0,9)},null,2));if(bad.length)process.exitCode=1;
