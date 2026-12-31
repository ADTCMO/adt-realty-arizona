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
 {label:'negated bedroom count',parts:['no not five bedrooms','four bedrooms'],gaps:[1050],field:'beds',expected:'4'},
 {label:'mid-sentence bedroom restart',parts:['five bedrooms','no wait four bedrooms'],gaps:[1050],field:'beds',expected:'4'},
 {label:'explicit bedroom correction',parts:['five bedrooms','actually four bedrooms'],gaps:[1150],field:'beds',expected:'4'},
 {label:'reverse correction order',parts:['not four bedrooms','five bedrooms'],gaps:[1050],field:'beds',expected:'5'},
 {label:'uncertain bedroom count',parts:['it might be four or five bedrooms'],gaps:[],field:'beds',expected:'5',clarify:true},
 {label:'negated bathroom count',parts:['not three baths','two and a half baths'],gaps:[1100],field:'baths',expected:'2.5'},
 {label:'bathroom restart',parts:['three bathrooms','hold on two bathrooms'],gaps:[1100],field:'baths',expected:'2'},
 {label:'correction without repeated unit',parts:['three and a half bathrooms','sorry two and a half'],gaps:[1100],field:'baths',expected:'2.5'},
 {label:'explicit bathroom correction',parts:['three bathrooms','actually two bathrooms'],gaps:[1100],field:'baths',expected:'2'},
 {label:'seller bedroom recall',parts:['what did I tell you for the number of bedrooms'],gaps:[],field:'beds',expected:'5',recall:/\b(?:5|five) bedrooms?\b|bedrooms?[: ]+5\b/i},
 {label:'seller bathroom recall',parts:['remind me how many bathrooms I said my house has'],gaps:[],field:'baths',expected:'3',recall:/\b(?:3|three) bathrooms?\b|bathrooms?[: ]+3\b/i},
 {label:'seller address recall',parts:['what address did I give you'],gaps:[],field:'beds',expected:'5',addressRecall:true},
];
const rows=[];
for(const [i,city] of cities.entries())for(const spec of cases){
 const a=fake();await ready();let error='',trace=[],turns=0,prev='';
 const address=(1400+i*20)+' Fictional Sample Drive, '+cities[(i+1)%cities.length]+', AZ';
 async function say(parts,gaps=[],goal='general',action='answer'){
  const utterance=capture(Array.isArray(parts)?parts:[parts],gaps,a);a.plans.splice(0);a.plans.push({reply:'Could you say a little more?',goal,pending:'none',action});
  const result=await a.ask(utterance),reply=result.slice(prev.length).trim();prev=result;turns++;trace.push({utterance,reply,seller:seller(a),buyer:prefs(a),calls:a.models.length});
  return reply;
 }
 try {
  await say('show me homes in '+city+' under 650,000 with four bedrooms',[],'buyer','search');const criteria=prefs(a);assert.equal(criteria.city,city);assert.equal(criteria.beds,4);assert.equal(criteria.max,650000);
  await say(['actually','I want to know what my home is worth'],[4200],'seller','valuation');
  await say(address.replace(/, /g,' '),[],'seller');await say('yeah that’s right',[],'seller');
  await say(['five bedrooms','three bathrooms'],[1100],'seller');assert.equal(seller(a).facts.beds,'5');assert.equal(seller(a).facts.baths,'3');
  // A distraction and switching subjects cannot erase information we have already confirmed.
  await say('oh shit I spilled my coffee',[],'seller');await say('okay I’m back',[],'seller');
  await say(['hang on','show me homes in '+city+' under 650,000'],[4200],'buyer','search');
  await say(['actually','go back to the value of my home'],[4200],'seller');
  assert.equal(seller(a).address,address);assert.equal(seller(a).facts.beds,'5');assert.equal(seller(a).facts.baths,'3');
  let reply;
  try {reply=await say(spec.parts,spec.gaps,'seller');} catch(e){throw Error('speech timing: '+e.message)}
  assert.equal(seller(a).facts[spec.field],spec.expected,'incorrectly retained '+spec.field+' after correction');
  assert.deepEqual(prefs(a),criteria,'prior buyer filter contaminated');
  assert.equal(seller(a).address,address);
  if(spec.clarify)assert.match(reply,/clarify|which|how many bedrooms|not sure|confirm|four or five/i,'ambiguous detail not explicitly clarified');
  if(spec.recall)assert.match(reply,spec.recall,'did not read back retained detail');
  if(spec.addressRecall)assert.match(reply,new RegExp(address.split(',')[0]),'did not read back retained address');
  await say('okay go back to my home search in '+city,[],'buyer','search');
  await say('now go back to the value of my home',[],'seller');
  assert.equal(seller(a).address,address);assert.equal(seller(a).facts[spec.field],spec.expected,'corrected detail lost after another topic switch');
  assert.equal(a.submitted,0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Sample Drive')),'private address sent to model substitute');
 }catch(e){error=e.message}
 rows.push({city,label:spec.label,pass:!error,error,turns,trace});
}
const fails=rows.filter(r=>!r.pass);const group={};for(const r of rows){group[r.label]??={pass:0,fail:0};group[r.label][r.pass?'pass':'fail']++}
const fs=await import('node:fs');fs.writeFileSync(process.env.RESULTS||'/tmp/ace31-memory-holdout-details.json',JSON.stringify(rows,null,2));
console.log(JSON.stringify({total:rows.length,pass:rows.length-fails.length,fail:fails.length,turns:rows.reduce((n,r)=>n+r.turns,0),group,examples:fails.slice(0,12).map(r=>({label:r.label,error:r.error,tail:r.trace.slice(-1)}))},null,2));
if(fails.length)process.exitCode=1;
