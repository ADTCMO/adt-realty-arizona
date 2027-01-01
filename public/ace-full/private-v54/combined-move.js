// Browser-only dependency state. No real addresses, balances or financial
// figures are saved or sent. Explicit requests for existing tools still win.
function combinedMoveDecision(raw,old={}){
 const t=String(raw||'').trim(), s={...old};
 const buy=/\b(?:buy(?:ing)?|purchas(?:e|ing)|next (?:home|house)|new (?:home|house)|move)\b/i;
 const sell=/\b(?:sell(?:ing)?|sold|sale|current (?:home|house)|existing (?:home|house))\b/i;
 const dependency=/\b(?:before|after|until|while|first|then|bridge|both|at the same time|line up|simultaneously)\b/i;
 const explicitNew=buy.test(t)&&sell.test(t)&&dependency.test(t)&&!/\b(?:not (?:buying|selling)|don.t (?:want to )?(?:buy|sell))\b/i.test(t);
 const directAction=/(?:show|find|search|browse|look at|see).{0,35}(?:homes|houses|listings|properties)|\b(?:valuation|estimate|market analysis|CMA|worth|schedule a showing|payment|monthly|what.*rate)\b/i;
 const finish=/(?:no further questions|that.s all|i.m all set|stop|cancel|no follow.up|don.t contact)/i;
 if(finish.test(t))return {handled:false,state:{...s,active:false}};
 if(!s.active&&/^(?:both|buy and sell|sell and buy|both buying and selling|do both)[.! ]*$/i.test(t))return {handled:true,state:{active:true,pending:'sequence'},reply:'Of course. Are you hoping to buy first, sell first, or line up both closings?'};
 if(s.active&&s.pending==='sequence'&&!directAction.test(t)){
  if(/\b(?:buy|purchase|move)\b/i.test(t)){s.sequence='buy-first';s.pending='equity';return {handled:true,state:s,reply:'Will you need the equity from your current home for the down payment on the next one?'};}
  if(/\bsell\b/i.test(t)){s.sequence='sell-first';s.active=false;s.pending=null;return {handled:true,state:s,reply:'Let’s focus on the sale first and coordinate the purchase when you’re ready. Have you already listed your current home?'};}
  if(/\b(?:both|same|simultaneous|line up|together)\b/i.test(t)){s.sequence='coordinated';s.pending='equity';return {handled:true,state:s,reply:'We can explore coordinating the closings. Will you need the proceeds from your current home for the next purchase?'};}
 }
 if(!explicitNew&&!s.active)return {handled:false,state:s};
 if(directAction.test(t))return {handled:false,state:{...s,active:false}};
 if(explicitNew){
  s.active=true;
  s.sequence=/(?:sell(?:ing)?|sold).{0,55}(?:before|first|then).{0,35}(?:buy|purchas|move)/i.test(t)?'sell-first':'buy-first';
 }
 const needs=/\b(?:need|depend|use|have to use|must use|can't afford|cannot afford)\b.{0,60}\b(?:equity|proceeds|down payment|both mortgages|two mortgages)/i;
 const independent=/\b(?:don't|do not|won't|will not|no need to|not need)\b.{0,40}\b(?:equity|proceeds|sale|sell)|\b(?:can afford|can carry|enough cash|cash on hand)\b/i;
 if(independent.test(t))s.equity='no';else if(needs.test(t))s.equity='yes';
 if(s.pending==='equity'&&!s.equity){
  if(/^(?:yes|yeah|yep|correct|i do|absolutely|sure|ok(?:ay)?)\b/i.test(t))s.equity='yes';
  if(/^(?:no|nope|not really|i don.t)\b/i.test(t))s.equity='no';
 }
 if(/\b(?:under contract|pending|in escrow)\b/i.test(t))s.listing='under contract';
 else if(/\b(?:not listed|haven.t listed|not on the market|unlisted)\b/i.test(t))s.listing='not listed';
 else if(/\b(?:already listed|on the market|listed)\b/i.test(t))s.listing='listed';
 if(!explicitNew&&s.pending==='listing'&&!s.listing&&/^(?:not yet|no|nope)\b/i.test(t))s.listing='not listed';
 if(!explicitNew&&(!s.pending||(s.pending==='equity'&&!s.equity&&!/^(?:not sure|i don.t know|maybe|unsure)\b/i.test(t))||(s.pending==='listing'&&!s.listing&&!/^(?:not sure|i don.t know|maybe|unsure)\b/i.test(t))))return {handled:false,state:{...s,active:false}};
 if(s.sequence==='sell-first'){
  s.active=false;return {handled:true,state:s,reply:'That can simplify the move. We can focus on selling first and coordinate the purchase when you’re ready. Have you already listed your current home?'};
 }
 if(!s.equity){if(!explicitNew&&/^(?:not sure|i don.t know|maybe|unsure)\b/i.test(t)){s.active=false;s.pending=null;return {handled:true,state:s,reply:'That’s okay. Comparing your available equity and cash to close with the cost of the next home would help. Would you like to start with an estimate of your current home’s value?'};}s.pending='equity';return {handled:true,state:s,reply:'Buying before you sell can be possible. Will you need the equity from your current home for the down payment on the next one?'};}
 if(s.equity==='yes'&&!s.listing){s.pending='listing';return {handled:true,state:s,reply:'Then we need to coordinate the two transactions. Is your current home listed yet, or already under contract?'};}
 if(s.equity==='yes'&&s.listing){s.pending=null;s.active=false;return {handled:true,state:s,reply:'A bridge loan or a sale contingency may be worth exploring. The lender would need to confirm costs, timing, carrying both homes and any discounted fallback sale terms. Would you like to compare those options?'};}
 s.pending=null;s.active=false;return {handled:true,state:s,reply:'If you don’t need the sale proceeds, buying first may give you more flexibility. Would carrying both homes temporarily be comfortable for you?'};
}
if(typeof module!=='undefined'&&module.exports)module.exports={combinedMoveDecision};

// Conversation guidance for high-confidence educational decisions that a
// model has historically glossed over. Safe facts/actions remain browser-only.
// Specific service requests take precedence over general education.
// Only an unambiguous mortgage-rate question can use the national benchmark.
// "Current", "rate" and "market" alone do not establish the subject.
function mortgageRateIntent(raw,history=[]){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 const prior=Array.isArray(history)?history.at(-1):null;
 const previous=prior?.role==='assistant'?String(prior.content||''):'';
 const nonMortgage=/\b(?:property tax(?:es)?|tax rate|commission|compensation|HOA|homeowners? insurance|home insurance|insurance rates?|vacancy|rental rates?|rent(?:al)? prices?|appreciation|inflation|cap rate|capitalization rate|assessment|utility rates?|exchange rates?)\b/i;
 if(nonMortgage.test(t))return '';
 if(/\b(?:why|how (?:does|do|can|would|should)|negotiat\w*|buy[ -]?down|discount points|lower (?:the|my)|afford\w*|monthly payment|my payment|payment on|payment be|calculate|estimate|down payment|difference between|fixed vs)\b/i.test(t))return '';
 if(/^what (?:is|does) (?:an?|the) (?:interest rate|APR)(?: mean)?[?!. ]*$/i.test(t))return '';
 const explicit=/\b(?:mortgage|home loan|lender|loan|15[ -]year|20[ -]year|30[ -]year|fixed|VA|FHA|USDA|ARM|conventional|interest rates?|APR)\b/i;
 const clearPrevious=/\b(?:Freddie Mac|published national averages?|mortgage rates?|mortgage lender)\b/i.test(previous)&&!nonMortgage.test(previous);
 const followup=clearPrevious&&/^(?:(?:and|what about|how about|okay|ok|yeah)[, ]+)*(?:the )?(?:15|20|30)[ -]year(?: fixed)?(?: rate)?[?!. ]*$/i.test(t);
 const contextual=clearPrevious&&/^(?:(?:and|okay|ok|yeah|well)[, ]+)*(?:what(?: is|'s| are)|how much (?:is|are)|tell me) (?:the )?(?:current |latest |today's )?rates?(?: (?:today|right now|now))?[?!. ]*$/i.test(t);
 const direct=/\b(?:rates?|APR|interest)\b/i.test(t)&&explicit.test(t)&&/\b(?:what|how much|tell me|give me|quote|current|today's|latest|average|suggest|recommend|pick|can (?:i|you)|could (?:i|you))\b/i.test(t);
 if(!direct&&!followup&&!contextual)return '';
 return /\b(?:can i get|could i get|qualif\w*|my (?:mortgage |interest |loan )?rate|rate for me|quote me|what rate would i|what rate can i get|what rate could i get|with (?:a |my )?\\d{3} credit score|with my credit)\b/i.test(t)&&!/\b(?:national|average|published|public)\b/i.test(t)?'personal':'public';
}
function standaloneRateQuestion(raw){return Boolean(mortgageRateIntent(raw));}

function adtAdviceDecision(raw,ctx={}){
 const t=String(raw||'').trim();
 const result=(id,reply,tool)=>({id,reply,tool});
 // A definition or how-to question needs one plain explanation, not a
 // lecture on lender ratios. The worksheet is optional and private.
 if(/\b(?:debt[ -]to[ -]income|DTI)\b/i.test(t)&&/\b(?:what|how|figure|calculate|explain|work out|determine)\b/i.test(t)&&!/\b(?:qualif|approved|eligible|afford|partner|co.borrower|rate|loan program)\w*\b/i.test(t))return result('dti-education','It’s the percentage of your monthly income, before taxes, that goes toward debt payments. Would you like me to help you figure yours out?','dti');

 const end=/(?:that (?:answered|solved) my question|that.s all|i.m all set|no further questions|no follow.up|do not want any follow.up|don.t want (?:any )?follow.up)/i;
 if(/^(?:just )?(?:a )?(?:general |real estate )*(?:real estate )?questions?[.! ]*$/i.test(t))return result('general','Of course. What’s your real estate question?');
 if(end.test(t))return result('20','Glad I could help. If more questions come up, bookmark us and come back anytime.');
 const explicit=/(?:show|find|browse|look at|search for|see).{0,25}(?:homes|houses|listings|properties)|(?:what.s|what is|give me|find|show).{0,20}(?:estimate|valuation|worth)|\b(?:schedule a showing|submit test request|market analysis|CMA)\b/i;
 // Contract and representation questions precede showing intake. This is
 // information only, not a tour or promise of compensation.
 if(/(?:another|other|existing) agent|already (?:have|work with).*agent/i.test(t)&&/signed|agreement|show|tour|offer/i.test(t))return result('06','Let’s first confirm what, if anything, you agreed to with that agent, so you don’t create conflicting obligations. Have you had a chance to check your agreement with them?');
 if(/(?:one|single|just).{0,40}(?:home|house|property|showing)|(?:one|single).{0,12}tour/i.test(t)&&/agreement|commitment|sign/i.test(t))return result('09','We prefer to keep a first showing agreement narrow: one property and an agreed time, if the written terms allow it. Have you already signed an agreement with another agent?');
 if(/(?:move.in.ready|feedback|liked (?:the|my) (?:yard|kitchen)|buyers? (?:have been )?viewing)/i.test(t)&&/listing|my (?:home|house|property)|buyers?|showings?/i.test(t))return result('07','I look at three Ps: promotion, presentation and price. If people are coming through, promotion is working; condition feedback tells us to review presentation versus price. Would you consider updates, a credit or a price adjustment?');
 if(/(?:co.owner|joint owner|(?:dad|partner|spouse).*(?:absent|not here|won.t sign|can.t sign))/i.test(t)&&/list|sell|sign/i.test(t))return result('15','Listing authority and the signatures needed to sell depend on the title and your legal authority. Let’s verify that with the broker or title company before committing. Is your dad also on the deed?');
 if(/(?:cash offer|instant buyer|offerpad|instant.*offer)/i.test(t)&&/list|market|sell|take|accept/i.test(t))return result('12','A cash offer can be quicker, with fewer showings and possibly as-is terms. Listing may reach more buyers, but can take longer. Let’s compare the actual net after fees and repairs rather than just the offer prices. Is convenience or maximizing proceeds your priority?');
 if(/(?:online|website|zillow).{0,80}(?:worth|value|estimate)/i.test(t)&&/take home|net|proceeds|walk away/i.test(t))return result('02','An online estimate is only a starting point; recent like-for-like sales help establish a likely sale price. What you take home is that sale price minus payoffs, negotiated compensation, closing costs and credits. You can calculate that privately here.','proceeds');
 if(explicit.test(t)&&!/\b(?:not ready|don.t want|do not want|rather not)\b.{0,30}(?:look|see|browse|search)/i.test(t))return null;
 if(/(?:not in a hurry|no timeline|no rush|not rushing|not sure when|no set time)/i.test(t)&&/single.story|one.story|single.level/i.test(t)&&/pool/i.test(t))return result('01','A single-story home with a pool is what we sometimes call a unicorn. Waiting for the right one makes sense, but being financially ready means you can act when it appears. Have you started exploring preapproval yet?');
 if(/(?:no|not|don.t|rather not|do not).{0,45}(?:lender|loan officer)/i.test(t)&&/sav|cash|budget|afford/i.test(t))return result('13','We can work on this without contacting a lender. Keep closing costs and reserves in mind; the private calculator lets you enter your income and monthly debts to explore affordability. Would you like to start there?','dti');
 if(/(?:sav|cash|dollars|budget)/i.test(t)&&/preserv|not use|without using|not spend|keep (?:some|my)|every dollar|closing costs|seller help/i.test(t)&&/payment|month|budget|afford/i.test(t))return result('11','Let’s protect money for closing costs and reserves, not use it all for the down payment. Seller-paid costs or a lender-approved rate buydown may help, depending on the offer and loan. Is your monthly target the total including taxes, insurance and HOA fees?');
 if(/(?:partner|co.borrower|spouse|husband|wife).{0,100}(?:income|debt|car payment)|both incomes/i.test(t)&&/afford|calculat|income|debt/i.test(t))return result('16',ctx.localDtiUsed?'Let’s add your partner’s income and monthly debts to the numbers you already entered, without starting over.':'Let’s work with both incomes and recurring debts in the private calculator, keeping the numbers together.','combined-dti');
 if(/(?:sell|selling).{0,55}(?:first|before buying)|not ready to look at houses/i.test(t)&&/home|house|property/i.test(t))return result('17','Let’s focus on selling first. We can coordinate the home search once your home is under contract, if that’s what you want. Do you already have a target timeline for the sale?');
 if(/(?:experienced agent|another widget)/i.test(t)&&/agent|clients|widget/i.test(t))return result('14','ACE is designed to help consumers uncover questions they didn’t know to ask, so agents can have more useful conversations with better-prepared buyers and sellers. What part of your current client process would you most want it to help with?');
 if(/(?:better split|another brokerage)/i.test(t)&&/technology|tech|rebuild|tools/i.test(t))return result('19','A split is important, but so is the brokerage’s market presence and marketing support. ADT’s tools can complement your existing business without making you rebuild it around a widget. What support would actually help your business grow?');
 return null;
}
