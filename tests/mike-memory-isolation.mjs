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

const variants=[
 ['my home is in CITY with five bedrooms and a three car garage what should I do before listing','nah','actually the street number is NUMBER','No'],
 ['my house in CITY has five bedrooms and a three car garage should I stage it','nope','sorry the house number is NUMBER','No'],
 ['my property is in CITY and has five bedrooms and a three car garage what happens if I list','not anymore','the address number is NUMBER','No'],
 ['I plan to sell my home in CITY it has five bedrooms and a three car garage','we sure do','actually change the street number to NUMBER','Yes'],
 ['my current house in CITY has five bedrooms and a three car garage what do you recommend before I sell','you bet','sorry the street number is NUMBER','Yes'],
 ['my home in CITY has five bedrooms and a three car garage is staging worth it','yup','the house number should be NUMBER','Yes'],
 ['our home in CITY has five bedrooms and a three car garage do we have to fix everything before we list','yeah but it is a community pool','the street number should be NUMBER','No'],
 ['my house has five bedrooms and a three car garage in CITY I want to learn about selling','just a community pool','change the house number to NUMBER','No']
];
const results=[];
for(const [i,city] of cities.entries())for(const [j,[sellerPhrase,poolReply,numCorrection,poolExpected]] of variants.entries()){
 const a=fake();await ready();let prev='',error='',turns=0,trace=[];
 const sellerCity=cities[(i+1)%cities.length],addr=(1301+i*10)+' Fictional Example Drive, '+sellerCity+', AZ',newNum=1351+i*10,newAddr=addr.replace(/^\d+/,String(newNum));
 const initial={city,min:550000,max:600000,beds:4,story:1,pool:'private'};
 async function talk(parts,gaps,g='general',action='answer'){
  const transcript=capture(parts,gaps,a);a.plans.splice(0);
  a.plans.push({reply:g==='buyer'?'What homes do you want to see?':'Let’s discuss that.',goal:g,pending:'none',action});
  const n=await a.ask(transcript),reply=n.slice(prev.length).trim();prev=n;turns++;
  trace.push({transcript,reply,seller:seller(a),buyer:prefs(a),searches:events(a).length});return reply;
 }
 try{
  await talk(['show me homes in '+city,'single story four bedrooms with a pool between 550,000 and 600,000'],[1900],'buyer','search');
  assert.deepEqual(prefs(a),initial);assert.equal(events(a).length,1);
  await talk(['actually','I’m thinking about selling my home'],[4600],'seller');
  // A description of their sale property must not modify their next-home criteria.
  await talk([sellerPhrase.replace('CITY',sellerCity)],[],'seller');
  assert.deepEqual(prefs(a),initial,'seller property description changed buyer filter');
  assert.equal(events(a).length,1);
  // Educational question is not permission to start valuation even if model suggests it.
  const val=await talk(['hang on','does a private pool affect the value of my home'],[4400],'seller','valuation');
  assert.equal(seller(a).stage,null,'education launched unwanted valuation');
  assert.doesNotMatch(val,/what’s the property address/i);
  await talk(['yeah um','I want to know what my home is worth'],[4300],'seller','valuation');
  await talk([addr.replace(/, /g,' ')],[],'seller');await talk(['yes that’s right'],[],'seller');
  assert.equal(seller(a).address,addr);
  // Preaddress facts, if already retained, should not need repetition.
  if(!seller(a).facts.baths)await talk(['five bedrooms','three bathrooms'],[2200],'seller');
  await talk(['actually four bedrooms not five'],[],'seller');
  await talk(['single story with','a basement'],[2200],'seller');
  // Seller facts may already include garage; the mock valuation bridge is not
  // available in this harness, so keep garage open for this private-memory test.
  // No valuation lookup or real network request may occur.
  assert.equal(seller(a).detailKey,'pool');
  await talk([poolReply],[],'seller');
  assert.equal(seller(a).facts.pool,poolExpected,'casual pool answer not recognized');
  assert.equal(seller(a).facts.beds,'4');
  assert.deepEqual(prefs(a),initial,'seller correction altered buyer criteria');
  await talk(['okay','let’s go back to the houses we were looking at'],[800],'buyer');
  await talk(['show me the homes we were looking at'],[],'buyer','search');
  assert.equal(latest(a).city,city);assert.equal(latest(a).beds,4);assert.equal(latest(a).pool,'private');
  await talk(['actually make the maximum 650,000'],[],'buyer','search');
  assert.equal(latest(a).max,650000);assert.equal(latest(a).city,city);
  await talk(['wait','go back to the value of my home'],[4400],'seller');
  assert.equal(seller(a).address,addr);assert.equal(seller(a).facts.beds,'4');
  await talk([numCorrection.replace('NUMBER',newNum)],[],'seller');
  assert.equal(seller(a).stage,'addressConfirm','street number correction not routed to confirmation');
  assert.equal(seller(a).address,addr,'uncertain correction committed before confirmation');
  assert.equal(get(a,'sellerLookup.pendingAddress'),newAddr);
  await talk(['yeah that’s correct'],[],'seller');
  assert.equal(seller(a).address,newAddr);assert.equal(seller(a).stage,'details');
  assert.deepEqual(seller(a).facts,{},'new property inherited old facts');
  assert.equal(prefs(a).city,city);assert.equal(prefs(a).max,650000);assert.equal(prefs(a).beds,4);
  assert.equal(a.submitted,0);
  assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Example Drive')&&!JSON.stringify(x).includes('street number is '+newNum)),'private address or correction leaked');
 }catch(e){error=e.message}
 results.push({city,sellerCity,j,turns,pass:!error,error,trace});
}

for(const [i,city] of cities.entries())for(const j of [0,1,2,3,4,5]){
 const ac=fake();await ready();let error='',turns=0,trace=[];
 const ownerCity=cities[(i+1)%cities.length];
 const parts=[
  ['My home in '+ownerCity+' has five bedrooms and a three car garage but','I want to buy a house in '+city+' with four bedrooms under $650,000'],
  ['my current home in '+ownerCity+' has a pool but','I want to see homes in '+city+' with four bedrooms under $650,000'],
  ['my house in '+ownerCity+' is a two story but','I want to look at single story homes in '+city+' with four bedrooms under $650,000'],
  ['my current home is in '+ownerCity+' with five bedrooms but','show me homes in '+city+' with four bedrooms under $650,000'],
  ['show me homes in '+city+' with four bedrooms under $650,000 while','I sell my home in '+ownerCity+' with five bedrooms and a three car garage'],
  ['I want to see homes in '+city+' with four bedrooms under $650,000 but','my home in '+ownerCity+' has five bedrooms and a pool']
 ][j];
 try{
  const transcript=capture(parts,[j===4?1900:3000],ac);
  ac.plans.push({reply:'What homes do you want to see?',action:'search',goal:'both',pending:'none'});
  const reply=await ac.ask(transcript);turns++;trace.push({transcript,reply,buyer:prefs(ac)});
  assert.equal(prefs(ac).city,city);assert.equal(prefs(ac).beds,4);assert.equal(prefs(ac).max,650000);
  assert.equal(prefs(ac).garage,undefined);assert.equal(prefs(ac).pool,undefined);
  if(j===2)assert.equal(prefs(ac).story,1);else assert.equal(prefs(ac).story,undefined);
  if(j===0){assert.equal(events(ac).length,0);ac.plans.push({reply:'What homes do you want to see?',action:'answer',goal:'buyer',pending:'none'});await ac.ask('yeah that would be great');turns++;}
  assert.equal(events(ac).length,1);assert.equal(latest(ac).city,city);assert.equal(latest(ac).beds,4);
  assert.equal(latest(ac).garage,undefined);assert.equal(latest(ac).pool,undefined);
 }catch(e){error=e.message}
 results.push({city,sellerCity:ownerCity,j,turns,group:'two aims in one spoken sentence',pass:!error,error,trace});
}
const bad=results.filter(r=>!r.pass);
const fs=await import('node:fs');fs.writeFileSync(process.env.RESULTS||'/tmp/mike-memory-isolation.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({total:results.length,pass:results.length-bad.length,fail:bad.length,turns:results.reduce((n,r)=>n+r.turns,0),counts:Object.fromEntries([...new Set(bad.map(r=>r.error.split('\n')[0]))].map(e=>[e,bad.filter(r=>r.error.split('\n')[0]===e).length])),examples:bad.slice(0,3).map(r=>({j:r.j,city:r.city,error:r.error,tail:r.trace.slice(-2)}))},null,2));if(bad.length)process.exitCode=1;
