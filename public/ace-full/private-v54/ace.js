'use strict';
const widgetMode=new URLSearchParams(location.search).get('widget')==='1';
const idxMode=true;
globalThis.ACE_PRODUCTION_LIVE=document.body.dataset.productionLive==='1';
const idxEmbedded=true;
if(widgetMode)document.body.classList.add('ace-widget');
const q=id=>document.getElementById(id), money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v);
const buyerGuide='https://www.nar.realtor/the-facts/consumer-guide-to-written-buyer-agreements';
const homes=[];
let faqModalOpen=false;
let quietChat=globalThis.ACE_PRODUCTION_LIVE;
let presetSpeechPending=false,hasVisitorTurn=false,presetVoiceEpoch=0;
let state={name:'',questions:[],filters:{},results:[],mode:null,finance:{},topics:new Set(),home:null,requested:null,contact:{},pending:null,share:false,sms:false},voice=false;
function elem(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el}
function action(container,label,cb){const b=elem('button','',label);b.type='button';b.onclick=cb;container.append(b);return b}
function suggest(arr){q('suggest').replaceChildren();if(widgetMode)return;arr.forEach(t=>action(q('suggest'),t,()=>ask(t)))}
function revealInConversation(el,align='end'){requestAnimationFrame(()=>{const pane=q('conversation');if(!el||!pane)return;if(!document.body.classList.contains('active-chat')){el.scrollIntoView({block:'nearest',behavior:'smooth'});return;}const r=el.getBoundingClientRect(),p=pane.getBoundingClientRect(),top=pane.scrollTop+r.top-p.top,bottom=top+r.height;const target=align==='start'?top-10:bottom-pane.clientHeight+16;pane.scrollTo({top:Math.max(0,target),behavior:'smooth'});});}
function scrollLatest(){const pane=q('conversation'),last=pane.lastElementChild;if(!last)return;revealInConversation(last,'end');}
function ownerTrackRepeatedPrompt(who,text,opts){
 if(!widgetMode||!unifiedMode||!sellerCmaQaEnabled)return null;
 if(who==='you'){state.loopUserTurn=(state.loopUserTurn||0)+1;return null;}
 const turn=state.loopUserTurn||0;
 if(!/\?\s*$/.test(text)||opts.silent){state.loopQuestion='';state.loopCount=0;return null;}
 const key=String(text).trim().replace(/\s+/g,' ');
 if(state.loopQuestion!==key){state.loopQuestion=key;state.loopCount=1;}
 else if(state.loopLastTurn!==turn)state.loopCount=(state.loopCount||1)+1;
 state.loopLastTurn=turn;
 if(state.loopCount<3)return null;
 state.incidentalPause=true;
 // Keep the original question visible, plus any existing controls, without
 // sending its potentially private values through the speech service.
 return {text:"I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics. "+text,opts:{...opts,localOnly:true,privateAddress:false,voiceTicket:undefined,spokenFallback:"I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics."}};
}
// Only visible, reviewed conversation text can be shared with the brokerage.
let sharedVisibleTurns=[],sharedVisibleLength=0,sharedVisibleOverflow=false;
function visibleShareTurn(who,raw,opts={}){
 const original=String(raw||'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ').trim();if(!original)return;
 const prior=sharedVisibleTurns.at(-1)||'',privateTopic=/\b(?:social security|ssn|password|passcode|pin number|routing number|bank account|credit card number|account number|credit score|gross income|annual income|monthly income|salary|debt payments|credit card payments|tax returns|monthly debt|mortgage payoff|loan balance|financial worksheet|private financial|income and debts|savings|down payment)\b/i;
 let text=original;
 if(opts.localListingFact)text='[Listing information displayed on the site; not copied into the conversation note]';
 else if(privateTopic.test(text)&&(/\d/.test(text)||who==='you'))text='[Private financial or account details omitted]';
 else if(who==='you'&&privateTopic.test(prior)&&/[\d$]/.test(text))text='[Private financial details omitted]';
 else text=text.replace(/\b\d{3}[- ]\d{2}[- ]\d{4}\b/g,'[Private identifier omitted]').replace(/\b(?:\d[ -]?){13,19}\b/g,'[Private identifier omitted]').replace(/https?:\/\/\S+/gi,'[Link omitted]');
 const line=(who==='you'?'You: ':'ACE: ')+text;if(sharedVisibleLength+line.length+1>16000){sharedVisibleOverflow=true;return;}sharedVisibleTurns.push(line);sharedVisibleLength+=line.length+1;
}
function reviewConversation(d){d.reviewedConversation=sharedVisibleOverflow?'':sharedVisibleTurns.join('\n');d.reviewedShareLength=sharedVisibleTurns.length;if(d.shareConversation===undefined)d.shareConversation=!!d.reviewedConversation;if(!d.reviewedConversation)d.shareConversation=false;}
function conversationReviewCard(card,d,showing=false){
 if(!d.reviewedConversation){if(sharedVisibleOverflow)card.append(elem('p','fine','Conversation is too long to attach automatically. You can submit the request details only.'));return;}
 const label=elem('label','fine'),check=elem('input');check.type='checkbox';check.checked=d.shareConversation===true;const revision=d.reviewRevision;check.addEventListener('change',()=>{if(d.reviewRevision===revision)d.shareConversation=check.checked;});label.append(check,elem('span','',showing?' Include the reviewed conversation and showing follow-up answers with my request':' Include the reviewed conversation with my request'));
 const details=elem('details','fine'),heading=elem('summary','','Preview the conversation shared with ADT Realty'),body=elem('pre','',d.reviewedConversation);body.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;font:inherit;border:1px solid #cad5e3;padding:8px;';details.append(heading,body);
 card.append(label,details,elem('p','fine','Only visible conversation text shown here will be included if selected. Private financial and account details are omitted. You can uncheck this and send the request details only.'));
}
function reviewedConversationFields(d){return d.shareConversation===true&&d.reviewedConversation?{transcript:d.reviewedConversation}:{};}
function msg(who,text,opts={}){if(who!=='you'&&presetSpeechPending&&!opts.silent){presetSpeechPending=false;opts={...opts,forceSpeech:true};}if(who!=='you')privateAgentOffer=/\b(?:would you like|do you want)\b.{0,70}\b(?:connect with an agent|connect you with (?:a |an |the )?(?:real |ADT )?agent|arrange (?:a )?(?:call|agent contact)|listing consultation)\b/i.test(text);const repeated=ownerTrackRepeatedPrompt(who,text,opts);if(repeated){text=repeated.text;opts=repeated.opts;}if(who!=='you'&&nextAck){const ack=nextAck;nextAck='';if(ack&&!text.toLowerCase().startsWith(ack.toLowerCase()))text=ack+' '+text;}if(!opts.localOnly&&typeof dialogue!=='undefined'&&!state.pending&&!(who==='you'&&(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)||/^\+?[\d ()-]{10,20}$/.test(text)||/^(?:my name is |call me )/i.test(text)))){let safe=String(text).slice(0,350);if(state.name)safe=safe.replace(new RegExp('\\b'+state.name.replace(/[^a-z]/gi,'')+'\\b','gi'),'[first name]');dialogue.push({role:who==='you'?'user':'assistant',content:safe});dialogue=dialogue.slice(-10);}const row=elem('div','message '+(who==='you'?'you':'ace'));if(who!=='you')row.append(elem('div','badge','ACE'));const box=elem('div','bubble');box.append(elem('p','',text));if(opts.source){const a=elem('a','',opts.source.label);a.href=opts.source.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a)}if(opts.render)opts.render(box);if(who!=='you'&&privateHero?.offerQueued){privateHero.offerQueued=false;privateHero.offered=true;const tip=elem('div','data-card');tip.append(elem('p','fine','Your work or service may make the ADT Realty Community Heroes program worth exploring. Eligibility and savings vary.'));action(tip,'Learn about Community Heroes',()=>void ask('What is ADT Realty Community Heroes?'));box.append(tip);}if(opts.choices){const bar=elem('div','actions');opts.choices.forEach(choice=>action(bar,choice[0],choice[1]));box.append(bar)}row.append(box);q('conversation').append(row);if(globalThis.ACE_PRODUCTION_LIVE)visibleShareTurn(who,text,opts);if(!opts.silent&&who!=='you'&&!faqModalOpen&&(!globalThis.ACE_PRODUCTION_LIVE||!quietChat)&&(voice||handsFree||opts.forceSpeech)&&(window.speechSynthesis||ownerSpeechEnabled||opts.forceSpeech))speakAce(text,{privateAddress:opts.privateAddress,spokenFallback:opts.spokenFallback,voiceTicket:opts.voiceTicket,localListingFact:opts.localListingFact,listingDisclosureUrl:opts.localListingFact?opts.source?.url:undefined,forceSpeech:opts.forceSpeech===true});return box}
const say=(text,opts={})=>msg('ace',text,opts);
const labelFilter=(f)=>[f.city||f.area,f.max?'Up to '+money(f.max):'',f.min?'From '+money(f.min):'',f.story===1?'Single story':f.story===2?'Two stories':'',f.beds?f.beds+'+ beds':'',f.garage?f.garage+'+ car garage':'',f.baths?f.baths+'+ baths':'',f.minSqft?'From '+f.minSqft.toLocaleString('en-US')+' sq ft':'',f.maxSqft?'Up to '+f.maxSqft.toLocaleString('en-US')+' sq ft':'',f.minYear?'Built '+f.minYear+' or later':'',f.maxYear?'Built '+f.maxYear+' or earlier':'',f.minLotSqft?f.minLotSqft.toLocaleString('en-US')+'+ sq ft lot':'',f.mountain?'Mountain view':'',f.golf?'Golf-course lot':'',f.basement?'Basement':'',f.guestHouse?'Guest house / casita':'',f.waterfront?'Waterfront':'',f.rvGarage?'RV garage':'',f.pool?f.pool==='any'?'Any pool':f.pool==='none'?'No private pool':f.pool==='private'?'Private pool':f.pool+' pool':''].filter(Boolean).join(' · ');
const num=(n,s='')=>Number(n.replaceAll(',',''))*(s.toLowerCase()==='k'?1e3:s.toLowerCase()==='m'?1e6:1);
function extractFilters(t){t=t.toLowerCase();const f={};if(/\beast valley\b/.test(t))f.area='East Valley';for(const c of (typeof idxMode!=='undefined'&&idxMode?globalThis.ACE_IDX_LINK.cities:['Queen Creek','Chandler','Gilbert','Mesa','Scottsdale']))if(t.includes(c.toLowerCase()))f.city=c;if(/single[- ](?:stor(?:y|ies)|level)|one[- ](?:story|level)|one floor|ranch/.test(t))f.story=1;if(/two[- ](?:story|level)|2[- ]story/.test(t))f.story=2;const g=t.match(/(\d+|two|three|four)[ -]?(?:car|bay)\s*(?:garage)?/);if(g)f.garage=Number(g[1])||{two:2,three:3,four:4}[g[1]];const b=t.match(/(\d+|one|two|three|four|five|six|seven|eight)\s*[- ]?(?:bedrooms?|beds?)/);if(b)f.beds=+b[1]||{one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8}[b[1]];if(typeof idxMode!=='undefined'&&idxMode){const ba=t.match(/(\d+|one|two|three|four|five|six)\s*[- ]?(?:bathrooms?|baths?)/);if(ba)f.baths=+ba[1]||{one:1,two:2,three:3,four:4,five:5,six:6}[ba[1]];}if(/\bpool\b/.test(t))f.pool=/no pool|without (?:a )?pool/.test(t)?'none':/private pool/.test(t)?'private':/community pool/.test(t)?'community':'any';const rng=t.match(/\$?([\d,.]+)\s*([km])?\s*(?:–|—|-|to|and)\s*\$?([\d,.]+)\s*([km])?/);if(rng){const left=num(rng[1],rng[2]||''),right=num(rng[3],rng[4]||'');let lo=left,hi=right;
 // Spoken ranges often omit "thousand" on one side: "$500 and 600,000".
 // Infer that unit only when the paired endpoint is a plausible home price.
 if(lo>=50&&lo<5000&&!rng[2]&&hi>=50000&&hi<=5000000&&lo*1000<=hi)lo*=1000;
 if(hi>=50&&hi<5000&&!rng[4]&&lo>=50000&&lo<=5000000&&hi*1000>=lo)hi*=1000;
 if(lo>=50000&&hi<=5000000&&hi>=lo){f.min=lo;f.max=hi;}}
else{const m=t.match(/(?:under|below|up to|maximum|max|budget(?: is)?|around|about|approximately)\s*\$?([\d,.]+)\s*([km])?/);if(m&&num(m[1],m[2])>=50000)f.max=num(m[1],m[2]);}return typeof idxMode!=='undefined'&&idxMode?globalThis.ACE_IDX_LINK.extract(t):f}
function matches(h,f){return (!f.city||h.city===f.city)&&(!f.min||h.price>=f.min)&&(!f.max||h.price<=f.max)&&(!f.story||h.story===f.story)&&(!f.beds||h.beds>=f.beds)&&(!f.garage||h.garage>=f.garage)&&(!f.pool||f.pool==='any'&&h.pool!=='none'||h.pool===f.pool)}
function search(t){state.mode='search';state.topics.add('Home search');
if(idxMode){
 const idx=globalThis.ACE_IDX_LINK;
 const prior=state.idxPrepared?state.filters:{...state.filters,...buyerProfile.preferences};
 const f=idx.mergeCriteria(prior,t,extractFilters(t));
 const unsupportedReason=idx.explainUnsupported(t);if(unsupportedReason){state.idxPendingBathChoice=state.idxPrepared?idx.fractionalBath(t):null;say(unsupportedReason);return;}state.idxPendingBathChoice=null;
 const r=idx.link(f);
 if(r.error){
  // Preserve intentionally-cleared values while gathering a required city; don't silently restore them.
  if(!f.city){state.filters={...f};buyerProfile.preferences={...f};state.idxPrepared=false;}
  say(r.error);return;
 }
 say(idxEmbedded?idx.embeddedReply:idx.reply,{render:box=>renderIdxLink(box,r.criteria)});return;
}
if(/(?:anywhere|any city|all cities)/i.test(t))delete state.filters.city;if(/(?:any garage|garage does not matter)/i.test(t))delete state.filters.garage;Object.assign(state.filters,buyerProfile?.preferences||{},extractFilters(t));const f=state.filters;const found=homes.filter(h=>matches(h,f));state.results=found;let answer=found.length?'Here '+(found.length===1?'is one sample match':'are '+found.length+' sample matches')+' for '+(labelFilter(f)||'your search')+'.':'No sample homes match all those details. I wouldn’t quietly loosen your criteria.';
if(buyerProfile?.monthly)answer+=' These matches are based on property preferences and are not verified to fit your monthly budget.';if(!f.city)answer+=' Which area would you prefer?';else if(!f.max)answer+=' What price range are you comfortable with?';else if(f.pool==='any')answer+=' Would a private pool matter, or is a community pool okay?';else if(found.length)answer+=' Want me to estimate a payment or set up a listing update when we have an approved feed?';if(/school|perry high/i.test(t))answer+=' School boundaries are not verified here; I have not filtered by school.';
say(answer,{render:box=>{const list=elem('div','homes');found.forEach((h,i)=>{const card=elem('div','home');const meta=elem('div');meta.append(elem('strong','',(i+1)+'. '+h.n+' · '+h.city),elem('span','',money(h.price)+' · '+h.beds+' beds · '+h.garage+' car · '+h.pool+' pool'));const controls=elem('div','home-controls');action(controls,'Ask about this home',()=>ask('Tell me about '+h.n));action(controls,'Estimate payment',()=>ask('Estimate payment on '+h.n));card.append(meta,controls);list.append(card)});box.append(list,elem('p','fine','Fictional listings only. Live IDX feed pending ARMLS approval.'))},choices:[['Save this search',()=>ask('Send me listing updates')],['Ask a real agent',()=>openHandoff('Agent introduction')]]});suggest(['Chandler under $500k','Private pool only','What are today’s rates?'])}
function monthly(p,r,n){const i=r/1200,m=n*12;return i===0?p/m:p*i/(1-Math.pow(1+i,-m))}
function rates(){state.topics.add('Mortgage rates');state.mode='rates';say(localPublishedBenchmark('')+' Every situation is different; speaking with a licensed loan expert is recommended.',{source:{label:'Freddie Mac PMMS · '+ACE_LAST_VERIFIED_PMMS.date,url:ACE_LAST_VERIFIED_PMMS.url}});}
function fnum(t,re){const m=t.match(re);return m?num(m[1],m[2]):undefined}
function finance(t,mode){state.topics.add(mode==='closing'?'Closing costs':mode==='afford'?'Affordability':'Payment estimate');if(state.mode!==mode&&state.mode!=='payment'&&state.mode!=='afford'&&state.mode!=='closing')state.finance={};state.mode=mode;const F=state.finance;if(mode==='afford'&&F.monthly===undefined&&buyerProfile?.monthly)F.monthly=buyerProfile.monthly;
 const h=homes.find(h=>t.toLowerCase().includes(h.n.toLowerCase()))||(/\b(?:second|2nd)\b/i.test(t)?state.results[1]:/\b(?:first|1st)\b/i.test(t)?state.results[0]:null);if(h){state.home=h;F.price=h.price;}
 const pr=fnum(t,/\$?([\d,.]+)\s*([km])?\s*(?:home|purchase price|house|price)/i)||fnum(t,/(?:price|home price|purchase price|priced at)\s*(?:is|of|:)??\s*\$?([\d,.]+)\s*([km])?/i);
 const plain=t.match(/^\$?([\d,.]+)\s*([km])?$/i);
 if(pr>=50000)F.price=pr;else if(plain&&mode!=='afford'&&num(plain[1],plain[2])>=50000)F.price=num(plain[1],plain[2]);
 const cashDown=fnum(t,/\$?([\d,.]+)\s*([km])?\s*(?:down payment|down|deposit)/i),pct=t.match(/(\d+(?:\.\d+)?)\s*%\s*down/i);
 if(pct){F.downPct=+pct[1];delete F.down;}else if(cashDown!==undefined&&!/\d\s*%\s*down/i.test(t)){F.down=cashDown;delete F.downPct;}
 const rr=t.match(/(?:at\s+|rate\s+(?:of\s+)?)(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*%\s*(?:interest|rate)/i);if(rr)F.rate=Number(rr[1]||rr[2]);if(/(?:use|latest|current|today.s) (?:published )?rate/i.test(t)&&!rr){delete F.rate;say(ACE_NO_RATE_QUOTE+' '+ACE_RATE_INPUT);return;}
 const term=t.match(/\b(15|20|30)[ -]?years?/i);if(term)F.term=+term[1];
 const budget=fnum(t,/\$?([\d,.]+)\s*([km])?\s*(?:per month|\/month|monthly|a month)/i)||fnum(t,/(?:monthly budget|payment budget)\s*\$?([\d,.]+)\s*([km])?/i);if(budget)F.monthly=budget;
 const extra=fnum(t,/\$?([\d,.]+)\s*([km])?\s*(?:other housing costs|taxes and insurance|other costs)/i);if(extra!==undefined)F.extra=extra;
 if(mode==='closing'){if(!F.price){say('I can show a rough planning range, but financing, title fees, prepaid items and negotiated credits vary. What purchase price are you considering?');suggest(['$400,000 home','$500,000 home']);return;}say('For a '+money(F.price)+' home, a rough example of 2%–5% of price for buyer closing costs and prepaids is '+money(F.price*.02)+' to '+money(F.price*.05)+'. That excludes the down payment and is not a quote. Actual costs depend on lender disclosures, title/escrow, taxes, insurance and credits.',{source:{label:'CFPB: Understand Loan Estimate closing costs',url:'https://www.consumerfinance.gov/owning-a-home/loan-estimate/'},choices:[['Connect me with a lender',()=>openHandoff('Financing introduction')],['Estimate payment',()=>ask('Estimate my payment')]]});suggest(['How do I get financed?','What am I signing before a showing?']);return;}
 if(mode==='afford'){if(!F.monthly){say('Let’s start with what you want to spend each month, rather than what a lender might approve. What is your comfortable total monthly housing budget?');suggest(['$2500 per month','$3000 per month']);return;}if(F.extra===undefined){say('How much of that budget should we set aside each month for property tax, insurance, HOA and possible mortgage insurance? This is an estimate only.');suggest(['$500 other housing costs','$700 other housing costs']);return;}if(F.down===undefined){say('How much cash are you planning to put down? For this budget illustration, give me a dollar amount, not a percentage.');suggest(['$30k down','$50k down']);return;}}
 else if(!F.price){say('What home price are you considering?');suggest(['$400,000 home','$500,000 home']);return;}
 if(mode==='payment'&&F.down===undefined&&F.downPct===undefined){say('How much would you like to put down on '+(state.home?state.home.n:'that home')+'?');suggest(['10% down','20% down','$50k down']);return;}
 if(F.rate===undefined||F.term===undefined){say('What interest rate and loan term would you like me to use for your illustration?');suggest([]);return;}
 if(!(F.rate>=0&&F.rate<=25&&[15,20,30].includes(F.term))){delete F.rate;say('Please enter a rate between 0% and 25% and a 15-, 20-, or 30-year term for this illustration.');return;}
 if(mode==='afford'){let pi=F.monthly-F.extra;if(!(pi>0)){say('The extra housing costs need to be less than your total budget. Try a different amount.');return;}let i=F.rate/1200,n=F.term*12,principal=i===0?pi*n:pi*(1-Math.pow(1+i,-n))/i;let target=Math.floor((principal+F.down)/1000)*1000;say('Based on your numbers, a rough price to explore is '+money(target)+'. This is a budget illustration, not a credit or loan-approval decision; there may be other costs.',{render:box=>{const c=elem('div','data-card');c.append(elem('strong','',money(target)),elem('small','',money(F.monthly)+' total monthly budget · '+money(F.extra)+' assumed other costs · '+money(F.down)+' down · '+F.rate+'% / '+F.term+' years'));box.append(c)},choices:[['Find homes in this budget',()=>ask('Homes under '+target)],['Connect me with a lender',()=>openHandoff('Financing introduction')]]});return;}
 const d=F.down!==undefined?F.down:F.price*F.downPct/100;if(!(d>=0&&d<F.price)){delete F.down;delete F.downPct;say('Enter a down payment below the purchase price.');return;}const payment=monthly(F.price-d,F.rate,F.term);say('Your estimated principal and interest payment would be '+money(payment)+' per month. Property tax, insurance, HOA, mortgage insurance and closing costs are extra.',{render:box=>{let c=elem('div','data-card');c.append(elem('strong','',money(payment)+'/mo'),elem('small','',money(F.price)+' price · '+money(d)+' down · '+F.rate+'% · '+F.term+' years'));box.append(c)},choices:[['Try 20% down',()=>ask('20% down')],['Closing costs',()=>ask('How much are closing costs?')],['Connect me with lender',()=>openHandoff('Financing introduction')]]});suggest(['How do I get financed?','Find homes in Chandler'])}

function publicContactCard(box,kind){
 const a=elem('a','',kind==='estimate'?'Open the home-value section':kind==='lender'?'Request a loan-officer introduction':'Contact an ADT Realty agent');a.href=kind==='estimate'?'/#sellers':'/#contact';a.target='_top';a.rel='noopener noreferrer';box.append(a);
}
function openHandoff(request){
 if(request==='Buyer brief'){say('Your current preferences: '+(labelFilter(buyerProfile.preferences||state.filters)||'None entered yet')+'. You can keep exploring, or contact an agent when you choose.');return;}
 say(request==='Showing request'?'Choose a home shown in your search, then use its showing request option or contact an agent. No appointment has been booked.':'If you choose, use the ADT Realty contact form. Nothing has been sent from this conversation.',{render:box=>publicContactCard(box)});
}

function startRequest(request){state.pending=null;openHandoff(request);}
function captureContact(){if(!state.pending)return false;state.pending=null;say('Please use the ADT Realty contact form for your contact details.',{render:box=>publicContactCard(box)});return true;}
function namedHome(t){return homes.find(h=>t.toLowerCase().includes(h.n.toLowerCase()))||(/\b(?:second|2nd)\b/i.test(t)?state.results[1]:/\b(?:first|1st)\b/i.test(t)?state.results[0]:null)}
function property(h){
 if(state.home!==h)delete state.showing;state.home=h;state.topics.add('Property inquiry');state.mode='property';
 say('Happy to help. '+h.n+' is a fictional '+h.beds+'-bedroom, '+(h.story===1?'single-story':'two-story')+' home in '+h.city+' at '+money(h.price)+'. It has '+h.sq.toLocaleString()+' sq ft, a '+h.garage+'-car garage and a '+h.pool+' pool. What specifically would you like to know about this home?',{choices:[['Is it a good deal?',()=>ask('Is this home a good deal?')],['Estimate payment',()=>ask('Estimate payment on '+h.n)],['Request a showing',()=>ask('Schedule a showing')]]});
 suggest(['Can you send me comparables?','What are the HOA fees?','Can I schedule a showing?']);
}
function guidedAsk(raw, shownRaw=raw){const t=raw.trim();if(!t)return;q('prompt').value='';document.body.classList.add('active-chat');state.questions.push(state.pending==='email'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)?'[Email supplied]':state.pending==='phone'&&/^\+?\d{10,15}$/.test(t.replace(/[^+\d]/g,''))?'[Mobile supplied]':t);msg('you',shownRaw);
 const lower=t.toLowerCase(),ft=extractFilters(t);
 if(captureContact(t)){scrollLatest();return;}
 const explicitName=t.match(/^(?:my name is |call me |i'm |i am )([a-z][a-z'’-]*(?: [a-z][a-z'’-]*)?)$/i);
 const bareName=false&&state.questions.length===1&&/^[A-Z][a-z'’-]+(?: [A-Z][a-z'’-]+)?$/.test(t)&&!/^(?:Hi|Hello|Hey|Yes|No|Thanks|Chandler|Gilbert|Mesa|Queen Creek|Help)$/i.test(t);
 if((explicitName&&!/^(?:looking|buying|selling|interested|ready|not|just|searching|a |an |trying|thinking|moving|preapproved|curious|wondering|here|working|unsure|renting|paying|planning)/i.test(explicitName[1]))||bareName){state.name=(explicitName?explicitName[1]:t).slice(0,40);say('Nice to meet you, '+state.name+'! Are you looking for a particular home, or just getting started?');suggest(['I’m just getting started','Find me a home','What can I afford?']);}
 else if(/(?:just getting started|getting started|new to buying|first time buyer|first-time buyer)/i.test(t)){state.topics.add('Buyer discovery');say('Welcome'+(state.name?', '+state.name:'')+'! No need to have everything figured out. Would you rather start with what you can afford, or look at homes and see what appeals to you?',{choices:[['What can I afford?',()=>ask('What can I afford?')],['Explore homes',()=>ask('Find homes')]]});}
 else if(/(?:text me|send (?:me |it )?(?:a )?text|continue (?:by|via) text|sms|text message)/i.test(t)){state.topics.add('Text request');startRequest(state.requested||'Buyer follow-up','phone');}
 else if(namedHome(t)&&!/(?:payment|monthly|cost|down|worth|comparables?|good deal|schedule|showing)/i.test(t)){property(namedHome(t));}
 else if(state.home&&/(?:hoa|taxes|roof|condition|year built|school|available|days on market|address|listed)/i.test(t)&&!/payment|afford/i.test(t)){say('That detail isn’t in the fictional record for '+state.home.n+'. I wouldn’t guess. In the real version I would check the approved listing source or ask a licensed agent to verify.',{choices:[['Ask ADT to verify',()=>startRequest('Property details request')]]});}
 else if(/send.*(?:update|alert)|save.*search|listing updates|notify me/i.test(t)){state.topics.add('Listing alerts');say('I can prepare a listing-update request using the criteria we discussed. Live search is available, but saved listing alerts are not enabled in this conversation.');startRequest('Listing alerts');}
 else if(/(?:mortgage|interest) rates|today.s rate|current mortgage rate/i.test(t)&&!/use|at\s+\d|down|payment/i.test(t)){rates();}
 else if(/closing costs|cash.*closing|cash.*close/i.test(t)){finance(t,'closing');}
 else if(/how much.*afford|what can i afford|affordability|buying power|monthly budget/i.test(t)){finance(t,'afford');}
 else if(/(?:finance|financed|pre.?approv|lender|mortgage lender|loan options|down payment assistance)/i.test(t)&&!/payment on|estimate.*payment|\d% down|monthly payment/i.test(t)){state.mode=null;state.topics.add('Financing');say('A lender can help you compare conventional, FHA, VA (if eligible), or other loan options and explain closing costs. Preapproval means the lender reviews your income, credit, debts and assets. It is not a final loan approval. We can help you get connected, with your permission.',{choices:[['Connect me with a lender',()=>openHandoff('Financing introduction')],['Estimate affordability',()=>ask('What can I afford?')]]});}
 else if(/who.*(?:pay|compensation)|commission|broker fee/i.test(t)){state.mode=null;state.topics.add('Agent compensation');say('Agent fees are negotiable, not set by law. Your written agreement describes what your agent is paid. You can ask the seller to contribute, but any difference you might owe depends on the agreement and the negotiated offer. Before signing, ask exactly how payment works.',{source:{label:'NAR consumer guide',url:buyerGuide},choices:[['Explain the buyer agreement',()=>ask('What am I signing before a showing?')],['Talk to a real agent',()=>openHandoff('Agent introduction')]]});}
 else if(/who.*(?:door|agent.*represent)|represent me|representation|listing agent|who is this agent/i.test(t)){state.mode=null;state.topics.add('Representation');say('The person opening the door may represent the seller, or may be working with you as a buyer. Ask which relationship you’re entering and what services will be provided. Don’t assume someone represents you just because they meet you at a showing.',{source:{label:'NAR questions for a buyer’s agent',url:'https://www.nar.realtor/the-facts/consumer-guide-ten-questions-to-ask-a-buyers-agent'},choices:[['What am I signing?',()=>ask('What am I signing before a showing?')]]});}
 else if(/(?:agreement|contract|signing|exclusive|bbc|bba)/i.test(t)){state.mode=null;state.topics.add('Buyer-broker agreement');say('Before touring a home with a buyer’s agent, a written buyer agreement is required. It can be limited to one property or one day. Check the services, duration, exclusivity, termination terms and compensation. Those terms can be negotiated. Visiting an open house independently generally does not require a buyer agreement.',{source:{label:'NAR consumer guide to written buyer agreements',url:buyerGuide},choices:[['Who pays the agent?',()=>ask('Who pays my real estate agent?')],['Ask an ADT agent',()=>openHandoff('Agreement question')]]});}
 else if(/(?:schedule|request|book|arrange).*?(?:tour|showing)|(?:tour|showing).*?(?:schedule|book)/i.test(t)){openHandoff('Showing request');return;/*state.topics.add('Showing request');const h=namedHome(t);if(h)state.home=h;state.pending='showing';say('Of course'+(state.name?', '+state.name:'')+'. '+(state.home?'When would you like to see '+state.home.n+'?':'Which home would you like to see, and what day or time works for you?')+' An ADT agent would confirm availability and explain the showing agreement first. This demo cannot book a tour.',{choices:[['Find a home first',()=>{state.pending=null;ask('Find homes in Chandler')}]]});}
 */}
 else if(/(?:speak|text|call|talk|contact).*?(?:agent|human|real person)|real agent/i.test(t)){state.topics.add('Agent introduction');say('I can make a warm introduction, including the questions and preferences you choose to share. No commitment to representation.',{choices:[['Review agent handoff',()=>openHandoff('Agent introduction')]]});}
 else if(/(?:find|show|search).*homes?/i.test(t)&&Object.keys(ft).length){search(t);}
 else if(/(?:payment|monthly|how much.*cost|\$?\d+%\s*down|\d+\s*years|(?:at|rate)\s+\d.*%|\$[\d,.]+\s*[k]?\s*down)/i.test(t)||['payment','closing','afford'].includes(state.mode)&&(/\d/.test(t)||/use latest rate/i.test(t))){finance(t,/estimate.*payment|payment on|second one.*cost|first one.*cost/i.test(t)?'payment':['payment','closing','afford'].includes(state.mode)?state.mode:'payment');}
 else if(wantsResults(t)&&!buyerProfile.pausedSearch){search(t);}
 else if(Object.keys(ft).length){const prefs={...(buyerProfile.preferences||ft)};if(idxMode&&prefs.city&&!buyerProfile.pausedSearch)state.idxPendingSearch={...prefs};say('Got it: '+labelFilter(prefs)+'. Would you like to see homes matching those preferences?');}
 else if(/send.*comparable|email.*comparable/i.test(t)){state.topics.add('Comparable-sales question');say('I can prepare a comparable-sales request for an ADT agent to verify'+(state.home?' for '+state.home.n:'')+'. I can’t use live comparable sales data to generate an analysis here.');startRequest('Comparable-sales request');}
 else if(/comparable|best value|good deal|what.*worth/i.test(t)){state.topics.add('Comparable-sales question');say('A good answer needs verified recent comparable sales and property-specific context. I can gather your question for an ADT agent to review. I cannot calculate a verified market value in this conversation.',{choices:[['Send me comparables',()=>startRequest('Comparable-sales request')],['Continue by text',()=>startRequest('Comparable-sales request','phone')]]});}
 else {say('I don’t have a reliable answer to that question in the current guided version. You can ask about selling, buying, financing, or use the local tools. If you like, an ADT agent can help.',{choices:[['Ask a real agent',()=>openHandoff('Buyer question')]]});}
 scrollLatest();
}
let aiMode=false,busy=false,dialogue=[],nextAck='',buyerProfile={},unifiedMode=false,unifiedConversation={goal:'general',pending:'none',searchPrepared:false};
function ownerSellerPropertyTopic(t){
 if(!unifiedMode||ownerSellerBuyerPivot(t))return false;
 const owned=/\b(?:my|our)\s+(?:(?:current|existing|own)\s+)?(?:home|house|property|listing)\b(?!\s+search)/i.test(t);
 return Boolean(sellerLookup.stage)||owned&&(unifiedConversation.goal==='seller'||sellerLookup.brainGoal==='seller'||/\b(?:sell|selling|list|listing|listed|stage|staging|value|worth|appraisal|roof|repairs?|has|have|is in)\b/i.test(t));
}
function rememberBuyer(t){
 // The home they own is not the home they want to buy. Keep the existing
 // buyer criteria untouched during a seller description or private intake.
 if(ownerSellerPropertyTopic(t))return;
 if(unifiedMode&&idxMode){const scope=globalThis.ACE_IDX_LINK.buyerCriteriaText(t);if(!scope)return;t=scope;}
 const financeText=unifiedMode?paymentNormalizeNumbers(t):t;
 const saved=fnum(financeText,/\$?([\d,.]+)\s*([km])?\s*(?:dollars?\s+)?(?:saved|in savings|available for a down payment)/i);
 const monthlyBudget=fnum(financeText,/\$?([\d,.]+)\s*([km])?\s*(?:dollars?\s+)?(?:per month|a month|monthly|\/month)/i);
 if(saved!==undefined&&saved>0&&saved<10000000)buyerProfile.saved=saved;
 if(monthlyBudget!==undefined&&monthlyBudget>=200&&monthlyBudget<=50000&&/budget|(?:want|like|looking) to (?:pay|spend|stay)|can (?:pay|spend|afford)|stay around|comfortable|housing payment|mortgage payment/i.test(t)&&!/income|salary|earn|make|car payment|student loan|credit card/i.test(t))buyerProfile.monthly=monthlyBudget;
 if(idxMode){const idx=globalThis.ACE_IDX_LINK;const prior=buyerProfile.preferences||{};const last=dialogue.at(-1);const previous=last?.role==='assistant'?last.content:'';const ownerActive=unifiedMode&&unifiedConversation.searchPrepared&&['buyer','both'].includes(unifiedConversation.goal)&&prior.city;const ownerRaw=ownerActive?idx.ownerRefinementText(t,prior):t;const ownerText=unifiedMode?idx.ownerSearchPriceText(ownerRaw,prior,previous):t;const normalized=idx.contextualPriceText(ownerText,prior,previous);const ownerPoolAction=ownerActive?idx.ownerPoolIntent(ownerRaw):'';const ownerIssue=ownerActive?idx.ownerRefinementIssue(normalized,prior):'';if(ownerIssue||ownerPoolAction==='community'||idx.educationQuestion(t)||idx.financeQuestion(t)||idx.paused(t)&&ownerPoolAction!=='remove'||idx.explainUnsupported(normalized))return;buyerProfile.preferences=idx.mergeCriteria(prior,normalized,extractFilters(normalized));if(ownerPoolAction==='remove')delete buyerProfile.preferences.pool;else if(ownerPoolAction==='exclude')buyerProfile.preferences.pool='none';return;}
 const f=extractFilters(t);const prefs=buyerProfile.preferences||=( {} );if(/(?:anywhere|any city|all cities)/i.test(t)){delete prefs.city;delete prefs.area;}if(/(?:any garage|garage does not matter)/i.test(t))delete prefs.garage;if(f.city&&!f.area)delete prefs.area;if(f.area&&!f.city)delete prefs.city;Object.assign(prefs,f);
}
function contextSummary(){return [privateHero?.category&&!privateHero.declined&&!privateHero.noContact?'Visitor voluntarily mentioned a potentially eligible Community Heroes occupation. When relevant, explain ADT Realty’s conditional reward of 25% of the participating agent commission, not the home price; no eligibility, commission or loan guarantees. Do not divert an explicit search or other request.':'',sellerLookup.represented===true?'Seller stated they already have an agent on the sale.':sellerLookup.represented===false?'Seller stated they are not represented on the sale.':sellerLookup.represented===null?'Seller representation is unclear; do not solicit before clarification.':'',state.activeListingAdvice?.active?'Seller has an active listing; do not solicit.':'',Object.keys(state.journeyDeclined||{}).filter(k=>state.journeyDeclined[k]===true).map(k=>'Visitor declined the optional '+k+' suggestion.').join(' '),buyerProfile.lenderPreference==='own'?'Buyer chooses their own lender; do not offer a referral unless explicitly requested.':buyerProfile.lenderPreference==='declined'?'Buyer declined lender introductions; do not repeat the offer.':'',buyerProfile.financingStatus?'Buyer financing status stated: '+buyerProfile.financingStatus+'; do not re-ask preapproval unless they correct it.':'',buyerProfile.represented===true?'Buyer stated they already have an agent. Direct tours to their existing agent.':buyerProfile.represented===false?'Buyer stated they do not have an agent.':buyerProfile.represented===null?'Buyer representation is unclear; clarify before arranging a tour. Browsing is allowed.':'',state.combinedMove?.sequence?'Combined purchase and sale: '+state.combinedMove.sequence+(state.combinedMove.equity?' ; sale equity needed: '+state.combinedMove.equity:'')+(state.combinedMove.listing?' ; sale status: '+state.combinedMove.listing:''):'',labelFilter(buyerProfile.preferences||state.filters),buyerProfile.saved?'Buyer has discussed savings; the amount stays local.':'',buyerProfile.monthly?'Buyer stated desired monthly budget '+money(buyerProfile.monthly):'',state.home?'Selected fictional home '+state.home.n:'',state.idxPrepared?'Previously prepared live IDX search; no listing facts or results shared with ACE.':state.results.length?'Previously displayed fictional results in order: '+state.results.slice(0,8).map(h=>h.n+' '+money(h.price)).join(', '):'',buyerProfile.pausedSearch?'Buyer asked to pause home search':'',state.mode?'Flow: '+state.mode:'',buyerProfile.localDtiUsed?'Buyer used the private DTI worksheet; figures stay local. A follow-up may ask whether buying alone or with a co-borrower, or ask about purchase timing.': '',buyerProfile.jointDtiUpdated?'Buyer completed combined worksheet; do not re-ask for co-borrower figures.': '',state.paymentPlan?.active?'A private browser payment conversation is active; the confirmed property price, down payment, rate and term if known stay local. Do not invent, assume, or re-ask those details in generic AI. A search maximum is not the selected home price.':'',sellerLookup.intent==='considering'?'Seller stated they are considering selling'+(sellerLookup.timeline?'; timeline provided: '+sellerLookup.timeline:'; timeline not yet stated'):'',sellerLookup.intent==='curious'?'Seller explicitly is only curious about value / not looking to sell. Respect this.':'',sellerLookup.facts&&Object.keys(sellerLookup.facts).length?'Seller property details already captured locally: '+Object.keys(sellerLookup.facts).join(', ')+'. Do not repeat questions about these known fields.':'',sellerLookup.systemAges?'Roof and AC age already asked and answered (possibly unknown).':'',sellerLookup.improvements?'Major improvements already asked and answered.':'',sellerLookup.cmaDisposition==='declined'?'Seller declined the CMA; respect that decision. A short acknowledgment is not a new estimate or report request. Do not restart intake or push for contacts.':'',sellerLookup.cmaDisposition==='saved'?'The requested test CMA intake was already saved; no email was sent. Do not restart intake or promise delivery.':'',sellerLookup.status==='success'?'A real RPR estimate was displayed in a private browser card; no address or amount is shared with the AI. It is not a CMA.': ''].filter(Boolean).join('; ')}
function wantsResults(t){
 const idx=globalThis.ACE_IDX_LINK;
 if(idxMode&&(idx.financeQuestion(t)||idx.paused(t)))return false;
 if(idxMode&&state.idxPrepared&&idx.refineIntent(t,state.filters))return true;
 return (!!buyerProfile.preferences?.city&&idx.contextualBrowse(t))||/(?:show|find|search|list|see|browse|look (?:for|at)|pull up|match).*?(?:home|house|properties|listing|options|matches)|^yes,? (?:show|find|list)|what.*(?:available|on the market)/i.test(t)||(!idxMode&&state.results.length>0&&/pool|garage|single.story|bedroom|under \$?\d|any city/i.test(t));
}
function discoveryReply(t,a){document.body.classList.add('active-chat');state.questions.push(t);msg('you',t);if(a?.reply&&a.reply.length>0&&a.reply.includes('?')&&!/here are|found \d|matches below/i.test(a.reply))say(a.reply);else{const area=labelFilter(buyerProfile.preferences||{});let ack=area?'Got it: '+area+'. ':'Got it. ';if(buyerProfile.monthly)ack+='With your '+money(buyerProfile.monthly)+' monthly target'+(buyerProfile.saved?' and '+money(buyerProfile.saved)+' in savings':'')+', let’s work out a comfortable price before looking at listings. Is that your total monthly housing budget, including taxes and insurance?';else ack+='Before we look at homes, what monthly housing payment would feel comfortable for you?';say(ack);}suggest(['Estimate what I can afford','I already have a price range']);scrollLatest();}

// Representation is a current relationship, separately on each side of a
// transaction. Bind each clause and the latest correction to its own scope.
function representationUpdates(raw){
 const text=String(raw||'').trim().toLowerCase().replace(/[’‘]/g,"'");
 const updates={};let lastScope='',lastStatus;
 const buyerContext=ownerShowingActive||state.idxPrepared||buyerProfile.preferences?.city||['buyer','both'].includes(unifiedConversation.goal)||/\b(?:buy(?:ing|er)?|purchase|tour|showing)\b/.test(text)||dialogue.slice(-10).some(x=>x.role==='user'&&/\b(?:buy(?:ing|er)?|tour|showing)\b/i.test(x.content||''));
 const sellerContext=sellerLookup.stage||sellerLookup.brainGoal==='seller'||unifiedConversation.goal==='seller'||sellerLookup.intent==='considering';
 const split=/(?:[.;!?]\s+|,\s*(?=(?:not|no|only)\s)|,?\s+\b(?:but|however|whereas|while|actually|correction|sorry|no wait)\b[,. ]*|,?\s+and\s+(?=(?:i|we|my|our|no |not |she|he|they)\b))/i;
 const clauses=text.split(split).map(x=>x.replace(/^(?:(?:yeah|yes|yep|okay|ok|no thanks|well|um|uh)[,. ]+|no[,.]+\s*|no\s+(?=(?:i|we)\b))*/,'').trim()).filter(Boolean);
 const sale=/\b(?:listing agent|seller(?:'s)? agent|seller representation|listing agreement|(?:for|on|during) (?:the |my |our |this )?(?:sale|selling|listing)|represent(?:ed|ation|ing) (?:me |us )?(?:on|for) (?:the |my |our |this )?sale|agent (?:for|to help with) (?:the |my |our )?(?:sale|selling))\b/;
 const purchase=/\b(?:buyer(?:'s)? agent|buyer[- ]broker|buyer representation|buyer agency|(?:for|on|during) (?:the |my |our |this )?(?:purchase|buying)|agent (?:for|to help with) (?:the |my |our )?(?:purchase|buying)|helping (?:me|us) buy|represent(?:ing|ed|ation) (?:me |us )?(?:on|for) (?:the |my |our |this )?purchase)\b/;
 const relation=/\b(?:agent|realtor|broker|agreement|represent(?:ed|ing|ation|s)?)\b/;
 const uncertain=/\b(?:expired|ended|different (?:property|home|house|purchase)|another (?:property|home|house|purchase)|only (?:on|for) (?:that|one|another|a different) (?:property|home|house)|not (?:on|for) (?:this|the current) (?:property|home|house|purchase)|no longer active|used to have|not sure|unsure|don't know|not certain|might have|may have)\b/;
 const negative=/\b(?:i|we)(?:'m|'re| am| are)? (?:not (?:currently )?(?:working with|represented by)|don't (?:currently )?(?:have|work with)|do not (?:currently )?(?:have|work with)|no longer (?:have|work with)|haven't hired|have not hired)\b.{0,30}\b(?:agent|realtor|broker)\b|\b(?:no (?:listing |buyer(?:'s)? |seller(?:'s)? |real estate )?(?:agent|realtor|broker)|not represented|not working with (?:an?|any|my|our) (?:agent|realtor|broker))\b/;
 const positive=/\b(?:i|we) (?:already |currently |do )?(?:have|work with|hired) (?:an?|my|our|the|a buyer(?:'s)?|a listing) (?:real estate )?(?:agent|realtor|broker)\b|\b(?:i(?:'m| am)|we(?:'re| are)) (?:already |currently )?(?:working with|represented by) (?:an?|my|our|the|someone|a buyer(?:'s)?|a listing) ?(?:real estate )?(?:agent|realtor|broker|else)?\b|\b(?:my|our) (?:buyer(?:'s)? |listing |real estate )?(?:agent|realtor|broker) (?:is |will |will be |has )?(?:handling|represent(?:ing)?|helping|working with|arrang(?:e|ing))\b|\b(?:she|he|they)(?:'s|'re| is| are)? represent(?:ing|s) (?:me|us)\b|\b(?:i|we)(?:'ve| have)? (?:already )?signed (?:an?|the|my|our) (?:written )?(?:buyer[- ]broker|buyer representation|buyer agency|listing) agreement\b/;
 for(const clause of clauses){
  if(/^(?:what|why|how|if|do|does|would|can|could|should|is|are|suppose|imagine)\b/.test(clause)||/\b(?:my buyer(?!'s|\s+agent)|my client|the buyer|the seller)\b/.test(clause))continue;
  const isSale=sale.test(clause),isPurchase=purchase.test(clause);
  let scope=isSale&&isPurchase?'both':isSale?'seller':isPurchase?'buyer':'';
  if(/\b(?:buying and selling|selling and buying|both (?:buying and selling|transactions|sides))\b/.test(clause)&&relation.test(clause))scope='both';
  if(!scope&&lastScope)scope=lastScope;
  if(!scope&&ownerShowingActive)scope='buyer';
  else if(!scope&&sellerLookup.stage)scope='seller';
  else if(!scope&&buyerContext&&(!sellerContext||state.idxPrepared||unifiedConversation.goal==='buyer'))scope='buyer';
  else if(!scope&&sellerContext&&!buyerContext)scope='seller';
  // A bare general statement with both goals is deliberately unresolved.
  if(!scope)continue;
  let status;
  const relevant=relation.test(clause)||lastScope&&uncertain.test(clause);
  if(relevant&&uncertain.test(clause))status=null;
  else if(/^not (?:for|on)\b/.test(clause)&&(isSale||isPurchase)&&lastStatus!==undefined)status=false;
  else if(/^only (?:for|on)\b/.test(clause)&&(isSale||isPurchase)&&lastStatus===true){status=true;if(lastScope!==scope&&lastScope!=='both')updates[lastScope]=null;}
  else if(lastScope&&/^(?:i|we) (?:don't|do not|don't anymore|do not anymore)[.! ]*$/.test(clause))status=false;
  else if(lastScope&&/^(?:i|we) (?:do|do have|have)[.! ]*$/.test(clause))status=true;
  else if(negative.test(clause))status=false;
  else if(positive.test(clause)&&(relation.test(clause)||scope&&(isPurchase||isSale)&&/\bworking with someone else\b/.test(clause))&&! /\b(?:haven't|have not|didn't|did not|never) signed\b/.test(clause))status=true;
  else if(/\b(?:my|our) (?:wife|husband|partner|spouse) is (?:an? )?(?:agent|realtor|broker)\b/.test(clause))continue;
  if(status===undefined)continue;
  if(scope==='both'){updates.buyer=status;updates.seller=status;}else updates[scope]=status;
  lastScope=scope;lastStatus=status;
 }
 return updates;
}
function rememberBuyerRepresentation(t){
 const changes=representationUpdates(t);
 if(Object.hasOwn(changes,'buyer'))buyerProfile.represented=changes.buyer;
 if(Object.hasOwn(changes,'seller'))sellerLookup.represented=changes.seller;
 return changes;
}

// Owner QA only: keep showing intent and any mentioned street out of generic AI history.
let ownerShowingActive=false,ownerShowingNonce=0,ownerShowingPending=null,ownerShowingReference='',ownerShowingWhen='',ownerShowingOpened=false,ownerShowingEditPending=null,ownerShowingNear=false,ownerShowingDraft={},ownerShowingSelectedAddress='',realShowingListingKey='';
function ownerShowingAddress(t){
 // Exactly one explicit street address, never infer one from a street nickname or MLS results.
 const found=[...t.matchAll(/\b[1-9]\d{0,7}\s+(?:[a-z0-9'’-]+\s+){0,8}(?:street|st|drive|dr|road|rd|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd|terrace|ter|parkway|pkwy)\b(?:\s+(?:north|south|east|west|n|s|e|w)\b)?(?:\s*(?:#|unit\s+|apt\.?\s+)\s*[a-z0-9-]+)?/gi)];
 if(found.length===1&&found[0][0].length<=120)return found[0][0].trim();
 const short=t.match(/\b(?:the (?:one|home|house|property|listing) (?:on|at)|(?:on|at) the (?:home|house|property) on)\s+([a-z0-9'’-]+(?:\s+[a-z0-9'’-]+){0,5}\s+(?:street|st|drive|dr|road|rd|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd|terrace|ter|parkway|pkwy))\b/i);
 return short?short[1].trim():'';

}
function ownerShowingPreference(t){
 // Retain only the spoken preference as a reminder. The form must still ask
 // the tester to choose an actual future date/time and deliberately submit.
 const day=t.match(/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
 const tm=t.match(/\b(?:at\s+)?(?:[1-9]|1[0-2])(?::[0-5]\d)?\s*(?:a\.?m\.?|p\.?m\.?)\b/i);
 return day?day[0]+(tm?' '+tm[0]:''):tm?tm[0]:'';
}
function ownerShowingEducationIntent(t){
 // A consumer asking what to do before scheduling is not scheduling.
 // Explicit request addressed to ACE or a requested date remains eligible.
 const request=/\b(?:please|can you|could you|would you|can i|could i|i(?:'d|’d| would) like to|i (?:want|need) (?:you )?to)\s+(?:schedule|book|request|arrange|set up)\b/i.test(t);
 return !request&&(/\b(?:showings?|tours?|appointments?|viewings?)\b/i.test(t)&&globalThis.ACE_IDX_LINK.educationQuestion(t)||/\b(?:what|why|how|which|should|do i|are there|is there|tell me|explain)\b/i.test(t)&&/\b(?:before|after|when) (?:i|we|the buyer|a buyer) (?:schedule|book|request|arrange|set up)\b|\b(?:how (?:do|should|would) (?:i|we) (?:schedule|book|request|arrange|set up)|what (?:should|do) (?:i|we) (?:know|ask|do))\b/i.test(t));
}
function ownerShowingIntent(t){
 if(ownerShowingEducationIntent(t))return '';
 const explicit=/\b(?:schedule|book|request|arrange|set up)\b.{0,55}\b(?:appointment|showing|tour|viewing)\b|\b(?:showing|tour|viewing|appointment)\b.{0,35}\b(?:schedule|book|request|arrange)\b/i.test(t);
 const visit=(/\b(?:show me (?:that|this|it|the (?:home|house|property))|(?:see|tour|visit|view) (?:that|this|it|the (?:home|house|property)))\b/i.test(t)||Boolean(ownerShowingAddress(t))&&/\b(?:like|want|need|hope)\s+to\s+(?:see|visit|view|tour)\b/i.test(t))&&/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|morning|afternoon|evening|(?:a|p)\.?m\.?|\d{1,2}:\d{2})\b/i.test(t);
 const questionDetails=ownerShowingActive&&/\b(?:what|which|how)\b.{0,65}\b(?:details?|information|need|provide|send|book|schedule|request)\b/i.test(t);
 const declined=/\b(?:don['’]t|do not|never mind|not ready|no longer|cancel|stop|not now)\b.{0,40}\b(?:appointment|showing|tour|schedule|book|request)\b/i.test(t)||/^(?:no thanks|no thank you|not now|never mind|cancel|stop)[.! ]*$/i.test(t);
 const education=/\b(?:buyer[- ]broker|agreement|commission|fee|compensation|open house|without signing)\b/i.test(t);
 if(declined&&(ownerShowingActive||explicit||visit))return 'decline';
 if(education&&!visit)return '';
 if(ownerShowingActive&&questionDetails&&!explicit)return 'details';
 if(explicit||visit||ownerShowingActive&&/^(?:yes[,.! ]+)?(?:i (?:did|clicked|tapped|selected|opened) (?:that|it|the (?:home|house|property|listing))|done|selected|clicked|tapped)[.! ]*$/i.test(t))return 'open';
 return '';
}
function ownerShowingReply(text){sellerReply(text);}
function resetOwnerShowing(preserveReview=false){if(!preserveReview&&ownerShowingOpened)window.parent.postMessage({type:'ace-widget-owner-showing-cancel'},location.origin);ownerShowingActive=false;ownerShowingOpened=false;ownerShowingPending=null;ownerShowingEditPending=null;ownerShowingNear=false;ownerShowingReference='';ownerShowingWhen='';ownerShowingDraft={};ownerShowingSelectedAddress='';realShowingListingKey='';state.showConsentPaused=false;state.ownerShowingScheduleClarify=null;state.ownerShowingChoicePending=false;}
function ownerShowingDateTime(text,now=Date.now(),prior={}){
 let t=String(text).toLowerCase().replace(/\b([ap])\s*\.?\s*m\.?(?=\s|[.!?,;:]|$)/g,'$1m');
 const hourWords={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
 // Browser ASR can return free-form clock words or punctuated meridiems.
 // Normalize only an explicit clock phrase, never a price or street number.
 const minuteWords={...hourWords,zero:0,oh:0,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50};
 const clockWords='(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
 const minutePattern='(?:\\s+(oh|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?)?';
 const clockVal=(h,m,m2)=>{if(m2&&!(m==='oh'||m==='zero'||['twenty','thirty','forty','fifty'].includes(m)))return null;const n=(m?minuteWords[m]:0)+(m2?minuteWords[m2]:0);return n>=0&&n<=59?hourWords[h]+(m?':'+String(n).padStart(2,'0'):''):null;};
 t=t.replace(new RegExp('\\b'+clockWords+minutePattern+'\\s+(am|pm)\\b','g'),(raw,h,m,m2,ap)=>{const clock=clockVal(h,m,m2);return clock===null?raw:clock+' '+ap;});
 t=t.replace(new RegExp('\\b(at\\s+|(?:make it|change(?: it)? to)\\s+)'+clockWords+minutePattern+'(?=[.!? ]*$)','g'),(raw,pre,h,m,m2)=>{const clock=clockVal(h,m,m2);return clock===null?raw:pre+clock;});
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Phoenix',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));
 const v=k=>parts.find(x=>x.type===k)?.value;const today=new Date(Date.UTC(+v('year'),+v('month')-1,+v('day')));
 const days=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
 const unit='(?:today|tomorrow|(?:this |next )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|(?:[1-9]|1[0-2])(?::[0-5]\\d)?\\s*(?:am|pm))';
 if(/\b(?:or|either)\b/.test(t)&&(/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|am|pm)\b/.test(t)))return {ambiguous:true};
 const restart=t.split(/\b(?:no wait|hold on|actually|sorry|correction)\b[, ]+/);if(restart.length>1&&new RegExp(unit,'i').test(restart.at(-1)))t=restart.at(-1);
 if(/^(?:no[, ]+)?(?:not|anything but|except)\s+(?:at\s+)?(?:[1-9]|1[0-2]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?::[0-5]\d)?\s*(?:am|pm)?[.!? ]*$/i.test(t))return {ambiguous:true,scheduleClarify:true,preserveDate:true};
 const negativeFirst=t.match(new RegExp('^(?:no[, ]+)?not\\s+('+unit+')\\s*[, ]*(.*)$','i'));
 if(negativeFirst){if(!negativeFirst[2]||!new RegExp(unit,'i').test(negativeFirst[2]))return {ambiguous:true};if(/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(negativeFirst[1])&&!/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(negativeFirst[2]))return {ambiguous:true,scheduleClarify:true};t=negativeFirst[2];}
 const negativeLast=t.match(new RegExp('^(.+?)\\s+(?:not|rather than)\\s+('+unit+')[.! ]*$','i'));if(negativeLast&&new RegExp(unit,'i').test(negativeLast[1]))t=negativeLast[1];
 const out={};const day=t.match(/\b(today|tomorrow|(?:this |next )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/);
 if(day){let n=0;const word=day[1];if(word==='tomorrow')n=1;else if(word!=='today'){const d=days.indexOf(word.replace(/^(this|next) /,''));n=(d-today.getUTCDay()+7)%7;if(word.startsWith('next '))n+=7;}const date=new Date(+today+n*86400000);out.date=date.toISOString().slice(0,10);}
 // An explicit calendar date supersedes an inferred weekday. Reject an
 // impossible date or conflicting weekday instead of silently retaining the
 // draft's prior day. Interpret dates against Arizona local today.
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const ordinals={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9,tenth:10,eleventh:11,twelfth:12,thirteenth:13,fourteenth:14,fifteenth:15,sixteenth:16,seventeenth:17,eighteenth:18,nineteenth:19,twentieth:20,thirtieth:30};
 const ordinalWords='(?:twenty[ -](?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)|thirty[ -]first|'+Object.keys(ordinals).join('|')+')';
 const ordinalVal=x=>ordinals[x]??(/^(twenty|thirty)[ -]/.test(x)?(x.startsWith('twenty')?20:30)+ordinals[x.split(/[ -]/).at(-1)]:null);
 const monthWords='('+months.join('|')+')';
 t=t.replace(new RegExp('\\b'+monthWords+'\\s+(?:the\\s+)?('+ordinalWords+')\\b','g'),(raw,m,ord)=>m+' '+ordinalVal(ord));
 t=t.replace(new RegExp('\\b(?:the\\s+)?('+ordinalWords+')\\s+of\\s+'+monthWords+'\\b','g'),(raw,ord,m)=>m+' '+ordinalVal(ord));
 const explicit=t.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?(?:[, ]+(20\d{2}))?\b/);
 if(explicit){
  const m=months.indexOf(explicit[1]),d=+explicit[2];let y=explicit[3]?+explicit[3]:today.getUTCFullYear();
  let date=new Date(Date.UTC(y,m,d));
  if(!explicit[3]&&date<today){y++;date=new Date(Date.UTC(y,m,d));}
  if(date.getUTCMonth()!==m||date.getUTCDate()!==d)return {ambiguous:true,scheduleClarify:true};
  if(day&&(/^(?:today|tomorrow)$/.test(day[1])?out.date!==date.toISOString().slice(0,10):days[date.getUTCDay()]!==day[1].replace(/^(this|next) /,'')))return {ambiguous:true,scheduleClarify:true};
  out.date=date.toISOString().slice(0,10);
 }
 // Availability boundaries or exclusions are not an exact requested time.
 // Keep an independently stated date, but require the visitor to pick a time.
 const clock='(?:[1-9]|1[0-2]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?::[0-5]\\d)?(?:\\s*(?:am|pm))?';
 const boundary=new RegExp('\\b(?:after|before|later than|earlier than|not until|no earlier than|no later than|around|about|except|other than)\\s+(?:at\\s+)?'+clock+'\\b','i').test(t);
 const range=new RegExp('\\b(?:between|from)\\s+'+clock+'\\s+(?:and|to|through|until)\\s+'+clock+'\\b|\\b'+clock+'\\s*(?:-|–|—|to|through)\\s*'+clock+'\\b','i').test(t);
 const impossible=/\b(?:can(?:not|'t|’t)|could(?: not|n't|n’t)|won(?:'t|’t)|not available|not at|not on|does(?: not|n't|n’t) work|isn(?:'t|’t) good|unavailable)\b/i.test(t)&&/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|am|pm)\b/i.test(t);
 if(boundary||range||impossible){
  // A negative whole-day statement cannot establish a date preference.
  return {ambiguous:true,scheduleClarify:true,...(!impossible&&out.date?{date:out.date}:!day&&!explicit?{preserveDate:true}:{})};
 }
 if(out.date&&out.date<today.toISOString().slice(0,10))return {past:true,scheduleClarify:true};
 const tm=t.match(/\b([1-9]|1[0-2])(?::([0-5]\d))?\s*([ap])\.?m\.?\b/);
 if(tm){out.time=String((Number(tm[1])%12)+(tm[3]==='p'?12:0)).padStart(2,'0')+':'+(tm[2]||'00');out.ambiguousTime='';}
 else if(/\b(?:at\s+)?noon\b/.test(t)){out.time='12:00';out.ambiguousTime='';}
 else if(/\b(?:at\s+)?midnight\b/.test(t)){out.time='00:00';out.ambiguousTime='';}
 else if(/^\s*(?:a\.?m\.?|p\.?m\.?)[.! ]*$/i.test(t)&&prior.ambiguousTime){
  const [h,m]=prior.ambiguousTime.split(':').map(Number);out.time=String((h%12)+(/^p/i.test(t)?12:0)).padStart(2,'0')+':'+String(m||0).padStart(2,'0');out.ambiguousTime='';
 }else{
  const ambiguous=t.match(/\b(?:at\s+|(?:make it|change(?: it)? to)\s+)([1-9]|1[0-2])(?::([0-5]\d))?\s*[.!? ]*$/);
  if(ambiguous)out.ambiguousTime=ambiguous[1]+':'+(ambiguous[2]||'00');
 }
 if((out.date||prior.date)===today.toISOString().slice(0,10)&&out.time&&out.time<=v('hour')+':'+v('minute'))return {past:true};
 return out;
}
const SHOW_DATE='What day would you like to request the showing?';
const SHOW_TIME='What time in Arizona would you like to request?';
const SHOW_REP='Are you already working with another real estate agent?';
const SHOW_NAME=globalThis.ACE_PRODUCTION_LIVE?'What name should I put on the showing request?':'What fictional test name should I put on the showing request?';
const SHOW_QA_PHONE_NAME='For this private test, I’ll use a reserved fictional phone number. What test name should I put on the request?';
const SHOW_CONTACT='How should we contact you after we check availability: email, phone call, or text?';
const SHOW_NEAR='I found a similar address. Is the home shown in the conversation the one you meant?';
const ACE_BROKER_REPLY='I work for ADT Realty Arizona. I’m here to answer your questions about buying and selling real estate, without obligation.';
const SHOW_PHONE=globalThis.ACE_PRODUCTION_LIVE?'What is your full 10-digit phone number, including the area code?':'What fictional test phone number should I use?';
const SHOW_REVIEW=globalThis.ACE_PRODUCTION_LIVE?'Your showing request is ready. Please review the details. The conversation and showing follow-up answers will be shared if you leave that option checked. Should I submit it? Nothing is booked yet.':'I’ve filled in your showing request. Please review the property, date, time and contact details on screen. Should I send the test request? Nothing is booked or confirmed.';
const SHOW_PENDING_MESSAGE='We’re working on confirming your appointment. We’ll be in contact once the appointment is official.';
const SHOW_PENDING_TEST='Your test showing request is recorded. For a live request, we’d work on confirming the appointment and contact you once it’s official. Nothing is booked or confirmed in this test.';
const SHOW_WAIT='Great, let’s get your showing details. I’ll show you the completed request to review before anything is sent.';
const SHOW_FILLED='I’ve entered your preferred date and time. Nothing is booked or confirmed.';
function ownerShowingDateLabel(date,time){
 const x=new Date(date+'T12:00:00Z');const day=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'}).format(x);
 const [h,m]=time.split(':').map(Number);return day+' at '+(h%12||12)+':'+String(m).padStart(2,'0')+' '+(h>=12?'PM':'AM');
}
const SHOW_EXACT_TIME='I can work with your availability, but I need one exact preferred date and time in Arizona for the request. What works best? Nothing has been sent.';
function ownerShowingScheduleQuestion(){const date=state.ownerShowingScheduleClarify?.date;if(!date)return SHOW_EXACT_TIME;const label=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'}).format(new Date(date+'T12:00:00Z'));return 'What exact time on '+label+' Arizona time would you prefer? Nothing has been sent.';}
function ownerShowingClarifySchedule(dt){
 state.ownerShowingScheduleClarify={date:dt.date||(dt.preserveDate?ownerShowingDraft.date:null)||null};
 // Do not allow either the stale voice approval or the old form review.
 state.showConsentPaused=true;
 if(ownerShowingOpened){ownerShowingEditPending=null;window.parent.postMessage({type:'ace-widget-owner-showing-invalidate-review'},location.origin);}
}
function ownerShowingNext(){
 const d=ownerShowingDraft;
 if(globalThis.ACE_PRODUCTION_LIVE){
  if(state.ownerShowingScheduleClarify){d.stage=state.ownerShowingScheduleClarify.date?'time':'date';ownerShowingReply(ownerShowingScheduleQuestion());return;}
  if(!d.date){d.stage='date';ownerShowingReply(SHOW_DATE);return;}
  if(!d.time){d.stage='time';ownerShowingReply(d.ambiguousTime?'Did you mean '+d.ambiguousTime.replace(/:00$/,'')+' AM or PM Arizona time?':SHOW_TIME);return;}
  if(!d.contact){d.stage='contact';ownerShowingReply('You’d like to see this home on '+ownerShowingDateLabel(d.date,d.time)+' Arizona time. We’ll check availability. '+SHOW_CONTACT);return;}
  if(!d.name){d.stage='name';const prompt=d.eitherContact?SHOW_EITHER_NAME:SHOW_NAME;delete d.eitherContact;ownerShowingReply(prompt);return;}
  if(d.contact==='email'&&!d.email){d.stage='email';ownerShowingReply('What email address should I use?');return;}
  if(d.contact!=='email'&&!d.phone){d.stage='phone';ownerShowingReply(SHOW_PHONE);return;}
  if(!d.representation&&buyerProfile.represented===false)d.representation='unrepresented';
  if(!d.representation){d.stage='representation';ownerShowingReply(SHOW_REP);return;}
  if(buyerProfile.represented!==false||!realShowingListingKey){ownerShowingReply('Please confirm the property and whether you have a buyer’s agent. Nothing has been sent.');return;}
  d.stage='review';state.showConsentPaused=false;reviewConversation(d);if(widgetMode)window.parent.postMessage({type:'ace-widget-measurement',event:'request_reviewed'},location.origin);const revision=d.reviewRevision=(d.reviewRevision||0)+1;
  sellerReply('Your showing request is ready. Please review the details. The conversation and showing follow-up answers will be shared if you leave that option checked. Should I submit it? Nothing is booked yet.',{render:box=>{const card=elem('div','data-card');card.append(elem('strong','','Showing request · review'),elem('p','fine','Property: '+ownerShowingSelectedAddress),elem('p','fine','Preferred time: '+ownerShowingDateLabel(d.date,d.time)+' Arizona time'),elem('p','fine','Name: '+d.name),elem('p','fine','Preferred contact: '+d.contact),elem('p','fine',(d.contact==='email'?'Email: ':'Phone: ')+(d.contact==='email'?d.email:d.phone)),elem('p','fine','By submitting, you permit ADT Realty to contact you about this request using your selected method. No unrelated marketing consent. Not a confirmed appointment.'));const buttons=elem('div','actions');action(buttons,'Submit showing request',()=>{if(ownerShowingDraft===d&&d.stage==='review'&&d.reviewRevision===revision&&!state.showConsentPaused)ownerShowingFill(true);});action(buttons,'Cancel',()=>{if(ownerShowingDraft===d&&d.stage==='review'){resetOwnerShowing();sellerReply('Cancelled. Nothing was sent.');}});conversationReviewCard(card,d,true);card.append(buttons);box.append(card);}});return;
 }

 if(!d.representation&&buyerProfile.represented===false)d.representation='unrepresented';
 if(!d.representation){d.stage='representation';ownerShowingReply(SHOW_REP);return;}
 if(state.ownerShowingScheduleClarify){d.stage=state.ownerShowingScheduleClarify.date?'time':'date';ownerShowingReply(ownerShowingScheduleQuestion());return;}
 if(!d.date){d.stage='date';ownerShowingReply(SHOW_DATE);return;}
 if(!d.time){d.stage='time';ownerShowingReply(d.ambiguousTime?'Did you mean '+d.ambiguousTime.replace(/:00$/,'')+' AM or PM Arizona time?':SHOW_TIME);return;}
 if(!d.contact){d.stage='contact';const label=ownerShowingDateLabel(d.date,d.time);ownerShowingReply('You’d like to see this home on '+label+' Arizona time. We’ll check availability. '+SHOW_CONTACT);return;}
 if(!d.name){d.stage='name';ownerShowingReply(d.contact==='call'||d.contact==='text'?SHOW_QA_PHONE_NAME:SHOW_NAME);return;}
 if(d.contact!=='email'&&!d.phone){d.stage='phone';ownerShowingReply(SHOW_PHONE);return;}
 d.stage='review';state.showConsentPaused=false;ownerShowingReply(SHOW_REVIEW);
}
function ownerShowingFill(submit=false){
 if(!ownerShowingOpened)return;
 if(globalThis.ACE_PRODUCTION_LIVE){const d=ownerShowingDraft;if(!submit){if(!['sending','status_pending'].includes(d.stage))ownerShowingNext();return;}if(d.stage!=='review'||state.showConsentPaused||state.ownerShowingScheduleClarify||buyerProfile.represented!==false||!realShowingListingKey)return;d.stage='sending';sellerWaiting(true);const fields={listingKey:realShowingListingKey,date:d.date,time:d.time,contact:d.contact,name:d.name,representation:d.representation,email:d.contact==='email'?d.email:'',...(d.contact==='email'?{}:{phone:d.phone}),...reviewedConversationFields(d)};void deliverRealRequest('showing',fields).then(r=>{if(ownerShowingDraft!==d)return;if(r.ok){state.showingFollowupShare=d.shareConversation&&r.followupTicket?{ticket:r.followupTicket,from:d.reviewedShareLength}:null;ownerShowingCompletion(r.contactRestricted?'Your showing request has been received. Existing contact preferences may prevent follow-up. Contact ADT Realty directly if needed. No appointment is confirmed.':SHOW_PENDING_MESSAGE);resetOwnerShowing(true);}else if(r.unknown){d.stage='status_pending';ownerShowingReply('I couldn’t confirm delivery. Please don’t submit another copy. No appointment is confirmed.');}else{d.stage='review';ownerShowingReply(r.error);ownerShowingNext();}}).finally(()=>sellerWaiting(false));return;}

 if(ownerShowingDraft.stage==='sending'&&ownerShowingEditPending!==null)return;
 if(submit&&(state.showConsentPaused||state.ownerShowingScheduleClarify||buyerProfile.represented===null||buyerProfile.represented===true))return;
 if(submit)ownerShowingDraft.stage='sending';
 const nonce=++ownerShowingNonce;ownerShowingEditPending=nonce;
 const d=ownerShowingDraft,fields={};for(const k of ['date','time','representation','name','contact','phone'])if(typeof d[k]==='string')fields[k]=d[k];
 window.parent.postMessage({type:'ace-widget-owner-showing-fill',nonce,fields,submit:submit===true},location.origin);
 setTimeout(()=>{if(ownerShowingEditPending!==nonce)return;ownerShowingEditPending=null;ownerShowingReply('I couldn’t confirm the showing form update. Please review it on screen. Nothing is confirmed.');},8000);
}

function ownerContactName(raw){
 let t=String(raw||'').trim().replace(/[’‘]/g,"'");
 if(/\b(?:no wait|sorry|actually|correction)\b[ ,]+/i.test(t))t=t.split(/\b(?:no wait|sorry|actually|correction)\b[ ,]+/i).at(-1);
 if(/^no not\b/i.test(t)){const m=t.match(/\b(?:it's|it is|my name is)\s+(.+)$/i);if(!m)return '';t=m[1];}
 t=t.replace(/^(?:(?:(?:the|my) (?:test )?)?name (?:is|to|should be)|use (?:the name )?|put|call me|it's|it is|i am|i'm)\s+/i,'').trim().replace(/[.! ]+$/,'');
 if(/\b(?:rather not|do not|don't|not sure|want to|need to|give my name)\b/i.test(t))return '';
 const m=t.match(/^(.+?)\s+not\s+(.+)$/i);if(m)t=m[1];
 if(/\b(?:rather not|don't|do not|can't|cannot|not sure|hold on|hang on|wait|need to|want to|ask my|my (?:wife|husband|spouse|name)|why|what|who|how|that's|give my|no thanks|never mind|not now|no name|not ready|i need|i want|i have|i'll|i just|yes|okay|sure|yeah)\b/i.test(t)||/[?]/.test(t))return '';
 return /^[\p{L}][\p{L}' .-]{1,90}$/u.test(t)?t:'';
}
function ownerShowingContactOptions(text){
 const t=String(text||'').toLowerCase().replace(/[’]/g,"'");
 const hits=[...t.matchAll(/\b(?:email|e-mail|texts?|sms|phone(?: calls?)?|calls?)\b/g)],allowed=new Set(),denied=new Set();
 for(const m of hits){
  const channel=/email|e-mail/.test(m[0])?'email':/text|sms/.test(m[0])?'text':'call';
  const prefix=t.slice(Math.max(0,m.index-100),m.index);
  const negative=/(?:^|\b)(?:no|not|don't|do not|never|rather not)(?:\s+(?:want|prefer|use|to|me|via|by|any))*\s*(?:(?:email|e-mail|texts?|sms|phone(?: calls?)?|calls?)(?:\s+(?:me|us))?\s*(?:,?\s*(?:or|and|nor)\s+))*$/i.test(prefix);
  (negative?denied:allowed).add(channel);
 }
 const channels=[...allowed].filter(x=>!denied.has(x));
 const explicit=channels.length>1&&t.match(/\b(?:prefer|rather|just|only)\s+(?:you\s+)?(?:to\s+)?(?:use\s+)?(email|e-mail|text|sms|phone(?: call)?|call)\b/i);
 const preferred=explicit?(/email|e-mail/.test(explicit[1])?'email':/text|sms/.test(explicit[1])?'text':'call'):'';
 const eitherPhone=channels.length===2&&channels.includes('text')&&channels.includes('call')&&!preferred;
 return {method:channels.length===1?channels[0]:preferred&&channels.includes(preferred)?preferred:eitherPhone?'text':'',eitherPhone,deniedPhone:denied.has('text')&&denied.has('call')};
}
function ownerShowingContactChoice(text){return ownerShowingContactOptions(text).method;}
const CONTACT_EITHER_TEXT='Either works. I’ll use text as your preferred contact method. ';
const SHOW_EITHER_NAME=CONTACT_EITHER_TEXT+'What name should I put on the showing request?';
const AGENT_EITHER_NAME=CONTACT_EITHER_TEXT+'What name should I put on the contact request?';
function negativeRepresentationAnswer(raw){
 const t=String(raw||'').trim().replace(/[’]/g,"'");
 return /^(?:(?:uh|um|well|actually|yeah|no)[,. ]+)*(?:(?:already (?:working with )?(?:another |an? )?(?:real estate )?agent)[,. ]+)?(?:not (?:at (?:this|the) moment|at present|at this time|right now|currently|presently|yet)|no one yet|currently no|i'm not|i am not|we're not|we are not|not working with one)[.!? ]*$/i.test(t);
}
// One predicate for the review guard and the submission route. Only an
// explicit, current reviewed showing can consume these short approvals;
// nothing conditional, mixed with a correction, or meant for another task.
const SHOW_FINANCING_QUESTION='Have you spoken with a lender yet, or are you already pre-qualified or pre-approved?';
const SHOW_AGREEMENT_QUESTION='The agent will also discuss the buyer-broker agreement with you. Are you familiar with that?';
const SHOW_AGREEMENT_EXPLAIN='It’s a written agreement explaining the agent’s services, duration, and compensation. Since you’re looking at one home, you can ask for an agreement limited to that showing. The agent can discuss the terms with you before the tour.';
const SHOW_AGREEMENT_MORE='Does that make sense, or do you have another question about it?';
const SHOW_OTHER_HOMES='Are there any other homes you’d like to see?';
const SHOW_OTHER_SELECT='Which other home would you like to see? I’ll bring your search back.';
const SHOW_OTHER_NONE='While the agent is working on confirming your appointment, you can still ask me about financing or any other real estate questions. What can I help you with?';
const SHOW_BOOKMARK='No problem. Be sure to bookmark me and come back anytime.';
const SHOW_PREVIEW_MESSAGE='Your test showing request was previewed. Nothing was sent or booked.';
const SHOW_FINANCING_STATUS='Your financing preference is noted. You don’t need to share private financial details here.';
const SHOW_FINANCING_NOT_YET='No problem. Getting pre-approved can help you understand your budget. Would you like information on how to get started?';
const SHOW_FINANCING_CLARIFY='Have they issued your pre-approval yet?';
const SHOW_STATUS_PENDING='The request is still being checked. Please review its status on screen; do not send another request. Nothing is booked or confirmed.';
function buyerFinancingStatus(raw){
 const t=String(raw||'').toLowerCase().replace(/[’‘]/g,"'");
 if(/\b(?:my buyer|the buyer|buyer is|seller|selling my|my client)\b/.test(t)||/^(?:what|why|how|can|could|would|do|does|is|are|should)\b/.test(t))return '';
 if(/\b(?:i|we)(?:'m|'re| am| are| will be| plan to be)?\s+(?:paying|buying|planning to pay|going to pay|will pay|pay)\s+(?:in )?cash\b/.test(t)||/^(?:cash|cash buyer|all cash|pay cash|paying cash)[.! ]*$/.test(t))return 'cash';
 if(/\bpre[- ]?approv\w*\b/.test(t)){
  const pieces=t.split(/\b(?:actually|correction|sorry|no wait|well no)[,. ]+/),last=pieces.at(-1);
  if(pieces.length>1){
   if(/^(?:(?:i(?:'m| am| haven't been| have not been)|we(?:'re| are| haven't been| have not been)) )?(?:not yet|not pre[- ]?approved|haven't|have not|no)[.!?, ]*$/.test(last))return 'not_yet';
   if(/^(?:i(?:'m| am| have)|we(?:'re| are| have)|yes|already)[.!?, ]*$/.test(last))return 'approved';
   const corrected=buyerFinancingStatus(last);if(corrected==='approved'||corrected==='not_yet')return corrected;
  }
 }
 if(/\b(?:i|we)(?:'m|'re| am| are| have| haven't| have not)?\s+(?:(?:not|never) (?:yet |been )?|not yet )pre[- ]?approved\b|\b(?:not yet|haven't been|have not been) pre[- ]?approved\b/.test(t))return 'not_yet';
 if(/\b(?:my|our) (?:lender|mortgage broker|bank|loan officer) (?:has |already |has already )?pre[- ]?approved (?:me|us)\b/.test(t))return 'approved';
 if(/\b(?:i|we)(?:'m|'re| am| are| have)?\s+(?:already |been )?pre[- ]?approved\b/.test(t)||/^(?:pre[- ]?approved|already pre[- ]?approved)[.! ]*$/.test(t))return 'approved';
 if(/\b(?:not|never|haven't been|have not been)\s+(?:yet )?pre[- ]?qualified\b/.test(t))return 'not_yet';
 if(/\b(?:i|we)(?:'m|'re| am| are| have)?\s+(?:already |been )?pre[- ]?qualified\b/.test(t)||/^(?:pre[- ]?qualified|already pre[- ]?qualified)[.! ]*$/.test(t))return 'qualified';
 if(/\b(?:i|we)(?:'ve| have)?\s+(?:already )?(?:spoken|talked|been talking|met|checked in) (?:to|with) (?:a |my |our |the )?(?:lender|loan officer|mortgage lender|mortgage broker)\b/.test(t)||/^(?:just (?:spoken|talked)(?: to| with) (?:a |my |the )?lender|spoke to a lender)[.! ]*$/.test(t))return 'spoken';
 return '';
}
function ownerShowingCompletion(base){
 state.postShowingOtherHomes=true;state.postShowingAgreement=false;state.postShowingFinancing=false;state.postShowingOpenQuestions=false;
 unifiedConversation.pending='none';
 ownerShowingReply(base+' '+SHOW_OTHER_HOMES);
}
function shareShowingFollowup(){const x=state.showingFollowupShare;state.showingFollowupShare=null;if(!x||sharedVisibleOverflow)return;const transcript=sharedVisibleTurns.slice(x.from).join('\n');if(!transcript||transcript.length>3400)return;void fetch('/ask-ace/full/api/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'followup',followupTicket:x.ticket,transcript,consent:true}),cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok||data.ok!==true||data.accepted!==true)throw Error('unverified');}).catch(()=>sellerReply('Your showing request is already recorded, but I couldn’t confirm that the follow-up conversation was added.'));}
function postShowingFinancing(raw){
 if(state.postShowingOpenQuestions){state.postShowingOpenQuestions=false;const t=String(raw||'').trim();if(globalThis.ACE_IDX_LINK.ownerSearchDecline(t)||/^(?:(?:no|nah|nope)[,. ]+)?(?:i(?:'m|’m| am) (?:good|all set|okay)|that(?:'s|’s| is) all|no other questions|nothing else|not at the moment)[.!?, ]*$/i.test(t)){sellerTurn(t);sellerReply(SHOW_BOOKMARK);return true;}return false;}
 if(state.postShowingOtherHomes){
  state.postShowingOtherHomes=false;
  const text=String(raw||'').trim(),idx=globalThis.ACE_IDX_LINK,status=buyerFinancingStatus(text);
  if(status)buyerProfile.financingStatus=status;
  const yes=idx.ownerSearchConfirmation(text)||/^(?:yes|yeah|yep|sure)[,. ]+(?:there is|there are|one more|another one|a few more)[.!?, ]*$/i.test(text);
  const no=idx.ownerSearchDecline(text)||negativeRepresentationAnswer(text)||/^(?:(?:no|nope|nah)[,. ]+)?(?:that is all|that's all|that’s all|just (?:this|that|the) (?:one|home)|only (?:this|that|the) (?:one|home)|i (?:am|'m) good|i (?:just|only) (?:want to|wanna|would like to) see (?:this|that|the|one|just one) (?:home|property|house)?)(?: (?:for now|right now|at (?:this|the) moment|today|at this time))?[.!?, ]*$/i.test(text);
  const address=ownerShowingAddress(text);
  if(yes||address){
   const prior=buyerProfile.preferences||state.filters||{},r=idx.link(prior);
   sellerTurn(text);if(!r.error){buyerProfile.pausedSearch=false;sellerReply(address?'I’ve noted the other home. I’ll bring your search back. Say “showing” once the home is visible.':SHOW_OTHER_SELECT,{render:box=>renderIdxLink(box,r.criteria)});if(address){ownerShowingReference=address;state.ownerShowingChoicePending=true;}}
   else sellerReply('Which other home would you like to see?');
   shareShowingFollowup();return true;
  }
  if(no){
   sellerTurn(text);state.postShowingFinancing=!buyerProfile.financingStatus;state.postShowingAgreement=!state.postShowingFinancing;state.postShowingOpenQuestions=false;
   sellerReply(state.postShowingFinancing?SHOW_FINANCING_QUESTION:SHOW_AGREEMENT_QUESTION);return true;
  }
  // A new topic cancels this follow-up instead of treating later yes as approval.
  state.showingFollowupShare=null;return false;
 }

 if(state.postShowingAgreement){
  const text=String(raw||'').trim().replace(/[’‘]/g,"'"),questions=state.postShowingAgreement==='questions';
  const yes=globalThis.ACE_IDX_LINK.ownerSearchConfirmation(text)||/^(?:(?:yes|yeah|yep)[,. ]+)?(?:i (?:am|'m|know (?:about )?it|have heard of it)|i'm familiar|we're familiar|i know what it is|familiar|already familiar|i understand|that makes sense|that's good|that's fine|i'm good|all set)[.!?, ]*$/i.test(text);
  const no=globalThis.ACE_IDX_LINK.ownerSearchDecline(text)||negativeRepresentationAnswer(text)||/^(?:(?:no|nope|nah)[,. ]+)?(?:not really|not familiar|i(?:'m| am) not familiar|i (?:haven't|have not) heard of it|i (?:don't|do not) know (?:what it is|about it)|never heard (?:of|about) it|what(?:'s| is) (?:that|it|a buyer[- ]broker agreement)|can you explain (?:that|it))[.!?, ]*$/i.test(text);
  const requirement=globalThis.ACE_DAY3_PLAYBOOK?.buyerAgreementRequirementReply(text);
  let answer=requirement||'';
  const question=/\?|\b(?:what|how|why|can|could|do|does|would|should|explain|tell me)\b/i.test(text);
  if(!answer&&question){
   if(/\b(?:one|single|just (?:this|that)) (?:home|house|property|showing|day|tour)|\b(?:limit|limited|duration|how long|length|term)\b/i.test(text))answer='Yes, the agreement’s duration and scope are negotiable. For this one-home showing, you can ask for an agreement limited to that property or a short time window. The agent can confirm the written terms with you before the tour.';
   else if(/\b(?:commission|compensation|fee|pay|cost)\b/i.test(text))answer='Compensation is negotiable, not a fixed rate. Ask the agent to explain the amount, who may pay it, and what you would owe under the written agreement before signing.';
   else if(/\b(?:exclusive|exclusivity|other agents?)\b/i.test(text))answer='Exclusivity depends on the written agreement. You can discuss a narrower scope with the agent instead of assuming a long or exclusive commitment.';
   else if(/\b(?:cancel|terminate|break|exit|already signed)\b/i.test(text))answer='That depends on the terms of the signed agreement. Ask your agent or broker to review the cancellation provision with you before relying on a particular outcome.';
   else if(/\b(?:buyer[- ]broker|agreement|bba|what(?:'s| is) (?:that|it)|explain (?:that|it))\b/i.test(text))answer=SHOW_AGREEMENT_EXPLAIN;
  }
  if(answer&&!publicPrivateInput(text)){sellerTurn(text);state.postShowingAgreement='questions';sellerReply(answer+' '+SHOW_AGREEMENT_MORE);return true;}
  if(yes||questions&&no||questions&&/^(?:no (?:more|other) questions|nothing else|i'm all set)[.!?, ]*$/i.test(text)){
   sellerTurn(text);state.postShowingAgreement=false;state.postShowingOpenQuestions=true;sellerReply(SHOW_OTHER_NONE);shareShowingFollowup();return true;
  }
  if(no&&!questions){sellerTurn(text);state.postShowingAgreement='questions';sellerReply(SHOW_AGREEMENT_EXPLAIN+' '+SHOW_AGREEMENT_MORE);return true;}
  if(questions&&/^(?:yes|yeah|sure)[,. ]+(?:i (?:have|do)|a question|one question|another question)[.!?, ]*$/i.test(text)){sellerTurn(text);sellerReply('Of course. What would you like to know about the agreement?');return true;}
  state.postShowingAgreement=false;shareShowingFollowup();return false;
 }
 if(!state.postShowingFinancing)return false;
 const ownClarification=state.postShowingFinancing==='confirm-own',clarifying=state.postShowingFinancing==='confirm'||ownClarification;state.postShowingFinancing=false;
 const t=String(raw||'').trim(),explicit=buyerFinancingStatus(t);
 const positive=/^(?:yes|yeah|yep|i have|i am|we have|already)[.!?, ]*$/i.test(t),negative=negativeRepresentationAnswer(t)||/^(?:(?:no|nope|nah)[,. ]+)*(?:no|nope|not yet|i haven.t|we haven.t)[.!?, ]*$/i.test(t);
 if(!explicit&&!clarifying&&buyerProfile.lenderPreference==='own'&&lenderPreference(t)==='own'&&!lenderChoiceDetails(t).followup){state.postShowingFinancing='confirm-own';sellerTurn(t);sellerReply(SHOW_FINANCING_CLARIFY);return true;}
 if(!explicit&&positive&&!clarifying){state.postShowingFinancing='confirm';sellerTurn(t);sellerReply(SHOW_FINANCING_CLARIFY);return true;}
 const status=explicit||(positive&&clarifying?'approved':negative?(clarifying&&!ownClarification?'spoken':'not_yet'):'');
 if(!status){state.showingFollowupShare=null;return false;}
 buyerProfile.financingStatus=status;state.postShowingOpenQuestions=false;state.postShowingAgreement=true;sellerTurn(t);
 sellerReply((status==='not_yet'||status==='spoken'?'No problem. Getting pre-approved can help you understand your budget.':status==='qualified'?'Prequalification is a useful start. A loan officer can help you confirm preapproval and your budget.':SHOW_FINANCING_STATUS)+' '+SHOW_AGREEMENT_QUESTION);return true;
}
function ownerShowingReviewApproval(raw){
 const t=String(raw||'').toLowerCase().replace(/[’‘]/g,"'").replace(/[,.!?]+/g,' ').replace(/\s+/g,' ').trim();
 if(!t||/\b(?:no|not|never|don't|do not|maybe|if|unless|after|before|later|tomorrow|instead|but|wait|hold|actually|change|another|different|agent|listings?|homes?)\b/.test(t))return false;
 const assent="(?:yes|yeah|yep|sure|okay|ok|absolutely|of course|sounds good|that sounds good|that(?:'s| is) (?:correct|right|fine|perfect|good)|that(?:'d| would) be great|that works|correct|right|perfect)";
 if(new RegExp('^(?:'+assent+'(?: '+assent+')*|go ahead)(?: go ahead)?(?: please| thank you| thanks)?$','i').test(t))return true;
 const lead="(?:"+assent+" )*(?:please )?(?:(?:you can|you may|can you|could you|would you|go ahead and|i authorize you to|i want you to|i'd like you to) )?(?:please )?";
 const object="(?:it|this|that|(?:the|this|that|my) (?:(?:test|showing) ){0,2}request)";
 const send=new RegExp('^'+lead+'(?:send|submit) '+object+'(?: for me| now)?(?: please| thank you| thanks)?$','i');
 return send.test(t)||new RegExp('^(?:'+assent+' )?i (?:approve|authorize) '+object+'(?: please| thank you| thanks)?$','i').test(t);
}
function routeOwnerShowing(t){
 if(!widgetMode||!unifiedMode||!sellerCmaQaEnabled)return false;
 if(ownerShowingEducationIntent(t)){if(ownerShowingActive&&ownerShowingDraft.stage==='review')state.showConsentPaused=true;return false;}
 if(sellerBetaQa){if(ownerShowingIntent(t)==='open'){sellerTurn(t);sellerReply('Showing requests are preview only in this beta. Nothing was submitted or booked.');return true;}return false;}
 // An unrelated contract education question must not refill or re-arm a
 // showing review even if it contains words such as "provide" or "need".
 if(ownerShowingActive&&/\b(?:what|when|how|why|can|do i|does|should|must|tell me|explain)\b/i.test(t)&&/\b(?:spds|spuds|spsd|seller disclosure|earnest money|binsr|inspection|appraisal|contract|escrow|contingenc(?:y|ies))\b/i.test(t)&&!/\b(?:showing|tour|appointment|viewing)\b/i.test(t)){
  if(ownerShowingDraft.stage==='review')state.showConsentPaused=true;
  return false;
 }
 let intent=ownerShowingIntent(t);const choice=state.ownerShowingChoicePending&&/^(?:(?:yes|yeah|yep|sure|okay|ok)[,. ]+)?(?:a |the )?(?:showing|tour|viewing|appointment|request (?:a )?showing|schedule (?:a )?showing)(?: please)?[.!?, ]*$/i.test(t);state.ownerShowingChoicePending=false;if(choice)intent='open';const ref=ownerShowingAddress(t),dt=ownerShowingDateTime(t,Date.now(),state.ownerShowingScheduleClarify?{...ownerShowingDraft,date:state.ownerShowingScheduleClarify.date}:ownerShowingDraft);
 // Results may still be visible while a seller resumes their valuation. An
 // address in a current seller slot is not a reference to a buyer listing.
 if(unifiedMode&&sellerLookup.brainGoal==='seller'&&sellerLookup.stage&&!intent)return false;

 if(!intent&&ownerShowingActive&&!ownerShowingOpened&&(ref||/\b(?:i(?:'d|’d| would) like to see it|i (?:want|need) to see it|show me that home)\b/i.test(t)))intent='open';
 const continuation=ownerShowingActive&&(ownerShowingOpened||ownerShowingPending!==null);
 if(intent||ownerShowingActive)rememberBuyerRepresentation(t);
 if((intent||continuation)&&buyerProfile.represented===true){resetOwnerShowing();sellerTurn(t);ownerShowingReply('Since you already have an agent, please ask them to arrange the showing. No appointment or request was made here.');return true;}
 // A reviewed approval may itself mention "showing request". It is not
 // a fresh request to open a form; consume it only in the active review.
 if(continuation&&ownerShowingOpened&&ownerShowingDraft.stage==='review'&&!state.ownerShowingScheduleClarify&&ownerShowingReviewApproval(t)){sellerTurn(t);ownerShowingFill(true);return true;}
 const allContactDecline=continuation&&/\b(?:please\s+)?(?:don['’]t|do not|never|rather not (?:be|have)|no)\s+(?:contact me|contact us|any contact|be contacted|contacted|follow[ -]?up)\b/i.test(t)&&!/\b(?:instead|just|only|prefer|use)\b.{0,25}\b(?:email|text|phone|call)\b/i.test(t);
 if(intent==='decline'||allContactDecline){resetOwnerShowing();sellerTurn(t);ownerShowingReply('No problem. I won’t send a showing request from this conversation. You can keep browsing.');return true;}
 if(ownerShowingNear&&!intent){
  if(globalThis.ACE_IDX_LINK.ownerSearchConfirmation(t)){sellerTurn(t);ownerShowingNear=false;const nonce=++ownerShowingNonce;ownerShowingPending=nonce;window.parent.postMessage({type:'ace-widget-owner-showing-confirm-near',nonce},location.origin);return true;}
  if(/^(?:no|nope|wrong|not that one)[.! ]*$/i.test(t)){ownerShowingNear=false;sellerTurn(t);ownerShowingReply('Tap the correct home in the search results, or tell me its full street address.');return true;}
 }
 if(!intent&&!continuation&&ref&&!/\b(?:sell|value|estimate|my home|my property)\b/i.test(t)&&state.idxPrepared){
  ownerShowingReference=ref;state.buyerListingReference=ref;state.ownerShowingChoicePending=true;if(dt.ambiguous||dt.past)ownerShowingClarifySchedule(dt);else if(dt.date||dt.time||dt.ambiguousTime)Object.assign(ownerShowingDraft,dt);ownerShowingWhen=ownerShowingPreference(t)||ownerShowingWhen;sellerTurn(t);ownerShowingReply('Would you like more information about that home, or would you like to request a showing?');return true;
 }
 if(continuation&&!intent){
  const d=ownerShowingDraft;
  if(/\b(?:what|repeat|remind|read back)\b/i.test(t)&&/\b(?:did i|i (?:gave|asked|said)|repeat|remind|read back)\b/i.test(t)){
   if(/\b(?:day|date|time)\b/i.test(t)&&d.date&&d.time){sellerTurn(t);sellerReply('You requested '+ownerShowingDateLabel(d.date,d.time)+' Arizona time. Nothing is booked.',{spokenFallback:'I’ve put your requested date and time in the conversation. Nothing is booked.'});return true;}
   if(/\b(?:address|property|home)\b/i.test(t)&&ownerShowingSelectedAddress){sellerTurn(t);sellerReply('You selected '+ownerShowingSelectedAddress+'.',{privateAddress:true,spokenFallback:'I’ve put the listing information in our conversation.'});return true;}
   if(/\bname\b/i.test(t)&&d.name){sellerTurn(t);sellerReply('You gave the name '+d.name+'.',{spokenFallback:'I’ve put the name in the conversation.'});return true;}
  }
  if(d.stage==='sending'||d.stage==='status_pending'){sellerTurn(t);ownerShowingReply('The request is still being checked. Please review its status on screen; do not send another request. Nothing is booked or confirmed.');return true;}
  // At the actual send review, a conversational refusal cancels the draft
  // before date words like "not today" can be mistaken for a reschedule.
  // At representation, "no" still means no existing agent, not cancellation.
  if(d.stage==='review'&&(globalThis.ACE_IDX_LINK.ownerSearchDecline(t)||/\b(?:don['’]t|do not|rather not|not ready to|hold off on)\b.{0,30}\b(?:send|submit|request|book|schedule)\b/i.test(t)||/\bmy (?:own |buyer.s )?(?:agent|realtor) (?:is |will be |will |can )?(?:arrang(?:ing|e)|schedul(?:ing|e)|book(?:ing)?|set(?:ting)? up)\b/i.test(t))){resetOwnerShowing();unifiedConversation.pending='none';sellerTurn(t);ownerShowingReply('No problem. Nothing was sent.');return true;}
  if(/\b(?:change (?:the )?search|look at homes|buy in|sell my|value of my|different home|new search)\b/i.test(t)){resetOwnerShowing();return false;}
  if(dt.ambiguous){sellerTurn(t);ownerShowingClarifySchedule(dt);ownerShowingReply(dt.scheduleClarify?ownerShowingScheduleQuestion():'Which day or time should I use? I’ll keep your current request unchanged until you confirm.');return true;}
  if(dt.past){sellerTurn(t);ownerShowingClarifySchedule(dt);ownerShowingReply('That time has already passed. What future date and time should I request?');return true;}
  if(state.ownerShowingScheduleClarify&&dt.date&&!dt.time){state.ownerShowingScheduleClarify.date=dt.date;sellerTurn(t);ownerShowingReply(SHOW_TIME);return true;}
  if(state.ownerShowingScheduleClarify&&dt.time&&!dt.date&&!state.ownerShowingScheduleClarify.date){sellerTurn(t);ownerShowingReply(ownerShowingScheduleQuestion());return true;}
  if(dt.ambiguousTime&&!dt.time){sellerTurn(t);Object.assign(d,dt);delete d.time;d.stage='time';ownerShowingReply('Did you mean '+dt.ambiguousTime.replace(/:00$/,'')+' AM or PM Arizona time?');return true;}
  if(dt.date||dt.time){sellerTurn(t);if(state.ownerShowingScheduleClarify){if(!dt.date)dt.date=state.ownerShowingScheduleClarify.date;state.ownerShowingScheduleClarify=null;}Object.assign(d,dt);ownerShowingWhen=ownerShowingPreference(t)||ownerShowingWhen;if(ownerShowingOpened)ownerShowingFill();return true;}
  if(state.ownerShowingScheduleClarify&&d.stage!=='representation'){sellerTurn(t);ownerShowingReply(ownerShowingScheduleQuestion());return true;}
  if(/\b(?:fill (?:it|the form) out|fill (?:out|in)|complete (?:it|the form)|do (?:it|that) for me|you fill|you enter)\b/i.test(t)){sellerTurn(t);if(ownerShowingOpened)ownerShowingFill();return true;}
  if(d.stage==='representation'){
   if(/^(?:yes|yeah|yep|i do|already have an agent|i have an agent)[.! ]*$/i.test(t)||/\b(?:i|we) (?:have |already )?signed (?:an? |the |my |our )?(?:written )?(?:buyer[- ]broker|buyer representation|buyer agency) agreement\b/i.test(t)&&! /\b(?:not|never|expired|ended)\b/i.test(t)){buyerProfile.represented=true;resetOwnerShowing();sellerTurn(t);ownerShowingReply('Since you already have an agent, please ask them to arrange the showing. No appointment or request was made here.');return true;}
   if(buyerProfile.represented===false||negativeRepresentationAnswer(t)||/^(?:no|nope|not yet|i do not|i don.t|not working with an agent|no agent)(?:[,. ]+(?:i do not|i don.t|not yet|no agent|no agreement))*[.! ]*$/i.test(t)){d.representation='unrepresented';buyerProfile.represented=false;}
   else if(buyerProfile.represented===null||/not sure|unsure|don.t know|not certain/i.test(t)){buyerProfile.represented=null;delete d.representation;state.showConsentPaused=true;sellerTurn(t);ownerShowingReply('Are you currently working with an agent for this home or purchase? Nothing has been sent.');return true;}
   else if(/\b(?:haven.t|have not|didn.t|did not|never) signed\b/i.test(t)){sellerTurn(t);ownerShowingReply('Are you currently working with another real estate agent?');return true;}
   else if(!intent){sellerTurn(t);ownerShowingReply(SHOW_REP);return true;}
  }else if(d.stage==='name'){
   if(/^(?:who|what|why|where|when|how|can|could|would|do|does|is|are)\b/i.test(t)){sellerTurn(t);ownerShowingReply(SHOW_NAME);return true;}
   const name=ownerContactName(t);
   if(!name||!/^[\p{L}][\p{L}'’. -]{1,90}$/u.test(name)||/^(?:yes|no|sure|okay|what|why|how|please)$/i.test(name)){sellerTurn(t);ownerShowingReply(SHOW_NAME);return true;}d.name=name;
  }else if(d.stage==='contact'){
   const choice=ownerShowingContactOptions(t),channel=choice.method;if(channel)d.contact=channel;else{sellerTurn(t);ownerShowingReply(choice.deniedPhone?'No problem. Would email work for this request, or would you prefer not to submit it?':SHOW_CONTACT);return true;}
   if(globalThis.ACE_PRODUCTION_LIVE){delete d.phone;delete d.email;d.eitherContact=choice.eitherPhone;if(channel==='email'){const email=agentContactEmail(t);if(email)d.email=email;}else{const phone=agentContactPhone(t);if(phone)d.phone=phone;}}else if(d.contact==='call'||d.contact==='text')d.phone='2025550100';else delete d.phone;
  }else if(globalThis.ACE_PRODUCTION_LIVE&&d.stage==='email'){
   const email=agentContactEmail(t);if(!email){sellerTurn(t);ownerShowingReply('What email address should I use?');return true;}d.email=email;
  }else if(d.stage==='phone'){
   if(globalThis.ACE_PRODUCTION_LIVE){const phone=agentContactPhone(t);if(!phone){sellerTurn(t);ownerShowingReply(SHOW_PHONE);return true;}d.phone=phone;}else{const phone=t.replace(/\D/g,'');if(!/^20255501\d{2}$/.test(phone)){d.phone='2025550100';}else d.phone=phone;}

  }else if(d.stage==='review'){
   const correctionName=t.match(/^(?:(?:no|actually|sorry)[,. ]+)?(?:(?:(?:the|my) (?:test )?)?name (?:is|to|should be)|change (?:the |my )?name to|call me|use the name)\s+([\p{L}][\p{L}'’. -]{1,90})[.! ]*$/iu);
   if(correctionName){const name=ownerContactName(correctionName[1]);if(!name){sellerTurn(t);ownerShowingReply(SHOW_NAME);return true;}d.name=name;sellerTurn(t);ownerShowingFill();return true;}
   if(globalThis.ACE_PRODUCTION_LIVE){const email=agentContactEmail(t),phone=agentContactPhone(t);if(email||phone){d.contact=email?'email':d.contact==='text'?'text':'call';d.email=email||'';d.phone=phone||'';sellerTurn(t);ownerShowingFill();return true;}}
   const correctedChannel=ownerShowingContactChoice(t);
   if(correctedChannel&&/\b(?:instead|actually|change|prefer|use|rather|just|only)\b/i.test(t)&&!/\b(?:send (?:it|the test request)|submit|go ahead and send)\b/i.test(t)){
    d.contact=correctedChannel;if(globalThis.ACE_PRODUCTION_LIVE){delete d.phone;delete d.email;}else if(d.contact==='email')delete d.phone;else d.phone='2025550100';sellerTurn(t);ownerShowingFill();return true;
   }
   if(ownerShowingReviewApproval(t)){sellerTurn(t);ownerShowingFill(true);return true;}
   if(/^(?:no|no thanks|not now|cancel)[.! ]*$/i.test(t)){resetOwnerShowing();sellerTurn(t);ownerShowingReply('No problem. Nothing was sent.');return true;}
   return false;
  }else if(!intent){if(/^(?:yes|yeah|yep|please|okay|ok|sure)[.! ]*$/i.test(t)){sellerTurn(t);ownerShowingNext();return true;}return false;}
  sellerTurn(t);ownerShowingFill();return true;
 }
 if(!intent&&!continuation){if(ownerShowingActive||/\b(?:change (?:the )?search|look at homes|buy in|sell my|value of my|different home|new search)\b/i.test(t)){resetOwnerShowing();}return false;}
 sellerTurn(t);unifiedConversation.pending='none';ownerShowingActive=true;
 if(ref){ownerShowingReference=ref;ownerShowingNear=false;}if(dt.ambiguous||dt.past){ownerShowingClarifySchedule(dt);if(ownerShowingOpened){ownerShowingReply(ownerShowingScheduleQuestion());return true;}}else if(state.ownerShowingScheduleClarify&&ownerShowingOpened){if(dt.time&&(dt.date||state.ownerShowingScheduleClarify.date)){if(!dt.date)dt.date=state.ownerShowingScheduleClarify.date;state.ownerShowingScheduleClarify=null;Object.assign(ownerShowingDraft,dt);}else{if(dt.date)state.ownerShowingScheduleClarify.date=dt.date;ownerShowingReply(ownerShowingScheduleQuestion());return true;}}else if(dt.date||dt.time||dt.ambiguousTime)Object.assign(ownerShowingDraft,dt);
 const when=ownerShowingPreference(t);if(when)ownerShowingWhen=when;
 if(intent==='details'&&!ownerShowingOpened){ownerShowingReply('Choose the home first. In the private showing-request form, enter your preferred Arizona date and time, whether you already have an agent, your test name and contact preference, and explicitly authorize the request. No appointment is booked until an agent checks availability.');return true;}
 if(ownerShowingOpened){ownerShowingFill();return true;}
 const nonce=++ownerShowingNonce;ownerShowingPending=nonce;
 window.parent.postMessage({type:'ace-widget-owner-showing-open',nonce,...(ownerShowingReference?{reference:ownerShowingReference}:{})},location.origin);
 setTimeout(()=>{if(ownerShowingPending!==nonce)return;ownerShowingPending=null;ownerShowingReply('Tap the home you want in your search results, then say “request a showing.” Nothing has been requested or booked.');},1800);
 return true;
}
function handleOwnerShowingResult(e){
 if(!sellerCmaQaEnabled)return false;
 if(e.data?.type==='ace-widget-owner-showing-fill-result'&&ownerShowingEditPending!==null&&e.data.nonce===ownerShowingEditPending){
  ownerShowingEditPending=null;
  if(e.data.status==='filled')ownerShowingNext();
  else if(e.data.status==='represented'){buyerProfile.represented=true;resetOwnerShowing();ownerShowingReply('Since you already have an agent, please ask them to arrange the showing. No appointment or request was made here.');}
  else if(e.data.status==='review_changed'){
   const f=e.data.fields;
   if(!f||!['unrepresented','unsure'].includes(f.representation)||!/^\d{4}-\d{2}-\d{2}$/.test(f.date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(f.time)||!['email','text','call'].includes(f.contact)||typeof f.name!=='string'||!/^\p{L}[\p{L}'’. -]{1,90}$/u.test(f.name)||f.contact!=='email'&&!/^20255501\d{2}$/.test(f.phone)){ownerShowingDraft.stage='review';state.showConsentPaused=true;ownerShowingReply('The form changed. Please review your details on screen. Nothing was sent.');return true;}
   ownerShowingDraft={...ownerShowingDraft,date:f.date,time:f.time,representation:f.representation,name:f.name,contact:f.contact,stage:'review'};
   if(f.contact==='email')delete ownerShowingDraft.phone;else ownerShowingDraft.phone=f.phone;
   state.showConsentPaused=false;ownerShowingReply('I see you changed the form. Please verify the updated details. Should I send this test request? Nothing has been sent.');
  }
  else if(e.data.status==='review_incomplete'){ownerShowingDraft.stage='review';state.showConsentPaused=false;ownerShowingReply('The form changed and some details are incomplete. Please finish and review it on screen, then confirm again. Nothing has been sent.');}
  else if(e.data.status==='recorded'){ownerShowingCompletion(SHOW_PENDING_TEST);resetOwnerShowing(true);}
  else if(e.data.status==='preview'){ownerShowingCompletion(SHOW_PREVIEW_MESSAGE);resetOwnerShowing(true);}
  else {if(ownerShowingDraft.stage==='sending'&&e.data.status==='not_confirmed'){ownerShowingDraft.stage='status_pending';ownerShowingReply('The request is still being checked. Please review its status on screen; do not send another request. Nothing is booked or confirmed.');}else{if(ownerShowingDraft.stage==='sending')ownerShowingDraft.stage='review';ownerShowingReply('I couldn’t confirm the showing form update. Please review it on screen. Nothing is confirmed.');}}
  return true;
 }
 if(e.data?.type!=='ace-widget-owner-showing-result'||ownerShowingPending===null||e.data.nonce!==ownerShowingPending)return false;
 ownerShowingPending=null;
 if(e.data.status==='opened'||e.data.status==='already'){if(globalThis.ACE_PRODUCTION_LIVE){if(!/^\d{20,32}$/.test(e.data.listingKey||'')){ownerShowingReply('I couldn’t verify the selected listing. Tap the property again, then request the showing.');return true;}realShowingListingKey=e.data.listingKey;}ownerShowingOpened=true;if(typeof e.data.address==='string'&&e.data.address.length<=180)ownerShowingSelectedAddress=e.data.address;if(e.data.status==='opened')ownerShowingReply(SHOW_WAIT);if(Object.keys(ownerShowingDraft).length)ownerShowingFill();else ownerShowingNext();}
 else if(e.data.status==='near_match'&&typeof e.data.address==='string'&&e.data.address.length<=180){ownerShowingNear=true;sellerReply('Did you mean '+e.data.address+'? Is that the home you’d like to see?',{privateAddress:true,spokenFallback:SHOW_NEAR});}
 else if(e.data.status==='ambiguous'||e.data.status==='not_found')ownerShowingReply('I couldn’t uniquely match that address in the homes currently displayed. Tap the correct property or tell me its full street address. I can open the showing-request form here once the property is identified. No request or appointment has been made.');
 else ownerShowingReply('Tap the property you want in the live results first, then say “request a showing.” I can open the form right here. No appointment or request has been made.');
 return true;
}
function routeBuyerShowing(t){
 if(!/\b(?:schedule|book|request|arrange|set up|would like|want to|can i)\b.{0,65}\b(?:showing|tour|view it|see it|see (?:that|this|the) (?:home|house|property))\b/i.test(t)||/\b(?:what|how|why|if|would i)\b.{0,50}\b(?:showing|tour)\b/i.test(t))return false;
 sellerTurn(t);
 if(buyerProfile.represented===true){sellerReply('Since you’re already working with an agent, please ask them to arrange the showing. You’re welcome to keep browsing homes here without obligation. Nothing is booked in this conversation.');return true;}
 sellerReply((buyerProfile.represented===false?'':'If you already work with a buyer’s agent, coordinate the tour with them. Otherwise, ')+(buyerProfile.represented===false?'Choose':'choose')+' a property from the live search results and use its showing-request option, or contact an ADT Realty agent. Your agent will verify availability and explain any buyer agreement before touring. Nothing is booked in this conversation.',{render:box=>publicContactCard(box)});return true;
}
// Browser-only spoken/typed debt-to-income worksheet. These amounts never
// enter model history, buyer profile, URL, voice payload or localStorage.
const DTI_PROMPT='What is your gross income before taxes, monthly or yearly, and what are your current monthly debt payments?';
const DTI_SUMMARY='I’ve calculated your debt-to-income ratio from the numbers you gave me. The exact figures are in our conversation. This is not a loan decision.';
const DTI_PRICE='I still have your income and debt figures. Your borrowing amount depends on the loan program and which debts will remain. Please review the calculation in our conversation with a loan expert.';
const DTI_CLEAR='I cleared the private debt and income figures from the calculator. Earlier chat messages remain visible until you start over.';
const DTI_JOINT='I’ve kept the other person’s income and debts separate. Are you planning to apply together as co-borrowers?';
const DTI_BALANCE='I have the other numbers you gave me. What is the required monthly payment on the balance you mentioned? Debt-to-income uses monthly payments, not total balances.';
const DTI_TOTAL='I have your updated payment. What is the updated total of all required monthly debt payments? I don’t want to double-count or omit the other debts.';
const DTI_CO_INCOME='What is the co-borrower’s gross income before taxes, and is that monthly or yearly?';
const DTI_CO_DEBT='What are the co-borrower’s required monthly debt payments? Please include any obligations not already counted.';
function clearSpokenDti(raw){
 if(!/\b(?:clear|forget|delete|erase|start over)\b.{0,55}\b(?:debt|income|DTI|debt.to.income|financial numbers|financial figures)\b/i.test(raw))return false;
 privateSpokenDti=null;privateDtiDraft=null;buyerProfile.localDtiUsed=false;buyerProfile.jointDtiUpdated=false;if(ownerShowingActive&&ownerShowingDraft.stage==='review')state.showConsentPaused=true;if(sellerLookup.stage==='cmaReview')state.cmaConsentPaused=true;state.journeyOffer=null;state.loanOfficerOffer=false;unifiedConversation.pending='none';privateAgentOffer=false;if(privateAgentRequest?.stage==='review')privateAgentRequest=null;sellerTurn(raw);sellerReply(DTI_CLEAR);return true;
}
function dtiPeriod(s){return /\b(?:annual(?:ly)?|year(?:ly)?|per year|a year)\b/i.test(s)?'year':/\b(?:month(?:ly)?|per month|a month)\b/i.test(s)?'month':null;}
const DTI_AMOUNT='(?:\\$\\s*)?(\\d[\\d,]*(?:\\.\\d+)?)';
const DTI_DEBT_LABELS={housing:'(?:current\\s+)?(?:mortgage(?: payment)?|housing payment)',car:'(?:car|auto|vehicle) (?:loan|payment)(?:s)?',cards:'(?:min(?:imum)? payments? (?:on|for) (?:my )?credit cards?|credit cards?(?: min(?:imum)? payments?)?|card minimums?|cc(?: (?:debt|debit))?(?: min(?:imum)? payments?)?)',student:'student loans?(?: payments?)?',other:'other (?:recurring |monthly )?debts?(?: payments?)?'};
function dtiNumber(v){return Number(String(v).replace(/,/g,''));}
function dtiParseParty(text,party){
 const t=String(text||''),old={...party.debts},oldTotal=party.total;party.debts||={};party.unknown||={};
 const incs=[...t.matchAll(new RegExp('(?:\\b(?:i|we|she|he|my (?:wife|husband|spouse|partner|co.borrower))\\s+(?:make|makes|earn|earns|bring in|brings in)\\s*|\\b(?:gross|annual|monthly)(?:\\s+(?:gross|annual|monthly))*\\s+(?:income|salary)\\s*(?:is|of|:|around|about)?\\s*|\\b(?:income|salary)\\s*(?:is|of|:|around|about)\\s*)'+DTI_AMOUNT,'gi'))];
 let inc=incs.at(-1);if(inc){const n=dtiNumber(inc[1]),p=dtiPeriod(inc[0]+' '+t.slice((inc.index||0)+inc[0].length,(inc.index||0)+inc[0].length+30).split(/\b(?:mortgage|car|credit|student|debt|have|and her|and his)\b/i)[0]);if(Number.isFinite(n)&&n>0&&n<=100000000){const changed=party.incomeAmount!==undefined&&party.incomeAmount!==n;party.incomeAmount=n;party.incomePeriod=p||(!changed?party.incomePeriod:null)||null;}}
 else if(party.incomeAmount&&!party.incomePeriod&&/^(?:yearly|annual|a year|per year|monthly|a month|per month)[.! ]*$/i.test(t))party.incomePeriod=dtiPeriod(t);
 const except=/\b(?:no|zero) (?:other |monthly )?(?:debt|debts|debt payments)\b\s*(?:except|other than|outside of|besides)\b/i.test(t),none=/\b(?:no|zero) (?:monthly )?(?:debt|debt payments|debts)\b/i.test(t)&&!except;
 if(except||none){party.debts={};party.unknown={};delete party.total;party.ambiguousTotal=false;}
 const labelPattern=Object.entries(DTI_DEBT_LABELS).map(([k,v])=>'(?<'+k+'>'+v+')').join('|');
 const matches=[...t.matchAll(new RegExp('\\b(?:'+labelPattern+')\\b','gi'))],used=[];let changedItem=false;
 for(let i=0;i<matches.length;i++){
  const m=matches[i],key=Object.keys(DTI_DEBT_LABELS).find(k=>m.groups[k]!==undefined),start=m.index,end=matches[i+1]?.index??t.length,segment=t.slice(start+m[0].length,end),before=t.slice(i?matches[i-1].index+matches[i-1][0].length:Math.max(0,start-60),start);
  const scopedBefore=before.split(/(?:[,;](?!\d)|\b(?:and|but|except|besides|actually|no wait)\b)/i).at(-1);
  const future=/\b(?:if|when|once|after|will|would|going to|plan to)\b/i.test(scopedBefore+' '+segment);
  const removed=/\b(?:no|zero|never had|no longer have|don't have|do not have|paid off (?:my|our))\s*$/i.test(scopedBefore)||/^\s*(?:is|was|has been|are|have been)?\s*(?:paid off|gone|zero|no longer owed)\b/i.test(segment)&&!future;
  if(removed){party.debts[key]=0;delete party.unknown[key];changedItem=true;continue;}
  const balance=/\b(?:balance|balances|owe|owed|remaining balance|principal)\b/i.test(segment)||/\b(?:balance|owe|owed)\s*(?:on|for)?\s*$/i.test(scopedBefore);
  let forward=segment.match(new RegExp('^\\s*(?:(?:right now|currently|is|it|are|of|at|about|around|probably|roughly|runs|run|payment|minimum|pay|only|actually|equals)\\s*)*[:=]?\\s*'+DTI_AMOUNT,'i'));
  if(balance){const pay=[...segment.matchAll(new RegExp('\\b(?:minimum|required|monthly)\\s+payments?\\s*(?:is|are|of|at|around|about|:)?\\s*'+DTI_AMOUNT,'gi'))].at(-1);if(pay)forward=pay;else{if(party.debts[key]===undefined||/\b(?:actually|correction|not (?:the )?payment|no wait)\b/i.test(scopedBefore+' '+segment))party.unknown[key]=true;continue;}}
  if(!balance&&forward){const tail=segment.slice((forward.index||0)+forward[0].length);const correction=tail.match(new RegExp('\\b(?:actually|no wait|sorry|correction|make that)\\b[,. ]+'+DTI_AMOUNT,'i'));if(correction)forward=correction;else if(/\b(?:or|maybe)\b\s*\$?\d/.test(tail)){party.unknown[key]=true;continue;}}
  let value=forward?.[1],pos=forward?start+m[0].length+(forward.index||0)+forward[0].lastIndexOf(forward[1]):null;
  if(value===undefined&&!balance){const back=before.match(new RegExp(DTI_AMOUNT+'\\s*(?:a month|per month|monthly)?\\s*(?:on|for)?\\s*(?:my|our|her|his)?\\s*$','i'));if(back){const at=start-before.length+(back.index||0)+back[0].indexOf(back[1]);if(!used.includes(at)){value=back[1];pos=at;}}}
  if(value!==undefined){const n=dtiNumber(value);if(Number.isFinite(n)&&n>=0&&n<=1000000){party.debts[key]=n;delete party.unknown[key];changedItem=true;if(pos!==null)used.push(pos);}}
 }
 const totals=[...t.matchAll(new RegExp('\\b(?:total (?:monthly )?(?:debt payments?|debts?)|monthly debt payments? total|monthly debt payments?|monthly debts?)\\s*(?:of|is|are|come to|about|around|:)?\\s*'+DTI_AMOUNT,'gi'))];const total=totals.at(-1);
 if(none){party.total=0;party.debts={};party.unknown={};party.ambiguousTotal=false;}
 else if(total){party.total=dtiNumber(total[1]);party.ambiguousTotal=party.total<Object.values(party.debts).reduce((a,b)=>a+b,0);}
 else if(changedItem&&Number.isFinite(oldTotal)&&!except){const oldSum=Object.values(old).reduce((a,b)=>a+b,0);if(oldSum===oldTotal){delete party.total;party.ambiguousTotal=false;}else{party.ambiguousTotal=true;}}
 if(except){delete party.total;party.ambiguousTotal=false;}
 return Boolean(inc);
}
function dtiMonthly(p){return p.incomePeriod==='year'?p.incomeAmount/12:p.incomeAmount;}
function dtiDebt(p){return Number.isFinite(p.total)?p.total:Object.values(p.debts||{}).reduce((a,b)=>a+b,0);}
function dtiHasDebts(p){return Number.isFinite(p.total)||Object.keys(p.debts||{}).length>0;}
function routeSpokenDti(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;if(clearSpokenDti(raw))return true;
 const t=paymentNormalizeNumbers(raw).replace(/[’‘]/g,"'").replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi,(_,n)=>String(Number(n)*1000)).replace(/\b(?:death|debt)[ -]+(?:to[ -]+)?income(?:[ -]+ratio)?\b/gi,'debt-to-income ratio');
 const explicit=/\b(?:debt-to-income(?: ratio)?|DTI)\b/i.test(t)&&/\b(?:calculate|figure|find|work out|check|see|my|our)\b/i.test(t);
 const personal=/\b(?:i|we)\s+(?:make|earn|bring in)\b|\b(?:gross|annual|monthly)\s+(?:income|salary)\b/i.test(t);
 const debtWords=/\b(?:mortgage|car payment|auto loan|credit cards?|cc|student loans?|monthly debts?|recurring debt|minimum payments?)\b/i.test(t);
 const simpleAmount=t.match(new RegExp('^(?:(?:it is|it.s|about|around|actually)\\s+)?'+DTI_AMOUNT+'\\s*(?:dollars?\\s*)?(?:a month|per month|monthly|a year|per year|yearly|annual)?[.! ]*$','i'));
 const follow=/\b(?:ratios?|qualif(?:y|ication)|afford|price range|budget|borrow|debt|income|mortgage|credit cards?|cc|car payment|already (?:gave|provided|told)|just (?:gave|provided|told)|those numbers|that information|wife|husband|spouse|partner|co.borrower|joint|together)\b/i.test(t);
 const unrelated=/\b(?:show|find|browse|search|look at)\b.{0,40}\b(?:homes|listings|houses)\b|\b(?:schedule a showing|my home worth|market analysis|listing appointment|interest rates?|mortgage rates?|closing costs?|buyer broker agreement|spuds|disclosure|inspection|commission|community heroes)\b/i.test(t);
 if(unrelated&&!explicit){if(privateSpokenDti)privateSpokenDti.active=false;return false;}
 if(!explicit&&!(personal&&debtWords)&&!(privateSpokenDti?.active&&(follow||simpleAmount&&Boolean(privateSpokenDti.awaitDebt||privateSpokenDti.awaitDebtUnknown||privateSpokenDti.awaitIncome||privateSpokenDti.awaitCoIncome||privateSpokenDti.awaitCoDebt)||/^(?:yes|no|yearly|annual|monthly|a month|a year|per month|per year)[.! ]*$/i.test(t)))){if(privateSpokenDti)privateSpokenDti.active=false;return false;}
 const d=privateSpokenDti||={active:true,debts:{},unknown:{}};d.active=true;state.topics.add('Debt-to-income');
 const coStart=t.search(/\b(?:my (?:wife|husband|spouse|partner|co.borrower)|(?:she|he) (?:earns|makes|has|pays)|(?:her|his|their) (?:income|salary|mortgage|car|credit|student|debt))\b/i);
 const jointIncome=/\b(?:we (?:make|earn|bring in)|our (?:combined |total |gross |annual |monthly )?income)\b/i.test(t)&&/\b(?:together|combined|total)\b/i.test(t);const jointDebt=/\b(?:our|combined|household)\b.{0,25}\b(?:total |monthly )?debt payments?\b/i.test(t)&&/\b(?:combined|total|together)\b/i.test(t);
 let inc=false;if(simpleAmount&&d.awaitDebtUnknown&&!d.awaitDebt){sellerTurn(raw);sellerReply('Which debt payment is that amount for? Please name the obligation so I don’t double-count it.');return true;}else if(simpleAmount&&d.awaitDebt){const target=d.awaitDebt.co?d.co:d,key=d.awaitDebt.key,n=dtiNumber(simpleAmount[1]);if(target&&key&&Number.isFinite(n)&&n>=0&&n<=1000000){target.debts[key]=n;delete target.unknown[key];delete d.awaitDebt;}}
 else if(simpleAmount&&(d.awaitIncome||d.awaitCoIncome)){const target=d.awaitCoIncome?(d.co||={debts:{},unknown:{}}):d,n=dtiNumber(simpleAmount[1]);if(n>0&&n<=100000000){target.incomeAmount=n;target.incomePeriod=dtiPeriod(t)||null;inc=true;}}
 else if(simpleAmount&&d.awaitCoDebt){d.co.total=dtiNumber(simpleAmount[1]);d.awaitCoDebt=false;}
 else if(coStart>=0){const own=t.slice(0,coStart);if(own.trim())inc=dtiParseParty(own,d);d.co||={debts:{},unknown:{}};const tail=t.slice(coStart);const ownerReturn=tail.search(/\b(?:but|and|also|then)\s+(?:i|my)\s+(?:make|earn|have|pay|mortgage|car|credit|student|debt)\b/i);dtiParseParty(ownerReturn>=0?tail.slice(0,ownerReturn):tail,d.co);if(ownerReturn>=0)inc=dtiParseParty(tail.slice(ownerReturn),d)||inc;}
 else if(d.awaitCoIncome||d.awaitCoDebt){d.co||={debts:{},unknown:{}};inc=dtiParseParty(t,d.co);}
 else inc=dtiParseParty(t,d);
 if(jointIncome&&inc){d.incomeScope='joint';d.includeCo=true;d.awaitJoint=false;}else if(inc&&coStart<0&&!d.awaitCoIncome&&/\bi (?:make|earn)\b/i.test(t))d.incomeScope='individual';if(jointDebt&&Number.isFinite(d.total)){d.debtScope='joint';d.includeCo=true;d.awaitJoint=false;}
 if(d.co){if(/\b(?:apply|buy|purchase|qualify)\s+(?:together|jointly)|\b(?:include|count|combine)\b.{0,30}\b(?:both|spouse|wife|husband|partner|co.borrower|income)|\b(?:joint|co.borrower)\s+(?:application|loan)\b/i.test(t)||d.awaitJoint&&/^(?:yes|yeah|yep|sure|absolutely|correct)[.! ]*$/i.test(t)){d.includeCo=true;d.awaitJoint=false;}else if(/\b(?:on my own|just me|only me|applying alone|not applying together|don't include)\b/i.test(t)||d.awaitJoint&&/^(?:no|nope)[.! ]*$/i.test(t)){d.includeCo=false;d.awaitJoint=false;}}
 if(/\b(?:sell|selling|pay off|not keep)\b.{0,60}\b(?:current |existing )?mortgage\b|\b(?:current |existing )?mortgage\b.{0,60}\b(?:will be paid off|goes away|will be gone)\b/i.test(t))d.housingEnding=true;
 if(/\b(?:keep|keeping|retain|carry)\b.{0,50}\b(?:current |existing )?mortgage\b/i.test(t))d.housingEnding=false;
 sellerTurn(raw);
 if(d.co&&d.includeCo===undefined){d.awaitJoint=true;sellerReply(DTI_JOINT);return true;}
 if(!d.incomeAmount){d.awaitIncome=true;sellerReply(DTI_PROMPT);return true;}d.awaitIncome=false;if(!d.incomePeriod){sellerReply('Is the income amount you gave me per year or per month?');return true;}
 if(Object.keys(d.unknown||{}).length){const keys=Object.keys(d.unknown);d.awaitDebt=keys.length===1?{key:keys[0],co:false}:undefined;d.awaitDebtUnknown=keys.length>1;sellerReply(DTI_BALANCE);return true;}if(d.ambiguousTotal){sellerReply(DTI_TOTAL);return true;}
 if(!dtiHasDebts(d)){sellerReply('I have your income. What are your total required monthly debt payments, including any current mortgage, car loans and credit card minimums?');return true;}
 if(d.includeCo){d.co||={debts:{},unknown:{}};if(d.incomeScope!=='joint'&&(!d.co.incomeAmount||!d.co.incomePeriod)){d.awaitCoIncome=true;sellerReply(DTI_CO_INCOME);return true;}d.awaitCoIncome=false;if(d.debtScope!=='joint'){if(Object.keys(d.co.unknown||{}).length){const keys=Object.keys(d.co.unknown);d.awaitDebt=keys.length===1?{key:keys[0],co:true}:undefined;d.awaitDebtUnknown=keys.length>1;sellerReply(DTI_BALANCE);return true;}if(d.co.ambiguousTotal){sellerReply(DTI_TOTAL);return true;}if(!dtiHasDebts(d.co)){d.awaitCoDebt=true;sellerReply(DTI_CO_DEBT);return true;}}d.awaitCoDebt=false;}
 delete d.awaitDebt;d.awaitDebtUnknown=false;const income=dtiMonthly(d)+(d.includeCo&&d.incomeScope!=='joint'?dtiMonthly(d.co):0),total=dtiDebt(d)+(d.includeCo&&d.debtScope!=='joint'?dtiDebt(d.co):0),ratio=100*total/income,other=total-(d.debts.housing||0);
 if(!Number.isFinite(ratio)||income<=0){sellerReply('Please confirm the gross income and required monthly debt payments.');return true;}
 const pct=n=>n.toFixed(2).replace(/\.?0+$/,'')+'%',isPrice=/\b(?:price range|qualif|afford|borrow|ratios|already (?:gave|provided|told)|just (?:gave|provided|told))\b/i.test(t)&&!inc;
 let answer=(isPrice?'I still have your numbers. ':'')+'Based on what you reported, your '+(d.includeCo?'combined ':'')+'gross monthly income is '+money(income)+' and current monthly debt payments total '+money(total)+'. Your current debt-to-income ratio is '+pct(ratio)+'. ';
 if(d.debts.housing>0&&other>=0)answer+='If your current mortgage is paid off when you sell, the remaining reported monthly debt would be '+money(other)+', or '+pct(100*other/income)+' before adding a new housing payment. ';
 if(ratio>=60)answer+='That is a high ratio compared with typical lending guidelines. ';if(isPrice||ratio>=60)answer+='I can’t reliably give you a purchase-price range from these numbers alone. Loan programs vary, and a loan expert should review income, debts, credit, down payment, and which obligations will remain. ';else answer+='This is a starting calculation, not a loan approval. ';if(d.debts.housing>0&&d.housingEnding===undefined)answer+='Would your existing mortgage continue after you purchase, or be paid off?';
 sellerReply(answer,{privateAddress:true,spokenFallback:isPrice?DTI_PRICE:DTI_SUMMARY});return true;
}

function ownerPaymentTurn(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled)return false;
 const p=state.paymentPlan;
 if(temporaryBuydownIntent(t))return routeBuyerPayment(t);
 if(state.pendingMonthlyTarget!==undefined){
  const candidate=state.pendingMonthlyTarget;delete state.pendingMonthlyTarget;
  if(globalThis.ACE_IDX_LINK.ownerSearchConfirmation(t)){buyerProfile.monthly=candidate;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};sellerTurn(t);sellerReply('Got it. That’s your monthly housing target, not a purchase price. Would you like to explore affordability?');return true;}
 }
 const targetText=paymentNormalizeNumbers(t);
 if(!ownerSellerPropertyTopic(t)&&!/\b(?:seller proceeds|current mortgage|payoff|owe on my home)\b/i.test(t)&&/\b(?:monthly|per month|a month)\b/i.test(t)&&/\b(?:payment|pay|spend|budget)\b/i.test(t)&&! /\b(?:on|for)\s+(?:a |an |the )?\$?\d[\d,.]*\s*(?:k|thousand|home|house|purchase price|dollars? home)\b|\bpurchase price\b/i.test(targetText)&&/\b(?:monthly payment|payment|budget) (?:at|of|is|under|around)\s+\$?\d[\d,.]*\b/i.test(targetText)){
  const monthlyGoal=targetText.match(/\b(?:monthly payment|payment|budget) (?:at|of|is|under|around)\s+\$?([\d,.]+)\b/i);
  const amount=monthlyGoal?Number(monthlyGoal[1].replace(/,/g,'')):null;
  if(amount!==null&&amount>=200&&amount<=50000){if(p)p.active=false;state.pendingMonthlyTarget=amount;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};sellerTurn(t);sellerReply('Is that your target monthly housing payment, or would you like to calculate the payment on a specific purchase price?');return true;}
 }
 const explicit=(buyerPaymentRequest(t)||buyerPaymentResume(t))&&!/\b(?:seller proceeds|walk away|net proceeds|seller credits?|closing costs?|buydown|how do i negotiate|what (?:is|does) (?:a |the )?mortgage payment)\b/i.test(t);
 if(explicit){
  if(sellerLookup.stage||sellerLookup.brainGoal==='seller'){const wasSaved=sellerLookup.cmaDisposition==='saved';sellerBrainPause('buyer');sellerLookup.cma=null;if(!wasSaved)sellerLookup.cmaDisposition='held';}
  if(ownerShowingActive)resetOwnerShowing();
  spokenBudgetDraft=null;spokenBudgetRetry=false;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};
  if(routeBuyerPayment(t))return true;
  return routeBuyerPayment('Estimate my payment');
 }
 if(!p?.active)return false;
 if(sellerLookup.stage||ownerSellerBuyerPivot(t)||ownerSellerPropertyTopic(t)||explicitOwnerValuation(t)||wantsCmaRequest(t)||ownerShowingIntent(t)){p.active=false;return false;}
 if(routeBuyerPayment(t))return true;
 // An unrelated question ends only the active worksheet, retaining its
 // previously confirmed inputs for an explicit return to the calculation.
 p.active=false;return false;
}
function paymentVoiceFallback(result){
 const p=result.state||{};
 if(result.source?.url?.includes('consumerfinance.gov/ask-cfpb/'))return undefined;
 if(result.temporaryBuydown)return 'An introductory payment is not necessarily your long-term payment. Your lender should confirm the actual terms and full payment. I’ve put the details in our conversation.';
 if(result.card)return 'I’ve put your estimated monthly principal and interest payment in the conversation. Taxes, insurance and other housing costs are separate.';
 if(result.reply==='Did you mean a percentage down or a dollar amount?')return result.reply;
 if(p.next==='priceConfirm')return 'Please confirm the purchase price shown in our conversation.';
 if(p.next==='price')return 'What purchase price are you considering?';
 if(p.next==='down')return p.program==='VA'?'Would you like me to illustrate zero down for an eligible VA loan?':'How much were you thinking of putting down?';
 if(['rateFamiliarity','rateChoice','rate'].includes(p.next))return result.reply.includes(ACE_NO_RATE_QUOTE)?ACE_NO_RATE_QUOTE+' '+ACE_RATE_INPUT:ACE_RATE_INPUT;
 if(p.next==='term')return 'Shall we use a 30-year fixed term?';
 return undefined;
}
// Read-only journey invitations after a completed local tool answer. They
// expire on the very next user turn; no private values are added to dialogue.
const JOURNEY_SEARCH='Would you like to search for homes that fit your plans?';
const JOURNEY_SHOW='Would you like to request a showing for one of the homes you find?';
const JOURNEY_LIST='Would you like to connect with an agent about a listing consultation?';
// Agent-contact preview: browser-only details, explicitly reviewed, never
// creates a CRM record, sends an email/text or promises an agent callback.
let privateAgentRequest=null,privateAgentOffer=false;
const AGENT_METHOD=globalThis.ACE_PRODUCTION_LIVE?'Of course. How would you prefer an ADT Realty agent contact you: email, phone call, or text? Nothing has been sent.':'Of course. How would you prefer an ADT Realty agent contact you: email, phone call, or text? For this preview, use sample contact details. Nothing has been sent or booked.';
const AGENT_NAME='What name should I put on the contact request?';
const AGENT_EMAIL='What email address should I use for the request?';
const AGENT_PHONE=globalThis.ACE_PRODUCTION_LIVE?'What is your full 10-digit phone number, including the area code?':'What phone number should I use for the request?';
const AGENT_REVIEW=globalThis.ACE_PRODUCTION_LIVE?'I’ve prepared your contact request. Please review your details. Our conversation will be shared if you leave that option checked. Should I submit the request? Nothing has been sent.':'I’ve prepared your contact request. Please review the name and contact information on screen. Would you like to complete this preview? Nothing has been sent.';
const AGENT_DONE='Your contact request was previewed. Nothing was sent, and no callback is arranged. If you want to speak with an ADT Realty agent now, you can use the contact link.';
const AGENT_CANCEL='No problem. I cleared the contact request. Nothing was sent. We can keep talking here.';
const AGENT_UNSENT=globalThis.ACE_PRODUCTION_LIVE?'When you’re ready, I can help you request contact from an ADT Realty agent.':'You can contact an ADT Realty agent whenever you’re ready. No contact request has been sent.';
function explicitAgentContact(raw){
 const t=String(raw||'').replace(/[’‘]/g,"'");
 if(/\b(?:don't|do not|not ready|rather not|no (?:contact|call|agent)|already (?:have|work|working)|buyer.broker agreement|loan officer|lender)\b/i.test(t))return false;
 return /\b(?:i|we)(?:'m|'re| am| are)\s+ready\s+to\s+(?:talk|speak|connect|meet)\s+(?:to|with)\s+(?:an?|the|real)\s+(?:real\s+)?(?:adt\s+(?:realty\s+)?)?(?:agent|realtor|human|person)\b/i.test(t)||/\b(?:can|could|would|please)\b.{0,18}\b(?:pass|send|forward|give|share)\b.{0,70}\b(?:my|our)\s+(?:name|number|phone|contact|information|details)\b.{0,70}\b(?:agent|realtor)\b/i.test(t)||/^(?:i|we)(?:'d| would)?\s+(?:want|need|like)\s+(?:an?|the)\s+(?:adt\s+(?:realty\s+)?)?(?:real\s+)?(?:agent|realtor|human|person)[.!? ]*$/i.test(t)||/\b(?:i|we)(?:'d| would)?\s+(?:like|want|need)\s+(?:to\s+)?(?:talk|speak|connect|meet)\s+(?:to|with)\s+(?:an?|the|a real|an actual|real)\s+(?:adt\s+(?:realty\s+)?)?(?:real\s+)?(?:agent|realtor|human|person)\b/i.test(t)||/\b(?:can|could|would)\s+(?:i|we)\s+(?:talk|speak|connect|meet)\s+(?:to|with)\s+(?:an?|the|a real|an actual|real)\s+(?:adt\s+(?:realty\s+)?)?(?:real\s+)?(?:agent|realtor|human|person)\b/i.test(t)||/\b(?:connect|put)\s+(?:me|us)\s+(?:in touch\s+)?(?:to|with)\s+(?:an?|the|a real)\s+(?:adt\s+(?:realty\s+)?)?(?:agent|realtor|human|person)\b/i.test(t)||/\b(?:have|ask|let)\s+(?:an?|the|a real)\s+(?:adt\s+(?:realty\s+)?)?(?:agent|realtor|person)\s+(?:call|text|email|contact|reach out to)\s+(?:me|us)\b/i.test(t)||/^(?:i|we)\s+(?:want|need)\s+(?:a|an)\s+(?:real|actual|human)\s+(?:agent|person|realtor)\b/i.test(t);
}
const AGENT_SCOPE='Is your request about buying, selling, or just general real estate information? I’ll keep any existing agent relationship separate.';
function agentScope(raw){
 const t=String(raw||'').toLowerCase().replace(/[’]/g,"'").replace(/^(?:(?:well|yeah|yes|okay|ok|actually|just|only|for|about|on|i want help with|i want to discuss|i mean|the)[, ]+)+/,'').replace(/[.!?, ]+$/,'');
 if(/^(?:general(?: real estate)?(?: questions?| information| advice)?|information only|just questions|general advice)$/.test(t))return 'general';
 if(/^(?:buy(?:ing)?(?: (?:a |the |my |our )?(?:home|house))?|purchase|buyer(?: side)?|buying side)$/.test(t))return 'buyer';
 if(/^(?:sell(?:ing)?(?: (?:a |the |my |our )?(?:home|house))?|sale|seller(?: side)?|selling side|listing)$/.test(t))return 'seller';
 if(/^(?:both(?: sides)?|buying and selling|selling and buying)$/.test(t))return 'both';
 return '';
}
function contactRep(goal){
 const sell=state.activeListingAdvice?.active?true:sellerLookup.represented,buy=buyerProfile.represented;
 return goal==='seller'?sell:goal==='buyer'?buy:buy===true||sell===true?true:buy===false&&sell===false?false:null;
}
function repLabel(x){return x===true?'represented':x===false?'unrepresented':'unsure';}
function contactScopeAllowed(goal){return goal==='general'||goal==='both'&&contactRep(goal)===false||['buyer','seller'].includes(goal)&&contactRep(goal)!==true;}
function agentScopedTopic(d){return (d.topic||(d.goal==='buyer'?'Buying a home':d.goal==='seller'?'Selling a home':d.goal==='both'?'Buying and selling':'General real estate information'))+(d.property?' — '+d.property:'');}
function agentContactPrompt(d){return d.stage==='scope'?AGENT_SCOPE:d.stage==='representation'?'Are you already working with another real estate agent for this '+(d.goal==='buyer'?'purchase':'sale')+'?':d.stage==='method'?AGENT_METHOD:d.stage==='name'?AGENT_NAME:d.stage==='detail'?(d.method==='email'?AGENT_EMAIL:AGENT_PHONE):AGENT_REVIEW;}
function agentScopeStage(d,goal){
 d.reviewRevision=(d.reviewRevision||0)+1;
 if(!contactScopeAllowed(goal)){d.stage='scope';d.goal='both';d.combined=true;delete d.property;sellerReply('Please coordinate the represented transaction with your existing agent. '+AGENT_SCOPE+' General questions are welcome. Nothing has been sent.');return;}
 d.goal=goal;if(goal!=='buyer')delete d.property;
 if(['buyer','seller'].includes(goal)&&contactRep(goal)!==true&&contactRep(goal)!==false){d.stage='representation';sellerReply(agentContactPrompt(d));return;}
 d.stage=!d.method?'method':!d.name?'name':!d.detail?'detail':'review';
 if(d.stage==='review')agentContactReview(d);else sellerReply(agentContactPrompt(d));
}
function beginAgentContact(raw,property='',topic=''){
 const goal=property?'buyer':['buyer','seller','both'].includes(unifiedConversation.goal)?unifiedConversation.goal:sellerLookup.brainGoal==='seller'?'seller':'general';
 if(goal==='seller'&&(sellerLookup.represented===true||state.activeListingAdvice?.active)||goal==='buyer'&&buyerProfile.represented===true){sellerTurn(raw);sellerReply('Since you already have an agent for this transaction, please contact them for help. You can still ask me general real estate questions.');return true;}
 if(state.paymentPlan)state.paymentPlan.active=false;if(ownerShowingActive)resetOwnerShowing();if(sellerLookup.stage){const saved=sellerLookup.cmaDisposition==='saved';sellerBrainPause(goal);if(!saved){sellerLookup.cma=null;sellerLookup.cmaDisposition='held';}}
 state.journeyOffer=null;state.loanOfficerOffer=false;state.idxPendingSearch=null;unifiedConversation.pending='none';const method=ownerShowingContactChoice(raw),detail=method==='email'?agentContactEmail(raw):method?agentContactPhone(raw):'';const heroTopic=!property&&(/\b(?:community heroes|hero rewards?|hero savings)\b/i.test(raw)||privateHero?.active&&privateHero.stage==='contact');privateAgentRequest={stage:goal==='both'?'scope':method?'name':'method',goal,combined:goal==='both',...(topic?{topic}:heroTopic?{topic:'Community Heroes eligibility and savings'}:{}),...(property?{property}:{}),...(method?{method}:{}),...(detail?{detail}:{})};if(heroTopic){privateHero.active=false;privateHero.stage='';}sellerTurn(raw);sellerReply(agentContactPrompt(privateAgentRequest));return true;
}
function agentContactEmail(raw){
 const t=String(raw||'').trim().replace(/\s+at\s+/gi,'@').replace(/\s+dot\s+/gi,'.').replace(/\s+@\s+|\s+@|@\s+/g,'@');
 const m=t.match(/[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}/i);return m&&m[0].length<=150?m[0]:'';
}
function agentContactPhone(raw){
 const digits={zero:'0',oh:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9'};
 const t=String(raw||'').replace(/\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/gi,x=>digits[x.toLowerCase()]);const m=t.match(/(?:\+?1[\s.()-]*)?(?:\d[\s.()-]*){10}/);if(!m)return '';const n=m[0].replace(/\D/g,'');return n.length===11&&n[0]==='1'?n.slice(1):n.length===10?n:'';
}
function submitLiveContact(d){if(privateAgentRequest!==d||d.stage!=='review')return;if(!contactScopeAllowed(d.goal)||d.combined&&['buyer','seller'].includes(d.goal)&&contactRep(d.goal)!==false){agentScopeStage(d,d.goal);return;}d.stage='sending';sellerWaiting(true);const rep=contactRep(d.goal);const fields={name:d.name,contact:d.method,email:d.method==='email'?d.detail:'',...(d.method==='email'?{}:{phone:d.detail}),representation:rep===true?'represented':rep===false?'unrepresented':'unsure',message:(agentScopedTopic(d)+(d.combined||d.goal==='general'?'; Purchase representation: '+repLabel(buyerProfile.represented)+'; Sale representation: '+repLabel(contactRep('seller')):'' )).slice(0,800),...reviewedConversationFields(d)};void deliverRealRequest('contact',fields).then(r=>{if(privateAgentRequest!==d)return;if(r.ok){privateAgentRequest=null;sellerReply(r.contactRestricted?'ADT Realty has received your request. Existing contact preferences may prevent follow-up by your selected method. If you wish, you can contact ADT Realty directly.':'Your request has been received by ADT Realty. An agent can follow up about your request using your selected method. Is there anything else I can help with?');}else if(r.unknown){d.stage='status_pending';sellerReply('I couldn’t confirm delivery. Please don’t submit another copy.');}else{d.stage='review';sellerReply(r.error);agentContactReview(d);}}).finally(()=>sellerWaiting(false));}
function agentContactReview(d){
 d.stage='review';if(globalThis.ACE_PRODUCTION_LIVE){reviewConversation(d);if(widgetMode)window.parent.postMessage({type:'ace-widget-measurement',event:'request_reviewed'},location.origin);const revision=d.reviewRevision=(d.reviewRevision||0)+1;sellerReply(AGENT_REVIEW,{render:box=>{const card=elem('div','data-card');card.append(elem('strong','','Agent contact request · review'),elem('p','fine','Name: '+d.name),elem('p','fine','Preferred contact: '+d.method),elem('p','fine',d.detail),elem('p','fine','Topic: '+agentScopedTopic(d)),elem('p','fine','Representation: '+repLabel(contactRep(d.goal))),...(d.combined?[elem('p','fine','Purchase: '+repLabel(buyerProfile.represented)+'; Sale: '+repLabel(contactRep('seller')) )]:[]),elem('p','fine','By submitting, you permit ADT Realty to contact you only about this request by your selected method.'));const buttons=elem('div','actions');action(buttons,'Submit contact request',()=>{if(privateAgentRequest===d&&d.reviewRevision===revision)submitLiveContact(d);});action(buttons,'Cancel',()=>{if(privateAgentRequest===d&&d.stage==='review'){privateAgentRequest=null;sellerReply(AGENT_CANCEL);}});conversationReviewCard(card,d);card.append(buttons);box.append(card);}});return;}
sellerReply(AGENT_REVIEW,{render:box=>{const card=elem('div','data-card');card.append(elem('strong','','Agent contact request · preview only'),elem('p','fine','Name: '+d.name),elem('p','fine','Preferred contact: '+d.method),elem('p','fine',(d.method==='email'?'Email: ':'Phone: ')+d.detail),elem('p','fine','Topic: '+(d.topic||(d.goal==='seller'?'Selling a home':d.goal==='buyer'?'Buying a home':d.goal==='both'?'Buying and selling':'General real estate questions'))),...(d.property?[elem('p','fine','Property: '+d.property)]:[]),elem('p','fine','Nothing will be sent or arranged in this preview.'));box.append(card);}});
}
function routeAgentContact(raw,changes={}){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 const t=String(raw||'').trim(),d=privateAgentRequest,idx=globalThis.ACE_IDX_LINK;
 const explicit=explicitAgentContact(t),offered=privateAgentOffer||state.journeyOffer==='listing';privateAgentOffer=false;
 if(!d){if(explicit||offered&&idx.searchOfferAcceptance(t))return beginAgentContact(t);return false;}if(globalThis.ACE_PRODUCTION_LIVE&&['sending','status_pending'].includes(d.stage)){sellerTurn(t);sellerReply('The earlier request is still being checked. Please don’t submit another copy.');return true;}
 const cancel=/^(?:(?:uh|um|well|actually)[, ]+)*(?:no(?: thanks| thank you)?|not now|not yet|never mind|cancel(?: (?:it|the request))?|stop|no contact|don't contact me|do not contact me|i (?:changed my mind|don't want to be contacted))[.! ,?]*$/i.test(t.replace(/[’]/g,"'"));
 if(cancel&&!(d.stage==='representation'&&/^(?:no|nope|not yet|i don't|i do not|not working with an agent|no agent)[.!? ]*$/i.test(t))){privateAgentRequest=null;sellerTurn(t);sellerReply(AGENT_CANCEL);return true;}
 if(d.stage==='scope'){const goal=agentScope(t);if(!goal&&/^(?:what|why|how|can|could|would|do|does|is|are|should)\b.*\?/i.test(t)&&!explicit){privateAgentRequest=null;return false;}sellerTurn(t);if(!goal){sellerReply(AGENT_SCOPE);return true;}agentScopeStage(d,goal);return true;}
 if(d.stage==='representation'){sellerTurn(t);const yes=/^(?:yes|yeah|yep|i do|i have an agent)(?:[.!? ]*)$/i.test(t),no=negativeRepresentationAnswer(t)||/^(?:no|nope|not yet|i don't|i do not|not working with an agent|no agent)(?:[.!? ]*)$/i.test(t);if(yes||no){if(d.goal==='buyer')buyerProfile.represented=yes;else sellerLookup.represented=yes;}if(contactRep(d.goal)===true||contactRep(d.goal)===false)agentScopeStage(d,d.goal);else sellerReply(agentContactPrompt(d));return true;}
 if(Object.keys(changes).length){sellerTurn(t);d.reviewRevision=(d.reviewRevision||0)+1;if(!contactScopeAllowed(d.goal)||d.combined&&['buyer','seller'].includes(d.goal)&&contactRep(d.goal)!==false){agentScopeStage(d,d.goal);return true;}if(d.stage==='review')agentContactReview(d);else sellerReply(agentContactPrompt(d));return true;}
 if(d.combined&&d.stage==='review'&&agentScope(t)){sellerTurn(t);agentScopeStage(d,agentScope(t));return true;}
 if(/\b(?:give|provide|share|pass (?:along|on)|send|forward)\b.{0,60}\b(?:my|our)\s+(?:name|number|phone|contact|information|details)\b/i.test(t)&&/^(?:yeah[, ]+|yes[, ]+)?(?:can|could|would|how|you can.t|you cannot|i can)\b/i.test(t)){sellerTurn(t);sellerReply(d.stage==='method'?AGENT_METHOD:d.stage==='name'?AGENT_NAME:d.stage==='detail'?(d.method==='email'?AGENT_EMAIL:AGENT_PHONE):AGENT_REVIEW);return true;}
 const pivot=/\b(?:community heroes|hero rewards?|hero savings)\b|\b(?:show|browse|search|look (?:at|for))\b.{0,40}\b(?:homes|listings|houses)\b|\b(?:what is my home worth|market analysis|mortgage rates?|schedule a showing|debt.to.income|what can i afford|buyer.broker agreement|spuds)\b/i.test(t);
 if(pivot||/^(?:what|why|how|can|could|would|do|does|is|are|should)\b.*\?/i.test(t)&&!explicit){privateAgentRequest=null;return false;}
 if(explicit){sellerTurn(t);sellerReply(d.stage==='method'?AGENT_METHOD:d.stage==='name'?AGENT_NAME:d.stage==='detail'?(d.method==='email'?AGENT_EMAIL:AGENT_PHONE):AGENT_REVIEW);return true;}
 sellerTurn(t);
 if(d.stage==='method'){
  const options=ownerShowingContactOptions(t),method=options.method;if(!method){sellerReply(options.deniedPhone?'No problem. Would email work for this request, or would you prefer not to submit it?':AGENT_METHOD);return true;}
  d.method=method;d.detail=method==='email'?agentContactEmail(t):agentContactPhone(t);d.stage='name';sellerReply(globalThis.ACE_PRODUCTION_LIVE&&options.eitherPhone?AGENT_EITHER_NAME:AGENT_NAME);return true;
 }
 if(d.stage==='name'){
  const name=ownerContactName(t);if(!name){const detail=d.method==='email'?agentContactEmail(t):agentContactPhone(t);if(detail)d.detail=detail;sellerReply(AGENT_NAME);return true;}
  d.name=name;if(d.detail){agentContactReview(d);return true;}d.stage='detail';sellerReply(d.method==='email'?AGENT_EMAIL:AGENT_PHONE);return true;
 }
 if(d.stage==='detail'){
  const method=ownerShowingContactChoice(t);if(method&&method!==d.method&&!agentContactEmail(t)&&!agentContactPhone(t)){d.method=method;d.detail='';sellerReply(d.method==='email'?AGENT_EMAIL:AGENT_PHONE);return true;}
  const detail=d.method==='email'?agentContactEmail(t):agentContactPhone(t);if(!detail){sellerReply(d.method==='email'?AGENT_EMAIL:AGENT_PHONE);return true;}
  d.detail=detail;agentContactReview(d);return true;
 }
 if(d.stage==='review'){
  const n=/\b(?:name is|name to|call me|change (?:my |the )?name)\b/i.test(t)?ownerContactName(t.replace(/^.*?\b(?:name (?:is|to|should be)|call me)\s+/i,'')):'';
  const email=agentContactEmail(t),phone=agentContactPhone(t),method=ownerShowingContactChoice(t);
  if(n){d.name=n;agentContactReview(d);return true;}
  if(email){d.method='email';d.detail=email;agentContactReview(d);return true;}
  if(phone){d.method=method==='text'||method==='call'?method:d.method==='text'?'text':'call';d.detail=phone;agentContactReview(d);return true;}
  if(method&&method!==d.method){d.method=method;d.detail='';d.stage='detail';sellerReply(d.method==='email'?AGENT_EMAIL:AGENT_PHONE);return true;}
  if((globalThis.ACE_PRODUCTION_LIVE?ownerShowingReviewApproval(t):idx.searchOfferAcceptance(t)||/^(?:complete (?:the )?preview|yes (?:you can )?(?:send it|complete it)|send (?:it|the request))[.! ]*$/i.test(t))){if(globalThis.ACE_PRODUCTION_LIVE){submitLiveContact(d);return true;}privateAgentRequest=null;sellerReply(AGENT_DONE,{render:box=>publicContactCard(box)});return true;}
  agentContactReview(d);return true;
 }
 privateAgentRequest=null;return false;
}

// Community Heroes: exact published terms, conditional eligibility, local
// estimates only. No rate quote, lead, or automatic referral.
let privateHero={offered:false,declined:false,active:false};
const HERO_URL='https://www.adtrealtyaz.com/hero';
const HERO_TERMS='ADT Realty’s Community Heroes program may provide savings for eligible buyers and sellers working with a participating ADT Realty agent. The reward is 25% of that agent’s commission, not 25% of the home price. Military members and veterans, law enforcement, firefighters and EMS, healthcare workers, educators and school staff may qualify. Other community service may be considered. Actual eligibility and savings depend on program terms.';
const HERO_EXAMPLE='For illustration, a $500,000 home with a 3% participating agent commission would produce a $3,750 Hero Reward. Commissions are negotiable and not set by law. Actual rewards and eligibility vary.';
const HERO_OFFER='Would you like to see an estimated Community Heroes reward?';
const HERO_PRICE='What estimated purchase or sale price would you like me to use? I can show an example, not a guaranteed reward.';
const HERO_BOTH='What estimated purchase price and sale price would you like me to use?';
const HERO_MODE='Are you planning to buy, sell, or do both?';
const HERO_ESTIMATE='I’ve calculated your illustrative Community Heroes reward in the conversation. Actual savings depend on the participating agent’s negotiated commission, eligibility and program terms.';
const HERO_CONTACT='Would you like to speak with a participating ADT Realty agent about your eligibility and exact savings? Nothing has been sent.';
const HERO_DECLINE='No problem. We can continue exploring real estate without discussing Community Heroes.';
const HERO_WHICH='Is that the purchase price or the sale price?';
const HERO_FULL=HERO_TERMS+' '+HERO_EXAMPLE+' '+HERO_OFFER;
const HERO_ELIGIBILITY=HERO_TERMS+' '+HERO_OFFER;
const HERO_NATURAL='You may qualify for ADT Realty’s Community Heroes program. '+HERO_TERMS+' '+HERO_OFFER;
const HERO_ESTIMATE_FOLLOWUP=HERO_ESTIMATE+' '+HERO_CONTACT;
function heroCategory(raw){
 const full=String(raw||'').trim().replace(/[’‘]/g,"'"),parts=full.split(/\b(?:actually|no wait|correction|sorry)\b[,. ]+/i),last=parts.at(-1);const t=parts.length>1&&/\b(?:i(?:'m| am| work| served)|my (?:wife|husband|spouse|partner))\b/i.test(last)?last:full;
 const direct=/\b(?:i(?:'m| am| was)|we(?:'re| are)|my (?:wife|husband|spouse|partner) (?:is|was))\s+(?:(?:a|an|the|retired|former|registered|licensed|certified|active[ -]duty|reserve|public|substitute|civilian|volunteer|full[ -]time|part[ -]time)\s+)*(?:\b(military(?: member)?|(?:army|navy|air force|marines?|coast guard|space force|national guard) veteran|veteran|service member|law enforcement(?: officer)?|police officer|cop|sheriff|deputy|corrections officer|state trooper|fire[ -]?fighter|paramedic|EMT|EMS professional|nurse|physician|doctor|medical assistant|health(?:care| care) worker|health professional|teacher|educator|school (?:employee|staff|custodian|janitor|bus driver|administrator|counselor))\b)/i;
 const job=/\b(?:i|we|my (?:wife|husband|spouse|partner))\s+(?:work|works|worked)\s+(?:as\s+(?:a |an )?(?:(?:registered|licensed|retired|certified|substitute) )?|(?:at|in|for)\s+(?:a |an |the )?)(\b(?:healthcare|health care|hospital|nursing|nurse|physician|doctor|medical assistant|health professional|teacher|educator|school(?: district| system| staff| employee| custodian| janitor| bus driver| administrator| counselor)?|law enforcement|police(?: department| officer)?|sheriff|fire department|fire[ -]?fighter|EMS|paramedic|military|armed forces)\b)/i;
 const served=/\b(?:i|we|my (?:wife|husband|spouse|partner))\s+(?:(?:have|has)\s+)?served\s+in\s+(?:the )?(?:army|navy|air force|marines?|military|armed forces|coast guard|space force|national guard)\b|\b(?:i'm|i am|we're|we are)\s+in\s+the\s+(?:military|army|navy|air force|marines?|coast guard|space force|national guard)\b/i;
 if(served.test(t))return 'military or veteran';
 const m=t.match(direct)||t.match(job);if(!m)return '';const role=m[1];
 if(/military|veteran|service member|armed forces/i.test(role))return 'military or veteran';
 if(/law enforcement|police|cop|sheriff|deputy|corrections|trooper/i.test(role))return 'law enforcement';
 if(/fire|paramedic|EMT|EMS/i.test(role))return 'firefighter or EMS';
 if(/health|nurs|doctor|hospital|physician|medical/i.test(role))return 'healthcare';
 if(/teacher|educator|school/i.test(role))return 'education or school staff';return '';
}
function heroLink(box){const a=elem('a','','Community Heroes program and calculator');a.href=HERO_URL;a.target='_blank';a.rel='noopener noreferrer';box.append(a);}
function heroNormalize(raw){return paymentNormalizeNumbers(raw).replace(/[’‘]/g,"'").replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi,(_,n)=>String(Number(n)*1000)).replace(/\b(\d+(?:\.\d+)?)\s*m\b/gi,(_,n)=>String(Number(n)*1000000));}
function heroCommission(t){const found=[...String(t).matchAll(/\b(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:participating\s+)?(?:agent\s+)?commission\b|\b(?:agent |actual |negotiated )?commission\s*(?:rate\s*)?(?:of|is|at|:)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent)/gi)];if(!found.length)return undefined;const m=found.at(-1),n=Number(m[1]||m[2]);return Number.isFinite(n)&&n>=0&&n<=100?n:undefined;}
function heroNumbers(t){return [...t.matchAll(/(?:\$\s*)?\b(\d[\d,]*(?:\.\d+)?)\b(?!\s*(?:%|percent))/g)].map(m=>Number(m[1].replace(/,/g,''))).filter(n=>n>=10000&&n<=50000000);}
function heroInputs(raw){
 const t=heroNormalize(raw),markers=[...t.matchAll(/\b(buy(?:ing)?|purchas(?:e|ing)|sell(?:ing)?|sale|sold)\b/gi)],sides=new Set(),negative=new Set(),out={amounts:[],buy:undefined,sell:undefined,buyRate:undefined,sellRate:undefined,rate:undefined,mode:'',switchMode:false,ambiguousRates:false};
 for(let i=0;i<markers.length;i++){
  const m=markers[i],side=/^buy|^purchas/i.test(m[0])?'buy':'sell',start=m.index,end=markers[i+1]?.index??t.length;
  const before=t.slice(i?markers[i-1].index+markers[i-1][0].length:0,start).split(/(?:[,;](?!\d)|\b(?:but|just|only|instead|however|and|actually|no wait)\b)/i).at(-1);
  const neg=/\b(?:don't|do not|not|never|no longer|won't|will not)\b(?:\s+[a-z]+){0,6}\s*$/i.test(before)||/\b(?:not|neither)\s+buy(?:ing)?\s+(?:or|nor)\s+sell/i.test(t)&&side==='sell';
  if(neg){negative.add(side);continue;}sides.add(side);negative.delete(side);
  const segment=t.slice(start+m[0].length,end),amounts=heroNumbers(segment),rate=heroCommission(segment);
  if(amounts.length===1)out[side]=amounts[0];else if(amounts.length>1){const corrections=segment.split(/\b(?:actually|no wait|sorry|correction|make that)\b[,. ]+/i),last=heroNumbers(corrections.at(-1));if(corrections.length>1&&last.length===1)out[side]=last[0];}
  if(rate!==undefined)out[side+'Rate']=rate;else if(/\b(?:at|using)\s+\d+(?:\.\d+)?\s*(?:%|percent)/i.test(segment))out.ambiguousRates=true;
 }
 if(!markers.length){const corr=t.split(/\b(?:actually|no wait|sorry|correction|make that)\b[,. ]+/i);out.amounts=heroNumbers(corr.length>1?corr.at(-1):t);out.rate=heroCommission(t);}
 else if(sides.size===2&&out.buyRate===undefined&&out.sellRate!==undefined&&/\b(?:both|each side|same rate)\b/i.test(t)){out.rate=out.sellRate;}
 if(!markers.length&&/\bboth\b/i.test(t)&&!/\b(?:not|don't|do not)\b/i.test(t))out.mode='both';else if(sides.size===2)out.mode='both';else if(sides.size===1)out.mode=[...sides][0];
 if(!out.mode&&negative.size===1)out.mode=negative.has('buy')?'sell':'buy';if(negative.size===2&&!sides.size)out.mode='';
 out.noTransaction=negative.size===2&&sides.size===0;out.switchMode=negative.size>0||/\b(?:only|just|instead)\b/i.test(t);
 return out;
}
function showHeroEstimate(){
 const h=privateHero,sides=h.mode==='both'?['buy','sell']:h.mode==='sell'?['sell']:h.mode==='buy'?['buy']:[];if(!sides.length)return false;
 const rows=sides.map(side=>({side,price:h[side+'Price'],rate:h[side+'Rate']??h.rate??3,illustrative:h[side+'Rate']===undefined&&h.rate===undefined}));if(rows.some(r=>!Number.isFinite(r.price)))return false;
 const reward=rows.reduce((sum,r)=>sum+r.price*r.rate/100*.25,0),total=rows.reduce((sum,r)=>sum+r.price,0),same=rows.every(r=>r.rate===rows[0].rate&&r.illustrative===rows[0].illustrative);
 let text=same?'Illustrative '+(h.mode==='both'?'combined purchase and sale':h.mode==='sell'?'sale':'purchase')+' price '+money(total)+' × '+rows[0].rate+'% agent commission × 25% Hero Reward = '+money(reward)+'. ':rows.map(r=>(r.side==='buy'?'Purchase':'Sale')+': '+money(r.price)+' × '+r.rate+'% '+(r.illustrative?'illustrative ':'provided ')+'participating agent commission × 25% = '+money(r.price*r.rate/100*.25)).join('; ')+'. Illustrative combined Hero Reward: '+money(reward)+'. ';
 text+=(rows.some(r=>r.illustrative)?'The 3% commission is an example, not a required or quoted commission. ':'This uses the commission assumption you provided. ')+'Commissions are negotiable and actual eligibility, savings and program terms must be confirmed with a participating ADT Realty agent.';
 if(!h.noContact)text+=' '+HERO_CONTACT;h.stage=h.noContact?'estimate':'contact';h.active=true;sellerReply(text,{spokenFallback:h.noContact?HERO_ESTIMATE:HERO_ESTIMATE_FOLLOWUP,privateAddress:true,render:heroLink});return true;
}
function routeCommunityHeroes(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'"),h=privateHero,category=heroCategory(t);
 const explicit=/\b(?:community heroes|community hero|hero rewards?|hero savings|homes for heroes)\b/i.test(t);
 const separateProgram=/\bhomes for heroes\b/i.test(t)&&!/\bcommunity heroes\b/i.test(t);
 const noThanks=/^(?:no(?: thanks| thank you)?|not now|not interested|maybe later|nope|never mind|cancel|stop)[.!?, ]*$/i.test(t);
 const yes=globalThis.ACE_IDX_LINK.searchOfferAcceptance(t);
 const transaction=/\b(?:buy|buying|sell|selling|purchase|mortgage|financ|home|closing costs|down payment|preapproved|pre.approved)\b/i.test(t)||['buyer','seller','both'].includes(unifiedConversation.goal)||sellerLookup.known;
 const otherTask=/\b(?:show|browse|search|look (?:at|for))\b.{0,40}\b(?:homes|listings|houses)\b|\b(?:schedule a showing|home worth|market analysis|calculate my (?:DTI|debt.to.income)|buyer.broker agreement|spuds|interest rates?|mortgage rates?|monthly mortgage payment|pre.approval|pre.approved|what (?:can|could) i afford|how much (?:home|house) can i afford)\b/i.test(t);
 if(category){h.category=category;}else if(/\b(?:actually|correction|no wait)\b.{0,30}\b(?:i'm not|i am not|i don't work|i do not work)\b/i.test(t))delete h.category;const noContact=/\b(?:no contact|don't contact|do not contact|don't call|do not call)\b/i.test(t);if(noContact){h.offerQueued=false;h.noContact=true;if(!explicit){h.active=false;h.stage='';return false;}}
 if(!explicit&&h.active&&otherTask){h.active=false;h.stage='';return false;}
 if(!explicit&&!h.active){if(category&&transaction&&!h.offered&&!h.declined&&!h.noContact&&!otherTask&&!sellerLookup.stage&&!ownerShowingActive&&!state.paymentPlan?.active&&!/\b(?:looking to buy|looking to sell|want to buy|want to sell|need to buy|need to sell|mortgage rate|VA loan|how much can i afford|showing)\b/i.test(t)){h.active=true;h.offered=true;h.stage='offer';sellerTurn(raw);sellerReply(HERO_NATURAL,{render:heroLink,spokenFallback:HERO_NATURAL});return true;}if(category&&transaction&&!h.offered&&!h.declined&&!h.noContact&&!sellerLookup.stage&&!ownerShowingActive&&!/\b(?:no contact|don't contact|do not contact)\b/i.test(t))h.offerQueued=true;return false;}
 if(explicit&&separateProgram){sellerTurn(raw);sellerReply('ADT Realty Community Heroes is our own Arizona program. Homes for Heroes is a separate program. I can explain ADT’s program and show an illustrative reward; ask a participating agent to confirm any other program’s terms.',{render:heroLink});return true;}
 if(noThanks||explicit&&/\b(?:not interested in|don't want|do not want|rather not discuss)\s+(?:the |your |ADT Realty’s )?(?:community heroes|hero rewards?|hero savings)\b/i.test(t)){h.declined=true;h.active=false;h.stage='';sellerTurn(raw);sellerReply(HERO_DECLINE);return true;}
 if(!explicit&&h.stage==='estimate'&&yes&&h.noContact){h.active=false;h.stage='';return false;}
 if(!explicit&&h.stage==='contact'&&yes&&!h.noContact){h.active=false;h.stage='';const out=beginAgentContact(raw);if(privateAgentRequest)privateAgentRequest.topic='Community Heroes eligibility and savings';return out;}
 if(explicit&&!noContact&&/\b(?:connect|contact|talk|speak|reach out)\b/i.test(t)&&! /\b(?:how|what|who)\b/i.test(t)){h.active=false;h.stage='';const out=beginAgentContact(raw);if(privateAgentRequest)privateAgentRequest.topic='Community Heroes eligibility and savings';return out;}
 const moneyAsk=/\b(?:how much|save|savings|reward|calculate|estimate|example|commission|price|\$)\b/i.test(t)||/\$/.test(t);
 let p=heroInputs(t),mode=p.mode,rate=p.rate;if(p.noTransaction){h.mode='';h.active=false;h.stage='';sellerTurn(raw);sellerReply(HERO_DECLINE);return true;}if(rate===undefined&&h.active){const m=t.match(/^(?:what if|try|at|make it)\s+(\d+(?:\.\d+)?)\s*(?:%|percent)[.!? ]*$/i);if(m&&Number(m[1])<=100)rate=Number(m[1]);}
 if(/\b(?:total commission|combined commission|both agents' commission)\b/i.test(t)&&[rate,p.buyRate,p.sellRate].some(x=>x!==undefined)){sellerTurn(raw);h.active=true;h.stage='rateClarify';sellerReply('Is that the participating ADT agent’s commission, or the total commission for the transaction? The reward is based only on the participating agent’s commission.');return true;}
 if(h.stage==='whichRate'&&!explicit&&mode){const r=h.pendingRate;if(mode==='both'){h.rate=r;delete h.buyRate;delete h.sellRate;}else h[mode+'Rate']=r;delete h.pendingRate;sellerTurn(raw);return showHeroEstimate();}
 if(rate!==undefined&&h.mode==='both'&&h.buyRate!==undefined&&h.sellRate!==undefined&&h.buyRate!==h.sellRate&&!/\b(?:both|each|same rate)\b/i.test(t)&&p.buyRate===undefined&&p.sellRate===undefined){h.pendingRate=rate;h.stage='whichRate';sellerTurn(raw);sellerReply('Should I use that participating-agent commission percentage for the purchase, the sale, or both?');return true;}
 if(rate!==undefined){h.rate=rate;delete h.buyRate;delete h.sellRate;}if(p.buyRate!==undefined)h.buyRate=p.buyRate;if(p.sellRate!==undefined)h.sellRate=p.sellRate;
 if(explicit&&/\b25\s*(?:%|percent)(?![\w])|\b(?:percent(?:age)? of (?:the )?(?:home|purchase|sale|selling) price|how (?:is|are) (?:the )?(?:reward|savings) calculated)\b/i.test(t)&&!p.amounts.length){sellerTurn(raw);h.active=true;h.stage='offer';sellerReply(h.noContact?HERO_TERMS+' '+HERO_EXAMPLE:HERO_FULL,{render:heroLink,spokenFallback:h.noContact?HERO_TERMS:HERO_FULL});return true;}
 if(!explicit&&h.stage==='whichPrice'&&h.mode==='both'&&/\b(?:purchase|buy|sale|sell)\w*\b/i.test(t)){if(/\b(?:purchase|buy)\w*\b/i.test(t)&&!/\b(?:sale|sell)\w*\b/i.test(t))h.buyPrice=h.pendingPrice;else if(/\b(?:sale|sell)\w*\b/i.test(t)&&!/\b(?:purchase|buy)\w*\b/i.test(t))h.sellPrice=h.pendingPrice;else{sellerTurn(raw);sellerReply(HERO_WHICH);return true;}delete h.pendingPrice;sellerTurn(raw);return showHeroEstimate();}
 if(/\b(?:saved|savings in|salary|annual income|down payment|cash on hand|credit card debt)\b/i.test(t)&&!mode&&!/\b(?:purchase price|sale price|home price|house price)\b/i.test(t))p={amounts:[],buy:undefined,sell:undefined};
 if(mode&&(h.mode!=='both'||mode==='both'||p.switchMode))h.mode=mode;else if(!h.mode&&['buyer','seller','both'].includes(unifiedConversation.goal))h.mode=unifiedConversation.goal==='buyer'?'buy':unifiedConversation.goal==='seller'?'sell':'both';
 if(p.buy!==undefined)h.buyPrice=p.buy;if(p.sell!==undefined)h.sellPrice=p.sell;if(p.ambiguousRates){h.active=true;h.stage='rateClarify';sellerTurn(raw);sellerReply('Are those percentages the participating ADT agents’ commissions? Please confirm the commission for each transaction so I can calculate the reward correctly.');return true;}
 if(p.amounts.length===1&&p.buy===undefined&&p.sell===undefined){if(h.mode==='sell')h.sellPrice=p.amounts[0];else if(h.mode==='buy')h.buyPrice=p.amounts[0];else if(h.mode==='both'){if(h.buyPrice===undefined)h.buyPrice=p.amounts[0];else if(h.sellPrice===undefined)h.sellPrice=p.amounts[0];else{h.pendingPrice=p.amounts[0];h.stage='whichPrice';sellerTurn(raw);sellerReply(HERO_WHICH);return true;}}else h.pendingPrice=p.amounts[0];}
 if(!explicit&&!yes&&!mode&&!category&&rate===undefined&&p.buyRate===undefined&&p.sellRate===undefined&&!p.amounts.length&&!moneyAsk) {h.active=false;h.stage='';return false;}
 sellerTurn(raw);h.active=true;h.offered=true;
 if(explicit&&!moneyAsk&&!p.amounts.length&&p.buy===undefined&&p.sell===undefined&&!mode){h.stage='offer';sellerReply(h.noContact?HERO_TERMS+' '+HERO_EXAMPLE:HERO_FULL,{render:heroLink,spokenFallback:h.noContact?HERO_TERMS:HERO_FULL});return true;}
 if(explicit&&/\b(?:eligible|eligibility|qualify|qualifies|who (?:can|is)|what (?:is|are))\b/i.test(t)&&p.amounts.length===0&&p.buy===undefined&&p.sell===undefined&&!rate){h.stage='offer';sellerReply(h.noContact?HERO_TERMS:HERO_ELIGIBILITY,{render:heroLink,spokenFallback:h.noContact?HERO_TERMS:HERO_ELIGIBILITY});return true;}
 if(!h.mode){h.stage='mode';sellerReply(HERO_MODE);return true;}
 if(h.pendingPrice!==undefined){if(h.mode==='buy')h.buyPrice=h.pendingPrice;else if(h.mode==='sell')h.sellPrice=h.pendingPrice;delete h.pendingPrice;}
 if(showHeroEstimate())return true;
 h.stage='price';sellerReply(h.mode==='both'?HERO_BOTH:HERO_PRICE,{render:heroLink});return true;
}

function localJourneyOffer(kind){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||ownerShowingActive||sellerLookup.stage||state.journeyOffered?.[kind])return '';
 // Keep independent goals independent. An explicit seller consultation may
 // coexist with a represented purchase; a completed buyer calculator is a
 // positive buyer action, not consent to restart a declined buyer search.
 if(kind==='listing'){
  if(sellerLookup.intent!=='considering'||state.activeListingAdvice?.active||sellerLookup.represented===true||sellerLookup.represented===null)return '';
 }else if(buyerProfile.represented===true||kind==='showing'&&buyerProfile.represented===null||buyerProfile.pausedSearch||unifiedConversation.goal==='seller')return '';
 state.journeyOffered={...state.journeyOffered,[kind]:true};state.journeyOffer=kind;
 return kind==='showing'?JOURNEY_SHOW:kind==='listing'?JOURNEY_LIST:JOURNEY_SEARCH;
}
function localJourneyTurn(t){
 const kind=state.journeyOffer;if(!kind)return false;state.journeyOffer=null;
 const idx=globalThis.ACE_IDX_LINK;
 if(idx.ownerSearchDecline(t)){if(kind==='search')buyerProfile.pausedSearch=true;state.journeyDeclined={...state.journeyDeclined,[kind==='listing'?'human':kind]:true};sellerTurn(t);sellerReply('No problem. We can keep talking whenever you’re ready.');return true;}
 if(!idx.searchOfferAcceptance(t))return false;
 if(state.paymentPlan)state.paymentPlan.active=false;
 unifiedConversation={...unifiedConversation,goal:kind==='listing'?'seller':'buyer',pending:'none'};
 sellerTurn(t);
 if(kind==='listing'){sellerReply('You can use the contact option to request a listing consultation with an ADT agent. Nothing has been sent or booked.',{render:box=>publicContactCard(box)});return true;}
 if(kind==='showing'){sellerReply('Which property would you like to see? Select a home from your search results, then you can request a showing. Nothing is confirmed yet.');return true;}
 const r=idx.link(buyerProfile.preferences||{});
 if(r.error){sellerReply('What city or area are you interested in?');return true;}
 sellerReply('I’ll show the homes matching your search alongside our conversation.',{render:box=>renderIdxLink(box,r.criteria)});unifiedConversation.searchPrepared=true;return true;
}
// Lender choice is independent of approval, and never an implicit referral.
function explicitLoanIntroduction(raw){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 if(/\b(?:no|not|never|don't|do not|rather not|can i|what if|how)\b/i.test(t)||/\b(?:my|our) (?:own )?(?:lender|loan officer|bank)\b/i.test(t)&&!/\b(?:different|another|new)\b/i.test(t))return false;
 const prefix=/^(?:(?:actually|well|okay|ok|yeah|yes|sure|please)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|(?:i (?:want|need|would like) you to|i'd like you to) (?:please )?|(?:please )?)/i;
 const remainder=t.replace(prefix,'');
 return /^(?:(?:connect|introduce|refer|put) (?:me|us)\b.{0,60}\b(?:loan officer|lender|loan expert)|(?:arrange|set up|request) (?:a |an |the )?(?:loan officer|lender|loan expert) (?:introduction|referral)|(?:let me|help me) (?:talk|speak) (?:to|with) (?:one of your|your) (?:lenders?|loan officers?|loan experts?)|(?:i(?:'d| would) like|i want) (?:information about )?(?:a |an )?(?:loan.officer|lender|loan.expert) (?:introduction|referral)|(?:i(?:'d| would) like|i want) to (?:talk|speak) (?:to|with) (?:one of your|your) (?:lenders?|loan officers?|loan experts?))\b/i.test(remainder);
}
function lenderPreference(raw){
 const t=String(raw||'').trim().toLowerCase().replace(/[’‘]/g,"'").replace(/^(?:(?:uh|um|well|yeah|yes|no thanks|no thank you|no|actually|okay|ok)[,. ]+)*/,'');
 if(!t||/^(?:what|why|how|if|do|does|would|can|could|should|is|are)\b/.test(t)||/\b(?:my buyer|my client|the buyer)\b/.test(t)||explicitLoanIntroduction(t))return '';
 if(/\b(?:i|we) (?:don't|do not|won't|will not) (?:need|want|use) (?:a |an |another |your )?(?:lender|loan officer|loan expert|referral|introduction)\b|\b(?:no (?:lender|loan.officer) (?:referral|introduction|contact)|not interested in (?:a |your )?(?:lender|loan officer)|(?:i|we) (?:will|'ll|would rather) (?:talk|speak) (?:to|with) (?:a |the )?(?:lender|loan officer) (?:myself|ourselves))\b/i.test(t)||/^(?:i'll|we'll|i will|we will|i need to|we need to|i have to|we have to) (?:talk|speak) (?:to|with) (?:a |the )?(?:lender|loan officer) (?:myself|ourselves|first|tomorrow|later|on my own|on our own)\b/.test(t))return 'declined';
 if(/\b(?:i|we) (?:already |currently )?have (?:a |an |my |our |my own |our own )?(?:lender|loan officer|mortgage broker|bank)\b(?!\s+(?:account|statement|loan|balance|question|letter|fee|document|rate|offer|estimate|name|number)\b)|\b(?:i(?:'m| am)|we(?:'re| are)) (?:already |currently )?working with (?:a |an |my |our |my own |our own )?(?:lender|loan officer|mortgage broker|bank)\b|\b(?:my|our) (?:own |current )?(?:bank|lender|mortgage broker|loan officer) (?:is handling|is doing|is arranging|will handle|already pre[- ]?approved|has pre[- ]?approved)\b|\b(?:i|we)(?:'ve| have) (?:already )?(?:spoken|talked|been talking) (?:to|with) (?:my|our) (?:own )?(?:lender|loan officer|mortgage broker|bank)\b|\b(?:i|we)(?:'ll| will| need to| have to| would rather| prefer to| want to)? (?:talk|speak|check) (?:to|with|in with) (?:my|our) (?:own )?(?:lender|loan officer|mortgage broker|bank)\b/i.test(t))return 'own';
 return '';
}
// Split only after a verified lender-choice statement and before a clear,
// independent request. Preserve the choice, then run the ordinary router.
function lenderChoiceDetails(raw){
 const t=String(raw||'').trim();
 const directBrowse=globalThis.ACE_IDX_LINK.lenderBrowseSplit(t);if(directBrowse)return directBrowse;
 const boundary=/(?:[.;!?]\s+|,\s*(?:(?:but|and|now|then)\s+)?|\s+(?:but|and then|and now)\s+)(?=(?:actually\s+)?(?:please\s+)?(?:(?:i(?:'d| would) like to|i want to|we(?:'d| would) like to|we want to|let['’]s)\s+)?(?:show|find|search|browse|see|look at|pull up|what|why|how|can|could|would|do|does|is|are|tell me|explain)\b)/ig;
 for(const m of t.matchAll(boundary)){const leading=t.slice(0,m.index).trim(),preference=lenderPreference(leading);if(preference)return {preference,leading,followup:t.slice(m.index+m[0].length).trim()};}
 return {preference:lenderPreference(t),leading:t,followup:''};
}
function canOfferLoanExpert(raw){
 const t=String(raw||'');
 return Boolean(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&!ownerShowingActive&&!sellerLookup.stage&&!state.journeyDeclined?.lender&&!buyerProfile.lenderPreference&&!lenderPreference(t)&&!state.loanOfficerOffered&&!/\b(?:no (?:contact|calls?|follow.up)|don.t want|do not want|don.t contact|not ready|just browsing|just curious|already have (?:a|my) (?:lender|loan officer))\b/i.test(t)&&!['approved','spoken','cash'].includes(buyerProfile.financingStatus));
}
function loanExpertOffer(raw){
 if(!canOfferLoanExpert(raw))return '';
 state.loanOfficerOffer=true;state.loanOfficerOffered=true;state.journeyOffer=null;unifiedConversation.pending='none';
 return ACE_LOAN_EXPERT_OFFER;
}
function loanOfficerTurn(raw,choice=lenderChoiceDetails(raw)){
 const t=String(raw||'').trim(),offered=state.loanOfficerOffer;state.loanOfficerOffer=false;
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||ownerShowingActive||sellerLookup.stage||busy)return false;
 const idx=globalThis.ACE_IDX_LINK;
 const explicit=explicitLoanIntroduction(t);
 const assent=/^(?:(?:uh|um|well)[,. ]+)*(?:yes|yeah|yep|sure|okay|ok|of course|absolutely|sounds good|go ahead|please do|please|that(?:'d| would) be great|that works|why not)(?:[, ]+please)?[.!?, ]*$/i.test(t);
 if(/\b(?:no (?:contact|calls?|texts?|emails?|follow.up)|don['’]t contact (?:me|us)|do not contact (?:me|us)|not ready to (?:talk|speak) (?:to|with) (?:a |the )?(?:lender|loan officer)|don['’]t want (?:a |the )?(?:lender|loan officer) (?:calling|contacting))\b/i.test(t))state.journeyDeclined={...state.journeyDeclined,lender:true};
 if(choice.preference&&!explicit){
  buyerProfile.lenderPreference=choice.preference;state.journeyDeclined={...state.journeyDeclined,lender:true};unifiedConversation.pending='none';
  const status=buyerFinancingStatus(choice.leading);if(status)buyerProfile.financingStatus=status;
  if(choice.followup||state.postShowingFinancing||state.postShowingOtherHomes)return false;
  sellerTurn(t);sellerReply(choice.preference==='own'?'Absolutely. You can use your own lender and keep exploring homes or financing here.':'No problem. We can keep exploring financing or homes without speaking with a loan officer.');return true;
 }
 if(offered&&idx.ownerSearchDecline(t)){state.journeyDeclined={...state.journeyDeclined,lender:true};buyerProfile.lenderPreference='declined';sellerTurn(t);sellerReply('No problem. We can keep exploring financing or homes without speaking with a loan officer.');return true;}
 if(!(explicit||offered&&!state.journeyDeclined?.lender&&assent))return false;
 if(explicit){state.journeyDeclined={...state.journeyDeclined,lender:false};delete buyerProfile.lenderPreference;}
 sellerTurn(t);unifiedConversation.pending='none';sellerReply('You can request a loan-officer introduction using our contact option. Choose what information to share. Nothing has been sent or arranged.',{render:box=>publicContactCard(box,'lender')});return true;
}
function ownerBenchmarkIntent(t){return mortgageRateIntent(t,dialogue);}
async function ownerPublishedRates(t){
 const intent=ownerBenchmarkIntent(t);
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||sellerLookup.stage||!intent)return false;
 // A named loan-specific quote is not a public average for that loan.
 const personal=intent==='personal';
 const program=/\b(?:VA|FHA|USDA|ARM|20[ -]year|adjustable)\b/i.test(t);
 let reply=personal?ACE_NO_RATE_QUOTE:localPublishedBenchmark(t);
 let source=personal||reply===ACE_NO_RATE_QUOTE?undefined:{label:'Freddie Mac PMMS · '+ACE_LAST_VERIFIED_PMMS.date,url:ACE_LAST_VERIFIED_PMMS.url};
 const turn=propertyMemoryTurn,plannedInvite=canOfferLoanExpert(t);let ticket=null,serverReply=null;
 if(!personal&&aiMode){
  // Use the same authorised conversation endpoint and send only the generic
  // benchmark question; never forward the buyer's private worksheet.
  const term=/\b15[ -]year\b/i.test(t)?'15-year fixed':/\b30[ -]year\b/i.test(t)?'30-year fixed':'mortgage';
  try{const r=await fetch('/ask-ace/full/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({unified:true,publicBenchmarkOffer:plannedInvite,prompt:'What is the current published national '+term+' mortgage rate average?',context:'',history:[],conversationState:{goal:'buyer',pending:'none',searchPrepared:false},ui:'widget',idx:true,idxEmbedded,profile:{preferences:{}}})});
   if(r.ok){const a=await r.json(),b=a.publishedBenchmark;const age=b&&Date.now()-Date.parse(b.date+'T00:00:00Z');
    if(b&&b.url==='https://www.freddiemac.com/pmms'&&/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&age>=0&&age<=10*86400000&&[b.long,b.short].every(n=>Number.isFinite(n)&&n>0&&n<25)){
     const values=term==='15-year fixed'?'15-year fixed '+b.short.toFixed(2)+'%':term==='30-year fixed'?'30-year fixed '+b.long.toFixed(2)+'%':'30-year fixed '+b.long.toFixed(2)+'% and 15-year fixed '+b.short.toFixed(2)+'%';
     reply='Freddie Mac’s '+(b.verifiedLive?'U.S. weekly average':'last verified U.S. weekly average I have')+' for conventional conforming mortgages, published '+b.date+': '+values+'. Two buyers may receive different terms based on credit, down payment and loan program. These are public averages, not a personal rate quote.';
     source={label:'Freddie Mac PMMS · '+b.date,url:b.url};
     if(!program&&typeof a.reply==='string'&&typeof a.voiceTicket==='string'&&a.reply.includes(b.date)&&a.reply.includes('not a personal rate quote')&&(!plannedInvite||a.reply.includes(ACE_LOAN_EXPERT_OFFER))){ticket=a.voiceTicket;serverReply=a.reply;}
    }
   }
  }catch{}
 }
 if(turn!==propertyMemoryTurn)return true;
 const invite=loanExpertOffer(t);if(Boolean(invite)!==plannedInvite){ticket=null;serverReply=null;}
 if(program&&!personal)reply+=' This is not a rate benchmark for that specific loan program.';
 if(!invite)reply+=' Every situation is different; a licensed loan expert can explain your options.';
 else reply+=' '+invite;
 if(serverReply)reply=serverReply;
 sellerTurn(t);sellerReply(reply,{source,voiceTicket:ticket||undefined,spokenFallback:invite?'Published national averages are not your individual rate. '+invite:'Published national averages are not your individual rate. A licensed loan expert can explain your options.'});
 if(state.paymentPlan?.active&&state.paymentPlan.rate===undefined)state.paymentPlan.next='rate';
 rememberUnifiedTurn(t,reply);
 return true;
}
function routeBuyerPayment(t){
 // Only a buyer payment calculation/VA question, never a general affordability,
 // seller net or DTI question. Keep its inputs local, separate from the AI history.
 const result=buyerPaymentDecision(t,state.paymentPlan||{},{prices:state.results.map(h=>h.price),selectedPrice:state.home?.price,money,monthly});
 if(!result)return false;
 state.paymentPlan=result.state;
 q('prompt').value='';document.body.classList.add('active-chat');msg('you',t,{localOnly:true});state.topics.add('Payment estimate');
 const next=result.temporaryBuydown||result.reply.includes(ACE_NO_RATE_QUOTE)?loanExpertOffer(t):result.card?localJourneyOffer(state.idxPrepared?'showing':'search'):'';
 say(result.reply+(result.card?' Every situation is different; speaking with a licensed loan expert is recommended.':'')+(next?' '+next:''),{localOnly:true,source:result.source,spokenFallback:next?(paymentVoiceFallback(result)||ACE_NO_RATE_QUOTE)+' '+next:paymentVoiceFallback(result),render:result.card?box=>{const c=result.card,d=elem('div','data-card');d.append(elem('strong','',money(c.payment)+'/mo'),elem('small','',money(c.price)+' price · '+money(c.down)+' down · '+c.rate+'% · '+c.term+' years'+(c.program==='VA'?' · VA illustration':'')),elem('p','fine',c.notice));box.append(d)}:undefined});suggest([]);scrollLatest();return true;
}
// Generated from the same model-privacy policy as the server. This is
// a last-line dispatch filter, not a replacement for local tool routing.
const browserModelPrivateText=(()=>{
const email=/[\w.+-]+\s*(?:@|\bat\b)\s*[\w.-]+(?:\.[a-z]{2,}|\s+dot\s+[a-z]{2,})\b/i;
const phone=/\b(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/;
const ssn=/\b\d{3}[- ]\d{2}[- ]\d{4}\b/;
const street=/\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[a-z0-9.'’-]+\s+){1,6}(?:street|st|road|rd|drive|dr|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd|terrace|ter|loop|parkway|pkwy|highway|hwy|path|row|point|pt|crossing|xing|square|sq|walk|pass|run|crescent|cres|alley|aly|vista)\b/i;
const identity=/\b(?:my name is|your name is|call me|MLS\s*(?:#|number))\b/i;
const namedIntro=/\b(?:[Ii](?:['’]m| am)|[Yy]ou(?:['’]re| are)|[Tt]his is)\s+[A-Z][a-z]+(?:[-'’][A-Z][a-z]+)?\s+[A-Z][a-z]+(?:[-'’][A-Z][a-z]+)?(?=[\s,.!;]|$)/;
const record=/\b(?:SSN|social security(?: number)?|bank account(?: number)?|routing number|credit card number|debit card number|account number|passport number|driver.s license number|taxpayer identification number)\s*(?:is|was|:|#|=|number)?\s*(?:\d|zero\b|one\b|two\b|three\b|four\b|five\b|six\b|seven\b|eight\b|nine\b)/i;
const explicitContact=/\b(?:my|our|your)\s+(?:email(?: address)?|phone(?: number)?|mobile(?: number)?|street address|home address|mailing address|address)\s+(?:is|was|would be|:)\s*(?=\S)/i;
const disclosedRecord=/\b(?:my|our|your)\s+(?:SSN|social security(?: number)?|bank account(?: number)?|routing number|credit card number|debit card number|account number|passport number|driver.s license number)\s+(?:is|was|would be)\b/i;
const financialLabel='(?:gross (?:monthly |annual )?income|monthly income|annual income|household income|income|salary|wages|credit score|(?:monthly |card |credit card |student loan |car loan |other |total )?debts?|credit card (?:balance|minimum|payment)|student loan (?:balance|payment)|car (?:payment|loan)|bank balance|savings balance|savings|(?:monthly )?debt payments?)';
const personalFinance=new RegExp('\\b(?:my|our|your|his|her|their)\\s+'+financialLabel+'\\b[^.!?;]{0,50}(?:\\$\\s*\\d|\\d{2,}|\\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:hundred|thousand)\\b)','i');
const financeRecord=new RegExp('\\b'+financialLabel+'\\s*(?::|=|is|was|of)\\s*(?:\\$\\s*)?\\d[\\d,]*(?:\\.\\d+)?\\b','i');
const recordedSavings=/\b(?:buyer|seller|borrower|visitor)\s+(?:stated|reported|provided)\s+savings\s*(?:is|:)?\s*\$?\s*\d/i;
const savingsDisclosure=/\b(?:i|we|you)\s+(?:have|have got|got)\s+(?:about\s+|roughly\s+|around\s+)?(?:\$\s*)?\d[\d,]*(?:\.\d+)?(?:\s*[kK])?\s+(?:saved|in savings|in the bank|in my account|in our account)\b/i;
const earnings=/\b(?:i|we|you|he|she|they)\s+(?:earn|make|am paid|are paid|owe|have saved|saved)\s+(?:about\s+|roughly\s+|around\s+)?(?:\$\s*\d[\d,]*(?:\.\d+)?|\d{2,}|\d,\d{3}(?:,\d{3})*|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:hundred|thousand))\b/i;
function privateModelText(value){
 if(typeof value!=='string')return false;
 const s=value.normalize('NFKC');
 return email.test(s)||phone.test(s)||ssn.test(s)||street.test(s)||identity.test(s)||namedIntro.test(s)||record.test(s)||explicitContact.test(s)||disclosedRecord.test(s)||personalFinance.test(s)||financeRecord.test(s)||recordedSavings.test(s)||savingsDisclosure.test(s)||earnings.test(s);
}
return privateModelText;
})();
function publicPrivateInput(t){return /[\w.+-]+\s*(?:@| at )\s*[\w.-]+(?:\.[a-z]{2,}| dot [a-z]{2,})|\b(?:\d{3}[-. ]?){2}\d{4}\b|\b\d{1,6}\s+(?:[NSEW]\s+)?(?:[a-z]+\s+){1,5}(?:street|st|road|rd|drive|dr|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd)\b|\b(?:my name is|call me|MLS\s*(?:#|number))\b/i.test(t);}
function privateInput(t){return publicPrivateInput(t);}

function edu(t){document.body.classList.add('active-chat');state.questions.push(t);msg('you',t);if(/already.*agent|have.*agent|my agent/i.test(t))say('If you already have an agent, coordinate with them before signing anything new. The listing agent may represent the seller, not you. Your own agent can clarify the agreement and terms.');else if(/video|virtual/i.test(t))say('Watching a prerecorded listing video is different from having a buyer’s agent conduct a live virtual tour for you. Ask the agent about the written agreement and who they represent before a live tour.');else say('Attending an open house independently generally does not require a buyer agreement. An ordinary sign-in may still be requested. If a buyer’s agent is working with you on a tour, a written buyer agreement is required beforehand.');scrollLatest();}
const defaults={afford:'What can I afford?',payment:'Estimate payment',closing:'How much are closing costs?',rates:'What are today’s mortgage rates?',financing:'How do I get financed?',representation:'Who am I meeting at the door?',compensation:'Who pays my real estate agent?',agreement:'What am I signing before a showing?',showing:'Schedule a showing',comps:'Can you send me comparables?',alerts:'Send me listing updates',text:'Continue by text',human:'Talk to a real agent'};
let privateSpokenDti=null;
let privateDtiDraft=null; // memory only, never added to dialogue, buyer profile or requests
function localDtiCard(box,c){
 const combined=c.mode==='combined'||Boolean(privateDtiDraft?.coIncome||privateDtiDraft?.coDebt);
 const d=elem('div','data-card private-dti');d.append(elem('p','', combined?'If the other borrower was not included, update the private worksheet with their income and monthly debts.':'Want to see your numbers? Use the private calculator.'));
 const show=action(d,combined?'Add co-borrower and recalculate':'Calculate my debt-to-income ratio',()=>{if(handsFree)stopHandsFree('Voice paused while you use the private worksheet. Tap Talk with ACE to resume.');
  show.remove();d.replaceChildren();d.append(elem('strong','dti-heading',combined?'Update your combined monthly numbers':'Your monthly numbers'),elem('p','fine',combined?'Your previous entries are prefilled in this browser. Only add income and debt not included before. Enter 0 when already included. Nothing is sent to ACE or a lender.':'Enter real or example amounts here. These fields stay in this browser; ACE does not send or save them. Amounts are monthly; enter 0 if you do not have that payment.'));
  const form=elem('form','dti-fields');const list=[['income','Gross income before taxes',null],['housing','Proposed total housing payment',c.housing??buyerProfile.monthly??null],['car','Car payments',null],['cards','Credit card minimum payments',null],['student','Student loan payments',null],['other','Other recurring debt payments',null]];if(combined)list.push(['coIncome','Additional co-borrower gross monthly income',0],['coDebt','Additional co-borrower monthly debt (car, cards, loans, etc.)',0]);
  const inputs={};for(const [key,label,value] of list){const wrap=elem('label','dti-field'),field=elem('input');field.type='number';field.min=key==='income'?'1':'0';field.step='any';field.inputMode='decimal';field.required=true;field.autocomplete='off';field.placeholder='0';const prefill=privateDtiDraft?.[key]??value;if(prefill!==null&&Number.isFinite(prefill))field.value=String(prefill);inputs[key]=field;wrap.append(elem('span','',label),field);form.append(wrap)}
  const next=elem('button','send','Next');next.type='submit';form.append(next);const result=elem('div','dti-result');result.setAttribute('aria-live','polite');form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;const vals=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,Number(v.value)]));const r=calculateLocalDti(vals);if(!r)return;privateDtiDraft={...vals};buyerProfile.localDtiUsed=true;buyerProfile.jointDtiUpdated=combined;result.replaceChildren(elem('strong','',r.totalRatio.toFixed(1)+'% total debt-to-income'),elem('small','',r.housingRatio.toFixed(1)+'% housing share · '+money(r.otherDebt)+' other debt'),elem('p','fine',localDtiExplanation(r)));const a=elem('a','','How DTI works · CFPB');a.href='https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/';a.target='_blank';a.rel='noopener noreferrer';result.append(a,elem('p','',localDtiNextQuestion(r,dialogue)));if(showDtiShortcuts(r)){const choices=elem('div','actions');action(choices,'Talk to a lender',()=>ask('I would like information about a lender introduction.'));action(choices,'I have more questions',()=>{q('prompt').focus();q('prompt').placeholder='What else would you like to know?';});result.append(choices);}else{q('prompt').placeholder='Tell ACE a little more about your plans…';}revealInConversation(result,'end')});
  d.append(form,result);action(d,'Clear private numbers',()=>{Object.values(inputs).forEach(x=>x.value='');privateDtiDraft=null;result.replaceChildren()});requestAnimationFrame(()=>revealInConversation(d,'start'))
 });box.append(d)
}
function localDtiExplanation(r){const housingAbove=r.housingRatio>31,totalAbove=r.totalRatio>43;const comparison=housingAbove||totalAbove?'For context, '+(housingAbove&&totalAbove?'both ratios are above':housingAbove?'the housing ratio is above':'the total debt ratio is above')+' the common FHA manual-underwriting reference (31% housing / 43% total debt). That is not a loan decision. You could explore a lower monthly target, ways to reduce recurring debt, or explore whether buying with a co-borrower is part of your plans. Loan programs vary.':'These figures are a useful starting point. The common FHA manual-underwriting reference is 31% housing / 43% total debt, but loan programs vary; ratios do not establish qualification. Lenders also review credit, income, debt and assets.';return comparison}
function showDtiShortcuts(r){return r.totalRatio<65;}
function localDtiNextQuestion(r,history=[]){const timingKnown=history.some(x=>x.role==='user'&&/(?:in|within|over the next)\s+(?:\d+|a|one|two|three|six|twelve)\s*(?:month|week|year)|(?:this|next)\s+(?:spring|summer|fall|winter|year|month)|lease (?:ends|expires)|not in a rush/i.test(x.content||''));if(r.totalRatio>43||r.housingRatio>31){const borrowerKnown=history.some(x=>x.role==='user'&&/(?:buying|purchase|buy) (?:alone|on my own|with)|co.borrower|co.signer|my spouse|my partner/i.test(x.content||''));if(!borrowerKnown&&r.totalRatio>=65)return 'That is a high ratio compared with the usual reference. Are you planning to purchase on your own, or with a co-borrower contributing income? We can work through your situation and timeline together.';return timingKnown?'Would you consider a lower monthly housing payment, or would you like to talk through ways to reduce your monthly debts? We can keep exploring together.':'How soon are you hoping to buy? If your timing is flexible, we can talk through ways to lower your monthly debts or adjust the housing budget before you move. You can keep asking questions.'}return 'Would you like to talk to a lender, or do you have other questions? We can keep exploring financing, timing, or homes at your pace.'}
function calculateLocalDti(v){const {income,housing,car,cards,student,other,coIncome=0,coDebt=0}=v;if(![income,housing,car,cards,student,other,coIncome,coDebt].every(Number.isFinite)||income<=0||[housing,car,cards,student,other,coIncome,coDebt].some(x=>x<0))return null;const otherDebt=car+cards+student+other+coDebt,totalIncome=income+coIncome;return {housingRatio:100*housing/totalIncome,totalRatio:100*(housing+otherDebt)/totalIncome,otherDebt}}
function renderIdxLink(box,criteria){
 state.buyerListingReference='';state.buyerPriceReview=null;state.buyerCmaDraft=null;if(globalThis.ACE_PRODUCTION_LIVE)ownerShowingReference='';
 if(state.propertyMemory)state.propertyMemory.focus='';
 const r=globalThis.ACE_IDX_LINK.link(criteria);if(r.error){box.append(elem('p','fine',r.error));return;}
 state.mode='search';state.topics.add('Home search');state.filters={...r.criteria};buyerProfile.preferences={...r.criteria};state.results=[];state.home=null;state.idxPrepared=true;
 if(!idxEmbedded){const a=elem('a','', 'Open live home search');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);}
 box.append(elem('p','fine',labelFilter(r.criteria)+' · Live listings are displayed by ADT Realty.'));
 if(widgetMode)window.parent.postMessage({type:'ace-widget-idx-link',criteria:r.criteria},location.origin);
}
function renderCards(box,cards){
 for(const c of (Array.isArray(cards)?cards:[])){
 if(c.type==='idx-link'&&idxMode){renderIdxLink(box,c.criteria);continue;}
 if(c.type==='homes'&&idxMode){const r=globalThis.ACE_IDX_LINK.link(c.criteria);if(r.error)box.append(elem('p','fine',r.error));else renderIdxLink(box,r.criteria);continue;}
 if(c.type==='homes'){
  state.mode='search';state.topics.add('Home search');state.filters={...c.criteria};state.results=Array.isArray(c.homes)?c.homes:[];
  if(widgetMode){window.parent.postMessage({type:'ace-widget-homes',criteria:c.criteria||{},homes:state.results},location.origin);box.append(elem('p','fine',state.results.length+' fictional property '+(state.results.length===1?'match':'matches')+' shown on the main page.'));continue;}
  const list=elem('div','homes');for(const [i,h] of state.results.entries()){const item=elem('div','home'),meta=elem('div');meta.append(elem('strong','',(i+1)+'. '+h.n+' · '+h.city),elem('span','',money(h.price)+' · '+h.beds+' beds · '+h.garage+' car · '+h.pool+' pool'));const buttons=elem('div','home-controls');action(buttons,'Ask about this home',()=>{state.home=h;ask('Tell me more about '+h.n)});action(buttons,'Estimate payment',()=>{state.home=h;ask('Estimate the payment on '+h.n)});item.append(meta,buttons);list.append(item)}
  if(!state.results.length)list.append(elem('p','fine','No fictional sample matches with those criteria.'));
  box.append(list,elem('p','fine',c.notice||'Sample homes only.'));
 }else if(c.type==='home'&&c.home){
  state.home=c.home;state.topics.add('Property inquiry');let h=c.home,d=elem('div','data-card');d.append(elem('strong','',money(h.price)),elem('small','',h.n+' · '+h.city+' · '+h.beds+' beds · '+h.sq+' sq ft · '+h.garage+'-car garage · '+h.pool+' pool'),elem('p','fine',c.notice));box.append(d);
 }else if(c.type==='rates'){box.append(elem('p','fine',ACE_NO_RATE_QUOTE));
 }else if(c.type==='payment'||c.type==='afford'||c.type==='closing'){
  state.topics.add(c.type==='payment'?'Payment estimate':c.type==='afford'?'Affordability':'Closing costs');state.finance={...state.finance,...c};const d=elem('div','data-card');
  if(c.type==='payment')d.append(elem('strong','',money(c.payment)+'/mo'),elem('small','',money(c.price)+' price · '+money(c.down)+' down · '+c.rate+'% · '+c.term+' years'));
  if(c.type==='afford')d.append(elem('strong','',money(c.price)),elem('small','',money(c.budget)+' monthly budget · '+money(c.extra)+' other costs · '+money(c.down)+' down · '+c.rate+'% · '+c.term+' years'));
  if(c.type==='closing')d.append(elem('strong','',money(c.low)+' – '+money(c.high)),elem('small','',money(c.price)+' example purchase price'));
  d.append(elem('p','fine',c.notice));box.append(d);
 }else if(c.type==='local-dti'){localDtiCard(box,c);
 }else if(c.type==='dti'){
  state.topics.add('Debt-to-income');const d=elem('div','data-card');d.append(elem('strong','',c.totalRatio+'% total debt-to-income'),elem('small','',c.housingRatio+'% housing share · '+money(c.housing)+' housing · '+money(c.otherDebt)+' other debt · '+money(c.grossMonthly)+' gross monthly income'),elem('p','fine',c.notice));const a=elem('a','','How DTI works · CFPB');a.href='https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/';a.target='_blank';a.rel='noopener noreferrer';d.append(a);box.append(d);
 }else if(c.type==='public-help'){box.append(elem('p','fine',c.notice));publicContactCard(box);
 }else if(c.type==='request'){
  state.topics.add(c.kind);if(c.home){const h=homes.find(x=>x.n===c.home);if(h)state.home=h}if(c.when)state.showing=c.when;const d=elem('div','data-card');d.append(elem('p','',c.notice));action(d,'Review '+c.kind.toLowerCase(),()=>widgetMode&&c.kind==='Showing request'?ask('I’d like to set up a showing'):openHandoff(c.kind));box.append(d);
 }
 }
}
// Real seller estimator, distinct from the sample IDX search and CRM preview.
let sellerLookup={stage:null,status:null,partial:'',address:'',cancel:null,known:false,facts:{},detailKey:null,systemAges:'',roofAnswered:false,acAnswered:false,upgradesAnswered:false,intent:'unknown',timeline:'',cmaDisposition:'unknown'};
function resetSellerEstimate(){state.sellerTopicPaused=null;if(sellerLookup.cancel)sellerLookup.cancel();sellerLookup={stage:null,status:null,partial:'',address:'',cancel:null,known:false,facts:{},detailKey:null,systemAges:'',roofAnswered:false,acAnswered:false,upgradesAnswered:false,intent:'unknown',timeline:'',cmaDisposition:'unknown'};}
function sellerTurn(text){q('prompt').value='';document.body.classList.add('active-chat');msg('you',text,{localOnly:true});scrollLatest();}
function polishLiveReply(text){
 const t=String(text||'');
 if(!globalThis.ACE_PRODUCTION_LIVE)return t;
 // Do not repeat pre-submission boilerplate during normal questions. Preserve
 // accurate failure/cancellation status and the explicit review/consent gate.
 if(/(?:temporarily unavailable|couldn['’]t|could not|cannot|can['’]t|failed|delivery|uncertain|not confirmed|not yet confirmed|check its status)/i.test(t))return t.replace(/Nothing (?:has been|was) sent(?: yet)?\./g,'The request was not submitted.');
 const clean=t.replace(/(?:^|\s+)Nothing (?:has been|was) sent(?: yet)?\.(?=\s|$)/g,'').trim();
 return clean||'Your request has not been submitted.';
}
function sellerReply(text,opts={}){const copy=polishLiveReply(text);say(copy,{...opts,...(copy!==text&&opts.voiceTicket?{voiceTicket:undefined}:{}),localOnly:true});if(!opts.keepEstimateVisible)scrollLatest();}
function revealEstimateResult(frame){
 requestAnimationFrame(()=>{
  const pane=q('conversation');if(!pane||!frame?.isConnected)return;
  // Give the authorized estimate priority over the following CMA invitation.
  const r=frame.getBoundingClientRect(),p=pane.getBoundingClientRect(),top=pane.scrollTop+r.top-p.top;
  const end=pane.lastElementChild?.getBoundingClientRect().bottom??r.bottom;
  const total=end-r.top+18;
  // If result and follow-up fit, show both; otherwise align the card's top,
  // rather than clipping its headline figure while jumping to the last reply.
  const target=total<=pane.clientHeight?Math.min(top-6,pane.scrollTop+end-p.bottom+12):top-6;
  pane.scrollTo({top:Math.max(0,target),behavior:'instant'});
 });
}
function sellerWaiting(flag){busy=flag;const button=q('composer').querySelector('button[type=submit]');const locked=flag&&!ownerLookupInterruptible();button.disabled=locked;button.textContent=locked?'Looking up…':'Send';}
// Server verifies signed owner QA cookie before exposing any test contact flow.
let sellerBetaQa=document.body.dataset.betaQa==='1',sellerCmaQaEnabled=sellerBetaQa||globalThis.ACE_PRODUCTION_LIVE,realRequestReady=false;
if(globalThis.ACE_PRODUCTION_LIVE)fetch('/ask-ace/full/api/request',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(r=>{realRequestReady=r?.enabled===true;}).catch(()=>{realRequestReady=false;});else fetch('/ask-ace/full/api/cma-demo',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(r=>{sellerCmaQaEnabled=r?.enabled===true;sellerBetaQa=r?.betaPreviewOnly===true;}).catch(()=>{sellerCmaQaEnabled=false;});
// Immutable client-side review plus server-signed ticket. No model or cloud TTS
// receives request fields; submit only on explicit current review approval.
let realRequestFlight=false;
async function deliverRealRequest(kind,fields){
 if(!globalThis.ACE_PRODUCTION_LIVE||!realRequestReady||realRequestFlight)return {ok:false,error:'Requests are temporarily unavailable. Nothing was sent.'};
 realRequestFlight=true;const snapshot=JSON.parse(JSON.stringify(fields));let submitStarted=false;
 try{
  const post=body=>fetch('/ask-ace/full/api/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  const review=await post({action:'review',kind,fields:snapshot});const j=await review.json();
  if(!review.ok||j.ok!==true||typeof j.reviewTicket!=='string'||typeof j.receiptId!=='string')return {ok:false,error:typeof j.error==='string'?j.error:'The request could not be reviewed. Nothing was sent.'};
  submitStarted=true;const delivery=await post({action:'submit',kind,fields:snapshot,reviewTicket:j.reviewTicket,consent:true});const result=await delivery.json();
  if(delivery.ok&&result.ok===true&&result.accepted===true&&result.kind===kind&&result.receiptId===j.receiptId){window.parent.postMessage({type:'ace-widget-live-accepted-receipt',receipt:{ok:true,accepted:true,kind,receiptId:result.receiptId,deduplicated:result.deduplicated===true}},location.origin);return {ok:true,contactRestricted:result.contactRestricted===true,followupTicket:kind==='showing'&&typeof result.followupTicket==='string'?result.followupTicket:''};}
  return {ok:false,unknown:result.deliveryState==='unknown'||delivery.status===202,error:typeof result.error==='string'?result.error:'Delivery was not confirmed.'};
 }catch{return {ok:false,unknown:submitStarted,error:submitStarted?'Delivery could not be confirmed. Please do not send another copy.':'The request could not be reviewed. Nothing was sent.'};}
 finally{realRequestFlight=false;}
}

function advanceSellerDetails(first=false){
 const next=nextSellerFact(sellerLookup.facts);
 if(!next){sellerLookup.detailKey=null;openRprLookup(sellerLookup.address);return;}
 sellerLookup.stage='details';sellerLookup.detailKey=next.key;
 sellerReply((first?'Okay, let me get a few more details. ':'')+next.question,{choices:[['Not sure',()=>ask('not sure')],['Skip details and show estimate',()=>ask('skip details and show estimate')]]});
}
// A local property context shared by listing inquiries and valuation. Keep the
// referent separate from ownership and consent. Address/facts never enter
// generic model history; switching properties never transfers a CMA draft.
let propertyMemoryTurn=0;
function propertyMemory(){return state.propertyMemory||(state.propertyMemory={records:{},focus:'',owner:'',lookupTrail:[]});}
function propertyKey(address){
 const raw=String(address||'').trim().replace(/\s+\d{5}(?:-\d{4})?$/,'').toLowerCase().replace(/\./g,'').replace(/\s+/g,' '),parts=raw.split(',').map(x=>x.trim());
 const aliases={north:'n',south:'s',east:'e',west:'w',street:'st',drive:'dr',road:'rd',avenue:'ave',lane:'ln',court:'ct',circle:'cir',place:'pl',trail:'trl',boulevard:'blvd',terrace:'ter',parkway:'pkwy',apartment:'unit',apt:'unit'};
 parts[0]=parts[0].replace(/#\s*/g,'unit ').split(' ').map(x=>aliases[x]||x).join(' ');return parts.join(', ');
}
function rememberProperty(address,kind,role){
 if(!address)return '';const m=propertyMemory(),key=propertyKey(address);if(!key)return '';
 const previous=m.records[key]||{};m.records[key]={...previous,address,kind,...(kind==='lookup'?{lookedUp:true}:{} )};m.focus=key;
 if(kind==='lookup'){m.lookupTrail=[...(m.lookupTrail||Object.entries(m.records).filter(([,r])=>r.lookedUp).map(([k])=>k)),key].slice(-100);}
 if(role==='owner')m.owner=key;return key;
}
function saveValuationMemory(){
 if(!sellerLookup.address)return;
 const m=propertyMemory(),key=propertyKey(sellerLookup.address),record=m.records[key]||{};
 const role=sellerLookup.propertyRole||(sellerLookup.intent==='considering'?'owner':'other');
 m.records[key]={...record,address:sellerLookup.address,kind:'valuation',valuation:{address:sellerLookup.address,facts:{...sellerLookup.facts},status:sellerLookup.status,improvements:sellerLookup.improvements||'',systemAges:sellerLookup.systemAges||'',roofAnswered:!!sellerLookup.roofAnswered,acAnswered:!!sellerLookup.acAnswered,upgradesAnswered:!!sellerLookup.upgradesAnswered,intent:sellerLookup.intent,timeline:sellerLookup.timeline,propertyRole:role,represented:sellerLookup.represented,cmaDisposition:sellerLookup.cmaDisposition==='saved'?'saved':'unknown'}};
 if(role==='owner')m.owner=key;
}
function restoreValuationRecord(record,role){
 // The previous contact/consent workflow is never carried into a new property.
 const saved=record.valuation;const prior=sellerLookup;
 if(prior.cancel)prior.cancel();sellerLookup={stage:null,status:null,partial:'',address:record.address,cancel:null,known:true,facts:{},detailKey:null,systemAges:'',roofAnswered:false,acAnswered:false,upgradesAnswered:false,intent:'unknown',timeline:'',cmaDisposition:'unknown',propertyRole:role,brainGoal:'seller',...(saved||{})};
 sellerLookup.propertyRole=role;propertyMemory().focus=propertyKey(record.address);
}
function rememberExplicitPropertyOwnership(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||!state.propertyMemory)return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'").replace(/^(?:(?:yeah|yes|yep|sure|okay|ok|well|actually|uh|um)[,. ]+)+/i,'');
 if(!/^(?:(?:that(?:'s| is)|this(?:'s| is)|it(?:'s| is)) (?:my|our) (?:own |current |existing )?(?:home|house|property)|(?:i|we) own (?:that|this|the) (?:home|house|property))\b/i.test(t)||/\b(?:not|wrong|different|another|instead)\b/i.test(t))return false;
 const m=state.propertyMemory,record=m.records[m.focus];if(!record?.address)return false;
 m.owner=m.focus;
 if(sellerLookup.address&&propertyKey(sellerLookup.address)===m.focus){sellerLookup.propertyRole='owner';saveValuationMemory();}
 else if(record.valuation)record.valuation.propertyRole='owner';
 return true;
}
function ownerValuationEducation(t){
 const n=String(t||'').replace(/[’‘]/g,"'");
 return /\b(?:what (?:is|are|does) (?:an? |the )?(?:appraisal|valuation|estimate|cma|market analysis)(?!\s+(?:of|for)\b)|how (?:does|do) (?:an? |the )?(?:appraisal|valuation|estimate|cma) (?:work|happen)|who (?:pays|performs|does|orders) (?:for )?(?:an? |the )?(?:appraisal|valuation|estimate)|(?:without|don't want to|do not want to) (?:sharing|giving|providing|share|give|provide)\b.{0,20}\b(?:address|contact|name|email))\b/i.test(n)&&!/\b(?:estimate|value|appraise) (?:my|our) (?:home|house|property)\b|\bwhat (?:is|would) (?:my|our|this|that) (?:home|house|property) (?:be )?worth\b/i.test(n);
}
async function routePropertyMemoryValuation(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 let m=state.propertyMemory;
 let t=String(raw||'').trim().replace(/[’‘]/g,"'"),choiceKey='';
 const pendingChoice=state.propertyReferenceChoice;state.propertyReferenceChoice=null;
 if(pendingChoice&&m){
  const simple=t.replace(/^(?:(?:yeah|yes|okay|ok|no|actually)[,. ]+)+/i,'').trim();
  if(/^(?:the )?(?:one|home|property|listing|house) (?:on (?:the )?screen|i (?:clicked|selected|opened|tapped))[.!? ]*$/i.test(simple)||/^(?:this one|on the screen)[.!? ]*$/i.test(simple)){
   const snapshot=state,turn=propertyMemoryTurn;sellerWaiting(true);const selected=await readSelectedPropertyReference();sellerWaiting(false);
   if(state!==snapshot||propertyMemoryTurn!==turn)return true;
   if(!selected||propertyKey(selected)!==pendingChoice.screen){sellerTurn(raw);sellerReply('Which property would you like me to check? Open the home or tell me its address.');return true;}
   choiceKey=rememberProperty(selected,'listing');
  }else if(/^(?:the )?(?:address|home|house|property|one) (?:i|we) (?:gave you|asked (?:you )?(?:about|to check)|looked up|checked)(?: earlier| before)?[.!? ]*$/i.test(simple))choiceKey=pendingChoice.lookup;
  if(choiceKey)t='What is that home worth?';
 }
 const value=/\b(?:value|worth|valuation|estimate|apprais(?:al|e)|how much (?:would|could|can).{0,25}sell for)\b/i.test(t);
 const otherTopic=/\b(?:mortgage|payment|interest rate|loan|insurance|taxes|closing costs|net proceeds|CMA|market analysis|comparables|roof|pool|repair|upgrade|contract|appraisal process|no (?:estimate|valuation)|don't want|do not want|not interested|never mind|hold off|cancel)\b/i.test(t);
 if(otherTopic||ownerValuationEducation(t))return false;
 const explicitAddress=parseSellerAddress(t)||azAddressCandidate(t);
 if((partialSellerAddress(t)||publicPrivateInput(t))&&!explicitAddress)return false;
 const own=/\b(?:my|our) (?:current |own |existing )?(?:home|house|property)\b/i.test(t);
 const ref=/\b(?:that|this|the) (?:home|house|property|one|address|place|listing)\b|\b(?:of|for|on) (?:it|that|this)\b|\b(?:it (?:worth|valued)|what(?:'s| is| would) it|its value)\b|\b(?:we|i) (?:just )?(?:looked up|checked|asked about)\b/i.test(t);
 const recall=/\b(?:just|already|before|earlier|previously)\b.{0,45}\b(?:gave|given|told|said|provided|entered)\b|\b(?:gave|told|provided|said)\b.{0,30}\b(?:earlier|before|already)\b/i.test(t);
 const valueIntent=value&&/\b(?:what|how much|want|need|like|know|tell|show|give|get|estimate|appraise|go back|return|resume)\b/i.test(t);
 // If a visitor clicked a listing but never spoke its address, resolve only
 // the currently selected, licensed, visible property, never a result grid.
 const ordinal=/\b(?:first|second|third|last) (?:home|house|property|one|listing) (?:we|i) (?:checked|looked up|asked about)\b/i.test(t);
 const focusRecord=m?.records[m.focus];
 const screenReference=/\b(?:this|selected|displayed) (?:home|house|property|one|listing)\b|\b(?:on (?:the )?screen|the one I (?:opened|clicked|selected|tapped))\b/i.test(t);
 // A deliberate click can supersede an earlier typed lookup. The old grid
 // detail may remain visible on a failed lookup, so compare against the
 // selection at the time of that lookup instead of blindly using its address.
 if(!choiceKey&&!own&&!explicitAddress&&!ordinal&&valueIntent&&ref&&state.idxPrepared&&(!m?.focus||focusRecord?.kind==='listing'||focusRecord?.lookedUp||screenReference)){
  const turn=propertyMemoryTurn,snapshot=state;sellerWaiting(true);const address=await readSelectedPropertyReference();sellerWaiting(false);
  if(state!==snapshot||propertyMemoryTurn!==turn)return true;
  if(address){
   const selectedKey=propertyKey(address),focusKey=m?.focus||'',previousSelection=focusRecord?.selectionAtLookup||'';
   const newSelection=focusRecord?.lookedUp&&selectedKey!==focusKey&&selectedKey!==previousSelection;
   if(!focusKey||focusRecord?.kind==='listing'||newSelection){rememberProperty(address,'listing');m=state.propertyMemory;}
   else if(screenReference&&selectedKey!==focusKey){state.propertyReferenceChoice={screen:selectedKey,lookup:focusKey};sellerTurn(raw);sellerReply('Do you mean the property on the screen or the address you just asked me to check?');return true;}
  }
  else if(!m?.focus){sellerTurn(raw);sellerReply('Which property would you like me to check? Open the home or tell me its address.');return true;}
 }
 if(!m)return false;
 if(own&&valueIntent&&!m.owner&&m.focus&&m.records[m.focus]&&sellerLookup.propertyRole==='other'){
  sellerTurn(raw);const record=m.records[m.focus];state.ownershipClarify=record.address;sellerReply('Do you mean the property we just discussed, or your own home at a different address?');return true;
 }
 let key=choiceKey;
 if(choiceKey){/* The preceding explicit choice already resolved the address. */}
 else if(explicitAddress&&valueIntent){const k=propertyKey(explicitAddress);if(m.records[k])key=k;else return false;}
 else if(valueIntent&&ordinal){
  const n=t.match(/\b(first|second|third|last)\b/i)?.[1]?.toLowerCase(),list=m.lookupTrail||Object.entries(m.records).filter(([,r])=>r.lookedUp).map(([k])=>k);key=n==='last'?list.at(-1):list[{first:0,second:1,third:2}[n]]||'';
  if(!key){sellerTurn(raw);sellerReply('Which property did you mean?');return true;}
 }
 else if(own&&valueIntent&&m.owner)key=m.owner;
 else if(!own&&valueIntent&&(ref||/^(?:(?:okay|ok|yeah|well)[,. ]+)?(?:what(?:'s| is| would be)|how much is) (?:the )?value[?.! ]*$/i.test(t)))key=m.focus;
 else if(recall&&sellerLookup.stage==='address'&&!sellerLookup.address&&!own)key=m.focus;
 if(!key||!m.records[key])return false;
 const record=m.records[key],role=key===m.owner?'owner':'other';
 if(record.lookupState==='ambiguous'){
  // No unqualified condo/duplicate address may enter the estimate tool.
  // Keep the prior owner's record and require the exact unit/address instead.
  saveValuationMemory();restoreValuationRecord(record,role);sellerLookup.address='';sellerLookup.facts={};sellerLookup.stage='address';sellerLookup.partial='';resetOwnerShowing();sellerLookup.cma=null;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
  sellerTurn(raw);sellerReply('I found more than one listing at that address. What is the full street address, including the unit number?');return true;
 }
 // Normal owner resumption in the existing state machine keeps its validated
 // current fields. Only switch when this is a different property or a lookup.
 if(sellerLookup.address&&propertyKey(sellerLookup.address)===key&&record.kind!=='lookup'&&!['address','addressConfirm',null].includes(sellerLookup.stage))return false;
 if(sellerLookup.address&&propertyKey(sellerLookup.address)===key&&role==='owner'&&record.kind==='valuation'&&!explicitAddress)return false;
 saveValuationMemory();const current=m.records[key];restoreValuationRecord(current,role);resetOwnerShowing();if(state.paymentPlan)state.paymentPlan.active=false;state.idxPendingSearch=null;spokenBudgetDraft=null;spokenBudgetRetry=false;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
 sellerTurn(raw);rememberProperty(current.address,'valuation',role);
 if(sellerLookup.status==='success'){sellerReply('Your automated estimate for that property is already shown in the conversation.');return true;}
 const next=nextSellerFact(sellerLookup.facts);
 if(next){sellerLookup.stage='details';sellerLookup.detailKey=next.key;sellerReply('I’ll use the address you already gave me. '+next.question);return true;}
 openRprLookup(sellerLookup.address);return true;
}
function startSellerEstimate(address,raw){
 // A ZIP supplied after a failed lookup belongs to the same property; a different street resets the profile.
 const same=sellerLookup.address&&sellerLookup.address.replace(/\s+\d{5}(?:-\d{4})?$/,'').toLowerCase()===address.replace(/\s+\d{5}(?:-\d{4})?$/,'').toLowerCase();
 if(!same&&sellerLookup.address){sellerLookup.facts={};sellerLookup.improvements='';sellerLookup.systemAges='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;sellerLookup.cma=null;sellerLookup.agentReview=null;sellerLookup.cmaDisposition='unknown';}
 sellerLookup.address=address;sellerLookup.pausedAddressCandidate='';sellerLookup.partial='';sellerLookup.facts=collectSellerFacts(raw,sellerLookup.facts||{});
 if(unifiedMode&&sellerCmaQaEnabled){rememberProperty(address,'valuation',sellerLookup.propertyRole|| (sellerLookup.intent==='considering'?'owner':'other'));saveValuationMemory();}
 advanceSellerDetails(true);
}
function handleSellerDetailTurn(t){
 if(sellerLookup.stage!=='details')return false;
 if(/^(?:skip (?:the )?(?:details|questions|all)(?: and (?:show|give)(?: me)? (?:the )?estimate)?|just (?:give|show)(?: me)? (?:the |an )?estimate|estimate now)[.! ]*$/i.test(t)){
  sellerTurn(t);for(const key of SELLER_FACT_KEYS)if(!sellerLookup.facts[key])sellerLookup.facts[key]='Unknown';advanceSellerDetails();return true;
 }
 const address=parseSellerAddress(t);
 if(address){sellerTurn(t);if(unifiedMode&&sellerCmaQaEnabled&&address.toLowerCase()!==String(sellerLookup.address||'').toLowerCase()){confirmAzAddress(address);return true;}startSellerEstimate(address,t);return true;}
 if(/^(?:cancel|stop|never mind|nevermind|forget it|not now|let.s talk about buying)[.! ]*$/i.test(t)){
  sellerTurn(t);resetSellerEstimate();sellerReply('No problem. What else can I help you with?');return true;
 }
 const old=sellerLookup.facts;const next=collectSellerFacts(t,old,sellerLookup.detailKey);
 const method=sellerCmaMethodReply(t,true);
 if(method&&JSON.stringify(old)===JSON.stringify(next)){
  sellerTurn(t);sellerReply(method.replace(/Would you like us to prepare a free market analysis\?$/, '').trim());advanceSellerDetails();return true;
 }
 sellerTurn(t);sellerLookup.facts=next;advanceSellerDetails();return true;
}
function openRprLookup(address){
 if(globalThis.ACE_PRODUCTION_LIVE&&widgetMode)window.parent.postMessage({type:'ace-widget-measurement',event:'estimate_started'},location.origin);
 if(sellerLookup.cancel)sellerLookup.cancel();
 if(sellerLookup.address!==address){sellerLookup.improvements='';sellerLookup.cma=null;}
 sellerLookup.address=address;sellerLookup.stage='lookup';sellerLookup.status=null;sellerLookup.partial='';
 const requestId=crypto.randomUUID();const started=Date.now();let frame=null,loadingLabel=null,settled=false,timer=null,revealTimer=null,resultReceived=false;
 sellerWaiting(true);
 sellerReply('Okay, let me work up a quick estimate.',{render:box=>{
   const wrap=elem('div','data-card rpr-card');box.classList.add('rpr-result-bubble');wrap.append(elem('p','fine',address));frame=elem('iframe','rpr-estimate-frame');frame.title='Live RPR automated home valuation';frame.style.cssText='display:block;width:100%;height:0;border:0;border-radius:10px;background:white;visibility:hidden';loadingLabel=elem('p','fine','Working on your estimate…');loadingLabel.setAttribute('role','status');wrap.append(loadingLabel);frame.referrerPolicy='strict-origin-when-cross-origin';wrap.append(frame);box.append(wrap);frame.src=RPR_ORIGIN+'/ace-valuation-bridge';
 }});
 const cleanup=()=>{clearTimeout(timer);clearTimeout(revealTimer);window.removeEventListener('message',handle);sellerLookup.cancel=null;};
 const finish=status=>{if(settled||resultReceived)return;resultReceived=true;
  clearTimeout(timer);const reveal=()=>{if(settled)return;settled=true;cleanup();if(loadingLabel)loadingLabel.remove();if(frame){frame.style.height='295px';frame.style.visibility='visible';}sellerWaiting(false);sellerLookup.status=status;
  if(status!=='success'&&!/\b\d{5}(?:-\d{4})?$/.test(address)&&status!=='timeout'){
   sellerLookup.partial=address;sellerLookup.stage='address';sellerReply('What is the ZIP code for that address?');return;
  }
  const represented=state.activeListingAdvice?.active===true;
  sellerLookup.stage=(status==='success'||status==='no_estimate')?(represented?null:'cmaOffer'):'retry';
  if(represented&&(status==='success'||status==='no_estimate')){sellerLookup.cmaDisposition='held';sellerReply(status==='success'?'Here’s your automated estimate. It’s a starting point; discuss it with your listing agent.':'No automated estimate was returned. Your listing agent can help you review comparable sales.',{keepEstimateVisible:status==='success'});if(status==='success')revealEstimateResult(frame);return;}
  const statusReply=sellerCmaQaEnabled?sellerStatusReply(status):status==='success'?'Here’s your free estimate. Would you like to prepare your property details for a more accurate market analysis?':status==='no_estimate'?'An automated estimate isn’t available. Would you like to prepare your property details for an agent’s market analysis?':sellerStatusReply(status);
  sellerReply(statusReply,{keepEstimateVisible:status==='success',choices:status==='success'?[]:status==='no_estimate'?[]:[['Try another address',()=>{sellerLookup.stage='address';sellerLookup.partial='';sellerReply('What is the full street address, city, state and ZIP code?');}]]});
  if(status==='success')revealEstimateResult(frame);
  };
  const remaining=sellerEstimateRevealDelay(started,Date.now());if(remaining>0)revealTimer=setTimeout(reveal,remaining);else reveal();
 };
 function handle(e){if(e.origin!==RPR_ORIGIN||e.source!==frame?.contentWindow)return;
  if(e.data?.type==='ace-rpr-ready'){frame.contentWindow.postMessage({type:'ace-rpr-request',requestId,address},RPR_ORIGIN);return;}
  if(e.data?.type==='ace-rpr-result'&&e.data.requestId===requestId&&['success','not_found','no_estimate','timeout','unavailable'].includes(e.data.status))finish(e.data.status);
 }
 window.addEventListener('message',handle);timer=setTimeout(()=>finish('timeout'),65000);
 sellerLookup.cancel=()=>{settled=true;cleanup();if(loadingLabel)loadingLabel.textContent='Estimate paused.';if(frame){frame.style.height='0';frame.style.visibility='hidden';frame.remove?.();}sellerWaiting(false);};
}
function wantsCmaRequest(t){
 if(/\b(?:don.t|do not|rather not|no need|not interested|not ready)\b.{0,35}\b(?:cma|market analysis)\b/i.test(t)||sellerCmaOfferDecision(t)==='decline'||/\b(?:want to know what|want to know how|what is|what does|tell me about|how do you)\b/i.test(t)&&!/\b(?:prepare|send|create|make|request)\b/i.test(t))return false;
 return /\b(?:cma|comps|comparables|comparable sales|market analysis|comp request)\b/i.test(t)&&/\b(?:want|need|please|request|prepare|make|send|get|do|provide|would like|like you|can you|could you)\b/i.test(t)&&!/^\s*(?:what (?:is|are)|how (?:do|does)|why)\b/i.test(t);
}
function ensureCmaDraft(){
 if(!sellerLookup.cma)sellerLookup.cma={requestId:crypto.randomUUID(),name:'',email:''};
 return sellerLookup.cma;
}
function storeCmaContact(contact){
 if(!sellerCmaQaEnabled||(!contact.email&&!contact.name))return;
 const d=ensureCmaDraft();
 if(contact.email&&globalThis.ACE_PRODUCTION_LIVE){d.email=agentContactEmail(contact.email);d.sampleSubstituted=false;}else if(contact.email){const safe=String(contact.email).toLowerCase()==='nigeltest@example.invalid';d.email=safe?'nigeltest@example.invalid':'';d.sampleSubstituted=!safe;}
 if(contact.name&&!/@|\d{5}/.test(contact.name))d.name=contact.name.slice(0,100);
}
function askCmaSystems(){
 sellerLookup.stage='cmaSystems';
 const p=sellerLookup;
 if(unifiedMode&&sellerCmaQaEnabled&&p.roofAnswered&&p.acAnswered){
  if(p.upgradesAnswered){askCmaName('Thanks, I’ve noted those details. ');return;}
  askCmaUpgrades('I’ve got the roof and AC. ');return;
 }
 const question=p.roofAnswered&&!p.acAnswered?'I’ve got the roof. How old is the AC, if you know?':p.acAnswered&&!p.roofAnswered?'I’ve got the AC. How old is the roof, if you know?':unifiedMode&&sellerCmaQaEnabled&&p.upgradesAnswered?'How old are the roof and AC, if you know?':'Great. To make it more useful, how old are the roof and AC, if you know, and have you made any major upgrades? Take your time.';
 sellerReply(question,{choices:[['Not sure',()=>ask('not sure')]]});
}
function askCmaUpgrades(prefix=''){
 sellerLookup.stage='cmaUpgrades';
 const wantEmail=sellerCmaQaEnabled&&!sellerLookup.cma?.email;
 sellerReply(prefix+(wantEmail?'Any other major upgrades, and what email should we use for the analysis?':'Have you made any other major improvements or upgrades?'),{choices:[['No',()=>ask('no')],['Not sure',()=>ask('not sure')]]});
}
function askCmaTimelineOrName(prefix=''){
 // Timing was asked at the seller introduction; CMA delivery does not require it.
 askCmaName(prefix);
}
function requestCmaName(prefix=''){
 const d=ensureCmaDraft();if(d.name){showCmaReview();return;}
 sellerLookup.stage='cmaName';sellerReply(prefix+(d.sampleSubstituted?'For this private demo, I’ll use a sample email instead. ':'')+(globalThis.ACE_PRODUCTION_LIVE?'And what name should I put on the request?':'And what fictional test name should I put on the request?'));
}
function showPublicCmaHandoff(prefix=''){
 const p=sellerLookup;p.stage=null;p.cma=null;p.agentReview=null;p.cmaDisposition='held';
 sellerReply(prefix+'Your property details are ready here. A detailed CMA requires an agent to review the comparable sales and condition. If you want ADT to prepare one, contact us when you’re ready. Nothing has been sent or requested from this chat.',{render:box=>{
  const card=elem('div','data-card');card.append(elem('strong','','Your CMA preparation summary'),elem('p','fine','Property: '+p.address),elem('p','fine','Property details: '+(sellerFactsSummary(p.facts)||'Not provided')),elem('p','fine','Selling plans: '+(p.timeline||'Not provided')),elem('p','fine','Roof and AC: '+(p.systemAges||'Not provided')),elem('p','fine','Improvements: '+(p.improvements||'Not provided')),elem('p','fine','Local summary only. This is not a market analysis, and no information was sent to ADT.'));box.append(card);publicContactCard(box,'cma');
 }});
}
function askCmaName(prefix=''){
 if(!sellerCmaQaEnabled){showPublicCmaHandoff(prefix);return;}
 const d=ensureCmaDraft();
 if(d.email){requestCmaName(prefix);return;}
 sellerLookup.stage='cmaEmail';
 if(globalThis.ACE_PRODUCTION_LIVE){sellerReply(prefix+'What email address should we use for your market analysis?');return;}
 sellerReply(prefix+'For this owner test, use the reserved QA email address. What test email should I use?',{render:box=>box.append(elem('p','fine','Owner QA only: use nigeltest@example.invalid. No real customer is contacted.')),choices:[['Use sample email',()=>{sellerLookup.cma.email='nigeltest@example.invalid';requestCmaName();}]]});
}
function showCmaReview(){
 if(globalThis.ACE_PRODUCTION_LIVE){const d=sellerLookup.cma;if(!d)return;reviewConversation(d);if(widgetMode)window.parent.postMessage({type:'ace-widget-measurement',event:'request_reviewed'},location.origin);d.stage='review';sellerLookup.stage='cmaReview';state.cmaConsentPaused=false;const revision=d.reviewRevision=(d.reviewRevision||0)+1,current=()=>sellerLookup.stage==='cmaReview'&&sellerLookup.cma===d&&d.reviewRevision===revision&&!state.cmaConsentPaused;sellerReply('Your market analysis request is ready. Please review your details. Our conversation will be shared if you leave that option checked. Should I send the request to ADT Realty?',{render:box=>{const card=elem('div','data-card');card.append(elem('strong','','Free CMA request · review'),elem('p','fine','Name: '+d.name),elem('p','fine','Email: '+d.email),elem('p','fine','Property: '+sellerLookup.address),elem('p','fine','Details: '+(sellerFactsSummary(sellerLookup.facts)||'Not provided')),elem('p','fine','Roof and AC: '+(sellerLookup.systemAges||'Not provided')),elem('p','fine','Upgrades: '+(sellerLookup.improvements||'Not provided')),elem('p','fine','By submitting, you permit ADT Realty to email you about this analysis. No unrelated marketing consent. An agent-reviewed report has not yet been prepared.'));const buttons=elem('div','actions');action(buttons,'Submit CMA request',()=>{if(current())submitCmaDemo();});action(buttons,'Cancel',()=>{if(current()){sellerLookup.stage=null;sellerLookup.cma=null;sellerReply('Cancelled. Nothing was sent.');}});conversationReviewCard(card,d);card.append(buttons);box.append(card);}});return;}
 if(sellerLookup.cma?.reconcileOnly){const previous=sellerLookup.cma; sellerLookup.cma={...previous,requestId:crypto.randomUUID(),reconcileOnly:false};sellerReply('The earlier request was not confirmed. I’ll review these corrected details as a new request instead.');}
 sellerLookup.stage='cmaReview';state.cmaConsentPaused=false;const d=sellerLookup.cma;const revision=d.reviewRevision=(d.reviewRevision||0)+1;const current=()=>sellerLookup.stage==='cmaReview'&&sellerLookup.cma===d&&d.reviewRevision===revision&&!state.cmaConsentPaused;
 sellerReply('Thanks. I have what I need for the market analysis. Are the name and details shown here correct?',{render:box=>{
  const card=elem('div','data-card');card.append(elem('strong','','Free CMA request · test only'),elem('p','fine','Name: '+d.name),elem('p','fine','Test email: '+d.email),elem('p','fine','Property: '+sellerLookup.address),elem('p','fine','RPR: '+(sellerLookup.status==='success'?'Automated estimate displayed; agent review required.':'No confirmed estimate.')),elem('p','fine','Property details: '+(sellerFactsSummary(sellerLookup.facts)||'Not provided')),elem('p','fine','Selling plans: '+(sellerLookup.intent==='considering'?('Considering selling'+(sellerLookup.timeline?' · '+sellerLookup.timeline:'')):sellerLookup.intent==='curious'?'Curious about value; not currently planning to sell':'Not provided')),elem('p','fine','Roof and AC: '+(sellerLookup.systemAges||'Not provided')),elem('p','fine','Improvements: '+(sellerLookup.improvements||'Not provided')),elem('p','fine',(d.email==='nigeltest@example.invalid'?'Private demo: the test request is recorded; report delivery is not confirmed.':'Private demo: this sample address does not receive a report.')));
  const buttons=elem('div','actions');action(buttons,'Yes, submit test CMA request',()=>{if(current())submitCmaDemo();});action(buttons,'Cancel',()=>{if(!current())return;if(busy){sellerReply('The request is still processing. I can check its status when it finishes.');return;}const unknown=d.reconcileOnly===true;sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';sellerReply(unknown?'I won’t retry it. The earlier request status is not confirmed.':'Cancelled. Nothing was sent.');});card.append(buttons);box.append(card);
 }});
}
// A specific follow-up opt-in, separate from the report request itself.
async function routeCmaAgentReview(t){
 const d=sellerLookup.agentReview;
 if(!d||sellerLookup.stage||!sellerCmaQaEnabled)return false;
 if(!['offered','uncertain'].includes(d.status)){if(!['declined','closed'].includes(d.status)||!explicitCmaAgentReviewIntent(t))return false;d.status='offered';}
 const choice=cmaAgentReviewDecision(t,d.status);
 if(choice==='other'){if(d.status==='offered')d.status='closed';return false;}
 sellerTurn(t);
 if(choice==='decline'){const uncertain=d.status==='uncertain';d.status=uncertain?'withdrawn_uncertain':'declined';sellerReply(uncertain?'No problem. I won’t retry that request. Do you have any other questions?':'No problem. Do you have any other questions?');return true;}
 if(choice==='thanks'){d.status='closed';sellerReply("You're welcome!");return true;}
 if(d.email!=='nigeltest@example.invalid'){d.status='previewed';sellerReply('I’ve noted that you would like an agent to review the CMA with you. This sample contact will not receive follow-up.');return true;}
 if(!d.requestId)d.requestId=crypto.randomUUID();
 d.status='submitting';sellerWaiting(true);
 try{
  const response=await fetch('/ask-ace/full/api/cma-demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({demo:true,consent:true,agentReview:true,parentRequestId:d.parentRequestId,requestId:d.requestId,name:d.name,email:d.email,address:d.address,status:'not_checked',reconcileOnly:choice==='reconcile'})});
  const result=await response.json();
  if(sellerLookup.agentReview!==d)return true;
  if(!response.ok||result.ok!==true||result.demo!==true||result.requestId!==d.requestId||result.agentReview!==true||result.queued!==true)throw Error('not confirmed');
  d.status='saved';sellerReply('Got it. I’ve noted that you’d like an agent to go over the market analysis with you. Do you have any other questions?');
 }catch{if(sellerLookup.agentReview===d){d.status='uncertain';sellerReply('I couldn’t confirm the agent review request. Would you like me to check its status?');}}
 finally{sellerWaiting(false);}
 return true;
}

async function submitCmaDemo(){
 if(busy||sellerLookup.stage!=='cmaReview'||!sellerLookup.cma||state.cmaConsentPaused)return;
 if(globalThis.ACE_PRODUCTION_LIVE){const d=sellerLookup.cma;if(d.submissionUnknown)return;const fields={name:d.name,email:d.email,contact:'email',representation:sellerLookup.represented===true?'represented':sellerLookup.represented===false?'unrepresented':'unsure',address:sellerLookup.address,details:(sellerFactsSummary(sellerLookup.facts)||'').slice(0,600),improvements:sellerIntakeNotes(sellerLookup.facts,sellerLookup.improvements,sellerLookup.systemAges,sellerLookup).slice(0,600),timeline:(sellerLookup.timeline||'').slice(0,100),...reviewedConversationFields(d)};sellerWaiting(true);try{const r=await deliverRealRequest('cma',fields);if(sellerLookup.cma!==d)return;if(r.ok){sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='saved';sellerReply(r.contactRestricted?'ADT Realty has received your market analysis request. Existing contact preferences may prevent email delivery. Contact ADT Realty directly if needed.':'Thank you. ADT Realty has received your market analysis request. We’ll prepare an agent-reviewed report and email it when it’s ready. If you’d like a live agent to go over the numbers, simply reply to that email. There’s no obligation.');}else if(r.unknown){d.submissionUnknown=true;sellerReply('I couldn’t confirm delivery. Please don’t submit another copy.');}else sellerReply(r.error);}finally{sellerWaiting(false);}return;}
 if(sellerBetaQa){sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='held';sellerLookup.agentReview=null;sellerReply('Your beta market analysis request is previewed. Nothing was submitted or emailed. Thanks for testing.');return;}
 if(!sellerCmaQaEnabled){showPublicCmaHandoff();return;}
 if(sellerLookup.cma.email!=='nigeltest@example.invalid'){askCmaName('Please use the reserved owner QA email. ');return;}
 const d=sellerLookup.cma;const requestId=d.requestId,body={demo:true,consent:true,reconcileOnly:d.reconcileOnly===true,requestId,name:d.name,email:d.email,address:sellerLookup.address,improvements:sellerIntakeNotes(sellerLookup.facts,sellerLookup.improvements,sellerLookup.systemAges,sellerLookup),status:sellerLookup.status||'not_checked'};
 sellerWaiting(true);sellerReply('One moment.');
 try{
  const r=await fetch('/ask-ace/full/api/cma-demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json();
  if(sellerLookup.cma?.requestId!==requestId)return;
  if(r.status===409&&j.demo===true&&j.errorCode==='QA_EMAIL_USED'&&j.requestId===requestId){
   sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='used';
   sellerReply('That test email has already been used. Your existing request is unchanged, and no new email was sent.');return;
  }
  if(!r.ok||j.ok!==true||j.demo!==true||j.requestId!==requestId)throw Error('not confirmed');
  if(j.previewOnly===true){sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='held';sellerLookup.agentReview=null;sellerReply('Your owner-only test CMA request has been previewed. Nothing was submitted or emailed. You can keep testing or ask another question.');return;}
  if(j.queued!==true)throw Error('not confirmed');
  sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='saved';sellerLookup.agentReview={status:'offered',parentRequestId:requestId,name:d.name,email:d.email,address:body.address};sellerLookup.cmaAutoDelivery=false;sellerLookup.cmaReservedTest=true;
  sellerReply('Thank you. Your test market analysis request is recorded. An agent hasn’t physically viewed the home, and email delivery hasn’t been confirmed. Would you like an agent to go over the CMA with you?');
 }catch{if(sellerLookup.cma?.requestId===requestId){sellerLookup.stage='cmaReview';if(d.email==='nigeltest@example.invalid')d.reconcileOnly=true;sellerReply('I couldn’t confirm the test request. Would you like me to check its status?',{choices:[['Check request status',()=>{if(sellerLookup.stage==='cmaReview'&&sellerLookup.cma===d&&sellerLookup.cma.requestId===requestId&&d.reconcileOnly)submitCmaDemo();}]]});}}
 finally{sellerWaiting(false);}
}
// Owner-only CMA address readback; preserve both versions if speech changes a
// street number. Never use an unconfirmed candidate in the request payload.
function confirmOwnerCmaAddress(candidate,prior=''){
 const p=sellerLookup;p.pendingAddress=candidate;p.partial=candidate;p.stage='cmaAddress';
 const mismatch=prior&&prior.toLowerCase()!==candidate.toLowerCase();
 sellerReply(mismatch?'I heard two different addresses: '+prior+' and '+candidate+'. Which is correct? Please repeat the correct address.':'I have '+candidate+'. Is that correct?',{privateAddress:true,spokenFallback:mismatch?'I heard two different addresses. Please confirm the correct one shown in chat.':'I have the full address shown in chat. Is it correct?',choices:mismatch?[]:[['Yes',()=>ask('yes')],['Correct address',()=>ask('no')]]});
 p.cmaAddressConflict=mismatch===true?prior:'';
}
function ownerCmaAddressTurn(t){
 const p=sellerLookup,prior=p.pendingAddress||'',fresh=parseSellerAddress(t)||azAddressCandidate(t);
 if(prior&&/^(?:yes(?:,? (?:that.s right|correct))?|yeah|yep|sure|correct|right|that.s (?:right|correct)|ok(?:ay)?)[.! ]*$/i.test(t)){
  if(p.cmaAddressConflict){sellerReply('Please repeat the correct street number and address so I don’t use the wrong property.');return true;}
  const hadAddress=Boolean(p.address),same=String(p.address||'').toLowerCase()===prior.toLowerCase();
  p.address=prior;p.pendingAddress='';p.partial='';p.cmaAddressConflict='';
  if(!same)p.status='not_checked';
  if(hadAddress&&!same){p.facts={};p.improvements='';p.systemAges='';p.roofAnswered=false;p.acAnswered=false;p.upgradesAnswered=false;}
  askCmaSystems();return true;
 }
 if(prior&&/^(?:no|nope|wrong|not correct)[.! ]*$/i.test(t)){p.cmaAddressConflict='';sellerReply('Which street number, city and state should I use? Please repeat the correct address.');return true;}
 const combined=!fresh&&p.partial&&looksLikeAddressContinuation(t)?parseSellerAddress(p.partial+' '+cleanSellerAddress(t))||azAddressCandidate(p.partial+' '+cleanSellerAddress(t)):null;
 const next=fresh||combined;
 if(next){const same=prior&&next.toLowerCase()===prior.toLowerCase();const other=prior&&next.toLowerCase()===String(p.cmaAddressConflict||'').toLowerCase();if(same||other){p.cmaAddressConflict='';confirmOwnerCmaAddress(next);return true;}confirmOwnerCmaAddress(next,prior);return true;}
 const part=partialSellerAddress(t);if(part)p.partial=part;
 sellerReply(p.partial?missingSellerAddressPrompt(p.partial):'What is the property’s street address, city and state?');return true;
}
function ownerCmaNameCorrection(t,previous){
 const raw=String(t).trim().replace(/[’‘]/g,"'");
 const m=raw.match(/^(?:no[, ]+|actually[, ]+)?([\p{L}][\p{L}' .-]{0,80}?)\s+(?:not|instead of)\s+([\p{L}][\p{L}' .-]{0,80})[.! ]*$/iu);
 if(!m||!previous||!m[2].replace(/[.! ]+$/,'').toLowerCase().split(/\s+/).some(w=>String(previous).toLowerCase().split(/\s+/).includes(w)))return '';
 return m[1].trim();
}
function handleCmaTurn(t){
 const stage=sellerLookup.stage;
 if(/^cma/.test(stage||'')){sellerLookup.contactPreference=sellerContactPreference(t,sellerLookup.contactPreference||'');}
 if(/^cma/.test(stage||'')&&(cmaReportWithdrawal(t)||/\b(?:do not|don.t|rather not|no)\b.{0,36}\b(?:contact me|any contact|follow.up)\b/i.test(t)||/\b(?:do not|don.t|never mind|cancel|stop)\b.{0,32}\b(?:send|email|report|cma)\b/i.test(t)||/^(?:cancel|never mind|stop)[.! ]*$/i.test(t))){sellerTurn(t);const unknown=sellerLookup.cma?.reconcileOnly===true;if(busy){sellerReply('The request is still processing. I can check its status when it finishes.');return true;}sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';sellerReply(unknown?'I won’t retry it. The earlier request status is not confirmed.':'No problem. Nothing was sent.');return true;}
 if(unifiedMode&&sellerCmaQaEnabled&&['cmaSystems','cmaUpgrades','cmaTimeline','cmaName','cmaEmail','cmaReview'].includes(stage)){
  const changed=parseSellerAddress(t)||azAddressCandidate(t);
  if(changed&&changed.toLowerCase()!==String(sellerLookup.address||'').toLowerCase()){sellerTurn(t);confirmOwnerCmaAddress(changed,sellerLookup.address||'');return true;}
 }
 if(stage==='cmaSystems'||stage==='cmaUpgrades'){
  const method=sellerCmaMethodReply(t,true);
  if(method){sellerTurn(t);sellerReply(method.replace(/Would you like us to prepare a free market analysis\?$/,'').trim());if(stage==='cmaSystems')askCmaSystems();else askCmaUpgrades();return true;}
  sellerTurn(t);
  const {next,contact}=cmaConditionFacts(t,sellerLookup);
  Object.assign(sellerLookup,next);storeCmaContact(contact);
  if(stage==='cmaSystems'){
   if(!sellerLookup.roofAnswered||!sellerLookup.acAnswered){if(/\b(?:already|just) asked\b/i.test(t)){sellerReply('Sorry about that. '+(sellerLookup.roofAnswered?'I have the roof; I’m missing the AC age.':sellerLookup.acAnswered?'I have the AC; I’m missing the roof age.':'I haven’t captured the system ages yet. Can you tell me the ages, or say not sure?'));return true;}askCmaSystems();return true;}
   if(!sellerLookup.upgradesAnswered){askCmaUpgrades('I’ve got the roof and AC. ');return true;}
   askCmaTimelineOrName('Thanks, I’ve noted those details. ');return true;
  }
  if(!sellerLookup.upgradesAnswered){sellerReply('What improvements have you made?');return true;}
  askCmaTimelineOrName('Thanks, I’ve noted that. ');return true;
 }
 if(stage==='cmaTimeline'){
  sellerTurn(t);if(sellerLookup.intent!=='curious'){sellerLookup.timeline=extractSellerTimeline(t)||(/^(?:not sure|don.t know|not yet|skip|no)[.! ]*$/i.test(t)?'Not decided':t.slice(0,120));}
  askCmaName();return true;
 }
 if(stage==='cmaAddress'){
  if(unifiedMode&&sellerCmaQaEnabled){sellerTurn(t);return ownerCmaAddressTurn(t);}
  sellerTurn(t);const resolved=parseSellerAddress(t)||parseSellerAddress((sellerLookup.partial||'')+' '+cleanSellerAddress(t));
  if(resolved){sellerLookup.address=resolved;sellerLookup.partial='';sellerLookup.status='not_checked';sellerLookup.facts=collectSellerFacts(t,{});sellerLookup.improvements='';sellerLookup.systemAges='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;askCmaSystems();}
  else{sellerLookup.partial=partialSellerAddress(t)||sellerLookup.partial||'';sellerReply('What is the full property street, city and state?');}
  return true;
 }
 if(['cmaName','cmaEmail','cmaReview'].includes(stage)){
  const address=parseSellerAddress(t);
  if(address&&address.toLowerCase()!==String(sellerLookup.address||'').toLowerCase()&&/\b(?:actually|address|different property|instead|correction|wrong)\b/i.test(t)){
   sellerTurn(t);sellerLookup.cma=null;sellerLookup.agentReview=null;sellerLookup.facts={};sellerLookup.systemAges='';sellerLookup.improvements='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;sellerLookup.cmaDisposition='unknown';startSellerEstimate(address,t);return true;
  }
 }
 if(stage==='cmaName'){
  sellerTurn(t);
  if(/\b(?:not selling|just curious|not ready to sell)\b/i.test(t)){sellerLookup.intent='curious';sellerLookup.timeline='';sellerReply('You don’t have to be selling to request a report. What name should I use for the request?');return true;}
  if(/[?]$/.test(t)||/^(?:why|what|how|do i|can i|will|is it)\b/i.test(t)){sellerReply('The name helps label the requested market analysis. You can use a sample name in this preview or leave the request unfinished.');return true;}
  if(/\b(?:prefer not|rather not|do not want|don.t want|skip)\b/i.test(t)){if(globalThis.ACE_PRODUCTION_LIVE){sellerLookup.cma=null;sellerLookup.stage=null;sellerReply('No problem. You can keep the estimate without submitting a request.');return true;}sellerLookup.cma.name='QA visitor';showCmaReview();return true;}
  const name=ownerContactName(t);
  if(!name||/@|\d{5}/.test(name)){sellerReply(globalThis.ACE_PRODUCTION_LIVE?'Please provide your name, or cancel the request.':'Please provide a sample name for the test request.');return true;}
  sellerLookup.cma.name=name;showCmaReview();return true;
 }
 if(stage==='cmaEmail'){
  const contact=extractCmaContact(t);
  if(!contact.email&&/\b(?:privacy|personal information|sell my|marketing|spam|data retention|store my)\b/i.test(t)){sellerTurn(t);sellerReply('You don’t need contact information to use the estimate. An email is only needed to deliver the report you requested. I don’t have a verified privacy policy to quote.');return true;}
  sellerTurn(contact.email?contact.email:t);
  if(!contact.email&&/\b(?:roof|a\.?c\.?|hvac|kitchen|bathroom|remodel|renovat|upgrad|flooring|windows|cabinets|countertops)\b/i.test(contact.details)){
   const more=cmaConditionFacts(t,{...sellerLookup,stage:'cmaSystems'}).next;Object.assign(sellerLookup,more,{stage:'cmaEmail'});askCmaName('I’ve added that detail. ');return true;
  }
  if(!contact.email&&globalThis.ACE_PRODUCTION_LIVE){sellerReply('Could you repeat your email address or type it in the question box?');return true;}
  if(!contact.email){sellerReply('Could you repeat the email, or use a sample email for this test?',{choices:[['Use sample email',()=>{ensureCmaDraft().email='nigeltest@example.invalid';requestCmaName();}]]});return true;}
  storeCmaContact(contact);if(!sellerLookup.cma?.email){askCmaName(globalThis.ACE_PRODUCTION_LIVE?'Please enter a valid email address. ':'Only the reserved owner QA email is accepted. ');return true;}requestCmaName('Thanks. ');return true;
 }
 if(stage==='cmaReview'){
  if(unifiedMode&&sellerCmaQaEnabled&&/\b(?:forget it|never mind|changed my mind)\s*[.! ]*$/i.test(t)&&!/\b(?:but|actually)\b.{0,25}\b(?:send|submit)\b/i.test(t)){sellerTurn(t);sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';sellerReply('Cancelled. Nothing was sent.');return true;}
  if(unifiedMode&&sellerCmaQaEnabled){const revisedName=ownerCmaNameCorrection(t,sellerLookup.cma?.name);if(revisedName){sellerTurn(t);sellerLookup.cma.name=revisedName;showCmaReview();return true;}}
  sellerTurn(t);const contact=extractCmaContact(t);if(contact.email){storeCmaContact(contact);if(!sellerLookup.cma?.email){askCmaName(globalThis.ACE_PRODUCTION_LIVE?'Please enter a valid email address. ':'Only the reserved owner QA email is accepted. ');return true;}showCmaReview();return true;}const corrections=cmaReviewCorrection(t,sellerLookup);if(Object.keys(corrections).length){Object.assign(sellerLookup,corrections);showCmaReview();return true;}if(/\b(?:do not|don.t|rather not|cancel|stop|never mind)\b.{0,35}\b(?:email|send|contact|report|cma)\b/i.test(t)){sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';sellerReply('No problem. Nothing was sent.');return true;}if(unifiedMode&&sellerCmaQaEnabled&&(ownerReadbackYes(t)||/^(?:yes|sure|okay|ok|go ahead)[, ]+(?:but )?no text messages[.! ]*$/i.test(t))||/^(?:yes(?:,? please(?: do)?)?|yeah|yep|sure|ok(?:ay)?|sounds good|that works|absolutely|that(?:'d| would) be great|great|you got it|perfect|that.s correct|correct|that.s right|yes,? (?:send (?:it|my cma)|submit)|submit(?: the)? (?:test )?request|go ahead|confirm|send it)[.! ]*$/i.test(t)||/^(?:yes|sure|okay|ok|go ahead)[, ]+(?:but )?(?:no (?:phone )?calls?|no texting|no texts?|no sms|don.t call(?: me)?|don.t text(?: me)?)[.! ]*$/i.test(t)){submitCmaDemo();return true;}
  const correction=t.match(/^(?:(?:no[, ]+)?(?:my |the )?name (?:is|should be)|(?:it(?:'s| is)|is|actually|change (?:the )?name to|correct (?:the )?name to))\s+([\p{L}][\p{L}'’. -]{0,90})[.! ]*$/iu);
  if(correction&&!/^(?:correct|right|fine|okay|ok|good|ready|true)$/i.test(correction[1].trim())){sellerLookup.cma.name=correction[1].trim().replace(/[.! ]+$/,'');showCmaReview();return true;}
  if(/^(?:no|no thanks|cancel|not now)\b/i.test(t)||/\b(?:forget it|never mind|changed my mind)\s*[.! ]*$/i.test(t)){sellerLookup.stage=null;sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';sellerReply('Cancelled. Nothing was sent.');return true;}
  sellerReply('Just say yes if the details are correct, or tell me what needs changing.');return true;
 }
 return false;
}
function handleSellerEstimate(t){
 if(/^(?:sell|selling)[.! ]*$/i.test(t)||/\b(?:sell(?:ing)? (?:my|our|a|the) (?:home|house|property)|i(?:'m| am) (?:looking|planning|ready) to sell|i want to sell)\b/i.test(t))sellerLookup.known=true;
 const stage=sellerLookup.stage,intent=wantsSellerEstimate(t,sellerLookup.known),address=parseSellerAddress(t);
 if((stage==='address'||stage==='cmaAddress'||stage==='retry'||sellerLookup.known||sellerLookup.address||sellerLookup.partial)&&asksAddressReadback(t)){
  sellerTurn(t);
  if(/\b(?:haven.t|didn.t|did not|never) (?:give|given|tell|say|provide|enter)\b/i.test(t)){sellerLookup.partial='';sellerLookup.address='';}
  const answer=sellerAddressReadback(sellerLookup.partial,sellerLookup.pendingAddress||sellerLookup.address);sellerReply(answer.text,{privateAddress:Boolean(answer.spokenFallback),spokenFallback:answer.spokenFallback});return true;
 }
 if(handleSellerDetailTurn(t))return true;
 // A completed/declined seller flow stays closed on an acknowledgment.
 if(sellerCompletedAcknowledgement(t,sellerLookup)){
  sellerTurn(t);sellerReply(sellerCompletedAcknowledgement(t,sellerLookup));return true;
 }
 const decision=stage==='cmaOffer'?sellerCmaOfferDecision(t):'other';
 if(decision==='decline'){
  sellerTurn(t);sellerLookup.stage=null;sellerLookup.cmaDisposition='declined';sellerReply('No problem. You can keep the estimate and come back anytime.');return true;
 }
 if(decision==='clarify'||decision==='propertyInfo'){
  sellerTurn(t);
  if(decision==='propertyInfo')sellerLookup.facts=collectSellerFacts(t,sellerLookup.facts||{});
  sellerReply(decision==='clarify'?'No problem. You don’t need to be planning to sell. Would you like the free market analysis, or is the estimate enough?':'I’ve noted that. Would you like a more detailed market analysis, or is the estimate enough?');
  return true;
 }

 // Changing topics remains possible, even in an unfinished valuation.
 if(stage&&/^(?:cancel|stop|never mind|nevermind|skip|forget it|not now|let's talk about buying)[.! ]*$/i.test(t)){sellerTurn(t);sellerLookup.stage=null;sellerLookup.partial='';sellerLookup.cma=null;if(stage.startsWith('cma'))sellerLookup.cmaDisposition='declined';sellerReply('No problem. What else can I help you with?');return true}
 if(handleCmaTurn(t))return true;
 if(sellerLookup.status==='success'&&/\b(?:change|adjust|refine|affect|increase|improve)(?:d|s)?\b/i.test(t)&&/\b(?:estimate|valuation|value)\b/i.test(t)&&/\b(?:roof|ac|hvac|pool|upgrades?|improvements?|remodel|bedrooms?|bathrooms?|garage|condition|details)\b/i.test(t)&&/^(?:did|do|does|will|would|can|could|how|what|why)\b/i.test(t)){
  sellerTurn(t);sellerReply('The automated estimate is based on the address. The details you shared help us prepare the more accurate market analysis, but they don’t change the automated estimate.');return true;
 }
 const methodReply=sellerCmaMethodReply(t,Boolean(sellerLookup.known||sellerLookup.address));
 if(methodReply){sellerTurn(t);sellerLookup.known=true;if(state.activeListingAdvice?.active||sellerLookup.cmaDisposition==='declined'||sellerLookup.cmaDisposition==='saved'){sellerReply(methodReply.replace(/Would you like us to prepare a free market analysis\?$/,'').trim());return true;}if(/Would you like us to prepare a free market analysis/.test(methodReply))sellerLookup.stage='cmaOffer';sellerReply(methodReply);return true;}
 if((stage==='cmaOffer'&&decision==='accept')||((sellerLookup.known||sellerLookup.address||/\b(?:my|our)\s+(?:house|home|property)\b/i.test(t))&&wantsCmaRequest(t))){
  sellerTurn(t);sellerLookup.cmaDisposition='requested';sellerLookup.cma=null;const requestAddress=parseSellerAddress(t);
  if(unifiedMode&&sellerCmaQaEnabled&&requestAddress){confirmOwnerCmaAddress(requestAddress,sellerLookup.address||'');return true;}
  if(requestAddress&&requestAddress!==sellerLookup.address){sellerLookup.address=requestAddress;sellerLookup.facts=collectSellerFacts(t,{});sellerLookup.improvements='';sellerLookup.systemAges='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;sellerLookup.status='not_checked';}
  if(!sellerLookup.address){sellerLookup.stage='cmaAddress';sellerLookup.pendingAddress='';sellerLookup.partial='';sellerLookup.cmaAddressConflict='';sellerReply('What is the property’s street address, city and state?');}
  else if(unifiedMode&&sellerCmaQaEnabled&&stage!=='cmaOffer')confirmOwnerCmaAddress(sellerLookup.address);
  else askCmaSystems();return true;
 }
 if(intent&&sellerLookup.status==='success'&&!address&&!partialSellerAddress(t)&&!stage){
  sellerTurn(t);sellerReply('Your automated estimate is already shown above. If you want a new estimate for a different property, tell me its address.');return true;
 }
 if(!stage&&!intent&&!address&&/^(?:i(?:'m| am) |we(?:'re| are) )?(?:thinking (?:about|of)|considering|looking to|planning to|want to|need to) sell(?:ing)? (?:a|my|our|the) (?:home|house|property)[.! ]*$/i.test(t)){
  sellerTurn(t);sellerReply('Got it. Do you have a timeline in mind, or are you mainly trying to understand the value first?');return true;
 }
 if(intent||stage==='address'||stage==='retry'&&(address||/\d|^yes|try|retry/i.test(t))||(sellerLookup.known&&(address||partialSellerAddress(t)))){
  sellerLookup.known=true;let resolved=address;
  if(!resolved&&sellerLookup.partial&&looksLikeAddressContinuation(t))resolved=parseSellerAddress(sellerLookup.partial+' '+cleanSellerAddress(t));
  if(!resolved&&stage==='retry'&&/^yes|retry|try again/i.test(t)&&sellerLookup.address){sellerTurn(t);openRprLookup(sellerLookup.address);return true}
  sellerTurn(t);
  if(resolved){startSellerEstimate(resolved,t);return true}
  if(partialSellerAddress(t)||sellerLookup.partial){
   const fresh=partialSellerAddress(t);
   if(fresh)sellerLookup.partial=fresh.slice(0,200);
   else if(looksLikeAddressContinuation(t))sellerLookup.partial=(sellerLookup.partial+' '+cleanSellerAddress(t)).trim().slice(0,240);
   sellerLookup.stage='address';sellerReply(missingSellerAddressPrompt(sellerLookup.partial));return true;}

  sellerLookup.stage='address';sellerReply('Sure. What’s the property address?');return true;
 }
 if(stage==='cmaOffer'&&!/^(?:what|how|why|when|who|can you|could you|will you|do you|is it|are there)\b/i.test(t)&&!/[?]$/.test(t)){
  sellerTurn(t);sellerReply('Would you like me to put in a free market analysis request, or would you prefer to keep just the estimate?');return true;
 }
 return false;
}
// Unified seller decision layer: local validated facts and consent remain the
// source of truth; semantic intent can interrupt any unfinished intake.
function sellerBrainPause(goal='other'){
 if(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&sellerLookup.address)saveValuationMemory();
 sellerLookup.stage=null;sellerLookup.detailKey=null;sellerLookup.pendingAddress='';sellerLookup.addressNumberConflict=null;sellerLookup.brainGoal=goal;
 if(goal==='buyer'){sellerLookup.known=false;sellerLookup.partial='';}
}
function askSellerAddressBrain(){
 sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.stage='address';
 sellerReply(sellerLookup.partial?missingSellerAddressPrompt(sellerLookup.partial):'Sure. What’s the property address?');
}
function ownerReadbackYes(raw,address=false){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'").replace(/^(?:is that (?:correct|right)|are the (?:name and )?details (?:correct|right))[?.,! ]*/i,'').trim();
 if(!t)return false;
 if(address&&/^(?:arizona|az|(?:yes|yeah|yep)[,. ]+(?:the |my )?address is (?:right|correct)|(?:the |my )?address is (?:right|correct)(?:[,. ]+nothing needs (?:to be )?correct(?:ed|ing))?)[.! ]*$/i.test(t))return true;
 return /^(?:(?:yes|yeah|yep|sure|okay|ok|correct|right|that's correct|that is correct|that's right|that is right|sounds good|that sounds good|that works|go ahead|please|absolutely|that'd be great|that would be great|perfect|great|you got it)[,.!? ]*)+$/i.test(t);
}
function confirmAzAddress(candidate){
 sellerLookup.pendingAddress=candidate;sellerLookup.stage='addressConfirm';sellerLookup.known=true;
 // The state is inferred from the local site's geography, never supplied by the model.
 sellerReply('I have '+candidate+'. Is that correct?',{privateAddress:true,spokenFallback:'I have the address in Arizona, as shown in the chat. Is that correct?',choices:[['Yes',()=>ask('yes')],['Correct address',()=>ask('no')]]});
}
function sellerAddressNumber(raw){return String(raw||'').trim().match(/^([1-9]\d{0,7})\s+/)?.[1]||'';}
function ownerSellerStreetConflict(raw){
 if(!unifiedMode||sellerLookup.stage!=='address')return false;
 const prior=sellerLookup.partial||'',candidate=parseSellerAddress(raw)||azAddressCandidate(raw);
 const a=sellerAddressNumber(prior),b=sellerAddressNumber(candidate);
 if(!candidate||!a||!b||a===b)return false;
 sellerLookup.addressNumberConflict={prior:a,candidate:b,address:candidate};sellerLookup.pendingAddress='';sellerLookup.stage='addressConfirm';
 sellerTurn(raw);sellerReply('I heard two street numbers: '+a+' and '+b+'. Which one is correct?',{privateAddress:true,spokenFallback:'I heard two different addresses. Please repeat the correct one.'});return true;
}
function sellerLocalAddressTurn(t){
 if(ownerSellerStreetConflict(t))return true;
 if(unifiedMode&&sellerLookup.stage==='addressConfirm'&&sellerLookup.addressNumberConflict){
  const d=sellerLookup.addressNumberConflict,full=parseSellerAddress(t)||azAddressCandidate(t),n=String(t).match(/^(?:the (?:number is |correct number is )?|it(?:'s| is) )?([1-9]\d{0,7})[.! ]*$/i)?.[1];
  if(full){sellerTurn(t);sellerLookup.addressNumberConflict=null;confirmAzAddress(full);return true;}
  if(n===d.prior||n===d.candidate){sellerTurn(t);sellerLookup.addressNumberConflict=null;confirmAzAddress(d.address.replace(/^\d+/,n));return true;}
  sellerTurn(t);sellerReply('I heard two different addresses. Please repeat the correct one.');return true;
 }
 if(sellerLookup.stage==='addressConfirm'){
  const volunteered=unifiedMode&&sellerCmaQaEnabled?ownerAddressAffirmedWithFacts(t):'';
  if(volunteered&&sellerLookup.pendingAddress&&!sellerLookup.addressNumberConflict){const a=sellerLookup.pendingAddress;sellerTurn(t);sellerLookup.pendingAddress='';startSellerEstimate(a,volunteered);return true;}
  if(unifiedMode&&sellerCmaQaEnabled?ownerReadbackYes(t,true):/^(?:yes(?:,? (?:that.s right|correct))?|yeah|yep|correct|right|that.s (?:right|correct)|sure|arizona|az)[.! ]*$/i.test(t)){
   const a=sellerLookup.pendingAddress;sellerTurn(t);sellerLookup.pendingAddress='';startSellerEstimate(a,t);return true;
  }
  const full=parseSellerAddress(t);
  if(full){sellerTurn(t);if(!unifiedMode||!sellerCmaQaEnabled){sellerLookup.pendingAddress='';startSellerEstimate(full,t);return true;}const old=sellerLookup.pendingAddress;
   if(old&&old.toLowerCase()!==full.toLowerCase()){
    const a=sellerAddressNumber(old),b=sellerAddressNumber(full);
    if(a&&b&&a!==b){sellerLookup.addressNumberConflict={prior:a,candidate:b,address:full};sellerLookup.pendingAddress='';sellerReply('I heard two street numbers: '+a+' and '+b+'. Which one is correct?',{privateAddress:true,spokenFallback:'I heard two different addresses. Please repeat the correct one.'});return true;}
   }
   confirmAzAddress(full);return true;}
  const guess=azAddressCandidate(t);
  if(guess){sellerTurn(t);confirmAzAddress(guess);return true;}
  if(/^(?:no|nope|not correct|wrong)[.! ]*$/i.test(t)){sellerTurn(t);sellerLookup.pendingAddress='';sellerLookup.partial='';askSellerAddressBrain();return true;}
  // An explicit correction to the Arizona city must invalidate the former readback.
  const changedCity=t.replace(/[’‘]/g,"'").match(/^(?:no[, ]+)?(?:(?:it(?:'s| is)|that(?:'s| is)|the city is) (?:in )?|(?:in|city) )([A-Za-z ]+)[.! ]*$/i)?.[1]?.trim();
  const cityName=changedCity&&AZ_CITIES.find(city=>city.toLowerCase()===changedCity.toLowerCase());
  if(cityName&&sellerLookup.pendingAddress){const parts=sellerLookup.pendingAddress.split(',').map(x=>x.trim());if(parts.length>=3&&/^AZ(?:\s+\d{5})?$/.test(parts.at(-1))){sellerTurn(t);sellerLookup.partial=parts[0]+', '+cityName;confirmAzAddress(parts[0]+', '+cityName+', AZ');return true;}}
  // If a user repeats the city, keep the original street and clarify only state.
  if(AZ_CITIES.some(city=>city.toLowerCase()===t.trim().toLowerCase())){
   sellerTurn(t);sellerReply('Right, '+t.trim()+'. I’m assuming Arizona. Is that right?');return true;
  }
  if(looksLikeAddressContinuation(t)){
   const original=sellerLookup.partial||'';const full=parseSellerAddress(original+' '+cleanSellerAddress(t));
   if(full){sellerTurn(t);if(unifiedMode&&sellerCmaQaEnabled)confirmAzAddress(full);else{sellerLookup.pendingAddress='';startSellerEstimate(full,t);}return true;}
  }
  if(unifiedMode&&sellerCmaQaEnabled){
   if(asksAddressReadback(t)){sellerTurn(t);sellerReply('I have '+sellerLookup.pendingAddress+'. Is that correct?',{privateAddress:true,spokenFallback:'I have the address shown in chat. Is that correct?'});return true;}
   if(/^(?:cancel|stop|never mind|skip|forget it|not now)(?:[.! ]*)$/i.test(t))return false;
   if(/[?]$/.test(t)||/\b(?:what happens|why|how|explain|tell me|can i ask)\b/i.test(t))return false;
   sellerTurn(t);sellerReply('Please confirm the address shown, or tell me what needs correcting.');return true;
  }
 }
 if((sellerLookup.known||sellerLookup.stage==='address'||wantsSellerEstimate(t))&&!sellerLookup.address&&sellerLookup.stage!=='cmaAddress'){
  const placeText=t.replace(/[’‘]/g,"'").replace(/^(?:(?:it(?:'s| is)|that(?:'s| is)|the (?:city|property|home) is)(?: located)?\s+in|in)\s+/i,'').trim();
  const candidate=(unifiedMode&&sellerCmaQaEnabled?parseSellerAddress(t):'')||azAddressCandidate(t)||((sellerLookup.stage==='address'&&sellerLookup.partial&&looksLikeAddressContinuation(placeText))?azAddressCandidate(sellerLookup.partial+' '+placeText):'');
  if(candidate){sellerTurn(t);sellerLookup.partial=partialSellerAddress(t)||sellerLookup.partial+' '+placeText;confirmAzAddress(candidate);return true;}
 }
 return false;
}
function renderSellerProceeds(box){
 const card=elem('div','data-card');card.append(elem('strong','','Estimate your seller net'),elem('p','fine','Enter your own figures. This is a plain estimate, not a settlement statement; nothing is stored or shared.'));
 const fields=[['Sale price','0'],['Mortgage and other payoffs','0'],['Negotiated brokerage compensation','0'],['Closing costs, credits and other expenses','0']];
 const inputs=fields.map(([label,placeholder])=>{const wrap=elem('label','fine',label);const input=elem('input','');input.type='number';input.min='0';input.step='0.01';input.placeholder=placeholder;input.inputMode='decimal';input.setAttribute('aria-label',label);input.style.cssText='display:block;width:100%;padding:8px;max-width:100%;margin-bottom:8px';wrap.append(input);card.append(wrap);return input;});
 const out=elem('p','fine','Enter each amount (use zero only if it truly does not apply).');action(card,'Calculate estimated net',()=>{
  if(inputs.some(input=>!input.value.trim()||!Number.isFinite(Number(input.value))||Number(input.value)<0)){out.textContent='Please enter each amount, including zero where appropriate.';return;}
  const [price,payoff,comp,other]=inputs.map(input=>Number(input.value));
  if(price<=0){out.textContent='Please enter a positive estimated sale price.';return;}
  out.textContent='Estimated net: '+money(price-payoff-comp-other)+'. Actual proceeds depend on final contract and closing figures.';
 });
 card.append(out);box.append(card);
}
async function routeSellerBrain(t){
 if(!widgetMode)return 'legacy';
 const p=sellerLookup;
 if(p.agentReview&&await routeCmaAgentReview(t))return 'handled';
 const completed=sellerCompletedAcknowledgement(t,p);if(completed){sellerTurn(t);sellerReply(completed);return 'handled';}
 if(!p.stage&&sellerBuyerPivot(t)){sellerBrainPause('buyer');return 'generic';}
 if(p.cmaDisposition==='saved'&&(/\b(?:when|how long|where|did|has|have|status|receive|inbox)\b/i.test(t)&&/\b(?:email|report|cma|market analysis|inbox|receive it)\b/i.test(t)||/^(?:has|was|is) it (?:been )?(?:sent|delivered)[?! .]*$/i.test(t))&&!sellerConsentHold(t)){sellerTurn(t);sellerReply(globalThis.ACE_PRODUCTION_LIVE?'ADT Realty has received your market analysis request. We’ll prepare your report and email it to you. Email delivery has not yet been confirmed.':p.cmaAutoDelivery?'Your request is saved. We’ll prepare your preliminary CMA and it should be in your inbox shortly. No agent has physically viewed the home.':(p.cmaReservedTest?'Your market analysis request is saved, but email delivery hasn’t been confirmed yet.':'Your test request is saved. This sample address does not receive a report.'));return 'handled';}
 if(p.cmaDisposition==='used'&&/^(?:yes(?:,? please(?: do)?)?|submit(?: the)? (?:test )?request|retry|go ahead|confirm|send it)[.! ]*$/i.test(t)){
  sellerTurn(t);sellerReply('That test email is already used. Your existing request is unchanged.');return 'handled';
 }
 if(!p.known&&!p.stage&&!wantsSellerEstimate(t)&&(parseSellerAddress(t)||partialSellerAddress(t))){
  sellerTurn(t);p.partial=partialSellerAddress(t);sellerReply('Are you looking for a home-value estimate for that property, or are you interested in seeing it?');return 'handled';
 }
 // A hold is a consent boundary, not a model decision. Never create a draft or
 // ask for an email when the user explicitly says not to contact them.
 if((p.known||p.stage)&&sellerConsentHold(t)){
  const saved=p.cmaDisposition==='saved',uncertain=p.cma?.reconcileOnly===true;sellerTurn(t);sellerBrainPause('seller');if(!saved)p.cmaDisposition='held';p.cma=null;if(p.agentReview?.status==='offered')p.agentReview.status='declined';
  sellerReply(saved?'Understood. No further contact. Your existing request stays recorded; I won’t initiate additional follow-up.':uncertain?'Understood. I won’t retry that request or initiate further contact. Its earlier status is not confirmed.':'Of course. No email or follow-up. We can keep talking here if you have more questions.');return 'handled';
 }
 if(sellerLocalAddressTurn(t))return 'handled';
 if(!p.stage&&p.intent==='considering'&&/\b(?:i|we)(?:.m|.re| am| are)?\s+(?:(?:been )?thinking (?:of|about) selling|considering selling|(?:now )?(?:looking|planning|plan|ready|want|need|intend|going|hoping) to sell|(?:might|may|will) sell|going to be selling|(?:am|are) selling|would like to sell)\b/i.test(t)
   &&!/[?]/.test(t)&&!wantsSellerEstimate(t,true)&&!wantsCmaRequest(t)){
  p.known=true;p.brainGoal='seller';sellerTurn(t);sellerReply(p.timeline?'Got it. Would you like to start with your home’s value or talk through the selling process?':'Got it. Do you have a timeline in mind, or are you mainly trying to understand the value first?');return 'handled';
 }
 // A validated local state machine owns address/facts/CMA. The model is
 // education-only and cannot interrupt or authorize those private steps.
 if(p.stage||wantsSellerEstimate(t,p.known)||wantsCmaRequest(t)||sellerCompletedAcknowledgement(t,p)
   ||/^(?:(?:i(?:'m| am)?|we(?:'re| are)?)\s+)?(?:(?:thinking (?:about|of)|considering|looking to|planning to|want to|need to) sell(?:ing)? (?:a|my|our|the) (?:home|house|property)|sell(?:ing)?)[.! ]*$/i.test(t))return 'legacy';

 // Explicit offer decisions can use the existing guarded path without an AI call.
 if(p.stage==='cmaOffer'&&['accept','decline','clarify','propertyInfo'].includes(sellerCmaOfferDecision(t))&&!/[?]|\b(?:instead|walk away|after (?:my|the) mortgage|proceeds)\b/i.test(t))return 'legacy';
 if(!sellerBrainShouldPlan(t,p,widgetMode))return 'legacy';
 const packet=sellerBrainPacket(t,p);if(!packet)return 'legacy';
 let plan=null;
 if(aiMode){
  sellerWaiting(true);
  try{
   const r=await fetch('/ask-ace/full/api/seller-brain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(packet)});
   if(r.ok)plan=validatedSellerPlan(await r.json());
  }catch{}finally{sellerWaiting(false);}
 }
 if(!plan){
  // Safe outage fallback: continue existing validated private workflow. If
  // intent is ambiguous, ask instead of handing a private seller turn to generic AI.
  if(p.known||p.stage){if(/\b(?:walk away|net proceeds|after (?:the |my )?mortgage|net (?:from|at))\b/i.test(t))plan={action:'proceeds',reply:''};
   else if(p.stage||wantsSellerEstimate(t,p.known)||wantsCmaRequest(t))return 'legacy';
   else return 'legacy';}
  else return 'legacy';
 }
 const action=sellerPlanAction(plan,t,p);
 p.brainHistory=[...(p.brainHistory||[]),action].slice(-8);
 if(action==='other'){
  if(p.known||p.stage){sellerBrainPause('buyer');}
  return 'generic';
 }
 if(action==='continue')return 'legacy';
 if(action==='seller_intro'){
  p.known=true;p.brainGoal='seller';if(p.intent==='unknown')p.intent='considering';sellerTurn(t);
  if(p.timeline)sellerReply('Got it. Would you like to start with your home’s value or talk through the selling process?');
  else sellerReply('Got it. Do you have a timeline in mind, or are you mainly trying to understand the value first?');return 'handled';
 }
 if(action==='estimate'){
  p.known=true;p.brainGoal='seller';sellerTurn(t);
  if(p.status==='success'&&!p.partial&&!p.stage){sellerReply('Your estimate is shown above. If you want to look up a different property, just give me its address.');return 'handled';}
  if(p.stage==='details'&&p.address){advanceSellerDetails();return 'handled';}
  const complete=p.address||parseSellerAddress(p.partial||'');
  if(complete&&p.status!=='success'){startSellerEstimate(complete,t);return 'handled';}
  const guess=azAddressCandidate(p.partial||'');
  if(guess){confirmAzAddress(guess);return 'handled';}
  askSellerAddressBrain();return 'handled';
 }
 if(action==='proceeds'){
  p.known=true;sellerBrainPause('proceeds');p.cmaDisposition=p.cmaDisposition==='saved'?'saved':'held';p.cma=null;sellerTurn(t);
  sellerReply('Your sale price isn’t what you take home. Let’s subtract the mortgage payoff, negotiated compensation, closing costs and any seller credits. You can enter your own figures here privately.',{render:renderSellerProceeds});return 'handled';
 }
 if(action==='hold'||action==='stop'){
  sellerTurn(t);sellerBrainPause('seller');p.cmaDisposition=action==='hold'?'held':'declined';p.cma=null;
  sellerReply(action==='hold'?'Of course. No email or follow-up. We can keep talking here.':'No problem. I’m here if you have another question.');return 'handled';
 }
 if(action==='cma'){
  // Existing review-only handoff and private name/email capture are unchanged.
  // Even a semantic affirmative cannot submit without explicit review.
  p.known=true;p.brainGoal='seller';p.cmaDisposition='requested';p.cma=null;sellerTurn(t);
  if(!p.address){p.stage='cmaAddress';p.pendingAddress='';p.partial='';p.cmaAddressConflict='';sellerReply('What’s the property address?');}
  else if(unifiedMode&&sellerCmaQaEnabled&&p.status!=='success')confirmOwnerCmaAddress(p.address);
  else askCmaSystems();return 'handled';
 }
 if(action==='answer'){
  p.known=true;p.brainGoal=p.brainGoal==='proceeds'?'proceeds':'seller';sellerTurn(t);
  const reply=plan.reply;
  // No model-generated pricing, contact solicitation, or completion claim.
  if(reply&&!/\$\s*\d|\b(?:emailed|sent|submitted|booked|created a lead|can.t process real address|cannot process real address|your email|your phone number)\b/i.test(reply))sellerReply(reply);
  else sellerReply('I can help you understand the selling process and explore your options. What would you like to know?');return 'handled';
 }
 return 'legacy';
}
async function routeDay2Education(t){
 const brain=globalThis.ACE_DAY2_PLAYBOOK,p=sellerLookup;
 if(!(brain?.wantsEducation(t)||globalThis.ACE_DAY3_PLAYBOOK?.wantsEducation(t))||!aiMode||['lookup','cmaEmail','cmaName','cmaReview'].includes(p.stage)||privateInput(t)||sellerConsentHold(t))return false;
 const packet=sellerBrainPacket(t,p);if(!packet)return false;
 // Only private-safe redacted data, the educational topic(s), and already captured flags.
 // Even if the model tries to start an action, this detour has no authority.
 const topics=[...brain.likelyTopics(t),...(globalThis.ACE_DAY3_PLAYBOOK?.likelyTopics(t)||[])];
 const prior=state.adviceTopics||[];
 packet.context.education=true;packet.context.educationTopics=topics;packet.context.adviceTopics=[...new Set([...prior,...topics])].slice(-5);
 sellerWaiting(true);
 let reply='';
 try{
  const r=await fetch('/ask-ace/full/api/seller-brain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(packet)});
  if(r.ok){const plan=validatedSellerPlan(await r.json());if(plan?.action==='answer')reply=plan.reply;}
 }catch{}finally{sellerWaiting(false);}
 if(!reply||/\b(?:I(?:'ve| have| just)?|we(?:'ve| have| just)?)\s+(?:already\s+)?(?:sent|emailed|submitted|booked|scheduled|created a lead)\b|\b(?:your email|your phone number)\b/i.test(reply)){sellerTurn(t);sellerReply('I couldn’t get a reliable answer to that question just now. Could you try asking it again?');return true;}
 state.adviceTopics=packet.context.adviceTopics;
 state.lastAdvice={topics:packet.context.educationTopics,reply};
 const explicitSeller= /\b(?:i|we)(?:.m| am| are|.re| might| want| need| plan| would like| intend| have to| will|.ll| should)\b.{0,60}\b(?:sell|selling)\b.{0,65}\b(?:my|our|current|home|house|property|in six months|later this year)\b/i.test(t);
 if(explicitSeller||topics.includes('D2-20')){const remembered=rememberSellerContext(t,p);p.intent=remembered.intent;p.timeline=remembered.timeline;if(p.intent==='considering')p.known=true;}
 sellerTurn(t);sellerReply(reply);if(!p.stage){dialogue.push({role:'user',content:packet.text.slice(0,350)},{role:'assistant',content:reply.slice(0,350)});dialogue=dialogue.slice(-10);}return true;
}
// The single conversational engine is the front door, unless the visitor is
// actively entering private tool data. Those values must never enter AI chat.
function ownerSellerBuyerPivot(t){
 const scoped=globalThis.ACE_IDX_LINK;
 const searchArea=unifiedMode&&sellerCmaQaEnabled&&scoped&&!scoped.paused(t)&&!scoped.educationQuestion(t)&&/\b(?:search|look|browse|find homes)\s+(?:around|in|near)\b/i.test(t)&&!!scoped.extract(t).city;
 return searchArea||sellerBuyerPivot(t)||Boolean(unifiedMode&&sellerCmaQaEnabled&&/\b(?:want|would like|need|looking|ready|plan|hope)\s+to\s+buy\s+(?:a |an |the |my next |our next )?(?:(?:single[- ]story|two[- ]story|one[- ]story|new|[1-9] bedroom|[1-9][- ]bedroom|four bedroom|three bedroom|ranch|single[- ]level)\s+)+(?:home|house|property)\b/i.test(t))||Boolean(unifiedMode&&sellerCmaQaEnabled&&globalThis.ACE_IDX_LINK.buyerCriteriaText(t)&&globalThis.ACE_IDX_LINK.buyerCriteriaText(t)!==String(t||'').trim())||Boolean(unifiedMode&&sellerCmaQaEnabled&&!explicitOwnerValuation(t)&&!/\b(?:before (?:I|we) sell|buy before selling|sell before buying|buy and sell|sell and buy)\b/i.test(t)&&(/\b(?:change|switch|update|resume|return to|go back to|back to)\b.{0,35}\b(?:(?:my|our|the)\s+)?(?:buyer|home|house|property) search\b/i.test(t)||/\b(?:go back to|back to|return to|resume)\b.{0,15}\b(?:homes|houses|listings) (?:we|i) (?:were|was) (?:looking at|browsing)\b/i.test(t)||/\b(?:now|actually|instead|want|would like|looking|can we|can you|let.s)\b.{0,60}\b(?:look(?:ing)? (?:at|for)\s+(?:homes?|houses?|listings?)|buy(?:ing)?\s+(?:in|around|near)\s+(?:Chandler|Gilbert|Mesa|Tempe|Scottsdale|Queen Creek|San Tan Valley|Phoenix|the East Valley))\b/i.test(t)));
}
function unifiedLocalTurn(t){
 const stage=sellerLookup.stage;
 const captured=extractCmaContact(t);
 if(publicPrivateInput(t)||parseSellerAddress(t)||partialSellerAddress(t)||captured.email||captured.name||asksAddressReadback(t))return true;
 if(/\b(?:what (?:email|name|phone)(?: address| number)? (?:do you have|did you hear|did you get)|repeat (?:my|the) (?:email|name|phone))\b/i.test(t))return true;
 if(stage&&/\b(?:want to know|need to know|wondering|tell me|explain|what happens|why (?:do|does|is|should|would)|how (?:do|does|is|would|much|can)|can i ask)\b/i.test(t)&&!sellerConsentHold(t))return false;
 if(sellerLookup.agentReview?.status==='offered'&&/^(?:yes|yeah|yep|sure|okay|ok|please|go ahead|no|no thanks|not now|no thank you)[.! ]*$/i.test(t))return true;
 if(stage==='cmaOffer'){
  // Only a clear response to the specific offer goes to the intake adapter.
  // Mixed answers, objections, or educational follow-ups stay conversational.
  return !ownerSellerBuyerPivot(t)&&(/^(?:yes|yeah|yep|sure|okay|ok|please|please do|go ahead|sounds good|absolutely|that(?:'d| would) be great|no|no thanks|no thank you|not now|not yet|cancel|stop)[.! ]*$/i.test(t)||wantsCmaRequest(t)&&!/[?]/.test(t));
 }
 if(stage){
  if(ownerSellerBuyerPivot(t))return false;
  if(sellerCmaQaEnabled&&stage==='addressConfirm'&&!/[?]$/.test(t))return true;
  if(sellerConsentHold(t)||/^(?:stop|cancel|never mind|skip|no thanks)[.! ]*$/i.test(t))return true;
  // Contact and address slots are unconditionally local; the existing tool
  // validates corrections, names, emails and acknowledgments.
  if(['address','addressConfirm','cmaAddress','cmaName','cmaEmail','cmaReview','retry','lookup'].includes(stage)){
   if(!/^[\s]*(?:what|why|how|can i|could i|would i|do i|is it|are there)\b/i.test(t)&&!/[?]$/.test(t))return true;
   return sellerBrainPrivateTurn(t,sellerLookup)&&!/[?]$/.test(t);
  }
  if(sellerBrainPrivateTurn(t,sellerLookup))return true;
 }
 if(state.paymentPlan?.active&&!/[?]$/.test(t)&&/^[\s]*(?:\$?\d+|yes|no|sure|ok|skip|VA|FHA|conventional|use (?:the )?(?:latest|current) rate|zero down)/i.test(t))return true;
 if(/\b(?:income|salary|social security number|bank account|credit card|student loan|monthly debt)\b/i.test(t)&&/\d/.test(t))return true;
 return false;
}
function rememberUnifiedTurn(t,answer){
 // Only already-public turns, never a real address/contact or tool payload.
 if(!browserModelPrivateText(t)&&!browserModelPrivateText(answer)){dialogue.push({role:'user',content:t.slice(0,550)},{role:'assistant',content:answer.slice(0,550)});dialogue=dialogue.slice(-20);}
}
async function askUnified(t){
 if(!unifiedMode||!widgetMode||!idxMode||!aiMode)return false;
 if(sellerCmaQaEnabled&&!sellerLookup.stage&&sellerLookup.cmaDisposition==='saved'&&sellerLookup.brainGoal!=='buyer'&&/^(?:no[, ]+)?(?:(?:just|only)\s+)?(?:please\s+)?(?:send|email|deliver)\b.{0,45}\b(?:email|report|analysis|cma|it|me)\b/i.test(t)&&!/\b(?:new|another|different property)\b/i.test(t)){
  if(sellerLookup.agentReview?.status==='offered')sellerLookup.agentReview.status='declined';unifiedConversation.pending='none';sellerTurn(t);sellerReply(globalThis.ACE_PRODUCTION_LIVE?'Your market analysis request is already recorded. We’ll prepare your report and email it to you; delivery is not yet confirmed.':'Your test CMA request is already recorded, and email delivery hasn’t been confirmed. I won’t send a duplicate or request an agent review.');return true;
 }

 if(!sellerLookup.stage&&/\b(?:income|salary|social security number|bank account|credit card|student loan|monthly debt)\b/i.test(t)&&/\d/.test(t)){
  sellerTurn('[Private financial details kept in the browser]');sellerReply('Let’s keep those private figures in the local worksheet, not the AI conversation.',{render:box=>localDtiCard(box,{housing:buyerProfile.monthly??null})});return true;
 }
 // A refusal followed by a real-estate question cancels the unfinished
 // contact/report intake, but must not swallow the education question.
 const refusalWithQuestion=sellerLookup.stage&&(sellerConsentHold(t)||sellerLookup.stage==='cmaOffer'&&sellerCmaOfferDecision(t)==='decline')&&/\b(?:what|why|how|explain|tell me|just want to know)\b/i.test(t)&&!publicPrivateInput(t)&&!parseSellerAddress(t)&&!partialSellerAddress(t);
 if(refusalWithQuestion){
  const saved=sellerLookup.cmaDisposition==='saved';
  sellerBrainPause('seller');sellerLookup.cma=null;if(!saved)sellerLookup.cmaDisposition='held';
  if(sellerLookup.agentReview?.status==='offered')sellerLookup.agentReview.status='declined';
  unifiedConversation.pending='none';
 }
 if(sellerCmaQaEnabled&&!sellerLookup.stage&&/^(?:but[, ]+)?(?:i(?:'d| would)?\s+)?like you(?: to)? (?:do|make|prepare|send) (?:a |an |the |my )?(?:new )?(?:cma|market analysis)\b/i.test(t)&&!/[?]/.test(t)){
  sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.cmaDisposition='requested';sellerLookup.cma=null;sellerLookup.pendingAddress='';sellerLookup.partial='';unifiedConversation.pending='none';sellerTurn(t);
  if(sellerLookup.address){confirmOwnerCmaAddress(sellerLookup.address);}else{sellerLookup.stage='cmaAddress';sellerLookup.pendingAddress='';sellerLookup.partial='';sellerLookup.cmaAddressConflict='';sellerReply('What is the property’s street address, city and state?');}
  return true;
 }
 const followupQuestion=/\b(?:what|why|how|explain|tell me|want to know|need to know|wondering)\b/i.test(t)||/[?]$/.test(t);
 // The visible RPR result may have offered a CMA itself, without creating any
 // model pending state. A composite decline still closes that local offer.
 if(sellerLookup.stage==='cmaOffer'&&!followupQuestion&&!ownerSellerBuyerPivot(t)&&(sellerCmaOfferDecision(t)==='decline'||/\b(?:not ready to (?:talk|speak|meet)(?: to| with)?|just curious|only curious|no agent|no follow.up)\b/i.test(t))){
  sellerTurn(t);sellerBrainPause('seller');sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';unifiedConversation.pending='none';sellerReply('No problem. You can keep the estimate and come back anytime.');return true;
 }
 const completedCourtesy=sellerCompletedAcknowledgement(t,sellerLookup);
 if(completedCourtesy){unifiedConversation.pending='none';sellerTurn(t);sellerReply(completedCourtesy);return true;}
 if(unifiedLocalTurn(t)){
  // A private adapter owns this turn and consumes any model invitation.
  // A local decline must not leave stale consent for a later courtesy reply.
  unifiedConversation.pending='none';return false;
 }
 // Reconcile a buyer/seller goal switch without discarding known property data.
 if(ownerSellerBuyerPivot(t)&&sellerLookup.stage){
  if(sellerLookup.stage==='addressConfirm'&&sellerLookup.pendingAddress&&!sellerLookup.addressNumberConflict){
   const a=sellerLookup.pendingAddress,pre=t.replace(/[’‘]/g,"'").split(/\b(?:but|actually|hold off|now i|let's)\b/i)[0].trim();
   // Voice transcription may echo ACE's question and repeat the answer.
   // Only an affirmative-only prefix commits the address; 'no' or an
   // ambiguous pivot preserves the candidate for later confirmation instead.
   const echoed=pre.replace(/^(?:is that correct[?.,! ]*|is that right[?.,! ]*)/i,'').trim();
   const affirmative=Boolean(echoed)&&/^(?:(?:yes|yeah|yep|correct|right|sure|okay|ok|it is correct|that's correct|that is correct|it's right|that's right|that is right)[,.!? ]*)+$/i.test(echoed);
   if(affirmative){if(sellerLookup.address&&sellerLookup.address.toLowerCase()!==a.toLowerCase()){sellerLookup.facts={};sellerLookup.status=null;sellerLookup.improvements='';sellerLookup.systemAges='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;}sellerLookup.address=a;sellerLookup.pausedAddressCandidate='';}
   else if(!/\b(?:no|nope|wrong|not correct|incorrect)\b/i.test(pre))sellerLookup.pausedAddressCandidate=a;
   else sellerLookup.pausedAddressCandidate='';
  }
  sellerBrainPause('buyer');sellerLookup.cma=null;
 }
 if(browserModelPrivateText(t)){unifiedConversation.pending='none';sellerTurn('[Private details kept in the browser]');sellerReply('Please keep personal contact, property and financial details in the local tools. Nothing was submitted.');return true;}
 rememberBuyerRepresentation(t);rememberBuyer(t);
 if(state.idxPendingSearch)state.idxPendingSearch=null;
 busy=true;const submit=q('composer').querySelector('button[type=submit]');
 submit.disabled=true;submit.textContent='Thinking…';q('prompt').value='';q('voiceStatus').textContent='ACE is thinking…';
 try{
  const history=dialogue.slice(-20).filter(h=>!browserModelPrivateText(h.content));
  const r=await fetch('/ask-ace/full/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({unified:true,voiceActive:handsFree,prompt:t,context:contextSummary(),history,conversationState:unifiedConversation,ui:'widget',idx:true,idxEmbedded,profile:{monthly:buyerProfile.monthly,paused:buyerProfile.pausedSearch,preferences:buyerProfile.preferences}})});
  if(r.status===429){sellerTurn(t);sellerReply('I’ve reached the current conversation limit. Give me a little time, then ask again. Your private tools remain available.');return true;}
  if(!r.ok)throw Error('unavailable');const a=await r.json();
  if(typeof a.reply!=='string'||!a.reply.trim()||!['answer','search','rates','valuation','cma','payment','affordability','showing','human','pause'].includes(a.action))throw Error('invalid unified plan');
  const prior=unifiedConversation;unifiedConversation={goal:a.goal,pending:a.pending||'none',searchPrepared:prior.searchPrepared||a.action==='search'};
  if(a.goal==='seller'||a.goal==='both'){sellerLookup.known=true;sellerLookup.brainGoal='seller';const current=rememberSellerContext(t,sellerLookup);sellerLookup.intent=current.intent;sellerLookup.timeline=current.timeline;}
  if(a.goal==='buyer'&&sellerLookup.brainGoal==='seller'&&!sellerLookup.stage)sellerLookup.brainGoal='buyer';
  if(a.action==='search'){
   const card=a.cards?.find(c=>c.type==='idx-link');
   if(card){buyerProfile.pausedSearch=false;sellerTurn(t);sellerReply(a.reply,{render:box=>renderIdxLink(box,card.criteria),voiceTicket:a.voiceTicket});rememberUnifiedTurn(t,a.reply);return true;}
  }
  if(a.action==='valuation'&&ownerValuationEducation(t)){
   unifiedConversation.pending='none';sellerTurn(t);
   const privacy=/\bwithout (?:sharing|giving|providing)\b.{0,25}\b(?:address|contact|name|email)\b/i.test(t);
   const reply=privacy?'Yes. You can ask general questions about home values and the valuation process without sharing an address or contact details. A specific automated estimate needs the property address.':/\bwhat (?:is|does) (?:an? |the )?appraisal\b/i.test(t)?'An appraisal is a professional opinion of a property’s market value, usually ordered by the lender for a financed purchase. Who pays depends on the transaction and contract. It is different from an automated estimate or an agent’s market analysis.':a.reply;
   sellerReply(reply);rememberUnifiedTurn(t,reply);return true;
  }
  if(a.action==='valuation'){
   // Opening a local intake is reversible; never forward the forthcoming address.
   resetOwnerShowing();sellerLookup.known=true;sellerLookup.brainGoal='seller';if(explicitOwnerValuation(t))sellerLookup.propertyRole='owner';sellerLookup.stage='address';sellerLookup.pausedAddressCandidate='';sellerLookup.partial='';sellerTurn(t);const reply='Sure. What’s the property address?';sellerReply(reply);rememberUnifiedTurn(t,reply);return true;
  }
  if(a.action==='cma'){
   // The model recommends; actual consent and submission remain independent.
   const accepted=prior.pending==='cma'&&(sellerCmaOfferDecision(t)==='accept'||/\b(?:send|email|prepare|make)\b.{0,30}\b(?:me|one|it|that|cma|analysis|report)\b/i.test(t)&&!/\b(?:no|not|don.t|do not|cancel|never mind)\b/i.test(t));
   const contextualRequest=/\b(?:cma|market analysis|comparable market analysis)\b/i.test(history.at(-1)?.content||'')&&/\b(?:send|email|prepare|make)\b.{0,30}\b(?:me|one|it|that|report|analysis)\b/i.test(t)&&!/\b(?:no|not|don.t|do not|cancel|never mind)\b/i.test(t);
   if(accepted||contextualRequest||wantsCmaRequest(t)){
    sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.cmaDisposition='requested';sellerLookup.cma=null;sellerTurn(t);
    if(!sellerLookup.address){sellerLookup.stage='cmaAddress';sellerLookup.pendingAddress='';sellerLookup.partial='';sellerLookup.cmaAddressConflict='';sellerReply('What is the property’s street address, city and state?');}
    else if(sellerCmaQaEnabled&&sellerLookup.status!=='success')confirmOwnerCmaAddress(sellerLookup.address);
    else askCmaSystems();
    rememberUnifiedTurn(t,'The visitor requested the local market-analysis intake. No report or email has been sent.');return true;
   }
   unifiedConversation.pending='none';sellerTurn(t);const reply='Of course. We can keep talking here if you have other questions.';sellerReply(reply);rememberUnifiedTurn(t,reply);return true;
  }
  if(a.action==='payment'){
   const explicit=buyerPaymentRequest(t)||buyerPaymentResume(t)||prior.pending==='payment'&&globalThis.ACE_IDX_LINK.ownerSearchConfirmation(t)||/\b(?:how much|what would|estimate|calculate|work out)\b.{0,55}\b(?:monthly|per month|a month)\b/i.test(t)&&/\d|thousand|million/i.test(t);
   if(explicit){if(routeBuyerPayment(t)||routeBuyerPayment('Estimate my payment')){rememberUnifiedTurn(t,'Opened the local payment calculator. Private calculation inputs are not shared.');return true;}}
   else{unifiedConversation.pending='none';sellerTurn(t);const reply=/\b(?:purchase price|what price|down payment)\b/i.test(a.reply)&&/\b(?:what|which|how much)\b/i.test(a.reply)?'I can answer general financing questions without starting a payment estimate. What part would you like me to explain?':a.reply;sellerReply(reply,{voiceTicket:reply===a.reply?a.voiceTicket:undefined});rememberUnifiedTurn(t,reply);return true;}
  }
  if(a.action==='affordability'){
   sellerTurn(t);sellerReply(a.reply,{render:box=>localDtiCard(box,{housing:buyerProfile.monthly??null,mode:a.worksheetMode==='combined'?'combined':undefined}),voiceTicket:a.voiceTicket});rememberUnifiedTurn(t,a.reply);return true;
  }
  if(a.action==='showing'&&ownerShowingEducationIntent(t)){sellerTurn(t);sellerReply(/\b(?:schedule|showing request|appointment)\b/i.test(a.reply)&&/\b(?:open|fill|confirm|book)\b/i.test(a.reply)?'Before requesting a tour, you can ask about the property, any known issues, and the agent’s role. You can keep asking questions without sending a request.':a.reply);return true;}
  if(a.action==='showing'){
   if(buyerProfile.represented===null){sellerTurn(t);const reply='Are you currently working with an agent for this home or purchase? Nothing has been sent.';sellerReply(reply);rememberUnifiedTurn(t,reply);return true;}
   if(buyerProfile.represented===true){sellerTurn(t);const reply='Since you already have an agent, ask them to arrange the showing. Nothing is booked here.';sellerReply(reply);rememberUnifiedTurn(t,reply);return true;}
   if(routeBuyerShowing(t)){rememberUnifiedTurn(t,'Referred to local showing-request option. No showing confirmed.');return true;}
   sellerTurn(t);const reply='Which property would you like to see? Select a home from your search results, then you can request a showing. Nothing is confirmed yet.';sellerReply(reply);rememberUnifiedTurn(t,reply);return true;
  }
  if(a.action==='pause'){
   if(sellerLookup.stage){const saved=sellerLookup.cmaDisposition==='saved';sellerBrainPause('other');if(!saved)sellerLookup.cmaDisposition='declined';sellerLookup.cma=null;}
   if(state.paymentPlan?.active)state.paymentPlan={...state.paymentPlan,active:false};
   unifiedConversation.pending='none';
  }
  // A model answer is education, not consent to start/reopen a funnel.
  if(a.action==='answer'&&sellerLookup.stage==='cmaOffer'&&a.pending!=='cma'){sellerLookup.stage=null;sellerLookup.cmaDisposition='held';}
  if(a.action==='human'||(!/\b(?:no request|nothing|not|hasn.t|haven.t)\b.{0,35}\b(?:sent|submitted|booked)\b/i.test(a.reply)&&/\b(?:an? |our |the )?agent (?:will|is going to) (?:reach out|contact|call|email|text|get in touch|be in touch)|\b(?:i(?:'ll| will) (?:arrange|send|submit|pass along|note your interest)|request (?:has been|was|is) (?:sent|submitted))\b/i.test(a.reply))){unifiedConversation.pending='none';sellerTurn(t);sellerReply(AGENT_UNSENT,{render:box=>publicContactCard(box)});rememberUnifiedTurn(t,AGENT_UNSENT);return true;}
  sellerTurn(t);sellerReply(a.reply,{...(a.source?{source:{label:a.source.label||'Source',url:a.source.url}}:{}),voiceTicket:a.voiceTicket});rememberUnifiedTurn(t,a.reply);
  return true;
 }catch{sellerTurn(t);sellerReply('I couldn’t get a reliable answer right now. You can try again or continue when you’re ready.');return true;}
 finally{busy=false;submit.disabled=false;submit.textContent='Send';if(!handsFree&&/^ACE is thinking/i.test(q('voiceStatus').textContent))q('voiceStatus').textContent='Ready';}
}
function ownerNoContactBrowse(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||/^cma(?:Review|Name|Email)$/.test(sellerLookup.stage||''))return false;
 const t=String(raw||'').trim(),idx=globalThis.ACE_IDX_LINK;
 const noContact=/\b(?:no (?:calls?|texts?|contact|follow.up|lender contact)|(?:don['’]t|do not|rather not|not ready to)\b.{0,32}\b(?:contact(?:ed|ing)?|call(?:ed|ing)?|text(?:ed|ing)?|email(?:ed|ing)?|(?:speak|talk) (?:to|with) (?:a|the) lender))\b/i;
 if(!noContact.test(t))return false;
 const match=t.match(/(?:^|[.!?;,]\s*|\b(?:but|instead|however)\s+)(?:(?:i|we)\s+(?:just|only)\s+(?:want|would like)\s+to\s+|(?:can (?:you|i|we)|could (?:you|i|we)|please|let[’']s)\s+)?(?:see|show|browse|search(?: for)?|look at|look for|find)\s+(?:(?:me|us|matching|available|some|the)\s+)*(?:homes?|houses?|properties|listings?)\b/i);
 if(!match)return false;
 let suffix=t.slice(match.index).replace(/^[.!?;, ]+/,'').trim();
 // A separate trailing contact refusal limits outreach, not the positive search.
 const tail=[...suffix.matchAll(/(?:[.!?;,]\s*|\b(?:but|and|however)\s+)/gi)].find(m=>m.index>0&&noContact.test(suffix.slice(m.index))&&/^\s*(?:[.!?;,]+\s*|(?:but|and|however)\s+)*(?:(?:please|just)\s+)?(?:(?:i|we)\s+)?(?:no (?:calls?|texts?|contact|follow.up|lender contact)|don['’]t|do not|rather not|not ready to)\b/i.test(suffix.slice(m.index)));
 if(tail)suffix=suffix.slice(0,tail.index).trim();
 // Treat a direct, geographically scoped "can I see homes" as browsing,
 // but not questions about whether a buyer is eligible to tour.
 if(/^(?:can|could) (?:i|we) see (?:some |the )?(?:homes?|houses?|properties|listings?)\b/i.test(suffix)&&idx.extract(suffix).city&&!/\b(?:without|before|after|if|allowed|qualif\w*|agent|agreement|preapprov\w*|finance|lender|permission|tour)\b/i.test(suffix))suffix=suffix.replace(/^(?:can|could) (?:i|we) see /i,'Show me ');
 const spoken=idx.ownerSearchPriceText(suffix,buyerProfile.preferences||{},'');
 if(idx.paused(spoken)||idx.educationQuestion(spoken))return false;
 const criteria=idx.extract(spoken);if(!criteria.city&&!buyerProfile.preferences?.city)return false;
 if(!criteria.city&&state.idxPrepared===false){state.filters={...buyerProfile.preferences};}
 state.journeyOffer=null;state.journeyDeclined={...state.journeyDeclined,human:true,lender:true};buyerProfile.pausedSearch=false;
 if(sellerLookup.stage)sellerBrainPause('buyer');if(state.propertyMemory)state.propertyMemory.focus='';
 unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none',searchPrepared:true};state.idxPendingSearch=null;
 sellerTurn(raw);search(spoken);return true;
}
function ownerMixedDetailSearch(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||sellerLookup.stage!=='details'||!sellerLookup.address||ownerShowingActive)return false;
 const t=String(raw||'').trim(),idx=globalThis.ACE_IDX_LINK;
 // Only split a confirmed seller intake + a clearly separate buyer search.
 // The first clause is private existing-property data, not buyer requirements.
 const matches=[...t.matchAll(/(?:^|[.!?;]|\b(?:but|actually|now|also)\b)\s*(?:(?:actually|now|okay|and|but|also)[, ]+)*(?:(?:let[’']s|can (?:we|you)|i (?:want|would like|need) to)\s+)?(?:search(?: for| in| around| near)?|look (?:in|at|for|around|near)|show (?:me|us)|find (?:me|us)|browse)\b/gi)];
 for(const m of matches){if(m.index<1)continue;const prefix=t.slice(0,m.index).trim(),suffix=t.slice(m.index).replace(/^[.!?; ,]+/,'').trim();
  if(!prefix||idx.educationQuestion(suffix)||idx.paused(suffix)||!idx.extract(suffix).city)continue;
  const first=prefix.split(/\b(?:i(?:'m|’m| am) also thinking about buying|we(?:'re|’re| are) also thinking about buying|i (?:also )?want to buy|we (?:also )?want to buy)\b/i)[0];
  const f=collectSellerFacts(first,sellerLookup.facts||{},sellerLookup.detailKey||'');
  if(JSON.stringify(f)===JSON.stringify(sellerLookup.facts||{}))continue;
  sellerLookup.facts=f;saveValuationMemory();sellerBrainPause('buyer');sellerLookup.cma=null;
  if(state.propertyMemory)state.propertyMemory.focus='';state.idxPendingSearch=null;spokenBudgetDraft=null;spokenBudgetRetry=false;
  if(state.paymentPlan)state.paymentPlan.active=false;
  unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none',searchPrepared:true};
  const scoped=idx.ownerSearchPriceText(suffix,buyerProfile.preferences||{},'');sellerTurn(raw);search(scoped);return true;
 }
 return false;
}
// A direct answer to the seller discovery question is a local estimate
// request, not a generic refusal and not consent to send an agent CMA.
function aceaiFaqItem(raw){
 const t=String(raw||'').trim().toLowerCase().replace(/[’‘]/g,"'").replace(/^(?:(?:hey ace|hey ace ai|ace ai|ace|hey|uh|um|well|yeah|okay|ok|please)[,. ]+)+/i,'').replace(/[.!?, ]+$/,'');
 return ACEAI_FAQ.find(x=>x.question.toLowerCase().replace(/[.!?, ]+$/,'')===t||x.patterns.some(p=>new RegExp(p,'i').test(t)))||null;
}
function ownerFaqTurn(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 const item=aceaiFaqItem(raw);if(!item)return false;
 // No tool, referral, model, or submission. The fixed response is visible and
 // spoken using the already-authorized owner voice, subject to existing caps.
 state.journeyOffer=null;state.loanOfficerOffer=false;unifiedConversation.pending='none';sellerTurn(raw);
 sellerReply(item.answer,{forceSpeech:true,spokenFallback:item.answer});return true;
}
function ownerSellerValueChoice(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||sellerLookup.stage||ownerShowingActive||!sellerLookup.known||sellerLookup.brainGoal!=='seller'||ownerSellerBuyerPivot(raw)||sellerConsentHold(raw))return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'").replace(/^(?:(?:yeah|yes|yep|well|uh|um|actually|okay|ok|for now)[,. ]+)*/i,'').replace(/[.!?, ]+$/,'');
 const simple=/^(?:(?:just|only) (?:the )?(?:value|valuation|estimate)|(?:the )?(?:value|valuation|estimate) first|(?:i(?:'m| am)?|we(?:'re| are)?)?\s*(?:(?:just|only)\s+)?(?:trying|looking|want|would like|need)\s+to\s+(?:(?:find(?: out)?|know|see|understand|get)\s+(?:(?:the|its)\s+)?(?:value|valuation|estimate)|(?:find(?: out)?|know|see|understand)\s+(?:how much|what)\s+(?:it|the (?:house|home|property))(?:'s| is| would be)\s+worth)(?:\s+(?:first|for now|right now))?)$/i.test(t);
 if(!simple)return false;
 if(sellerLookup.address||sellerLookup.pausedAddressCandidate)return resumeKnownSeller(raw,true);
 delete state.pendingMonthlyTarget;if(state.paymentPlan)state.paymentPlan.active=false;resetOwnerShowing();spokenBudgetDraft=null;spokenBudgetRetry=false;state.idxPendingSearch=null;
 unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
 sellerTurn(raw);askSellerAddressBrain();return true;
}
function ownerSellerOpening(t){
 if(!unifiedMode||!widgetMode||sellerConsentHold(t)||sellerBuyerPivot(t)||explicitOwnerValuation(t)||wantsCmaRequest(t))return false;
 const clean=String(t).trim().replace(/[’‘]/g,"'").replace(/^(?:(?:yeah|yes|yep|well|uh|um|actually|okay|ok|maybe)[,. ]+)+/i,'');
 if(!/^(?:(?:i|we)(?:'m|'re|'d| am| are| would)?\s+)?(?:(?:thinking (?:of|about)|considering|looking to|looking at|looking about|planning to|want to|need to|like to|ready to|going to|gonna)\s+)?sell(?:ing)?\s+(?:a|my|our|the)\s+(?:home|house|property)[.!?, ]*$/i.test(clean))return false;
 delete state.pendingMonthlyTarget;if(state.paymentPlan)state.paymentPlan.active=false;sellerBrainPause('seller');sellerLookup.known=true;sellerLookup.brainGoal='seller';
 const remembered=rememberSellerContext(clean,sellerLookup);sellerLookup.intent=remembered.intent;sellerLookup.timeline=remembered.timeline;if(/\b(?:my|our) (?:home|house|property)\b/i.test(clean))sellerLookup.propertyRole='owner';
 resetOwnerShowing();spokenBudgetDraft=null;spokenBudgetRetry=false;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
 sellerTurn(t);sellerReply('Got it. Do you have a timeline in mind, or are you mainly trying to understand the value first?');return true;
}
// Own-property details often arrive before the address or after a detour.
// Capture only explicit statements in a seller conversation, never hypothetical
// improvements or features of a home they are shopping for. Keep values local.
function rememberVolunteeredSellerDetails(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||!['',null,'address'].includes(sellerLookup.stage||null)||ownerSellerBuyerPivot(raw))return false;
 const t=String(raw||'').trim().replace(/^(?:(?:yeah|yes|yep|okay|ok|well|uh|um|actually|hang on|hold on|wait)[,. ]+)+/i,'');
 if(!t||parseSellerAddress(t)||partialSellerAddress(t)||publicPrivateInput(t)||/\b(?:another|different|new) (?:home|house|property|address)\b/i.test(t))return false;
 const sellerContext=sellerLookup.known&&sellerLookup.brainGoal==='seller'||unifiedConversation.goal==='seller'||/\b(?:my|our) (?:home|house|property)\b/i.test(t)&&/\b(?:sell|selling|list|listing|value|worth)\b/i.test(t);
 if(!sellerContext||/^(?:what|why|how|if|would|could|can|should|does|do|is|are|will|when|where)\b/i.test(t)||/\b(?:what if|if (?:i|we)|might|could|might want to|thinking (?:about|of)|planning to|want to|need to|have to|going to|considering) (?:add|replace|remodel|renovate|upgrade|build|install|repair)\b/i.test(t))return false;
 const statement=t.split(/\b(?:what|why|how|can you|could you|should i|should we|would it|does it|do i|do we)\b/i)[0].trim();
 if(!statement)return false;
 const next=collectSellerFacts(statement,sellerLookup.facts||{});
 const factChange=JSON.stringify(next)!==JSON.stringify(sellerLookup.facts||{});
 // Explicit ages or current system condition, not a mention in passing.
 const roof=/\b(?:roof|roofing|shingles)\b.{0,45}\b(?:original|new|old|years?|months?|replaced|installed|unknown|not sure)\b|\b(?:replaced|installed|fixed)\b.{0,20}\b(?:roof|roofing|shingles)\b/i.test(statement);
 const ac=/\b(?:a\.?c\.?|hvac|air conditioning|air conditioner|heat pump|furnace)\b.{0,45}\b(?:original|new|old|years?|months?|replaced|installed|unknown|not sure)\b|\b(?:replaced|installed|fixed)\b.{0,20}\b(?:a\.?c\.?|hvac|air conditioning|air conditioner|heat pump|furnace)\b/i.test(statement);
 const upgrades=!/\b(?:never|haven.t|have not|didn.t|did not|not)\b.{0,25}\b(?:remodeled|renovated|upgraded|updated|replaced|installed)\b/i.test(statement)&&/\b(?:remodeled|renovated|upgraded|updated|replaced|installed)\b.{0,35}\b(?:kitchen|bathroom|bath|flooring|floors|cabinets|countertops|windows|solar)\b|\b(?:kitchen|bathroom|flooring|floors|cabinets|countertops|windows|solar)\b.{0,30}\b(?:remodeled|renovated|upgraded|updated|replaced|installed)\b|\bnew (?:flooring|floors|cabinets|countertops|windows)\b/i.test(statement);
 if(!factChange&&!roof&&!ac&&!upgrades)return false;
 sellerLookup.facts=next;sellerLookup.known=true;sellerLookup.brainGoal='seller';
 const append=(old,value,max)=>[old,value].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join('; ').slice(0,max);
 if(roof||ac){sellerLookup.systemAges=append(sellerLookup.systemAges,statement,250);if(roof)sellerLookup.roofAnswered=true;if(ac)sellerLookup.acAnswered=true;}
 if(upgrades){sellerLookup.improvements=append(sellerLookup.improvements,statement,350);sellerLookup.upgradesAnswered=true;}
 // Do not swallow a real request or question attached to the statement.
 if(statement!==t&&/\b(?:what|why|how|can you|could you|should|would|does|do)\b/i.test(t.slice(statement.length))||/[?]$/.test(t)||explicitOwnerValuation(t)||wantsCmaRequest(t))return false;
 sellerTurn(raw);unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
 sellerReply(sellerLookup.stage==='address'?'I’ve noted those details. What’s the property address?':'I’ve noted those details. Would you like to start with your home’s value or talk through the selling process?');return true;
}
function ownerAddressAffirmedWithFacts(raw){
 const m=String(raw||'').trim().replace(/[’‘]/g,"'").match(/^((?:yes|yeah|yep|yup|sure)(?:[,. ]+that(?:'s| is) (?:right|correct))?)[,. ]+(?:and(?: also)?|but)[,. ]+(.+)$/i);
 if(!m||/\b(?:address|street number|house number|city|zip|different property|wrong address|not correct)\b/i.test(m[2])||parseSellerAddress(m[2])||ownerSellerBuyerPivot(m[2]))return '';
 if(!Object.keys(collectSellerFacts(m[2],{})).length)return '';
 return m[2];
}
// Preserve confirmed seller facts through natural self-corrections. A late
// correction without the repeated unit refers to the stated field, not the
// next question ACE happened to ask. No private details go to the model.
function ownerSellerFactRecovery(t){
 const pending=state.sellerFactClarify;delete state.sellerFactClarify;
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||!sellerLookup.known||ownerSellerBuyerPivot(t)||parseSellerAddress(t)||partialSellerAddress(t)||sellerConsentHold(t))return false;
 const ownContext=sellerLookup.brainGoal==='seller'||sellerLookup.stage==='details'||/\b(?:my|our) (?:home|house|property)\b/i.test(t);
 if(!ownContext||!['details',null,''].includes(sellerLookup.stage||null))return false;
 const n=normalizeSellerNumbers(t).replace(/[’‘]/g,"'");
 const fields=[['beds','bedrooms','bedrooms?|beds?'],['baths','bathrooms','bathrooms?|baths?'],['stories','stories','stor(?:y|ies)|levels?|floors?'],['garage','garage spaces','car(?:s)? garage|garage spaces?|carport spaces?']];
 const requested=fields.filter(([, , re])=>new RegExp('\\b(?:'+re+')\\b').test(n));
 const recordFact=(field,label,value)=>{
  sellerLookup.facts={...sellerLookup.facts,[field]:value};sellerTurn(t);
  const next=nextSellerFact(sellerLookup.facts);
  if(next){sellerLookup.stage='details';sellerLookup.detailKey=next.key;sellerReply('Got it. I’ve corrected '+label+' to '+value+'. '+next.question,{spokenFallback:next.question});}
  else{sellerReply('Got it. I’ve corrected '+label+' to '+value+'.',{silent:true});advanceSellerDetails();}
  return true;
 };
 if(pending&&pending.address===sellerLookup.address&&sellerLookup.stage==='details'){
  const resolved=fields.find(([k])=>k===pending.field);
  const bare=n.match(/^(?:(?:yes|yeah|okay|ok|actually|sorry|it(?:'s| is)|make it)\s+)*(\d{1,2}(?:\.\d+)?)[.!? ]*$/i);
  if(resolved&&bare){const [field,label]=resolved,v=Number(bare[1]);if(v>=0&&v<=(field==='stories'?10:field==='garage'?20:30)&&(field==='baths'||Number.isInteger(v)))return recordFact(field,label,bare[1]);}
  if(resolved&&/^(?:not sure|i don.t know|unknown|no idea|skip)[.!? ]*$/i.test(n))return recordFact(resolved[0],resolved[1],'Unknown');
 }

 const recall=/\b(?:what|how many|remind me|repeat|read back)\b/i.test(t)&&/\b(?:did i (?:say|tell|give)|i (?:said|told|gave)|what did i|remind me|repeat|read back)\b/i.test(t);
 if(recall&&requested.length){
  sellerTurn(t);const facts=sellerLookup.facts||{};
  const reply=requested.map(([field,label])=>facts[field]&&facts[field]!=='Unknown'?'You told me '+facts[field]+' '+label+'.':'I don’t have a confirmed '+label+' answer yet.').join(' ');
  sellerReply(reply,{spokenFallback:'I’ve put the details in the conversation so you can review them.'});return true;
 }
 if(sellerLookup.stage!=='details'||requested.length!==1||/\b(?:what|how|why|would|could you|can you|does|should)\b/i.test(n))return false;
 const [field,label,re]=requested[0],number='(\\d{1,2}(?:\\.\\d+)?)';
 const mentions=[...n.matchAll(new RegExp('\\b'+number+'\\s*[- ]?\\s*(?:'+re+')\\b','g'))];
 const revise=/\b(?:actually|sorry|correction|rather|instead|no wait|hold on|wait|not|no not)\b/i.test(n);
 const uncertain=/\b(?:or|maybe|might be|not sure|i think|i believe|possibly)\b/i.test(n)&&/\d/.test(n);
 if(!revise&&!uncertain&&mentions.length<2)return false;
 const askCorrection=()=>{state.sellerFactClarify={field,address:sellerLookup.address};sellerTurn(t);sellerReply('I heard more than one possible '+label+' answer. Which is correct?',{spokenFallback:'Sorry, I didn’t understand that. Could you say it again?'});return true;};
 if(uncertain){return askCorrection();}
 let value=null;
 // A trailing correction can omit the field if the earlier phrase explicitly
 // identified it. "Three bathrooms, sorry two and a half" means baths.
 const split=n.match(/\b(?:actually|sorry|correction|rather|instead|no wait|hold on|wait)[, ]+(.+)$/i);
 if(split){const tail=split[1].trim().match(new RegExp('^(?:it(?:\'s| is) |make it |i meant )?'+number+'(?:\\s*[- ]?\\s*(?:'+re+'))?[.!? ]*$','i'));if(tail)value=tail[1];}
 if(value===null&&mentions.length===2){
  const first=mentions[0],second=mentions[1],before=n.slice(0,first.index),between=n.slice(first.index+first[0].length,second.index);
  if(/\b(?:not|no not)\s*$/.test(before)||/\b(?:actually|sorry|correction|rather|instead|no wait|hold on|wait)\b/.test(between))value=second[1];
  else if(/\bnot\s*$/.test(between))value=first[1];
 }
 if(value===null&&mentions.length===1){
  const m=mentions[0],before=n.slice(0,m.index),after=n.slice(m.index+m[0].length);
  if(!/\b(?:not|no not)\s*$/.test(before)&&/^\s+not\s+\d+(?:\.\d+)?[.!? ]*$/.test(after))value=m[1];
  else if(!/\b(?:not|no not)\b/i.test(n))return false;
 }
 if(value===null)return askCorrection();
 const v=Number(value),limit=field==='stories'?10:field==='garage'?20:30;
 if(!Number.isFinite(v)||v<0||v>limit||(field!=='baths'&&!Number.isInteger(v)))return askCorrection();
 return recordFact(field,label,value);
}
function ownerSellerStreetNumberCorrection(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||(!sellerLookup.stage&&sellerLookup.brainGoal!=='seller')||ownerSellerBuyerPivot(t))return false;
 const m=String(t||'').trim().match(/^(?:(?:actually|sorry|no|correction)[,. ]+)?(?:(?:change|correct|update) (?:the |my )?)?(?:the |my )?(?:street|house|address) number (?:is|was|should be|to)\s+([1-9]\d{0,7})[.!?, ]*$/i);
 const addr=sellerLookup.pendingAddress||sellerLookup.address||sellerLookup.addressNumberConflict?.address;
 if(!m||!addr||!/^\d+\s/.test(addr))return false;
 const candidate=addr.replace(/^\d+/,m[1]);sellerTurn(t);sellerLookup.addressNumberConflict=null;
 if(/^cma/.test(sellerLookup.stage||'')){confirmOwnerCmaAddress(candidate,sellerLookup.address||'');return true;}
 confirmAzAddress(candidate);return true;
}
function ownerBuilderEducation(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||ownerShowingActive||publicPrivateInput(t)||!/\b(?:builder|new build|new construction)\b/i.test(t)||!/\b(?:agent|representation|realtor)\b/i.test(t)||!/\b(?:can i|could i|do i have to|must i|have to use|required to use|need to use|my own agent|independent representation)\b/i.test(t)||/\b(?:show|search|find)\b.{0,35}\b(?:homes|listings|properties)\b/i.test(t))return false;
 sellerTurn(t);sellerReply('The builder’s on-site sales representative works for the builder. You can ask about having your own independent buyer’s agent. Builders can have registration and compensation policies, especially if you visited before bringing your agent, so clarify those in writing before signing anything. Don’t assume the builder will pay your agent or that you have to use the builder’s representative. Confirm your agreement with a licensed real estate professional.');return true;
}
// Arizona buyer may remain unrepresented, or choose limited dual agency.
// Compensation is negotiated in writing, never inferred from the listing.
// Seller fees are a brokerage/marketing question, not an IDX search.
function ownerSellerCompensationEducation(raw){
 if(!globalThis.ACE_PRODUCTION_LIVE||!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||state.buyerCmaDraft||privateAgentRequest||publicPrivateInput(raw))return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'"),idx=globalThis.ACE_IDX_LINK,pending=state.sellerCommissionOffer;
 const amount=/\b(?:charge|fee|fees|commission|commissions|compensation|brokerage rate|listing rate|packages?|pricing)\b/i.test(t)||/\b(?:pay|cost)\b.{0,35}\b(?:agent|broker)\b/i.test(t)||/\b(?:agent|broker)\b.{0,35}\b(?:pay|cost)\b/i.test(t);
 const seller=/\b(?:listing (?:a|my|our|the) (?:home|house|property)|listing (?:fee|fees|commission|commissions|agent|broker)|list (?:my|our|a|the) (?:home|house|property)|sell(?:ing)? (?:my|our|a|the) (?:home|house|property)|you (?:sell|list)|seller(?:'s)? (?:agent|broker|commission|fee)|when (?:listing|selling))\b/i.test(t);
 const buyer=/\b(?:buyer(?:'s)?[- ](?:agent|broker)|buying a home|buyer agreement)\b/i.test(t);
 if(amount&&!seller&&!buyer&&!pending&&!['buyer','seller','both'].includes(unifiedConversation.goal)&&/\b(?:you charge|your (?:commission|fee)|what do you charge|how much do you charge)\b/i.test(t)){sellerTurn(raw);sellerReply('Do you mean the fee to list and sell your home, or compensation for a buyer’s agent? All commissions are negotiable.');return true;}
 if(/\b(?:community heroes|community hero|hero reward|hero savings)\b/i.test(t)){state.sellerCommissionOffer=false;return false;}
 if(pending&&idx.searchOfferAcceptance(t)){
  state.sellerCommissionOffer=false;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
  if(pending==='hero'){privateHero={active:true,offered:true,declined:false,stage:'offer',mode:'sell',...(privateHero.category?{category:privateHero.category}:{}),...(privateHero.noContact?{noContact:true}:{})};sellerTurn(raw);sellerReply(HERO_TERMS+' '+HERO_OFFER,{render:heroLink,spokenFallback:HERO_TERMS+' '+HERO_OFFER});return true;}
  return beginAgentContact(t,'','Selling a home — discuss listing services and negotiated compensation');
 }
 if(pending&&idx.ownerSearchDecline(t)){sellerTurn(raw);if(pending==='hero'){privateHero.declined=true;state.sellerCommissionOffer=false;sellerReply('No problem. If you ever want exact pricing, an ADT Realty agent can explain the listing package options and prepare a written proposal.');return true;}state.sellerCommissionOffer=false;sellerReply('No problem. You can keep asking questions without any obligation.');return true;}
 if(!(amount&&(seller||(!buyer&&pending)||!buyer&&unifiedConversation.goal==='seller'&&/\b(?:commission|fee|fees|charge|compensation)\b/i.test(t)))){state.sellerCommissionOffer=false;return false;}
 if(/\b(?:show|search|browse|find|look at)\b.{0,30}\b(?:homes|houses|listings|properties)\b/i.test(t)){state.sellerCommissionOffer=false;return false;}
 state.buyerCompensationOffer=false;state.idxPendingSearch=null;state.journeyOffer=null;state.loanOfficerOffer=false;privateAgentOffer=false;const heroNudge=!pending&&!privateHero.declined&&!privateHero.noContact;state.sellerCommissionOffer=heroNudge?'hero':'agent';spokenBudgetDraft=null;spokenBudgetRetry=false;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
 sellerTurn(raw);sellerReply(!heroNudge?'I understand you want an actual number before deciding. ADT Realty offers multiple listing-service packages and pricing options, so it depends on your circumstances and the services you need. All commissions are negotiable. An agent can discuss the options and give you a written proposal showing the services and agreed fee. Would you like to speak with an ADT Realty agent about the packages?':'It really depends on your situation. ADT Realty offers several listing-service packages and pricing options, and all real estate commissions are negotiable, not set by law. You may also qualify for our Community Heroes Reward, which could help reduce your costs. Would you like me to explain that program?',{source:{label:'ADT Realty Community Heroes Reward',url:'https://www.adtrealtyaz.com/hero'}});return true;
}
function ownerBuyerCompensationEducation(raw){
 if(!globalThis.ACE_PRODUCTION_LIVE||!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||sellerLookup.stage||state.buyerCmaDraft||privateAgentRequest||publicPrivateInput(raw))return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'"),idx=globalThis.ACE_IDX_LINK,pending=state.buyerCompensationOffer;
 if(/\b(?:my listing agent|i am selling|i'm selling|selling my|sell my|listing commission|as a seller|seller paying my listing agent)\b/i.test(t)){state.buyerCompensationOffer=false;return false;}
 const direct=(/\b(?:buyer(?:'s)?[- ](?:agent|broker)(?:'s)?|buyer's representation)\b/i.test(t)||['buyer','both'].includes(unifiedConversation.goal)&&/\bmy agent\b/i.test(t))&&/\b(?:pay|payment|fee|fees|commission|compensation|cost|charge|out of pocket|free|shortfall|difference|waiv|cover)\b/i.test(t);
 const follow=pending&&/\b(?:pay|payment|fee|fees|commission|compensation|cost|charge|out of pocket|free|shortfall|difference|waiv|cover|new rules)\b/i.test(t);
 if(pending&&idx.searchOfferAcceptance(t)){
  state.buyerCompensationOffer=false;sellerTurn(raw);sellerReply('For example, if your written agreement sets a fee of $10,000 and the seller agrees to pay $8,000, you could owe the $2,000 difference unless your broker agrees to another arrangement. Before signing, ask your agent whether you can negotiate a written cap or no out-of-pocket fee, or make a purchase offer requesting the seller cover the agreed compensation. The agent and seller must each agree to their respective terms. No payment amount or source is guaranteed.',{source:{label:'NAR consumer guide to written buyer agreements',url:'https://www.nar.realtor/the-facts/consumer-guide-to-written-buyer-agreements'}});return true;
 }
 if(!direct&&!follow){state.buyerCompensationOffer=false;return false;}
 if(/\b(?:show|search|find|browse|look at)\b.{0,30}\b(?:homes|houses|listings|properties)\b/i.test(t)){state.buyerCompensationOffer=false;return false;}
 state.buyerCompensationOffer=true;state.journeyOffer=null;state.loanOfficerOffer=false;privateAgentOffer=false;sellerTurn(raw);
 sellerReply(pending?'Absolutely. All commissions are negotiable. You can ask your agent to agree to a written arrangement with no out-of-pocket fee or a cap before signing, and negotiate seller-paid compensation in your offer. That only works if the broker agrees to the arrangement and the seller agrees to the payment. Would you like a quick example?':'I understand wanting independent representation without an unexpected fee. All real estate commissions are negotiable and are not set by law. Your buyer-agent compensation is what you and your agent agree to in writing. You can ask the seller to pay some or all of it as part of your offer, or the listing broker may offer compensation with the seller’s approval. It is not guaranteed, and you could owe any difference depending on your agreement. You can discuss a written arrangement with your agent that limits your out-of-pocket cost before signing. Would you like an example of how that works?',{source:{label:'NAR guide to negotiating buyer agreements',url:'https://www.nar.realtor/the-facts/consumer-guide-to-negotiating-written-buyer-agreements'}});return true;
}
function ownerDirectListingEducation(raw){
 if(!globalThis.ACE_PRODUCTION_LIVE||!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||publicPrivateInput(raw)||state.buyerCmaDraft||privateAgentRequest)return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 if(/\b(?:my listing agent|i am selling|my home is listed|outside arizona|in (?:texas|california|florida|new york))\b/i.test(t))return false;
 const direct=/\b(?:listing agent|listing broker|seller's agent|seller's broker|seller agent)\b/i.test(t)&&/\b(?:can|could|should|may|do i|do we|what if|instead|only|direct(?:ly)?|without|represent|work with|go to|contact|talk to|buy through|sign|show|tour)\b/i.test(t);
 const both=/\b(?:dual agency|dual representation|limited representation|represent (?:both|the buyer and seller|the seller and buyer|me and the seller|the seller and me))\b/i.test(t)&&/\b(?:what|how|can|could|does|do|explain|is|would|should)\b/i.test(t);
 if(!direct&&!both)return false;
 if(!both&&!/\b(?:i|we|me|us|buyer|buyers|my|our)\b/i.test(t))return false;
 if(sellerLookup.stage&&unifiedConversation.goal==='seller')return false;
 sellerTurn(raw);state.journeyOffer=null;privateAgentOffer=false;
 sellerReply('Yes, you can approach the listing agent directly. If they’re acting only for the seller, they may show you the home with the seller’s authorization and you can remain unrepresented; they still must deal fairly and disclose material facts. They are not your independent advocate. In Arizona, the same agent may represent both buyer and seller only with prior written consent from all parties and if the brokerage permits it. Under ARMLS rules, if the agent starts working with you as a buyer, a written buyer agreement is required before touring together. Ask the listing agent to clarify their role and any paperwork before you visit. Separate buyer representation is your choice.',{source:{label:'Arizona licensee duties (R4-28-1101)',url:'https://apps.azsos.gov/public_services/Title_04/4-28.pdf#page=24'}});
 return true;
}
function ownerBrokerSafetyEducation(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||ownerShowingActive||publicPrivateInput(t))return false;
 const question=/\?|\b(?:can|could|what|why|how|does|do|should|tell me|explain)\b/i.test(t);
 const recent=dialogue.slice(-8).map(x=>x.content).join(' ');
 if(question&&/\b(?:sell|transfer|convey)\b.{0,25}\b(?:my|our|their|his|her) (?:half|share|interest|portion)\b|\b(?:my|our) (?:half|share|interest)\b.{0,30}\b(?:sell|transfer)\b/i.test(t)&&/\b(?:inherited|inheritance|heirs?|probate|co.owner|jointly owned|co-owned|tenants in common|sister|brother|sibling)\b/i.test(t+' '+recent)){
  sellerTurn(t);sellerReply('Selling the entire property and transferring your own interest are different. It depends on how title is held, whether the estate has distributed the property, and any agreement or court restrictions. Co-owners may negotiate a buyout or a sale together, and Arizona law also has a court partition process. Have an Arizona real estate or probate attorney review the title and estate documents before deciding. This is general information, not legal advice.',{source:{label:'Arizona partition law, A.R.S. 12-1211',url:'https://www.azleg.gov/ars/12/01211.htm'}});return true;
 }

 if(question&&/\b(?:neighborhoods?|communities|areas|schools?|people|residents)\b/i.test(t)&&/\b(?:safe(?:st|r)?|crime|good schools?|best schools?|demographics|right kind of people|people like (?:me|us)|racial|race|religion|ethnic|national origin|families with children|no (?:children|kids)|protected characteristic)\b/i.test(t)){
  sellerTurn(t);sellerReply('I can help you compare objective property features and point you to independent local police crime data or school district information. I won’t rank neighborhoods by the people who live there or give a subjective safety guarantee. You can review the same reliable data for any area and decide what fits your needs.',{source:{label:'HUD guidance on neighborhood and school data',url:'https://www.hud.gov/news/hud-no-26-028'}});return true;
 }
 if(question&&/\b(?:gift|gifted|gift funds|gift letter)\b/i.test(t)&&/\b(?:repay|repayment|pay (?:him|her|them|it|the money) back|pay back|loan|borrow)\b/i.test(t)){
  sellerTurn(t);sellerReply('If repayment is expected, do not describe the money as a gift or sign a gift letter saying otherwise. Tell your lender about the expected repayment before applying or closing. Gift-fund and borrowing rules depend on the loan program; your lender can explain what is allowed and how it must be documented.',{source:{label:'Fannie Mae personal-gift documentation',url:'https://selling-guide.fanniemae.com/sel/b3-4.3-04/personal-gifts'}});return true;
 }
 if(question&&/\bbasement\b/i.test(t)&&/\b(?:count(?:s|ed)? as|classified as|another story|second story|square footage|above.grade|below.grade|two stor(?:y|ies))\b/i.test(t)&&!/\b(?:show|search|find|filter|remove|add)\b.{0,35}\b(?:homes|listings|properties|filter|basement)\b/i.test(t)){
  sellerTurn(t);sellerReply('A basement and the number of above-ground stories are different things. A single-story home can have a basement. Finished below-grade space can contribute to value but is generally reported separately from above-grade living area in appraisals. Check the listing’s exterior-story and basement fields, assessor details, and the actual appraisal rather than assuming they count alike.',{source:{label:'Fannie Mae appraisal reporting guidance',url:'https://selling-guide.fanniemae.com/sel/b4-1.3-05/improvements-section-appraisal-report'}});return true;
 }
 return false;
}
function ownerOfferEducation(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||ownerShowingActive||publicPrivateInput(t)||!/\b(?:offer|bid)\b/i.test(t)||!/\b(?:under|below|less than|lower than)\b/i.test(t)||!/\b(?:asking price|list price|listed price|price is too high|too much|off the price)\b/i.test(t)||!/\b(?:can i|could i|should i|would you|what if)\b/i.test(t))return false;
 sellerTurn(t);sellerReply('Yes, you can offer less than the list price. I wouldn’t choose a discount just from the asking price alone. Look at comparable sales, condition, competition and the seller’s situation with your agent; then decide what price and terms make sense for you. The seller can accept, counter or reject the offer.');return true;
}
function ownerSolarEducation(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||ownerShowingActive||publicPrivateInput(t)||!/\bsolar\b/i.test(t)||!/\b(?:lease[d]?|leasing|owned|own(?:ership)?|paid off|pay(?:ment|ments| off)?|transfer|contract|prepaid)\b/i.test(t)||!/[?]$|\b(?:what if|who (?:pays|has to pay)|what happens|how does|do i have to)\b/i.test(t)||/\b(?:show|find|search|filter|browse)\b.{0,40}\b(?:homes?|houses?|properties|listings)\b/i.test(t))return false;
 if(/\b(?:who (?:pays|has to pay|would pay|should pay|is responsible)|payments? (?:left|remaining)|balance (?:left|remaining))\b/i.test(t)){sellerTurn(t);sellerReply('Don’t assume the remaining solar payments automatically become yours. The solar contract may require approval to transfer it, or the seller may need to pay it off. The purchase agreement can address who pays, so verify the balance and transfer terms with the solar company, your lender and your agent before agreeing.');return true;}
 sellerTurn(t);sellerReply('First verify whether the solar is owned outright, financed, leased, or prepaid. Ask for the actual solar agreement and balance, transfer or qualification requirements, and any payoff or removal terms. Who pays or takes over the agreement depends on the actual contract and what buyer and seller negotiate. Review those documents with your lender and licensed real estate professional before committing.');return true;
}
function ownerFeatureValueEducation(t){
 if(!unifiedMode||!widgetMode||!ownerSellerPropertyTopic(t)||! /\b(?:pool|roof|garage|basement|flooring|renovation|remodel|upgrades?)\b/i.test(t)||!/\b(?:affect|impact|increase|decrease|add to|worth more|worth less|raise|lower)\b/i.test(t)||!/\b(?:value|worth|price)\b/i.test(t)||!/\b(?:does|do|would|will|can|how|is|what|should)\b/i.test(t))return false;
 if(/\b(?:give me|get me|show me|calculate|run|prepare|send)\b.{0,35}\b(?:estimate|valuation|market analysis|cma)\b/i.test(t))return false;
 sellerTurn(t);sellerReply('Features and condition matter. An agent compares similar nearby homes with and without the feature, along with condition, layout and recent sales. It is not a fixed dollar adjustment.');return true;
}
function resumeKnownSeller(t,contextualValueChoice=false){
 if(!unifiedMode||!widgetMode||(!sellerLookup.address&&!sellerLookup.pausedAddressCandidate)||sellerConsentHold(t)||sellerBuyerPivot(t)||parseSellerAddress(t)||partialSellerAddress(t))return false;
 if(/\b(?:different|another|new|wrong)\s+(?:home|house|property|address)\b|\b(?:change|correct|update)\s+(?:the |my |our )?address\b|\b(?:haven.t|didn.t|did not|never) (?:give|given|tell|say|provide)\b/i.test(t))return false;
 const addressReminder=/\b(?:already|before|earlier|previously)\b/i.test(t)&&/\b(?:gave|given|told|provided|said|entered|have)\b/i.test(t)&&(/\baddress\b/i.test(t)||sellerLookup.stage==='address'||sellerLookup.stage==='details'||sellerLookup.brainGoal==='buyer');
 const valuationReturn=(sellerLookup.brainGoal==='buyer'||unifiedConversation.goal==='buyer'||sellerLookup.stage==='address'||!sellerLookup.stage||/\b(?:go back|return|resume|back)\b/i.test(t))&&(contextualValueChoice||explicitOwnerValuation(t)||/\b(?:go back|return|resume|back)\b.{0,45}\b(?:value|valuation|estimate)\b.{0,25}\b(?:my|our)\s+(?:home|house|property)\b/i.test(t))&&!wantsCmaRequest(t);
 if(!addressReminder&&!valuationReturn)return false;
 if(/\b(?:repeat|read back|what address|which address|down payment|mortgage|payment|interest rate|budget)\b/i.test(t)&&!explicitOwnerValuation(t))return false;
 delete state.pendingMonthlyTarget;if(state.paymentPlan)state.paymentPlan.active=false;resetOwnerShowing();spokenBudgetDraft=null;spokenBudgetRetry=false;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};
 sellerLookup.brainGoal='seller';sellerLookup.known=true;sellerTurn(t);
 if(sellerLookup.pausedAddressCandidate){const candidate=sellerLookup.pausedAddressCandidate;sellerLookup.pausedAddressCandidate='';confirmAzAddress(candidate);return true;}
 if(sellerLookup.status==='success'){sellerLookup.stage=null;sellerReply('Your automated estimate is already shown above. If you want a new estimate for a different property, tell me its address.');return true;}
 const next=nextSellerFact(sellerLookup.facts);
 if(next){sellerLookup.stage='details';sellerLookup.detailKey=next.key;sellerReply('I still have the address you gave me. '+next.question);return true;}
 openRprLookup(sellerLookup.address);return true;
}
// Read back only the currently displayed listing's explicitly requested fact.
// This route precedes search-filter and model interpretation; output is local.
const LISTING_FACT_NAMES={dom:'Days on market',onmarket:'On market date',price:'List price',beds:'Bedrooms',baths:'Bathrooms',sqft:'Living area',year:'Year built',pool:'Private pool',garage:'Garage spaces',hoa:'HOA fee',hoafreq:'HOA billing frequency',taxes:'Annual property taxes'};
const LISTING_FACT_VALUE={dom:/^(?:\d{1,5}|\d{1,2},\d{3})$/,onmarket:/^\d{4}-\d{2}-\d{2}$/,price:/^\$[\d,]{1,14}$/,beds:/^\d{1,3}$/,baths:/^\d{1,3}(?:\.\d{1,2})?$/,sqft:/^[\d,]{1,12}(?: sq ft)?$/,year:/^\d{4}$/,pool:/^(?:Yes|No)$/,garage:/^\d{1,3}(?:\.\d{1,2})?$/,hoa:/^\$[\d,]{1,12}(?:\.\d{1,2})?$/,hoafreq:/^(?:Monthly|Quarterly|Semi-Annually|Semiannually|Annually|Yearly|Weekly)$/i,taxes:/^\$[\d,]{1,12}(?:\.\d{1,2})?$/};
const LISTING_READ_SCREEN='I’ve put the listing information in our conversation.';
const LISTING_READ_SELECT='Open the home you mean, then I can read the information shown on that listing.';
const LISTING_READ_MISSING='That information is not shown on the selected listing, so I don’t want to guess.';
let listingReadNonce=0,listingReadPending=null;
function requestedListingFacts(t){
 if(/\b(?:my|our) (?:home|house|property|listing)\b|\b(?:show|search|find|list|filter) (?:me |us )?(?:all |only |some )?(?:homes|houses|properties|listings)\b|\b(?:on the market|days on market) (?:for )?(?:over|under|more than|less than|at least|at most)\b|\bhow many (?:homes|houses|properties|listings)\b|\bwhich (?:of (?:these|those|them)|ones|homes|houses|listings|properties)\b/i.test(t))return [];
 if(/\b(?:what if|can i offer|could i offer|should i offer|would you offer|how (?:do|can|should|would) (?:i|we) (?:offer|negotiate|lower)|if (?:the|this|that) (?:asking|list) price)\b/i.test(t))return [];
 if(!/\b(?:how (?:many|much|long|old|big)|what(?:'s|’s| is| are| was)?|when was|does (?:it|this|that)|is there|tell me|do (?:we|you) know|can you tell me)\b|\?$/i.test(t))return [];
 const fields=[];
 if(/\b(?:days on (?:the )?market|how (?:long|many days).{0,45}(?:listed|on (?:the )?market)|how long has (?:it|this|that|the (?:house|home|property)) been (?:up|for sale)|\bDOM\b)/i.test(t))fields.push('dom');
 if(/\b(?:when (?:did|was|has).{0,35}(?:listed|go on (?:the )?market|put on (?:the )?market)|on market date|listing date)\b/i.test(t))fields.push('onmarket');
 if(/\b(?:asking price|list price|price of (?:it|this|that|the home)|how much (?:are they asking|is it listed for|is (?:this|that|the) (?:home|house|property) listed for)|what(?:'s|’s| is) (?:the )?price)\b/i.test(t))fields.push('price');
 if(/\b(?:how many (?:bedrooms?|beds)|(?:number of|what are the) (?:bedrooms?|beds))\b/i.test(t))fields.push('beds');
 if(/\b(?:how many (?:bathrooms?|baths)|number of (?:bathrooms?|baths)|how many (?:bedrooms?|beds) and (?:bathrooms?|baths))\b/i.test(t))fields.push('baths');
 if(/\b(?:square (?:feet|footage)|sq\.?\s*ft|living area|how big (?:is|was) (?:it|the (?:house|home)))\b/i.test(t))fields.push('sqft');
 if(/\b(?:when was .{0,30}built|year built|what year .{0,30}built|how old is (?:it|the (?:house|home)))\b/i.test(t))fields.push('year');
 if(/\b(?:does (?:it|this|that|the home) have (?:a |private )?pool|is there a (?:private )?pool)\b/i.test(t))fields.push('pool');
 if(/\b(?:how many garage (?:spaces|bays)|how big is the garage|garage spaces)\b/i.test(t))fields.push('garage');
 if(/\b(?:HOA (?:fee|dues|cost)|how much (?:is|are) (?:the )?HOA)\b/i.test(t)){fields.push('hoa');if(/\b(?:a month|monthly|per month|quarterly|annually|yearly|frequency|how often)\b/i.test(t))fields.push('hoafreq');}
 if(/\b(?:property taxes|annual taxes|how much are (?:the )?taxes)\b/i.test(t))fields.push('taxes');
 return fields.slice(0,4);
}
// A fully specified address plus an availability question is a new read-only
// goal, not a correction to the seller's pending valuation address. Route it
// before all intake or listing-detail adapters. Never send either address to AI.
function ownerPropertyStatusIntent(raw){
 const text=cleanSellerAddress(raw),t=String(raw||'').trim().replace(/[’‘]/g,"'");
 if(!(/\b(?:up for sale|on (?:the )?market|for sale|currently listed|still listed|active listing|still available|currently available|is listed|is available|available for purchase)\b/i.test(t)||/\b(?:is|was|check if|see if|know if)\b.{0,135}\b(?:listed|active|available)[?.! ]*$/i.test(t))||/\b(?:not for sale|don't want to (?:buy|sell)|do not want to (?:buy|sell)|put (?:my|our) (?:home|house|property) (?:up )?for sale|list (?:my|our) (?:home|house|property))\b/i.test(t))return null;
 // Extract the address span independently of whether the user puts the
 // availability question before, after, or in a separate sentence.
 const street=ownerShowingAddress(text);if(street&&/^[1-9]\d{0,7}\s/.test(street)){
  const tail=text.slice(text.indexOf(street)+street.length).replace(/^[, .!?]+/,'').replace(/^(?:in|located in)\s+/i,'');
  const city=globalThis.ACE_IDX_LINK.cities.slice().sort((a,b)=>b.length-a.length).find(x=>new RegExp('^'+x+'(?:\\b|$)','i').test(tail));
  if(city){
   const region=tail.slice(city.length).trim().replace(/^,\s*/,'');
   const state=region.match(/^(?:([A-Z]{2})(?:\b|$)|([A-Za-z ]+)(?:,|\d{5}|[.!?]|$))/);
   // If a recognized US state follows the city, don't assume Arizona.
   const st=state&&String(state[1]||state[2]||'').trim().toLowerCase();
   if(st&&((Object.values(US).map(x=>x.toLowerCase()).includes(st)&&st!=='az')||(Object.hasOwn(US,st)&&US[st]!=='AZ')))return {invalid:true};
   return {street,city};
  }
 }
 const cut=text.replace(/\s+(?:(?:is|was|still|currently|already|now)\s+)*(?:up for sale|on (?:the )?market|for sale|currently listed|still listed|active listing|still available|currently available|listed|active|available for purchase|available)\b.*$/i,'').trim();
 const clean=cut.replace(/[?.!, ]+$/,'').replace(/\s+(?:in|located in)\s+/i,', ');
 const full=parseSellerAddress(clean)||parseSellerAddress(clean+', Arizona');
 if(full){const [street,city,region]=full.split(',').map(x=>x.trim());if(!/^AZ(?:\s+\d{5})?$/.test(region)||!globalThis.ACE_IDX_LINK.canonicalCities(city))return {invalid:true};return {street,city};}
 if(/\b[1-9]\d{0,7}\s+[A-Za-z]/.test(t))return {invalid:true};
 if(/\b(?:is|was|check|see|know)\b/i.test(t)&&/\b(?:it|(?:that|this|the|my|our) (?:home|house|property|one|address))\b/i.test(t)){
  const m=state.propertyMemory,own=/\b(?:my|our) (?:home|house|property)\b/i.test(t),record=m?.records[own?m.owner:m.focus];
  const address=record?.address||(!own?sellerLookup.address:'');
  if(address){const [street,city,region]=address.split(',').map(x=>x.trim());if(street&&city&&/^AZ(?:\s+\d{5})?$/.test(region||'')&&globalThis.ACE_IDX_LINK.canonicalCities(city))return {street,city};}
 }
 return null;
}
function pauseSellerForPropertyQuestion(raw){
 if(!sellerLookup.stage)return;
 if(sellerLookup.stage==='addressConfirm'&&sellerLookup.pendingAddress&&!sellerLookup.addressNumberConflict){
  const pending=sellerLookup.pendingAddress;
  const prefix=String(raw||'').trim().split(/\b(?:but|actually|now|before that|can i ask|i want to ask)\b/i)[0].replace(/[,. ]+$/,'');
  if(ownerReadbackYes(prefix,true)){
   if(sellerLookup.address&&sellerLookup.address.toLowerCase()!==pending.toLowerCase()){sellerLookup.facts={};sellerLookup.status=null;sellerLookup.improvements='';sellerLookup.systemAges='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;}
   sellerLookup.address=pending;sellerLookup.pausedAddressCandidate='';
  }else if(!/\b(?:no|nope|wrong|incorrect|not correct)\b/i.test(prefix))sellerLookup.pausedAddressCandidate=pending;
 }
 saveValuationMemory();const saved=sellerLookup.cmaDisposition==='saved';sellerBrainPause('buyer');sellerLookup.cma=null;if(!saved&&sellerLookup.cmaDisposition==='requested')sellerLookup.cmaDisposition='held';if(sellerLookup.agentReview?.status==='offered')sellerLookup.agentReview.status='closed';
}
async function routeOwnerPropertyStatus(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 let intent=ownerPropertyStatusIntent(raw);if(!intent&&state.propertyStatusAddressPending){state.propertyStatusAddressPending=false;const full=parseSellerAddress(raw)||parseSellerAddress(String(raw)+', Arizona');if(full){const [street,city,region]=full.split(',').map(x=>x.trim());if(/^AZ(?:\s+\d{5})?$/.test(region)&&globalThis.ACE_IDX_LINK.canonicalCities(city))intent={street,city};}}if(!intent)return false;state.propertyStatusAddressPending=false;state.propertyReferenceChoice=null;
 // A new question pauses, but does not erase the current owner's property.
 pauseSellerForPropertyQuestion(raw);resetOwnerShowing();if(state.paymentPlan)state.paymentPlan.active=false;state.idxPendingSearch=null;spokenBudgetDraft=null;spokenBudgetRetry=false;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};
 sellerTurn(raw);
 if(intent.invalid){state.propertyStatusAddressPending=true;sellerReply('What is the full street address and Arizona city of the home you want to check?');return true;}
 const address=intent.street+', '+intent.city+', AZ';rememberProperty(address,'lookup');
 const snapshot=state;sellerWaiting(true);
 try{
  const baseline=state.idxPrepared?await readSelectedPropertyReference():'';
  if(state!==snapshot||state.propertyMemory?.focus!==propertyKey(address))return true;
  propertyMemory().records[propertyKey(address)].selectionAtLookup=baseline?propertyKey(baseline):'';
  const r=await fetch('/ask-ace/full/api/property-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(intent)});const result=r.ok?await r.json():{state:'unavailable'};
  if(state!==snapshot||state.propertyMemory?.focus!==propertyKey(address))return true;
  propertyMemory().records[propertyKey(address)].lookupState=result.state;
  if(result.state==='found'&&typeof result.key==='string'&&/^\d{20,32}$/.test(result.key)){
   state.idxPrepared=true;unifiedConversation.searchPrepared=true;propertyMemory().records[propertyKey(address)].selectionAtLookup=propertyKey(address);
   const url='/homes?listing='+encodeURIComponent(result.key);
   // Only the verified IDX listing is opened; retain prior price/city filters.
   window.parent.postMessage({type:'ace-widget-property-status-link',key:result.key},location.origin);
   sellerReply('I found an active listing for that exact address in the live IDX. I’ve opened the listing so you can review it.',{render:box=>{const a=elem('a','','View the active listing');a.href=url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);}});
  }else if(result.state==='no_match')sellerReply('I couldn’t find an active, displayable IDX listing for that exact address. That doesn’t necessarily mean it isn’t for sale.');
  else if(result.state==='ambiguous'){state.propertyStatusAddressPending=true;sellerReply('I found more than one matching listing. Could you confirm the full address, including any unit number?');}
  else sellerReply('I couldn’t verify that listing in the live IDX right now. I don’t want to guess.');
 }catch{if(state===snapshot&&state.propertyMemory?.focus===propertyKey(address))sellerReply('I couldn’t verify that listing in the live IDX right now. I don’t want to guess.');}finally{sellerWaiting(false);}
 return true;
}
// Buyer questions about one listing are not search refinements or seller CMA intake.
function buyerListingPriceIntent(t){
 const q=String(t||'').replace(/[’‘]/g,"'");
 if(/\b(?:my|our) (?:current |own |existing )?(?:home|house|property)\b|\b(?:how does|what is a|what's a|explain) (?:a )?(?:cma|market analysis|comparative market analysis)\b|\b(?:don't|do not|never) (?:want|need) (?:a )?(?:cma|market analysis)\b/i.test(q))return false;
 return /\b(?:cma|comparative market analysis|market analysis|comparable sales|comps|overpriced|underpriced|priced (?:right|fairly|correctly|too high|too low)|fair (?:asking |list )?price|good price|right price|correct price|price (?:is |seems )?(?:good|fair|right|correct|reasonable|in the ballpark|too high|too low)|worth (?:the|that|this) (?:asking |list )?price|asking (?:too much|too little))\b/i.test(q);
}
// Separate buyer CMA intake; never overwrite the visitor's own-home valuation.
function buyerCmaReview(d){
 d.stage='review';d.consentPaused=false;reviewConversation(d);window.parent.postMessage({type:'ace-widget-measurement',event:'request_reviewed'},location.origin);const revision=d.reviewRevision=(d.reviewRevision||0)+1;
 const current=()=>state.buyerCmaDraft===d&&d.stage==='review'&&!d.consentPaused&&d.reviewRevision===revision&&!busy;
 sellerReply('Your comparable-sales report request is ready. Please review the property, name and email. Should I send it to ADT Realty?',{render:box=>{
  const card=elem('div','data-card');card.append(elem('strong','','Buyer CMA · request review'),elem('p','fine','Property: '+d.address),elem('p','fine','Name: '+d.name),elem('p','fine','Email: '+d.email),elem('p','fine','We will prepare a preliminary comparable-sales report for your chosen property. This is not an appraisal or confirmed valuation. By submitting, you permit ADT Realty to email you about this request only.'));
  conversationReviewCard(card,d);const buttons=elem('div','actions');action(buttons,'Submit buyer CMA request',()=>{if(current())void submitBuyerCma(d);});action(buttons,'Cancel',()=>{if(current()){state.buyerCmaDraft=null;sellerReply('No problem. We can keep exploring homes.');}});card.append(buttons);box.append(card);
 }});
}
async function submitBuyerCma(d){
 if(state.buyerCmaDraft!==d||d.stage!=='review'||d.consentPaused||busy)return;
 if(buyerProfile.represented===true){state.buyerCmaDraft=null;sellerReply('Please work with your existing agent for this price review.');return;}
 d.stage='sending';sellerWaiting(true);
 const fields={name:d.name,email:d.email,contact:'email',representation:buyerProfile.represented===false?'unrepresented':'unsure',address:d.address,cmaPurpose:'buyer',message:'Buying a home — requested comparable-sales report to evaluate the asking price; not a seller inquiry.',...reviewedConversationFields(d)};
 try{const r=await deliverRealRequest('cma',fields);if(state.buyerCmaDraft!==d)return;
  if(r.ok){state.buyerCmaDraft=null;state.lastBuyerCmaAddress=d.address;sellerReply(r.contactRestricted?'ADT Realty received your request, but existing contact preferences may prevent email delivery.':'Thank you! ADT Realty received your request. We’ll prepare the comparable-sales report and email it when it’s ready. If you’d like a live agent to go over the numbers with you, just reply to that email. There’s no obligation.');}
  else if(r.unknown){d.stage='status_pending';sellerReply('I couldn’t confirm delivery of the request. Please don’t submit another copy.');}
  else{d.stage='review';sellerReply(r.error);buyerCmaReview(d);}
 }finally{sellerWaiting(false);}
}
function beginBuyerCma(raw,reference){
 const address=parseSellerAddress(reference)||parseSellerAddress(reference+', Arizona');
 if(!address||!/, AZ(?: \d{5})?$/.test(address)){state.buyerCmaDraft={stage:'address',reference};sellerTurn(raw);sellerReply('What is the full street address and Arizona city of the home?');return true;}
 const d={stage:buyerProfile.represented===false?'email':'representation',address};state.buyerCmaDraft=d;sellerTurn(raw);
 sellerReply(d.stage==='email'?'Of course. What email address should we use for your comparable-sales report?':'Are you currently working with a real estate agent on this purchase?');return true;
}
async function routeBuyerCmaDraft(raw){
 const d=state.buyerCmaDraft;if(!d||!globalThis.ACE_PRODUCTION_LIVE||!unifiedMode||!widgetMode)return false;
 const t=String(raw||'').trim(),idx=globalThis.ACE_IDX_LINK;
 if(d.stage==='sending'||d.stage==='status_pending'){sellerTurn(t);sellerReply('The earlier market analysis request status is not confirmed. Please don’t submit another copy.');return true;}
 const normalized=t.replace(/[’‘]/g,"'");
 const refuse=/^(?:(?:please|no|actually|wait)[,. ]+)*(?:don't|do not|never) (?:send|submit|email|contact)(?: please)?[.!? ]*$/i.test(normalized)||/\b(?:don't|do not|never|rather not|no)\s+(?:(?:want to|want you to|please)\s+)?(?:send|submit|email|deliver|contact)\s*(?:it|that|this|anything|me|us|the (?:request|report|market analysis|cma)|my (?:request|report|details|information))\b/i.test(normalized)||/\b(?:no (?:contact|email|calls)|i (?:don't|do not) want (?:a|the) (?:report|cma|market analysis))\b/i.test(normalized);
 if(refuse||/^(?:no thanks|no thank you|cancel(?: it| the request)?|never mind|not now|stop|i changed my mind)[.! ]*$/i.test(t)||(d.stage==='review'&&idx.ownerSearchDecline(t))){d.reviewRevision=(d.reviewRevision||0)+1;state.buyerCmaDraft=null;sellerTurn(t);sellerReply('No problem. I’ve cancelled the request. We can keep exploring homes.');return true;}
 if(d.stage==='review'){
  const hold=/\b(?:wait|hold on|hang on|give me (?:a minute|a second)|not ready|need to|let me|have to|want to)\b.{0,40}\b(?:think|talk|ask|check|consult|decide|review|wait)\b|^(?:wait|hold on|hang on|not ready|give me a minute|let me think)[.! ]*$/i.test(normalized);
  const rereview=/^(?:please )?(?:confirm|review|repeat|show me)\b.{0,55}\b(?:request|cma|market analysis|report|details)\b/i.test(normalized);
  if(hold){d.consentPaused=true;d.reviewRevision=(d.reviewRevision||0)+1;sellerTurn(t);sellerReply('Take your time. If you want to continue later, ask me to review the request again.');return true;}
  if(rereview){sellerTurn(t);buyerCmaReview(d);return true;}
  if(d.consentPaused&&ownerShowingReviewApproval(t)){sellerTurn(t);sellerReply('Please ask me to review the request again before submitting.');return true;}
 }
 if(buyerProfile.represented===true){state.buyerCmaDraft=null;sellerTurn(t);sellerReply('Since you already have an agent, please ask them to prepare or review the comparable sales.');return true;}
 if(d.stage==='address'){
  const a=parseSellerAddress(t)||parseSellerAddress(t+', Arizona')||parseSellerAddress((d.reference||'')+', '+t+', Arizona');
  if(a&&/, AZ(?: \d{5})?$/.test(a)){d.address=a;d.stage=buyerProfile.represented===false?'email':'representation';sellerTurn(t);sellerReply(d.stage==='email'?'What email address should we send the report to?':'Are you currently working with a real estate agent on this purchase?');return true;}
 }
 if(d.stage==='representation'){
  if(/^(?:(?:yes|yeah|yep|sure)[,. ]*)?(?:yes|i am|i do|i have an agent|already working with an agent|yes i am)[.! ]*$/i.test(t)||idx.searchOfferAcceptance(t)){buyerProfile.represented=true;state.buyerCmaDraft=null;sellerTurn(t);sellerReply('Please ask your current agent to review comparable sales for this home.');return true;}
  if(negativeRepresentationAnswer(t)||/^(?:no|not yet|not sure|unsure|no agent)[.! ]*$/i.test(t)){if(!/not sure|unsure/i.test(t))buyerProfile.represented=false;d.stage='email';sellerTurn(t);sellerReply('What email address should we use for the report?');return true;}
 }
 if(d.stage==='email'||d.stage==='name'){
  const email=agentContactEmail(t),name=d.stage==='name'?ownerContactName(t):'';
  if(email){d.email=email;d.stage='name';sellerTurn(t);if(d.name)buyerCmaReview(d);else sellerReply('And what name should I put on the request?');return true;}
  if(name&&!/^(?:no|yes|sure|ok|okay|thanks|wait)$/i.test(name)){d.name=name;sellerTurn(t);buyerCmaReview(d);return true;}
 }
 if(d.stage==='review'){
  if(/^(?:send (?:the )?request details only|(?:don.t|do not) (?:share|include|send) (?:the |our |my )?(?:chat|conversation|transcript))[.!? ]*$/i.test(t)){d.shareConversation=false;sellerTurn(t);buyerCmaReview(d);return true;}
  if(ownerShowingReviewApproval(t)){sellerTurn(t);await submitBuyerCma(d);return true;}
  const email=agentContactEmail(t);if(email){d.email=email;sellerTurn(t);buyerCmaReview(d);return true;}
 }
 // An actual new topic cancels the unfinished request rather than converting
 // it into someone's name or later treating an unrelated yes as approval.
 if(/\b(?:show|search|find|look at|switch topics?|change subjects?|mortgage|buyer.broker|other homes|showing|appointment|sell my home)\b/i.test(t)||/^(?:what|why|how|can|could|would|do|does|is|are|should)\b/i.test(t)){state.buyerCmaDraft=null;return false;}
 if(d.stage==='review'){d.consentPaused=true;d.reviewRevision=(d.reviewRevision||0)+1;sellerTurn(t);sellerReply('We can hold the request here. If you want to continue, ask me to review it again.');return true;}
 sellerTurn(t);sellerReply(d.stage==='address'?'What is the full property address and Arizona city?':d.stage==='representation'?'Are you already working with another agent?':d.stage==='email'?'What email address should we use for your report?':d.stage==='name'?'What name should I put on the request?':'Please review the request and confirm if you want to submit it.');return true;
}
async function routeBuyerListingConversation(raw){
 if(!globalThis.ACE_PRODUCTION_LIVE||!widgetMode||!unifiedMode||!sellerCmaQaEnabled||busy||ownerShowingActive||privateAgentRequest||sellerLookup.stage||!state.idxPrepared||unifiedConversation.goal==='seller')return false;
 const t=String(raw||'').trim(),ref=ownerShowingAddress(t),pending=state.buyerPriceReview,idx=globalThis.ACE_IDX_LINK;
 const explicit=buyerListingPriceIntent(t),correction=!!(pending&&ref&&/\b(?:no|actually|sorry|i'm on|i am on|the one on|the home on)\b/i.test(t));
 if(pending&&!explicit&&!correction&&!ref&&idx.searchOfferAcceptance(t)){
  state.buyerPriceReview=null;
  if(pending.reference)return beginBuyerCma(t,pending.reference);
  sellerTurn(t);sellerReply('Which home would you like the agent to review? Open that listing or tell me the street address and city.');return true;
 }
 if(pending&&!explicit&&!correction&&!ref&&idx.ownerSearchDecline(t)){state.buyerPriceReview=null;sellerTurn(t);sellerReply('No problem. We can keep looking at homes or discuss this one.');return true;}
 if(!explicit&&!correction&&!(pending&&!pending.reference&&ref)){state.buyerPriceReview=null;return false;}
 // An explicit new address overrides a prior click; otherwise resolve the
 // currently displayed property locally, not by giving listing data to AI.
 const snap=state,turn=propertyMemoryTurn;let selected='';
 sellerWaiting(true);selected=await readSelectedPropertyReference();sellerWaiting(false);if(state!==snap||propertyMemoryTurn!==turn)return true;
 const sameSelected=ref&&selected&&propertyKey(selected.split(',')[0])===propertyKey(ref);
 const reference=(sameSelected?selected:ref)||selected||state.buyerListingReference||ownerShowingReference||pending?.reference||'';
 if(reference){state.buyerListingReference=reference;ownerShowingReference=reference;}
 state.idxPendingSearch=null;unifiedConversation.pending='none';state.ownerShowingChoicePending=false;state.journeyOffer=null;privateAgentOffer=false;
 sellerTurn(t);
 if(!reference){state.buyerPriceReview={reference:''};sellerReply('Which home do you want me to check? Open its listing or tell me the address. I can help arrange a comparable-sales review.');return true;}
 if(/\b(?:no (?:agent|contact|calls?)|don't (?:contact|call|text|email|want (?:an? )?agent)|do not (?:contact|call|text|email))\b/i.test(t)){state.buyerPriceReview=null;sellerReply('Of course. You don’t have to contact an agent. Recent comparable closed sales, adjustments for size and condition, and the home’s features are the right way to evaluate the asking price. The displayed listing alone can’t establish fair market value.');return true;}
 if(buyerProfile.represented===true){state.buyerPriceReview=null;sellerReply('To tell whether the price is in the ballpark, your agent can compare recent similar closed sales, condition and upgrades. Since you already have an agent, please ask them to review this property.');return true;}
 state.buyerPriceReview={reference};
 sellerReply('I understand. You want to know whether the asking price for '+reference+' is reasonable. The listing alone can’t establish market value. A comparable-sales review looks at recent similar closed sales, condition, and features. Would you like us to prepare a free comparable-sales report and email it to you?',{privateAddress:true,spokenFallback:'I understand. You want to know if this home is priced fairly. The listing alone can’t establish market value. Would you like us to prepare a free comparable-sales report and email it to you?'});
 return true;
}
async function routeOwnerListingFacts(t){
 if(!unifiedMode||!widgetMode||!state.idxPrepared||ownerShowingActive)return false;
 const explicitListing=/\b(?:this|that|other|selected|displayed) (?:home|house|property|one|listing)\b|\b(?:on (?:the )?screen|the listing|we were looking at|we just looked at)\b/i.test(t);
 if((sellerLookup.stage||unifiedConversation.goal==='seller')&&!explicitListing)return false;
 // Never leave a contact/consent stage active across a listing detour.
 if(/^cma(?:Review|Email|Name)$/.test(sellerLookup.stage||''))return false;
 const broad=globalThis.ACE_PRODUCTION_LIVE&&/\b(?:more (?:information|details)|other (?:information|details)|what (?:else|other information)|tell me (?:more|about)|what (?:can|do) you (?:know|have))\b/i.test(t)&&(/\b(?:this|that|the|selected|clicked|opened) (?:home|house|property|one|listing)\b/i.test(t)||ownerShowingAddress(t)||state.buyerListingReference);
 const keys=requestedListingFacts(t);if(!keys.length&&broad)keys.push('price','beds','baths','sqft');if(!keys.length)return false;
 const m=state.propertyMemory,focused=m?.records[m.focus];
 if(focused?.kind==='lookup'&&focused.lookupState&&focused.lookupState!=='found'&&!ownerShowingAddress(t)){
  sellerTurn(t);sellerReply('I couldn’t verify an active listing for that property, so I can’t confirm its listing details.');return true;
 }
 if(keys.includes('dom')&&!keys.includes('onmarket')&&keys.length<4)keys.push('onmarket');
 sellerTurn(t);sellerWaiting(true);
 let reference=ownerShowingAddress(t)||(focused?.kind==='lookup'&&focused.lookupState==='found'?focused.address.split(',')[0]:'');
 if(!reference&&globalThis.ACE_PRODUCTION_LIVE&&state.buyerListingReference){const selected=await readSelectedPropertyReference();reference=(selected||state.buyerListingReference).split(',')[0];}
 const nonce=++listingReadNonce;
 const result=await new Promise(resolve=>{
  const timer=setTimeout(()=>{if(listingReadPending?.nonce===nonce){listingReadPending=null;resolve({status:'missing',facts:[]});}},6500);
  listingReadPending={nonce,keys,resolve:r=>{clearTimeout(timer);resolve(r);}};
  window.parent.postMessage({type:'ace-widget-owner-listing-facts',nonce,keys,reference},location.origin);
 });
 sellerWaiting(false);
 const values=result.facts||[],sentences=[];const source=result.listingUrl?{label:'View full listing and ARMLS disclosures',url:result.listingUrl}:undefined;
 for(const key of keys){const fact=values.find(x=>x.key===key&&typeof x.value==='string'&&LISTING_FACT_VALUE[key].test(x.value));if(!fact)continue;
  if(key==='dom')sentences.push('The listing shows '+Number(fact.value.replace(/,/g,''))+' '+(Number(fact.value.replace(/,/g,''))===1?'day':'days')+' on market.');
  else if(key==='onmarket'){const date=new Date(fact.value+'T00:00:00Z');if(Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===fact.value)sentences.push('The listing shows an on-market date of '+date.toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric'})+'.');}
  else sentences.push(LISTING_FACT_NAMES[key]+': '+fact.value+(key==='sqft'&&!/sq ft$/.test(fact.value)?' sq ft':'')+'.');
 }
 if(sentences.length){const missing=keys.filter(k=>!values.some(x=>x.key===k&&typeof x.value==='string'&&LISTING_FACT_VALUE[k].test(x.value)));sellerReply((missing.includes('dom')?'Days on market isn’t shown on this listing. ':'')+sentences.join(' ')+(missing.some(k=>k!=='dom'&&k!=='onmarket')?' '+missing.filter(k=>k!=='dom'&&k!=='onmarket').map(k=>LISTING_FACT_NAMES[k]).join(', ')+' not shown.':'')+' Source: the displayed ARMLS listing.',{localListingFact:true,spokenFallback:LISTING_READ_SCREEN,source});}
 else sellerReply(result.status==='select'||result.status==='not_found'?LISTING_READ_SELECT:keys.includes('dom')&&keys.every(k=>['dom','onmarket'].includes(k))?'Days on market isn’t shown on this listing. I don’t want to guess.':LISTING_READ_MISSING,{source});
 return true;
}
let selectedPropertyNonce=0,selectedPropertyPending=null;
function readSelectedPropertyReference(){
 if(selectedPropertyPending){selectedPropertyPending.resolve('');selectedPropertyPending=null;}
 const nonce=++selectedPropertyNonce;
 return new Promise(resolve=>{
  const timer=setTimeout(()=>{if(selectedPropertyPending?.nonce===nonce){selectedPropertyPending=null;resolve('');}},2200);
  selectedPropertyPending={nonce,resolve:value=>{clearTimeout(timer);resolve(value);}};
  window.parent.postMessage({type:'ace-widget-selected-property-reference',nonce},location.origin);
 });
}
function handleSelectedPropertyReference(e){
 if(e.data?.type!=='ace-widget-selected-property-reference-result'||!selectedPropertyPending||e.data.nonce!==selectedPropertyPending.nonce)return false;
 const p=selectedPropertyPending;selectedPropertyPending=null;const raw=typeof e.data.address==='string'&&e.data.address.length<=180?e.data.address:'';
 const full=raw&&(parseSellerAddress(raw)||parseSellerAddress(raw+', Arizona'));p.resolve(full||'');return true;
}
function handleOwnerListingFacts(e){
 if(!unifiedMode||e.data?.type!=='ace-widget-owner-listing-facts-result'||!listingReadPending||e.data.nonce!==listingReadPending.nonce)return false;
 const p=listingReadPending;listingReadPending=null;
 const r=e.data;const facts=Array.isArray(r.facts)?r.facts.filter(x=>x&&p.keys.includes(x.key)&&typeof x.value==='string'&&LISTING_FACT_VALUE[x.key]?.test(x.value)).slice(0,4):[];
 let listingUrl;try{const u=new URL(r.listingUrl);if(u.origin===location.origin&&u.pathname==='/homes'&&!u.hash&&u.searchParams.size===1&&/^\d{20,32}$/.test(u.searchParams.get('listing')||''))listingUrl=u.href;}catch{/* No verified listing link. */}
 p.resolve({status:['ok','missing','select','not_found'].includes(r.status)?r.status:'missing',facts,listingUrl});return true;
}
// A real-life interruption is local small talk, not a name, address, budget
// or permission to send anything. Only match complete incident statements;
// an actual question about a dog, coffee shop, phone or house remains eligible.
const INCIDENTAL_WAIT='Take your time. We can pick up where we left off.';
const INCIDENTAL_BACK='Welcome back. The previous question is still in our conversation.';
function ownerIncidentalTurn(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 const kind=ownerIncidentalKind(t);
 if(kind==='incident'){state.incidentalPause=true;sellerTurn(t);sellerReply(INCIDENTAL_WAIT);return true;}
 if(!state.incidentalPause)return false;
 if(kind==='back'){sellerTurn(t);sellerReply(INCIDENTAL_BACK);return true;}
 // A bare yes after a distraction could be a response to someone in the
 // room. A fresh review/question is required before treating it as consent.
 const yes=globalThis.ACE_IDX_LINK.ownerSearchConfirmation(t)||voiceAmbiguousConsentOnly(t);
 if(yes&&(ownerShowingDraft.stage==='review'||ownerShowingNear||sellerLookup.stage==='cmaReview'||sellerLookup.stage==='addressConfirm'||state.paymentPlan?.next==='priceConfirm'||spokenBudgetDraft||state.idxPendingSearch||state.pendingMonthlyTarget!==undefined||unifiedConversation.pending==='search')){
  state.incidentalPause=false;sellerTurn(t);
  if(ownerShowingDraft.stage==='review'){ownerShowingReply(SHOW_REVIEW);return true;}
  if(ownerShowingNear){ownerShowingReply(SHOW_NEAR);return true;}
  if(sellerLookup.stage==='addressConfirm'){sellerReply('Please confirm the address shown, or tell me what needs correcting.');return true;}
  if(state.paymentPlan?.next==='priceConfirm'){sellerReply('Please confirm the purchase price shown in our conversation.');return true;}
  if(sellerLookup.stage==='cmaReview'){sellerReply('Thanks. I have what I need for the market analysis. Are the name and details shown here correct?');return true;}
  if(spokenBudgetDraft){sellerReply(spokenBudgetDraft.phrase);return true;}
  if(state.pendingMonthlyTarget!==undefined){sellerReply('Is that your target monthly housing payment, or would you like to calculate the payment on a specific purchase price?');return true;}
  sellerReply('Would you like me to show you matching homes now?');return true;
 }
 state.incidentalPause=false;return false;
}


// Owner-local explicit refinements and recaps. Keep the last valid search
// intact if the visitor rejects a constraint without specifying a replacement.
// Explicit memory questions are local readbacks of the visitor's current
// session, not a model reconstruction of old turns. Buyer and seller slots
// stay separate even when the visitor switches topics.
function ownerKnownPropertyStatement(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||sellerLookup.stage||!state.propertyMemory?.owner||ownerSellerBuyerPivot(raw))return false;
 const mem=state.propertyMemory;
 if(propertyKey(sellerLookup.address)===mem.owner&&sellerLookup.propertyRole==='owner')saveValuationMemory();
 const record=mem.records[mem.owner];
 if(!record?.valuation||publicPrivateInput(raw)||parseSellerAddress(raw)||partialSellerAddress(raw))return false;
 const clauses=String(raw||'').split(/(?<=[.!?;])\s+|\b(?:by the way|but actually)\b[,. ]*/i);
 let changed=false;
 for(let clause of clauses){
  clause=clause.trim().replace(/^(?:(?:yeah|yes|yep|okay|ok|actually|well|uh|um|and)[,. ]+)+/i,'');
  if(!/^(?:(?:my|our) (?:current |own |existing )?(?:home|house|property) (?:has|is|doesn't have|does not have)|(?:my|our) (?:roof|ac|hvac|air conditioner|garage|pool) (?:is|was|has)|(?:i|we) have (?:on my|in my) (?:home|house))\b/i.test(clause)||/\?|\b(?:if|might|would|could|want to|thinking of|planning to)\b/i.test(clause))continue;
  const facts=collectSellerFacts(clause,record.valuation.facts||{});
  if(JSON.stringify(facts)!==JSON.stringify(record.valuation.facts||{})){record.valuation.facts=facts;changed=true;}
  const roof=/\broof\b.{0,35}\b(?:original|new|old|years?|months?|replaced|installed)\b/i.test(clause),ac=/\b(?:ac|hvac|air conditioner)\b.{0,35}\b(?:original|new|old|years?|months?|replaced|installed|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i.test(clause);
  if(roof||ac){record.valuation.systemAges=[record.valuation.systemAges,clause].filter(Boolean).join('; ').slice(0,250);if(roof)record.valuation.roofAnswered=true;if(ac)record.valuation.acAnswered=true;changed=true;}
 }
 if(!changed)return false;
 if(propertyKey(sellerLookup.address)===mem.owner){const v=record.valuation;Object.assign(sellerLookup,{facts:{...v.facts},systemAges:v.systemAges,roofAnswered:v.roofAnswered,acAnswered:v.acAnswered});}
 if(ownerConversationRecall(raw))return true;
 sellerTurn(raw);sellerReply('Got it. I’ve noted those details for your own home, separately from the homes you’re looking at.');return true;
}
function ownerConversationRecall(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||state.paymentPlan?.active)return false;
 const t=String(raw||'').trim(),n=t.toLowerCase().replace(/[’‘]/g,"'");
 if(!/\b(?:what|how many|which|remind|repeat|read back|recap|summarize|did i|i did (?:give|tell|provide)|do you remember|did you remember)\b/.test(n)||(!asksAddressReadback(n)&&!/\b(?:did i|i (?:did (?:give|tell|provide)|said|told|gave|asked)|(?:my|our) (?:search|criteria|preferences|filters|budget)|remember|remind me|repeat|read back|recap|summarize)\b/.test(n)))return false;
 const own=(/\b(?:my|our) (?:current |existing |own )?(?:home|house|property|address)\b/.test(n)||/\b(?:how many (?:bedrooms?|beds|bathrooms?|baths|garage spaces)|what (?:story|level|floor))\b.{0,30}\b(?:i|we) (?:have|had|said|told you)\b/.test(n)&&/\b(?:remember|remind|did i|told you|said)\b/.test(n))&&!/\b(?:home|house|property) search\b|\b(?:email|showing|listing) address\b/.test(n);
 const memory=state.propertyMemory,ownerRecord=own&&memory?.records[memory.owner],differentOwner=ownerRecord&&propertyKey(sellerLookup.address)!==memory.owner;
 const unowned=own&&!ownerRecord&&sellerLookup.propertyRole==='other';
 const prefs=buyerProfile.preferences||{},f=unowned?{}:differentOwner?ownerRecord.valuation?.facts||{}:sellerLookup.facts||{},address=unowned?'':differentOwner?ownerRecord.address:sellerLookup.address||sellerLookup.pausedAddressCandidate;
 const buyer=/\b(?:buyer|buying|buy|search|looking for|price range|purchase budget|budget|criteria|preferences|filters)\b/.test(n)&&!own&&!/\b(?:monthly|down payment|mortgage|loan|income|savings)\b/.test(n);
 const addr=/\b(?:address)\b/.test(n)&&!buyer&&!/\b(?:email|showing|listing|property i want to see)\b/.test(n);
 const sellerFields=[['beds','bedrooms',/\b(?:beds?|bedrooms?)\b/],['baths','bathrooms',/\b(?:baths?|bathrooms?)\b/],['stories','stories',/\b(?:stories|story|levels?)\b/],['garage','garage spaces',/\b(?:garage|carport)\b/],['pool','private pool',/\bpool\b/],['basement','basement',/\bbasement\b/]];
 const requested=sellerFields.filter(x=>x[2].test(n));
 const seller=own||/\b(?:seller|selling|sale property|valuation|home value)\b/.test(n)||addr;
 if(!buyer&&!seller)return false;
 // Never interpret a question about a later, different property as a recall.
 if(/\b(?:new|different|another|wrong) (?:address|home|house|property)\b/.test(n))return false;
 const sayRecall=(answer,privateFacts=false)=>{state.idxPendingSearch=null;if(unifiedConversation.pending==='search')unifiedConversation.pending='none';sellerTurn(t);sellerReply(answer,privateFacts?{privateAddress:true,spokenFallback:'I’ve put the details you gave me in our conversation.'}:{spokenFallback:'I’ve put your search preferences in our conversation.'});return true;};
 if(buyer){
  const summary=labelFilter(prefs);
  return sayRecall(summary?'You’re looking for '+summary+'.':'I don’t have confirmed home-search preferences yet. Tell me what you’re looking for.');
 }
 if(seller&&addr&&address)return sayRecall('I have '+address+'.'+(!sellerLookup.address?' Please confirm that address.':''),true);
 if(seller&&addr&&!address)return sayRecall('I don’t have a confirmed property address yet.',true);
 if(seller){
  const keys=requested.length?requested:sellerFields;
  const details=keys.filter(([k])=>f[k]!==undefined&&f[k]!==null&&f[k]!=='Unknown').map(([k,label])=>k==='pool'||k==='basement'?label+': '+f[k]:f[k]+' '+(k==='stories'&&Number(f[k])===1?'story':label));
  const saved=details.length?details.join(', '):'no confirmed home features yet';
  return sayRecall('For your current home, I have '+(address&&!requested.length?address+'; ':'')+saved+'.',true);
 }
 return false;
}
function ownerHumanSearchCorrection(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||!state.idxPrepared||sellerLookup.stage||ownerShowingActive||state.paymentPlan?.active||!buyerProfile.preferences?.city)return false;
 if(!['buyer','both'].includes(unifiedConversation.goal)&&sellerLookup.brainGoal==='seller')return false;
 const n=String(raw||'').trim().toLowerCase().replace(/[’‘]/g,"'");
 const idx=globalThis.ACE_IDX_LINK,prior=buyerProfile.preferences;
 const reply=text=>{sellerTurn(raw);sellerReply(text);return true;};
 const edit=text=>{sellerTurn(raw);unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};buyerProfile.pausedSearch=false;search(text);return true;};
 if(/\b(?:what|repeat|remind|read back)\b/i.test(n)&&/\b(?:i(?:'m| am) looking for|i told you|i (?:said|gave)|my search|my (?:criteria|preferences|filters))\b/i.test(n))return reply('You’re looking for '+labelFilter(prior)+'.');
 const cityHits=idx.cities.flatMap(city=>[...n.matchAll(new RegExp('\\b'+city.toLowerCase()+'\\b','g'))].map(m=>({city,m}))).sort((a,b)=>a.m.index-b.m.index);
 if(cityHits.length===2&&cityHits[0].city!==cityHits[1].city){
  const [a,b]=cityHits,before=n.slice(0,a.m.index),middle=n.slice(a.m.index+a.m[0].length,b.m.index);
  if(/\beither\b/.test(n)&&!/\b(?:show|search|both|include)\b/.test(n))return reply('Which city should I use? I’ll keep the search unchanged until you choose.');
  if(idx.multiCityPhrase(n)&&/\bor\b/.test(n))return edit('show homes in '+cityHits.map(x=>x.city).join(' or '));
  if(/\b(?:not|no not)\s*$/.test(before)||/\b(?:no wait|actually|sorry|correction|switch to|change to)\b/.test(middle))return edit('switch to '+b.city);
  if(/\b(?:not|instead of|rather than)\s*$/.test(middle))return edit('switch to '+a.city);
 }
 if(cityHits.length===1&&/\b(?:don't|do not|no longer)\s+(?:want|need|like)\b/.test(n)&&!/\b(?:pool|bedrooms?|baths?|garage|story|price|budget)\b/.test(n))return reply('Which city should I search instead? I’ll keep your current search unchanged.');
 if(/\b(?:single|one|two|1|2)\s*(?:story)?\s+(?:or|and)\s+(?:single|one|two|1|2)\s*story\b/.test(n)||/\b(?:doesn't|does not|don't|do not)\s+(?:have to be|need to be|need)\s+(?:a\s+)?(?:single|one|two|1|2)[ -]story\b/.test(n))return edit('remove story filter');
 const storyHits=[...n.matchAll(/\b(single|one|two|1|2)[ -]stor(?:y|ies)\b/g)];
 if(storyHits.length===2){
  const [a,b]=storyHits,before=n.slice(0,a.index),between=n.slice(a.index+a[0].length,b.index);
  if(/\bnot\s*$/.test(before)||/\b(?:no wait|actually|sorry|correction)\b/.test(between))return edit(b[0]);
  if(/\bnot\s*$/.test(between))return edit(a[0]);
 }
 const slots=[['beds','bedrooms?|beds?','bedrooms'],['baths','bathrooms?|baths?','bathrooms'],['garage','car garages?|garage spaces?','car garage']];
 const count='(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)';
 for(const [key,re,unit] of slots){
  if(new RegExp('\\b(?:don.t|do not) care (?:how many |about (?:the )?)?(?:'+re+'|'+(key==='garage'?'garage':unit)+')\\b','i').test(n))return edit('remove '+(key==='garage'?'garage':unit)+' filter');
  const hits=[...n.matchAll(new RegExp('\\b'+count+'\\s*(?:'+re+')\\b','g'))];
  if(hits.length===2){const [a,b]=hits,before=n.slice(0,a.index),between=n.slice(a.index+a[0].length,b.index);
   if(/\bnot\s*$/.test(before)||/\b(?:no wait|actually|sorry|correction)\b/.test(between))return edit(b[1]+' '+unit);
   if(/\bnot\s*$/.test(between))return edit(a[1]+' '+unit);
  }
  if(hits.length===1){const a=hits[0],tail=n.slice(a.index+a[0].length).match(new RegExp('^\\s*[, ]*(?:actually|sorry|no wait|correction)\\s+'+count+'[.! ]*$','i'));if(tail)return edit(tail[1]+' '+unit);}
 }
 if(/\b(?:don't|do not) care (?:about )?(?:the )?(?:private )?pool\b/.test(n))return edit('remove pool filter');
 if(/\b(?:no|without) (?:a )?(?:private )?pool\b.{0,40}\b(?:actually|no wait|sorry)\b.{0,30}\b(?:keep|want|need) (?:the |a )?private pool\b/.test(n))return edit('private pool');
 // Explicit new maximum after a rejected number or an unrelated earlier fact.
 const amt='(\\$?\\d{2,3}(?:,\\d{3})+|\\$?\\d{5,8}|\\$?\\d{2,4}\\s*k)';
 const cap=n.match(new RegExp('\\b(?:cap (?:it|my budget) at|can go to|(?:raise|increase|change|make|set|lower) (?:my |the )?(?:buyer )?max(?:imum)?(?: to)?|(?:buyer )?max(?:imum)? (?:to|is))\\s+'+amt,'i'));
 const meant=n.match(new RegExp('\\b(?:i meant|i mean)\\s+'+amt+'\\s+not\\s+'+amt,'i'));
 if(cap&&( /\b(?:cap|can go to|maximum|max)\b/.test(n))||meant){return edit('maximum '+(cap||meant)[1]);}
 return false;
}


function ownerContextualSearchTurn(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||sellerLookup.stage||ownerShowingActive||state.paymentPlan?.active||ownerSellerPropertyTopic(raw))return false;
 const idx=globalThis.ACE_IDX_LINK;
 const prior=state.idxPrepared?{...state.filters}:{...buyerProfile.preferences};
 const t=String(raw||'').trim(),n=t.toLowerCase().replace(/[’‘]/g,"'");
 const featureBrowse=idx.featureBrowse(t);
 if(featureBrowse){
  const short=idx.shorthandPriceDraft(t);
  if(short&&!idx.explainUnsupported(short.text)){
   const draft=idx.mergeCriteria(prior,short.text,idx.extract(short.text));
   if(draft.city){spokenBudgetDraft={criteria:draft,phrase:'I heard a home price maximum of '+money(short.value)+'. Is that correct?',direct:true};spokenBudgetRetry=false;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};sellerTurn(raw);sellerReply(spokenBudgetDraft.phrase);return true;}
  }
 }
 if(!featureBrowse&&(!prior.city||!['buyer','both'].includes(unifiedConversation.goal)))return false;
 const issue=reply=>{sellerTurn(raw);sellerReply(reply);return true;};
 const run=criteria=>{
  const valid=idx.link(criteria);if(valid.error)return issue(valid.error);
  state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none',searchPrepared:true};buyerProfile.pausedSearch=false;
  sellerTurn(raw);sellerReply(valid.criteria.pool==='none'?'I’ll show homes without a private pool. Community pools are not filtered.':'I’ll show the homes matching your search alongside our conversation.',{render:box=>renderIdxLink(box,valid.criteria)});return true;
 };
 // Read-only display confirmation is safe, but only against the actual pending search.
 if((state.idxPendingSearch||unifiedConversation.pending==='search')&&idx.searchOfferAcceptance(t))return run(state.idxPendingSearch||buyerProfile.preferences);
 // Explicit browsing with retained preferences is not a model decision.
 // Do not re-ask criteria just because a model supplied an unrelated response.
 if(!state.idxPrepared&&!idx.financeQuestion(t)&&!idx.paused(t)&&!idx.educationQuestion(t)&&(featureBrowse||!/\b(?:how|why|whether)\b.{0,25}\b(?:see|show|search|browse|look)\b/i.test(t)&&/\b(?:show|see|browse|find|search|look at|pull up)\b.{0,30}\b(?:homes|houses|listings|properties|matches|options)\b/i.test(t))){
  const scoped=idx.buyerCriteriaText(t);if(scoped){const issueText=idx.explainUnsupported(scoped);if(issueText)return issue(issueText);return run(idx.mergeCriteria(prior,scoped,idx.extract(scoped)));}
 }
 if(!state.idxPrepared||idx.financeQuestion(t)||idx.educationQuestion(t))return false;
 const scoped=idx.buyerCriteriaText(t);if(!scoped)return false;
 const normalized=idx.ownerRefinementText(scoped,prior);
 // Distinguish references to one property's factual fields from plural filter requests.
 const pluralFilter=/\b(?:which of (?:those|these|them)|which ones|which (?:homes|houses|properties|listings)|narrow (?:it|them|those|the results)|ones that|only (?:want|ask for|show)|same (?:parameters|criteria|filters)|change (?:it|them|that)|switch (?:it|them|that)|add .{0,50} as (?:the |my )?city|i said|look in|take .{0,40} away|remove .{0,40} filter)\b/i.test(scoped);
 if(!pluralFilter&&requestedListingFacts(t).length)return false;
 if(!pluralFilter&&!idx.refineIntent(normalized,prior))return false;
 if(/\b(?:maricopa|pinal) county\b/i.test(scoped)&&!idx.extract(scoped).city)return issue('Which city or community in that county would you like to search? I can keep your other filters.');
 const refusal=idx.ownerPoolIntent(normalized);
 if(idx.paused(normalized)&&refusal!=='remove')return false;
 const problem=idx.ownerRefinementIssue(normalized,prior)||idx.explainUnsupported(normalized);
 if(problem)return issue(problem);
 if(refusal==='community')return issue('I can filter for homes with or without a private pool, but not community pools. Which private-pool preference should I use?');
 const changes=idx.extract(normalized),clears=idx.clearedFilters(normalized);
 if(!Object.keys(changes).length&&!clears.length&&refusal!=='remove')return false;
 const criteria=idx.mergeCriteria(prior,normalized,changes);
 if(refusal==='remove')delete criteria.pool;else if(refusal==='exclude')criteria.pool='none';
 return run(criteria);
}

function ownerRepresentationSafety(t,changes){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||!ownerShowingActive||['sending','status_pending'].includes(ownerShowingDraft.stage)||!Object.hasOwn(changes,'buyer'))return false;
 if(changes.buyer===true){
  resetOwnerShowing();unifiedConversation.pending='none';sellerTurn(t);ownerShowingReply('Since you already have an agent, please ask them to arrange the showing. No appointment or request was made here.');return true;
 }
 if(changes.buyer===null){
  delete ownerShowingDraft.representation;ownerShowingDraft.stage='representation';state.showConsentPaused=true;
  ownerShowingEditPending=null;if(ownerShowingOpened)window.parent.postMessage({type:'ace-widget-owner-showing-invalidate-review'},location.origin);
  unifiedConversation.pending='none';sellerTurn(t);ownerShowingReply('Are you currently working with an agent for this home or purchase? Nothing has been sent.');return true;
 }
 return false;
}
function ownerReviewSafety(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy)return false;
 const n=String(t).toLowerCase().replace(/[’‘]/g,"'");
 const s=ownerShowingActive&&ownerShowingDraft.stage==='review',c=sellerLookup.stage==='cmaReview',review=s||c;
 if(!review&&sellerLookup.agentReview?.status==='offered'&&cmaAgentReviewDecision(t,'offered')==='other')sellerLookup.agentReview.status='closed';
 const reset=/^(?:(?:okay|ok|yeah|please)[,. ]+)?(?:start over|let's start over|forget everything i just said|clear this conversation|new chat(?: please)?)[.! ]*$/i.test(n);
 const exit=/^(?:i'm done for now|i gotta go|let's talk about something else|cancel|never mind|no thanks|stop)[.! ]*$/i.test(n);
 const cancel=/\b(?:don't|do not|never|rather not|no)\s+(?:want\s+)?(?:any contact|contact me|contact us|be contacted|want any contact|send it|email the report|send the report|send the request)\b/i.test(n);
 const hold=/\b(?:need to|let me|have to|want to)\s+(?:think|talk to|ask|check with|consult)\b|^(?:hold on|hang on|wait|give me a minute)[.! ]*$/i.test(n);
 if(reset||(review&&(exit||cancel))){
  if(reset){state.showingFollowupShare=null;sharedVisibleTurns=[];sharedVisibleLength=0;sharedVisibleOverflow=false;privateAgentRequest=null;privateAgentOffer=false;resetSellerEstimate();buyerProfile={};state.filters={};state.idxPrepared=false;state.buyerBudgetHelp=false;state.sellerCommissionOffer=false;state.buyerCompensationOffer=false;state.buyerListingReference='';state.buyerPriceReview=null;state.buyerCmaDraft=null;state.paymentPlan=null;state.sellerFactClarify=null;state.postShowingFinancing=false;state.postShowingAgreement=false;state.postShowingOtherHomes=false;state.postShowingOpenQuestions=false;state.journeyOffer=null;state.journeyOffered={};state.journeyDeclined={};state.loanOfficerOffer=false;state.loanOfficerOffered=false;state.propertyStatusAddressPending=false;state.propertyMemory=null;state.ownershipClarify=null;state.propertyReferenceChoice=null;dialogue=[];}
  else if(c){sellerBrainPause('seller');sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';}
  if(s||reset)resetOwnerShowing();
  if(sellerLookup.agentReview?.status==='offered')sellerLookup.agentReview.status='closed';
  unifiedConversation={...unifiedConversation,pending:'none'};state.idxPendingSearch=null;state.idxAlternativeChoice=null;spokenBudgetDraft=null;spokenBudgetRetry=false;state.pendingMonthlyTarget=undefined;
  sellerTurn(t);sellerReply(reset?'Sure, let’s start fresh. What can I help you with?':'No problem. Nothing new was sent.');return true;
 }
 if(!review)return false;
 const pauseKey=s?'showConsentPaused':'cmaConsentPaused';
 const yes=s?ownerShowingReviewApproval(t):globalThis.ACE_IDX_LINK.ownerSearchConfirmation(t)||/^(?:(?:yes|yeah|yep|sure|okay|ok)[,. ]+)?(?:send (?:it|the (?:test )?request)|submit (?:it|the (?:test )?request)|confirm|go ahead and send (?:it|the request))[.! ]*$/i.test(n);
 const reReview=/^(?:please )?(?:confirm|review|repeat|show me)\b.{0,55}\b(?:showing|request|cma|report|details)\b/i.test(n);
 if(reReview&&s&&state.ownerShowingScheduleClarify){sellerTurn(t);ownerShowingReply(ownerShowingScheduleQuestion());return true;}
 if(reReview){state[pauseKey]=false;sellerTurn(t);if(s)ownerShowingReply(SHOW_REVIEW);else showCmaReview();return true;}
 if(hold){state[pauseKey]=true;sellerTurn(t);sellerReply('Take your time. Nothing has been sent.');return true;}
 if(yes&&state[pauseKey]){sellerTurn(t);sellerReply(s&&state.ownerShowingScheduleClarify?ownerShowingScheduleQuestion():'Nothing has been sent. If you want to continue, please ask me to review the request again.');return true;}
 if(!yes){state[pauseKey]=true;}
 return false;
}

// Retain the unambiguous search facts while asking which alternative the
// visitor wants. Only a fresh, specific feature selection may resume search.
function ownerAlternativeSearchTurn(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||sellerLookup.stage||ownerShowingActive||ownerSellerPropertyTopic(t)){if(!busy)state.idxAlternativeChoice=null;return false;}
 const idx=globalThis.ACE_IDX_LINK,scoped=idx.buyerCriteriaText(t),prior=state.idxPrepared?{...state.filters}:{...buyerProfile.preferences};
 const searching=/\b(?:show|find|search|browse|look at|see|want|looking|need)\b/i.test(t)||['buyer','both'].includes(unifiedConversation.goal);
 const alt=scoped&&searching&&!idx.educationQuestion(t)&&!idx.financeQuestion(t)?idx.alternativeFeatureIssue(scoped):'';
 if(alt){
  const involved=idx.alternativeFeatureFields(scoped),values=idx.extract(scoped),base={...prior};
  if(values.city)delete base.area;
  for(const [k,v] of Object.entries(values))if(!involved.includes(k))base[k]=v;
  for(const k of involved)delete base[k];
  for(const k of idx.clearedFilters(scoped))if(!involved.includes(k))delete base[k];
  const display=state.idxPrepared||/\b(?:show|find|search|browse|look at|see)\b/i.test(t);
  state.idxAlternativeChoice=involved.length?{base,values,involved,display,allowBoth:!/\bor\s+if\b/i.test(t)}:null;
  state.journeyOffer=null;state.loanOfficerOffer=false;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,pending:'none'};sellerTurn(t);sellerReply(alt);return true;
 }
 const pending=state.idxAlternativeChoice;if(!pending)return false;
 const no=/^(?:no|no thanks|never mind|not now)[.! ]*$/i.test(t);if(no){state.idxAlternativeChoice=null;return false;}
 if(/^(?:yes|yeah|sure|okay|ok|sounds good)[.! ]*$/i.test(t)){sellerTurn(t);sellerReply('Which feature or minimum would you like to search for first?');return true;}
 let parsed=idx.extract(scoped||t),chosen=Object.keys(parsed).filter(k=>pending.involved.includes(k));
 if(!chosen.length&&pending.involved.length===1&&['beds','baths','garage','story'].includes(pending.involved[0])){const n=paymentNormalizeNumbers(t).match(/^(?:(?:at least|minimum(?: of)?|just|make it)\s+)?(10|[1-9])(?:\s+(?:please|minimum))?[.! ]*$/i);const k=pending.involved[0];if(n&&(k!=='story'||+n[1]<=2)){parsed={[k]:+n[1]};chosen=[k];}}
 const both=/^(?:(?:yes|yeah|okay)[,. ]+)?(?:both|both of them|require both|both features)(?: please)?[.! ]*$/i.test(t);
 if(both&&pending.allowBoth&&pending.involved.length>1&&pending.involved.every(k=>pending.values[k]!==undefined)){parsed=Object.fromEntries(pending.involved.map(k=>[k,pending.values[k]]));chosen=pending.involved;}
 if(both&&!chosen.length){sellerTurn(t);sellerReply('Which exact option or minimum should I use? I’ll keep the previous search unchanged.');return true;}
 if(chosen.length&&!idx.financeQuestion(t)&&!idx.educationQuestion(t)&&!idx.explainUnsupported(t)&&Object.keys(parsed).every(k=>pending.involved.includes(k))&&!/\b(?:not|rather than|don't|do not)\b/i.test(t)){
  state.idxAlternativeChoice=null;const merged=idx.mergeCriteria(pending.base,t,parsed);const valid=idx.link(merged);
  buyerProfile.preferences=merged;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};
  sellerTurn(t);
  if(valid.error){sellerReply(valid.error);return true;}
  if(pending.display){state.idxPendingSearch=null;unifiedConversation.searchPrepared=true;buyerProfile.pausedSearch=false;sellerReply('I’ll show the homes matching your search alongside our conversation.',{render:box=>renderIdxLink(box,valid.criteria)});}
  else{state.idxPendingSearch=valid.criteria;unifiedConversation.pending='search';sellerReply('I have your preferences. Would you like to see matching homes now?');}
  return true;
 }
 state.idxAlternativeChoice=null;return false;
}
// The published welcome chips have known intent and use the same conversation
// state as typed/voice turns. Do not send their fixed opening to a model.
function presetOpening(t){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled)return false;
 let reply='',replyOpts={};
 if(t==="I'd like to search homes in Chandler"||t==="I'd like to search homes"){
  unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none',searchPrepared:false};
  rememberBuyer(t);reply=t.endsWith('Chandler')?'Great! What price range are you comfortable with, and what features would you like?':'Okay, what city or area are you thinking?';
 }else if(t==='What is my home worth?'){
  resetOwnerShowing();sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.propertyRole='owner';sellerLookup.stage='address';sellerLookup.pausedAddressCandidate='';sellerLookup.partial='';unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};reply='Sure. What’s the property address?';
 }else if(t==='What can I afford?'){
  unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};
  reply='Let’s start with what you want to spend each month, rather than what a lender might approve. What is your comfortable total monthly housing budget?';
 }else if(t==='Can I buy before I sell my current home?'){
  const combined=combinedMoveDecision(t,state.combinedMove||{});if(!combined.handled)return false;
  state.combinedMove=combined.state;unifiedConversation={...unifiedConversation,goal:'both',pending:'none'};reply=combined.reply;
 }else if(t==='Do I have to sign a buyer-broker agreement before a showing?'){
  const education=globalThis.ACE_DAY3_PLAYBOOK?.buyerAgreementRequirementReply(t);if(!education)return false;
  reply=education+' This is general information; confirm your signed terms with a licensed real estate agent or broker.';replyOpts={source:{label:'Arizona REALTORS®: written buyer agreements',url:'https://www.aaronline.com/thegreateight/'}};state.topics.add('Buyer-broker agreement');
 }else return false;
 sellerTurn(t);sellerReply(reply,replyOpts);dialogue.push({role:'user',content:t},{role:'assistant',content:reply});dialogue=dialogue.slice(-10);return true;
}
// A local CMA offer is authoritative: a generic model answer must never
// convert a genuine acceptance or unrelated topic into a report refusal.
function ownerCmaRequestTurn(raw){
 if(!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive)return false;
 const t=String(raw||'').trim().replace(/[’‘]/g,"'"),stage=sellerLookup.stage,decision=sellerCmaOfferDecision(t);
 const offer=stage==='cmaOffer'&&decision==='accept'&&!ownerSellerBuyerPivot(t)&&!/[?]$/.test(t);
 const explicit=/\b(?:i|we)\s+(?:(?:would|'d)\s+like|want|need)\s+(?:(?:you\s+to|to)\s+)?(?:(?:send|email|prepare|make|build|get|do|provide)\s+(?:me|us)?\s*)?(?:a|the|my|our)?\s*(?:cma|market analysis|comparative market analysis)\b/i.test(t)||/^(?:please\s+)?(?:send|email|prepare|make|do)\s+(?:me\s+)?(?:a|the|my|our)?\s*(?:cma|market analysis)\b/i.test(t);
 if(!offer&&(!explicit||decision==='decline'||/[?]$/.test(t)||ownerSellerBuyerPivot(t)))return false;
 if(!offer&&/^(?:what|why|how|when|where|if|would a|can a)\b/i.test(t))return false;
 if(/\b(?:new|another|different|other) (?:home|house|property|address)\b/i.test(t)||parseSellerAddress(t))return false;
 if(!offer&&/\b(?:another agent|another realtor|my agent)\b/i.test(t)&&!/\b(?:send me|prepare me|make me)\b/i.test(t))return false;
 if(sellerLookup.represented===true||state.activeListingAdvice?.active){sellerTurn(raw);sellerReply('Since you already have a listing agent, please ask them to prepare or review your market analysis. No request was submitted.');return true;}
 if(!offer&&stage&&!/^cma(?:Offer|Systems|Upgrades|Timeline|Name|Email|Review|Address)$/.test(stage))return false;
 if(sellerLookup.cmaDisposition==='saved'&&!/\b(?:new|another|different property)\b/i.test(t)){sellerTurn(raw);sellerReply('Your market analysis request is already recorded. Delivery has not been confirmed. I won’t send a duplicate.');return true;}
 if(!offer&&stage==='cmaAddress'){sellerTurn(raw);sellerReply('What is the property’s street address, city and state?');return true;}
 sellerTurn(raw);state.journeyOffer=null;state.loanOfficerOffer=false;unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerLookup.cmaDisposition='requested';
 if(stage==='cmaName'){requestCmaName();return true;}if(stage==='cmaEmail'){askCmaName();return true;}if(stage==='cmaReview'){showCmaReview();return true;}
 if(stage==='cmaUpgrades'){sellerReply('What other improvements have you made to the home?');return true;}
 if(stage==='cmaTimeline'){askCmaTimelineOrName();return true;}
 if(!sellerLookup.address){sellerLookup.stage='cmaAddress';sellerLookup.pendingAddress='';sellerLookup.partial='';sellerLookup.cmaAddressConflict='';sellerReply('What is the property’s street address, city and state?');return true;}
 if(stage!=='cmaSystems')sellerLookup.cma=null;
 if(sellerLookup.status!=='success'&&!offer&&!stage){confirmOwnerCmaAddress(sellerLookup.address);return true;}
 askCmaSystems();return true;
}

// A topic change is not an address answer. Keep an unfinished valuation draft
// private in this browser, deactivate its intake, and require an explicit return.
function ownerValuationTopicSwitch(raw){
 if((!unifiedMode&&!globalThis.ACE_PRODUCTION_LIVE)||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||privateAgentRequest)return {text:raw};
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 const stages=['address','addressConfirm','details','retry'];
 const active=stages.includes(sellerLookup.stage);
 let saved=state.sellerTopicPaused;
 // A newly started valuation or a new chat must not restore an older draft.
 if(active&&saved){state.sellerTopicPaused=null;saved=null;}
 const switchMatch=t.match(/^(?:(?:oh|okay|ok|yeah|yes|well|actually|alright|all right|hey ace)[,.!? ]+)*(?:(?:i'm|i am|we're|we are) (?:changing|switching) (?:the )?(?:subject|topics?)|(?:(?:i|we) (?:want|would like|need)|(?:i|we)'d like) to (?:change|switch) (?:the )?(?:subject|topics?)|(?:let's|can we|could we|please) (?:change|switch) (?:the )?(?:subject|topics?)|(?:change|switch) (?:the )?(?:subject|topics?)|(?:new|different|another) (?:question|topic|subject)|(?:i|we) (?:have|got) (?:a |an )?(?:new|different|another) (?:question|topic|subject))(?=$|[,.!? ]|:)[,.!?: ]*/i);
 const q=switchMatch?t.slice(switchMatch[0].length).trim():t;
 const resume=/\b(?:go back(?: to)?|return(?: to)?|resume|continue(?: with)?|back to)\b.{0,60}\b(?:valuation|estimate|home value|my home|our home|selling|address)\b/i.test(t)||explicitOwnerValuation(t);
 if(saved&&!active&&!switchMatch&&resume&&!/\b(?:another|different|new|wrong|correct|change|update)\s+(?:home|house|property|address)\b/i.test(t)&&!parseSellerAddress(t)&&!partialSellerAddress(t)){
  const {stage,partial,pendingAddress,addressNumberConflict,detailKey}=saved;
  state.sellerTopicPaused=null;Object.assign(sellerLookup,{stage,partial,pendingAddress,addressNumberConflict,detailKey,known:true,brainGoal:'seller'});
  unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};sellerTurn(raw);
  if(stage==='addressConfirm'&&addressNumberConflict){sellerReply('I still have two possible street numbers. Which street number should I use?');return {handled:true};}
  if(stage==='addressConfirm'&&pendingAddress){confirmAzAddress(pendingAddress);return {handled:true};}
  if(stage==='details'&&sellerLookup.address){advanceSellerDetails();return {handled:true};}
  if(stage==='retry'&&sellerLookup.address){sellerReply('I still have your address. Would you like me to retry the estimate?');return {handled:true};}
  sellerLookup.stage='address';sellerReply(partial?'Of course. I still have the street address. '+missingSellerAddressPrompt(partial):'Of course. What’s the property address?');return {handled:true};
 }
 if(saved&&!active&&!switchMatch&&asksAddressReadback(t)&&(saved.partial||saved.pendingAddress)){sellerTurn(raw);const r=sellerAddressReadback(saved.partial,saved.pendingAddress||sellerLookup.address);sellerReply(r.text,{privateAddress:true,spokenFallback:r.spokenFallback});return {handled:true};}
 if(saved&&!active&&resume&&(parseSellerAddress(t)||partialSellerAddress(t)||/\b(?:another|different|new|wrong|correct|change|update)\s+(?:home|house|property|address)\b/i.test(t)))state.sellerTopicPaused=null;
 if(!active&&!saved&&!switchMatch)return {text:raw};
 if(!active&&sellerLookup.stage)return {text:raw}; // Never bypass CMA consent, submission or review.
 if(publicPrivateInput(q)||parseSellerAddress(q)||partialSellerAddress(q)||asksAddressReadback(q)||sellerConsentHold(q))return {text:raw};
 const agreement=/\b(?:buyer[ -]broker(?: (?:representation|employment))? agreement|buyer(?:'s)? (?:representation )?agreement|bba)\b/i.test(q);
 const bbaIntro=agreement&&/\b(?:don.t understand|do not understand|don.t get|do not get|not sure what|confused (?:about|by)|what (?:is|are)|explain|tell me about|help me understand|want to (?:know|learn) about)\b/i.test(q)&&!/\b(?:cancel|terminate|break|exit|enforce|lawsuit|compensation|commission|fee|pay|already signed|outside arizona|in (?:texas|california|florida|new york))\b/i.test(q);
 const requirement=globalThis.ACE_DAY3_PLAYBOOK?.buyerAgreementRequirementReply(q);
 const education=!!(requirement||bbaIntro||globalThis.ACE_IDX_LINK.educationQuestion(q)&&/\b(?:agreement|escrow|inspection|earnest money|appraisal|loan|mortgage|financing|preapproval|pre.approval|closing costs?|disclosure|spds|spuds|contract|commission|hoa|community heroes)\b/i.test(q));
 if(!switchMatch&&!education)return {text:raw};
 // Preserve the established composite address-confirmation + buyer-pivot route.
 if(!switchMatch&&ownerSellerBuyerPivot(q))return {text:raw};
 if(active){
  state.sellerTopicPaused={stage:sellerLookup.stage,partial:sellerLookup.partial,pendingAddress:sellerLookup.pendingAddress,addressNumberConflict:sellerLookup.addressNumberConflict,detailKey:sellerLookup.detailKey};
  sellerBrainPause('other');sellerLookup.partial='';sellerLookup.known=false;
 }
 state.journeyOffer=null;state.idxPendingSearch=null;state.loanOfficerOffer=false;state.incidentalPause=false;unifiedConversation={...unifiedConversation,goal:'general',pending:'none'};
 if(!q){sellerTurn(raw);sellerReply('Absolutely. What would you like to talk about instead?',{spokenFallback:'I’m ready to help. What can I answer for you?'});return {handled:true};}
 if((requirement||bbaIntro)&&aiMode&&!globalThis.ACE_PRODUCTION_LIVE)return {text:q}; // The server owns approved educational wording and its matching voice ticket.
 if(requirement||bbaIntro){
  const reply=(requirement||'Of course. A buyer-broker agreement is a written agreement between you and the real estate professional working with you as a buyer. It explains their services, how long the agreement lasts, whether it is exclusive, and how compensation works. You can negotiate its terms, including limiting it to one home or one day. You do not need to sign one just to browse online or visit an open house independently.')+' This is general information; confirm your signed terms with a licensed real estate agent or broker.';
  sellerTurn(raw);sellerReply(reply,{source:{label:'Arizona REALTORS®: written buyer agreements',url:'https://www.aaronline.com/thegreateight/'}});state.topics.add('Buyer-broker agreement');rememberUnifiedTurn(q,reply);return {handled:true};
 }
 return {text:q};
}

async function ask(raw){if(widgetMode&&widgetGreetingActive)window.parent.postMessage({type:"ace-widget-cancel-greeting"},location.origin);
 let t=String(raw||'').trim();if(!t)return;const firstVisitor=!hasVisitorTurn;hasVisitorTurn=true;if(widgetMode)widgetWelcomePlayed=true;++propertyMemoryTurn;
 if(firstVisitor&&presetSpeechPending&&presetOpening(t))return;
 if(state.showingFollowupShare&&/\b(?:don't|do not|stop)\s+(?:share|send|include)\b.{0,40}\b(?:chat|conversation|follow.up|financ(?:ing|ial))\b/i.test(t)){state.showingFollowupShare=null;sellerTurn(t);sellerReply('Okay. I won’t share the remaining follow-up conversation. Your earlier submitted request is unchanged.');return;}
 if(globalThis.ACE_PRODUCTION_LIVE&&/^(?:(?:please|actually|no)[,. ]+)*(?:send (?:the )?(?:request )?details only|(?:don't|do not|no) (?:share|include|send) (?:the |our |my )?(?:chat|conversation|transcript))[.!? ]*$/i.test(t.replace(/[’]/g,"'"))){const d=privateAgentRequest?.stage==='review'?privateAgentRequest:ownerShowingActive&&ownerShowingDraft.stage==='review'?ownerShowingDraft:sellerLookup.stage==='cmaReview'?sellerLookup.cma:null;if(d){d.shareConversation=false;sellerTurn(t);if(d===privateAgentRequest)agentContactReview(d);else if(d===ownerShowingDraft)ownerShowingNext();else showCmaReview();return;}}
 if(clearSpokenDti(t))return;
 if(state.ownerShowingChoicePending&&!/^(?:(?:yes|yeah|yep|sure|okay|ok)[,. ]+)?(?:a |the )?(?:showing|tour|viewing|appointment|request (?:a )?showing|schedule (?:a )?showing)(?: please)?[.!?, ]*$/i.test(t))state.ownerShowingChoicePending=false;
 const representationChanges=widgetMode?rememberBuyerRepresentation(t):{};
 if(ownerRepresentationSafety(t,representationChanges)){state.journeyOffer=null;state.loanOfficerOffer=false;return;}
 if(ownerReviewSafety(t)){state.journeyOffer=null;state.loanOfficerOffer=false;return;}
 if(ownerSellerCompensationEducation(t))return;
 const topicSwitch=ownerValuationTopicSwitch(t);if(topicSwitch.handled)return;t=topicSwitch.text;
 if(ownerBuyerCompensationEducation(t))return;
 if(ownerDirectListingEducation(t))return;
 if(ownerFaqTurn(t))return;
 if(await routeBuyerCmaDraft(t))return;
 if(await routeBuyerListingConversation(t))return;
 if(ownerCmaRequestTurn(t))return;
 if(routeAgentContact(t,representationChanges))return;
 if(routeCommunityHeroes(t))return;
 if(routeUncertainBuyerBudget(t))return;
 const lenderChoice=lenderChoiceDetails(t);if(loanOfficerTurn(t,lenderChoice))return;
 if(lenderChoice.preference&&lenderChoice.followup&&unifiedMode&&widgetMode&&sellerCmaQaEnabled&&!ownerShowingActive&&!sellerLookup.stage&&!busy){
  sellerTurn(lenderChoice.leading);t=lenderChoice.followup;
  if(explicitLoanIntroduction(t)&&loanOfficerTurn(t))return;
  const idx=globalThis.ACE_IDX_LINK,spoken=idx.ownerSearchPriceText(t,buyerProfile.preferences||{},'');
  const browse=/^(?:(?:actually|please|okay|well)[,. ]+)*(?:(?:(?:can|could) (?:you|i|we)|i(?:'d| would) like to|i want to|we(?:'d| would) like to|we want to|let['’]s) )?(?:show|find|browse|see|search(?: for)?|look (?:at|for)|pull up)\b.{0,70}\b(?:homes?|houses?|properties|listings?|results|matches)\b/i.test(t);
  if(browse&&!idx.shorthandPriceDraft(t)&&!idx.financeQuestion(t)&&!idx.educationQuestion(t)&&!idx.paused(t)&&!idx.alternativeFeatureIssue(spoken)&&!idx.rentalSearchIssue(spoken)&&(idx.extract(spoken).city||buyerProfile.preferences?.city)){
   state.journeyOffer=null;state.idxPendingSearch=null;state.postShowingOtherHomes=false;state.postShowingAgreement=false;state.postShowingFinancing=false;state.postShowingOpenQuestions=false;
   buyerProfile.pausedSearch=false;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none',searchPrepared:true};
   sellerTurn(t);search(spoken);return;
  }
 }
 if(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&!busy){if(postShowingFinancing(t))return;const status=buyerFinancingStatus(t);if(status)buyerProfile.financingStatus=status;}
 if(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&!busy){
  const unclear=/^\s*[\[<(](?:unintelligible|inaudible|background noise|noise|speech unclear)[\]>)][.! ]*$/i.test(t);
  const loop=/^(?:(?:sorry|hey|ace|no)[,. ]+)*(?:you(?:'re|’re| are) repeating yourself|you keep asking (?:me )?the same question|we(?:'re|’re| are) (?:going in circles|caught in a loop|stuck in a loop)|you(?:'re|’re| are) (?:caught|stuck) in a loop|i already answered that question|i already told you that)[.!? ]*$/i.test(t);
  if(unclear||loop){state.journeyOffer=null;state.incidentalPause=true;sellerTurn(t);sellerReply(loop?"I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics.":"Sorry, I didn’t understand that. Could you say it again?");return;}
 }
 if(ownerIncidentalTurn(t)){state.journeyOffer=null;return;}
 if(localJourneyTurn(t))return;
 if(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&!busy&&!sellerLookup.stage&&!ownerShowingActive&&!ownerSellerPropertyTopic(t)){const idx=globalThis.ACE_IDX_LINK,issue=!idx.educationQuestion(t)&&idx.rentalSearchIssue(t);if(issue){state.idxAlternativeChoice=null;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,pending:'none'};sellerTurn(t);sellerReply(issue);return;}}
 if(ownerAlternativeSearchTurn(t))return;
 if(unifiedMode&&state.pendingMonthlyTarget!==undefined&&!globalThis.ACE_IDX_LINK.ownerSearchConfirmation(t))delete state.pendingMonthlyTarget;
 if(busy){
  if(!ownerLookupInterruptible()||typeof sellerLookup.cancel!=='function')return;
  const cancelOnly=/^(?:(?:no|nah)[,. ]+)?(?:cancel|stop|never mind|hold off|not now|not right now|forget it|i changed my mind)(?:[,. ]+(?:the estimate|that|this))?[.! ]*$/i.test(t);
  const correction=/\b(?:street|house|address) number\b.{0,20}\b[1-9]\d{0,7}\b/i.test(t)||Boolean(parseSellerAddress(t)&&/\b(?:actually|sorry|correct|change|wrong|instead)\b/i.test(t));
  if(!cancelOnly&&!correction&&!ownerSellerBuyerPivot(t)){sellerTurn(t);sellerReply('I’m still waiting for the estimate. You can change subjects or ask me to stop the lookup.');return;}
  sellerLookup.cancel();sellerLookup.stage=null;sellerLookup.status=null;
  if(cancelOnly){sellerBrainPause('seller');sellerTurn(t);sellerReply('No problem. I’ve paused the home-value lookup.');return;}
  if(ownerSellerBuyerPivot(t))sellerBrainPause('buyer');
 }
 if(unifiedMode&&/^(?:who (?:do|are) you (?:work(?:ing)? for|with)|who (?:owns|runs) ACE|what (?:company|brokerage) (?:are you with|do you work for))[?! .]*$/i.test(t)){sellerTurn(t);sellerReply(ACE_BROKER_REPLY);return;}
 // An explicit report withdrawal cannot become a contact field, and a
 // hesitation while taking a name must never advance to the review stage.
 if(unifiedMode&&sellerCmaQaEnabled&&/^cma/.test(sellerLookup.stage||'')){
  const withdrawal=/^(?:no thanks|no thank you|cancel(?: the request)?|(?:actually[, ]+)?i changed my mind|no[, ]+i just want the estimate|i don.t want (?:a|the) cma)[.! ]*$/i.test(t);
  if(withdrawal||sellerLookup.stage==='cmaReview'&&globalThis.ACE_IDX_LINK.ownerSearchDecline(t)){const uncertain=sellerLookup.cma?.reconcileOnly===true;
   sellerTurn(t);sellerBrainPause('seller');sellerLookup.cma=null;sellerLookup.cmaDisposition='declined';unifiedConversation.pending='none';
   sellerReply(uncertain?'I won’t retry it. The earlier request status is not confirmed.':'No problem. Nothing was sent.');return;}
  if(sellerLookup.stage==='cmaName'&&/^(?:uh+|um+|hold on|hang on|wait(?: a second)?|one second|let me think|give me a minute|okay|yeah|sure)[.! ]*$/i.test(t)){
   sellerTurn(t);sellerReply(globalThis.ACE_PRODUCTION_LIVE?'Please provide your name, or cancel the request.':'Please provide a sample name for the test request.');return;
  }
 }
 if(state.ownershipClarify){const previous=state.ownershipClarify;state.ownershipClarify=null;if(/^(?:that(?:'s| is) (?:my|our) (?:home|house|property)|(?:my|our) home is that (?:one|property)|the (?:one|property) we just discussed)[.!?, ]*$/i.test(t.replace(/[’‘]/g,"'"))){const m=propertyMemory();m.owner=propertyKey(previous);m.focus=m.owner;if(sellerLookup.address&&propertyKey(sellerLookup.address)===m.owner){sellerLookup.propertyRole='owner';saveValuationMemory();}if(await routePropertyMemoryValuation('What is the value of my home?'))return;}}
 if(await routeOwnerPropertyStatus(t))return;
 rememberExplicitPropertyOwnership(t);
 if(ownerNoContactBrowse(t))return;
 if(ownerMixedDetailSearch(t))return;
 if(state.propertyMemory&&ownerSellerBuyerPivot(t)&&/\b(?:search|browse|look(?:ing)? (?:at|for)|show (?:me|us)|find (?:me|us))\b/i.test(t))state.propertyMemory.focus='';
 if(await routePropertyMemoryValuation(t))return;
 if(ownerSellerOpening(t))return;
 if(ownerSellerValueChoice(t))return;
 if(ownerSellerStreetNumberCorrection(t))return;
 if(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&state.propertyMemory?.focus&&asksAddressReadback(t)&&!/\b(?:my|our) (?:home|house|property|address)\b/i.test(t)){
  const record=state.propertyMemory.records[state.propertyMemory.focus];if(record?.address&&record.kind==='lookup'){sellerTurn(t);sellerReply('The property you just asked about is '+record.address+'.',{privateAddress:true,spokenFallback:'I’ve put the details you gave me in our conversation.'});return;}
 }
 if(ownerKnownPropertyStatement(t))return;
 if(ownerConversationRecall(t))return;
 if(ownerSellerFactRecovery(t))return;
 if(ownerBrokerSafetyEducation(t))return;
 if(ownerOfferEducation(t))return;
 if(ownerBuilderEducation(t))return;
 if(ownerSolarEducation(t))return;
 if(await ownerPublishedRates(t))return;
 if(routeSpokenDti(t))return;
 if(ownerPaymentTurn(t))return;
 if(unifiedMode&&sellerCmaQaEnabled&&!sellerLookup.address&&sellerLookup.known&&!ownerSellerBuyerPivot(t)&&!/\b(?:buy|buying|purchase|search|look for)\b/i.test(t)&&/\b(?:another|different) (?:home|house|property)\b/i.test(t)&&/\b(?:actually|instead|value|worth|estimate|market analysis|cma|address)\b/i.test(t)){sellerLookup.facts={};sellerLookup.systemAges='';sellerLookup.improvements='';sellerLookup.roofAnswered=false;sellerLookup.acAnswered=false;sellerLookup.upgradesAnswered=false;}
 if(rememberVolunteeredSellerDetails(t))return;
 if(ownerFeatureValueEducation(t))return;
 if(resumeKnownSeller(t))return;
 // A direct request for the value of one's own home must begin at the
 // local valuation intake, not the generic model's buyer/property questions.
 if(unifiedMode&&widgetMode&&sellerCmaQaEnabled&&!sellerLookup.stage&&!sellerLookup.address&&!ownerShowingActive&&!sellerConsentHold(t)&&!ownerSellerBuyerPivot(t)&&explicitOwnerValuation(t)&&!parseSellerAddress(t)&&!partialSellerAddress(t)){
  const revised=rememberSellerContext(t,sellerLookup);sellerLookup.intent=revised.intent;sellerLookup.timeline=revised.timeline;sellerLookup.propertyRole='owner';unifiedConversation={...unifiedConversation,goal:'seller',pending:'none'};sellerTurn(t);askSellerAddressBrain();return;
 }
 if((spokenBudgetDraft||spokenBudgetRetry||collapsedBudgetRange(t,buyerProfile.preferences||{},dialogue.at(-1)?.content||''))&&routeSpokenBudget(t))return;
 if(ownerHumanSearchCorrection(t))return;
 if(await routeOwnerListingFacts(t))return;
 if(ownerContextualSearchTurn(t))return;
 if(routeOwnerShowing(t))return;
 if(await askUnified(t))return;
 if(widgetMode)rememberBuyerRepresentation(t);
 // Only a direct reply to ACE's immediately preceding search offer can confirm it.
 // Consume on every turn so unrelated education, financing and refusals cannot leave stale permission.
 const pendingIdxSearch=state.idxPendingSearch;state.idxPendingSearch=null;
 if(idxMode&&pendingIdxSearch&&!sellerConsentHold(t)&&!publicPrivateInput(t)){
  const confirmation=t.replace(/^\s*(?:(?:uh|um|er|well)[, .]+)+/i,'');
  const affirmative=/^(?:(?:(?:yes|yeah|yep|sure|okay|ok|of course|absolutely|sounds good|go ahead|i(?:'d|’d| would) love to|show me|please do|please)(?:[,.! ]+please)?)|(?:yes|yeah|yep|sure|okay|ok)[,.! ]+(?:go ahead|show me|please do))[.!?, ]*$/i.test(confirmation);
  const decline=/^(?:no(?:[,.! ]+thanks?)?|no thank you|not now|not yet|maybe later|rather not|i(?:'m|’m| am) not ready|(?:i )?(?:don['’]t|do not) (?:want to |need to )?(?:see|search|look at)(?: (?:homes|them|listings))?)[.!?, ]*$/i.test(t);
  if(affirmative){buyerProfile.pausedSearch=false;buyerProfile.preferences={...pendingIdxSearch};sellerTurn(t);search(t);return;}
  if(decline){buyerProfile.pausedSearch=true;sellerTurn(t);sellerReply('No problem. We can keep talking without showing listings. What else would you like to know?');return;}
 }

 if(widgetMode){
  const priorTimeline=sellerLookup.timeline,priorSellerIntent=sellerLookup.intent;const revised=rememberSellerContext(t,sellerLookup);sellerLookup.intent=revised.intent;sellerLookup.timeline=revised.timeline;
  if(sellerLookup.known||sellerLookup.stage||explicitOwnerValuation(t)||revised.intent==='considering'||revised.intent==='curious')sellerLookup.contactPreference=sellerContactPreference(t,sellerLookup.contactPreference||'');
  const roadmap=sellerProcessEducation(t,state.lastSellerEducation);
  if(roadmap&&!sellerConsentHold(t)){state.lastSellerEducation=roadmap.topic;sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerTurn(t);const next=roadmap.topic==='listing'&&sellerLookup.intent==='considering'?localJourneyOffer('listing'):'';sellerReply(roadmap.reply+(next?' '+next:''));return;}
  state.lastSellerEducation=null;
  if(!sellerLookup.stage&&priorSellerIntent==='considering'&&revised.timeline&&revised.timeline!==priorTimeline
     &&!explicitOwnerValuation(t)&&!wantsCmaRequest(t)&&!sellerBuyerPivot(t)&&!sellerConsentHold(t)
     &&!parseSellerAddress(t)&&!partialSellerAddress(t)&&!/[?]/.test(t)){
   sellerLookup.known=true;sellerLookup.brainGoal='seller';sellerTurn(t);sellerReply('Got it. Would you like to start with your home’s value or talk through the selling process?');return;
  }
  if((sellerLookup.stage||sellerLookup.known)&&sellerBuyerPivot(t)&&!sellerConsentHold(t)){const priorSaved=sellerLookup.cmaDisposition==='saved',uncertain=sellerLookup.cma?.reconcileOnly===true;sellerBrainPause('buyer');sellerLookup.cma=null;if(!priorSaved)sellerLookup.cmaDisposition=uncertain?'held':'declined';if(sellerLookup.agentReview?.status==='offered')sellerLookup.agentReview.status='closed';}
  if(sellerLookup.stage&&!sellerConsentHold(t)){const lesson=localCmaEducation(t);if(lesson){sellerTurn(t);sellerReply(lesson);return;}}
  if(sellerLookup.agentReview&&await routeCmaAgentReview(t))return;
  // The most recent completed seller task gets status/courtesy first; never revive stale buyer approval.
  if(!sellerLookup.stage&&sellerLookup.brainGoal!=='buyer'&&sellerLookup.cmaDisposition==='saved'&&(sellerCompletedAcknowledgement(t,sellerLookup)||/^(?:has|was|is) it (?:been )?(?:sent|delivered)[?! .]*$/i.test(t))){if(await routeSellerBrain(t)==='handled')return;}
 }
 const lastAdvice=state.lastAdvice;state.lastAdvice=null;
 const comparisonReply=globalThis.ACE_DAY3_PLAYBOOK?.cmaComparisonContinuation(t,lastAdvice);
 if(widgetMode&&comparisonReply&&!sellerLookup.stage&&!privateInput(t)&&!sellerConsentHold(t)){sellerTurn(t);sellerReply(comparisonReply);return;}
 if(widgetMode){
  const policy=globalThis.ACE_DAY2_PLAYBOOK.activeListingDecision(t,state.activeListingAdvice);
  state.activeListingAdvice={active:policy.active,inAdvice:policy.inAdvice,turns:policy.turns};
  if(policy.handled&&!sellerLookup.stage){sellerTurn(t);sellerReply(policy.reply);return;}
 }
 const bbaEducation=globalThis.ACE_DAY3_PLAYBOOK?.buyerAgreementRequirementReply(t);
 if(bbaEducation&&!['lookup','cmaEmail','cmaName','cmaReview'].includes(sellerLookup.stage)&&!privateInput(t)&&!sellerConsentHold(t)){sellerTurn(t);sellerReply(bbaEducation+' '+"This is general information; confirm your signed terms with a licensed real estate agent or broker.",{source:{label:'Arizona REALTORS®: written buyer agreements',url:'https://www.aaronline.com/thegreateight/'}});state.topics.add('Buyer-broker agreement');dialogue.push({role:'user',content:'Asked whether a buyer agreement is required to browse or tour.'},{role:'assistant',content:bbaEducation});return;}
 // Keep owner details, addresses and contact slots inside the browser's seller state; they never enter generic AI or IDX.
 if(widgetMode&&(sellerLookup.stage||explicitOwnerValuation(t)||wantsSellerEstimate(t,sellerLookup.known)||wantsCmaRequest(t)
    ||(sellerLookup.known&&(parseSellerAddress(t)||partialSellerAddress(t)||asksAddressReadback(t))))){
  if(state.showingDraft)state.showingDraft={...state.showingDraft,active:false};
  if(state.paymentPlan)state.paymentPlan={...state.paymentPlan,active:false};
  if(wantsCmaRequest(t))sellerLookup.known=true;
  const routed=await routeSellerBrain(t);
  if(routed==='handled')return;
  if(handleSellerEstimate(t))return;
  if(sellerLookup.stage||publicPrivateInput(t)||sellerBrainPrivateTurn(t,sellerLookup)){sellerTurn(t);sellerReply('Let’s keep that information in your home-value conversation. Would you like to continue with your property details, or ask something else?');return;}
 }
 if(publicPrivateInput(t)||parseSellerAddress(t)||partialSellerAddress(t)||((sellerLookup.known||sellerLookup.brainGoal==='seller')&&sellerBrainPrivateTurn(t,sellerLookup))){
  // Unprompted addresses are not sent to AI; ask for the person's goal.
  if(widgetMode&&(parseSellerAddress(t)||partialSellerAddress(t))){sellerLookup.partial=partialSellerAddress(t);sellerTurn(t);sellerReply('Are you looking for a home-value estimate for that property, or are you interested in seeing it?');return;}
  q('prompt').value='';document.body.classList.add('active-chat');msg('you','[Personal or listing detail not sent]',{localOnly:true});sellerReply('Please use the ADT Realty website to view a listing or contact us directly if you choose. Nothing was submitted.',{render:box=>publicContactCard(box)});return;
 }
 if(idxMode&&state.idxPrepared&&state.idxPendingBathChoice){
  const choice=globalThis.ACE_IDX_LINK.resolveBathChoice(t,state.idxPendingBathChoice);
  state.idxPendingBathChoice=null;
  if(choice!==undefined&&!sellerConsentHold(t)){sellerTurn(t);search(choice+' bathrooms');return;}
 }
 if(idxMode&&state.idxPrepared&&globalThis.ACE_IDX_LINK.refineIntent(t,state.filters)&&!sellerConsentHold(t)){
  buyerProfile.pausedSearch=false;if(state.paymentPlan)state.paymentPlan={...state.paymentPlan,active:false};sellerTurn(t);search(t);return;
 }
 // Day 2 contains seller-side concession guidance. Do not send a buyer's
 // question about their own monthly payment through the seller-only route.
 const buyerFinanceQuestion=/\b(?:mortgage|interest rates?|monthly payments?|my payment|buy[ -]?down|discount points)\b/i.test(t)&&/\b(?:seller|lender|negotia\w*|closing costs?|buy[ -]?down|points|lower|reduc\w*|afford\w*|high|expensive)\b/i.test(t)
   &&!/\b(?:my buyer|the buyer wants|buyer is asking|my listing|i am selling|i'm selling|we are selling)\b/i.test(t);
 const buyerFinanceEducation=buyerFinanceQuestion&&!/\b(?:calculate|compute|estimate|run (?:the |my )?(?:numbers|payment)|work (?:out|up) (?:the |my )?(?:numbers|payment)|what (?:would|will) (?:my|the) (?:monthly |mortgage )?payment|how much (?:would|will) (?:my|the) (?:monthly |mortgage )?payment|payment (?:on|for) (?:a |the )?\$?\d)\b/i.test(t)
   &&/\b(?:why|what|how|can|could|would|does|should|negotiat\w*|lower|reduc\w*|afford\w*|high|expensive|help)\b/i.test(t);
 if(widgetMode&&(!buyerFinanceEducation||sellerLookup.stage)&&await routeDay2Education(t))return;
 // A direct rate or DTI educational question interrupts a stale buyer
 // showing, while leaving genuine private seller intake and approvals alone.
 if(widgetMode&&!sellerLookup.stage&&!state.paymentPlan?.active&&standaloneRateQuestion(t)){
  if(state.showingDraft)state.showingDraft={...state.showingDraft,active:false};
  sellerTurn(t);
  const answer=ACE_NO_RATE_QUOTE;
  sellerReply(answer);
  // A public rate question and boundary answer are safe conversational context;
  // keep them so the next turn can build on the answer rather than reset.
  dialogue.push({role:'user',content:t.slice(0,350)},{role:'assistant',content:answer});dialogue=dialogue.slice(-10);return;
 }
 // Consider a combined buy/sell dependency before a single-purpose funnel.
 // Preserve active private intake and explicit consent gates; never use this
 // conversational branch to create records or trigger tools.
 if(widgetMode&&!sellerLookup.stage&&!state.showingDraft?.active&&!state.paymentPlan?.active){
  const combined=combinedMoveDecision(t,state.combinedMove||{});state.combinedMove=combined.state;
  if(combined.handled){sellerTurn(t);sellerReply(combined.reply);return;}
  const advice=adtAdviceDecision(t,{localDtiUsed:buyerProfile.localDtiUsed});
  if(advice){rememberBuyer(t);sellerTurn(t);
   const opts=advice.tool==='proceeds'?{render:renderSellerProceeds}:advice.tool==='dti'||advice.tool==='combined-dti'?{render:box=>localDtiCard(box,{housing:buyerProfile.monthly??null,mode:advice.tool==='combined-dti'?'combined':undefined})}:{};
   // Only non-sensitive intent/context is retained; never save private inputs.
   sellerReply(advice.reply,opts);return;
  }
 }
 if(!sellerLookup.stage&&widgetMode&&routeBuyerShowing(t))return;const remembered=rememberSellerContext(t,sellerLookup);sellerLookup.intent=remembered.intent;sellerLookup.timeline=remembered.timeline;if((sellerLookup.intent==='considering'||sellerLookup.intent==='curious')&&sellerLookup.brainGoal!=='buyer')sellerLookup.known=true;if(sellerLookup.known&&!sellerLookup.address&&(!sellerLookup.stage||sellerLookup.stage==='address'))sellerLookup.facts=collectSellerFacts(t,sellerLookup.facts||{});const routed=buyerFinanceEducation&&!sellerLookup.stage?'generic':await routeSellerBrain(t);if(routed==='handled')return;if(routed!=='generic'&&handleSellerEstimate(t))return;rememberBuyer(t);if(widgetMode&&!buyerFinanceEducation&&routeBuyerPayment(t))return;
 if(/(?:not ready|not looking|don.t want|no longer|stop|rather not).*?(?:home|house|listing|look)/i.test(t)){state.mode=null;buyerProfile.pausedSearch=true;}
 else if(wantsResults(t))buyerProfile.pausedSearch=false;
  // A city-only statement of intent is discovery, not permission to dump
  // every listing. Explicit requests to show/browse listings still work.
  if(idxMode&&!state.idxPrepared&&!buyerProfile.pausedSearch){
   const idx=globalThis.ACE_IDX_LINK, ft=idx.extract(t), prefs=buyerProfile.preferences||{};
   const cityOnly=ft.city&&Object.keys(ft).every(k=>k==='city'||k==='area')&&!prefs.min&&!prefs.max;
   const explicitDisplay=/\b(?:show|see|browse|list|pull up|look at)\b/i.test(t);
   const buyingIntent=/\b(?:i|we)\b.{0,35}\b(?:need|want|looking|trying|planning|hoping|interested|buy|find|search|move)\b/i.test(t);
   if(cityOnly&&buyingIntent&&!explicitDisplay&&!idx.explainUnsupported(t)&&!idx.financeQuestion(t)&&!idx.paused(t)){sellerTurn(t);const answer='Great, '+ft.city+'. What price range are you thinking?';sellerReply(answer);dialogue.push({role:'user',content:t.slice(0,350)},{role:'assistant',content:answer});dialogue=dialogue.slice(-10);return;}
  }
 if(idxMode&&aiMode&&!buyerProfile.pausedSearch&&wantsResults(t)){
  const explicitDisplay=/\b(?:show|see|browse|list|pull up|look at|search for)\b/i.test(t);
  if(explicitDisplay){sellerTurn(t);search(t);return;}
 }
 if(!aiMode){
  const publicAnswer=globalThis.ACE_PUBLIC_ANSWERS?.reply(t);if(publicAnswer){sellerTurn(t);sellerReply(publicAnswer);return;}
  if(/\b(?:looking to sell|thinking about selling|considering selling|planning to sell|want to sell|i need to sell)\b/i.test(t)&&!wantsResults(t)){sellerTurn(t);sellerReply('Got it. Would you like to understand the selling process, your home’s value, or your estimated net proceeds?');return;}

  if(/^(?:buy|buying|sell|selling|both|general(?: real estate)?(?: questions?)?|i(?:'m| am) (?:thinking about|looking to|want to|considering) sell(?:ing)? (?:my |a |our )?(?:home|house|property)|i(?:'m| am) looking to buy (?:a )?(?:home|house))[.! ]*$/i.test(t)){
   sellerTurn(t);sellerReply(/sell/i.test(t)?'Got it. Would you like to understand the selling process, the value of your home, or your potential proceeds?':/^buy/i.test(t)||/buy/i.test(t)?'Of course. Are you beginning to explore, working out your budget, or ready to search homes?':'Absolutely. What would you like to know?');return;}
  if(wantsResults(t)&&!buyerProfile.pausedSearch){document.body.classList.add('active-chat');state.questions.push(t);msg('you',t);search(t);return;}
  guidedAsk(t);return;
 }
 if(privateInput(t)){guidedAsk(t);return;} // local-only name and contact capture
 if(browserModelPrivateText(t)){sellerTurn('[Private details kept in the browser]');sellerReply('Please keep personal contact, property and financial details in the local tools. Nothing was submitted.');return;}
 busy=true;q('composer').querySelector('button[type=submit]').disabled=true;q('composer').querySelector('button[type=submit]').textContent='Thinking…';q('prompt').value='';q('voiceStatus').textContent='ACE is thinking…';const start=performance.now();
 document.body.classList.add('active-chat');const history=dialogue.slice(-12).filter(h=>!browserModelPrivateText(h.content));state.questions.push(t);msg('you',t);scrollLatest();
 try{
 const r=await fetch('/ask-ace/full/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:t,context:contextSummary(),history,ui:widgetMode?'widget':'buyer',idx:idxMode,idxEmbedded,profile:{monthly:buyerProfile.monthly,paused:buyerProfile.pausedSearch,preferences:buyerProfile.preferences}})});
 if(!r.ok)throw Error('unavailable');const a=await r.json();
 if(typeof a.reply!=='string'||!a.reply.trim())throw Error('empty reply');
 // Honor an affirmation of ACE's immediately preceding offer.
 if(idxMode&&!a.cards?.length&&!buyerProfile.pausedSearch&&buyerProfile.preferences?.city&&/\b(?:would you like|do you want|shall i|can i|ready to)\b.{0,65}\b(?:see|show|browse|look at|search)\b.{0,65}\b(?:homes?|houses?|listings?|matches|results|options|them|those)\b/i.test(a.reply))state.idxPendingSearch={...buyerProfile.preferences};
 say(a.reply,{render:box=>renderCards(box,a.cards)});suggest([]);scrollLatest();if(!widgetMode&&a.cards?.some(c=>c.type==='request'&&c.kind==='Showing request')&&/(?:i (?:would like|want) to (?:see|tour|view)|schedule|book|request).*(?:it|home|house|property|tour|showing|viewing)/i.test(t)&&!/not ready|don.t want|rather not|if i|what happens/i.test(t))openHandoff('Showing request');
 if(!handsFree)q('voiceStatus').textContent='AI response in '+((performance.now()-start)/1000).toFixed(1)+'s';
 }catch{q('voiceStatus').textContent='Live AI temporarily unavailable.';say('Sorry, I couldn’t get a live response just now. Please try again.',{choices:[['Retry',()=>ask(t)]]});scrollLatest()}
 finally{busy=false;q('composer').querySelector('button[type=submit]').disabled=false;q('composer').querySelector('button[type=submit]').textContent='Send'}
}
fetch('/ask-ace/full/api/chat',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(x=>{ownerSpeechSelected=x?.ownerSpeechSelected===true;ownerSpeechEnabled=x?.ownerSpeechEnabled===true;if(x?.enabled){aiMode=true;unifiedMode=x.unified===true;q('aiBadge').textContent=unifiedMode?'Private QA · Unified ACE brain · Voice J v22':idxMode?'Live AI · Brokerage IDX search':'Live AI · Fictional home data';}else q('aiBadge').textContent='Guided tools · AI conversation not enabled'}).catch(()=>{q('aiBadge').textContent='Guided tools · AI conversation not enabled'});
q('composer').onsubmit=e=>{e.preventDefault();submitComposerTurn();};
q('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submitComposerTurn();}};
document.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>ask(b.dataset.ask));
q('summaryBtn').onclick=()=>openHandoff('Buyer brief');q('humanBtn').onclick=()=>{if(unifiedMode&&widgetMode&&sellerCmaQaEnabled){void ask("I'd like to talk to an ADT Realty agent");}else openHandoff('Agent introduction');};
q('restart').onclick=()=>{state.buyerListingReference='';state.buyerPriceReview=null;state.buyerCmaDraft=null;state.buyerBudgetHelp=false;state.sellerCommissionOffer=false;state.buyerCompensationOffer=false;state.showingFollowupShare=null;sharedVisibleTurns=[];sharedVisibleLength=0;sharedVisibleOverflow=false;resetOwnerShowing();spokenBudgetDraft=null;spokenBudgetRetry=false;resetSellerEstimate();stopHandsFree();stopDictation(true);dialogue=[];nextAck='';buyerProfile={};unifiedConversation={goal:'general',pending:'none',searchPrepared:false};privateDtiDraft=null;privateSpokenDti=null;privateAgentRequest=null;privateAgentOffer=false;privateHero={offered:false,declined:false,active:false};hasVisitorTurn=false;widgetWelcomePlayed=false;presetSpeechPending=false;++presetVoiceEpoch;state={name:'',questions:[],filters:{},results:[],mode:null,finance:{},topics:new Set(),home:null,requested:null,contact:{},pending:null,share:false,sms:false};q('conversation').replaceChildren();q('prompt').value='';document.body.classList.remove('active-chat');suggest(['What are today’s interest rates?','What can I afford?','Where do I get financed?','Find a home with a pool']);window.scrollTo(0,0)};
q('listen').onclick=()=>{if(globalThis.ACE_PRODUCTION_LIVE&&quietChat)selectChildChatMode('voice');voice=!voice;q('listen').setAttribute('aria-pressed',String(voice));q('voiceStatus').textContent=voice?(ownerSpeechSelected?'ACE spoken replies enabled.':'Spoken replies are enabled using your device voice.'):'Spoken replies off.';if(!voice)cancelAceSpeech();if(voice&&!window.speechSynthesis&&!ownerSpeechEnabled){voice=false;q('listen').setAttribute('aria-pressed','false');q('voiceStatus').textContent='Speech playback is not available in this browser.'}};
let recognition=null,recordTimer=null,voiceEpoch=0;
function micUI(active){q('mic').setAttribute('aria-pressed',String(active));q('mic').setAttribute('aria-label',active?'Stop dictation':'Speak to ACE');q('mic').querySelector('span').textContent=active?'Stop':'Speak';}
function stopDictation(abort=false){if(!recognition)return;const rec=recognition;if(abort){recognition=null;++voiceEpoch;clearTimeout(recordTimer);micUI(false);try{rec.abort()}catch{};return;}try{rec.stop()}catch{recognition=null;clearTimeout(recordTimer);micUI(false)}}
q('mic').onclick=()=>{
 if(globalThis.ACE_PRODUCTION_LIVE&&quietChat)selectChildChatMode('voice');
 if(handsFree)stopHandsFree();
 if(recognition){stopDictation();return;}
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Rec){q('voiceStatus').textContent='This browser does not support dictation. Use the keyboard microphone or type here.';return;}
 if(window.speechSynthesis)speechSynthesis.cancel();
 const epoch=++voiceEpoch;const original=q('prompt').value.trim();let got=false,error=false;
 try{
 const rec=new Rec();recognition=rec;rec.lang='en-US';rec.interimResults=true;rec.continuous=true;micUI(true);
 q('voiceStatus').textContent='Starting microphone… browser voice processing may be remote.';
 rec.onstart=()=>{if(epoch!==voiceEpoch)return;q('voiceStatus').textContent='Listening… speak naturally. Tap Stop when you’re done.';recordTimer=setTimeout(()=>stopDictation(),45000);};
 rec.onresult=e=>{if(epoch!==voiceEpoch)return;const parts=[];for(let i=0;i<e.results.length;i++){const part=e.results[i][0]?.transcript;if(part)parts.push(part.trim());}if(parts.length){got=true;q('prompt').value=[original,...parts].filter(Boolean).join(' ');q('voiceStatus').textContent='Listening… tap Stop when finished, then review and Send.';}};
 rec.onerror=e=>{if(epoch!==voiceEpoch)return;error=true;const reason=e.error;q('voiceStatus').textContent=reason==='not-allowed'||reason==='service-not-allowed'?'Microphone permission is blocked. Allow the microphone in your browser or type instead.':reason==='no-speech'?'No speech detected. Try again or type.':reason==='audio-capture'?'No microphone available. Check your microphone or type.':'Voice recognition interrupted. Try again or type.';};
 rec.onend=()=>{if(epoch!==voiceEpoch)return;recognition=null;clearTimeout(recordTimer);micUI(false);if(!error)q('voiceStatus').textContent=got?'Transcription ready. Edit if needed, then Send.':'No speech received. Tap Speak to try again.';if(got)q('prompt').focus();};
 rec.start();
 }catch{recognition=null;clearTimeout(recordTimer);micUI(false);q('voiceStatus').textContent='The microphone could not start. You can type instead.';}
};
// Buyer-controlled, half-duplex browser voice loop; no provider-specific speech API or recorded audio storage.
let handsFree=false,hfRec=null,hfEpoch=0,hfTimer=null,hfSpeech=null,hfStart=0,hfIdleSince=0;
let hfSettleTimer=null,hfCarry='',hfLastSpeechAt=0,hfCarryLow=false,hfUnclearCount=0;
let ownerSpeechSelected=false,ownerSpeechEnabled=false;let hfAudioURL=null,hfVoiceAbort=null,hfPlaybackWatch=null,voiceChars=0,widgetGreetingActive=false,widgetWelcomePlayed=false,widgetVoiceRequestNonce=0;
const VOICE_SESSION_LIMIT=4000;
const ACEAI_FAQ=[{"id":"what","question":"What is AceAI?","answer":"I’m AceAI, your AI-powered real estate concierge provided by ADT Realty Arizona. ACE stands for Ask, Connect, Explore. I’m here to answer questions and help you explore your options without obligation.","patterns":["^(?:what (?:is|are) (?:ace ?ai|you)|who are you|what does ace(?: ?ai)? stand for|tell me about (?:ace ?ai|yourself))$"]},{"id":"person","question":"Is AceAI a real person?","answer":"No, I’m artificial intelligence, not a real person or a licensed real estate agent. I’m a tool ADT Realty provides to help you get real estate information.","patterns":["^(?:(?:are|is) (?:you|ace ?ai) (?:a )?(?:real person|person|human|real human|robot|artificial intelligence|ai|real estate agent|realtor)|are you real|are you actually human)$"]},{"id":"capabilities","question":"What can AceAI do?","answer":"I can help you search for homes and find a starting estimate of your home’s value. I can answer questions about buying, selling or financing, and help you prepare a showing or market analysis request. During this preview, requests are not sent. Think of me as your first stop for real estate information. When you’re ready, you can connect with a real ADT Realty agent.","patterns":["^(?:what can (?:you|ace ?ai) do(?: for me)?|what (?:do|can) you help (?:me )?with|how can (?:you|ace ?ai) help (?:me|us)|what are (?:your|ace ?ai's) capabilities|what do you do)$"]},{"id":"mistakes","question":"Can AceAI make mistakes?","answer":"Yes. I can misunderstand you or give information that is incomplete or inaccurate. Please verify important details with a qualified professional. If something doesn’t sound right, tell me and I’ll do my best to regroup.","patterns":["^(?:(?:can|does|do|will) (?:you|ace ?ai) make mistakes|(?:are|is) (?:you|ace ?ai) always right|(?:can|could) (?:you|ace ?ai) be wrong|do you ever get (?:things|answers) wrong|can ai make mistakes)$"]},{"id":"realtor","question":"Can AceAI replace my Realtor?","answer":"No. I can help you get informed, but I’m not a substitute for a licensed real estate professional. Your agent can provide personalized guidance, representation, negotiation and help throughout a transaction. My job is to help you explore, not replace your agent.","patterns":["^(?:(?:can|will|does) (?:you|ace ?ai) replace (?:my|a|our|the) (?:realtor|real estate agent|agent)|do i (?:still )?need (?:a|an|my) (?:realtor|real estate agent|agent)|(?:are|is) (?:you|ace ?ai) (?:a )?licensed(?: real estate agent| realtor)?|do you replace agents)$"]},{"id":"limits","question":"What can AceAI not do?","answer":"I can provide general information and estimates, but I can’t give legal advice, approve a loan, guarantee a home’s value, negotiate on your behalf, or confirm an appointment. A licensed agent, lender, appraiser or attorney can help with those matters.","patterns":["^(?:what (?:can(?:not|'t)|can't) (?:you|ace ?ai) do|what are (?:your|ace ?ai's) limitations|what (?:can|could) (?:you|ace ?ai) not do|can (?:you|ace ?ai) (?:give (?:me )?legal advice|approve (?:a|my) loan|guarantee (?:a|my) home(?:'s)? value))$"]},{"id":"showing","question":"Does AceAI confirm my showing appointment?","answer":"No. I can help you prepare a showing request. During this preview, no request is sent and no appointment is booked. Outside the preview, an agent must check availability and confirm the appointment with you.","patterns":["^(?:(?:does|can|will) (?:ace ?ai|you) (?:confirm|book) (?:my|a|the) (?:showing|showing appointment|appointment)|is a showing request a confirmed appointment)$"]},{"id":"agent","question":"When do I need to talk to an agent?","answer":"You can explore here and ask questions at your own pace. When you’re ready for personalized guidance or to take the next step, a real ADT Realty agent can help. Real estate information without obligation.","patterns":["^(?:when (?:do|should) (?:i|we) (?:need to )?(?:talk|speak) (?:to|with) (?:a|an|my|our) (?:real estate )?(?:agent|realtor|real person)|do i have to (?:talk|speak) to (?:an agent|a realtor|a real person))$"]}];
if(globalThis.ACE_PRODUCTION_LIVE){ACEAI_FAQ.find(x=>x.id==='capabilities').answer="I can help you search for homes and find a starting estimate of your home’s value. I can answer questions about buying, selling or financing, and help you submit a showing, market analysis, or agent contact request when you choose. Think of me as your first stop for real estate information. When you’re ready, I can connect you with a real ADT Realty agent.";ACEAI_FAQ.find(x=>x.id==='showing').answer="No. I can help you prepare and submit a showing request after you review it. An ADT Realty agent must check availability and confirm the appointment with you. A request is not a confirmed appointment.";}
const OWNER_VOICE_PHRASES=new Set(["Selling the entire property and transferring your own interest are different. It depends on how title is held, whether the estate has distributed the property, and any agreement or court restrictions. Co-owners may negotiate a buyout or a sale together, and Arizona law also has a court partition process. Have an Arizona real estate or probate attorney review the title and estate documents before deciding. This is general information, not legal advice.","I can help you compare objective property features and point you to independent local police crime data or school district information. I won’t rank neighborhoods by the people who live there or give a subjective safety guarantee. You can review the same reliable data for any area and decide what fits your needs.","If repayment is expected, do not describe the money as a gift or sign a gift letter saying otherwise. Tell your lender about the expected repayment before applying or closing. Gift-fund and borrowing rules depend on the loan program; your lender can explain what is allowed and how it must be documented.","A basement and the number of above-ground stories are different things. A single-story home can have a basement. Finished below-grade space can contribute to value but is generally reported separately from above-grade living area in appraisals. Check the listing’s exterior-story and basement fields, assessor details, and the actual appraisal rather than assuming they count alike.","Do you mean the property on the screen or the address you just asked me to check?","I found more than one listing at that address. What is the full street address, including the unit number?","Don’t assume the remaining solar payments automatically become yours. The solar contract may require approval to transfer it, or the seller may need to pay it off. The purchase agreement can address who pays, so verify the balance and transfer terms with the solar company, your lender and your agent before agreeing.","Yes, you can offer less than the list price. I wouldn’t choose a discount just from the asking price alone. Look at comparable sales, condition, competition and the seller’s situation with your agent; then decide what price and terms make sense for you. The seller can accept, counter or reject the offer.","The builder’s on-site sales representative works for the builder. You can ask about having your own independent buyer’s agent. Builders can have registration and compensation policies, especially if you visited before bringing your agent, so clarify those in writing before signing anything. Don’t assume the builder will pay your agent or that you have to use the builder’s representative. Confirm your agreement with a licensed real estate professional.","First verify whether the solar is owned outright, financed, leased, or prepaid. Ask for the actual solar agreement and balance, transfer or qualification requirements, and any payoff or removal terms. Who pays or takes over the agreement depends on the actual contract and what buyer and seller negotiate. Review those documents with your lender and licensed real estate professional before committing.","Got it. I’ve noted those details for your own home, separately from the homes you’re looking at.","If the listing agent is only providing access on the seller’s behalf and is not working with you as a buyer, a written buyer agreement is not required for that access. If an agent is working with you as a buyer, a written agreement is required before an in-person or live virtual tour. Ask the agent who they represent. This is general information; confirm your signed terms with a licensed real estate agent or broker.","No, you do not need a buyer agreement just to browse online or visit an open house on your own. Before touring with a buyer’s agent, a written agreement is required; its scope, length and compensation are negotiable. This is general information; confirm your signed terms with a licensed real estate agent or broker.","Yes, before touring a home with a buyer’s agent, you need a written buyer agreement. It can be limited to one property or one day; scope and compensation are negotiable. You can browse online or attend an open house on your own without signing one. This is general information; confirm your signed terms with a licensed real estate agent or broker.","Do you mean the property we just discussed, or your own home at a different address?","I couldn’t verify an active listing for that property, so I can’t confirm its listing details.","Which property would you like me to check? Open the home or tell me its address.","I’ll use the address you already gave me. How many bedrooms and bathrooms does the home have?","I’ll use the address you already gave me. Is it a single-story or two-story home?","I’ll use the address you already gave me. Does it have a private pool?","I’ll use the address you already gave me. How many garage spaces does it have?","Your automated estimate for that property is already shown in the conversation.","I found an active listing for that exact address in the live IDX. I’ve opened the listing so you can review it.","I couldn’t find an active, displayable IDX listing for that exact address. That doesn’t necessarily mean it isn’t for sale.","I found more than one matching listing. Could you confirm the full address, including any unit number?","I couldn’t verify that listing in the live IDX right now. I don’t want to guess.","What is the full street address and Arizona city of the home you want to check?","I’ve put your estimated monthly principal and interest payment in the conversation. Taxes, insurance and other housing costs are separate. Would you like to search for homes that fit your plans?","I’ve put your estimated monthly principal and interest payment in the conversation. Taxes, insurance and other housing costs are separate. Would you like to request a showing for one of the homes you find?","You can use the contact option to request a listing consultation with an ADT agent. Nothing has been sent or booked.","I’ve noted the other home. I’ll bring your search back. Say “showing” once the home is visible.","No problem. Be sure to bookmark me and come back anytime.","While the agent is working on confirming a live appointment, you can still ask me about financing, the buyer-broker agreement, or any other real estate questions. What can I help you with?","For an actual tour, the agent can discuss the buyer-broker agreement when confirming the appointment. While the agent is working on confirming a live appointment, you can still ask me about financing, the buyer-broker agreement, or any other real estate questions. What can I help you with?","No problem. Getting pre-approved can help you understand your budget. While the agent is working on confirming a live appointment, you can still ask me about financing, the buyer-broker agreement, or any other real estate questions. What can I help you with?","Your financing preference is noted. You don’t need to share private financial details here. While the agent is working on confirming a live appointment, you can still ask me about financing, the buyer-broker agreement, or any other real estate questions. What can I help you with?","Have they issued your pre-approval yet?","Are there any other homes you’d like to see?","Which other home would you like to see? I’ll bring your search back.","No problem. Is there anything else I can help you with?","Your test showing request is recorded. For a live request, we’d work on confirming the appointment and contact you once it’s official. Nothing is booked or confirmed in this test. Are there any other homes you’d like to see?","Your test showing request was previewed. Nothing was sent or booked. Are there any other homes you’d like to see?","Your test showing request is recorded. For a live request, we’d work on confirming the appointment and contact you once it’s official. Nothing is booked or confirmed in this test. Have you spoken with a lender yet, or have you already been pre-approved?","Your test showing request was previewed. Nothing was sent or booked. Have you spoken with a lender yet, or have you already been pre-approved?","Your financing preference is noted. You don’t need to share private financial details here.","No problem. Getting pre-approved can help you understand your budget. Would you like information on how to get started?","Have you spoken with a lender yet, or have you already been pre-approved?","Before an agent-led tour, a written buyer-broker agreement is required. Are you currently working with another real estate agent or under an active buyer-broker agreement?","Are you currently working with another real estate agent?","The request is still being checked. Please review its status on screen; do not send another request. Nothing is booked or confirmed.","Your test showing request is recorded. For a live request, we’d work on confirming the appointment and contact you once it’s official. Nothing is booked or confirmed in this test.","I’ll show homes without a private pool. Community pools are not filtered.","Great, let’s get your showing details. I’ll show you the completed request to review before anything is sent.","I see you changed the form. Please verify the updated details. Should I send this test request? Nothing has been sent.","The form changed and some details are incomplete. Please finish and review it on screen, then confirm again. Nothing has been sent.","The form changed. Please review your details on screen. Nothing was sent.","I’ve put the details you gave me in our conversation.","I’ve put your search preferences in our conversation.","I don’t have confirmed home-search preferences yet. Tell me what you’re looking for.","No, you do not need a buyer agreement just to browse online or visit an open house on your own. Before touring with a buyer’s agent, a written agreement is required; its scope, length and compensation are negotiable. This is general information; confirm your signed terms with a licensed real estate agent or broker.","Yes, before touring a home with a buyer’s agent, you need a written buyer agreement. It can be limited to one property or one day; scope and compensation are negotiable. You can browse online or attend an open house on your own without signing one. This is general information; confirm your signed terms with a licensed real estate agent or broker.","Sorry, I didn’t understand that. Could you say it again?","I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics.","Take your time. We can pick up where we left off.","Welcome back. The previous question is still in our conversation.","Got it. That’s your monthly housing target, not a purchase price. Would you like to explore affordability?","Possibly. ADT can help negotiate a seller credit toward closing costs, subject to the seller agreeing and your lender’s program limits. Would you like to explore those costs?","Did you mean a percentage down or a dollar amount?","Is that your target monthly housing payment, or would you like to calculate the payment on a specific purchase price?","I’ve put your estimated monthly principal and interest payment in the conversation. Taxes, insurance and other housing costs are separate.","Please confirm the purchase price shown in our conversation.","What purchase price are you considering?","How much were you thinking of putting down?","Would you like me to illustrate zero down for an eligible VA loan?","Are you familiar with current mortgage rates?","Would you like to use the national example shown, or your own quoted rate?","What interest rate should we use for the example?","Shall we use a 30-year fixed term?","I’m still waiting for the estimate. You can change subjects or ask me to stop the lookup.","No problem. I’ve paused the home-value lookup.","I’ve noted those details. What’s the property address?","I’ve noted those details. Would you like to start with your home’s value or talk through the selling process?","How old are the roof and AC, if you know?","Features and condition matter. An agent compares similar nearby homes with and without the feature, along with condition, layout and recent sales. It is not a fixed dollar adjustment.","Days on market isn’t shown on this listing. I don’t want to guess.","I’ve put the listing information in our conversation.","Open the home you mean, then I can read the information shown on that listing.","That information is not shown on the selected listing, so I don’t want to guess.","Would you like me to show you matching homes now?","Please confirm the address shown, or tell me what needs correcting.","I have the address shown in chat. Is that correct?","That time has already passed. What future date and time should I request?","A good answer needs verified recent comparable sales and property-specific context. I can gather your question for an ADT agent to review. I cannot calculate a verified market value in this conversation.","A lender can help you compare conventional, FHA, VA (if eligible), or other loan options and explain closing costs. Preapproval means the lender reviews your income, credit, debts and assets. It is not a final loan approval. We can help you get connected, with your permission.","Agent fees are negotiable, not set by law. Your written agreement describes what your agent is paid. You can ask the seller to contribute, but any difference you might owe depends on the agreement and the negotiated offer. Before signing, ask exactly how payment works.","And how many bathrooms?","And how many bedrooms?","And what fictional test name should I put on the request?","Are you looking for a home-value estimate for that property, or are you interested in seeing it?","Attending an open house independently generally does not require a buyer agreement. An ordinary sign-in may still be requested. If a buyer’s agent is working with you on a tour, a written buyer agreement is required beforehand.","Before touring a home with a buyer’s agent, a written buyer agreement is required. It can be limited to one property or one day. Check the services, duration, exclusivity, termination terms and compensation. Those terms can be negotiated. Visiting an open house independently generally does not require a buyer agreement.","Cancelled. Nothing was sent.","Choose the home first. In the private showing-request form, enter your preferred Arizona date and time, whether you already have an agent, your test name and contact preference, and explicitly authorize the request. No appointment is booked until an agent checks availability.","Days on market is not a supported searchable IDX filter right now.","Does it have a private pool?","Enter a down payment below the purchase price.","Got it. Do you have a timeline in mind, or are you mainly trying to understand the value first?","Got it. I’ve noted that you’d like an agent to go over the market analysis with you. Do you have any other questions?","Got it. Would you like to start with your home’s value or talk through the selling process?","Got it. Would you like to understand the selling process, your home’s value, or your estimated net proceeds?","Great. To make it more useful, how old are the roof and AC, if you know, and have you made any major upgrades? Take your time.","Have you made any other major improvements or upgrades?","Here’s your free estimate. For more accurate pricing, would you like us to prepare a market analysis and email it to you?","How many bedrooms and bathrooms does the home have?","How many garage spaces does it have?","How much cash are you planning to put down? For this budget illustration, give me a dollar amount, not a percentage.","How much of that budget should we set aside each month for property tax, insurance, HOA and possible mortgage insurance? This is an estimate only.","I can help you understand the selling process and explore your options. What would you like to know?","I can make a warm introduction, including the questions and preferences you choose to share. No commitment to representation.","I can prepare a listing-update request using the criteria we discussed. Live search is available, but saved listing alerts are not enabled in this conversation.","I can show a rough planning range, but financing, title fees, prepaid items and negotiated credits vary. What purchase price are you considering?","I can’t search that city in the current IDX feed. What other city are you thinking?","I couldn’t confirm the agent review request. Would you like me to check its status?","I couldn’t confirm the test request. Would you like me to check its status?","I couldn’t get a reliable answer right now. You can try again or continue when you’re ready.","I couldn’t get a reliable answer to that question just now. Could you try asking it again?","I couldn’t uniquely match that address in the homes currently displayed. Tap the correct property or tell me its full street address. I can open the showing-request form here once the property is identified. No request or appointment has been made.","I don’t have a reliable answer to that question in the current guided version. You can ask about selling, buying, financing, or use the local tools. If you like, an ADT agent can help.","I have the address in Arizona, as shown in the chat. Is that correct?","I have your address in the conversation. Is it correct?","I have your search preferences. Would you like to see matching homes now?","I heard two different addresses. Please repeat the correct one.","If you already have an agent, coordinate with them before signing anything new. The listing agent may represent the seller, not you. Your own agent can clarify the agreement and terms.","Is it a single-story or two-story home?","I’ll show that search alongside our conversation. You can keep talking to me while you browse.","I’ll show the homes matching your search alongside our conversation.","I’m ready to help. What can I answer for you?","I’ve got the AC. How old is the roof, if you know?","I’ve got the roof. How old is the AC, if you know?","I’ve put the details in the conversation so you can review them.","I’ve reached the current conversation limit. Give me a little time, then ask again. Your private tools remain available.","Just say yes if the details are correct, or tell me what needs changing.","Let’s keep that information in your home-value conversation. Would you like to continue with your property details, or ask something else?","Let’s keep those private figures in the local worksheet, not the AI conversation.","Let’s start with what you want to spend each month, rather than what a lender might approve. What is your comfortable total monthly housing budget?","Minimum square footage exceeds the maximum. What range should I use?","No problem. I won’t send a showing request from this conversation. You can keep browsing.","No problem. Nothing was sent.","No problem. We can keep talking without showing listings. What else would you like to know?","No problem. What else can I help you with?","No problem. You can keep the estimate and come back anytime.","Of course. We can keep talking here if you have other questions.","Okay, let me get a few more details. How many bedrooms and bathrooms does the home have?","Okay, let me work up a quick estimate.","One moment.","Please clarify that search filter.","Please confirm the requested showing details in the conversation. Nothing is booked yet.","Please enter a rate between 0% and 25% and a 15-, 20-, or 30-year term for this illustration.","Please provide a sample name for the test request.","Please repeat the correct street number and address so I don’t use the wrong property.","Please use the ADT Realty contact form for your contact details.","Please use the ADT Realty website to view a listing or contact us directly if you choose. Nothing was submitted.","Since you already have an agent, ask them to arrange the showing. Nothing is booked here.","Since you already have an agent, please ask them to arrange the showing. No appointment or request was made here.","Since you already have an agent, please ask them to arrange the showing. You can keep browsing here without obligation.","Since you’re already working with an agent, please ask them to arrange the showing. You’re welcome to keep browsing homes here without obligation. Nothing is booked in this conversation.","Sorry, I couldn’t get a live response just now. Please try again.","Sure. What’s the property address?","Tap the home you want in your search results, then say “request a showing.” Nothing has been requested or booked.","Tap the property you want in the live results first, then say “request a showing.” I can open the form right here. No appointment or request has been made.","Thank you. Your test market analysis request is recorded. An agent hasn’t physically viewed the home, and email delivery hasn’t been confirmed. Would you like an agent to go over the CMA with you?","Thanks. I have what I need for the market analysis. Are the name and details shown here correct?","The automated estimate is based on the address. The details you shared help us prepare the more accurate market analysis, but they don’t change the automated estimate.","The details are shown in the conversation. What else can I help with?","The earlier request was not confirmed. I’ll review these corrected details as a new request instead.","The extra housing costs need to be less than your total budget. Try a different amount.","The live search currently supports a private-pool filter, but not other pool options. Would you like a private pool or no pool filter?","The minimum price exceeds the maximum. What price range should I use?","The name helps label the requested market analysis. You can use a sample name in this preview or leave the request unfinished.","The person opening the door may represent the seller, or may be working with you as a buyer. Ask which relationship you’re entering and what services will be provided. Don’t assume someone represents you just because they meet you at a showing.","The request is still processing. I can check its status when it finishes.","The showing-request form is already open beside ACE. Review the property and your preferred date, time and contact method there. No appointment is booked or confirmed.","The starting build year exceeds the ending year. What range should I use?","This search supports including that feature, not excluding it. Would you like to remove the filter?","Watching a prerecorded listing video is different from having a buyer’s agent conduct a live virtual tour for you. Ask the agent about the written agreement and who they represent before a live tour.","What city are you thinking?","What home price are you considering?","What improvements have you made?","What is the ZIP code for that address?","What is the full property street, city and state?","What is the full street address, city, state and ZIP code?","What is the property’s street address, city and state?","What price range are you comfortable with?","What test email should I use?","What’s the property address?","Which property would you like to see? Select a home from your search results, then you can request a showing. Nothing is confirmed yet.","Which street number, city and state should I use? Please repeat the correct address.","Would you like me to put in a free market analysis request, or would you prefer to keep just the estimate?","Would you like to see homes matching those preferences?","You don’t have to be selling to request a report. What name should I use for the request?","You don’t need contact information to use the estimate. An email is only needed to deliver the report you requested. I don’t have a verified privacy policy to quote.","You're welcome!","Your automated estimate is already shown above. If you want a new estimate for a different property, tell me its address.","Your estimate is shown above. If you want to look up a different property, just give me its address.","Your owner-only test CMA request has been previewed. Nothing was submitted or emailed. You can keep testing or ask another question.","Your sale price isn’t what you take home. Let’s subtract the mortgage payoff, negotiated compensation, closing costs and any seller credits. You can enter your own figures here privately.","Your search is ready. Open it to see current ARMLS listings on the ADT Realty website. No sign-in is needed.","Your search is ready. You can keep talking while you browse.","Your test CMA request is already recorded, and email delivery hasn’t been confirmed. I won’t send a duplicate or request an agent review.","Take your time. Nothing has been sent.","Nothing has been sent. If you want to continue, please ask me to review the request again.","No problem. Nothing new was sent.","Sure, let’s start fresh. What can I help you with?","Which day or time should I use? I’ll keep your current request unchanged until you confirm.","I’ve put your requested date and time in the conversation. Nothing is booked.","I’ve put the name in the conversation.","Which city should I use? I’ll keep the search unchanged until you choose.","Which city should I search instead? I’ll keep your current search unchanged.","What interest rate should we use instead?","Which loan term would you like to use?","How much would you like to put down instead?","Which purchase price should I use?","Which loan program would you prefer to use?","For an actual tour, the agent can discuss the buyer-broker agreement when confirming the appointment.","For an actual tour, the agent can discuss the buyer-broker agreement when confirming the appointment. Have you spoken with a lender yet, or have you already been pre-approved?","For an actual tour, the agent can discuss the buyer-broker agreement when confirming the appointment. No problem. Is there anything else I can help you with?","I don’t quote mortgage rates. A licensed mortgage lender can provide current rates and terms for your situation.","What interest rate would you like me to use for your illustration?","I don’t quote mortgage rates. A licensed mortgage lender can provide current rates and terms for your situation. What interest rate would you like me to use for your illustration?","An introductory payment is not necessarily your long-term payment. Your lender should confirm the actual terms and full payment. I’ve put the details in our conversation.","I don’t quote mortgage rates for individual borrowers. A licensed mortgage lender can provide current rates and terms for your situation.","Every situation is different, so I recommend speaking with a licensed loan expert. Would you like us to connect you with a loan officer?","Published national averages are not your individual rate. Every situation is different, so I recommend speaking with a licensed loan expert. Would you like us to connect you with a loan officer?","Published national averages are not your individual rate. A licensed loan expert can explain your options.","No problem. We can keep exploring financing or homes without speaking with a loan officer.","You can request a loan-officer introduction using our contact option. Choose what information to share. Nothing has been sent or arranged."]);
for(const phrase of ["Have you spoken with a lender yet, or are you already pre-qualified or pre-approved?","While the agent is working on confirming your appointment, you can still ask me about financing or any other real estate questions. What can I help you with?","No problem. Getting pre-approved can help you understand your budget. While the agent is working on confirming your appointment, you can still ask me about financing or any other real estate questions. What can I help you with?","Your financing preference is noted. You don’t need to share private financial details here. While the agent is working on confirming your appointment, you can still ask me about financing or any other real estate questions. What can I help you with?","Prequalification is a useful start. A loan officer can help you confirm preapproval and your budget. While the agent is working on confirming your appointment, you can still ask me about financing or any other real estate questions. What can I help you with?","The agent will also discuss the buyer-broker agreement with you. Are you familiar with that?","It’s a written agreement that explains how the agent will represent you, the length of the agreement, and compensation. The agent can walk you through your options before the tour. Have you spoken with a lender yet, or are you already pre-qualified or pre-approved?","It’s a written agreement that explains how the agent will represent you, the length of the agreement, and compensation. The agent can walk you through your options before the tour. While the agent is working on confirming your appointment, you can still ask me about financing or any other real estate questions. What can I help you with?","No problem. Getting pre-approved can help you understand your budget. The agent will also discuss the buyer-broker agreement with you. Are you familiar with that?","Your financing preference is noted. You don’t need to share private financial details here. The agent will also discuss the buyer-broker agreement with you. Are you familiar with that?","Prequalification is a useful start. A loan officer can help you confirm preapproval and your budget. The agent will also discuss the buyer-broker agreement with you. Are you familiar with that?","Of course. What would you like to know about the agreement?","It’s a written agreement explaining the agent’s services, duration, and compensation. Since you’re looking at one home, you can ask for an agreement limited to that showing. The agent can discuss the terms with you before the tour. Does that make sense, or do you have another question about it?","Yes, the agreement’s duration and scope are negotiable. For this one-home showing, you can ask for an agreement limited to that property or a short time window. The agent can confirm the written terms with you before the tour. Does that make sense, or do you have another question about it?","Compensation is negotiable, not a fixed rate. Ask the agent to explain the amount, who may pay it, and what you would owe under the written agreement before signing. Does that make sense, or do you have another question about it?","Exclusivity depends on the written agreement. You can discuss a narrower scope with the agent instead of assuming a long or exclusive commitment. Does that make sense, or do you have another question about it?","That depends on the terms of the signed agreement. Ask your agent or broker to review the cancellation provision with you before relying on a particular outcome. Does that make sense, or do you have another question about it?","If the listing agent is only providing access on the seller’s behalf and is not working with you as a buyer, a written buyer agreement is not required for that access. If an agent is working with you as a buyer, a written agreement is required before an in-person or live virtual tour. Ask the agent who they represent. Does that make sense, or do you have another question about it?","No, you do not need a buyer agreement just to browse online or visit an open house on your own. Before touring with a buyer’s agent, a written agreement is required; its scope, length and compensation are negotiable. Does that make sense, or do you have another question about it?","Yes, before touring a home with a buyer’s agent, you need a written buyer agreement. It can be limited to one property or one day; scope and compensation are negotiable. You can browse online or attend an open house on your own without signing one. Does that make sense, or do you have another question about it?"])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["ADT Realty has received your market analysis request. We’ll prepare your report and email it to you. Email delivery has not yet been confirmed.", "Your market analysis request is already recorded. We’ll prepare your report and email it to you; delivery is not yet confirmed.", "If you want to continue, please ask me to review the request again."])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["Cancelled.","I see you changed the form. Please verify the updated details. Should I send this test request?","I’ve calculated your illustrative Community Heroes reward in the conversation. Actual savings depend on the participating agent’s negotiated commission, eligibility and program terms. Would you like to speak with a participating ADT Realty agent about your eligibility and exact savings?","I’ve prepared your contact request. Please review the name and contact information on screen. Would you like to complete this preview?","I’ve prepared your contact request. Please review your details. Our conversation will be shared if you leave that option checked. Should I submit the request?","I’ve prepared your contact request. Please review your details. Should I submit it so an ADT Realty agent can contact you by your chosen method?","No problem. I cleared the contact request. We can keep talking here.","No problem.","Of course. How would you prefer an ADT Realty agent contact you: email, phone call, or text?","Take your time.","The form changed and some details are incomplete. Please finish and review it on screen, then confirm again.","The form changed. Please review your details on screen.","Would you like to speak with a participating ADT Realty agent about your eligibility and exact savings?"])OWNER_VOICE_PHRASES.add(phrase);
OWNER_VOICE_PHRASES.add("When you’re ready, I can help you request contact from an ADT Realty agent.");
if(globalThis.ACE_PRODUCTION_LIVE)for(const phrase of [SHOW_EITHER_NAME,AGENT_EITHER_NAME,'Prequalification is a useful start. A loan officer can help you confirm preapproval and your budget. '+SHOW_OTHER_NONE,"No problem. Would email work for this request, or would you prefer not to submit it?","What is your full 10-digit phone number, including the area code?","I can help you search for homes and find a starting estimate of your home’s value. I can answer questions about buying, selling or financing, and help you submit a showing, market analysis, or agent contact request when you choose. Think of me as your first stop for real estate information. When you’re ready, I can connect you with a real ADT Realty agent.", "No. I can help you prepare and submit a showing request after you review it. An ADT Realty agent must check availability and confirm the appointment with you. A request is not a confirmed appointment.", "What name should I put on the showing request?", "What phone number should I use?", "What email address should I use?", "Of course. How would you prefer an ADT Realty agent contact you: email, phone call, or text? Nothing has been sent.", "I’ve prepared your contact request. Please review your details. Our conversation will be shared if you leave that option checked. Should I submit the request? Nothing has been sent.", "Your request has been received by ADT Realty. An agent will follow up about your request. Is there anything else I can help with?", "Your showing request is ready. Please review the details. The conversation and showing follow-up answers will be shared if you leave that option checked. Should I submit it? Nothing is booked yet.", "What email address should we use for your market analysis?", "And what name should I put on the request?", "Your market analysis request is ready. Please review your details. Our conversation will be shared if you leave that option checked. Should I send the request to ADT Realty?", "Thank you. ADT Realty has received your market analysis request. We’ll prepare an agent-reviewed report; email delivery has not yet been confirmed.", "Could you repeat your email address or type it in the question box?", "I couldn’t confirm delivery. Please don’t submit another copy.", "I couldn’t confirm delivery. Please don’t submit another copy. No appointment is confirmed.", "We’re working on confirming your appointment. We’ll be in contact once the appointment is official. Are there any other homes you’d like to see?"])OWNER_VOICE_PHRASES.add(phrase);
for(const item of ACEAI_FAQ)OWNER_VOICE_PHRASES.add(item.answer);
for(const phrase of ["Should I use that participating-agent commission percentage for the purchase, the sale, or both?", "Are those percentages the participating ADT agents’ commissions? Please confirm the commission for each transaction so I can calculate the reward correctly."])OWNER_VOICE_PHRASES.add(phrase);
OWNER_VOICE_PHRASES.add("Which debt payment is that amount for? Please name the obligation so I don’t double-count it.");
for(const phrase of ["I cleared the private debt and income figures from the calculator. Earlier chat messages remain visible until you start over.", "I’ve kept the other person’s income and debts separate. Are you planning to apply together as co-borrowers?", "I have the other numbers you gave me. What is the required monthly payment on the balance you mentioned? Debt-to-income uses monthly payments, not total balances.", "I have your updated payment. What is the updated total of all required monthly debt payments? I don’t want to double-count or omit the other debts.", "What is the co-borrower’s gross income before taxes, and is that monthly or yearly?", "What are the co-borrower’s required monthly debt payments? Please include any obligations not already counted.", "(?:\\\\$\\\\s*)?(\\\\d[\\\\d,]*(?:\\\\.\\\\d+)?)", "Is that the participating ADT agent’s commission, or the total commission for the transaction? The reward is based only on the participating agent’s commission."])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["ADT Realty’s Community Heroes program may provide savings for eligible buyers and sellers working with a participating ADT Realty agent. The reward is 25% of that agent’s commission, not 25% of the home price. Military members and veterans, law enforcement, firefighters and EMS, healthcare workers, educators and school staff may qualify. Other community service may be considered. Actual eligibility and savings depend on program terms. For illustration, a $500,000 home with a 3% participating agent commission would produce a $3,750 Hero Reward. Commissions are negotiable and not set by law. Actual rewards and eligibility vary. Would you like to see an estimated Community Heroes reward?", "ADT Realty’s Community Heroes program may provide savings for eligible buyers and sellers working with a participating ADT Realty agent. The reward is 25% of that agent’s commission, not 25% of the home price. Military members and veterans, law enforcement, firefighters and EMS, healthcare workers, educators and school staff may qualify. Other community service may be considered. Actual eligibility and savings depend on program terms. Would you like to see an estimated Community Heroes reward?", "You may qualify for ADT Realty’s Community Heroes program. ADT Realty’s Community Heroes program may provide savings for eligible buyers and sellers working with a participating ADT Realty agent. The reward is 25% of that agent’s commission, not 25% of the home price. Military members and veterans, law enforcement, firefighters and EMS, healthcare workers, educators and school staff may qualify. Other community service may be considered. Actual eligibility and savings depend on program terms. Would you like to see an estimated Community Heroes reward?", "I’ve calculated your illustrative Community Heroes reward in the conversation. Actual savings depend on the participating agent’s negotiated commission, eligibility and program terms. Would you like to speak with a participating ADT Realty agent about your eligibility and exact savings? Nothing has been sent.", "Is that the purchase price or the sale price?"])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["ADT Realty’s Community Heroes program may provide savings for eligible buyers and sellers working with a participating ADT Realty agent. The reward is 25% of that agent’s commission, not 25% of the home price. Military members and veterans, law enforcement, firefighters and EMS, healthcare workers, educators and school staff may qualify. Other community service may be considered. Actual eligibility and savings depend on program terms.", "For illustration, a $500,000 home with a 3% participating agent commission would produce a $3,750 Hero Reward. Commissions are negotiable and not set by law. Actual rewards and eligibility vary.", "Would you like to see an estimated Community Heroes reward?", "What estimated purchase or sale price would you like me to use? I can show an example, not a guaranteed reward.", "What estimated purchase price and sale price would you like me to use?", "Are you planning to buy, sell, or do both?", "I’ve calculated your illustrative Community Heroes reward in the conversation. Actual savings depend on the participating agent’s negotiated commission, eligibility and program terms.", "Would you like to speak with a participating ADT Realty agent about your eligibility and exact savings? Nothing has been sent.", "No problem. We can continue exploring real estate without discussing Community Heroes.", "ADT Realty Community Heroes is our own Arizona program. Homes for Heroes is a separate program. I can explain ADT’s program and show an illustrative reward; ask a participating agent to confirm any other program’s terms."])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["Of course. How would you prefer an ADT Realty agent contact you: email, phone call, or text? For this preview, use sample contact details. Nothing has been sent or booked.", "What name should I put on the contact request?", "What email address should I use for the request?", "What phone number should I use for the request?", "I’ve prepared your contact request. Please review the name and contact information on screen. Would you like to complete this preview? Nothing has been sent.", "Your contact request was previewed. Nothing was sent, and no callback is arranged. If you want to speak with an ADT Realty agent now, you can use the contact link.", "No problem. I cleared the contact request. Nothing was sent. We can keep talking here.", "You can contact an ADT Realty agent whenever you’re ready. No contact request has been sent.", "Since you already have an agent for this transaction, please contact them for help. You can still ask me general real estate questions."])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["What is your gross income before taxes, monthly or yearly, and what are your current monthly debt payments?", "I’ve calculated your debt-to-income ratio from the numbers you gave me. The exact figures are in our conversation. This is not a loan decision.", "I still have your income and debt figures. Your borrowing amount depends on the loan program and which debts will remain. Please review the calculation in our conversation with a loan expert.", "I cleared the private debt and income figures.", "Is the income amount you gave me per year or per month?", "Are those balances or the required monthly payments? The debt-to-income ratio uses monthly payments, not total balances.", "I have your income. What are your total required monthly debt payments, including any current mortgage, car loans and credit card minimums?"])OWNER_VOICE_PHRASES.add(phrase);
for(const phrase of ["Okay, what city or area are you thinking?","Great! What price range are you comfortable with, and what features would you like?","What price range and home features are you looking for?", "Buying before you sell can be possible. Will you need the equity from your current home for the down payment on the next one?"])OWNER_VOICE_PHRASES.add(phrase);
// During owner QA, a second recognition session listens only for a genuine
// interruption. Reject likely ACE echo; never submit a bare interruption cue.
function voiceBargeCandidate(heard,spoken){
 const raw=String(heard||'').trim(),clean=stripPromotedEcho(raw,spoken).trim();
 const words=v=>String(v||'').toLowerCase().replace(/['’]/g,'').match(/[a-z0-9]+/g)||[];
 const a=words(clean),b=words(spoken),as=a.join(' '),bs=b.join(' ');if(!a.length||!b.length)return null;
 const cue=/^(?:wait|hold on|hang on|stop|actually|excuse me|sorry|one second|just a second|hang on a second|no wait|no stop|wait a second|stop talking|please stop|shush|wait wait)$/i.test(as);
 const phrase=(x,y)=>(' '+x+' ').includes(' '+y+' ');
 if(phrase(bs,as))return null;
 if(cue)return {prefix:'',cue:true};
 // In a guarded intake, a bare yes/no can be speaker echo and must not
 // authorize an action. An explicit interruption followed by clearly new,
 // substantive words is different: preserve the completed user phrase.
 const stop=new Set(['i','me','my','you','your','the','a','an','to','and','or','of','for','in','on','is','it','that','this','are','be','we','can','would','could','do','did','what','so','want','please','yes','yeah','yep','no','nope','ok','okay']);
 const known=new Set(b),unique=x=>[...new Set(x.filter(w=>w.length>2&&!stop.has(w)&&!known.has(w)))];
 const cuePrefix=as.match(/^(?:hang on a second|hold on a second|wait a second|just a second|one second|excuse me|no wait|no stop|stop talking|please stop|hang on|hold on|actually|sorry|wait|stop|shush)\s+(.+)$/i);
 if(cuePrefix){
  const suffix=cuePrefix[1],fresh=unique(words(suffix));
  const shortCorrection=/^(?:no )?(?:chandler|gilbert|mesa|tempe|scottsdale|queen creek|san tan valley|phoenix|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{2,7})$/i.test(suffix);
  const suffixWords=words(suffix),suffixOverlap=suffixWords.filter(x=>known.has(x)).length/Math.max(1,suffixWords.length);
  if((fresh.length>=2&&(clean!==raw||suffixOverlap<=.70))||shortCorrection&&fresh.length>=1)return {prefix:clean,cue:false,explicit:true};
 }
 // A recognition result containing an ACE echo and no explicit interruption
 // is too ambiguous to treat as user speech while ACE is still talking.
 if(clean!==raw)return null;
 const overlap=a.filter(x=>known.has(x)).length/a.length;
 if(a.length<3||unique(a).length<2||overlap>.65)return null;
 return {prefix:clean,cue:false};
}
let bargeRec=null,bargeRetry=null,bargeStarted=false,bargeResultCount=0,bargeSpoken="";
function stopVoiceBarge(){clearTimeout(bargeRetry);bargeRetry=null;const r=bargeRec;bargeRec=null;bargeStarted=false;bargeResultCount=0;bargeSpoken="";if(r)try{r.abort()}catch{}}
function interruptAceSpeech(prefix='',promoteInterim=false){
 if(!handsFree||!unifiedMode||!hfSpeech||document.hidden)return false;
 // A genuine interim hesitation can be the start of one uninterrupted
 // sentence. Reuse the active desktop recognizer instead of dropping the
 // next words during the mic restart. All other interrupts keep the clean
 // restart, and mobile browsers remain manual half-duplex.
 const promoted=promoteInterim&&bargeRec?{rec:bargeRec,offset:bargeResultCount,echo:bargeSpoken}:null;
 if(promoted){clearTimeout(bargeRetry);bargeRetry=null;bargeRec=null;bargeStarted=false;bargeResultCount=0;bargeSpoken="";}
 // Clear identity before cancel() so stale onerror/end cannot end the call.
 stopVoiceBarge();cancelAceSpeech();hfCarry=String(prefix||'').trim();hfCarryLow=false;hfLastSpeechAt=hfCarry?Date.now():0;
 q('prompt').value=hfCarry;q('voiceStatus').textContent='Opening microphone…';
 q('handsFree').textContent='End voice';
 const epoch=hfEpoch;
 if(promoted){listenHandsFree(epoch,promoted.rec,promoted.offset,true,promoted.echo,true);return true;}
 if(privateMobileHalfDuplex())listenHandsFree(epoch);else setTimeout(()=>{if(handsFree&&epoch===hfEpoch&&!hfRec&&!hfSpeech)listenHandsFree(epoch)},120);return true;
}
function privateMobileHalfDuplex(){const nav=globalThis.navigator||{};const ua=String(nav.userAgent||'');return unifiedMode&&(/Android|iPhone|iPad|iPod/i.test(ua)||(/Macintosh|MacIntel/i.test(ua+' '+String(nav.platform||''))&&Number(nav.maxTouchPoints)>1));}
function startVoiceBarge(epoch,spoken,cueOnly=false){
 // Android and iOS browser speech recognition can capture ACE's speaker output and
 // steal playback audio focus. Keep the mic closed during assistant speech.
 // The visible Interrupt button still cancels audio immediately.
 if(privateMobileHalfDuplex())return;
 if(!unifiedMode||!handsFree||epoch!==hfEpoch||!hfSpeech||bargeRec||document.hidden)return;
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Rec)return;
 try{
  const rec=new Rec();bargeRec=rec;bargeStarted=false;bargeResultCount=0;bargeSpoken=spoken;rec.lang='en-US';rec.continuous=true;rec.interimResults=true;
  const valid=()=>bargeRec===rec&&handsFree&&epoch===hfEpoch&&!!hfSpeech&&!document.hidden;
  rec.onstart=()=>{if(bargeRec===rec)bargeStarted=true;};
  rec.onresult=e=>{if(!valid())return;bargeResultCount=Array.from(e.results).filter(r=>r.isFinal).length;const last=e.results[e.results.length-1];const text=last?.[0]?.transcript||'';
   // Allow a short, clear interrupt cue before finalization. For ordinary
   // speech wait for non-echo evidence; do not pass raw audio to another service.
   const candidate=voiceBargeCandidate(text,spoken);if(candidate&&(candidate.cue||last?.isFinal===true&&(!cueOnly||candidate.explicit===true))){
    const interimHesitation=candidate.cue&&last?.isFinal!==true&&/^(?:actually|hang on(?: a second)?|hold on(?: a second)?|wait(?: a second)?|one second|just a second|sorry)[.!?, ]*$/i.test(stripPromotedEcho(text,spoken).trim());
    interruptAceSpeech(candidate.prefix,interimHesitation);
   }
  };
  rec.onerror=()=>{if(bargeRec===rec){bargeRec=null;bargeStarted=false;}};
  rec.onend=()=>{if(bargeRec!==rec)return;bargeRec=null;bargeStarted=false;if(handsFree&&epoch===hfEpoch&&hfSpeech&&!document.hidden)bargeRetry=setTimeout(()=>startVoiceBarge(epoch,spoken,cueOnly),250);};
  rec.start();
 }catch{bargeRec=null;/* Tap-to-interrupt is still available if device disallows concurrent recognition. */}
}
function resumeAfterSpeech(epoch,spoken=""){
 if(!handsFree||epoch!==hfEpoch)return;
 q('handsFree').textContent='End voice';
 const rec=bargeRec,started=bargeStarted,offset=bargeResultCount,echo=bargeSpoken;
 clearTimeout(bargeRetry);bargeRetry=null;bargeRec=null;bargeStarted=false;bargeResultCount=0;bargeSpoken="";
 if(rec){listenHandsFree(epoch,rec,offset,started,echo);return;}
 q('voiceStatus').textContent='Opening microphone…';
 if(privateMobileHalfDuplex()){
  // The actual audio-ended event already establishes half-duplex safety.
  // Avoid adding a fixed 300ms to the browser's own recognizer startup.
  // Preserve the just-spoken phrase for the existing echo filter.
  if(!document.hidden&&!hfRec&&!hfSpeech&&!hfVoiceAbort)listenHandsFree(epoch,null,0,false,spoken);
 }else listenHandsFree(epoch);
}
// Only the verified owner test can use the capped, server-gated WaveNet J provider.
function cancelAceSpeech(){
 clearTimeout(hfPlaybackWatch);hfPlaybackWatch=null;
 stopVoiceBarge();
 if(hfVoiceAbort){hfVoiceAbort.abort();hfVoiceAbort=null;}
 const playing=hfSpeech;hfSpeech=null;
 if(playing?.pause){playing.pause();playing.src='';}
 if(hfAudioURL){URL.revokeObjectURL(hfAudioURL);hfAudioURL=null;}
 if(window.speechSynthesis)try{speechSynthesis.cancel()}catch{};
}
// Screen stays available during an active, user-started voice session only.
let screenWakeLock=null,screenWakeEpoch=0;
async function requestAceWakeLock(){
 const token=++screenWakeEpoch;
 if(!handsFree||document.hidden||!globalThis.navigator?.wakeLock?.request)return;
 if(screenWakeLock&&!screenWakeLock.released)return;
 try{
  const sentinel=await navigator.wakeLock.request('screen');
  if(!handsFree||document.hidden||token!==screenWakeEpoch){await sentinel.release().catch(()=>{});return;}
  screenWakeLock=sentinel;
  sentinel.addEventListener?.('release',()=>{if(screenWakeLock===sentinel)screenWakeLock=null;});
 }catch{/* Unsupported browser or OS denial must not interrupt ACE. */}
}
function releaseAceWakeLock(){
 ++screenWakeEpoch;const sentinel=screenWakeLock;screenWakeLock=null;
 if(sentinel&&!sentinel.released)Promise.resolve(sentinel.release()).catch(()=>{});
}
function stopHandsFree(message='Hands-free conversation off.'){
 handsFree=false;releaseAceWakeLock();++hfEpoch;clearTimeout(hfTimer);clearTimeout(hfSettleTimer);hfTimer=null;hfSettleTimer=null;hfCarry='';hfCarryLow=false;hfLastSpeechAt=0;const rec=hfRec;hfRec=null;if(rec)try{rec.abort()}catch{}
 cancelAceSpeech();
 q('handsFree').setAttribute('aria-pressed','false');q('handsFree').textContent='Talk with ACE';
 q('voiceStatus').textContent=message;
}
// Typing is a valid interruption of an explicitly started owner voice call.
// Cancel only this turn's capture/playback, not the user's voice-session intent.
function explicitVoiceStop(value){return /^(?:stop (?:listening|voice|conversation)|end voice|turn off (?:the )?microphone|text only|switch to (?:text|chat))[.! ]*$/i.test(String(value||'').trim());}
async function submitComposerTurn(){
 const value=q('prompt').value;
 // Explicit public opt-out must mute both the conversation and outer FAQ,
 // even when microphone capture was temporarily paused or a reply is pending.
 if(globalThis.ACE_PRODUCTION_LIVE&&!quietChat&&explicitVoiceStop(value)){q('prompt').value='';selectChildChatMode('chat');return;}
 if(unifiedMode&&handsFree){
  if(!String(value||'').trim()||busy&&!ownerLookupInterruptible())return;
  if(document.hidden){stopHandsFree('Voice paused when you left this tab.');}
  else if(/^(?:stop (?:listening|voice|conversation)|end voice|turn off (?:the )?microphone)[.! ]*$/i.test(value.trim())){q('prompt').value='';stopHandsFree();return;}
  else{
   const epoch=++hfEpoch;
   clearTimeout(hfTimer);clearTimeout(hfSettleTimer);hfTimer=null;hfSettleTimer=null;hfCarry='';hfCarryLow=false;hfLastSpeechAt=0;hfIdleSince=Date.now();
   const active=hfRec;hfRec=null;if(active)try{active.abort()}catch{}
   cancelAceSpeech();stopDictation(true);q('prompt').value='';
   q('handsFree').textContent='End voice';q('voiceStatus').textContent='ACE is thinking…';
   // ask() may answer locally, speak asynchronously or intentionally pause.
   // Only resume capture if the same user-started session remains active.
   try{await ask(value);}finally{if(handsFree&&epoch===hfEpoch&&!document.hidden&&!hfRec&&!hfSpeech&&!hfVoiceAbort)listenHandsFree(epoch);}
   return;
  }
 }
 if(handsFree)stopHandsFree('Voice paused.');stopDictation(true);q('prompt').value='';await ask(value);
}
function ownerVoiceText(text,opts={}){
 const raw=String(text||'').trim();
 if(!opts.privateAddress&&(OWNER_VOICE_PHRASES.has(raw)||/^Did you mean (?:[1-9]|1[0-2])(?::[0-5]\d)? AM or PM Arizona time\?$/.test(raw)||raw===ACE_BROKER_REPLY||/^You’d like to see this home on (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (?:January|February|March|April|May|June|July|August|September|October|November|December) [1-9]\d? at (?:[1-9]|1[0-2]):[0-5]\d (?:AM|PM) Arizona time\. We’ll check availability\. How should we contact you after we check availability: email, phone call, or text\?$/.test(raw)||/^I still have the address you gave me\. (?:How many bedrooms and bathrooms does the home have\?|(?:And h|H)ow many (?:bedrooms|bathrooms)\?|Is it a single-story or two-story home\?|Does it have a private pool\?|How many garage spaces does it have\?)$/.test(raw)||/^I heard (?:a home price range of \$[\d,]+ to \$[\d,]+|a home price (?:minimum|maximum) of \$[\d,]+)\. (?:Is that correct|Should I show matching homes)\?$/.test(raw)||[SPOKEN_BUDGET_CLARIFY,SPOKEN_BUDGET_CANCEL,SPOKEN_BUDGET_SEARCH,SHOW_DATE,SHOW_TIME,SHOW_REP,SHOW_NAME,SHOW_QA_PHONE_NAME,SHOW_CONTACT,SHOW_PHONE,SHOW_REVIEW,SHOW_PENDING_TEST,SHOW_WAIT,SHOW_FILLED,"Would you like more information about that home, or would you like to request a showing?","Your test showing request is recorded. No appointment is booked or confirmed.","Your test showing request was previewed. Nothing was sent or booked.","I couldn’t confirm the showing form update. Please review it on screen. Nothing is confirmed."].includes(raw)||raw==="Hi, I’m ACE. Are you looking to buy, sell, do both, or ask a general real estate question?"))return {text:raw};
 const clean=raw.replace(/\*\*/g,'').replace(/https?:\/\/\S+/g,'source available on screen').trim();
 if(!opts.privateAddress&&typeof opts.voiceTicket==='string'&&clean.length<=700)return {text:clean,ticket:opts.voiceTicket};
 if(opts.spokenFallback&&(OWNER_VOICE_PHRASES.has(opts.spokenFallback)||opts.spokenFallback===SHOW_NEAR))return {text:opts.spokenFallback};
 // Never send private address, listing facts, names, RPR values or local calculator
 // data to the cloud speech service; use the same voice for a safe readback.
 const stage=sellerLookup.stage;
 if(opts.privateAddress)return {text:'I have your address in the conversation. Is it correct?'};
 if(stage==='cmaEmail')return {text:globalThis.ACE_PRODUCTION_LIVE?'What email address should we use for your market analysis?':'What test email should I use?'};
 if(stage==='cmaName')return {text:globalThis.ACE_PRODUCTION_LIVE?'And what name should I put on the request?':'And what fictional test name should I put on the request?'};
 if((stage==='cmaReview'&&state.cmaConsentPaused)||(ownerShowingDraft.stage==='review'&&state.showConsentPaused))return {text:globalThis.ACE_PRODUCTION_LIVE?'If you want to continue, please ask me to review the request again.':'Nothing has been sent. If you want to continue, please ask me to review the request again.'};
 if(stage==='cmaReview')return {text:'Thanks. I have what I need for the market analysis. Are the name and details shown here correct?'};
 if(state.idxPendingSearch)return {text:'I have your search preferences. Would you like to see matching homes now?'};
 if(state.ownerShowingHelp)return {text:'Please confirm the requested showing details in the conversation. Nothing is booked yet.'};
 return {text:'I’ve put the details in the conversation so you can review them.'};
}
async function speakOwnerVoice(text,opts,isCall,epoch){
 cancelAceSpeech();const speech=ownerVoiceText(text,opts);
 if(!globalThis.ACE_PRODUCTION_LIVE&&voiceChars+speech.text.length>VOICE_SESSION_LIMIT){if(isCall)stopHandsFree(globalThis.ACE_PRODUCTION_LIVE?'Voice limit reached. You can keep typing.':'ACE’s private voice test limit is reached. Continue by typing.');else if(opts.forceSpeech)q('voiceStatus').textContent=globalThis.ACE_PRODUCTION_LIVE?'Voice limit reached. You can keep typing.':'ACE’s private voice test limit is reached. Continue by typing.';return;}
 const ac=new AbortController();hfVoiceAbort=ac;const pending={};let audio=null,failedStatus=0;hfSpeech=pending;voiceChars+=speech.text.length;
 if(isCall||opts.forceSpeech){q('voiceStatus').textContent='ACE is preparing voice…';if(isCall&&unifiedMode)q('handsFree').textContent='Interrupt';}
 const current=()=>hfVoiceAbort===ac&&hfSpeech===pending&&(!isCall||handsFree&&epoch===hfEpoch);
 const resume=()=>{if(isCall&&handsFree&&epoch===hfEpoch)resumeAfterSpeech(epoch,speech.text);};
 // Mobile browsers can leave an audio element in "playing" forever (no end or error).
 // Bound network startup and incomplete playback; a stalled reply must not
 // strand the microphone. Never restart a stopped or hidden session.
 const recover=()=>{if(!(current()||audio&&hfSpeech===audio))return;
  cancelAceSpeech();
  if(isCall&&handsFree&&epoch===hfEpoch){if(document.hidden){stopHandsFree('Voice paused when you left this tab.');return;}q('voiceStatus').textContent='Voice playback timed out. Reopening microphone…';q('handsFree').textContent='End voice';listenHandsFree(epoch);}
  else q('voiceStatus').textContent='Voice playback timed out. Continue by typing.';
 };
 const watch=(ms)=>{clearTimeout(hfPlaybackWatch);hfPlaybackWatch=setTimeout(recover,ms);};
 watch(10000);
 // Tap interruption works while the request is in flight. Begin acoustic barge-in
 // on playback only so the recognizer can compare actual spoken words.
 try{
  const r=await fetch('/ask-ace/full/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(speech),signal:ac.signal});
  if(!current())return;
  if(!r.ok){failedStatus=r.status;throw Error('voice unavailable');}
  const blob=await r.blob();if(!current())return;
  if(!blob.size||!blob.type.startsWith('audio/'))throw Error('invalid audio');
  hfVoiceAbort=null;hfAudioURL=URL.createObjectURL(blob);const a=new Audio(hfAudioURL);audio=a;hfSpeech=a;
  const finish=()=>{if(hfSpeech!==a)return;clearTimeout(hfPlaybackWatch);hfPlaybackWatch=null;hfSpeech=null;if(hfAudioURL){URL.revokeObjectURL(hfAudioURL);hfAudioURL=null;}if(!isCall&&opts.forceSpeech)q('voiceStatus').textContent='Ready to help';resume();};
  // Use actual playhead advancement, not merely the 'play' event, to extend
  // the timeout. Short pauses/buffering are fine; a frozen playhead is not.
  let lastPosition=0,actuallyPlaying=false;
  const playing=()=>{if(hfSpeech!==a||actuallyPlaying)return;actuallyPlaying=true;if(!isCall&&opts.forceSpeech)q('voiceStatus').textContent='ACE is speaking…';if(isCall&&handsFree&&epoch===hfEpoch){q('voiceStatus').textContent='ACE is speaking…';q('handsFree').textContent='Interrupt';startVoiceBarge(epoch,speech.text,Boolean(opts.privateAddress||sellerLookup.stage||state.paymentPlan?.active||state.ownerShowingHelp||/\d|\$/i.test(speech.text)));}};
  const buffering=()=>{if(hfSpeech!==a||a.ended)return;actuallyPlaying=false;stopVoiceBarge();if(!isCall&&opts.forceSpeech)q('voiceStatus').textContent='ACE is buffering voice…';if(isCall&&handsFree&&epoch===hfEpoch){q('voiceStatus').textContent='ACE is buffering voice…';q('handsFree').textContent='Interrupt';}};
  a.ontimeupdate=()=>{if(hfSpeech!==a)return;if(a.ended){finish();return;}if(!a.paused&&Number.isFinite(a.currentTime)&&a.currentTime>lastPosition+0.05){lastPosition=a.currentTime;playing();watch(8000);}};
  watch(8000);
  a.onplaying=playing;
  a.onwaiting=a.onstalled=a.onpause=buffering;
  a.onended=finish;a.onerror=()=>{if(hfSpeech!==a)return;cancelAceSpeech();if(isCall)stopHandsFree('Voice playback unavailable: audio could not play. Continue by typing or tap Talk with ACE to retry.');};
  await a.play();
  }catch(error){if(ac.signal.aborted||hfSpeech!==pending&&(!audio||hfSpeech!==audio))return;cancelAceSpeech();
  if(!isCall&&opts.forceSpeech)q('voiceStatus').textContent=failedStatus===429?(globalThis.ACE_PRODUCTION_LIVE?'Voice capacity is temporarily busy. You can keep typing or try voice later.':'Voice test limit reached (429). Continue by typing.'):'ACE voice is temporarily unavailable. Continue by typing.';
  if(isCall)stopHandsFree(failedStatus===429?(globalThis.ACE_PRODUCTION_LIVE?'Voice capacity is temporarily busy. You can keep typing or try voice later.':'Voice test limit reached (429). Continue by typing.'):failedStatus===403?'Voice access unavailable (403). Continue by typing.':failedStatus===503?'Voice service unavailable (503). Continue by typing or tap Talk with ACE to retry.':error?.name==='NotAllowedError'?'Voice playback blocked by your browser. Tap Talk with ACE to retry, or type.':'ACE voice is temporarily unavailable. Continue by typing.');
 }
}
async function speakAce(text,opts={}){
 if(globalThis.ACE_PRODUCTION_LIVE&&quietChat)return;
 // The broker confirmed the permitted audio scope. Actual listing values
 // may be spoken only by a verified on-device English voice and only with the
 // full attributed listing already linked in the visible response.
 let listingVoice=null;
 if(opts.localListingFact){
  let hasDisclosure=false;try{const u=new URL(opts.listingDisclosureUrl);hasDisclosure=u.origin===location.origin&&u.pathname==='/homes'&&!u.hash&&u.searchParams.size===1&&/^\d{20,32}$/.test(u.searchParams.get('listing')||'');}catch{}
  if(unifiedMode&&widgetMode&&hasDisclosure&&window.speechSynthesis)listingVoice=(speechSynthesis.getVoices?.()||[]).find(v=>v.localService===true&&v.lang?.toLowerCase().startsWith('en'))||null;
  if(!listingVoice){text="I’ve put the listing information in our conversation.";opts={};}
  else text=String(text)+" Full listing and disclosures are linked in the conversation.";
 }
 if(opts.forceSpeech&&!ownerSpeechEnabled){q('voiceStatus').textContent='ACE voice is unavailable. Continue by typing.';return;}
 if(!window.speechSynthesis&&!ownerSpeechEnabled)return;
 const localVoice=listingVoice||(opts.privateAddress?(window.speechSynthesis?.getVoices?.()||[]).find(v=>v.localService===true&&v.lang?.toLowerCase().startsWith('en')):null);
 const isCall=handsFree,epoch=hfEpoch;const clean=String(opts.privateAddress&&!localVoice?(opts.spokenFallback||'I’ve put what I heard in the chat.'):text).replace(/\*\*/g,'').replace(/https?:\/\/\S+/g,'source available on screen');
 if(isCall){const rec=hfRec;hfRec=null;if(rec)try{rec.abort()}catch{};clearTimeout(hfTimer);clearTimeout(hfSettleTimer);hfSettleTimer=null;hfCarry='';hfCarryLow=false;hfLastSpeechAt=0;q('voiceStatus').textContent='ACE is preparing voice…';if(unifiedMode)q('handsFree').textContent='Interrupt';}
 if(ownerSpeechSelected&&!listingVoice){if(!ownerSpeechEnabled){if(isCall)stopHandsFree("ACE voice is unavailable. Continue by typing.");return;}await speakOwnerVoice(text,opts,isCall,epoch);return;}
 try{cancelAceSpeech();const spokenClean=clean.replace(/\b(?:ADT|A[ .-]+D[ .-]+T|Ay Dee Tee)\b/gi,'A D T').replace(/\b(?:SPDS|SPSD|S[ .-]+P[ .-]+(?:D[ .-]+S|S[ .-]+D))\b/gi,'spuds');const u=new SpeechSynthesisUtterance(spokenClean);u.lang='en-US';if(localVoice)u.voice=localVoice;else if(unifiedMode){const male=(speechSynthesis.getVoices?.()||[]).find(v=>v.lang?.toLowerCase().startsWith('en-us')&&/\b(?:david|mark|guy|andrew|alex|fred|tom)\b/i.test(v.name||'')&&v.localService===true);if(male)u.voice=male;}u.rate=unifiedMode?1.08:1;hfSpeech=u;
 const nativeActive=()=>hfSpeech===u&&(!isCall||handsFree&&epoch===hfEpoch);
 const nativeWatch=(ms)=>{clearTimeout(hfPlaybackWatch);hfPlaybackWatch=setTimeout(()=>{if(!nativeActive())return;cancelAceSpeech();if(isCall&&handsFree&&epoch===hfEpoch){q('handsFree').textContent='End voice';q('voiceStatus').textContent='Voice playback timed out. Reopening microphone…';listenHandsFree(epoch);}},ms);};
 const nativePlaying=()=>{if(!nativeActive())return;nativeWatch(opts.localListingFact?20000:Math.max(30000,Math.min(90000,clean.length*120)));if(isCall){q('voiceStatus').textContent='ACE is speaking…';if(unifiedMode){q('handsFree').textContent='Interrupt';if(!opts.privateAddress&&!opts.localListingFact)startVoiceBarge(epoch,clean,Boolean(sellerLookup.stage||state.paymentPlan?.active||state.ownerShowingHelp||/\d|\$/i.test(clean)));}}};
 u.onstart=nativePlaying;u.onresume=nativePlaying;
 u.onpause=()=>{if(!nativeActive())return;stopVoiceBarge();nativeWatch(10000);if(isCall)q('voiceStatus').textContent='ACE is preparing voice…';};
 u.onend=()=>{if(hfSpeech!==u)return;clearTimeout(hfPlaybackWatch);hfPlaybackWatch=null;hfSpeech=null;stopVoiceBarge();if(isCall&&handsFree&&epoch===hfEpoch){q('handsFree').textContent='End voice';q('voiceStatus').textContent='Opening microphone…';if(privateMobileHalfDuplex())listenHandsFree(epoch,null,0,false,clean);else if(opts.localListingFact)setTimeout(()=>listenHandsFree(epoch,null,0,false,clean),300);else if(unifiedMode)setTimeout(()=>listenHandsFree(epoch),120);else listenHandsFree(epoch);}};
 u.onerror=()=>{if(hfSpeech!==u)return;clearTimeout(hfPlaybackWatch);hfPlaybackWatch=null;hfSpeech=null;stopVoiceBarge();if(isCall&&handsFree&&epoch===hfEpoch){if(!unifiedMode){stopHandsFree('Voice playback interrupted. Tap Talk with ACE to retry.');return;}q('handsFree').textContent='End voice';q('voiceStatus').textContent='Opening microphone…';setTimeout(()=>listenHandsFree(epoch),120);}};
 if(isCall)nativeWatch(10000);
 speechSynthesis.speak(u);
 }catch{if(isCall)stopHandsFree('Voice playback unavailable. You can type instead.');}
}
// Spoken-only price confirmation. Never let a clipped transcript update a live
// home search. No seller address, showing time, room count or payment is routed here.
let spokenBudgetDraft=null,spokenBudgetRetry=false;
const SPOKEN_BUDGET_CLARIFY="I didn’t catch the full price. Please say the complete range, including thousand or million.";
const SPOKEN_BUDGET_CANCEL="No problem. I’ll leave your previous search unchanged.";
const SPOKEN_BUDGET_SEARCH="Would you like me to show you matching homes now?";
function spokenBudgetContext(text=''){
 if(!unifiedMode||typeof buyerProfile==='undefined'||typeof unifiedConversation==='undefined'||(typeof ownerShowingActive!=='undefined'&&ownerShowingActive)||sellerLookup.stage||state.paymentPlan?.active||state.showingDraft?.active||(globalThis.ACE_PRODUCTION_LIVE&&(typeof privateSpokenDti!=='undefined'&&privateSpokenDti?.active||state.buyerCmaDraft||typeof privateAgentRequest!=='undefined'&&privateAgentRequest||state.postShowingFinancing||state.postShowingOtherHomes||state.postShowingAgreement)))return false;
 if(/\b(?:mortgage|payment|per month|monthly|down payment|income|salary|showing|tour|appointment|a\.?m\.?|p\.?m\.?|bedrooms?|bathrooms?|garage|sq\.?\s*ft|square feet|year built)\b/i.test(text)&&!/\b(?:budget|price range|within|between|from|under|below|up to|at most|maximum|max)\b/i.test(text))return false;
 const prior=buyerProfile.preferences||{},last=dialogue.at(-1)?.content||'';
 return Boolean(spokenBudgetDraft||spokenBudgetRetry||(['buyer','both'].includes(unifiedConversation.goal)&&(prior.city||prior.area||/\bbudget|price range\b/i.test(last)))||/\b(?:buy|homes?|houses?|listings?)\b/i.test(text)&&/\b(?:budget|price range|between|under|from)\b/i.test(text));
}
function collapsedBudgetRange(raw,prior={},previous=''){
 const t=String(raw||'');
 if(!prior.city||!/\b(?:price|budget|spend)\b/i.test(previous)&&!/\b(?:within|between|budget|price range|from)\b/i.test(t))return null;
 if(/\b(?:mortgage|income|salary|per month|monthly|down payment|interest rate|showing|tour|appointment|a\.?m\.?|p\.?m\.?|address|phone)\b/i.test(t))return null;
 const m=t.match(/(?<![\d,])\$?(\d{2,3})(?:,000)?\s*,\s*\$?(\d{2,3}),000(?![\d,])/);
 if(!m)return null;
 const min=Number(m[1])*1000,max=Number(m[2])*1000;
 return {text:t.replace(m[0],'between $'+min+' and $'+max).replace(/\bwithin\s+between\b/i,'between'),min,max,issue:min<50000||max>25000000||min>=max};
}
// "I don't know my price range" is a meaningful financing pivot, never a
// clipped number. Both ASR and typed chat share this route; preserve the city.
function uncertainBuyerBudget(raw){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 const unsure=/\b(?:don.t know|do not know|not sure|no idea|unsure|haven.t figured out|have not figured out)\b.{0,80}\b(?:price range|budget|how much|what i (?:can afford|qualify for|am qualified for|should spend)|what we (?:can afford|qualify for|are qualified for)|what range|qualified|pre.approved|afford)\b/i.test(t);
 const notLender=/\b(?:haven.t|have not|didn.t|did not|never|not yet)\b.{0,38}\b(?:spoken|talked|met|checked|been in touch|connected|talk|speak)\b.{0,28}\b(?:lender|loan officer|mortgage broker|bank)\b/i.test(t)||/\b(?:not (?:yet )?pre[- ]?(?:approved|qualified)|haven.t been pre[- ]?(?:approved|qualified))\b/i.test(t);
 return {yes:(unsure||notLender)&&!/\b(?:already|actually) (?:pre[- ]?approved|qualified)\b/i.test(t)&&!/\$?\d{2,}[,.\d]*\s*(?:k|thousand|million|dollars?)?\b/i.test(t),notLender};
}
function routeUncertainBuyerBudget(raw){
 if(!globalThis.ACE_PRODUCTION_LIVE||!unifiedMode||!widgetMode||!sellerCmaQaEnabled||busy||ownerShowingActive||sellerLookup.stage||privateAgentRequest||state.buyerCmaDraft||state.paymentPlan?.active||privateSpokenDti?.active||state.postShowingFinancing||state.postShowingOtherHomes||state.postShowingAgreement||state.postShowingOpenQuestions)return false;
 const t=String(raw||'').trim(),prior=buyerProfile.preferences||{},idx=globalThis.ACE_IDX_LINK,pending=state.buyerBudgetHelp;
 const intent=uncertainBuyerBudget(t),afford=/\b(?:what (?:i|we) can afford|how much (?:home|house|can i|can we|i can|we can)|(?:understand|figure out|explore|estimate|calculate|know|determine).{0,25}(?:affordability|buying power|what (?:i|we) can afford))\b/i.test(t);
 const context=['buyer','both'].includes(unifiedConversation.goal)&&(prior.city||prior.area||spokenBudgetDraft||spokenBudgetRetry||/\b(?:price range|budget)\b/i.test(dialogue.at(-1)?.content||''));
 if(!context&&!pending)return false;
 if(!pending&&state.idxPrepared&&intent.notLender&&!/\b(?:price range|budget|qualif|afford)\b/i.test(t))return false;
 if(pending&&(afford||idx.searchOfferAcceptance(t))||intent.yes&&afford){
  state.buyerBudgetHelp=false;spokenBudgetDraft=null;spokenBudgetRetry=false;state.idxPendingSearch=null;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};
  privateSpokenDti||={active:true,debts:{},unknown:{}};privateSpokenDti.active=true;privateSpokenDti.awaitIncome=!privateSpokenDti.incomeAmount;
  sellerTurn(t);sellerReply('Absolutely. Let’s work out a starting point. A lender will need to confirm your actual qualification. What is your gross income before taxes, per month or per year, and what are your required monthly debt payments? You can use the private worksheet instead if you prefer.',{render:box=>localDtiCard(box,{housing:buyerProfile.monthly??null})});return true;
 }
 if(intent.yes){if(intent.notLender)buyerProfile.financingStatus='not_yet';state.buyerBudgetHelp=true;spokenBudgetDraft=null;spokenBudgetRetry=false;state.idxPendingSearch=null;state.loanOfficerOffer=false;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};sellerTurn(t);sellerReply('No problem. You don’t have to know your price range yet. We can work through what you could comfortably afford, and a lender can confirm what you qualify for. Would you like to explore affordability before we search for homes?');return true;}
 if(pending){state.buyerBudgetHelp=false;if(idx.ownerSearchDecline(t)){sellerTurn(t);sellerReply('No problem. We can keep exploring homes at your pace.');return true;}}
 return false;
}
function spokenBudgetDecision(raw,prior={},previous='',awaiting=false){
 const idx=globalThis.ACE_IDX_LINK,t=String(raw||'').trim();
 if(!idx||!t||globalThis.ACE_PRODUCTION_LIVE&&uncertainBuyerBudget(t).yes)return null;
 const collapsed=collapsedBudgetRange(t,prior,previous);
 if(collapsed){
  if(collapsed.issue)return {issue:true};
  const criteria=idx.mergeCriteria(prior,collapsed.text,idx.extract(collapsed.text));
  if(criteria.min!==collapsed.min||criteria.max!==collapsed.max)return {issue:true};
  return {criteria,phrase:'I heard a home price range of '+money(collapsed.min)+' to '+money(collapsed.max)+'. Should I show matching homes?',direct:true};
 }
 if(/\b(?:per month|monthly|down payment|mortgage|interest rate|showing|appointment|tour|a\.?m\.?|p\.?m\.?|year built|square feet|sq\.?\s*ft|income|salary)\b/i.test(t))return null;
 const roomOnly=/\b(?:bedrooms?|beds?|bathrooms?|baths?|garage|story|stories|levels?)\b/i.test(t)&&!/\b(?:budget|price range|within|between|from|under|over)\b|\$/i.test(t)&&!/(?:\d{1,3},\d{3}|\d{5,})\b/.test(t);
 if(roomOnly)return null;
 // Speech recognizers sometimes leave home-price numbers as words instead of
 // normalizing digits (e.g. "between five-fifty and six hundred thousand").
 // Keep this in the buyer price context and confirm before modifying filters.
 const wordMoney=/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)\b/i.test(t)&&/\b(?:thousand|million)\b/i.test(t)&&/\b(?:between|from|to|and|under|below|up to|at least|over)\b/i.test(t);
 const explicit=wordMoney||/\b(?:budget|price range|price cap|maximum price|minimum price)\b|\b(?:within|between|from|under|below|up to|at least|over)\s+(?:\$|\d)/i.test(t);
 const numericOnly=/^(?:no[, ]+|actually[, ]+|yeah[, ]+|yes[, ]+)?(?:\$?\d[\d,.: ]*(?:(?:to|and|[-–])\s*\$?\d[\d,.: ]*)?(?:thousand|million|k|m)?|thousand|million)[.!? ]*$/i.test(t);
 const priceQuestion=/\b(?:price range|budget|price point|how much.*(?:spend|pay))\b/i.test(previous)&&/\?/.test(previous);
 if(!explicit&&!numericOnly&&!/\$[\d,]+/.test(t))return null;
 if(!explicit&&!priceQuestion&&!awaiting&&!/\d{2,}\s*(?:to|and|[-–])|\$|\d{4,}|thousand|million/i.test(t))return null;
 if(/[,:]\s*$/.test(t)||/\.\s*$/.test(t)&&!wordMoney&&!/\d{3,},\d{3}\.\s*$/.test(t)&&!/\d{5,}\.\s*$/.test(t)||/\b(?:to|and|from|between|dollars?)\s*$/i.test(t)||/^\s*(?:thousand|million)\s*$/i.test(t))return {issue:true};
 const cooked=idx.ownerSearchPriceText(t,prior,priceQuestion?previous:'What price range are you comfortable with?');
 const normalized=idx.contextualPriceText(cooked,prior,priceQuestion?previous:'What price range are you comfortable with?');
 const a=idx.advancedExtract(normalized),p=idx.priceBounds(a.remaining);
 if(p.issue||p.criteria.min===undefined&&p.criteria.max===undefined)return {issue:true};
 if(p.criteria.min!==undefined&&p.criteria.max!==undefined&&p.criteria.min>p.criteria.max)return {issue:true};
 const all=idx.mergeCriteria(prior,normalized,idx.extract(normalized));
 if(all.min!==undefined&&all.max!==undefined&&all.min>all.max)return {issue:true};
 const price=p.criteria,phrase=price.min!==undefined&&price.max!==undefined?'a home price range of '+money(price.min)+' to '+money(price.max):price.max!==undefined?'a home price maximum of '+money(price.max):'a home price minimum of '+money(price.min);
 return {criteria:all,phrase:'I heard '+phrase+'. Is that correct?',direct:/\b(?:show me|show us|pull up|list homes|see homes|browse homes|find me)\b/i.test(t)};
}
function routeSpokenBudget(text){
 if(routeUncertainBuyerBudget(text))return true;
 if(!spokenBudgetContext(text)){spokenBudgetDraft=null;spokenBudgetRetry=false;return false;}
 const idx=globalThis.ACE_IDX_LINK,prior=buyerProfile.preferences||{},prev=dialogue.at(-1)?.content||'';
 if(spokenBudgetDraft&&(idx.ownerSearchConfirmation(text)||/^(?:(?:yeah|yes|yep|okay|ok|sure)[,. ]+)?(?:that sounds good|that(?:'s|’s| is) (?:right|correct|good|fine|perfect)|that(?:'d|’d| would) be great|that works|looks good|correct|right|exactly|perfect)[.!?, ]*$/i.test(text))){
  const d=spokenBudgetDraft;spokenBudgetDraft=null;spokenBudgetRetry=false;sellerTurn(text);
  buyerProfile.preferences=d.criteria;buyerProfile.pausedSearch=false;unifiedConversation={...unifiedConversation,goal:'buyer',pending:'none'};
  if((state.idxPrepared||d.direct)&&d.criteria.city){sellerReply(idx.embeddedReply,{render:box=>renderIdxLink(box,d.criteria)});unifiedConversation.searchPrepared=true;return true;}
  if(!d.criteria.city){sellerReply('Okay, what city or area are you thinking?');return true;}
  state.idxPendingSearch={...d.criteria};unifiedConversation.pending='search';sellerReply(SPOKEN_BUDGET_SEARCH);return true;
 }
 if(spokenBudgetDraft&&/^(?:no|nope|not right|incorrect|wrong)[.!? ]*$/i.test(text)){spokenBudgetDraft=null;spokenBudgetRetry=true;sellerTurn(text);sellerReply(SPOKEN_BUDGET_CLARIFY);return true;}
 if((spokenBudgetDraft||spokenBudgetRetry)&&/^(?:never mind|cancel|stop|forget it)[.!? ]*$/i.test(text)){spokenBudgetDraft=null;spokenBudgetRetry=false;sellerTurn(text);sellerReply(SPOKEN_BUDGET_CANCEL);return true;}
 const d=spokenBudgetDecision(text,prior,prev,Boolean(spokenBudgetDraft||spokenBudgetRetry));
 if(!d){spokenBudgetDraft=null;spokenBudgetRetry=false;return false;}
 sellerTurn(text);state.idxPendingSearch=null;unifiedConversation.pending='none';
 if(d.issue){spokenBudgetDraft=null;spokenBudgetRetry=true;sellerReply(SPOKEN_BUDGET_CLARIFY);return true;}
 spokenBudgetDraft=d;spokenBudgetRetry=false;sellerReply(d.phrase);return true;
}
// A hesitation on its own is not a request. Keep waiting for a meaningful
// continuation, even when the browser restarts recognition during the pause.
function ownerIncidentalKind(raw){
 const t=String(raw||'').toLowerCase().replace(/[’]/g,"'").replace(/[,.!?;:]+/g,' ').replace(/\s+/g,' ').trim();
 const incident=t.replace(/^(?:(?:oh(?: shit| crap| no| darn)?|oops|sorry|hang on|hold on|wait|one second|just a second|give me a second|um|uh)\s+)+/,'');
 if(/^(?:i(?: just)? (?:spilled (?:my |some |the )?(?:coffee|water|tea|drink)|dropped (?:my |the )?(?:phone|keys|drink|coffee)|sneezed|coughed|need to (?:answer the door|take (?:this|a) call)|need a tissue|have to grab my charger)|my (?:coffee went everywhere|phone (?:is ringing|just rang)|doorbell (?:rang|is ringing)|dog (?:is barking|needs to go out)|kids need me)|(?:somebody|someone)(?:'s| is) (?:at the door|calling me))$/.test(incident))return 'incident';
 if(/^(?:(?:okay|ok|yeah|well|alright|all right|sorry)\s+)*(?:i'm back|i am back|back now|where were we|what were you asking|let's pick up where we left off)$/.test(t))return 'back';
 return '';
}
function voiceHesitationOnly(text){
 return unifiedMode&&(/^(?:(?:oh shoot|oh crap|oh shit|yeah|okay|ok|well|uh|um|sorry)[,. ]+)*(?:hold on a minute|hang on a minute|wait a minute|give me a minute|let me think|let me see|let me just ask|i was gonna say|i was going to say)[.!?, ]*$/i.test(String(text||'').trim())||/^(?:oh shoot[,. ]+hang on|no[,. ]+actually[,. ]+no)[.!?, ]*$/i.test(String(text||'').trim())||/^(?:oh(?:[,. ]+(?:shit|crap|darn))?|oops)[.!?, ]*$/i.test(String(text||'').trim())||/^(?:(?:yeah|yes|okay|ok|yep)[, ]+)?(?:(?:actually|well|um|uh|ah|hang on(?: a second)?|hold on(?: a second)?|wait(?: a second)?|one second|just a second|sorry|so)(?:[.!?, ]+|$))+$/i.test(String(text||'').trim()));
}
function spokenBudgetPause(text,base){
 if(!unifiedMode)return base;
 if(globalThis.ACE_PRODUCTION_LIVE&&/\b(?:listing|selling|sell my|list my|commission|charge me|how much do you charge)\b/i.test(text))return Math.max(base,3200);
 if(/^oh[,. ]+no[.!?, ]*$/i.test(text))return Math.max(base,5000);
 // A short affirmative at a send-review is often followed by a correction
 // ("sure ... but don't email it"). Give that consent-sensitive turn more time.
 if(sellerLookup.stage==='cmaReview'||typeof ownerShowingDraft!=='undefined'&&ownerShowingDraft.stage==='review'||globalThis.ACE_PRODUCTION_LIVE&&state.buyerCmaDraft?.stage==='review')return Math.max(base,4500);
 if(/^(?:actually|well|um|uh|ah|hang on|hold on|wait|so|yeah|no)[.!?, ]*$/i.test(text)&&!/^(?:yeah|no)[.!?, ]*$/i.test(text)||/\b(?:actually|well|um|uh|and|with|between|from|to|or|but|like|looking for|looking to|looking at|thinking about|the one on|the home on|can|could|i want to|because|if|can we take|going to be|what if the (?:buyer|seller)|the one that i liked|with (?:a|an|the)|and (?:a|an|the)|at (?:a|an|the))\s*$/i.test(text))return Math.max(base,4000);
 if(/\b(?:the one on|the home on|the house on|the property on)\b/i.test(text)&&!/\b(?:showing|schedule|tour|see it|visit|view it)\b/i.test(text))return Math.max(base,3200);
 if(typeof ownerShowingActive!=='undefined'&&ownerShowingActive)return Math.max(base,2800);
 if((spokenBudgetContext(text)||!sellerLookup.stage&&typeof unifiedConversation!=='undefined'&&['buyer','both'].includes(unifiedConversation.goal))&&/\b(?:looking for|looking to|single[- ]story|one[- ]story|two[- ]story|bedrooms?|pool|garage|budget|price range|between)\b/i.test(text))return Math.max(base,3200);
 return spokenBudgetContext(text)&&(/\d|budget|price|thousand|million/i.test(text)||spokenBudgetDraft||spokenBudgetRetry)?Math.max(base,3200):base;
}

// Give detailed seller answers a longer silence window; recognize multiple final segments.
// Mobile browsers may stop a recognition session on their own. Keep its partial turn,
// reopen the microphone during the grace period, then submit just once after silence.
function voiceTurnPauseMs(stage){
 return ['cmaSystems','cmaUpgrades','showingPhone'].includes(stage)?4000:['address','cmaAddress','cmaTimeline','cmaEmail','cmaName','details','showingEmail','showingName'].includes(stage)?3000:unifiedMode?2100:2100;
}
function stripPromotedEcho(part,spoken){
 const text=String(part||'');
 const tokensFor=value=>[...String(value||'').matchAll(/\b(?:a\s*d\s*t|ay\s+dee\s+tee)\b|[a-z0-9]+/gi)].map(m=>({word:m[0].toLowerCase().replace(/\s+/g,'').replace(/^aydeetee$/,'adt'),end:m.index+m[0].length}));
 const tokens=tokensFor(text),source=tokensFor(spoken).map(x=>x.word);
 let max=0;for(let n=Math.min(tokens.length,source.length);n>=4;n--){const p=tokens.slice(0,n).map(x=>x.word).join(' ');for(let j=0;j+n<=source.length;j++)if(source.slice(j,j+n).join(' ')===p){max=n;break;}if(max)break;}
 // A short confirmation question is the repeated echo recorded in Mike's
 // natural speech traces. Strip it only at the tail of ACE's just-finished
 // reply, with an independently meaningful yes/no start or no remainder.
 if(!max&&tokens.length>=3&&source.length>=3){
  const first=tokens.slice(0,3).map(x=>x.word).join(' '),tail=source.slice(-3).join(' ');
  const after=text.slice(tokens[2].end).replace(/^[\s,.;:!?-]+/,'');
  if(first===tail&&/^(?:is that correct|is that right|is it correct)$/.test(tail)&&(!after||/^(?:yes|yeah|yep|no|nope|correct|right|sure|actually|hang on|hold on|wait|one second|that(?:'s|’s| is) (?:correct|right)|it(?:'s|’s| is) (?:correct|right))\b/i.test(after)))max=3;
 }
 if(!max)return text;const end=tokens[max-1].end;return text.slice(end).replace(/^[\s,.;:!?-]+/,'');
}
// The mobile welcome page mirrors only the browser's first recognition draft.
// No provider call or second recognition session; later chat stays in the iframe.
function mirrorFirstQuestion(text){
 if(widgetMode&&typeof hasVisitorTurn!=='undefined'&&!hasVisitorTurn&&typeof text==='string'&&text.length<=2000)window.parent.postMessage({type:'ace-widget-first-question-draft',text},location.origin);
}
function voiceTurnText(prefix,segments){
 return [prefix,...segments].map(v=>String(v||'').trim()).filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
}
function ownerUnclearSpeechEnabled(){return unifiedMode&&widgetMode&&typeof sellerCmaQaEnabled!=='undefined'&&sellerCmaQaEnabled;}
function recoverUnclearSpeech(epoch){
 if(!handsFree||epoch!==hfEpoch)return;
 clearTimeout(hfTimer);clearTimeout(hfSettleTimer);hfTimer=null;hfSettleTimer=null;hfCarry='';hfCarryLow=false;hfLastSpeechAt=0;
 const active=hfRec;hfRec=null;if(active)try{active.abort()}catch{}
 q('prompt').value='';state.incidentalPause=true;hfUnclearCount++;
 if(hfUnclearCount>=3){stopHandsFree('Voice paused because I couldn’t hear clearly. Tap Talk with ACE to retry or type.');say("I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics.",{localOnly:true,silent:true});scrollLatest();return;}
 say(hfUnclearCount===1?"Sorry, I didn’t understand that. Could you say it again?":"I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics.",{localOnly:true});scrollLatest();
}
function finishHandsFreeTurn(epoch,text,lowConfidence=false){
 if(!handsFree||epoch!==hfEpoch)return;
 if(lowConfidence&&ownerUnclearSpeechEnabled()){recoverUnclearSpeech(epoch);return;}
 clearTimeout(hfTimer);clearTimeout(hfSettleTimer);hfTimer=null;hfSettleTimer=null;hfCarry='';hfCarryLow=false;hfLastSpeechAt=0;
 const active=hfRec;hfRec=null;if(active)try{active.abort()}catch{}
 text=String(text||'').trim();mirrorFirstQuestion(text);q('prompt').value='';
 if(!text){listenHandsFree(epoch);return;}
 hfUnclearCount=0;
 if(globalThis.ACE_PRODUCTION_LIVE&&(explicitVoiceStop(text)||/^(?:stop|goodbye|bye)[.! ]*$/i.test(text))){selectChildChatMode('chat');return;}
 if(/^(?:stop(?: listening| conversation)?|end voice|goodbye|bye)[.! ]*$/i.test(text)){stopHandsFree();return;}
 if(typeof sellerCmaQaEnabled!=='undefined'&&sellerCmaQaEnabled){if(ownerIncidentalKind(text)||state.incidentalPause&&voiceAmbiguousConsentOnly(text)){ask(text);return;}if(state.incidentalPause)state.incidentalPause=false;}
 if(routeSpokenBudget(text))return;
 ask(text);
}
function ownerLookupInterruptible(){
 return unifiedMode&&widgetMode&&typeof sellerCmaQaEnabled!=='undefined'&&sellerCmaQaEnabled&&sellerLookup.stage==='lookup';
}
function voiceAmbiguousConsentOnly(text){
 return /^(?:(?:yes|yeah|yep|sure|okay|ok|absolutely|right|correct|perfect|great|please|go ahead|sounds good|that sounds good|that works|you got it|that(?:'d|’d| would) be great|that(?:'s|’s| is) (?:right|correct))(?:[,. ]+please)?)[.!?, ]*$/i.test(String(text||'').trim());
}
function listenHandsFree(epoch,reuse=null,offset=0,alreadyStarted=false,echo='',promotedInterim=false){
 if(!handsFree||epoch!==hfEpoch)return;if(widgetGreetingActive)return;if(document.hidden||Date.now()-(globalThis.ACE_PRODUCTION_LIVE?hfIdleSince:hfStart)>300000){stopHandsFree('Voice paused. Tap Talk with ACE to resume.');return;}
 if(busy&&!ownerLookupInterruptible()){setTimeout(()=>listenHandsFree(epoch),50);return;}if(hfRec||hfSpeech||hfVoiceAbort)return;
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Rec){stopHandsFree('Hands-free speech is not supported by this browser.');return;}
 const prefix=hfCarry,prefixLow=hfCarryLow;const showingStage=typeof state!=='undefined'&&state.showingDraft?.active?({phone:'showingPhone',email:'showingEmail',name:'showingName'}[state.showingDraft.stage]):null;const pause=voiceTurnPauseMs(showingStage||sellerLookup.stage);
 let finalText='',shown='',stopping=false,ended=false,heardSpeech=false,lowResult=false;
 const confidenceLow=()=>prefixLow||lowResult;
 const total=()=>voiceTurnText(prefix,[shown||finalText]);
 try{
  const rec=reuse||new Rec();hfRec=rec;if(!reuse){rec.lang='en-US';rec.continuous=true;rec.interimResults=true;}const promotedAt=Date.now();
  const valid=()=>handsFree&&epoch===hfEpoch&&hfRec===rec&&!ended;
  function firstWelcomeWaiting(){return widgetMode&&typeof hasVisitorTurn!=='undefined'&&!hasVisitorTurn&&!total();}
  function resetIdle(){clearTimeout(hfTimer);const first=firstWelcomeWaiting();hfTimer=setTimeout(()=>{if(!valid())return;const t=total();if(t&&!voiceHesitationOnly(t))finishHandsFreeTurn(epoch,t,confidenceLow());else {if(voiceHesitationOnly(t))q('prompt').value='';stopHandsFree(first?'No speech received. Tap the microphone to retry or type your question.':'Voice paused after waiting. Tap Talk with ACE to resume.');}},first?10000:30000);}
  function scheduleFinish(){
   clearTimeout(hfSettleTimer);hfSettleTimer=null;
   if(!valid()||!total()||voiceHesitationOnly(total()))return;
   const left=Math.max(0,spokenBudgetPause(total(),pause)-(Date.now()-hfLastSpeechAt));
   hfSettleTimer=setTimeout(()=>{if(!valid())return;stopping=true;try{rec.stop();}catch{finishHandsFreeTurn(epoch,total(),confidenceLow());return;}
    // Some browsers never deliver onend after stop. Finalize only this recognition, once.
    hfSettleTimer=setTimeout(()=>{if(valid())finishHandsFreeTurn(epoch,total(),confidenceLow());},unifiedMode?500:1000);
   },left);
  }
  function completeOrResume(){
   if(!valid())return;const t=total();ended=true;hfRec=null;clearTimeout(hfTimer);clearTimeout(hfSettleTimer);hfSettleTimer=null;
   if(t){hfCarry=t;hfCarryLow=confidenceLow();if(!hfLastSpeechAt)hfLastSpeechAt=Date.now();
    if(voiceHesitationOnly(t)&&Date.now()-hfLastSpeechAt>=30000){q('prompt').value='';stopHandsFree('Voice paused after waiting. Tap Talk with ACE to resume.');return;}
    if(!voiceHesitationOnly(t)&&(stopping||Date.now()-hfLastSpeechAt>=spokenBudgetPause(t,pause))){finishHandsFreeTurn(epoch,t,confidenceLow());return;}
    q('prompt').value=t;q('voiceStatus').textContent='Still listening… take your time.';
    setTimeout(()=>{if(handsFree&&epoch===hfEpoch&&!hfRec)listenHandsFree(epoch);},40);return;
   }
   if(Date.now()-hfIdleSince<(firstWelcomeWaiting()?10000:30000)){setTimeout(()=>listenHandsFree(epoch),50);return;}
   stopHandsFree(firstWelcomeWaiting()?'No speech received. Tap the microphone to retry or type your question.':'Voice paused after waiting. Tap Talk with ACE to resume.');
  }
  rec.onstart=()=>{if(!valid())return;q('voiceStatus').textContent='Listening now — speak naturally. Tap End voice to stop.';resetIdle();if(prefix)scheduleFinish();};
  rec.onspeechstart=()=>{if(!valid()||stopping)return;heardSpeech=true;clearTimeout(hfSettleTimer);hfSettleTimer=null;hfLastSpeechAt=Date.now();hfIdleSince=hfLastSpeechAt;resetIdle();};
  rec.onspeechend=()=>{if(!valid()||stopping)return;if(total()){hfLastSpeechAt=Date.now();scheduleFinish();}};
  rec.onresult=e=>{
   if(!valid())return;const finals=[],all=[];lowResult=false;
   for(let i=offset;i<e.results.length;i++){let part=(e.results[i][0]?.transcript||'').trim();if(!part)continue;if(echo&&i===offset&&Date.now()-promotedAt<8000)part=stripPromotedEcho(part,echo);
    // A partially recognized interruption may later be revised to a bare
    // affirmative (or echo plus yes). Do not treat that revision as consent.
    // A later, separately finalized utterance is still collected normally.
    if(!part||promotedInterim&&i===offset&&voiceAmbiguousConsentOnly(part))continue;all.push(part);if(e.results[i].isFinal){finals.push(part);const confidence=e.results[i][0]?.confidence;if(Number.isFinite(confidence)&&confidence>0&&confidence<0.35)lowResult=true;}}
   const next=voiceTurnText('',all);finalText=voiceTurnText('',finals);
   if(next!==shown){shown=next;hfLastSpeechAt=Date.now();hfIdleSince=hfLastSpeechAt;}
   q('prompt').value=total();mirrorFirstQuestion(total());q('voiceStatus').textContent='Listening now — take your time.';resetIdle();
   if(!stopping&&total())scheduleFinish();
  };
  rec.onnomatch=()=>{if(valid()&&ownerUnclearSpeechEnabled())recoverUnclearSpeech(epoch);};
  rec.onerror=e=>{if(!valid())return;if(e.error==='no-speech'){if(heardSpeech&&!shown&&!finalText&&ownerUnclearSpeechEnabled()){recoverUnclearSpeech(epoch);return;}completeOrResume();return;}
   // A permission or hardware error is different from a short pause. Keep the displayed draft for manual Send.
   if(total())q('prompt').value=total();stopHandsFree(e.error==='not-allowed'?'Microphone permission is blocked. Allow it in your browser to talk.':'Voice paused: '+e.error+'. Tap Talk with ACE to resume.');
  };
  rec.onend=()=>completeOrResume();
  if(reuse&&alreadyStarted){rec.onstart();}else{q('voiceStatus').textContent=prefix?'Still listening… take your time.':'Starting microphone… browser speech processing may be remote.';if(unifiedMode){clearTimeout(hfTimer);hfTimer=setTimeout(()=>{if(valid())stopHandsFree('Microphone did not start. Tap Talk with ACE to retry, or type.');},8000);}if(!reuse)rec.start();}
 }catch{if(prefix)q('prompt').value=prefix;stopHandsFree('Microphone could not start. You can type instead.');}
}
function selectChildChatMode(mode,announce=true){
 if(!globalThis.ACE_PRODUCTION_LIVE)return;
 quietChat=mode!=='voice';const silent=q('silentChat');if(silent)silent.hidden=quietChat;
 q('prompt').placeholder=quietChat?'Type your question here…':'Speak or type here…';
 if(quietChat){++presetVoiceEpoch;presetSpeechPending=false;voice=false;q('listen').setAttribute('aria-pressed','false');widgetGreetingActive=false;++widgetVoiceRequestNonce;if(handsFree)stopHandsFree('Chat mode · silent');else{cancelAceSpeech();q('voiceStatus').textContent='Chat mode · silent';}stopDictation(true);}
 if(announce&&widgetMode)window.parent.postMessage({type:'ace-widget-mode-changed',mode:quietChat?'chat':'voice'},location.origin);
}
function startHandsFree(deferFirstReply=false){
 if(handsFree)return;
 if(globalThis.ACE_PRODUCTION_LIVE)selectChildChatMode('voice');
 // Browser microphone and guided local tools work even when the paid model is disabled.
 if(!(window.SpeechRecognition||window.webkitSpeechRecognition)||(!window.speechSynthesis&&!ownerSpeechEnabled)){q('voiceStatus').textContent='Hands-free voice is not supported in this browser. Try Chrome or use typing.';return;}
 stopDictation(true);cancelAceSpeech();handsFree=true;requestAceWakeLock();const epoch=++hfEpoch;hfCarry='';hfCarryLow=false;hfLastSpeechAt=0;hfUnclearCount=0;hfStart=Date.now();hfIdleSince=hfStart;q('handsFree').setAttribute('aria-pressed','true');q('handsFree').textContent='End voice';
 if(deferFirstReply){q('voiceStatus').textContent='ACE will listen after the first reply. You can end voice or type instead.';return;}
 if(!dialogue.length&&!widgetWelcomePlayed){document.body.classList.add('active-chat');say(widgetMode?'Hi, I’m ACE. Are you looking to buy, sell, do both, or ask a general real estate question?':'Hi, I’m ACE, your ADT Realty Arizona homebuying concierge. How can I help with your home search today?');scrollLatest();}
 else listenHandsFree(epoch);
}
q('handsFree').onclick=()=>{if(handsFree){if(unifiedMode&&hfSpeech&&interruptAceSpeech())return;if(globalThis.ACE_PRODUCTION_LIVE)selectChildChatMode('chat');else stopHandsFree();return;}startHandsFree();};
if(globalThis.ACE_PRODUCTION_LIVE){const b=q('silentChat');if(b)b.onclick=()=>{selectChildChatMode('chat');q('prompt').focus();};q('prompt').placeholder='Type your question here…';q('voiceStatus').textContent='Chat mode · silent';}
function localTestChatText(){
 const lines=[...q('conversation').querySelectorAll('.message')].map(row=>{
  const body=row.querySelector('.bubble > p');return body?(row.classList.contains('you')?'You: ':'ACE: ')+body.textContent.trim():'';
 }).filter(Boolean);
 return ['Ask ACE conversation (visible replies only).',...lines].join('\n\n');
}
if(widgetMode){
 q('copyTestChat').hidden=false;
 q('copyTestChat').onclick=()=>{if(handsFree)stopHandsFree('Voice paused for chat review.');if(sellerCmaQaEnabled){window.parent.postMessage({type:'ace-widget-copy-review'},location.origin);return;}q('testChatText').value=localTestChatText();q('testChatCopyStatus').textContent='Review the transcript before sharing it.';q('testChatDialog').showModal();};
 q('closeTestChat').onclick=()=>q('testChatDialog').close();
 q('copyReviewedTestChat').onclick=async()=>{const field=q('testChatText');try{await navigator.clipboard.writeText(field.value);q('testChatCopyStatus').textContent='Copied. Paste it into an email to Mike or your conversation with Nigel.';}catch{field.focus();field.select();let copied=false;try{copied=document.execCommand('copy')===true;}catch{}q('testChatCopyStatus').textContent=copied?'Copied. Paste it into an email to Mike or your conversation with Nigel.':'Select and copy the text, then paste it into an email to Mike or your conversation with Nigel.';}};
 q('testChatDialog').addEventListener('close',()=>{q('testChatText').value='';});
}

document.addEventListener('visibilitychange',()=>{if(document.hidden&&handsFree)stopHandsFree('Voice paused when you left this tab.');});window.addEventListener('pagehide',()=>{if(handsFree)stopHandsFree();});
if(widgetMode){q('intro').querySelector('h1').textContent='Welcome to ADT Realty';q('intro').querySelector('.lead').textContent='Hi, I’m ACE. Are you looking to buy, sell, do both, or ask a general real estate question?';q('intro').querySelector('.name-line').textContent='Talk with ACE or type your answer.';q('prompt').placeholder=quietChat?'Type your question here…':'Speak or type here…';q('humanBtn').textContent='Talk with an ADT agent';}
window.addEventListener('message',e=>{
 if(!widgetMode||e.origin!==location.origin||e.source!==window.parent)return;
 if(handleSelectedPropertyReference(e))return;
 if(handleOwnerListingFacts(e))return;
 if(handleOwnerShowingResult(e))return;
 if(globalThis.ACE_PRODUCTION_LIVE&&e.data?.type==='ace-widget-mode'&&['chat','voice'].includes(e.data.mode)){selectChildChatMode(e.data.mode,false);return;}
 if(e.data?.type==='ace-widget-greeting-start'){widgetGreetingActive=true;widgetWelcomePlayed=true;q('voiceStatus').textContent='ACE is preparing welcome…';if(!dialogue.length)dialogue.push({role:'assistant',content:'Hi, I’m ACE. Are you looking to buy, sell, do both, or ask a general real estate question?'});}
 if(e.data?.type==='ace-widget-greeting-playing'&&widgetGreetingActive)q('voiceStatus').textContent='ACE is speaking…';
 if(e.data?.type==='ace-widget-greeting-buffering'&&widgetGreetingActive)q('voiceStatus').textContent='ACE is preparing welcome…';
 if(e.data?.type==='ace-widget-greeting-end'){widgetGreetingActive=false;if(globalThis.ACE_PRODUCTION_LIVE&&quietChat){q('voiceStatus').textContent='Chat mode · silent';return;}if(handsFree)listenHandsFree(hfEpoch);else q('voiceStatus').textContent='Talk with ACE or type your answer.';}
 if(e.data?.type==='ace-widget-faq-open'&&sellerCmaQaEnabled){
  if(faqModalOpen)return;faqModalOpen=true;if(handsFree)stopHandsFree('Voice paused for the Q&A.');else cancelAceSpeech();stopDictation(true);
  if(ownerShowingActive&&ownerShowingDraft.stage==='review')state.showConsentPaused=true;
  if(sellerLookup.stage==='cmaReview')state.cmaConsentPaused=true;
  state.journeyOffer=null;state.loanOfficerOffer=false;unifiedConversation.pending='none';return;
 }
 if(e.data?.type==='ace-widget-faq'&&sellerCmaQaEnabled&&faqModalOpen){
  const item=ACEAI_FAQ.find(x=>x.id===e.data.id);if(item)void speakAce(item.answer,{forceSpeech:true,spokenFallback:item.answer});return;
 }
 if(e.data?.type==='ace-widget-faq-close'&&sellerCmaQaEnabled){
  faqModalOpen=false;cancelAceSpeech();q('voiceStatus').textContent='Ready to help';return;
 }
 if(e.data?.type==='ace-widget-agent-contact-open'&&sellerCmaQaEnabled){
  const property=typeof e.data.property==='string'?e.data.property.trim():'';if(!property||property.length>180)return;
  if(busy){q('voiceStatus').textContent='One moment. When ACE finishes, tap Contact ADT Realty again.';return;}
  widgetWelcomePlayed=true;hasVisitorTurn=true;
  if(privateAgentRequest?.property===property){const d=privateAgentRequest;sellerTurn('Continue contact request for this home');if(d.stage==='review')agentContactReview(d);else sellerReply(d.stage==='method'?AGENT_METHOD:d.stage==='name'?AGENT_NAME:d.method==='email'?AGENT_EMAIL:AGENT_PHONE);return;}
  beginAgentContact('Contact an ADT Realty agent about this home',property);return;
 }
 if(e.data?.type==='ace-widget-preset'&&sellerCmaQaEnabled){
  const prompt=String(e.data.prompt||'').trim();if(!prompt||prompt.length>200||busy)return;
  widgetWelcomePlayed=true;const presetEpoch=++presetVoiceEpoch;presetSpeechPending=true;q('prompt').value=prompt;
  if(globalThis.ACE_PRODUCTION_LIVE&&e.data.mode==='voice'&&!quietChat&&!hasVisitorTurn&&!handsFree)startHandsFree(true);
  void submitComposerTurn().finally(()=>{if(presetEpoch===presetVoiceEpoch)presetSpeechPending=false;});return;
 }
 if(e.data?.type==='ace-widget-start-voice'){if(globalThis.ACE_PRODUCTION_LIVE)selectChildChatMode('voice');if(e.data.skipGreeting===true)widgetWelcomePlayed=true;++widgetVoiceRequestNonce;startHandsFree();}
 if(e.data?.type==='ace-widget-home-selected'){const h=state.results.find(h=>h.n===e.data.name);if(h&&!busy){state.home=h;ask('Tell me more about '+h.n);}}
 if(e.data?.type==='ace-widget-close'){++widgetVoiceRequestNonce;widgetGreetingActive=false;if(handsFree)stopHandsFree('Voice paused.');stopDictation(true);cancelAceSpeech();}
});
suggest(['What are today’s interest rates?','What can I afford?','Where do I get financed?','Find a home with a pool']);
