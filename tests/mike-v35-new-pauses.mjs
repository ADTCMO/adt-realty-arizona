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

const scenarios=[
 {start:'hold on a minute',rest:'I want to change my budget to eight hundred thousand',gap:4600,buyer:true},
 {start:'wait a second',rest:'actually I want to go back to my home valuation',gap:4300},
 {start:'okay um',rest:'how long do I get to deliver the spuds',gap:4100},
 {start:'well actually',rest:'instead of golf course I want waterfront',gap:4300,buyer:true},
 {start:'yeah let me think',rest:'make that two car garages instead',gap:3000,buyer:true},
 {start:'I was gonna say',rest:'forget about selling I want to buy',gap:2600},
 {start:'the address is',rest:'1234 Fictional Example Court in Gilbert Arizona',gap:2800,stage:'address'},
 {start:'the budget is actually',rest:'750 thousand to 800 thousand',gap:3000,buyer:true},
 {start:'and I would like',rest:'a private pool and a single story',gap:2400,buyer:true},
 {start:'oh I forgot to tell you',rest:'the AC is five years old',gap:2500,stage:'cmaSystems'},
 {start:'the one that I liked',rest:'can I see it on Friday at one',gap:2600,buyer:true},
 {start:'let me just ask',rest:'what happens when I accept an offer',gap:2800},
 {start:'what if the buyer',rest:'does not get the loan in time',gap:2600},
 {start:'so how many days do I have to',rest:'provide that to the buyer',gap:2800},
 {start:'hold off on that because',rest:'I have to talk to my wife first',gap:2600},
 {start:'I thought it was going to be',rest:'five hundred thousand but now I can go to six',gap:2700,buyer:true},
 {start:'no actually no',rest:'I want to change my mind not submit it yet',gap:2500},
 {start:'the one on',rest:'East Synthetic Finch Lane looks good',gap:2800,buyer:true},
 {start:'so the roof is',rest:'about ten years old and AC is brand new',gap:2800,stage:'cmaSystems'},
 {start:'I want to know if',rest:'I should fix the kitchen before I list',gap:2700},
 {start:'oh shoot hang on',rest:'I dropped my phone',gap:4400},
 {start:'uh let me see',rest:'what’s the value of my home',gap:4200},
 {start:'can we take',rest:'the pool requirement away',gap:2900,buyer:true},
 {start:'I’d like to look at homes between',rest:'seven hundred and eight hundred thousand',gap:2800,buyer:true}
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

console.log(JSON.stringify({total:results.length,pass:results.filter(r=>r.pass).length,fail:results.filter(r=>!r.pass).length,failures:results.filter(r=>!r.pass)},null,2));if(results.some(r=>!r.pass))process.exitCode=1;