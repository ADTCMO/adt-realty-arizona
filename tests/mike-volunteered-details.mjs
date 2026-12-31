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

const detailCases=[
 {phrase:'my home has five bedrooms and three and a half bathrooms',facts:{beds:'5',baths:'3.5'},next:'stories'},
 {phrase:'it is four bedrooms two bathrooms and single story',facts:{beds:'4',baths:'2',stories:'1'},next:'pool'},
 {phrase:'my house is a single story with a finished basement and a private pool',facts:{stories:'1',basement:'Finished',pool:'Yes'},next:'bedsBaths'},
 {phrase:'we have four bedrooms two baths and a three car garage',facts:{beds:'4',baths:'2',garage:'3'},next:'stories'},
 {phrase:'my home has five bedrooms actually four bedrooms three bathrooms',facts:{beds:'4',baths:'3'},next:'stories'}
];
const cmaCases=[
 {phrase:'the roof is ten years old and the AC is five years old and we remodeled the kitchen',roof:true,ac:true,upgrades:true,stage:'cmaEmail',reply:/test email/i},
 {phrase:'the roof is original and we upgraded the master bathroom',roof:true,ac:false,upgrades:true,stage:'cmaSystems',reply:/how old is the AC/i},
 {phrase:'the AC was replaced five years ago and we remodeled the kitchen',roof:false,ac:true,upgrades:true,stage:'cmaSystems',reply:/how old is the roof/i},
 {phrase:'the roof is ten years old and the AC is five years old',roof:true,ac:true,upgrades:false,stage:'cmaUpgrades',reply:/major improvements|major upgrades/i},
 {phrase:'we remodeled the kitchen and upgraded the flooring',roof:false,ac:false,upgrades:true,stage:'cmaSystems',reply:/how old are the roof and AC/i}
];
const results=[];
for(const [i,city] of cities.entries())for(const j of [...Array(10).keys()]){
 const a=fake();await ready();let prev='',error='',turns=0,trace=[];const addr=(1600+i*10)+' Fictional Sample Drive, '+city+', AZ';
 async function talk(parts,gaps,g='seller',action='answer'){
  const transcript=capture(parts,gaps,a);a.plans.splice(0);
  a.plans.push({reply:g==='seller'?'What would you like to know about selling?':'What homes would you like to see?',goal:g,pending:'none',action});
  const n=await a.ask(transcript),reply=n.slice(prev.length).trim();prev=n;turns++;
  trace.push({transcript,reply,seller:seller(a),buyer:prefs(a)});return reply;
 }
 const full=()=>get(a,'sellerLookup');
 try{
  await talk(['well','I’m thinking about selling my home'],[4400]);
  if(j<5){
   const c=detailCases[j];
   await talk(['yeah um',c.phrase],[4300]);
   for(const [k,v] of Object.entries(c.facts))assert.equal(seller(a).facts[k],v,'volunteered fact not captured '+k);
   assert.equal(seller(a).address,'');
   // A back-and-forth topic pivot must not wipe the locally volunteered seller facts.
   await talk(['actually','I want to look for homes in '+city],[4500],'buyer');
   await talk(['yeah','I’d like a four bedroom home under $600,000'],[650],'buyer');
   await talk(['hang on','let’s go back to the value of my home'],[4600],'seller','valuation');
   await talk([addr.replace(/, /g,' ')],[]);await talk(['yes that’s correct'],[]);
   assert.equal(seller(a).address,addr);assert.equal(seller(a).detailKey,c.next,'ACE re-asked or skipped property information');
   for(const [k,v] of Object.entries(c.facts))assert.equal(seller(a).facts[k],v);
   assert.equal(prefs(a).beds,4);assert.equal(prefs(a).max,600000);
  }else{
   const c=cmaCases[j-5];
   await talk(['actually',c.phrase],[4500]);
   assert.equal(full().roofAnswered,c.roof);assert.equal(full().acAnswered,c.ac);assert.equal(full().upgradesAnswered,c.upgrades);
   // Requesting the CMA and confirming the address attaches the prior volunteered
   // condition details without sending anything.
   await talk(['I’d like you to make a market analysis'],[],'seller','cma');
   await talk([addr.replace(/, /g,' ')],[]);const reply=await talk(['yeah'],[]);
   assert.equal(seller(a).address,addr);assert.equal(seller(a).stage,c.stage,'repeated CMA conditions already answered');
   assert.equal(full().roofAnswered,c.roof);assert.equal(full().acAnswered,c.ac);assert.equal(full().upgradesAnswered,c.upgrades);
   assert.match(reply,c.reply);
   if(c.upgrades)assert.doesNotMatch(reply,/have you made any major upgrades/i);
  }
  assert.equal(a.submitted,0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Sample Drive')));
 }catch(e){error=e.message}
 results.push({city,j,group:j<5?'early seller facts survive pivot':'early CMA systems',pass:!error,error,turns,trace});
}
// A casual affirmative can confirm the address and give additional details.
for(const [i,city] of cities.entries())for(const spoken of [
 'yes that’s right and it has four bedrooms and three bathrooms',
 'yeah that is correct but it’s actually four beds and three baths',
 'yep and also it has four bedrooms and three bathrooms'
]){
 const a=fake();await ready();let error='',turns=0,trace=[];
 const addr=(1700+i*10)+' Fictional Sample Drive, '+city+', AZ';
 try{
  a.plans.push({reply:'What is your address?',action:'valuation',goal:'seller',pending:'none'});
  await a.ask('I want to know what my home is worth');turns++;
  await a.ask(addr.replace(/, /g,' '));turns++;
  const heard=capture([spoken],[],a);const reply=await a.ask(heard);turns++;trace.push({heard,reply,seller:seller(a)});
  assert.equal(seller(a).address,addr);assert.equal(seller(a).facts.beds,'4');assert.equal(seller(a).facts.baths,'3');assert.equal(seller(a).detailKey,'stories');
 }catch(e){error=e.message}
 results.push({city,group:'address yes plus facts',spoken,pass:!error,error,turns,trace});
}
// Guard against hypothetical improvements or buyer-only preferences polluting seller facts.
for(const city of cities)for(const phrase of [
 'What if I add a pool and a third garage before listing?',
 'Would remodeling the kitchen and replacing the roof make my home more valuable?',
 'I am looking to buy a single story home with four bedrooms in '+city,
 'I might replace the AC and remodel the kitchen before selling'
]){
 const a=fake();await ready();let error='',turns=0;
 try{
  await a.ask('I am thinking about selling my home');turns++;
  a.plans.push({reply:'Let’s talk about that.',action:'answer',goal:/buy/.test(phrase)?'buyer':'seller',pending:'none'});
  await a.ask(phrase);turns++;
  assert.deepEqual(seller(a).facts,{});const p=get(a,'sellerLookup');
  assert.equal(p.roofAnswered,false);assert.equal(p.acAnswered,false);assert.equal(p.upgradesAnswered,false);
 }catch(e){error=e.message}
 results.push({city,group:'hypothetical or purchase not seller fact',phrase,pass:!error,error,turns});
}

// An explicit change to another home must not attach earlier, unconfirmed facts.
for(const [i,city] of cities.entries())for(const route of ['valuation','cma']){
 const a=fake();await ready();let error='',turns=0,trace=[];
 const addr=(1801+i*10)+' Fictional Sample Drive, '+city+', AZ';
 try{
  await a.ask('I am thinking about selling my home');turns++;
  await a.ask('my home has five bedrooms and three baths');turns++;
  assert.equal(seller(a).facts.beds,'5');
  const phrase=route==='valuation'?'Actually I want the value of a different property':'Actually I want a market analysis for a different property';
  a.plans.splice(0);a.plans.push({reply:'What address?',action:route,goal:'seller',pending:'none'});
  await a.ask(phrase);turns++;
  assert.deepEqual(seller(a).facts,{});
  await a.ask(addr.replace(/, /g,' '));turns++;await a.ask('yeah');turns++;
  assert.equal(seller(a).address,addr);assert.deepEqual(seller(a).facts,{});
 }catch(e){error=e.message}
 results.push({city,group:'another property discards unbound facts',route,pass:!error,error,turns,trace});
}
// Exercise the real browser-local lookup entry point, not a faked completed value.
// A pending bridge can be cancelled, the user can pivot and return, and facts survive.
for(const [i,city] of cities.entries())for(const kind of ['switch','cancel','status','correction']){
 const a=fake();await ready();let error='',turns=0,trace=[];
 const addr=(1900+i*10)+' Fictional Sample Drive, '+city+', AZ';
 try{
  a.plans.push({reply:'What address?',action:'valuation',goal:'seller',pending:'none'});
  await a.ask('I want to know what my home is worth');turns++;
  await a.ask(addr.replace(/, /g,' '));turns++;await a.ask('yes');turns++;
  await a.ask('five bedrooms three and half baths');turns++;
  await a.ask('single story with a basement');turns++;
  await a.ask('yes and a three car garage');turns++;
  assert.equal(seller(a).stage,'lookup');assert.equal(get(a,'busy'),true);
  if(kind==='status'){
   const reply=await a.ask('is the estimate ready?');turns++;
   assert.match(reply,/still waiting for the estimate/);assert.equal(seller(a).stage,'lookup');assert.equal(get(a,'busy'),true);
   await a.ask('hold off');turns++;assert.equal(seller(a).stage,null);assert.equal(get(a,'busy'),false);
  }else if(kind==='cancel'){
   const reply=await a.ask('never mind');turns++;assert.match(reply,/paused the home-value lookup/);
   assert.equal(get(a,'busy'),false);assert.equal(seller(a).stage,null);
  }else if(kind==='correction'){
   const num=1950+i*10;await a.ask('actually the street number is '+num);turns++;
   assert.equal(seller(a).stage,'addressConfirm');assert.equal(get(a,'busy'),false);assert.equal(get(a,'sellerLookup.pendingAddress'),addr.replace(/^\d+/,num));
   assert.equal(seller(a).address,addr);
  }else{
   a.plans.splice(0);a.plans.push({reply:'What price range?',action:'answer',goal:'buyer',pending:'none'});
   await a.ask('actually I want to look at homes in '+city);turns++;
   assert.equal(get(a,'busy'),false);assert.equal(seller(a).stage,null);assert.equal(prefs(a).city,city);
   await a.ask('go back to the value of my home');turns++;
   assert.equal(seller(a).stage,'lookup');assert.equal(seller(a).address,addr);assert.equal(seller(a).facts.garage,'3');
   await a.ask('stop the estimate');turns++;assert.equal(get(a,'busy'),false);
  }
  assert.equal(a.submitted,0);assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Sample Drive')));
 }catch(e){error=e.message}
 results.push({city,group:'pending lookup can be interrupted',kind,pass:!error,error,turns,trace});
}

// Keep volunteered facts while answering a question about their importance;
// do not start a value intake merely because the fact affects valuation.
for(const city of cities){
 const a=fake();await ready();let error='',turns=0;
 try{
  await a.ask('I’m thinking about selling my home');turns++;
  a.plans.push({reply:'What address?',goal:'seller',action:'valuation',pending:'none'});
  const r=await a.ask('the roof is ten years old does that affect the value of my home?');turns++;
  const p=get(a,'sellerLookup');assert.equal(p.roofAnswered,true);assert.equal(p.stage,null);assert.match(r,/Features and condition matter/);
 }catch(e){error=e.message}
 results.push({city,group:'early fact plus value education',pass:!error,error,turns});
}
// Simulated live recognition must be able to listen while a pending local
// estimate is waiting. A busy CMA send or paid-model response remains locked.
for(const stage of ['lookup','cmaReview','details']){
 const f=speechFake();let error='';
 try{
  f.c.sellerCmaQaEnabled=true;f.c.sellerLookup.stage=stage;f.c.busy=true;f.c.buyerProfile={};f.c.unifiedConversation={goal:'seller'};
  f.run('routeSpokenBudget=()=>false;startHandsFree()');
  assert.equal(f.run('hfRec!==null'),stage==='lookup');
  if(stage==='lookup'){
   const r=f.recs.at(-1);r.onspeechstart();r.result('actually I want to look at homes in Gilbert',true);r.onspeechend();f.advance(4500);
   assert.deepEqual(f.asks,['actually I want to look at homes in Gilbert']);
  }else assert.deepEqual(f.asks,[]);
 }catch(e){error=e.message}
 results.push({group:'voice listening while local valuation pending',stage,pass:!error,error,turns:1});
}
const bad=results.filter(r=>!r.pass);
const fs=await import('node:fs');fs.writeFileSync(process.env.RESULTS||'/tmp/mike-volunteered-details.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({total:results.length,pass:results.length-bad.length,fail:bad.length,turns:results.reduce((n,r)=>n+r.turns,0),counts:Object.fromEntries([...new Set(bad.map(r=>r.error.split('\n')[0]))].map(e=>[e,bad.filter(r=>r.error.split('\n')[0]===e).length])),examples:bad.slice(0,3).map(r=>({j:r.j,group:r.group,city:r.city,error:r.error,tail:r.trace?.slice(-2)}))},null,2));if(bad.length)process.exitCode=1;
