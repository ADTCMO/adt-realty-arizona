// The conversational planner sees a bounded, redacted goal and status, not the
// private property record. Tools and consent gates remain local and deterministic.
const BRAIN_ACTIONS=['other','seller_intro','estimate','proceeds','cma','hold','stop','answer','continue'];
const AZ_CITIES=['Chandler','Gilbert','Mesa','Scottsdale','Queen Creek','San Tan Valley','Tempe','Phoenix','Glendale','Peoria','Surprise','Goodyear','Avondale','Buckeye','Maricopa','Tucson','Flagstaff','Prescott','Casa Grande'];
function azAddressCandidate(raw){
 const partial=partialSellerAddress(raw);if(!partial||parseSellerAddress(partial))return '';
 const city=AZ_CITIES.find(city=>new RegExp('(?:^|[ ,])'+city+'$','i').test(partial));
 if(!city)return '';
 return parseSellerAddress(partial+', Arizona')||'';
}
function sellerBrainPrivateTurn(raw,p){
 const t=String(raw||'').trim(),stage=p.stage;
 if(parseSellerAddress(t)||partialSellerAddress(t)||asksAddressReadback(t))return true;
 if(extractCmaContact(t).email||extractCmaContact(t).name||/\b(?:my (?:phone|number|name|email)|call me|contact me at|i am [A-Z][a-z]+ [A-Z][a-z]+|I.m [A-Z][a-z]+ [A-Z][a-z]+)\b/.test(t)||/\b(?:\d{3}[- .()]?\d{3}[- .]?\d{4}|\d{3}-\d{2}-\d{4})\b|@/.test(t))return true;
 if(stage==='addressConfirm')return !/[?]$/.test(t)&&/^(?:yes|no|correct|right|sure|that.s right|yeah|yep|arizona|az|nope|actually|chandler|gilbert|mesa|scottsdale|phoenix|queen creek)\b/i.test(t);
 if(['address','cmaAddress','retry'].includes(stage)&&looksLikeAddressContinuation(t))return true;
 // Bare input at a requested contact slot stays local, unless it's clearly a question,
 // a refusal, or a new goal. Never forward a possible name or email to the planner.
 if(['cmaName','cmaEmail','cmaReview'].includes(stage))return true;
 if(stage==='details'){
  if(/^(?:skip|not sure|unknown|no idea|just (?:give|show) me (?:the |an )?estimate)\b/i.test(t))return true;
  const n=collectSellerFacts(t,p.facts||{},p.detailKey);
  if(JSON.stringify(n)!==JSON.stringify(p.facts||{})&&!/\?|\b(?:what|why|how|can|could|would|actually|instead|walk away|proceeds)\b/i.test(t))return true;
 }
 if(['cmaSystems','cmaUpgrades','cmaTimeline'].includes(stage)){
  if(!/\?|\b(?:what|why|how (?:much|does|do|would)|instead|walk away|proceeds|don.t (?:email|contact)|stop|cancel|buy(?:ing)? (?:a|another|my|the) home)\b/i.test(t))return true;
 }
 return false;
}
function sellerBrainShouldPlan(raw,p,ui=true){
 if(!ui||sellerBrainPrivateTurn(raw,p))return false;
 if(p.known||p.stage||p.brainGoal==='seller')return true;
 // Safe first turns get semantic goal recognition, even if the words don't
 // mention a home. Clearly established buyer flow stays on its existing tools.
 return /\b(?:sell|selling|seller|listing|list|value|worth|estimate|valuation|evaluation|evaluate|apprais|my place|my home|my property|my house|walk away|net proceeds|cma)\w*\b/i.test(raw);
}
function sellerBrainPacket(raw,p){
 // Remove explicit identity/contact data and every number other than ordinary
 // count/relative timing words. Numbers for finance and addresses stay local.
 let t=String(raw||'').slice(0,500);
 if(sellerBrainPrivateTurn(t,p))return null;
 t=t.replace(/\b(?:my name is|call me|my email is|email me at|my number is)\b.*$/i,'[private details supplied]')
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[contact]')
  .replace(/\$?\d[\d,.]*(?:\s*(?:k|thousand|million|dollars))?/gi,'[number]');
 // Only non-sensitive enums and flags from previous turns, never raw contact,
 // street, actual AVM amounts, financial figures, or prior transcript.
 const stage=['address','addressConfirm','retry','details','lookup','cmaOffer','cmaAddress','cmaSystems','cmaUpgrades','cmaTimeline','cmaEmail','cmaName','cmaReview'].includes(p.stage)?p.stage:'none';
 return {text:t.trim(),context:{stage,goal:['seller','proceeds','buyer','other'].includes(p.brainGoal)?p.brainGoal:'other',intent:['considering','curious'].includes(p.intent)?p.intent:'unknown',timingKnown:Boolean(p.timeline),addressKnown:Boolean(p.address),partialKnown:Boolean(p.partial),facts:SELLER_FACT_KEYS.filter(k=>p.facts?.[k]),missing:nextSellerFact(p.facts||{})?.key||'none',estimateShown:p.status==='success',cma:['declined','requested','saved','held'].includes(p.cmaDisposition)?p.cmaDisposition:'unknown',roof:Boolean(p.roofAnswered),ac:Boolean(p.acAnswered),upgrades:Boolean(p.upgradesAnswered),recentActions:(p.brainHistory||[]).filter(a=>BRAIN_ACTIONS.includes(a)).slice(-6)}};
}
function validatedSellerPlan(j){
 if(!j||!BRAIN_ACTIONS.includes(j.action))return null;
 const reply=typeof j.reply==='string'?j.reply.trim().slice(0,420):'';
 return {action:j.action,reply};
}
function sellerConsentHold(t){return /\b(?:don.t|do not|not ready to|not yet|rather not|no need to|no)[ ]+(?:want (?:you|anyone) to |have (?:anyone|an agent) )?(?:e-?mail|contact|follow up|send)\b|\b(?:without|no) (?:e-?mail|contact|follow.up)\b|\b(?:rather not|don.t want|do not want) (?:have )?(?:any |further )?contact\b/i.test(String(t||''));}
function sellerPlanAction(plan,raw,p){
 if(!plan)return null;
 // A model recommendation can never authorize contact; an explicit refusal
 // is authoritative even if the model interpreted the first word as yes.
 if(sellerConsentHold(raw))return 'hold';
 // A model cannot invent a consent refusal based on an ordinary answer to an educational question.
 if(plan.action==='hold'&&!(p.stage==='cmaOffer'&&sellerCmaOfferDecision(raw)==='decline'))return 'answer';
 if(plan.action==='stop'&&!(p.stage==='cmaOffer'&&sellerCmaOfferDecision(raw)==='decline')&&!/^(?:stop|cancel|never mind|no thanks|no thank you|that.s all|i.m all set|done)[.! ]*$/i.test(String(raw||'').trim()))return 'answer';
 if(plan.action==='cma'&&p.stage!=='cmaOffer'&&!wantsCmaRequest(raw))return 'answer';
 if(plan.action==='cma'&&p.stage==='cmaOffer'){const decision=sellerCmaOfferDecision(raw);if(decision==='decline')return 'stop';if(decision!=='accept')return 'answer';}
 if(plan.action==='continue'&&!p.stage)return 'answer';
 return plan.action;
}
