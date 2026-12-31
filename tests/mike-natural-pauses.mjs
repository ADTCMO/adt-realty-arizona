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

// Real recognizer event order and virtual-time gaps, no cloned audio, network or
// actual microphone. We intercept the completed transcript, not the timer logic.
const scenarios=[
 {start:'I want to keep it under 800,000 I want a single story four bedroom with a',rest:'private pool',gap:3500,buyer:true},
 {start:'actually',rest:'I want to look at homes in Gilbert',gap:4700},
 {start:'hang on',rest:'let’s go back to the value of my home',gap:4600},
 {start:'um',rest:'I would like to see the one on Eagle Lane on Friday',gap:4500},
 {start:'well',rest:'I want a pool but not if it goes over my budget',gap:4400},
 {start:'yeah um',rest:'let’s go back to the other question',gap:4700},
 {start:'um um',rest:'I’d like to see houses in Chandler',gap:4500},
 {start:'okay well',rest:'let’s forget about selling for now',gap:4600},
 {start:'yeah I want single story four bedrooms',rest:'and a private pool',gap:2800,buyer:true},
 {start:'I’m thinking about',rest:'selling my house',gap:3000},
 {start:'I want to',rest:'look at homes in Chandler',gap:2700},
 {start:'the one on Eagle Lane',rest:'can you show me that Friday at one pm',gap:3000},
 {start:'yeah I’m looking for a single story',rest:'with a pool between 550 and 600 thousand',gap:2800,buyer:true},
 {start:'yes but',rest:'hold off on that I want to look at houses',gap:3400},
 {start:'my budget is between',rest:'550 and 600 thousand',gap:3300,buyer:true},
 {start:'I am looking for a home in Gilbert and',rest:'actually make that Scottsdale instead',gap:3300},
 {start:'price range between five hundred and',rest:'six hundred thousand',gap:3300,buyer:true},
 {start:'the roof is original',rest:'the AC is five years old and we remodeled the bathroom',gap:3500,stage:'cmaSystems'}
];
const fnew=(row)=>{const f=fake();f.c.sellerLookup.stage=row.stage||null;f.c.buyerProfile={preferences:row.buyer?{city:'Gilbert'}:{}};f.c.unifiedConversation={goal:row.buyer?'buyer':'none'};f.run('routeSpokenBudget=()=>false;startHandsFree()');return f};
const results=[];
for(const row of scenarios)for(const browserEnd of [false,true]){
 const f=fnew(row);let fail='';
 try{
  let r=f.recs.at(-1);r.onspeechstart();r.result(row.start,true);r.onspeechend();
  if(browserEnd){f.advance(200);r.onend();}
  f.advance(row.gap-(browserEnd?200:0));
  assert.equal(f.asks.length,0,'ACE spoke before the thought was complete');
  r=f.recs.at(-1);r.onspeechstart();if(browserEnd)r.result(row.rest,true);else r.segments([row.start,row.rest]);r.onspeechend();
  f.advance(4500);
  assert.deepEqual(f.asks,[row.start+' '+row.rest],'complete utterance should submit exactly once');
 }catch(e){fail=e.message}
 results.push({start:row.start,rest:row.rest,gap:row.gap,browserEnd,pass:!fail,error:fail,heard:f.asks});
}
// A long gap after an isolated filler should leave the mic open, never send the filler.
for(const cue of ['actually','hang on','hold on','wait','um','uh','well','ah','yeah um','actually uh','well um','okay hang on']) {
 const f=fnew({}),r=f.recs.at(-1);r.onspeechstart();r.result(cue,true);r.onspeechend();f.advance(6500);
 results.push({start:cue,rest:'',gap:6500,pass:f.asks.length===0,error:f.asks.length?'isolated filler submitted':'',heard:f.asks});
}
// Affirmations and explicit commands must not be delayed indefinitely.
for(const phrase of ['yes','no','yeah','that sounds good','show me the homes','who do you work for','no thanks','cancel the request']){
 const f=fnew({}),r=f.recs.at(-1);r.onspeechstart();r.result(phrase,true);r.onspeechend();f.advance(4500);
 results.push({start:phrase,rest:'',gap:4500,pass:f.asks.length===1&&f.asks[0]===phrase,error:f.asks.length===1?'':'complete utterance not submitted',heard:f.asks});
}
for(const ending of [false,true]){
 const f=fnew({}),r=f.recs.at(-1);r.onspeechstart();r.result('hang on',true);r.onspeechend();
 if(ending){f.advance(100);r.onend();}
 f.advance(31000);
 results.push({start:'hang on',rest:'',gap:31000,browserEnd:ending,pass:f.asks.length===0&&!f.run('handsFree'),error:f.asks.length?'filler unexpectedly sent':'',heard:f.asks});
}
console.log(JSON.stringify({total:results.length,pass:results.filter(r=>r.pass).length,fail:results.filter(r=>!r.pass).length,failures:results.filter(r=>!r.pass)},null,2));if(results.some(r=>!r.pass))process.exitCode=1;
