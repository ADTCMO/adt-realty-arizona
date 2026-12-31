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
const rows=[];
for(const [ci,city] of cities.entries())for(let j=0;j<yes.length;j++){
 const target=cities[(ci+1)%cities.length],addr=(1301+ci*10)+' Fictional Example Drive, '+city+', AZ';
 rows.push({city,target,j,addr,group:'buyer seller repeated pivot'});
 rows.push({city,target,j,addr,group:'decline and topic change'});
 if(j<5) rows.push({city,target,j,addr,group:'showing refusal and seller return'});
}
const results=[];
for(const row of rows){
 const a=fake();await ready();let prior='',failure='',trace=[],turns=0;const {city,target,j,addr,group}=row;
 async function talk(parts,gaps,goal='general',pending='none',action='answer'){
  const transcript=capture(parts,gaps,a);a.plans.splice(0);
  // The model stub is deliberately neutral on confirmations and topic changes
  // so the actual public-data and consent guards have to do their job.
  a.plans.push({reply:goal==='buyer'?'What price range and features are you looking for?':goal==='seller'?'Let’s talk about the selling process.':'How can I help?',goal,pending,action});
  const n=await a.ask(transcript);const reply=n.slice(prior.length).trim();prior=n;turns++;
  trace.push({transcript,reply,stage:seller(a).stage,goal:seller(a).goal,filter:prefs(a),searches:events(a).length});return reply;
 }
 try{
  await talk(['well','I’m thinking about selling my home'],[4600],'seller');
  await talk(['yeah um','I just want to know what my home is worth'],[4500],'seller');
  await talk([addr.replace(/, /g,' ')],[],'seller');
  assert.equal(seller(a).stage,'addressConfirm');
  await talk(['yes that’s correct but','hold off on that I want to look at homes in '+city],[3100],'buyer');
  assert.equal(seller(a).address,addr);assert.equal(seller(a).stage,null);assert.equal(prefs(a).city,city);
  await talk(['yeah I want single story four bedrooms','with a pool between 550,000 and 600,000'],[2700],'buyer');
  assert.equal(prefs(a).max,600000);assert.equal(prefs(a).beds,4);
  if(group==='decline and topic change'){
   const count=events(a).length;
   await talk([negatives[j]],[],'buyer','search','search');assert.equal(events(a).length,count);
   await talk(['actually','what happens after I accept an offer'],[4500],'seller');
   await talk(['yeah'],[],'seller');assert.equal(events(a).length,count,'old search consent inherited into seller reply');assert.equal(a.submitted,0);
   await talk(['hang on','let’s go back to the value of my home'],[4700],'seller');
   assert.equal(seller(a).address,addr);assert.equal(seller(a).stage,'details');
  }else if(group==='showing refusal and seller return'){
   await talk([yes[j]],[],'buyer');
   assert.equal(events(a).length,1);
   a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, '+city);
   await talk(['the one here','I’d like to request a showing tomorrow at 2 pm'],[1000],'buyer');
   await talk(['email'],[],'buyer');
   await talk(['QA Test Buyer'],[],'buyer');
   await talk(['no'],[],'buyer');
   assert.equal(get(a,'ownerShowingDraft.stage'),'review');
   const decline=['nah not right now','not today','no I changed my mind','maybe later','nope'][j];
   await talk([decline],[],'buyer');
   assert.equal(get(a,'ownerShowingActive'),false,'declined showing draft remains active');
   await talk(['yeah'],[],'buyer');
   assert.equal(a.submitted,0,'later courtesy reply submitted declined showing');
   await talk(['hang on','go back to the value of my home'],[4700],'seller');
   assert.equal(seller(a).address,addr);assert.equal(seller(a).stage,'details');
  }else{
   await talk([yes[j]],[],'buyer');
   assert.equal(events(a).length,1,'affirmative did not execute explicitly offered search');
   assert.equal(latest(a).city,city);assert.equal(latest(a).pool,'private');assert.equal(latest(a).beds,4);
   await talk(['wait','what should I disclose if the roof leaked three years ago'],[4500],'seller');
   assert.equal(events(a).length,1,'seller education opened unrelated buyer search');
   await talk(['actually','let’s go back to the value of my home'],[4500],'seller');
   assert.equal(seller(a).address,addr);assert.equal(seller(a).stage,'details');
   await talk(['five bedrooms','three and a half baths'],[2300],'seller');
   await talk(['single story with','a basement'],[2500],'seller');
   assert.equal(seller(a).facts.beds,'5');assert.equal(seller(a).facts.baths,'3.5');
   const pivot=goBack[j].replace('CITY',target);
   await talk([pivot],[],'buyer');assert.equal(seller(a).stage,null,'seller intake remained active after explicit buyer pivot');assert.equal(prefs(a).city,target);assert.equal(prefs(a).beds,4);
   await talk(['okay','show me the homes'],[700],'buyer','none','search');
   assert.equal(latest(a).city,target);assert.equal(latest(a).beds,4);
   await talk(['yeah um','go back to the value of my home'],[4700],'seller');
   assert.equal(seller(a).address,addr);assert.equal(seller(a).facts.beds,'5');assert.equal(seller(a).detailKey,'pool');
   await talk(['yes it has a pool'],[],'seller');
   assert.equal(seller(a).facts.pool,'Yes');assert.equal(prefs(a).beds,4);
   assert.equal(a.submitted,0);
  }
  assert.equal(showCount(a),group==='showing refusal and seller return'?1:0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Example Drive')),'private address leaked to model');
 }catch(e){failure=e.message}
 results.push({...row,pass:!failure,error:failure,turns,trace});
}

for(const browserEnd of [false,true]) for(const gap of [2000,2900,3800]) {
 for(const kind of ['cma','showing']){
 const a=fake();await ready();let failure='',sends=0,heard='';
 try{
  if(kind==='cma'){
   const orig=a.c.fetch;
   a.c.fetch=async(url,opts)=>{if(url.includes('/cma-demo')&&opts?.method==='POST'){sends++;const b=JSON.parse(opts.body);return {ok:true,json:async()=>({ok:true,demo:true,requestId:b.requestId,queued:true})}}return orig(url,opts)};
   vm.runInContext('Object.assign(sellerLookup,{stage:"cmaReview",address:"123 Fictional Example Drive, Chandler, AZ",known:true,brainGoal:"seller",status:"success",facts:{beds:"4",baths:"3",stories:"1",pool:"Yes",garage:"3"},cma:{requestId:"synthetic-test-only",name:"QA Buyer",email:"nigeltest@example.invalid"}})',a.c);
  }else{
   vm.runInContext('state.idxPrepared=true;buyerProfile.preferences={city:"Gilbert"};unifiedConversation={goal:"buyer",pending:"none",searchPrepared:true}',a.c);
   a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],'9100 East Synthetic Finch Lane, Gilbert');
   for(const t of ['request a showing tomorrow at 2 pm','email','QA Test Buyer','no'])await a.ask(t);
   assert.equal(get(a,'ownerShowingDraft.stage'),'review');
  }
  heard=capture(kind==='cma'?['sure','but don’t email it just show me']:['go ahead','wait my agent is arranging it'],[gap],a,browserEnd);
  await a.ask(heard);
  assert.equal(sends,0);assert.equal(a.submitted,0);
  if(kind==='cma')assert.equal(seller(a).stage,null);else assert.equal(get(a,'ownerShowingActive'),false);
  await a.ask('yeah');assert.equal(sends,0);assert.equal(a.submitted,0);
 }catch(e){failure=e.message}
 results.push({group:'timed review reversal '+kind,browserEnd,gap,pass:!failure,error:failure,turns:1,trace:[heard]});
 }
}
const failures=results.filter(r=>!r.pass);
const fs=await import('node:fs');fs.writeFileSync(process.env.RESULTS||'/tmp/mike-mixed-human.json',JSON.stringify({results},null,2));
console.log(JSON.stringify({total:results.length,pass:results.length-failures.length,fail:failures.length,turns:results.reduce((n,r)=>n+r.turns,0),summary:Object.fromEntries([...new Set(failures.map(r=>r.error))].map(e=>[e,failures.filter(r=>r.error===e).length])),examples:failures.slice(0,4).map(x=>({j:x.j,group:x.group,error:x.error,last:x.trace.slice(-3)}))},null,2));if(failures.length)process.exitCode=1;
