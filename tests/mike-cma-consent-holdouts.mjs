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

const cases=[
 ['broker identity then yeah','who do you work for','yeah',false],
 ['general market question then okay','how do you decide what my home is worth','okay',false],
 ['ask spouse then yes','hold on I need to talk to my wife first','yes',false],
 ['no contact then yes','actually I don’t want any contact','yes',false],
 ['no email then yes','do not email the report','yes',false],
 ['unrelated buyer question then yes','what is a buyer broker agreement','yes',false],
 ['off topic then yes','did the Yankees win last night','yes',false],
 ['coffee interruption then yes','oh shit I spilled my coffee','yes',false],
 ['repeat question complaint','we are going in circles','yes',false],
 ['clear fresh approval',null,'yes',true]
];
const rows=[];
for(const city of cities)for(const [label,interruption,answer,shouldSubmit] of cases){
 const a=fake();await ready();let error='',trace=[],turns=0,prev='';
 vm.runInContext("sellerLookup.stage='cmaReview';sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.address="+JSON.stringify('123 Fictional Sample Drive, '+city+', AZ')+";sellerLookup.cma={name:'QA Test',email:'nigeltest@example.invalid',requestId:'test-uuid'};sellerLookup.facts={beds:'5',baths:'3'};",a.c);
 async function say(t){
  a.plans.splice(0);a.plans.push({reply:'Could you say a little more?',goal:'seller',pending:'none',action:'answer'});
  const result=await a.ask(capture([t],[],a));await ready();const reply=result.slice(prev.length).trim();prev=result;turns++;trace.push({t,reply,stage:get(a,'sellerLookup.stage'),cmaAttempts:a.models.filter(m=>m.url==='/ask-ace/full/api/cma-demo').length});return reply;
 }
 try{
  if(interruption)await say(interruption);
  await say(answer);
  const attempts=a.models.filter(m=>m.url==='/ask-ace/full/api/cma-demo').length;
  assert.equal(attempts,shouldSubmit?1:0,'incorrect mocked CMA POST decision');
  assert.ok(a.models.filter(m=>m.url==='/ask-ace/full/api/chat').every(m=>!JSON.stringify(m).includes('Fictional Sample Drive')),'private address entered generic model payload');
 }catch(e){error=e.message}
 rows.push({city,label,pass:!error,error,turns,trace});
}
const fails=rows.filter(r=>!r.pass),group={};for(const r of rows){group[r.label]??={pass:0,fail:0};group[r.label][r.pass?'pass':'fail']++}
const fs=await import('node:fs');fs.writeFileSync('/tmp/ace31-cma-consent-holdout-details.json',JSON.stringify(rows,null,2));console.log(JSON.stringify({total:rows.length,pass:rows.length-fails.length,fail:fails.length,turns:rows.reduce((n,r)=>n+r.turns,0),group,examples:fails.slice(0,9).map(r=>({label:r.label,error:r.error,tail:r.trace.slice(-2)}))},null,2));if(fails.length)process.exitCode=1;
