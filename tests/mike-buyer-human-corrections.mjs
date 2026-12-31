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
 ['city rejection','not CITY, show me homes in ALT',{city:'ALT'}],
 ['city restart','CITY no wait ALT instead',{city:'ALT'}],
 ['city correction reversed','make it ALT not CITY',{city:'ALT'}],
 ['city choice unsupported','either CITY or ALT would work',{clarify:true,city:'CITY'}],
 ['city removed without replacement','I don’t want CITY anymore',{clarify:true,city:'CITY'}],
 ['story rejection','not two story single story homes',{story:1}],
 ['story reverse rejection','not single story two story homes',{story:2}],
 ['story flexible','single or two story either is fine',{story:null}],
 ['story optional','doesn’t have to be a single story',{story:null}],
 ['story dropped explicit','remove the story filter',{story:null}],
 ['bedroom rejection','not four bedrooms three bedrooms',{beds:3}],
 ['bedroom restart','four bedrooms no wait three bedrooms',{beds:3}],
 ['bedroom reversed correction','three bedrooms not four bedrooms',{beds:3}],
 ['bedroom unlabeled correction','four bedrooms actually three',{beds:3}],
 ['bedroom optional','I don’t care how many bedrooms anymore',{beds:null}],
 ['garage optional','garage doesn’t matter anymore',{garage:null}],
 ['garage rejected count','not three car garage two car garage',{garage:2}],
 ['bathroom count rejection','not three bathrooms two bathrooms',{baths:2}],
 ['pool optional casual','I don’t care about the pool anymore',{pool:null}],
 ['pool inclusive','include homes without a pool too',{pool:null}],
 ['pool reversed correction','no pool actually keep the private pool',{pool:'private'}],
 ['pool explicit exclusion unsupported','only show me homes with no pool',{clarify:true,pool:'private'}],
 ['budget rejected then cap','I don’t want to spend HIGH, cap it at MID',{max:'MID'}],
 ['budget new max unlabeled','I was thinking HIGH but now I can go to MORE',{max:'MORE'}],
 ['budget reversed correction','I meant MID not HIGH',{max:'MID'}],
 ['budget labeled correction','not HIGH, MORE max',{max:'MORE'}],
 ['new max explicit','actually raise my maximum to MORE',{max:'MORE'}],
 ['new lower max only','make my maximum MID',{max:'MID'}],
 ['mixed seller worth and buyer cap','my current home is worth $850,000 but change my buyer maximum to MORE',{max:'MORE'}],
 ['budget down payment separation','I might put $100,000 down but raise my maximum to MORE',{max:'MORE'}],
 ['two city pause','hang on I dropped my phone',{distraction:true}],
 ['ask to repeat preferences','what had I told you I’m looking for',{recall:true}]
];
const rows=[];
for(const [i,city] of ['Chandler','Gilbert','Mesa'].entries())for(const [label,raw,expected] of cases){
 const a=fake();await ready();let error='',trace=[],turns=0,prev='';
 const alt=['Gilbert','Scottsdale','Tempe'][i],high=650000+i*25000,mid=high-20000,more=high+50000;
 const substitutions={CITY:city,ALT:alt,HIGH:'$'+high.toLocaleString('en-US'),MID:'$'+mid.toLocaleString('en-US'),MORE:'$'+more.toLocaleString('en-US')};
 const t=raw.replace(/\b(CITY|ALT|HIGH|MID|MORE)\b/g,x=>substitutions[x]);
 async function say(parts,gaps=[],action='answer'){
  const text=capture(Array.isArray(parts)?parts:[parts],gaps,a);a.plans.splice(0);a.plans.push({reply:'Could you say a little more?',goal:'buyer',pending:'none',action});const result=await a.ask(text),reply=result.slice(prev.length).trim();prev=result;turns++;trace.push({text,reply,prefs:prefs(a),searches:events(a).length,latest:latest(a)});return reply;
 }
 try{
  await say('show me homes in '+city+' single story with four bedrooms three bathrooms a three car garage and a private pool under $'+high.toLocaleString('en-US'),[],'search');
  const before=prefs(a),prior=events(a).length;
  assert.equal(before.city,city);assert.equal(before.max,high);assert.equal(before.beds,4);assert.equal(before.story,1);assert.equal(before.pool,'private');
  const reply=await say(t,[],'answer');
  const after=prefs(a);
  for(const [field,value] of Object.entries(expected)){
   if(['clarify','distraction','recall'].includes(field))continue;
   const val=value==='ALT'?alt:value==='CITY'?city:value==='MID'?mid:value==='MORE'?more:value===null?undefined:value;
   assert.equal(after[field],val,'wrong '+field+' retained or refined');
  }
  if(expected.clarify){assert.equal(events(a).length,prior,'unsupported or ambiguous constraint silently ran search');assert.match(reply,/clarify|which|do you mean|would you|can.t|not supported|doesn.t|tell me|what city|please/i,'ambiguity not highlighted');}
  if(expected.distraction){assert.deepEqual(after,before);assert.equal(events(a).length,prior);assert.match(reply,/take your time/i);}
  if(expected.recall){assert.deepEqual(after,before);assert.equal(events(a).length,prior);assert.match(reply,new RegExp(city,'i'),'did not give remembered search criteria (model stub may require separate live test)');}
  // Changes to one filter should never erase other confirmed constraints.
  if(!('city' in expected))assert.equal(after.city,before.city);
  if(!('max' in expected))assert.equal(after.max,before.max);
  if(!('beds' in expected))assert.equal(after.beds,before.beds);
  assert.equal(a.submitted,0);
 }catch(e){error=e.message}
 rows.push({city,label,pass:!error,error,turns,trace});
}
const fails=rows.filter(r=>!r.pass),group={};for(const r of rows){group[r.label]??={pass:0,fail:0};group[r.label][r.pass?'pass':'fail']++}
const fs=await import('node:fs');fs.writeFileSync('/tmp/ace31-buyer-correction-details.json',JSON.stringify(rows,null,2));console.log(JSON.stringify({total:rows.length,pass:rows.length-fails.length,fail:fails.length,turns:rows.reduce((n,r)=>n+r.turns,0),group,examples:fails.slice(0,20).map(r=>({label:r.label,error:r.error,tail:r.trace.slice(-1)}))},null,2));if(fails.length)process.exitCode=1;
