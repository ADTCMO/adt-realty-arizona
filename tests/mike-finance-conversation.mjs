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
const prices=[
 ['what would a payment be on a $580,000 home',580000],
 ['can you calculate my payment on a five hundred eighty thousand dollar home',580000],
 ['what would the monthly payment be on a 550 thousand dollar home',550000],
 ['estimate my mortgage payment on $625,000',625000]
];
const terms=[
 ['yeah five percent down',5,'let’s use six and a half percent',6.5,'yeah thirty year fixed',30],
 ['I would put down ten percent',10,'six point two five percent',6.25,'fifteen years',15],
 ['twenty percent down',20,'at seven percent',7,'twenty years',20],
 ['I’m thinking three percent down',3,'rate is six percent',6,'30 years',30]
];
const results=[];
for(const city of cities)for(const [pi,[open,price]] of prices.entries())for(const [ti,[down,pct,rateText,rate,termText,term]] of terms.entries()){
 const a=fake();await ready();let error='',prior='',turns=0,trace=[];
 const p=()=>get(a,'state.paymentPlan||{}');
 async function talk(parts,gaps,goal='buyer',action='answer'){
  const transcript=capture(parts,gaps,a);
  a.plans.splice(0);a.plans.push({reply:goal==='buyer'?'Let’s discuss your home search.':'Let’s discuss selling.',goal,pending:'none',action});
  const n=await a.ask(transcript),reply=n.slice(prior.length).trim();prior=n;turns++;trace.push({transcript,reply,payment:p(),seller:seller(a),buyer:prefs(a),model:a.models.length});return reply;
 }
 try{
  await talk(['show me homes in '+city,'with four bedrooms between 500,000 and 650,000'],[1800],'buyer','search');
  const criteria=prefs(a);assert.equal(criteria.city,city);assert.equal(criteria.max,650000);
  let n=a.models.length;
  await talk([open],[],'buyer','payment');
  assert.equal(p().price,price,'explicit purchase price was ignored');assert.equal(p().next,'down');assert.equal(a.models.length,n,'payment figures sent to model');
  await talk([down],[]);assert.equal(p().downPct,pct);assert.equal(a.models.length,n);
  // The person changes their mind and starts seller intake midway through the loan worksheet.
  await talk(['actually','I want to know what my home is worth'],[4600],'seller','valuation');
  assert.equal(p().active,false,'payment worksheet stayed active during seller intake');
  const addr='123 Fictional Sample Drive '+city+' Arizona';
  await talk([addr],[],'seller');await talk(['yeah that’s right'],[],'seller');
  await talk(['five bedrooms','three and a half baths'],[2200],'seller');
  assert.equal(seller(a).facts.beds,'5');
  n=a.models.length;
  await talk(['hang on','go back to the mortgage payment'],[4500],'buyer','payment');
  assert.equal(p().price,price);assert.equal(p().downPct,pct);assert.equal(seller(a).stage,null,'seller intake not suspended on return to payment');
  assert.equal(a.models.length,n);
  await talk([rateText],[]);assert.equal(p().rate,rate);assert.equal(p().next,'term');assert.equal(a.models.length,n);
  const result=await talk([termText],[]);assert.equal(p().term,term);assert.equal(p().next,'done');assert.match(result,/principal and interest/);
  const months=term*12,r=rate/1200,principal=price*(1-pct/100),amount=principal*r/(1-Math.pow(1+r,-months));
  assert.match(result,new RegExp(Math.round(amount).toLocaleString('en-US').replace(/,/g,',')));
  assert.equal(a.models.length,n);assert.deepEqual(prefs(a),criteria);
  await talk(['okay','show me homes in '+city+' under 700,000'],[550],'buyer','search');
  assert.equal(p().active,false);assert.equal(latest(a).max,700000);
  n=a.models.length;
  await talk(['actually','go back to my payment'],[4500],'buyer','payment');
  assert.equal(p().price,price);assert.equal(p().rate,rate);assert.equal(p().term,term);
  const revised=await talk(['what if I put fifteen percent down instead'],[]);assert.equal(p().downPct,15);assert.match(revised,/principal and interest/);assert.equal(a.models.length,n);
  assert.equal(prefs(a).max,700000);assert.equal(seller(a).facts.beds,'5');assert.equal(a.submitted,0);
  assert.ok(a.models.every(x=>!JSON.stringify(x).includes('Fictional Sample Drive')));
 }catch(e){error=e.message}
 results.push({city,pi,ti,pass:!error,error,turns,trace});
}

for(const city of cities)for(const kind of ['monthly target','shorthand clarify','ambiguous down','explicit percentage not rate','new property not previous price','VA consent','local speech safety','colloquial spoken price','clock-shaped price']){
 const a=fake();await ready();let error='',turns=0,trace=[];
 const p=()=>get(a,'state.paymentPlan||{}');
 async function ask(t,goal='buyer',action='answer'){a.plans.splice(0);a.plans.push({reply:'Let’s talk about that.',goal,pending:'none',action});turns++;const r=await a.ask(t);trace.push({t,r,payment:p(),buyer:prefs(a)});return r;}
 try{
  await ask('show me homes in '+city+' under $650,000','buyer','search');const prior=prefs(a);
  if(kind==='monthly target'){
   await ask('I can spend three thousand dollars a month and I have twenty thousand dollars saved');
   assert.equal(get(a,'buyerProfile.monthly'),3000);assert.equal(get(a,'buyerProfile.saved'),20000);assert.deepEqual(prefs(a),prior);
   const r=await ask('can you figure my monthly payment at $4,500','buyer','payment');assert.match(r,/target monthly housing payment/);
   assert.equal(p().price,undefined);assert.equal(p().candidate,undefined);assert.deepEqual(prefs(a),prior);assert.equal(get(a,'buyerProfile.monthly'),3000);
   await ask('yeah that sounds good');assert.equal(get(a,'buyerProfile.monthly'),4500);assert.deepEqual(prefs(a),prior);
   await ask('can you figure my monthly payment at $5,000','buyer','payment');
   await ask('who do you work for');await ask('yeah');assert.equal(get(a,'buyerProfile.monthly'),4500,'unrelated acknowledgement confirmed stale monthly offer');
  }else if(kind==='colloquial spoken price'){
   await ask('what would a payment be on a five fifty thousand dollar home','buyer','payment');assert.equal(p().price,550000);assert.equal(p().candidate,undefined);
  }else if(kind==='clock-shaped price'){
   await ask('what would a payment be on a 5:50 home','buyer','payment');assert.equal(p().candidate,550000);assert.equal(p().price,undefined);
  }else if(kind==='shorthand clarify'){
   await ask('what would a payment be on 580','buyer','payment');assert.equal(p().candidate,580000);assert.equal(p().price,undefined);
   await ask('nope');assert.equal(p().candidate,undefined);assert.equal(p().price,undefined);
   await ask('550 thousand');assert.equal(p().price,550000);assert.equal(p().next,'down');
  }else{
   await ask('estimate my mortgage payment on a $580,000 home','buyer','payment');assert.equal(p().price,580000);
   if(kind==='ambiguous down'){
    const r=await ask('five');assert.match(r,/percentage down or a dollar amount/);assert.equal(p().down,undefined);assert.equal(p().downPct,undefined);
    await ask('five percent down');assert.equal(p().downPct,5);assert.equal(p().rate,undefined);
   }else if(kind==='explicit percentage not rate'){
    await ask('let’s use five percent down');assert.equal(p().downPct,5);assert.equal(p().rate,undefined);
   }else if(kind==='new property not previous price'){
    for(const t of ['five percent down','at six percent','thirty years'])await ask(t);
    assert.equal(p().next,'done');await ask('what would the payment be on that one');assert.equal(p().price,undefined);assert.equal(p().next,'price');assert.equal(p().candidate,undefined);
   }else if(kind==='VA consent'){
    await ask('I’m using my VA loan');assert.equal(p().program,'VA');assert.equal(p().down,undefined);assert.equal(p().next,'down');
    await ask('that sounds good');assert.equal(p().down,0);assert.equal(p().rate,undefined);
   }else{
    const raw='That’s approximately $3,142 per month in principal and interest.';
    const info=JSON.parse(vm.runInContext('JSON.stringify(ownerVoiceText('+JSON.stringify(raw)+',{spokenFallback:paymentVoiceFallback({state:{next:"done"},card:{payment:3142}})}))',a.c));
    assert.doesNotMatch(info.text,/3,142|3142/);assert.match(info.text,/principal and interest payment/);
   }
  }
  assert.equal(a.submitted,0);assert.equal(latest(a).max,650000);
 }catch(e){error=e.message}
 results.push({city,group:kind,pass:!error,error,turns,trace});
}
const bad=results.filter(r=>!r.pass);const fs=await import('node:fs');fs.writeFileSync(process.env.RESULTS||'/tmp/mike-finance-conversation.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({total:results.length,pass:results.length-bad.length,fail:bad.length,turns:results.reduce((n,r)=>n+r.turns,0),counts:Object.fromEntries([...new Set(bad.map(r=>r.error.split('\n')[0]))].map(e=>[e,bad.filter(r=>r.error.split('\n')[0]===e).length])),examples:bad.slice(0,3).map(x=>({city:x.city,pi:x.pi,ti:x.ti,error:x.error,tail:x.trace.slice(-2)}))},null,2));if(bad.length)process.exitCode=1;
