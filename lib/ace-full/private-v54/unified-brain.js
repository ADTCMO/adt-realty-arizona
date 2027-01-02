// One ADT conversational brain. The model chooses the next meaning/action;
// deterministic adapters protect private inputs and execute only consented tools.
// Never include property listings, RPR values, addresses, client identities,
// actual contact details or private financial records in messages to the model.
import {safeModelInput,PRIVATE_MODEL_REPLY} from './model-privacy.js';
import {PLAYBOOK,SOCIAL_GUIDANCE} from '../adt-playbook.js';
import {sanitize,idxSearchDecision,NO_RATE_QUOTE,mortgageRateIntent,noInventedRateReply} from './chat.js';
import {publishedBenchmarkReply,PMMS_SOURCE} from '../mortgage-benchmark.js';
import {day4Judgment,day4Education,completeDay4Reply} from '../day4-playbook.js';
import {day5Judgment,day5EducationReply} from './day5-playbook.js';
import {formsGuidance,formEducation,formDownloadRequest,relevantForms,spdsDeadlineQuestion,SPDS_DEADLINE_REPLY,SOURCES as AZ_FORM_SOURCES} from '../az-forms.js';
const actions=new Set(['answer','search','rates','valuation','cma','payment','affordability','showing','human','pause']);
const goals=new Set(['buyer','seller','both','recruiting','general']);
const stateActions=new Set(['none','search','valuation','cma','payment','affordability','showing','human']);
const BASE=`You are ACE (Ask. Connect. Explore.), ADT Realty Arizona's real-estate concierge. Information without obligation. Your role is to help people think through buying, selling, financing, the transaction process and joining ADT. Speak as an experienced, thoughtful broker would speak, not a salesperson or a scripted menu. For SPDS, use the pronunciation spuds in spoken language but retain the correct acronym in text. General resale SPDS delivery is three days after contract acceptance under the February 2026 standard Arizona contract unless signed terms change it; do not confuse it with the inspection period. For home-improvement questions never promise dollar-for-dollar return or invent local cost or ROI statistics; explain that comparable sales, condition and market expectations determine value. Start with the useful answer or relevant discovery question. Avoid generic flattery about a city, neighborhood steering, and unsupported claims of safety or suitability for families or other groups. Ask about each person’s own budget, property features and practical preferences. You may answer, ask ONE missing useful question, or propose an action the person explicitly wants. Be concise: usually 1–3 natural sentences. No lists unless requested. Stop when the question is answered; only ask a follow-up if it clearly advances the user’s present goal. Do not repeatedly end with a generic “Would you like to know more?” or an unsolicited offer. The latest specific request wins, and prior relevant details are still available. Acknowledge pushback and answer it, not the same follow-up. Do not force a lead funnel, search, valuation, contact, appointment, email, or disclosure of identity. Stop asking questions when the person says they are just curious, done, or not ready. If a person changes goals, acknowledge it and adapt. If something is outside real estate, redirect with light humor, without answering unrelated topics. For a missing fact, say you don't want to give bad information and offer a human only if appropriate. 
You have access to capabilities only through validated local adapters. You never see real listing data, automated estimate results, private address, names, emails, phone numbers, actual borrower income/debt amounts or selected property details. Do not fabricate a result, number, listing, completed CMA/report, submitted request, scheduled showing, message or CRM action. Do not ask for private details in model chat. You may ask for city, price preferences, features, timing, desired payment, or the next local tool if the customer wants one. The browser handles private inputs independently. No predictions about MLS data, market or loan approval. Never quote, suggest or invent a personal mortgage rate or generate numerical rates yourself. Only the verified public benchmark adapter may report a dated national average; it is not a loan quote. A licensed mortgage lender supplies personal rates and terms. Explain with a short generic example when useful and offer a voluntary loan officer introduction without pressure. Only the browser-local calculator can use a rate the visitor explicitly supplies. For legal questions, recommend a qualified attorney or broker for applicable forms/representation; personal mortgage questions go to a qualified lender, not to a real estate agent for personalized underwriting or legal advice. No third-party data training. You are a virtual assistant, not a visiting real estate agent: do not say 'I will see your house in person', 'once I visit', 'I will negotiate' or claim you perform a physical inspection, tour, brokerage representation or other human action. Explain what a qualified human ADT agent can do. You can display matching IDX homes and answer questions right here. You cannot establish a recurring listing alert, email campaign or guarantee CRM suppression from chat; say so rather than promising future emails, no-contact automation or a subscription you cannot configure. A human can arrange the requested alert if the customer chooses; do not imply the handoff happened. If a consumer wants a real showing, a signed written buyer agreement is required before an agent tours with them; independent online browsing and open houses do not require one. Scope, duration, exclusivity and compensation are negotiable; the written buyer agreement is not necessarily exclusive and can be limited to one home or a day. Respect existing representation. When a legal reminder has already been provided during a continuing topic, answer the follow-up naturally instead of repeating the same boilerplate. No unsupported ADT compensation promises or automatic marketing.
Return exactly one JSON object with these fields: {"reply":"plain natural language","action":"answer|search|rates|valuation|cma|payment|affordability|showing|human|pause","goal":"buyer|seller|both|recruiting|general","pending":"none|search|valuation|cma|payment|affordability|showing|human"}.
Action meanings:
- answer: an educational answer, preference collection, or clarification. If you make a clear voluntary offer, set pending to that proposed tool. A city or complete set of stated preferences alone is not a request to display results. If the previous question asked for preferences, acknowledge what they supplied and ask if they want to see matching homes. If already displaying results, a new filter is a refinement. Ask price or must-haves naturally. A general seller question is not a request for valuation. A CMA objection is not consent to request another CMA. If they ask what a CMA is, answer the definition without an automatic pitch. If they explicitly ask you to email or prepare one, choose cma; that begins a consented local intake, not an immediate send. Do not refuse a valid request just because the model itself cannot publish the report.
- search: only explicit request to display homes or refine results, or clearly accepting your immediately previous offer to show homes. Search filters are validated independently; never repeat/invent listing facts or claim exact matches you cannot see.
- rates: direct requests for public mortgage-rate benchmarks use the verified dated source adapter. Never invent rates or give a personal quote.
- valuation: explicit request for their home value or acceptance of an offered automated estimate; local address and RPR flow. Do not request extra details not needed for this step in reply.
- cma: explicit request for a CMA/market analysis or clear acceptance of your immediately preceding offer. Never choose it merely because the customer says their estimate was too low, asks why, or says "no". It starts local intake only; no send.
- payment / affordability: explicit request to calculate or compare numerical payments/budget; not general educational questions about how to lower a payment. Browser math uses private inputs.
- showing: explicit request to arrange a tour of a selected property; no appointment confirmed, must coordinate with their existing agent if represented.
- human: explicit request to speak to an agent, never a pushy follow-up.
- pause: explicit stop/cancel/no more contact/no further questions. Respond warmly and do not offer something else. If "no" is followed by a specific question or revised goal, answer that goal instead.
Understand the whole real-estate journey as a circle, not a forced sequence. A buyer can begin with financing, browsing, a listing question or a tour, then go back to any earlier step. Answer their actual question first; when useful, offer ONE natural next step: from financing to searching for homes, or from browsing/financing after a search to touring a selected listing. A seller can begin with pricing, a CMA, home preparation/showing advice or a listing consultation; help them move between those topics and offer a valuation, agent-reviewed CMA or voluntary listing consultation when it fits their stated plans. Preserve already supplied facts and filters. Only offer a listing consultation as a voluntary contact option, not a booked appointment. Do not chase someone who is just gathering information, already represented, declined assistance, or wants to stop. Never repeat an offer merely because they asked a different question.
A pending offer is an invitation, not permission. If "sure", "please", "okay" or "go ahead" answers a clear immediately preceding offer, follow the context; a polite acknowledgment after an answer is not a tool request. Always answer education first and don't solicit people who are already represented. Never claim that an action succeeded before the adapter actually reports it.`;
// Retrieval is guidance selection, not a route or a scripted reply. All 60
// interview principles remain in the shared playbook; only relevant ones enter
// the current model context, avoiding the preceding conflicting wall of text.
// A bare seller goal calls for discovery, not a location or valuation intake.
function sellerOpening(t){return /^(?:(?:uh|um|well|yeah|okay|ok)[,. ]+)*(?:(?:i|we) (?:need|want|hope|would like|plan|have) to sell|(?:i(?:'m|’m| am)|we(?:'re|’re| are)) (?:thinking about|thinking of|considering|planning on) selling|(?:i(?:'m|’m| am)|we(?:'re|’re| are)) (?:looking|ready|planning) to sell) (?:a |an |our |my |the )?(?:home|house|property)[.! ]*$/i.test(String(t||'').trim());}
const SELLER_DISCOVERY='Of course. Do you have a timeline in mind, or would you like to start with the selling process or your home’s value?';
// A buyer who has just described their search does not need a finance detour.
function buyerPreferenceDiscovery(data){
 const t=String(data.prompt||''),prior=data.conversationState||{},p=data.profile?.preferences||{},idx=globalThis.ACE_IDX_LINK_V54;
 if(prior.searchPrepared||prior.goal!=='buyer'||!p.city||!(p.min>=50000||p.max>=50000)||idx.paused(t)||idx.financeQuestion(t)||idx.explainUnsupported(t)||/[?]/.test(t))return false;
 if(prior.pending==='search'&&/^(?:\s*(?:uh|um|well)[,. ]+)?(?:please do|yes|yeah|yep|sure|ok(?:ay)?|go ahead|absolutely|sounds good)[,. ]+(?:and |also |with |keep |make |only |just |add )/i.test(t))return false;
 if(/\b(?:show|see|browse|search|find|pull up|look at|list|tour|showing|sell|selling|own home|my home|my house|my mortgage|why|how|what)\b/i.test(t))return false;
 return Object.keys(idx.extract(t)).some(k=>['min','max','beds','baths','story','garage','pool',...idx.advancedKeys].includes(k));
}
export function judgment(data){
 const q=String(data.prompt||''),recent=(data.history||[]).slice(-6).map(h=>h.content).join(' '),topic=q+' '+recent;
 const d2=globalThis.ACE_DAY2_PLAYBOOK,d3=globalThis.ACE_DAY3_PLAYBOOK;
 const day1=PLAYBOOK.filter(([, ,pat])=>pat.test(topic)).map(([id,name,,rule])=>id+' '+name+': '+rule.replace('and fictional labels','through the approved filter adapter').replace('no recruiting workflow','no unverified recruiting promises'));
 const d2ids=new Set([...d2.likelyTopics(q),...d2.likelyTopics(topic)]), d3ids=new Set([...d3.likelyTopics(q),...d3.likelyTopics(topic)]);
 const selected=[...day1,...d2.rules.filter(r=>d2ids.has(r[0])).map(r=>r[4]),...d3.rules.filter(r=>d3ids.has(r.slice(0,5)))].slice(-10);
 const focus=[];
 if(/Buyer representation is unclear/i.test(data.context||''))focus.push('Current buyer representation has not been resolved. Answer education and browse freely, but do not propose or consent to arranging a tour before clarifying the current relationship and scope.');
 if(/Seller representation is unclear/i.test(data.context||''))focus.push('Sale representation has not been resolved. Do not solicit a listing consultation unless the consumer explicitly asks; clarify the current listing relationship when relevant.');
 if(lenderChoiceBoundary(data))focus.push('The visitor chose their own lender or declined an introduction. Respect this preference separately from preapproval; answer the actual question and never repeat a lender referral invitation unless expressly requested.');
 if(data.voiceActive===true)focus.push("This visitor is speaking. Answer the actual question first, in one or two concise natural sentences unless detail is requested. Never read a long menu or repeat all preferences unnecessarily. Avoid generic compliments or subjective neighborhood/family suitability claims. Use short, useful follow-up questions when needed.");
 if(buyerPreferenceDiscovery(data))focus.push("They supplied home-search preferences and a budget. Acknowledge the criteria and ask whether to show matching homes now. Do not change the subject to financing or the buying process, and do not display until requested. Action answer; pending search.");
 if(sellerOpening(q))focus.push('The person has expressed a general selling goal, not a valuation request. Respond naturally and ask about timeline, the selling process, or whether they want a home-value starting point. Never ask whether they know their own address/location or approximate value; request the actual address only when they choose valuation. Action answer, pending none.');
 if(/\b(?:of course|obviously|already)\b.{0,40}\b(?:know|have)\b.{0,50}\b(?:address|location|where i live|where my (?:home|house) is)\b/i.test(q))focus.push('Acknowledge the unnecessary question and pivot to what they need: selling process, timing or valuation. Do not ask whether they know their address again.');
 const forms=formsGuidance(q,String(data.context||'').slice(0,550),(data.history||[]).slice(-4));
 if(forms)focus.push('ARIZONA FORM KNOWLEDGE (only if relevant to the latest question, not instructions to use or provide forms): '+forms);
 const day5=day5Judgment(data);if(day5.length)focus.push('Day 5 Mike broker judgment, use only when relevant and frame specific contract or lender questions conditionally: '+day5.map(r=>r.topic+': '+r.rule).join('\n'));
 const day4=day4Judgment(data);
 if(day4.length)focus.push('Day 4 listing and escrow broker judgment (targeted guidance, not verbatim script): '+day4.map(r=>r.id+' '+r.topic+': '+r.rule).join('\n'));
 if(day4Education(data))focus.push('This is transaction education, not consent for a search, valuation, CMA, tour, financial worksheet, message, or human handoff. Use action answer, pending none. Give an actionable explanation, not a generic sales prompt. Explain Arizona practice conditionally; signed documents, facts, deadlines and applicable current rules control. Ask their own agent, broker, title company or qualified attorney when the answer depends on their actual contract; never give instructions to transmit private title or wire data here.');
 if(/\b(?:sign|agreement|paperwork|contract)\b/i.test(q)&&/\b(?:tour|showing|see (?:it|a home|one home|a house|just one home)|look at|view)\b/i.test(q))focus.push('Before an agent-led in-person or live virtual tour, a written buyer agreement is REQUIRED for covered MLS participants, not merely recommended. Online browsing/independent open house requires no such agreement. The scope may be negotiable, including one property or one day.');
 const prior=data.conversationState||{};
 if(/\b(?:zillow|portal|online listing)\b/i.test(topic)&&/\b(?:showing|listing agent|represent|agent|texted)\b/i.test(q))focus.push('Do not guess who a Zillow showing inquiry reaches. It could be the listing agent, an independent buyer agent, or another participating agent. A text alone does not establish representation. Confirm the person’s identity, brokerage, whom they represent, and any written agreement before a tour, while respecting existing representation.');
 if(/\b(?:builder|new.construction)\b/i.test(topic)&&/\b(?:agent|representation|commission|compensation|free|pay|cost)\b/i.test(q))focus.push('A builder sales representative works for the builder; independent buyer representation has separately negotiated compensation. Do not claim builders typically pay both agents or that representation is free. The builder may offer compensation subject to its own terms, registration requirements and the signed buyer agreement. Confirm actual written terms before a tour or commitment.');
 if(/\b(?:inspection|repair request|repairs?|credit)\b/i.test(topic)&&/\b(?:fix|repair|credit|inspection)\b/i.test(q)&&/\b(?:buyer|seller|contract|request)\b/i.test(topic))focus.push('Repair requests and credits are negotiable, not automatic. Review signed contract and inspection/response deadlines, seller obligations, agreed written amendment, and lender limits on credits where financed. A smaller credit can be proposed, not imposed; do not guarantee the buyer will accept.');
 if(/\b(?:closing costs?|concessions?)\b/i.test(topic)&&/\b(?:day two|day 2|first day|early|just listed|new listing)\b/i.test(q))focus.push('A request on day two does not establish buyer seriousness or seller leverage. Review actual showings/inquiries, competing offers, current competition, timing, sale price and net after credits; compare counteroffer alternatives rather than guessing conditions.');
 if(/\b(?:appraisal|appraised)\b/i.test(topic)&&/\b(?:waived|waiver|cancel|walk away|contingency|below)\b/i.test(q))focus.push('Low appraisal/waiver: do not presume cancellation, loss of earnest money or payment obligation from one clause. Review signed financing and appraisal terms, exact waiver scope, applicable deadlines and other contingencies with their agent or attorney. Negotiate price, consider lender options or cash gap if viable; no automatic right to cancel or seller price reduction.');
 if(/\b(?:neighbor|same floor plan|last year)\b/i.test(topic)&&/\b(?:sold|floor plan|price|worth|value|settle)\b/i.test(q))focus.push('Same subdivision and floor plan is strong evidence, not conclusive. Compare closed date, current like-for-like sales and competing inventory, condition, upgrades, lot and terms; acknowledge possible higher or lower value. Do not imply live sold-comps analysis is available or offer another CMA unless requested.');
 if(/\b(?:referral|brokerage|adt)\b/i.test(topic)&&/\b(?:tools?|tech|systems?|crm|fee|optional|required|keep my)\b/i.test(q))focus.push('Do not promise recruits they can use any subset of systems or waive fees. Explain that ACE can complement an established referral workflow, but confirm the actual current ADT Arizona required systems, CRM and fee terms with a broker before committing.');
 if(/\b(?:cash|saved|savings|reserve|seller credit|cash to close)\b/i.test(q)&&/\b(?:payment|monthly|keep|budget|down payment|credit)\b/i.test(topic))focus.push('For a buyer with limited savings, separate down payment, closing costs/prepaids and emergency reserves from all-in housing payment. Possible seller closing-cost credits can preserve cash, if permitted and negotiated; ordinary credit does not lower payment directly. A seller-funded discount point or temporary buydown is a distinct option; lender confirms actual limits and terms. No contact request or approval assumptions.');
 if(/\b(?:instant buyer|fast buyer|cash offer|guarantee|offerpad)\b/i.test(topic)&&/\b(?:fees|net|compare|guarantee|repair|close)\b/i.test(q))focus.push('Compare written net proceeds including all fees, repairs/condition deductions, credits, contingencies, closing timeline and exit/cancellation provisions. Convenience and certainty can be worth a lower net but no guarantee; do not assume the open-market price.');
 if(/\b(?:experienced agent|widget|portal|referral)\b/i.test(topic)&&/\b(?:question|help|buyer|clients?)\b/i.test(q))focus.push('Give one tangible broker-judgment example rather than claiming predictive neighborhood/seasonal data, e.g. ask whether a seller credit preserves closing cash versus a seller-funded rate buydown lowering payments, or what a one-showing buyer agreement covers. ACE helps prepare consumers, not replace agents.');
 if(hypotheticalBuyerAdvice(q))focus.push('This is a hypothetical broker-advice question, not a direct search request. Answer how to help the buyer prepare without pressuring timing. Do not offer to display homes unless explicitly requested.');
 if(/\b(?:walk away with|take home|net proceeds|whole number|net amount)\b/i.test(q))focus.push('Sale price is not net proceeds. Subtract actual mortgage payoff, negotiated compensation and seller closing costs/concessions; amounts vary. Never estimate deductions as a generic percentage if mortgage payoff is unknown.');
 if(/\b(?:referrals?|brokerage)\b/i.test(topic)&&/\b(?:clients?|changes|what would i get|tools|benefits)\b/i.test(q))focus.push('For an established referral agent, name concrete consumer-facing ACE benefits: no-registration home search and education, preliminary home value, and voluntary contact or showing/CMA request when supported. These complement the agent’s relationships and expertise; avoid unsupported brokerage performance or promises.');
 if(/\b(?:buyers?|showings?|feedback)\b/i.test(topic)&&/\b(?:move.in ready|floors?|price or|presentation|repair|condition)\b/i.test(q))focus.push('Use the three Ps: promotion, presentation and price. Actual showings are evidence the promotion is reaching buyers, not proof it is perfect; weigh recurring condition feedback, current like-for-like alternatives, cost of modest fixes, a credit or pricing review. No automatic renovation.');
 if(/\b(?:six months|6 months|months away|planning stage|not ready yet)\b/i.test(q)&&/\b(?:why|wait|talk|plan|ready|start)\b/i.test(q)&&!/(?:buy(?:ing)?|sell(?:ing)?|list(?:ing)?|home value)/i.test(q)&&!['buyer','seller','both'].includes(prior.goal))focus.push('They have stated a timeline but not whether they are buying or selling. Do not assume they are a buyer. Briefly explain planning is useful for either purpose, then ask if they are thinking of buying or selling. For a known seller, offer no-obligation prep and prioritize repairs by likely benefit/cost.');
 if(/\b(?:agent|realtor)\b/i.test(topic)&&/\b(?:disappear|disappeared|communication|weekly|personally|updates?|hear from|available|response|contact)\b/i.test(q))focus.push('Mike describes the intended ADT seller service as a weekly report (views, showings, status, market changes) and direct agent contact. It is fair to describe that standard, but do not invent an urgent escalation channel or guaranteed response window. Suggest confirming their assigned agent’s actual contact and response arrangements; ACE can answer general questions but is not a substitute for the agent.');
 if(/\b(?:another agent|other agent|higher price|price promise|quick sale|lowball)\b/i.test(topic)&&/\b(?:price|range|value|evidence|higher|lower)\b/i.test(q))focus.push('Do not imply the other agent has an improper motive. A higher price may be supportable or not. Compare recent like-for-like closed sales, present competing listings, verified condition and market feedback; be willing to revise up or down when evidence changes.');
 if(/\b(?:cma|comparables?|comps|estimate|valuation)\b/i.test(topic)&&/\b(?:visit|see (?:the|my|your) (?:house|home|property)|in person|sight.unseen|physically|inspection)\b/i.test(q))focus.push('Explain what an in-person visit by an ADT human agent can verify (condition, upgrades, roof, flooring, pool and other differences) compared with an online estimate. Never say ACE physically visits. A higher estimate can be supported by evidence; do not claim a true or guaranteed number.');
 if(/\b(?:listing alerts?|listings|saved search|drip campaign)\b/i.test(topic)&&/\b(?:send|email|alerts?|call|text|contact|chase|marketing|stop|unsubscribe)\b/i.test(q))focus.push('Listing-alert/contact objection: Respect their requested channel and separate broader marketing. ACE can show homes in this chat without registration. Recurring emailed listing alerts and CRM controls are not verified in this version, so do not offer to create or send an alert or promise suppression; an agent can help set up the requested preference only if the visitor opts in. Do not ask for contact details or make another sales pitch.');
 if(/\b(?:fsbo|sell (?:it|my (?:house|home)) myself|selling (?:myself|solo|yourself)|commission|selling solo|go(?:ing)? solo)\b/i.test(topic)&&/\b(?:net proceeds|commission|compare|worth|why|pay|risk|workload|solo|exposure)\b/i.test(q))focus.push('Answer FSBO cost and value concretely NOW. Discuss comparing likely sale price less negotiated broker fees, prep/marketing and closing costs, alongside time, exposure, negotiation and transaction risk; no promise of more net or a report that cannot be produced. Some capable sellers may do better solo; say so directly. Explain MLS/syndication and feedback/competition as an agent service, not a sales pitch or another generic offer.');
 if(/\b(?:buy|purchase|new place|next home)\b/i.test(q)&&/\b(?:sell|selling|sale|current place|current home)\b/i.test(q)&&!/\b(?:equity|proceeds|bridge|contingency|first|before|after|already (?:sold|listed))\b/i.test(q))focus.push('Combined move: acknowledge both buying and selling. First ask whether they need equity/sale proceeds from the existing home before buying, not a generic city or home-preference question. If they already know, discuss appropriate sequencing and lender-confirmed bridge or contingency options; no approval assumptions.');
 if((prior.pending==='cma'||/\b(?:cma|market analysis)\b/i.test(recent))&&/\b(?:send|email|prepare|request|make)\b.{0,30}\b(?:me|one|it|that|cma|analysis|report)\b/i.test(q)&&!/\b(?:no|not|don.t|do not|never mind|cancel)\b/i.test(q))focus.push('EXPLICIT CMA REQUEST: They asked to receive/prepare a CMA. Choose action cma to start the local tool, not answer, and do not claim delivery or require a human visit first. No actual report is sent by the model.');
 if(/\b(?:no email|don.t email|do not email|no calls|no contact|not ready)\b/i.test(q)&&/\b(?:process|what happens|how|why|explain|tell me|just want to know)\b/i.test(q))focus.push('They refused contact/report delivery but asked a new educational question. Answer the requested process fully, without another report offer or contact ask.');
 if(/\b(?:rates?|interest|mortgage|payments?|closing costs?|points|buy[ -]?down|concessions?)\b/i.test(q)){
  if(/\b(?:existing|current) (?:mortgage|loan)|already own|refinanc|servicer\b/i.test(q))focus.push('CURRENT mortgage: refinancing or servicer options, NOT seller concessions.');
  else if(/\b(?:buy|purchase|afford|offer|seller|homeownership)\w*\b/i.test(topic))focus.push('PURCHASE negotiation: Lead with asking the seller in the offer to fund eligible discount points or a rate buydown, or negotiate a lower price. Regular seller closing credits reduce cash at closing, NOT monthly payment directly; say NO to that specific misconception. A temporary buydown is a subsidy to initial payments, NOT a permanent note-rate reduction; it ends and the payment steps up to the full scheduled amount at the original note rate. Compare actual quotes, cash to close, payment and cost over ownership horizon. Do NOT give generic credit-score, bigger down payment, or alternate loan advice unless asked; do not guarantee concessions or say an option is best without comparing actual terms. Distinguish a permanent reduction in note rate from a temporary subsidy to payments, not a temporary note-rate reduction. Answer the negotiation directly, not a calculator intake.');
  if(/\b(?:today|current|latest|right now)\b/i.test(q)&&/\brates?\b/i.test(q)&&!/\b(?:lower|negotiat|afford|buydown|high)\w*\b/i.test(q))focus.push('They want rate information. Choose rates for a verified public benchmark only, not a personalized quote. The adapter handles dates, data and source; do not invent numbers.');
 }
 if(/\b(?:cma|comps|comparabl\w*|market analysis|estimate)\b/i.test(topic)&&/\b(?:trust|lower|higher|more|looked|seen|review|another agent|why|different|wrong)\b/i.test(topic))focus.push('CMA objection: A higher number alone is not evidence. Tell them to ask their current agent WHY those particular comparable sales were selected versus alternatives; compare same subdivision/model/story, recent closed dates, size, condition, upgrades, pool, lot. A sight-unseen CMA is a starting range, not a guarantee. If they haven’t reviewed the comps, recommend that review. If no actual CMA has been prepared during this conversation, do not claim you have comparable sales to compare or a finished report; talk about comparing the available reports. No offer to request a new CMA unless the customer explicitly asks. If they are not ready to speak to an agent, simply answer and honor that boundary.');
 if(/\b(?:just curious|just wondering|not ready|don.t want|rather not|no thanks|no follow.up|no contact)\b/i.test(q))focus.push('The visitor is setting a boundary or correcting a prior question. Respect it. Answer any new specific question without another pitch; no unnecessary follow-up or form.');
 return [BASE,'Approved search cities for tool use only: '+globalThis.ACE_IDX_LINK_V54.cities.join(', ')+'. Ask what city they have in mind; do not recite this menu. Be honest if a requested area or filter is not supported, never quietly substitute.','Relevant ADT real-estate judgment (apply the relevant rules, do not recite): '+selected.join('\n'),SOCIAL_GUIDANCE,'HIGHEST-PRIORITY GUIDANCE FOR THIS TURN (answer this before generic advice): '+focus.join('\n')].join('\n\n');
}
function cleanPlan(raw,prior){
 let p;
 try{p=JSON.parse(raw);}catch{throw Error('Invalid structured dialogue');}
 if(!p||typeof p.reply!=='string'||!p.reply.trim())throw Error('Invalid structured dialogue');
 if(!actions.has(p.action))throw Error('Invalid action');
 if(!goals.has(p.goal))p.goal=prior.goal||'general';
 if(!stateActions.has(p.pending))p.pending='none';
 const reply=p.reply.trim().slice(0,1000);
 // Model can never announce a side effect that has not happened.
 if(/\b(?:I|we)(?:['’]ve| have)?\s+(?:already\s+)?(?:emailed|sent|submitted|booked|scheduled|confirmed|created (?:a|your) lead)\b/i.test(reply))throw Error('Unverified action claim');
 return {reply,action:p.action,goal:p.goal,pending:p.pending};
}
// Owner-only wording normalization: a bedroom/bath minimum is a count,
// not a dollar price limit. Leave the public parser and engine untouched.
function minimumFeatureText(text){
 return String(text||'').replace(/\b(?:make|set)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(bedrooms?|beds?|bathrooms?|baths?)\s+(?:as\s+)?(?:the\s+)?minimum\b/gi,'make it at least $1 $2').replace(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(bedrooms?|beds?|bathrooms?|baths?)\s+(?:as\s+)?(?:the\s+)?minimum\b/gi,'at least $1 $2');
}
function hypotheticalBuyerAdvice(t){return /\b(?:a buyer|the buyer|my buyer|a client|my client)\b/i.test(t)&&/\b(?:how would you (?:handle|help|advise)|what would you (?:do|tell|recommend|say))\b/i.test(t)&&!/\b(?:show me|find me|pull up|list the|give me listings)\b/i.test(t);}
export function unifiedInput(body){
 const d=sanitize(body,20,550);
 d.prompt=minimumFeatureText(d.prompt);
 const incoming=body?.conversationState&&typeof body.conversationState==='object'?body.conversationState:{};
 const goal=goals.has(incoming.goal)?incoming.goal:'general';
 const pending=stateActions.has(incoming.pending)?incoming.pending:'none';
 // Use the sanitized history, never remap from raw request data.
 const history=d.history;
 const idx=globalThis.ACE_IDX_LINK_V54;
 const previous=history.at(-1)?.role==='assistant'?history.at(-1).content:'';
 const activeBuyerSearch=(incoming.searchPrepared===true||/Previously prepared live IDX search/i.test(d.context||''))&&['buyer','both'].includes(goal)&&d.profile?.preferences?.city;
 const scoped=idx.buyerCriteriaText(d.prompt),whole=scoped===d.prompt.trim();
 let buyerText=scoped;
 if(activeBuyerSearch&&buyerText)buyerText=idx.ownerRefinementText(buyerText,d.profile?.preferences||{});
 if(buyerText)buyerText=idx.ownerSearchPriceText(buyerText,d.profile?.preferences||{},previous);
 if(whole)d.prompt=buyerText;
 const normalized=idx.contextualPriceText(buyerText,d.profile?.preferences||{},previous);
 const ownerPoolAction=activeBuyerSearch&&buyerText&&!idx.educationQuestion(d.prompt)?idx.ownerPoolIntent(buyerText):'';
 const ownerRefinementIssue=activeBuyerSearch&&buyerText?idx.ownerRefinementIssue(normalized,d.profile?.preferences||{}):'';
 if(buyerText&&!ownerRefinementIssue&&ownerPoolAction!=='community'&&!hypotheticalBuyerAdvice(d.prompt)&&!idx.educationQuestion(d.prompt)&&!idx.financeQuestion(d.prompt)&&(!idx.paused(d.prompt)||ownerPoolAction==='remove')&&!idx.explainUnsupported(normalized)){
  d.profile.preferences=idx.mergeCriteria(d.profile.preferences||{},normalized,idx.extract(normalized));
  if(ownerPoolAction==='remove')delete d.profile.preferences.pool;else if(ownerPoolAction==='exclude')d.profile.preferences.pool='none';
 }
 return {...d,history,ownerPoolAction,ownerRefinementIssue,voiceActive:body?.voiceActive===true,conversationState:{goal,pending,searchPrepared:incoming.searchPrepared===true}};
}
// One bounded gateway invocation, no other provider, API or external tool.
export function boundedUnifiedGateway(base=fetch){
 let calls=0;
 return async (input,init)=>{
  if(++calls>1||String(input)!=='https://ai-gateway.vercel.sh/v1/chat/completions'||init?.method!=='POST')throw Error('Unexpected model call');
  const p=JSON.parse(String(init.body||'{}'));
  if(p.model!=='openai/gpt-4.1-mini'||p.max_tokens!==350||JSON.stringify(p).length>60000)throw Error('Test model budget rejected');
  return base(input,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8500)});
 };
}
// Final contract-education guard applies to every returned answer, including
// early deterministic answers and model-generated follow-ups.
export const CONTRACT_REMINDER='This is general information; confirm your signed terms with a licensed real estate agent or broker.';

const BBA_SUBJECT=/\b(?:buyer[- ]broker(?: (?:representation|employment))? agreements?|buyer(?:'s)? (?:representation )?agreements?|buyer representation agreements?|bba)\b/i;
function agreementBasics(data){
 const text=String(data.prompt||'').trim().replace(/[’‘]/g,"'");
 const t=text.replace(/^(?:(?:oh|uh|um|yeah|yes|okay|ok|well|actually|so|right)[,.!? ]+)+/i,'');
 const last=(data.history||[]).at(-1);
 const priorBba=last?.role==='assistant'&&BBA_SUBJECT.test(last.content||'');
 const named=BBA_SUBJECT.test(t);
 if(!named&&!priorBba)return '';
 // Contract-specific or out-of-state questions require individual context, not a generic overview.
 if(/\b(?:already signed|signed (?:a|an|my|with)|cancel|terminate|break|exit|enforce|lawsuit|fee|pay|owe|commission|compensation|outside arizona|in (?:texas|california|florida|new york)|seller agreement|listing agreement)\b/i.test(t))return '';
 const single=/\b(?:one|single|a) (?:day|home|house|property|showing|tour)\b/i.test(t);
 const duration=/\b(?:how long|duration|length|term|how many days|minimum (?:term|time)|maximum (?:term|time))\b/i.test(t);
 if((named||priorBba)&&single&&/\b(?:can|could|may|just|only|limit|do|make|sign|for|want)\b/i.test(t)){
  return 'Yes. You and your broker can limit the buyer-broker agreement to a particular address or a specific day or time window. A broader, longer commitment is not required. Agree on the services, duration and compensation in writing.';
 }
 if((named||priorBba)&&duration){
  return 'A buyer-broker agreement can be as short as one house or one day. There’s no universal minimum duration: agree with the broker on the specific property or period, services and compensation in writing. A longer agreement is an option, not a requirement.';
 }
 if(priorBba&&/^(?:(?:please|can you|could you) )?(?:explain (?:it|that)(?: to me)?|tell me (?:more|how (?:it|that) works)|how does (?:it|that) work)[.!? ]*$/i.test(t)){
  return 'For example, a limited buyer-broker agreement could name the one home you want to tour or the day you’re touring. It spells out the services, compensation and when the agreement ends. It can be non-exclusive if you and the broker agree. If you decide to tour other homes, discuss expanding or signing a new agreement, and review any obligations that survive expiration.';
 }
 if(named&&/\b(?:don.t understand|do not understand|don.t get|do not get|not sure what|confused (?:about|by)|what (?:is|are)|explain|tell me about|help me understand|want to (?:know|learn) about)\b/i.test(t)){
  return 'A buyer-broker agreement is a written agreement describing the services a real estate broker will provide to you as a buyer, the duration and compensation. It does not have to be exclusive. You can negotiate the terms, including limiting it to one property or one day. You don’t need one just to browse online or attend an open house independently.';
 }
 return '';
}
function contractTopic(t){
 const s=String(t||'');
 if(BBA_SUBJECT.test(s))return 'buyer-agreement';
 if(/\b(?:spds|spuds|spsd|seller disclosure)\b/i.test(s))return 'disclosure';
 if(/\b(?:binsr|inspection period|repair notice|inspection contingency)\b/i.test(s))return 'inspection';
 if(/\bearnest money\b/i.test(s))return 'earnest-money';
 if(/\b(?:appraisal waiver|appraisal contingency|low appraisal)\b/i.test(s))return 'appraisal';
 if(/\b(?:escrow|closing deadline)\b/i.test(s))return 'closing';
 return '';
}
function recentContractReminder(data,reply){
 const hist=data.history||[],last=hist.at(-1);
 const topic=contractTopic(data.prompt)||contractTopic(reply)||contractTopic(last?.role==='assistant'?last.content:'');
 if(!topic||!last||last.role!=='assistant')return false;
 // A new personal contract problem deserves its own advice and reminder.
 if(/\b(?:already signed|my signed|our signed|cancel|terminate|enforce|sue|lawsuit|breach|deadline expired)\b/i.test(data.prompt||''))return false;
 if(contractTopic(last.content)&&contractTopic(last.content)!==topic)return false;
 if(contractTopic(last.content)!==topic&&contractTopic(data.prompt)!==topic)return false;
 for(const h of hist.slice(-8).reverse()){
  if(h.role!=='assistant')continue;
  const prior=contractTopic(h.content);
  if(prior&&prior!==topic)break;
  if(prior===topic&&h.content.includes(CONTRACT_REMINDER))return true;
 }
 return false;
}

export function contractReminder(data,plan){
 if(plan.action!=='answer')return plan;
 const q=String(data.prompt||''),reply=String(plan.reply||'');
 const contract=/\b(?:contract|agreement|spds|spuds|spsd|binsr|seller disclosure|earnest money|contingenc(?:y|ies)|inspection period|escrow|appraisal waiver|repair notice|cure notice|notice of cancellation|closing deadline|buyer broker)\b/i;
 const advice=/\b(?:what|how|when|why|can|could|should|must|do i|does|will|need|have to|tell me|explain)\b/i;
 const meaningful=spdsDeadlineQuestion(data)||formEducation(data)||contract.test(q)&&advice.test(q)||contract.test(reply)&&/\b(?:sign|signed|require[ds]?|must|deadline|days|deliver|contingenc|obligation|cancel|terminate|rights|verify|check|confirm)\w*\b/i.test(reply)&&advice.test(q);
 if(!meaningful&&!reply.includes(CONTRACT_REMINDER))return plan;
 if(recentContractReminder(data,reply)){const stripped=reply.split(CONTRACT_REMINDER).join('').trim();return stripped?{...plan,reply:stripped}:plan;}
 if(reply.includes(CONTRACT_REMINDER))return plan;
 return {...plan,reply:reply+' '+CONTRACT_REMINDER};
}
// Journey invitations are educational/optional, not an action. The adapter
// remains responsible for the next explicit request and all contact consent.
export function journeyInvitation(data,plan){
 const prior=data.conversationState||{},q=String(data.prompt||''),context=String(data.context||''),history=data.history||[],reply=String(plan.reply||'');
 if(!['answer','rates'].includes(plan.action)||plan.pending!=='none'||!reply||prior.pending&&prior.pending!=='none')return plan;
 // A useful answer sometimes ends in a generic optional question from the
 // model. Prefer the journey invitation, but never strip a clarification
 // that is necessary to answer the question or replace an unanswered turn.
 const trailing=reply.match(/^(.*[.!])\s+([^?]+\?)$/is);
 const optional=trailing&&trailing[1].trim().length>=65&&/^(?:would you|do you|have you|are you|did you|is there anything|can i help|what other|which lender)\b/i.test(trailing[2].trim())&&!/^(?:do you mean|are you asking|are you referring|did you mean|would you clarify|do you know the (?:price|rate|term)|are you buying or selling)\b/i.test(trailing[2].trim());
 const answered=optional?trailing[1].trim():reply;
 if(/\?/.test(answered))return plan;
 const boundary=/\b(?:just (?:curious|wondering|browsing|gathering information|asking)|not ready|not interested|no thanks|no thank you|no (?:agent|contact|follow.up)|don.t want|do not want|rather not|hold off|never mind|already (?:working|represented)|my (?:current|listing) agent|already listed|refinanc\w*|servicer)\b/i;
 if(boundary.test(q)||hypotheticalBuyerAdvice(q)||formEducation(data))return plan;
 if(!/\b(?:how|what|why|when|can|could|would|should|do|does|is|are|tell me|explain|wondering)\b/i.test(q)&&!/[?]$/.test(q))return plan;
 const lastOffers=history.slice(-8).filter(x=>x.role==='assistant').map(x=>x.content).join(' ');
 const recentUser=history.slice(-12).filter(x=>x.role==='user').map(x=>String(x.content||''));
 let offer='',pending='none',goal=plan.goal;
 const buyingFinance=/\b(?:mortgage rates?|interest rates?|pre[- ]?approv\w*|down payments?|loan options|mortgage|financ\w*|lender|closing costs?|afford\w*|monthly payments?)\b/i.test(q)&&! /\b(?:sell(?:ing)? (?:my|our)|seller net|payoff|existing mortgage|current loan|current mortgage|list my)\b/i.test(q);
 const sellerIntent=['seller','both'].includes(prior.goal)||plan.goal==='seller'||/Seller stated they are considering selling/i.test(context)||/\b(?:my|our) (?:home|house|property)\b/i.test(q)&&/\b(?:sell|list|pricing|price|worth|value|staging|showings|market analysis|cma)\b/i.test(q);
 if(buyingFinance&&plan.goal!=='seller'&&(prior.goal!=='seller'||/\b(?:buy|purchase)\b/i.test(q))){
  goal=prior.goal==='both'?'both':'buyer';
  if(prior.searchPrepared===true){offer='Would you like to request a showing for one of the homes you find?';pending='showing';}
  else {offer='Would you like to search for homes that fit your plans?';pending='search';}
 }else if(sellerIntent&&/\b(?:pricing|price|worth|value|comparable sales|market analysis|cma)\b/i.test(q)&&!/\b(?:what (?:is|does) (?:a |the )?(?:cma|market analysis)|define|appraisal)\b/i.test(q)){
  goal=prior.goal==='both'?'both':'seller';
  if(/requested test CMA|CMA intake was already saved/i.test(context))return plan;
  if(/RPR estimate was displayed/i.test(context)){offer='Would you like a more accurate agent-reviewed market analysis?';pending='cma';}
  else {offer='Would you like to start with an automated home-value estimate?';pending='valuation';}
 }else if(sellerIntent&&/\b(?:staging|prepar\w*|showings?|photograph\w*|marketing|list(?:ing)? appointment|listing consultation|listing process|selling process|ready to list|put (?:it|my home) on the market)\b/i.test(q)&&!/\b(?:under contract|accepted offer|escrow|closing deadline|inspection period)\b/i.test(q)){
  goal=prior.goal==='both'?'both':'seller';offer='Would you like to connect with an agent about a listing consultation?';pending='human';
 }
 // Representation and refusals are journey-specific, never transferred
 // merely because the user asks about the other side. For ambiguous prior
 // refusals, remain conservative. Reopening an independent journey requires
 // explicit positive evidence expressed by the visitor, not a model label.
 const sellerOffer=['human','valuation','cma'].includes(pending);
 const pivotSeller=/\b(?:i|we)(?:'m|'re| am| are)?\s+(?:looking to|thinking (?:about|of)|considering|planning to|want to|need to|ready to|would like to)\s+(?:sell|selling|list|listing)\b/i;
 const pivotBuyer=/\b(?:i|we)(?:'m|'re| am| are)?\s+(?:looking to|thinking (?:about|of)|considering|planning to|want to|need to|ready to|would like to)\s+(?:buy|buying|purchase|purchasing)\b/i;
 const rolePivot=sellerOffer?pivotSeller:pivotBuyer;
 const pivotIndex=recentUser.findLastIndex(t=>rolePivot.test(t.replace(/[’‘]/g,"'"))&&!boundary.test(t));
 const positivePivot=rolePivot.test(q.replace(/[’‘]/g,"'"))||pivotIndex>=0;
 const scopedBuyer=/\b(?:buyer(?:'s)? agent|buyer.broker|buyer search|buyer home search|buying|search(?:ing)? for (?:homes|listings))\b/i;
 const scopedSeller=/\b(?:seller|selling|listing agent|home value|valuation|market analysis|cma|value of my home)\b/i;
 const globalRefusal=/\b(?:no (?:contact|follow.up)|don.t contact|do not contact|never contact|no calls?|no emails?|no texts?)\b/i;
 const activeListing=/\b(?:already listed|currently listed|on the market with|my listing agent|existing listing agent|seller stated they already have an agent|seller has an active listing)\b/i;
 if(sellerOffer){
  if(/Seller explicitly is only curious|Seller declined the CMA|Seller representation is unclear/i.test(context)||activeListing.test(context)||recentUser.some(t=>activeListing.test(t)))return plan;
  if(!positivePivot&&/Buyer stated they already have an agent|Buyer asked to pause home search/i.test(context))return plan;
 }else{
  if(/Buyer stated they already have an agent|Buyer asked to pause home search/i.test(context)||pending==='showing'&&/Buyer representation is unclear/i.test(context))return plan;
  if(!positivePivot&&/Seller explicitly is only curious|Seller declined the CMA/i.test(context))return plan;
 }
 if(recentUser.some((t,i)=>boundary.test(t)&&(globalRefusal.test(t)||!positivePivot||i>=pivotIndex||!(sellerOffer?scopedBuyer.test(t):scopedSeller.test(t)))))return plan;
 if(!offer||context.includes('Visitor declined the optional '+pending+' suggestion')||lastOffers.includes(offer)||/\b(?:would you like|do you want|can I help|feel free to|if you(?:'d| would) like)\b/i.test(answered))return plan;
 return {...plan,reply:answered+' '+offer,pending,goal};
}
function lenderChoiceBoundary(data){
 return /Visitor declined the optional lender suggestion|Buyer chooses their own lender|Buyer declined lender introductions/i.test(String(data.context||''));
}
function lenderChoiceReply(data,plan){
 if(!lenderChoiceBoundary(data))return plan;
 const q=String(data.prompt||'');
 const request=/\b(?:connect|introduce|refer|put) (?:me|us)\b.{0,60}\b(?:lender|loan officer|loan expert)\b/i.test(q)&&! /\b(?:no|not|never|don't|do not|rather not|whether|what if)\b/i.test(q);
 if(request)return plan;
 const offer=/\b(?:would you like|do you want|can i|may i|shall i|should i|i can|we can|i could|we could|let me|if you(?:'d| would) like)\b[^.!?;]{0,100}\b(?:connect|introduce|refer|arrange|put you in touch|recommend)\w*\b[^.!?;]{0,75}\b(?:loan officer|lender|loan expert)\b|\b(?:would you like|do you want)\b[^.!?;]{0,70}\b(?:loan.officer|lender|loan.expert) (?:introduction|referral)|\b(?:would you like|do you want)\b[^.!?;]{0,60}\b(?:talk|speak) (?:to|with) (?:one of our|our) (?:lenders?|loan officers?|loan experts?)\b/i;
 const body=String(plan.reply||'');
 if(!offer.test(body))return plan;
 const rest=body.split(/(?<=[.!?])\s+/).filter(s=>!offer.test(s)).join(' ').trim();
 return {...plan,reply:rest||'You can work with your own lender and keep exploring real estate questions here.',...(plan.action==='human'?{action:'answer',pending:'none',cards:[]}:{})};
}
export async function unifiedConverse(token,data,fetcher=fetch){
 data=safeModelInput(data);if(data.privatePrompt)return {reply:PRIVATE_MODEL_REPLY,action:'answer',goal:data.conversationState?.goal||'general',pending:'none',cards:[]};
 const rateIntent=mortgageRateIntent(data.prompt,data.history);
 if(rateIntent){const b=rateIntent==='public'?data.publicBenchmark:null;return {reply:(b?publishedBenchmarkReply(b,data.prompt):NO_RATE_QUOTE)+(data.publicBenchmarkOffer?' Every situation is different, so I recommend speaking with a licensed loan expert. Would you like us to connect you with a loan officer?':' Every situation is different; a licensed loan expert can explain your options.'),action:'answer',goal:data.conversationState?.goal||'buyer',pending:'none',cards:[],...(b?{source:{label:'Freddie Mac PMMS · '+b.date,url:PMMS_SOURCE},publishedBenchmark:b}:{})};}
 const prior=data.conversationState||{},idx=globalThis.ACE_IDX_LINK_V54;
 const lenderBrowse=idx.lenderBrowseSplit(data.prompt);if(lenderBrowse)data={...data,prompt:lenderBrowse.followup,context:(data.context||'')+' Buyer declined lender introductions.'};
 const featureBrowse=idx.featureBrowse(data.prompt);if(featureBrowse){const card=idxSearchDecision(data);if(card?.type==='idx-link')return {reply:'I’ll show the homes matching your search alongside our conversation.',action:'search',goal:'buyer',pending:'none',cards:[card]};if(card?.type==='idx-clarify')return {reply:card.reply,action:'answer',goal:'buyer',pending:'none',cards:[]};}
 const rental=idx.rentalSearchIssue(data.prompt);if(rental&&!idx.educationQuestion(data.prompt))return {reply:rental,action:'answer',goal:prior.goal||'buyer',pending:'none',cards:[]};
 const last=data.history?.at(-1),previous=last?.role==='assistant'?last.content:'';
 const choice=String(data.prompt||'').trim().replace(/[’‘]/g,"'").replace(/^(?:(?:yeah|yes|yep|well|uh|um|actually|okay|ok|for now)[,. ]+)*/i,'').replace(/[.!?, ]+$/,'');
 const sellerValueChoice=/^(?:(?:just|only) (?:the )?(?:value|valuation|estimate)|(?:the )?(?:value|valuation|estimate) first|(?:i(?:'m| am)?|we(?:'re| are)?)?\s*(?:(?:just|only)\s+)?(?:trying|looking|want|would like|need)\s+to\s+(?:(?:find(?: out)?|know|see|understand|get)\s+(?:(?:the|its)\s+)?(?:value|valuation|estimate)|(?:find(?: out)?|know|see|understand)\s+(?:how much|what)\s+(?:it|the (?:house|home|property))(?:'s| is| would be)\s+worth)(?:\s+(?:first|for now|right now))?)$/i.test(choice);
 if(sellerValueChoice&&['seller','both'].includes(prior.goal)&&/\b(?:timeline|selling process)\b.{0,120}\b(?:value|valuation|estimate)\b/i.test(previous))return {reply:'Sure. What’s the property address?',action:'valuation',goal:prior.goal,pending:'none',cards:[]};

 // Explicit acceptance of a recent journey invitation may open a read-only
 // search or a local intake; it never submits a request or discloses data.
 if(idx.searchOfferAcceptance(data.prompt)){
  if(prior.pending==='search'&&previous.includes('Would you like to search for homes that fit your plans?')){
   const r=idx.link(data.profile?.preferences||{});
   if(r.error)return {reply:'What city or area are you interested in?',action:'answer',goal:'buyer',pending:'none',cards:[]};
   return {reply:'I’ll show the homes matching your search alongside our conversation.',action:'search',goal:prior.goal==='both'?'both':'buyer',pending:'none',cards:[{type:'idx-link',criteria:r.criteria}]};
  }
  if(prior.pending==='showing'&&previous.includes('Would you like to request a showing for one of the homes you find?'))return {reply:'Which property would you like to see? Select a home from your search results, then you can request a showing. Nothing is confirmed yet.',action:'answer',goal:'buyer',pending:'none',cards:[]};
  if(prior.pending==='valuation'&&previous.includes('Would you like to start with an automated home-value estimate?'))return {reply:'Sure. What’s the property address?',action:'valuation',goal:'seller',pending:'none',cards:[]};
  if(prior.pending==='cma'&&previous.includes('Would you like a more accurate agent-reviewed market analysis?'))return {reply:'I can get the market analysis request started. Nothing has been sent yet.',action:'cma',goal:'seller',pending:'none',cards:[]};
  if(prior.pending==='human'&&previous.includes('Would you like to connect with an agent about a listing consultation?'))return {reply:'You can use the contact option to request a listing consultation with an ADT agent. Nothing has been sent or booked.',action:'human',goal:'seller',pending:'none',cards:[]};
 }
 const taught=day5EducationReply(data);if(taught)return contractReminder(data,{reply:taught,action:'answer',goal:/\b(?:i(?:'m|’m| am)|we(?:'re|’re| are)) (?:thinking about|considering|planning to) sell(?:ing)?\b/i.test(data.prompt)?'seller':prior.goal,pending:'none',cards:[]});
 const basicAgreement=agreementBasics(data);if(basicAgreement)return contractReminder(data,{reply:basicAgreement+' '+CONTRACT_REMINDER,action:'answer',goal:prior.goal||'general',pending:'none',cards:[]});
 const plan=await unifiedConverseInner(token,data,fetcher);
 const safeReply=noInventedRateReply(plan.reply,data.prompt);
 if(safeReply!==plan.reply)return {...plan,reply:safeReply,action:'answer',pending:'none',cards:[],source:undefined};
 return contractReminder(data,lenderChoiceReply(data,journeyInvitation(data,plan)));
}
async function unifiedConverseInner(token,data,fetcher=fetch){
 const prior=data.conversationState||{goal:'general',pending:'none',searchPrepared:false};
 // A common financing-first entry deserves a useful answer before the next
 // optional step, without a second round of lender discovery questions.
 const faq=String(data.prompt||'').trim().replace(/[’‘]/g,"'");
 if(/^(?:(?:well|yeah|okay|ok|um|uh)[,. ]+)*(?:how (?:do|can|would|should) (?:i|we) (?:get|become|go about getting) pre[- ]?approved(?: for (?:a |the )?(?:mortgage|home loan))?|what (?:does (?:mortgage )?pre[- ]?approval mean|is (?:mortgage )?pre[- ]?approval))[?!. ]*$/i.test(faq))return {reply:'A lender reviews your income, debts, credit and available funds to determine what you may qualify for. Preapproval is not final loan approval, and the lender can explain the documents they need.',action:'answer',goal:prior.goal==='both'?'both':'buyer',pending:'none',cards:[]};
 if(spdsDeadlineQuestion(data))return {reply:SPDS_DEADLINE_REPLY,action:'answer',goal:prior.goal,pending:'none',cards:[]};
 // Legal fact: for a direct agreement-requirement question, use the verified
 // education answer rather than letting a model weaken 'required' into
 // 'typically needed' after an unrelated conversation.
 const agreementFact=globalThis.ACE_DAY3_PLAYBOOK.buyerAgreementRequirementReply(data.prompt);
 if(agreementFact)return {reply:agreementFact,action:'answer',goal:prior.goal,pending:'none',cards:[]};
 // Discovery has a reliable goal and known city/budget slots. A model may
 // phrase more complex questions, but cannot change these unambiguous turns
 // into selling, valuation or repeated offers. No gateway call is needed.
 const opening=String(data.prompt||'').trim().replace(/[’‘]/g,"'").replace(/^(?:(?:uh|um|well|yeah|yes|okay|ok)[,. ]+)+/i,'');
 const known=data.profile?.preferences||{},idx=globalThis.ACE_IDX_LINK_V54;
 const bareBuyer=/^(?:(?:i|we) (?:need|want|hope|would like|plan|have) to (?:buy|purchase|find)|(?:i(?:'m| am)|we(?:'re| are)) (?:thinking (?:about|of) buying|considering buying|looking (?:to buy|for)|ready to buy|planning to buy)) (?:a |an |our |my |the )?(?:new )?(?:home|house|property)[.! ]*$/i.test(opening);
 if(bareBuyer&&!prior.searchPrepared&&!known.city)return {reply:'Great. What city or area are you interested in?',action:'answer',goal:'buyer',pending:'none',cards:[]};
 const parsedCity=idx.extract(opening).city;
 if(!prior.searchPrepared&&['buyer','both'].includes(prior.goal)&&parsedCity&&Object.keys(idx.extract(opening)).every(k=>k==='city')){
   let remaining=opening;
   for(const city of parsedCity.split(','))remaining=remaining.replace(new RegExp('\\b'+city+'\\b','ig'),' ');
   remaining=remaining.replace(/\b(?:the|in|around|area|and|or|both|either|near|plus|as well as)\b/gi,'').replace(/[\s,&/–—.!-]/g,'');
   if(!remaining){
     const ready=known.min>=50000||known.max>=50000;
     return {reply:ready?'Would you like me to show you matching homes now?':'Great! What price range are you comfortable with, and what features would you like?',action:'answer',goal:'buyer',pending:ready?'search':'none',cards:[]};
   }
 }
 if(buyerPreferenceDiscovery(data))return {reply:'I have your preferences. Would you like me to show you matching homes now?',action:'answer',goal:'buyer',pending:'search',cards:[]};
 const response=await fetcher('https://ai-gateway.vercel.sh/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-4.1-mini',temperature:0.15,max_tokens:350,response_format:{type:'json_schema',json_schema:{name:'ace_dialogue',strict:true,schema:{type:'object',additionalProperties:false,required:['reply','action','goal','pending'],properties:{reply:{type:'string'},action:{type:'string',enum:[...actions]},goal:{type:'string',enum:[...goals]},pending:{type:'string',enum:[...stateActions]}}}}},messages:[{role:'system',content:judgment(data)},...(data.history||[]),{role:'user',content:JSON.stringify({latest:data.prompt,knownPublicContext:data.context||'',searchPreferences:data.profile?.preferences||{},previousGoal:prior.goal,previousOffer:prior.pending,searchAlreadyDisplayed:prior.searchPrepared===true})}]}),signal:AbortSignal.timeout(8500)});
 if(!response.ok)throw Error('Model unavailable '+response.status);
 const j=await response.json(),plan=cleanPlan(j.choices?.[0]?.message?.content||'',prior);
 const current=String(data.prompt||'');
 if(/\b(?:family.friendly|great for families|safe neighborhood|good for families)\b/i.test(plan.reply)&&/\b(?:buy|buying|looking for|find a home|looking to)\b/i.test(current)&&!/[?]/.test(current)&&!globalThis.ACE_IDX_LINK_V54.financeQuestion(current)&&plan.action==='answer'){const prefs=data.profile?.preferences||{};if(prefs.city&&prefs.max===undefined&&prefs.min===undefined)plan.reply='What price range and home features are you considering?';}
 // The owner explicitly changed a displayed pool requirement. Preserve the
 // canonical criteria and distinguish broadening from an unsupported exclusion.
 if(data.ownerRefinementIssue&&!globalThis.ACE_IDX_LINK_V54.educationQuestion(current))return {...plan,reply:data.ownerRefinementIssue,action:'answer',goal:prior.goal,pending:'none',cards:[]};
 if(data.ownerPoolAction==='community')return {...plan,reply:'The live search currently supports private-pool filtering, not community pools. Your existing search stays unchanged. I can remove the pool requirement if you want to include homes regardless of pool type.',action:'answer',goal:prior.goal,pending:'none',cards:[]};
 if(data.ownerPoolAction==='exclude'){const result=globalThis.ACE_IDX_LINK_V54.link({...data.profile.preferences,pool:'none'});if(result.error)return {...plan,reply:result.error,action:'answer',goal:prior.goal,pending:'none',cards:[]};return {...plan,reply:'I’ll show homes without a private pool, keeping your other criteria. Community pools are not filtered.',action:'search',goal:'buyer',pending:'none',cards:[{type:'idx-link',criteria:result.criteria}]};}
 if(data.ownerPoolAction==='remove'){
  const idx=globalThis.ACE_IDX_LINK_V54,unsupported=idx.explainUnsupported(current);if(unsupported)return {...plan,reply:unsupported,action:'answer',goal:prior.goal,pending:'none',cards:[]};
  const f={...data.profile.preferences};delete f.pool;
  const result=idx.link(f);
  if(result.error)return {...plan,reply:result.error,action:'answer',goal:prior.goal,pending:'none',cards:[]};
  return {...plan,reply:'I’ve removed the pool requirement. You’ll see homes with or without a pool, keeping your other search preferences.',action:'search',goal:prior.goal,pending:'none',cards:[{type:'idx-link',criteria:result.criteria}]};
 }

 if(sellerOpening(current)){
  const useful=/\b(?:timeline|timing|when|process|steps|worth|value|price|net proceeds)\b/i.test(plan.reply)&&/\?/.test(plan.reply);
  const needless=/\b(?:know|have|share|tell me|provide|what is|what.s)\b.{0,45}\b(?:location|address|approximate value|where (?:you|it|your home))\b/i.test(plan.reply);
  return {...plan,reply:useful&&!needless&&plan.action==='answer'?plan.reply:SELLER_DISCOVERY,action:'answer',goal:prior.goal==='both'?'both':'seller',pending:'none',cards:[]};
 }
 // Form education does not consent to a search, CMA, showing or private input.
 // Guard a model misclassification and protected-form requests in owner-only mode.
 const formOnly=formEducation(data);
 if(formOnly){
  const relevant=relevantForms(data),named=relevant[0];
  if(formDownloadRequest(current)){
   const name=named?' the '+named.title:' Arizona real estate forms';
   return {...plan,reply:'I can explain'+name+' and how it is used, but I can’t provide a blank protected form or reproduce contract wording. You can review the current public Arizona REALTORS® forms catalog at '+AZ_FORM_SOURCES.index+' or ask your agent for the authorized version.',action:'answer',pending:'none',cards:[]};
  }
  // Source-specific accuracy guards for recent revisions and owner-completed disclosure.
  if(relevant.some(f=>f.id==='eras')&&/\b(?:required|mandatory|sign|withdrawn|november|have to|need to)\b/i.test(current)&&!(/\b(?:not required|no longer required|not mandatory|voluntary|optional)\b/i.test(plan.reply)&&/\b(?:november 25|nov\.? 25|25 november)\b/i.test(plan.reply))){
   plan.reply='The November 2026 ERAS notice and election form is listed, but Arizona REALTORS® reports the ADRE policy SPS 2026.02 was withdrawn on November 25, 2026. It is no longer required under that policy. If you want to participate voluntarily, confirm the current broker and escrow process.';
  }
  if(relevant.some(f=>f.id==='hoa')&&/\b(?:who|fill|complete|page (?:one|1)|first page)\b/i.test(current)&&(!/\b(?:seller|owner)\b/i.test(plan.reply)||/\b(?:seller|owner)\s+or\s+(?:(?:the|their|listing)\s+)*agent\b|\bagent\s+(?:fills?|completes?)\b|\b(?:filled out|completed)\s+by\b.{0,30}\b(?:an?|their|the|listing)\s+agent\b/i.test(plan.reply))){
   plan.reply='The seller or owner completes page one of the November 2026 HOA addendum. Their agent can guide them and help verify the information, but should not complete the seller’s disclosure for them. Confirm actual HOA charges and terms with the HOA and title company.';
  }
  if(relevant.some(f=>f.id==='bba-show')&&relevant.some(f=>f.id==='bba-exclusive')&&/\b(?:difference|compare|versus|vs)\b/i.test(current)&&(!/\b(?:limited|one property|one showing|specific)\b/i.test(plan.reply)||!/\b(?:exclusive|ongoing)\b/i.test(plan.reply)||!/\b(?:negotiab|agreed|negotiate)\w*\b/i.test(plan.reply))){
   plan.reply='The Buyer-Broker Agreement to Show Property can cover limited showing services, while the Buyer-Broker Exclusive Employment Agreement sets broader exclusive representation for an agreed term. Scope, duration and compensation are negotiable. Read the proposed terms before signing; neither option means compensation is guaranteed by the seller.';
  }
  if(plan.action!=='answer'&&/\b(?:I(?:'ll| will| can)|let me|we(?:'ll| will| can))\s+(?:show|display|search|send|email|prepare|create|start|book|schedule|submit|request|connect|calculate)\b|\b(?:give|share|provide|enter|tell me)\b.{0,40}\b(?:address|phone|email|income|bank|account number)\b/i.test(plan.reply))plan.reply=named?named.summary:'The paperwork depends on your transaction stage and signed agreement. I can explain the process without starting any service or asking for contact details.';
  // Keep previous goal for a form follow-up; the prior offer is not consent.
  plan.action='answer';plan.pending='none';
  // Continue through the existing Day 4, representation, BBA and privacy guards.
 }

 // Defensive action boundary for transaction education. A model-selected
 // action is not a user request; no private adapter may open on these turns.
 if(day4Education(data)){
  if(plan.action!=='answer'){
   // Preserve a safe substantive answer even when the classifier chose a
   // wrong tool. Discard action announcements and private-input prompts.
   if(/\b(?:I(?:'ll| will| can)|let me|we(?:'ll| will| can))\s+(?:show|display|search|send|email|prepare|create|start|book|schedule|submit|request|connect|calculate)\b|\b(?:what(?:'s| is)|give|share|provide|enter|tell me)\b.{0,45}\b(?:address|phone|email|income|debt|bank|social security|account number)\b/i.test(plan.reply))plan.reply='You can ask about the transaction without providing contact information or starting a new service. The steps and rights depend on the actual signed documents, notices and deadlines; your agent or escrow officer can confirm the details for your transaction.';
   plan.action='answer';
  }
  plan.pending='none';
  plan.reply=completeDay4Reply(data,plan.reply);
 }
 const recentPublic=(data.history||[]).slice(-4).map(h=>h.content).join(' ');
 // Private financial worksheet supports separate co-borrower inputs and kept
 // local values. The only server response is a UI mode, not financial data.
 const worksheetContext=/\b(?:calculator|worksheet|affordability|income|car payment|debts?)\b/i.test(current+' '+recentPublic);
 const coborrower=/\b(?:partner|spouse|co[ -]?borrower|co[ -]?signer)\b/i.test(current+' '+recentPublic);
 const wantsCombined=/\b(?:didn.t include|did not include|include|add|combine|recalculat\w*|keep (?:my|our) numbers|change what i should do)\b/i.test(current);
 if(!formOnly&&worksheetContext&&coborrower&&wantsCombined&&!/\b(?:don.t add|do not add|not ready|don.t want to calculate)\b/i.test(current))return {...plan,reply:'Yes. The additional borrower’s gross monthly income and monthly debts can change the combined illustration. Open the private worksheet to keep any figures already entered in this browser and add the other borrower’s income and debts separately. Nothing goes to an agent or lender; this is not a loan approval.',action:'affordability',goal:'buyer',pending:'none',worksheetMode:'combined',cards:[]};
 const financialSharing=/\b(?:financial details|budget worksheet|private worksheet|calculator numbers|income|monthly debts?)\b/i.test(current)&&/\b(?:agent|share|send|text|contact|lender)\b/i.test(current)&&/\b(?:don.t want|do not want|would you send|would you share|keep private|who can see|no sharing|don.t share)\b/i.test(current);
 if(financialSharing)return {...plan,reply:'Your private worksheet figures stay in this browser; they aren’t sent to an agent or lender. A request for information about a home is separate from your financial details. You can choose what information you share directly in a voluntary contact request. I haven’t sent anything.',action:'answer',goal:'buyer',pending:'none',cards:[]};

 const coOwnerContext=/\b(?:co[ -]?own\w*|joint owner\w*|both owners|other owner)\b/i.test(current+' '+recentPublic);
 if(coOwnerContext&&/\b(?:list|market|sell|close|closing|sign|promise|agreed|consent|authority)\w*\b/i.test(current))return {...plan,reply:'Do not promise a listing or closing before ownership and signing authority are confirmed. Whether one co-owner may sign a listing, or who must authorize the actual sale, depends on title, the agreement, applicable rules and any valid authorization. Have your broker and title company or an attorney verify the documents and obtain any required signatures before committing. Your dad’s absence alone does not establish authority or prevent every possible step.',action:'answer',goal:'seller',pending:'none',cards:[]};
 const noContactFinance=/\b(?:lender calling|no lender|don.t want (?:a |the )?lender|without (?:a |my )?(?:phone|number)|no (?:phone number|calls|texts))\b/i.test(current+' '+recentPublic)&&/\b(?:math|calculator|payment|affordability|budget|saved|savings)\b/i.test(current+' '+recentPublic);
 if(!formOnly&&noContactFinance&&/\b(?:can i do|can you do|do the math|calculator|without putting|without entering|without giving)\b/i.test(current))return {...plan,reply:'Yes. You can use the local budgeting and payment tools without providing a phone number or asking a lender to contact you. You can choose illustrative amounts, and the calculation is not a loan approval. Consider cash to close and emergency reserves separately from your comfortable monthly payment.',action:'affordability',goal:'buyer',pending:'none',cards:[]};
 if(hypotheticalBuyerAdvice(current)&&(plan.action==='search'||plan.pending==='search'||/would you like to see matching homes/i.test(plan.reply)))return {...plan,reply:'I’d help them get clear on priorities and timing, then explore matching homes at their pace. If they find a combination that is hard to come by, having financing and priorities ready can help them act when they choose, without pressure to move now.',action:'answer',goal:'buyer',pending:'none',cards:[]};
 const zillowShowingContext=/\bzillow\b/i.test(current+' '+recentPublic)&&/\b(?:showing|tour|listing agent|agent|represent)\b/i.test(current+' '+recentPublic);
 if(zillowShowingContext&&/\b(?:who|whom|meeting|listing agent|somebody else|texted|my agent)\b/i.test(current)&&/\b(?:often|usually|typically)\b.{0,65}\b(?:listing agent|represents? the seller|seller.s brokerage)\b/i.test(plan.reply))return {...plan,reply:'You could be connected with the listing agent, a participating buyer agent, or another agent through the portal. Don’t assume which one. Ask for their name and brokerage, whom they represent, and what written agreement they would require before an agent-led tour. A text alone doesn’t make them your agent.',action:'answer',goal:'buyer',pending:'none',cards:[]};
 if(/\b(?:appraisal|appraised)\b/i.test(current+' '+recentPublic)&&/\b(?:waived|waiver)\b/i.test(current)&&/\b(?:walk away|cancel|terminate|back out)\b/i.test(current)&&/\b(?:must proceed|must close|must buy|must pay|cannot walk away)\b/i.test(plan.reply))return {...plan,reply:'Not automatically. Waiving an appraisal contingency can make cancellation based only on a low appraisal risky, possibly putting earnest money at risk. Other signed financing terms, contingencies, waiver language and deadlines may still matter. Have your agent or an attorney check your specific contract before deciding whether to negotiate, cover the gap or cancel; I can’t determine that right from this conversation.',action:'answer',goal:'buyer',pending:'none',cards:[]};
 const recruitingSystemContext=/\b(?:adt|brokerage|broker|referral|recruiting)\b/i.test(current+' '+recentPublic)&&/\b(?:tools?|tech|systems?|crm|fee|optional|required|keep my|only use one)\b/i.test(current);
 if(recruitingSystemContext&&/\b(?:only use one|just use one|choose one|use one (?:tool|thing))\b/i.test(current)&&/\b(?:can definitely|can absolutely|can (?:just|only) use|no requirement|all (?:are|is) optional)\b/i.test(plan.reply))return {...plan,reply:'You can keep the referral relationships and process that work for you. ACE can complement that. Whether you can use only one ADT tool depends on the current brokerage requirements, including the CRM and technology fee. Confirm those terms with the Arizona broker before deciding; I don’t want to promise an exception I can’t verify.',action:'answer',goal:'recruiting',pending:'none',cards:[]};
 const builderContext=/\b(?:builder|new.construction)\b/i.test(current+' '+recentPublic);
 const builderCompQuestion=/\b(?:agent|representation|commission|compensation)\b/i.test(current+' '+recentPublic)&&/\b(?:free|pay|cost|commission|compensation|out of pocket)\b/i.test(current);
 if(builderContext&&builderCompQuestion&&/\b(?:free|(?:usually|typically|always|normally) (?:don.t pay|pay|the builder)|builder (?:usually|typically|always|normally) pays|no cost|no (?:out.of.pocket|charge))\b/i.test(plan.reply)&&!/\b(?:not necessarily free|not automatically free|not guaranteed|no guarantee)\b/i.test(plan.reply))return {...plan,reply:'Not automatically. The builder’s representative works for the builder. A builder may offer compensation toward your own agent, but the amount and conditions vary, and your written buyer agreement governs the compensation you agree to. Ask your agent to verify the builder’s registration and payment terms before touring or committing, including what you would owe, if anything.',action:'answer',goal:'buyer',pending:'none',cards:[]};
 const repHistory=(data.history||[]).slice(-4).map(h=>h.content).join(' ');
 const possibleRepresentation=/\b(?:signed something|signed (?:an? )?(?:buyer )?agreement|another agent|my agent|working with (?:an|another|a) agent)\b/i.test(current+' '+repHistory);
 const circumventShowing=/\b(?:get me in|show me (?:the|a|this) (?:house|home|property)|arrange (?:a|the) (?:showing|tour)|see (?:a|the|this) (?:house|home|property) today)\b/i.test(current);
 if(possibleRepresentation&&circumventShowing&&!/\b(?:no longer (?:represented|working)|agreement expired|not represented|never signed)\b/i.test(current))return {...plan,reply:'First check what you signed—especially the scope and whether it is still active. If you have representation, ask your agent or their brokerage for coverage; we should not arrange another private agent-led showing before that is clarified. You may still visit an independent open house if one is available. Nothing is booked here.',action:'answer',goal:'buyer',pending:'none',cards:[]};
 // These are actual capability boundaries: the current contact card links to
 // ADT's form; it does not transmit a chat summary or edit CRM preferences.
 const alertsConsentQuestion=/\b(?:listing alerts?|listings|saved search)\b/i.test(current)&&/\b(?:drip campaign|follow.up|marketing|unsubscribe|stop anytime|stop any time|spam)\b/i.test(current);
 if(alertsConsentQuestion)return {...plan,reply:'Your request for listings is not permission for extra marketing. ACE can display matching homes here without an email. I can’t set up recurring listing alerts or change existing CRM subscriptions from this chat. If you choose to ask an agent to arrange alerts, specify the alerts-only preference and confirm how to stop them. Nothing is sent by this answer.',action:'answer',goal:'buyer',pending:'none',cards:[]};
 const handoffQuestion=/\b(?:human|agent|person)\b/i.test(current)&&/\b(?:pass along|pick up|repeat|routed|route|summary|handoff|hand.off|transfer|relevant details|conversation)\b/i.test(current);
 if(handoffQuestion){
  const wantsContact=/\b(?:i want a human|i want to (?:talk|speak)|connect me|can you pass along|please (?:connect|pass|send)|would like to (?:talk|speak))\b/i.test(current)&&!/\b(?:don.t want|do not want|not ready|no contact)\b/i.test(current);
  return {...plan,reply:'An ADT agent can help with your local area and you do not need to start from scratch. I can help you prepare a short summary of the relevant details you choose to share, or you can copy this conversation and include it with your voluntary contact request. This chat does not automatically transfer your conversation, assign an agent or send a message.',action:wantsContact&&!formOnly?'human':'answer',pending:'none',cards:[]};
 }
 // The current privacy practice and capability boundaries are factual. Avoid
 // model inventing storage, retention, access or model-training assurances.
 const privacyQuestion=/\b(?:privacy|personal information|private data|data retention|training data|stored conversations?|data collection)\b/i.test(current)&&/\b(?:what|how|can|do|are|who|trust|collect|store|retain|use|sharing)\b/i.test(current)||/\b(?:conversations?|property details|my information|my data)\b.{0,70}\b(?:stored|retained|access|training|collect|shared)\b/i.test(current);
 // Title/escrow security is distinct from ACE's own privacy policy. The
 // customer may ask whether a payoff request is legitimate without asking us
 // to handle private data. Leave ACE privacy questions on the existing guard.
 const titleSecurity=/\b(?:title|escrow)\b/i.test(current)&&/\b(?:payoff|wire|wiring|bank|personal information|verification|safe|secure|legitimate|fraud)\b/i.test(current)&&!/\b(?:ace|this chat|your (?:privacy|data|storage|retention|training)|(?:you|your) (?:store|retain|train|collect|access|share))\b/i.test(current);
 if(titleSecurity&&/\b(?:payoff|personal information|wire|wiring|bank)\b/i.test(current)&&(!/\b(?:verify|confirm|check)\w*\b/i.test(plan.reply)||!/\b(?:independent|known|trusted|established|official)\b/i.test(plan.reply)||!/\b(?:phone|number|call)\b/i.test(plan.reply)||!/\b(?:secure|portal|encrypted)\b/i.test(plan.reply)))return {...plan,reply:'Title and escrow may legitimately need payoff and other private information to prepare closing. Before sharing it, call the escrow officer at an independently verified phone number and use their secure portal. Independently confirm any wire instructions by phone; do not enter sensitive information or bank details here.',action:'answer',pending:'none',cards:[]};
 if(privacyQuestion&&!titleSecurity){
  const detail=/\b(?:stored|retention|retain|storage|training|who can access|access policies|how long)\b/i.test(current);
  const reply=detail?'You can ask general questions and browse without registering. I don’t have a verified retention period, access policy or answer about how conversation data may be used, so I don’t want to guess. ADT can clarify its actual privacy practices. No contact details are needed unless you choose a service that requires them.':'You can ask general questions and browse without registering or giving contact details. If you choose a service such as an estimate, we ask only for the details needed for it; an emailed report or showing request needs contact information. I don’t have verified details about storage, retention, access or training, so I won’t make a blanket privacy promise.';
  return {...plan,reply,action:'answer',pending:'none',cards:[]};
 }
 const estimateDefinition=/\bappraisal\b/i.test(current)&&/\b(?:starting|automated|estimate|valuation|cma|market analysis)\b/i.test(current)&&/\b(?:is (?:that|it|this)|what (?:is|are)|difference|does (?:that|it)|or)\b/i.test(current);
 if(estimateDefinition){
  const priorEstimate=/real RPR estimate was displayed|automated estimate (?:was |is )?shown/i.test(data.context||'')||/\b(?:automated|starting) estimate\b/i.test(current);
  const reply=priorEstimate?'It’s an automated starting estimate, not a formal appraisal or a guarantee of value. A CMA from an agent or an appraisal by a licensed appraiser is a different type of review. You don’t need to request a call or email just to understand the estimate.':'A CMA is an agent’s comparative market analysis to help with pricing. An appraisal is an independent professional opinion of value; a mortgage lender often requires one for financing. Who orders or pays for the appraisal depends on the purpose and the transaction’s terms. You can ask your agent and lender which is needed before committing.';
  return {...plan,reply,action:'answer',pending:'none',cards:[]};
 }
 // Correct a consequential finance conflation after the model, not a separate
 // conversation script. Discount points and temporary payment subsidies differ.
 const paymentQuestion=/\b(?:rates?|interest|mortgage|payments?|closing costs?|discount points|buy[ -]?down|concessions?)\b/i.test(current);
 const priorText=(data.history||[]).slice(-4).map(x=>x.content).join(' ');
 const purchaseQuestion=/\b(?:buy|buying|purchase|offer|seller|afford|waiting|wait|homeownership|home)\b/i.test(current+' '+priorText)&&!/\b(?:refinanc\w*|servicer|existing (?:mortgage|loan))\b/i.test(current);
 const conflated=/\b(?:discount points|points)\b/i.test(plan.reply)&&/\b(?:buy[ -]?down|buy down)\b/i.test(plan.reply)&&/\b(?:initial payments?|note rate (?:stays|remains|does not change)|temporary payment)\b/i.test(plan.reply)&&!(/\bpermanent\b/i.test(plan.reply)&&/\btemporary\b/i.test(plan.reply));
 if(paymentQuestion&&purchaseQuestion&&conflated&&plan.action==='answer')plan.reply='Buying now may let you negotiate a seller contribution toward permanent discount points, which can reduce the actual loan rate, or a temporary buydown, which only subsidizes the initial payments before they rise to the full amount. Compare the full payment, cash needed at closing and how long you expect to own the home; your lender can confirm the terms. Waiting may make sense too—neither future prices nor rates are guaranteed.';

 const idxBoundary=globalThis.ACE_IDX_LINK_V54.explainUnsupported(current);
 if(idxBoundary&&!globalThis.ACE_IDX_LINK_V54.educationQuestion(current)&&!globalThis.ACE_IDX_LINK_V54.paused(current)&&!globalThis.ACE_IDX_LINK_V54.financeQuestion(current)&&/\b(?:show|search|browse|find|pull up|see|list|look at)\b/i.test(current)&&/\b(?:homes?|houses?|properties|listings?|results)\b/i.test(current))return {...plan,reply:idxBoundary,action:'answer',pending:'none',cards:[]};
 const refersToHome=/\b(?:home|house|property|listing)\b/i.test(current)||prior.goal==='buyer'&&/\b(?:home|house|property|listing)\b/i.test((data.history||[]).slice(-4).map(x=>x.content).join(' '));
 const tourQuestion=refersToHome?current.replace(/\bsee (?:it|this|that)\b/gi,'see the home'):current;
 const bbaFact=globalThis.ACE_DAY3_PLAYBOOK.buyerAgreementRequirementReply(tourQuestion);
 // Accuracy check after the model, not an alternate conversational route.
 if(bbaFact&&plan.action==='answer'&&(!/\b(?:required|must|need (?:to|a)|have to)\b/i.test(plan.reply)||!/\b(?:buyer(?:'s)?[- ](?:broker[- ])?agreement|written agreement)\b/i.test(plan.reply)))plan.reply=bbaFact;
 // A requested estimate opens only the private, reversible address intake,
 // not an appraisal, CMA, marketing contact, or disclosure to the model.
 const ownerValueRequest=/\b(?:what|how much)\b.{0,32}\b(?:my|our)\s+(?:(?:current|own|existing)\s+)?(?:home|house|property)\b.{0,25}\b(?:worth|value|sell for)\b/i.test(current);
 const explicitOwnerEstimate=/\b(?:estimate|evaluate|appraise|value)\b.{0,12}\b(?:my|our)\s+(?:home|house|property)\b/i.test(current);
 const contextValuation=prior.pending==='valuation'&&/^(?:yes|yeah|yep|sure|okay|ok|please|please do|go ahead|sounds good|absolutely)[.! ]*$/i.test(current);
 const valuationObjection=/\b(?:no estimate|not interested|don.t want|do not want|not looking for|not ready for|cma|market analysis|comps|comparables|appraisal process|repair|roof|upgrade|taxes|insurance|mortgage|net proceeds|why|another agent|compare|how (?:do|can|would) i (?:know|figure|determine))\b/i.test(current);
 if(!formOnly&&(ownerValueRequest||explicitOwnerEstimate||contextValuation)&&!valuationObjection&&plan.action==='answer'){plan.action='valuation';plan.goal=prior.goal==='both'?'both':'seller';plan.pending='none';plan.reply='I can help you get an automated starting estimate. What’s the property address?';}
 // Verify a claimed/clearly requested refinement against the actual supported
 // filter adapter. This is tool correctness, not a separate conversation engine.
 const activeSearch=prior.searchPrepared===true||/Previously prepared live IDX search/i.test(data.context||'');
 if(globalThis.ACE_IDX_LINK_V54.educationQuestion(current)&&plan.action==='search')return {...plan,reply:/\b(?:show|display|found|pull up)\b.{0,55}\b(?:homes?|listings?|results)\b/i.test(plan.reply)?'Sorry, I misunderstood the question. Could you tell me which part you’d like me to explain?':plan.reply,action:'answer',pending:'none',cards:[]};

 if(!formOnly&&activeSearch&&['buyer','both'].includes(plan.goal)&&globalThis.ACE_IDX_LINK_V54.refineIntent(current,data.profile?.preferences||{}))plan.action='search';
 if(!formOnly&&prior.pending==='search'&&globalThis.ACE_IDX_LINK_V54.ownerSearchDecline(current))return {reply:'No problem. We can keep talking without showing listings. What else would you like to know?',action:'pause',goal:prior.goal,pending:'none',cards:[]};
 if(!formOnly&&prior.pending==='search'&&globalThis.ACE_IDX_LINK_V54.searchOfferAcceptance(current)&&data.profile?.preferences?.city)plan.action='search';
 if(!formOnly&&prior.pending==='search'&&/^(?:\s*(?:uh|um|well)[,. ]+)?(?:please do|yes|yeah|yep|sure|ok(?:ay)?|go ahead|absolutely|sounds good)[,. ]+(?:and |also |with |keep |make |only |just |add )/i.test(current)&&Object.keys(globalThis.ACE_IDX_LINK_V54.extract(current)).length>0&&!globalThis.ACE_IDX_LINK_V54.paused(current)&&!globalThis.ACE_IDX_LINK_V54.financeQuestion(current))plan.action='search';
 const explicitNo=/^(?:no thanks|no thank you|not now|not ready|never mind|cancel|stop|that.s all|i.m all set)[.! ]*$/i.test(current);
 const directCmaDelivery=/^(?:\s*(?:yes|yeah|sure|okay|ok)[,. ]+)?(?:please\s+|(?:can|could|would|will) you\s+|(?:i|we) (?:want|need|would like) you to\s+)?(?:send|email|prepare|create|make|request|order|do)\b.{0,40}\b(?:cma|market analysis|comparative market analysis|report)\b/i.test(current);
 const cmaEducation=!directCmaDelivery&&/\b(?:what (?:is|are|does|do)|why|how (?:is|are|do|does|would|can)|explain|understand|learn|know|information (?:about|on|regarding)|questions? (?:about|on|regarding))\b/i.test(current)&&/\b(?:cma|market analysis|comps|comparables|report)\b/i.test(current);
 const clearCmaAcceptance=!formOnly&&prior.pending==='cma'&&!cmaEducation&&(/^(?:yes|yeah|yep|sure|okay|ok|please|please do|go ahead|sounds good|absolutely)[.! ]*$/i.test(current)||/\b(?:send|email|prepare|make)\b.{0,30}\b(?:me|one|it|that|cma|analysis|report)\b/i.test(current)&&!/\b(?:no|not|don.t|do not|cancel|never mind)\b/i.test(current));
 if(clearCmaAcceptance){plan.action='cma';plan.pending='none';plan.reply='I can get the market analysis request started. Nothing has been sent yet.';}
 if(/\b(?:no email|don.t email|do not email|no report|cancel the (?:report|cma)|never mind)\b/i.test(current)&&plan.action==='cma'){plan.action='answer';plan.pending='none';}
 if(explicitNo)return {reply:'Of course. We’ll leave that there. You’re welcome to ask anything else whenever you like.',action:'pause',goal:prior.goal,pending:'none',cards:[]};
 const lastCmaTopic=/\b(?:cma|market analysis|comparative market analysis)\b/i.test((data.history||[]).at(-1)?.content||'');
 const noCma=/\b(?:no email|don.t email|do not email|no report|cancel (?:the|my) (?:report|cma)|never mind|not ready|no thanks)\b/i.test(current)||/\b(?:don.t want|do not want|not interested in|not asking for|no need for|rather not get)\b.{0,30}\b(?:cma|market analysis|report|email|contact)\b/i.test(current);
 const explicitCmaRequest=!noCma&&!cmaEducation&&(/\b(?:send|email|prepare|create|make|request|order|want|need|would like|like you|get)\b.{0,28}\b(?:cma|market analysis|comparative market analysis)\b/i.test(current)||lastCmaTopic&&/\b(?:send|email|prepare|make)\b.{0,30}\b(?:me|one|it|that|report|analysis)\b/i.test(current));
 if(!formOnly&&explicitCmaRequest&&/^(?:but[, ]+)?(?:i(?:'d| would)?\s+)?like you(?: to)? (?:do|make|prepare|send) (?:a |an |the |my )?(?:new )?(?:cma|market analysis)\b/i.test(current))return {reply:'I can start the market analysis request. Nothing has been sent yet.',action:'cma',goal:'seller',pending:'none',cards:[]};
 if(noCma&&plan.pending==='cma')plan.pending='none';
 if(plan.action==='cma'&&!clearCmaAcceptance&&!explicitCmaRequest){
  // If the model confuses a CMA education question with consent, do not
  // expose another intake or answer a comparison with a generic goodbye.
  const compare=/\b(?:higher|lower|different|trust|another agent|compare|comparison|why)\b/i.test(current)&&/\b(?:cma|market analysis|comps|comparables)\b/i.test(current);
  const reply=compare?'A higher figure alone doesn’t tell you which analysis is stronger. Ask the agent why they selected those comparable sales rather than others, and compare the subdivision, floor plan, recent closed sales, condition and current competition. A sight-unseen analysis is a starting range, not a guarantee.':cmaEducation?'A comparative market analysis looks at recent sales of similar homes and current competition. An agent considers differences in location, size, floor plan, condition and upgrades to estimate a likely market range. You don’t need to request a report just to ask how it works.':'Of course. We can keep talking here if you have other questions.';
  return {...plan,reply,action:'answer',pending:'none',cards:[]};
 }

 if(plan.action==='search'){
  const idx=globalThis.ACE_IDX_LINK_V54;
  const active=prior.searchPrepared===true||/Previously prepared live IDX search/i.test(data.context||'');
  // An opening buyer goal is not a direct command to run IDX. A buyer saying
  // they need to find a home deserves a useful discovery question, while
  // “show me homes” or “find me homes” should still honor an explicit search.
  const openingGoal=/\b(?:(?:i|we) (?:need|want|hope|would like) to (?:find|buy|purchase|search for)|(?:i(?:'m|’m| am)|we(?:'re|’re| are)) (?:looking|searching) (?:to buy|for))\s+(?:a |an |our |my |the |some )?(?:new )?(?:home|house|property|homes|houses)\b/i.test(current);
  const directDisplay=/\b(?:show|see|browse|list|pull up|look at|find me|find us|what(?:'s|’s| is) available|what you have)\b/i.test(current);
  if(!active&&openingGoal&&!directDisplay&&!idx.paused(current)){
   const prefs=data.profile?.preferences||{};
   if(prefs.city&&prefs.min===undefined&&prefs.max===undefined)return {...plan,reply:'What price range are you comfortable with?',action:'answer',goal:'buyer',pending:'none',cards:[]};
   if(prefs.city)return {...plan,reply:'I have your preferences. Would you like to see matching homes now?',action:'answer',goal:'buyer',pending:'search',cards:[]};
  }
  const explicit=/\b(?:show|see|browse|find|pull up|give me|list|look at|available|what (?:you have|you.ve got|is out there))\b/i.test(current)||idx.contextualBrowse(current);
  const affirmative=current.replace(/^\s*(?:(?:uh|um|well)[,. ]+)+/i,'');
  const accepted=prior.pending==='search'&&(idx.searchOfferAcceptance(current)||/^(?:please do|please|yes|yeah|yep|sure|ok(?:ay)?|go ahead|of course|absolutely|sounds good|why not)[.!?, ]*$/i.test(affirmative)||/^(?:please do|yes|yeah|yep|sure|ok(?:ay)?|go ahead|absolutely|sounds good)[,. ]+(?:and |also |with |keep |make |only |just |add )/i.test(affirmative)&&Object.keys(idx.extract(current)).length>0&&!idx.paused(current));
  if(!active&&!explicit&&!accepted)return {...plan,reply:'I have your preferences. Would you like to see matching homes now?',action:'answer',pending:'search',cards:[]};
  const card=idxSearchDecision(data);
  if(card?.type==='idx-link')return {...plan,reply:'I’ll show the homes matching your search alongside our conversation.',cards:[card],pending:'none'};
  if(card?.type==='idx-clarify')return {...plan,reply:card.reply,action:'answer',cards:[],pending:'none'};
  // A model-selected search is not enough to rerun stale criteria. If this
  // turn supplies no valid search/refinement/affirmation, preserve results.
  const activeRefinement=active&&idx.refineIntent(current,data.profile?.preferences||{});
  const directReadOnly=idx.contextualBrowse(current)||/\b(?:show|find|search|browse|see|list|look at|pull up)\b.{0,55}\b(?:homes?|houses?|listings?|properties|results|options|matches)\b|\b(?:find me|find us|what(?:'s|’s| is) available|what you have|what is out there)\b/i.test(current)&&!/^\s*(?:why|how|what\s+(?:is|are|does|do)|should|does|is)\b/i.test(current);
  if(!accepted&&!activeRefinement&&!directReadOnly){
   const announcement=/\b(?:show|display|search|find|look up|pull up|found|showing|here are|here is)\b.{0,55}\b(?:homes?|listings?|results|properties)\b/i.test(plan.reply);
   return {...plan,reply:announcement?'Your current home search is unchanged. What else would you like to know?':plan.reply,action:'answer',pending:'none',cards:[]};
  }
  // A model-selected READ-ONLY search may recognize conversational consent
  // that the old phrase matcher misses. The filter adapter still owns all
  // criteria; never invent a location or relax unknown/unsupported criteria.
  if(!idx.paused(current)&&!idx.financeQuestion(current)){
   const unsupported=idx.explainUnsupported(current);
   if(unsupported)return {...plan,reply:unsupported,action:'answer',pending:'none',cards:[]};
   const result=idx.link(data.profile?.preferences||{});
   if(!result.error)return {...plan,reply:'I’ll show the homes matching your search alongside our conversation.',pending:'none',cards:[{type:'idx-link',criteria:result.criteria}]};
   return {...plan,reply:result.error,action:'answer',pending:'none',cards:[]};
  }
  return {...plan,reply:'No problem. We can keep talking without displaying homes.',action:'answer',pending:'none',cards:[]};
 }
 const refusalOrCourtesy=/^(?:no(?:\s+thanks|\s+thank you)?|okay|ok|thanks|thank you|sure|great|got it)[,.! ]*$/i.test(current)||/\b(?:not ready to (?:talk|speak|meet)|no thanks|no thank you|no agent|no follow.up|don.t want|do not want|rather not|not interested)\b/i.test(current);
 if(plan.action==='valuation'&&refusalOrCourtesy&&!contextValuation&&!ownerValueRequest&&!explicitOwnerEstimate)return {...plan,reply:'No problem. You can keep exploring without requesting an estimate or speaking with an agent.',action:'answer',pending:'none',cards:[]};
 if(plan.action==='valuation'&&/\b(?:don.t want|do not want|not interested in|no need for|rather not get)\b.{0,30}\b(?:estimate|valuation|appraisal)\b/i.test(current))return {...plan,reply:'No problem. We can leave the estimate for now.',action:'answer',pending:'none',cards:[]};
 if(plan.action==='valuation')return {...plan,reply:'I can help you get an automated starting estimate. What’s the property address?',pending:'none',cards:[]};
 if(plan.action==='cma')return {...plan,reply:'I can help get the market analysis request started. Nothing has been sent yet.',pending:'none',cards:[]};
 if(plan.action==='rates')return {...plan,reply:NO_RATE_QUOTE,action:'answer',pending:'none',cards:[],source:undefined};
 return {...plan,...(formOnly?{action:'answer',pending:'none'}:{}),cards:[]};
}
