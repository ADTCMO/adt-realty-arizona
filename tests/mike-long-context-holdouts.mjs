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


import {fake,ready,origin,key} from './mike-buyer-harness.mjs';
const cities=['Chandler','Gilbert','Mesa','Tempe','Scottsdale','Queen Creek','San Tan Valley','Phoenix'];
const yes=['yeah that’d be great','sure go ahead','that works','you got it','okay perfect','yep sounds good','absolutely','yeah that sounds good','yeah please do','yeah that’d be great show me the homes'];
const negatives=['nah not right now','no thanks','not yet','no I changed my mind','nope','maybe later','not today','no just browsing','not right now','no thanks maybe later'];
const goBack=['actually change my buyer search to CITY instead','okay go back to my home search in CITY','hang on switch my buyer search to CITY','actually let’s look at houses in CITY again','well I want to look at homes in CITY','okay back to the homes we were looking at in CITY','actually change the buyer search to CITY','let’s go back to looking at homes in CITY','yeah can we change my home search to CITY','actually let’s look at homes for sale in CITY'];
const get=(a,ex)=>JSON.parse(vm.runInContext('JSON.stringify('+ex+')',a.c));
const events=a=>a.events.filter(e=>e.direction==='chat-parent'&&e.data.type==='ace-widget-idx-link');
const prefs=a=>get(a,'buyerProfile.preferences||{}');
const latest=a=>events(a).at(-1)?.data.criteria;
const showCount=a=>a.frames.filter(x=>x.startsWith('/ask-ace/showing')).length;
const seller=a=>get(a,'({address:sellerLookup.address,stage:sellerLookup.stage,detailKey:sellerLookup.detailKey,facts:sellerLookup.facts,goal:sellerLookup.brainGoal})');
function capture(parts,gaps,a,endAfterFirst=false){
 const f=speechFake();const st=seller(a);f.c.sellerLookup.stage=st.stage;
 f.c.buyerProfile={preferences:prefs(a)};f.c.unifiedConversation=get(a,'unifiedConversation');f.c.ownerShowingActive=get(a,'ownerShowingActive');f.c.ownerShowingDraft=get(a,'ownerShowingDraft');
 f.run('routeSpokenBudget=()=>false;startHandsFree()');
 let r=f.recs.at(-1),acc=[];
 for(let i=0;i<parts.length;i++){
  r.onspeechstart();acc.push(parts[i]);r.segments(acc);r.onspeechend();
  if(i<parts.length-1){if(i===0&&endAfterFirst){f.advance(100);r.onend();f.advance(gaps[i]-100);r=f.recs.at(-1);acc=[];}else f.advance(gaps[i]);assert.equal(f.asks.length,0,'cut off before '+parts[i+1]);}
 }
 f.advance(4500);
 assert.equal(f.asks.length,1,'completed phrase should be submitted once');
 return f.asks[0];
}

const common=['who do you work for','what does earnest money mean','what is title insurance','what happens at closing','what is a home inspection','what is a buyer broker agreement','do I need a home warranty','what does escrow mean','what is an appraisal','what is a counter offer','can you explain contingencies','who do you work for','what is the seller disclosure statement','what is a final walkthrough','what is a mortgage preapproval','what does MLS mean'];
const variants=[
 ['oh shit I spilled my coffee','okay I’m back','what does the title company do','how does earnest money work'],
 ['my friend says he can afford $2 million but that is not my budget','what happens if the buyer requests repairs','who do you work for','can you tell me what a cash offer is'],
 ['what’s the difference between earnest money and a down payment','what if a buyer asks the seller for a $10,000 credit','can I buy before I sell','what does as-is mean'],
 ['hang on my phone is ringing','okay I’m back','what does a listing agreement cover','why do agents suggest professional photos'],
 ['what did I tell you the address was','who do you work for','can you tell me what escrow means','what if the appraisal comes in low'],
 ['sorry I need to answer the door','okay I’m back','how do I know the agent is working for me','what if I have dogs during showings']
];
const rows=[];
for(const [i,city] of cities.entries())for(const [j,extra] of variants.entries()){
 const a=fake();await ready();let error='',turns=0,prev='',trace=[];
 const address=(1600+i*20)+' Fictional Sample Drive, '+cities[(i+1)%cities.length]+', AZ';
 async function say(t,goal='general',action='answer'){
  const utterance=capture([t],[],a);a.plans.splice(0);a.plans.push({reply:'Could you say a little more?',goal,pending:'none',action});const result=await a.ask(utterance),reply=result.slice(prev.length).trim();prev=result;turns++;trace.push({t:utterance,reply,seller:seller(a),buyer:prefs(a),payment:get(a,'state.paymentPlan||{}'),history:get(a,'dialogue.length')});return reply;
 }
 try {
  await say('show me homes in '+city+' single story with four bedrooms and a pool between $550,000 and $650,000','buyer','search');const criteria=prefs(a);
  assert.equal(criteria.city,city);assert.equal(criteria.min,550000);assert.equal(criteria.max,650000);
  await say('actually I want to know what my home is worth','seller','valuation');await say(address.replace(/, /g,' '),'seller');await say('yeah that’s right','seller');await say('five bedrooms three and a half bathrooms','seller');await say('single story with a basement','seller');await say('yeah a private pool','seller');
  const before=seller(a).facts;assert.equal(before.beds,'5');assert.equal(before.baths,'3.5');
  await say('what would the monthly payment be on a $580,000 home','buyer','payment');await say('ten percent down','buyer');await say('at six and a half percent','buyer');await say('30 year fixed','buyer');const expected=get(a,'state.paymentPlan');
  assert.equal(expected.price,580000);assert.equal(expected.downPct,10);assert.equal(expected.rate,6.5);assert.equal(expected.term,30);
  // Twenty separate conversational detours with the real local state and a
  // neutral stub for untested live model interpretation. No paid calls.
  for(const t of [...common.slice(0,8),...extra,...common.slice(8)])await say(t);
  assert.equal(seller(a).address,address,'seller address lost after long detour');assert.deepEqual(seller(a).facts,before,'seller details changed in education turns');
  assert.deepEqual(prefs(a),criteria,'search preferences changed in unrelated turns');
  const after=get(a,'state.paymentPlan');for(const k of ['price','downPct','rate','term'])assert.equal(after[k],expected[k],'payment '+k+' changed during detour');
  await say('okay go back to the value of my home','seller');assert.equal(seller(a).address,address);assert.deepEqual(seller(a).facts,before);
  await say('show me those homes we were looking at before','buyer','search');assert.equal(latest(a).city,city);assert.equal(latest(a).max,650000);
  const payment=await say('go back to the mortgage payment','buyer','payment');assert.match(payment,/principal and interest/);
  assert.equal(get(a,'state.paymentPlan.price'),580000);assert.equal(get(a,'state.paymentPlan.rate'),6.5);
  assert.equal(a.submitted,0);
  assert.ok(a.models.filter(m=>m.url==='/ask-ace/full/api/chat').every(m=>!JSON.stringify(m).includes('Fictional Sample Drive')),'private seller address sent to generic model substitute');
 }catch(e){error=e.message}
 rows.push({city,variant:j,pass:!error,error,turns,trace});
}
const fails=rows.filter(r=>!r.pass),group={};for(const r of rows){group[r.variant]??={pass:0,fail:0};group[r.variant][r.pass?'pass':'fail']++}
const fs=await import('node:fs');fs.writeFileSync('/tmp/ace31-long-context-details.json',JSON.stringify(rows,null,2));console.log(JSON.stringify({total:rows.length,pass:rows.length-fails.length,fail:fails.length,turns:rows.reduce((n,r)=>n+r.turns,0),group,examples:fails.slice(0,9).map(r=>({variant:r.variant,error:r.error,tail:r.trace.slice(-2)}))},null,2));if(fails.length)process.exitCode=1;
