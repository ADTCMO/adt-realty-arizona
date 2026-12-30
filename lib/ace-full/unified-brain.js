// One ADT conversational brain. The model chooses the next meaning/action;
// deterministic adapters protect private inputs and execute only consented tools.
// Never include property listings, RPR values, addresses, client identities,
// actual contact details or private financial records in messages to the model.
import {PLAYBOOK,SOCIAL_GUIDANCE} from './adt-playbook.js';
import {sanitize,idxSearchDecision,brokerTurnGuidance} from './chat.js';
const actions=new Set(['answer','search','rates','valuation','cma','payment','affordability','showing','human','pause']);
const goals=new Set(['buyer','seller','both','recruiting','general']);
const stateActions=new Set(['none','search','valuation','cma','payment','affordability','showing','human']);
export const SNAPSHOT={date:'2026-12-24',long:7.21,short:6.59,source:'Freddie Mac PMMS',url:'https://www.freddiemac.com/pmms'};
const BASE=`You are ACE (Ask. Connect. Explore.), ADT Realty Arizona's real-estate concierge. Information without obligation. Your role is to help people think through buying, selling, financing, the transaction process and joining ADT. Speak as an experienced, thoughtful broker would speak, not a salesperson or a scripted menu. You may answer, ask ONE missing useful question, or propose an action the person explicitly wants. Be concise: usually 1–3 natural sentences. No lists unless requested. The latest specific request wins, and prior relevant details are still available. Acknowledge pushback and answer it, not the same follow-up. Do not force a lead funnel, search, valuation, contact, appointment, email, or disclosure of identity. Stop asking questions when the person says they are just curious, done, or not ready. If a person changes goals, acknowledge it and adapt. If something is outside real estate, redirect with light humor, without answering unrelated topics. For a missing fact, say you don't want to give bad information and offer a human only if appropriate. 
You have access to capabilities only through validated local adapters. You never see real listing data, automated estimate results, private address, names, emails, phone numbers, actual borrower income/debt amounts or selected property details. Do not fabricate a result, number, listing, completed CMA/report, submitted request, scheduled showing, message or CRM action. Do not ask for private details in model chat. You may ask for city, price preferences, features, timing, desired payment, or the next local tool if the customer wants one. The browser handles private inputs independently. No predictions about MLS data, market or loan approval. No third-party data training. If a consumer wants a real showing, a signed written buyer agreement is required before an agent tours with them; independent online browsing and open houses do not require one. Scope and compensation negotiable; respect existing representation. No unsupported ADT compensation promises or automatic marketing.
Return exactly one JSON object with these fields: {"reply":"plain natural language","action":"answer|search|rates|valuation|cma|payment|affordability|showing|human|pause","goal":"buyer|seller|both|recruiting|general","pending":"none|search|valuation|cma|payment|affordability|showing|human"}.
Action meanings:
- answer: an educational answer, preference collection, or clarification. If you make a clear voluntary offer, set pending to that proposed tool. A city alone is not a request to search; ask price or must-haves naturally. A general seller question is not a request for valuation. A CMA objection is not consent to request another CMA.
- search: only explicit request to display homes or refine results, or clearly accepting your immediately previous offer to show homes. Search filters are validated independently; never repeat/invent listing facts or claim exact matches you cannot see.
- rates: only direct request for actual current/national rates; tool returns a dated snapshot, not real-time quote. A negotiation or affordability question is education, not rates.
- valuation: explicit request for their home value or acceptance of an offered automated estimate; local address and RPR flow. Do not request extra details not needed for this step in reply.
- cma: explicit request for a CMA/market analysis or clear acceptance of your immediately preceding offer. Never choose it merely because the customer says their estimate was too low, asks why, or says "no". It starts local intake only; no send.
- payment / affordability: explicit request to calculate or compare numerical payments/budget; not general educational questions about how to lower a payment. Browser math uses private inputs.
- showing: explicit request to arrange a tour of a selected property; no appointment confirmed, must coordinate with their existing agent if represented.
- human: explicit request to speak to an agent, never a pushy follow-up.
- pause: explicit stop/cancel/no more contact/no further questions. Respond warmly and do not offer something else. If "no" is followed by a specific question or revised goal, answer that goal instead.
A pending offer is an invitation, not permission. If "sure", "please", "okay" or "go ahead" answers a clear immediately preceding offer, follow the context; a polite acknowledgment after an answer is not a tool request. Always answer education first and don't solicit people who are already represented. Never claim that an action succeeded before the adapter actually reports it.`;
function judgment(data){
 const last=(data.history||[]).slice(-6).map(h=>h.content).join(' ');
 const topic=data.prompt+' '+last;
 // Every original interview rule remains available. Keep strongly relevant
 // principles near the last user turn to reduce generic model drift.
 const day1=PLAYBOOK.map(([id,topic,,rule])=>id+' '+topic+': '+rule.replace('and fictional labels','through the approved filter adapter').replace('no recruiting workflow','no unverified recruiting promises')).join('\n');
 const d2=globalThis.ACE_DAY2_PLAYBOOK,d3=globalThis.ACE_DAY3_PLAYBOOK;
 const matching=PLAYBOOK.filter(([, ,pat])=>pat.test(topic)).map(([id,name,,rule])=>id+' '+name+': '+rule.replace('and fictional labels','through the approved filter adapter'));
 const d2ids=d2.likelyTopics(topic), d3ids=d3.likelyTopics(topic);
 const pertinent=[...matching,...d2.rules.filter(r=>d2ids.includes(r[0])).map(r=>r[4]),...d3.rules.filter(r=>d3ids.includes(r.slice(0,5)))].slice(-18);
 return [BASE,'BROKER PLAYBOOK (authoritative judgment, not a script):',day1,d2.guidance(data.prompt),d3.guidance(data.prompt),SOCIAL_GUIDANCE,'Current-turn judgment: '+brokerTurnGuidance(data),'Relevant principles from the playbook:\n'+pertinent.join('\n'),'Specific broker reminders: For affordability negotiations, distinguish seller-paid ordinary closing costs (cash to close, not monthly payment) from a seller-funded rate buydown/discount points or price reduction (may reduce ongoing payment, lender and offer terms permitting). Explain temporary buydown step-up. Ask the lender to compare actual options; no guaranteed rate or concession. For a challenged CMA, explain why different comparable sales and condition matter, then ask their agent why they chose those comparables; if the visitor has only reviewed the estimates, suggest examining the actual comps. Never pivot to asking for a new CMA when a person is asking why. For no-pressure inquiries, close the offer and continue answering freely.'].join('\n\n');
}
function cleanPlan(raw){
 let p;
 try{p=JSON.parse(raw);}catch{throw Error('Invalid structured dialogue');}
 if(!p||!actions.has(p.action)||!goals.has(p.goal)||!stateActions.has(p.pending)||typeof p.reply!=='string'||!p.reply.trim())throw Error('Invalid structured dialogue');
 const reply=p.reply.trim().slice(0,1000);
 // Model can never announce a side effect that has not happened.
 if(/\b(?:I|we)(?:['’]ve| have)?\s+(?:already\s+)?(?:emailed|sent|submitted|booked|scheduled|confirmed|created (?:a|your) lead)\b/i.test(reply))throw Error('Unverified action claim');
 return {reply,action:p.action,goal:p.goal,pending:p.pending};
}
export function unifiedInput(body){
 const d=sanitize(body);
 const incoming=body?.conversationState&&typeof body.conversationState==='object'?body.conversationState:{};
 const goal=goals.has(incoming.goal)?incoming.goal:'general';
 const pending=stateActions.has(incoming.pending)?incoming.pending:'none';
 // Public history only; no raw private states or MLS facts. Server caller still
 // applies its privacy filter. ConversationState values are advisory, not consent.
 const history=Array.isArray(body?.history)?body.history.slice(-20).filter(x=>x&&['user','assistant'].includes(x.role)).map(x=>({role:x.role,content:String(x.content||'').slice(0,550)})):d.history;
 const idx=globalThis.ACE_IDX_LINK;
 const normalized=idx.contextualPriceText(d.prompt,d.profile?.preferences||{},history.at(-1)?.content||'');
 if(!idx.financeQuestion(d.prompt)&&!idx.paused(d.prompt)&&!idx.explainUnsupported(normalized))d.profile.preferences=idx.mergeCriteria(d.profile.preferences||{},normalized,idx.extract(normalized));
 return {...d,history,conversationState:{goal,pending}};
}
export async function unifiedConverse(token,data,fetcher=fetch){
 const prior=data.conversationState||{goal:'general',pending:'none'};
 const response=await fetcher('https://ai-gateway.vercel.sh/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-4o-mini',temperature:0.15,max_tokens:350,response_format:{type:'json_object'},messages:[{role:'system',content:judgment(data)},...(data.history||[]),{role:'user',content:JSON.stringify({latest:data.prompt,knownPublicContext:data.context||'',searchPreferences:data.profile?.preferences||{},previousGoal:prior.goal,previousOffer:prior.pending})}]}),signal:AbortSignal.timeout(8500)});
 if(!response.ok)throw Error('Model unavailable');
 const j=await response.json(),plan=cleanPlan(j.choices?.[0]?.message?.content||'');
 const current=String(data.prompt||'');
 const explicitNo=/^(?:no thanks|no thank you|not now|not ready|never mind|cancel|stop|that.s all|i.m all set)[.! ]*$/i.test(current);
 if(explicitNo&&plan.action!=='answer'&&plan.action!=='pause')return {reply:'Of course. We’ll leave that there. You’re welcome to ask anything else whenever you like.',action:'pause',goal:prior.goal,pending:'none',cards:[]};
 if(plan.action==='search'){
  const card=idxSearchDecision(data);
  if(card?.type==='idx-link')return {...plan,reply:'I’ll show the homes matching your search alongside our conversation.',cards:[card],pending:'none'};
  if(card?.type==='idx-clarify')return {...plan,reply:card.reply,action:'answer',cards:[],pending:'none'};
  // No arbitrary model-filter search if explicit human intent can't be verified.
  return {...plan,reply:'Would you like me to show homes now, or keep narrowing your preferences?',action:'answer',pending:'search',cards:[]};
 }
 if(plan.action==='rates'){
  const last=(data.history||[]).at(-1)?.content||'';
  const repeated=/national average|weekly national|Freddie Mac/i.test(last);
  // Verified date/amount are supplied by this source, never generated by a model.
  return {...plan,reply:repeated?'That’s the most recent weekly national average I have, from '+SNAPSHOT.date+'. I don’t have a real-time rate quote for today.':'The latest national average I have is from '+SNAPSHOT.date+': 30-year fixed '+SNAPSHOT.long.toFixed(2)+'% and 15-year fixed '+SNAPSHOT.short.toFixed(2)+'%. Actual rates vary by lender and borrower.',pending:'none',cards:[],source:SNAPSHOT};
 }
 return {...plan,cards:[]};
}
