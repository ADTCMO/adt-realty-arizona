// Broker interview Day 4 (Arizona listing-to-market, escrow & closing).
// Retrieval guidance only; never legal authority, consent, or tool output.
// Arizona REALTORS guidance reviewed by root, historical form changes; verify
// current signed form before giving specific contract guidance:
// https://www.aaronline.com/2022/11/18/buyer-does-not-waive-inspection-contingency-by-failing-to-request-repairs/
// https://www.aaronline.com/2022/09/20/revised-purchase-contract-and-binsr/
// https://www.aaronline.com/2023/04/28/a-contract-series-part-7b/
// https://www.aaronline.com/2023/04/06/a-contract-series-part-5/
// ADRE wire fraud safety: https://azre.gov/sites/default/files/InfoFor/Documents/Wire_Fraud_Advisory.pdf
const lessons=[
 [
  "D4-01",
  "Listing agreement to market",
  "listing agreement|listing contract|listing paperwork|just signed.*list|spds|seller disclosure|insurance (?:claims|loss) history|hoa disclosures|roof leak|water damage|termites|disclos",
  "",
  "For the broad question what happens before going live, explicitly name the disclosure checklist (SPDS, HOA dues/transfer fees where applicable, insurance claims history); do not collapse that into required disclosures. Agent begins marketing prep and schedules photography; seller tidies/stages with advice; seller reviews photos/marketing before launch. Complete truthful SPDS (roof, termites, water damage etc.), applicable HOA disclosures including dues and transfer fees, and insurance claims/loss history covering five years or the shorter period of ownership, with insurer or available records/service and any seller fallback permitted under the applicable contract. Verify the current contract and timing. Forms and obligations depend on current Arizona contract and property. No blanket claims. Follow-up: Disclose known history and repair documentation; no guarantee of buyer reaction. Repaired is different from active leak."
 ],
 [
  "D4-02",
  "As-is and improvements",
  "as[ -]?is|stag(?:e|ing)|renovat|remodel|fix(?:ing)?|upgrad|improv",
  "prepar|list|market|sell|before|kitchen",
  "Can sell as-is, with required disclosures. Clarify seller goal: net proceeds, timing, cost, convenience. Price for condition/competition; first impression matters. Mike advises against automatically spending on renovation unless market evidence makes the likely net benefit worthwhile. Explicitly state there is no dollar-for-dollar guarantee; weigh cost, time, appeal and probable net. A modest repair/staging might make more sense."
 ],
 [
  "D4-03",
  "Photography",
  "photograph|photo(?:s)?|pictures|professional lighting|wide angle|look larger",
  "professional|instead|phone|room|larger|wide angle|marketing|listing|sell|home|house|take pictures",
  "Professional lighting, composition and accurate depiction make stronger first impression. Compare actual examples; don't guarantee sale price. Follow-up: Represent accurately; avoid misleading edits/angles; buyers should recognize home on arrival."
 ],
 [
  "D4-04",
  "Launch",
  "go live|go(?:es|ing)? on the market|launch the listing|launch.*market|syndicat|(?:list|launch|go live).*thu(?:rsday)?|(?:list|launch|go live).*fri(?:day)?|weekend shoppers|where.*seen",
  "",
  "Agree target date after prep/marketing proof. Mike favors Thu/Fri so new listings can catch weekend shoppers, not an absolute rule. MLS syndication to consumer sites where opted in/available; don't guarantee thousands or instantaneous posting."
 ],
 [
  "D4-05",
  "Showings",
  "leave.*(?:showing|every time)|stay.*showing|be home.*showing|present.*showing|showing.*notice|showing windows|leave every time",
  "",
  "Set advance notice and showing windows; seller can generally remain subject to agreement but stepping out helps buyer comfort. Avoid legal absolutes."
 ],
 [
  "D4-06",
  "Pets and remote work",
  "work (?:remote|from home)|remote work|dogs?|pets?|showing windows|weekday evenings",
  "showing|work|available|schedule|notice|pets|dogs",
  "Agree realistic weekday evenings/weekend availability, secure pets and advance notice; tight windows may reduce access. No unapproved showing."
 ],
 [
  "D4-07",
  "Open houses",
  "open house",
  "",
  "Optional marketing tool; seller chooses. Discuss security, valuables/personal documents and alternatives; no guaranteed results."
 ],
 [
  "D4-08",
  "No activity",
  "(?:no|zero|haven.t had|without) (?:a |any )?showings?|(?:two|2) weeks.*(?:market|showing)|14 days.*(?:market|showing)|no activity|no traffic|prove.*marketing",
  "",
  "Review all three Ps: promotion (exposure), presentation (photos/condition/showing access), price (comps, competing inventory). No automatic price cut or unsolicited CMA offer. Explicitly name and review promotion, presentation and price. Two-week checkpoint; market feedback may signal issue. Mike explicitly agreed all three. Follow-up: Review evidence and fix exposure/access/presentation; compare price and agree on plan."
 ],
 [
  "D4-09",
  "Showings without offers",
  "showings?.*(?:no offer|without offer|not.*offer)|no offers?.*showings?|twelve showings|feedback.*showing",
  "",
  "Interest suggests people find listing; ask/show feedback, compare active alternatives. Improve competitiveness via presentation, negotiated seller-paid closing costs/rate assistance where appropriate, or price. No assumptions that price alone is cause."
 ],
 [
  "D4-10",
  "Listing communication",
  "weekly (?:report|call|update|status)|(?:agent|realtor).*(?:working|doing anything|disappear|communication|hearing|updates)|how do i know.*(?:agent|realtor)|online views",
  "",
  "ADT weekly status call/report: actual showings, feedback, available online views (not same as physical showings), marketplace/competition, next actions. Offer contact without 24/7 guarantee."
 ],
 [
  "D4-11",
  "Accepted offer",
  "accepted? (?:the |an |my )?offer|offer (?:was )?accepted|under contract|open escrow|escrow opens|is it sold|after.*accept",
  "",
  "Begin conditionally: acceptance alone does not establish an executed contract; once required signatures and delivery are confirmed under the signed terms, open escrow with title and arrange earnest money per contract; seller receives payoff/info requests and inspection scheduling. Under contract ≠ closed."
 ],
 [
  "D4-12",
  "Earnest money",
  "earnest money|deposit.*back|keep.*deposit|buyer backs out|buyer cancels",
  "",
  "No. Contingencies and timely notices may protect buyer; breach/nonperformance may entitle seller under signed contract, escrow/dispute procedures. No automatic release."
 ],
 [
  "D4-13",
  "Inspection repair negotiation",
  "inspection|repair request|fix.*findings|all repairs|one bite|agree.*repairs",
  "",
  "No; respond according to current signed terms: agree all/some/none. 'One bite of the apple' as shorthand only; inspection-related cancellation rights depend on notice, response, timing and current signed form; any inspection-related waiver does not waive separate applicable contingencies. Do not assert that a buyer must request repairs to preserve the inspection contingency. Follow-up: Do not assert blanket; signed terms and remaining contingencies control."
 ],
 [
  "D4-14",
  "Repair credit",
  "repair credit|credit.*repair|inspection credit|credit.*inspection|inspect(?:ion|or).*credit|offer less.*credit|offer less.*requested|credit.*requested|buyer wants.*credit|binsr|repair[s]?[ -]only|waive.*inspection.*(?:repair|credit)|inspection.*(?:must request|waiv|credit|request repair)",
  "",
  "Do not repeat an outdated categorical repairs-only rule. Arizona REALTORS explained that its 2022 BINSR revision removed the requirement to request repairs in order to preserve the inspection contingency. For a credit or price reduction, explicitly explain the written separate addendum: AAR 2023 guidance recommends identifying disapproved inspection items and separately negotiating an addendum, subject to lender and contract limits; do not characterize the credit as in lieu of repairs. Credit is negotiable, including a counteroffer or refusal. Verify current signed form, applicable notices and deadlines, and lender restrictions before applying."
 ],
 [
  "D4-15",
  "Low appraisal",
  "low appraisal|appraisal.*(?:low|below|short)|appraised.*(?:low|below|less)|appraisal (?:gap|waiver)|must i lower",
  "",
  "Seller need not accept less; buyer with applicable appraisal contingency may decline original price subject to terms and deadlines; parties can negotiate gap or other solution. No blanket 'either party can walk away'; check waiver and signed terms."
 ],
 [
  "D4-16",
  "Financing falls through",
  "financing (?:falls|fell|falling)|loan (?:falls|fell|falling)|loan denied|financing denied|lost financing|buyer.*financing.*(?:fail|cannot|can.t)|lender.*(?:denied|turned down)",
  "",
  "Notify parties per contract, verify applicable financing contingency and deadlines, consider extension/alternative if agreed; earnest money release depends on actual signed terms and proper notice. No guarantee refund."
 ],
 [
  "D4-17",
  "Title requests",
  "mortgage payoff|title.*personal information|title.*safe|title.*request|wire instructions|wiring|wire fraud|secure portal",
  "",
  "Normal title/escrow coordinates payoff, proceeds and closing. Verify request using independently confirmed escrow/title number, use secure portal; no sensitive details or wire instructions through ACE; independently verify wiring info."
 ],
 [
  "D4-18",
  "Moving and delay",
  "schedule movers|moving truck|pack(?:ing)?|movers|closing delay|closing.*delayed|wed(?:nesday)?|thu(?:rsday)?",
  "move|pack|clos|delay|schedule|movers",
  "Start more confidently after inspection/appraisal milestones, confirm financing and title progress. Mike favors Wed/Thu closings for buffer; never guarantee close, contingency plans/flexible movers."
 ],
 [
  "D4-19",
  "Final walkthrough",
  "walk.?through|final walkthrough|something breaks|something broke",
  "",
  "Verify agreed condition and repairs, receipts, report new issues immediately; responsibilities and resolution under signed contract. Not a new inspection or blanket cancellation right."
 ],
 [
  "D4-20",
  "Recording and proceeds",
  "recording|recorded|hand over.*keys|give.*keys|money arrive|receive.*proceeds|disbursement|signed.*documents|possession",
  "",
  "Signing ≠ closing; wait for title confirmation of recording and agreed possession; actual disbursement/bank timing varies; Mike estimates 24–48h depending on business day, not a guarantee. Verify instructions independently with the escrow officer using a known phone number; never rely on an unexpected email changing wiring instructions. Confirm securely with title."
 ]
];
export const DAY4_RULES=Object.freeze(lessons.map(([id,topic,primary,secondary,rule])=>Object.freeze({id,topic,primary:new RegExp(primary,'i'),secondary:secondary?new RegExp(secondary,'i'):null,rule})));
function normalize(v){return String(v||'').replace(/[’‘]/g,"'");}
function matches(r,t){return r.primary.test(t)&&(!r.secondary||r.secondary.test(t));}
export function day4Judgment(data={}){
 const q=normalize(data.prompt),hist=(data.history||[]).slice(-6).map(h=>normalize(h.content)).join(' ');
 // Full-question matches take precedence over history; context is useful only
 // for a genuine elliptical follow-up, not a later change of subject.
 const direct=DAY4_RULES.filter(r=>matches(r,q));
 const follow=/^(?:and\b|but\b|what (?:if|about|then)\b|why\b|how (?:so|about|much|long)\b|can (?:they|he|she)\b|do(?:es)? (?:it|that|they)\b|is (?:it|that)\b|if (?:i|we|they)\b|will (?:they|it|that)\b|prove\b)/i.test(q);
 const contextual=follow?DAY4_RULES.filter(r=>matches(r,hist)&&!direct.includes(r)):[];
 return [...direct,...contextual.slice(-2)].slice(0,5);
}
export function day4Education(data={}){
 const q=normalize(data.prompt);
 const rules=day4Judgment(data);
 if(!rules.length)return false;
 // The same words may appear in an actual search or financing tool request.
 // These intents still use the existing planner and validation.
 if(/\b(?:current|latest|today.s|today|right now|national)\b.{0,35}\b(?:mortgage|interest) rates?\b/i.test(q)||/\b(?:how much (?:is|could)|estimate|calculate)\b.{0,40}\b(?:monthly payment|mortgage payment|my home (?:worth|value))\b/i.test(q))return false;
 if(/\b(?:see|browse|show|find|look at|pull up|list)\b.{0,45}\b(?:homes|houses|listings|properties)\b/i.test(q)&&!/\b(?:why|where|how)\b.{0,20}\b(?:seen|listed|syndicat|market)\b/i.test(q))return false;
 // Explicit request for actual search, valuation, CMA or contact remains
 // eligible for existing independently validated local adapters.
 if(/\b(?:show me (?:homes|houses|listings)|find me (?:homes|houses|listings)|(?:send|email|prepare|request) (?:me |my |a |one |the )?(?:cma|market analysis|estimate)|(?:schedule|arrange|request) (?:me |a |the )?(?:private |my )?(?:showing|tour)|(?:call|contact|connect) me|(?:calculate|estimate) my (?:payment|mortgage|home value)|what(?:'s| is) my home worth)\b/i.test(q))return false;
 return /\?|\b(?:why|how|what|do i|can i|does|should|must|will|when|is it|prove|tell me|explain)\b/i.test(q);
}

// Completeness guard for narrow transaction questions repeatedly verified in
// the owner preview. Add only a missing material fact, rather than replacing a
// valid answer with a scripted flow. No consequences inferred from documents.
export function completeDay4Reply(data={},reply=''){
 const q=normalize(data.prompt), history=(data.history||[]).slice(-6).map(h=>normalize(h.content)).join(' ');
 let answer=String(reply||'').trim(), add=[];
 if(!day4Education(data))return answer;
 const broadListing=/\b(?:listing agreement|listing contract|listing paperwork)\b/i.test(q)&&/\b(?:what happens|what comes|next|before.*market|before.*live)\b/i.test(q)&&!/\b(?:cancel|terminate|withdraw|back out|breach)\b/i.test(q);
 if(broadListing){
  const missing=[];
  if(!/\b(?:SPDS|seller property disclosure)\b/i.test(answer))missing.push('the seller property disclosure (SPDS)');
  if(!/\bHOA\b/i.test(answer)||!/\b(?:dues|assessments?|fees)\b/i.test(answer)||!/\btransfer\b/i.test(answer))missing.push('applicable HOA details, including dues and transfer fees');
  if(!/\b(?:insurance|claims|loss history)\b/i.test(answer)||!/\b(?:five|5)[ -]?years?\b/i.test(answer)||!/\b(?:shorter|owned|ownership)\b/i.test(answer))missing.push('insurance claims history for five years or the shorter ownership period');
  if(missing.length)add.push('For Arizona paperwork, check the current contract and property requirements for '+missing.join('; ')+'.');
 }
 const remodel=/\b(?:remodel\w*|renovat\w*|upgrade\w*)\b/i.test(q)&&/\b(?:spend|cost|worth|investment|kitchen|bathroom)\b/i.test(q)&&/\b(?:list|market|sell|go live|before)\b/i.test(q+' '+history);
 if(remodel&&!/\b(?:no|not|never|isn.t|doesn.t|won.t|cannot)\b.{0,50}\b(?:guarantee|necessarily|dollar.for.dollar|recover|recoup)\b|\b(?:guarantee|dollar.for.dollar|recover|recoup)\b.{0,35}\b(?:no|not|never|isn.t|doesn.t|won.t|uncertain)\b/i.test(answer))add.push('There is no guarantee you will get that money back dollar for dollar; I would avoid the remodel unless comparable market evidence supports the likely net benefit.');
 const repair=day4Judgment(data).some(r=>r.id==='D4-14')&&/\b(?:credit|price reduction|binsr|repair[s]?[ -]only)\b/i.test(q);
 if(repair){
  if(!/\b(?:addendum|amendment)\b/i.test(answer))add.push('Document the requested credit or price reduction separately in a negotiated written addendum, after identifying the disapproved inspection items.');
  if(!/\b(?:lender|loan|financ)\w*\b/i.test(answer)||!/\b(?:contract|signed|deadline|notice|form)\w*\b/i.test(answer))add.push('Check the signed contract, notice deadlines and any lender restrictions before agreeing.');
 }
 const noActivity=day4Judgment(data).some(r=>r.id==='D4-08')&&/\b(?:no|zero|without|haven.t had|two weeks|2 weeks|14 days)\b/i.test(q);
 if(noActivity){
  answer=answer.replace(/(?:^|(?<=[.!?])\s+)(?:would you like|do you want|shall i|can i|i can offer|i can prepare)\b[^.!?]*(?:cma|market analysis|comparative market analysis)[^.!?]*[.!?]?/gi,'').trim();
  if(!/\bpromotion\b/i.test(answer)||!/\bpresentation\b/i.test(answer)||!/\bprice\b/i.test(answer))add.push('Review all three Ps: promotion and exposure, presentation and showing access, and price against competing homes. Fix any evidence of weak marketing or access before deciding whether a price adjustment is warranted.');
 }
 const showingEducation=day4Judgment(data).some(r=>['D4-05','D4-06'].includes(r.id));
 if(showingEducation)answer=answer.replace(/\b(?:I|we) (?:can|could|will) (?:help (?:you )?to? ?)?(?:coordinate|schedule|arrange|set up)\b/gi,'Your listing agent can coordinate').replace(/(?:^|(?<=[.!?])\s+)(?:would you like|do you want) (?:me|us) to (?:coordinate|schedule|arrange|set up)[^.!?]*[.!?]?/gi,'').trim();
 const acceptedOffer=/\b(?:offer (?:was )?accepted|accepted? (?:the |an |my )?offer|after.*accept.*offer)\b/i.test(q)&&/\b(?:what happens|next|sold|now|already)\b/i.test(q);
 if(acceptedOffer&&!/\b(?:signature|signed|executed)\w*\b/i.test(answer)){
  answer=answer.replace(/\b(?:you(?:'re| are)|your home is|the property is) (?:now )?under contract\b/gi,'Once all required signatures and delivery are confirmed, the home is under contract');
  if(!/\b(?:signatures|signed|executed)\b/i.test(answer))add.push('First confirm all required signatures and delivery under the contract; an informal acceptance is not the same as an executed contract or a completed sale.');
 }
 return [answer,...add].filter(Boolean).join(' ');
}
