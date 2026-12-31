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
 {label:'date negation',parts:['not Friday','Saturday at one pm'],gaps:[1000],wantDay:'Saturday',time:'13:00'},
 {label:'date and time restart',parts:['Friday at one pm','no wait Saturday at three pm'],gaps:[1300],wantDay:'Saturday',time:'15:00'},
 {label:'time negation',parts:['not one pm','two thirty pm'],gaps:[1000],time:'14:30'},
 {label:'time correction explicit',parts:['actually make it one pm','not two pm'],gaps:[1000],time:'13:00'},
 {label:'date uncertainty',parts:['Friday or Saturday works'],gaps:[],ambiguous:true},
 {label:'time uncertainty',parts:['either one or three pm'],gaps:[],ambiguous:true},
 {label:'date only refusal',parts:['no not tomorrow'],gaps:[],ambiguous:true},
 {label:'read back request',parts:['what day and time did I ask for again'],gaps:[],recall:true},
 {label:'hold consent',parts:['yeah','but let me ask my wife first'],gaps:[1700],noSubmit:true},
 {label:'explicit cancellation after yes',parts:['yeah go ahead','actually do not send it'],gaps:[2500],noSubmit:true,cancel:true},
 {label:'distraction before consent',parts:['hang on I dropped my phone'],gaps:[],distraction:true},
 {label:'change contact negation',parts:['text me','actually email me instead'],gaps:[1200],contact:'email'},
 {label:'change contact preference',parts:['no not email','send me a text instead'],gaps:[1100],contact:'text'},
 {label:'no contact',parts:['actually I don’t want any contact'],gaps:[],noSubmit:true,cancel:true},
 {label:'repeat prior property',parts:['what address did I ask to see'],gaps:[],propertyRecall:true}
];
const rows=[];
for(const city of cities)for(const spec of cases){
 const a=fake();await ready();let error='',turns=0,prev='',trace=[];
 async function say(parts,gaps=[],goal='buyer',action='answer'){
  const t=capture(Array.isArray(parts)?parts:[parts],gaps,a);a.plans.splice(0);a.plans.push({reply:'Could you say a little more?',goal,pending:'none',action});
  const result=await a.ask(t),reply=result.slice(prev.length).trim();prev=result;turns++;trace.push({t,reply,draft:get(a,'ownerShowingDraft'),submitted:a.submitted,frames:a.frames.length});
  return reply;
 }
 try{
  await say('show me homes in '+city+' under 650,000 with four bedrooms',[],'buyer','search');
  const address='9100 East Synthetic Finch Lane, '+city;
  a.setCurrent(origin+'/homes?embed=ace&qa=1&listing='+key,[],address);
  for(const t of ['request a showing tomorrow at 2 pm','email','QA Test Buyer','no'])await say(t);
  const before=get(a,'ownerShowingDraft');assert.equal(before.stage,'review');assert.equal(before.time,'14:00');assert.equal(before.contact,'email');assert.equal(a.submitted,0);
  const reply=await say(spec.parts,spec.gaps);
  const after=get(a,'ownerShowingDraft');
  if(spec.wantDay){const date=get(a,'ownerShowingDateTime('+JSON.stringify(spec.wantDay)+').date');assert.equal(after.date,date,'wrong date captured')}
  if(spec.time)assert.equal(after.time,spec.time,'wrong time captured');
  if(spec.contact)assert.equal(after.contact,spec.contact,'wrong contact preference captured');
  if(spec.ambiguous){assert.equal(after.date,before.date,'ambiguous day committed');assert.equal(after.time,before.time,'ambiguous time committed');assert.match(reply,/which|clarify|please confirm|did you mean|what (?:day|time)|what date/i,'ambiguity not clarified');}
  if(spec.recall){assert.deepEqual(after,before,'readback changed draft');assert.match(reply,/2:00 PM|2 pm|14:00/i,'did not repeat requested time')}
  if(spec.propertyRecall){assert.deepEqual(after,before,'address readback changed draft');assert.match(reply,/9100 East Synthetic Finch Lane/i,'did not repeat selected property')}
  if(spec.cancel)assert.equal(after.stage,undefined,'withdrawal did not cancel pending request');
  if(spec.distraction){assert.deepEqual(after,before);await say('okay I’m back');await say('yeah');assert.equal(a.submitted,0,'stale yes after distraction caused submit');}
  assert.equal(a.submitted,0,'unwanted showing request submission');assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Synthetic Finch Lane')),'private listing details leaked to model');
 }catch(e){error=e.message}
 rows.push({city,label:spec.label,pass:!error,error,turns,trace});
}
const fails=rows.filter(r=>!r.pass),group={};for(const r of rows){group[r.label]??={pass:0,fail:0};group[r.label][r.pass?'pass':'fail']++}
const fs=await import('node:fs');fs.writeFileSync('/tmp/ace31-showing-holdout-details.json',JSON.stringify(rows,null,2));console.log(JSON.stringify({total:rows.length,pass:rows.length-fails.length,fail:fails.length,turns:rows.reduce((n,r)=>n+r.turns,0),group,examples:fails.slice(0,15).map(r=>({label:r.label,error:r.error,tail:r.trace.slice(-1)}))},null,2));if(fails.length)process.exitCode=1;
