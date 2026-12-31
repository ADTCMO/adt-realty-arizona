// Browser-local payment intent and confirmed inputs. No personal financial
// figures are sent to the chat model or shared with the CRM.
// Normalize spoken numbers only in the browser-local financing worksheet.
// A bare shorthand purchase price is still confirmed, never silently scaled.
function paymentNormalizeNumbers(raw){
 const words={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
 const small=Object.keys(words).join('|'),atoms=small+'|hundred|thousand|million';
 let t=String(raw||'').replace(/\b(\d+(?:\.\d+)?)\s+(thousand|million)\b/gi,(_,n,u)=>String(Number(n)*(u.toLowerCase()==='million'?1000000:1000))).replace(new RegExp('\\b('+small+') and (?:a )?half\\b','gi'),(_,w)=>String(words[w.toLowerCase()]+.5));
 t=t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten) point ((?:zero|one|two|three|four|five|six|seven|eight|nine)(?: (?:zero|one|two|three|four|five|six|seven|eight|nine)){0,2})\b/gi,(_,a,b)=>words[a.toLowerCase()]+'.'+b.toLowerCase().split(' ').map(w=>words[w]).join(''));
 return t.replace(new RegExp('\\b(?:'+atoms+')(?:(?:[ -]+(?:and[ -]+)?)(?:'+atoms+'))*\\b','gi'),value=>{
  const a=value.toLowerCase().split(/[ -]+/),w=a.filter(x=>x!=='and');
  const scale=w.at(-1)==='thousand'?1000:w.at(-1)==='million'?1000000:1,short=scale===1?w:w.slice(0,-1);
  const shorthand=short.length>=2&&short.length<=3&&words[short[0]]>=1&&words[short[0]]<=9&&words[short[1]]>=20&&words[short[1]]%10===0&&(short.length===2||words[short[2]]>=1&&words[short[2]]<=9);
  if(shorthand&&short.every(x=>Object.hasOwn(words,x)))return String((words[short[0]]*100+words[short[1]]+(words[short[2]]||0))*scale);
  let total=0,part=0;for(const x of w){if(Object.hasOwn(words,x))part+=words[x];else if(x==='hundred')part=(part||1)*100;else if(x==='thousand'||x==='million'){total+=(part||1)*(x==='thousand'?1000:1000000);part=0;}}
  return String(total+part);
 });
}
function buyerPaymentResume(t){return /\b(?:go back|return|resume|back)\b.{0,40}\b(?:mortgage|monthly|loan|house|home|my)?\s*payments?\b/i.test(t);}
function buyerPaymentRequest(t){return /\b(?:payments?|monthly mortgage|mortgage payments?)\b/i.test(t)&&/\b(?:what|see|show|estimate|calculate|work out|figure|look like|how much|on|at)\b/i.test(t)&&!/(?:afford|qualify|walk away|seller proceeds|net after|car payment|student loan|what should (?:i|we) (?:think about|know|consider)|how (?:do|should|can) (?:i|we) (?:decide|choose)|solar (?:lease|contract|payments?)|payments? (?:left |remaining )?(?:on|for) (?:the |a )?solar|(?:seller|buyer) (?:has to |must )?pay(?:s)? (?:for )?(?:the |a )?solar)/i.test(t);}
function conventionalLoan(t){return /\bconventional\b/i.test(t)&&/\b(?:loan|financ(?:ing|e)|mortgage|payment|instead|this time|switch|went|go with|use|using)\b/i.test(t);}
function vaLoan(t){return /\b(?:v\.?\s*a\.?\s*(?:loan|financ(?:ing|e)|home loan|benefit|mortgage)|my v\.?a\.?|use (?:the |my )?v\.?a\.?|using (?:the |my )?v\.?a\.?)\b/i.test(t);}
function paymentPrice(raw,prices=[]){
 const t=paymentNormalizeNumbers(raw);
 const clock=t.match(/\b(?:on|price(?: is| of)?|purchase price(?: is| of)?)\s*(?:a |an |the )?(\d{1,2}):(\d{2})\s*(?:dollar )?(?:home|house|property|purchase)\b/i);
 if(clock&&!/\b(?:a\.?m\.?|p\.?m\.?|appointment|showing|tour|tomorrow)\b/i.test(t)){const candidate=(Number(clock[1])*100+Number(clock[2]))*1000;if(candidate>=50000&&candidate<=5000000)return {candidate};}
 const m=t.match(/(?:\bat\b|\bon\b|\bprice(?:d)?(?: at| is| of)?\b|\bhome (?:at|for)\b)\s*(?:a |an |the )?\$?([\d,.]+)\s*(k|thousand)?\b/i)||t.match(/^\s*\$?([\d,.]+)\s*(k|thousand)?\s*(?:home|house)?[.! ]*$/i);
 if(!m)return {};
 let n=Number(m[1].replace(/,/g,''))*(m[2]?1000:1);
 if(!Number.isFinite(n)||n<=0)return {};
 if(n<5000&&n>=50){if(prices.includes(n*1000))return {price:n*1000};return {candidate:n*1000};}
 return n>=50000&&n<=5000000?{price:n}:{};
}
function paymentAmount(raw,expected){
 let t=paymentNormalizeNumbers(raw).trim().toLowerCase().replace(/[’‘]/g,"'").replace(/^(?:(?:yeah|yes|yep|okay|ok|sure|well|uh|um)[,. ]+)+/,'');
 // A rejected figure is not an input. Only an explicit later alternative
 // can replace it; otherwise re-ask rather than silently assuming a payment.
 const refused=/\b(?:can(?:not|'t)|could(?: not|n't)|don(?:'t| not)|do not|won't|would(?: not|n't)|rather not|not|never)\b.{0,56}\b(?:down|deposit)\b/i.test(t);
 if(refused&&!/\b(?:don't have to|do not have to) put (?:any )?money down\b/.test(t)){
  const replacement=t.split(/(?:[,;. ]+)(?:but(?: i)?|actually|instead|maybe|rather)\s+/i).slice(1).at(-1);
  if(!replacement||/\b(?:can't|cannot|don't|do not|no|not|won't)\b/i.test(replacement)||!/\d.*(?:down|deposit)\b/i.test(replacement))return {downRejected:true};
  t=replacement;
 }
 if(/\b(?:no (?:money|cash|down payment)|nothing down|zero down|don't have to put (?:any )?money down|do not have to put (?:any )?money down|no money down)\b/.test(t)||expected==='down'&&/^(?:none|zero|no)[.! ]*$/.test(t))return {down:0};
 const pct=t.match(/\b(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:down|deposit)\b/)||t.match(/\b(?:put(?:ting)? (?:a )?down|down payment (?:of|is))\s+(\d+(?:\.\d+)?)\s*(?:%|percent)\b/);if(pct&&Number(pct[1])<100)return {downPct:+pct[1]};
 const formal=t.match(/\$?([\d,.]+)\s*(k|thousand)?\s*(?:down payment|down|deposit)\b/)||t.match(/\b(?:put(?:ting)? (?:a )?down|down payment (?:of|is))\s+\$?([\d,.]+)\s*(k|thousand)?\b/);
 const bare=expected==='down'?t.match(/^(?:(?:use|make it)\s+)?\$?([\d,.]+)\s*(k|thousand|%|percent)?[.! ]*$/):null;
 const m=formal||bare;if(m){const n=Number(m[1].replace(/,/g,''));if(Number.isFinite(n)&&n>=0){if(m[2]==='%'||m[2]==='percent'){if(n<100)return {downPct:n};}else if(!formal&&!m[2]&&!/^\$/.test(t)&&n>0&&n<1000)return {downAmbiguous:n};else return {down:n*(m[2]?1000:1)}}}return {};
}
const ACE_NO_RATE_QUOTE='I don’t quote mortgage rates for individual borrowers. A licensed mortgage lender can provide current rates and terms for your situation.';
const ACE_LAST_VERIFIED_PMMS={date:'2026-12-31',long:7.25,short:6.63,url:'https://www.freddiemac.com/pmms'};
const ACE_LOAN_EXPERT_OFFER='Every situation is different, so I recommend speaking with a licensed loan expert. Would you like us to connect you with a loan officer?';
function localPublishedBenchmark(prompt){const b=ACE_LAST_VERIFIED_PMMS,age=Date.now()-Date.parse(b.date+'T00:00:00Z');if(age<0||age>10*86400000)return ACE_NO_RATE_QUOTE;const only15=/\b15[ -]year\b/i.test(prompt)&&!/\b30[ -]year\b/i.test(prompt),only30=/\b30[ -]year\b/i.test(prompt)&&!/\b15[ -]year\b/i.test(prompt);const rates=only15?'15-year fixed '+b.short.toFixed(2)+'%':only30?'30-year fixed '+b.long.toFixed(2)+'%':'30-year fixed '+b.long.toFixed(2)+'% and 15-year fixed '+b.short.toFixed(2)+'%';return 'The last verified Freddie Mac U.S. weekly conventional mortgage average I have, published '+b.date+', is '+rates+'. Two buyers may receive different terms based on credit, down payment and loan program. This is a public benchmark, not your personal rate quote.';}
const ACE_RATE_INPUT='What interest rate would you like me to use for your illustration?';
function paymentTerms(raw,expected){
 const t=paymentNormalizeNumbers(raw).toLowerCase().replace(/[’‘]/g,"'").replace(/^(?:(?:yeah|yes|yep|okay|ok|sure|well|uh|um)[,. ]+)+/,'');let out={};
 const r=t.match(/(?:\b(?:at|rate(?: of| is)?|(?:let's )?use|go with)\s*)(\d+(?:\.\d+)?)\s*(?:%|percent)?\b|\b(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:interest|rate)\b/);
 const bare=['rate','rateChoice','rateFamiliarity'].includes(expected)?t.match(/^\s*(\d+(?:\.\d+)?)\s*(?:%|percent)?[.! ]*$/):null;
 const rateFromDown=r&&(/\b(?:down|deposit)\b/i.test(t.slice(r.index+r[0].length,r.index+r[0].length+20))||expected==='down'&&!/\b(?:rate|interest)\b/i.test(r[0]));
 const rate=r&&!rateFromDown?Number(r[1]||r[2]):bare?Number(bare[1]):null;
 if(rate!==null&&rate>=0&&rate<=25){out.rate=rate;out.exampleRate=false;}
 const example=/\b(?:use|go with|try|let.s use)\s+(?:(?:the |that |latest |current |today.s |published |national |example |an |a |typical )+)?(?:rate|average)\b/.test(t)&&rate===null||expected==='rateChoice'&&/^(?:yes(?: please)?|yeah(?: please)?|sure|that works|okay|ok|please do)[.! ]*$/.test(t);
 const term=t.match(/\b(15|20|30)[ -]?(?:years?|yr)\b/);if(term)out.term=Number(term[1]);
 if(expected==='term'&&/^(?:yes(?: please)?|yeah(?: please)?|sure|okay|ok|30)[.! ]*$/.test(t))out.term=30;
 if(expected==='term'&&/^(?:15|20)[.! ]*$/.test(t))out.term=Number(t.match(/\d+/)[0]);
 if(example){delete out.rate;out.exampleRateUnavailable=true;}
 return out;
}

// Resolve corrections within one financing turn before extracting values.
// Rejected or alternative terms are questions, not new commitments.
function paymentHumanCorrection(raw,expected){
 const n=paymentNormalizeNumbers(raw).toLowerCase().replace(/[’‘]/g,"'");
 const field=/\b(?:rate|interest)\b|\b(?:percent|%)\b/.test(n)&&!/\bdown\b/.test(n)?'rate':/\b(?:years?|yr)\b/.test(n)?'term':/\b(?:down|deposit)\b/.test(n)?'down':expected==='price'?'price':null;
 const correction=/\b(?:no wait|actually|sorry|correction|instead|not|can.t|cannot|don.t|do not)\b/.test(n);
 if(!correction&&!/\b(?:either|or|maybe|not sure)\b/.test(n))return {text:raw};
 if(/\b(?:either|or)\b/.test(n)&&field&&[...n.matchAll(/\d+(?:\.\d+)?/g)].length>=2&&!/\b(?:or more|or less)\b/.test(n))return {clarify:field};
 if(/\b(?:va|conventional)\b/.test(n)&&/\b(?:don't|do not|not)\s+want\b/.test(n)){
  const positive=n.match(/\b(?:i |we )?(?:want|use|go with)\s+(?:the |a )?(conventional|va)\b/g);
  if(positive&&positive.length>=2&&/\bconventional|\bva\b/.test(positive.at(-1)))return {text:positive.at(-1)+' financing instead'};
  if(/\b(?:don't|do not|not)\s+want\s+(?:a |the )?va\b/.test(n))return {clarify:'program'};
 }
 if(!field)return {text:raw};
 if(field==='down'&&/\bbut\b/.test(n))return {text:raw};
 let t=n;
 const split=n.split(/\b(?:no wait|actually|sorry|correction)\b[, ]+/);
 if(split.length>1&&/\d/.test(split.at(-1)))t=split.at(-1);
 else {
  const tail=t.match(/^(.+?)\s+not\s+(.+)$/);
  if(tail&&/\d/.test(tail[1])&&/\d/.test(tail[2]))t=tail[1];
  else if(/^\s*(?:no\s+)?not\b/.test(t)){
   const nums=[...t.matchAll(/\$?\d[\d,.]*/g)];
   if(nums.length===2)t=t.slice(nums[1].index);
   else return {clarify:field};
  }else if(/\b(?:can't|cannot|couldn't|don't|do not|won't|rather not)\b/.test(t)&&/\d/.test(t))return {clarify:field};
 }
 if(t===n)return {text:raw};
 if(field==='rate'){const m=t.match(/\b(\d+(?:\.\d+)?)\s*(?:%|percent)\b/);if(m)return {text:'rate '+m[1]+' percent'};}
 if(field==='term'){const m=t.match(/\b(15|20|30)\b/);if(m)return {text:m[1]+' years'};}
 if(field==='price'){const m=t.match(/\$?[\d,.]+/);if(m)return {text:m[0]};}
 return {text:t};
}

// A temporary subsidy is not the note's interest rate. Never allow a
// step-up schedule to flow through the single-rate extractor.
function temporaryBuydownIntent(raw){
 const t=String(raw||'').replace(/[–—]/g,'-');
 return /\b(?:temporary|introductory|teaser|step[ -]?up)\b.{0,35}\b(?:rate|buy[ -]?down|payment)\b/i.test(t)
 ||/\b(?:[123]\s*-\s*[012](?:\s*-\s*1)?|two[ -]one|three[ -]two[ -]one|one[ -]zero)\s*(?:rate\s+)?buy[ -]?down\b/i.test(t)
 ||/\bbuy[ -]?down\b.{0,70}\b(?:first|second|third|initial)\s+(?:year|years|months)\b/i.test(t)
 ||/\b(?:starts?|starting|begins?|beginning)\b.{0,45}(?:%|\bpercent\b|\brate\b).{0,24}\b(?:first|initial)\s+(?:year|years|months)\b/i.test(t)
 ||(/(?:%|\bpercent\b).{0,30}\b(?:first|initial|1st)\s+(?:year|years|months)\b/i.test(t)&&/(?:%|\bpercent\b).{0,30}\b(?:second|third|2nd|3rd|thereafter|after that|remaining|rest)\b/i.test(t));
}
function temporaryBuydownDecision(raw,old,opts){
 const original=String(raw||'').replace(/[–—]/g,'-').replace(/\bthree[ -]two[ -]one(?=\s+(?:rate\s+)?buy[ -]?down)/gi,'3-2-1').replace(/\btwo[ -]one(?=\s+(?:rate\s+)?buy[ -]?down)/gi,'2-1').replace(/\bone[ -]zero(?=\s+(?:rate\s+)?buy[ -]?down)/gi,'1-0'),t=paymentNormalizeNumbers(original),source={label:'Fannie Mae · temporary interest rate buydowns',url:'https://selling-guide.fanniemae.com/sel/b2-1.4-04/temporary-interest-rate-buydowns'};
 const explain='A temporary buydown subsidizes your initial payments; it does not permanently reduce the mortgage note rate. For eligible Fannie Mae loans, lenders qualify borrowers at the note rate. Your lender should confirm the actual agreement, full payment and eligibility.';
 const ret=reply=>({state:{...old},reply,source,temporaryBuydown:true});
 if(!/\bbuy[ -]?down\b/i.test(original)||/\b(?:ARM|adjustable|variable|interest.only)\b/i.test(original))return ret('Those sound like changing payment terms, not one fixed rate for the full loan. Is this a temporary payment subsidy or an adjustable-rate loan? '+explain+' I won’t use the introductory rate as the permanent payment.');
 // Calculate only a fully stated, standard schedule (not an ARM or an
 // assumed interest rate). The previously confirmed worksheet stays intact.
 const kind=/\b3\s*-\s*2\s*-\s*1\s*(?:rate\s+)?buy[ -]?down\b/i.test(t)?3:/\b2\s*-\s*1\s*(?:rate\s+)?buy[ -]?down\b/i.test(t)?2:/\b1\s*-\s*0\s*(?:rate\s+)?buy[ -]?down\b/i.test(t)?1:0;
 const rates=[...t.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:percent|%)/gi)].filter(m=>!/^\s*(?:down|deposit)\b/i.test(t.slice(m.index+m[0].length,m.index+m[0].length+20))).map(m=>Number(m[1]));
 const termMatch=t.match(/\b(15|20|30)[ -]?(?:years?|yr)\b/i),term=termMatch?Number(termMatch[1]):old.term;
 const explicitPrice=paymentPrice(raw,opts.prices||[]),explicitDown=paymentAmount(raw,'');
 const price=explicitPrice.price??old.price;
 const down=explicitDown.down??(explicitDown.downPct!==undefined&&price?price*explicitDown.downPct/100:old.down!==undefined?old.down:old.downPct!==undefined&&price?price*old.downPct/100:undefined);
 const conflicting=explicitPrice.candidate!==undefined||explicitDown.downAmbiguous!==undefined||explicitDown.downRejected===true
 ||(/\b(?:purchase price|priced at|home price|house price|loan amount|borrow(?:ing)?|different home)\b/i.test(raw)&&!explicitPrice.price)
 ||(explicitPrice.price!==undefined&&explicitPrice.price!==old.price&&explicitDown.down===undefined&&explicitDown.downPct===undefined&&old.downPct===undefined);
 const noteRate=rates.at(-1);
 const statedFinal=/\b(?:note rate|permanent rate|full rate|thereafter|after that|for the rest|remaining (?:years?|term))\b/i.test(t);
 const standard=kind&&rates.length===kind+1&&rates.every((rate,i)=>rate>=0&&rate<=25&&Math.abs(rate-(noteRate-kind+i))<0.001);
 if(standard&&statedFinal&&!conflicting&&term&&price&&down>=0&&down<price&&!/\b(?:ARM|adjustable|variable|interest.only)\b/i.test(t)){
  const principal=price-down,parts=rates.map((r,i)=>(i===kind?'Year '+(kind+1)+' and thereafter':'Year '+(i+1))+': '+opts.money(opts.monthly(principal,r,term))+'/mo');
  return ret('For your '+opts.money(principal)+' loan over '+term+' years, your illustrative principal and interest payments with the temporary subsidy would be: '+parts.join('; ')+'. These exclude taxes, insurance, HOA and any mortgage insurance. '+explain);
 }
 return ret(explain+(/\b(?:starts?|starting|payment|calculate|estimate|offering|offer)\b/i.test(t)?' To compare the amounts, I need the actual permanent note rate, the temporary payment schedule and loan term.':''));
}
function buyerPaymentDecision(raw,old={},opts={}){
 let t=String(raw||'').trim();
 const p={...old};
 if(p.exampleRate){delete p.rate;delete p.exampleRate;p.next='rate';}delete p.rateOffered;
 if(temporaryBuydownIntent(raw))return temporaryBuydownDecision(raw,p,opts);
 if(p.active){
  const correction=paymentHumanCorrection(t,p.next);
  if(correction.clarify){
   const field=correction.clarify;
   const prompts={rate:'What interest rate should we use instead?',term:'Which loan term would you like to use?',down:'How much would you like to put down instead?',price:'Which purchase price should I use?',program:'Which loan program would you prefer to use?'};
   if(field!=='program')p.next=field;
   return {state:p,reply:prompts[field]};
  }
  t=correction.text;
 }

 if(p.active&&/\b(?:seller|sellers)\b.*\b(?:closing costs|closing fees|concessions)\b/i.test(t)){
  return {state:p,reply:'Possibly. ADT can help negotiate a seller credit toward closing costs, subject to the seller agreeing and your lender’s program limits. Would you like to explore those costs?'};
 }
 const isVA=vaLoan(t),isConventional=conventionalLoan(t),isAsk=buyerPaymentRequest(t)||buyerPaymentResume(t);
 const recap=Boolean(p.active&&/\b(?:down payment amount|down payment|my rate|my mortgage|my payment|already (?:gave|said|told)|what(?:'s| is) (?:it|that) going to be)\b/i.test(t)&&!/\b(?:closing costs|seller|afford|qualify|lender call|showing|tour)\b/i.test(t));
 const asksRate=/\b(?:today.s rate|current (?:mortgage |interest )?rates?|mortgage rates?|what(?:'s| is) (?:the |today.s )?(?:interest )?rate|rate today)\b/i.test(t)&&!/\buse (?:the |that |current |latest |today.s )*rate\b/i.test(t);
 const asksVADown=/^(?:so |well |okay |tell me |i want to know )*(?:how much|do i|do (?:you|we)|what|is (?:there|a))\b.*\b(?:put (?:money )?down|down payment)\b/i.test(t)&&(isVA||p.program==='VA');
 if(!p.active&&!isAsk&&!asksVADown)return null;
 if(/\b(?:walk away|seller proceeds|sell my|sell the|net after)\b/i.test(t))return null;
 const expected=p.next||'';
 const price=paymentPrice(t,opts.prices||[]);
 const zeroYes=expected==='down'&&p.program==='VA'&&/^(?:yes|yeah|sure|okay|ok|please do|that sounds good|that works|yes that sounds good|yeah that'd be great|yeah that’d be great)[.! ]*$/i.test(t);
 const rateFamiliarity=expected==='rateFamiliarity'&&/^(?:yes|yeah|yep|sure|no|nope|not really|i don.t know|not sure)[.! ]*$/i.test(t);
 const noRateKnown=['rate','rateChoice','rateFamiliarity'].includes(expected)&&/^(?:i (?:don.t|do not) know(?: the rate)?|not sure(?: what rate)?|no idea|whatever (?:the )?rate|you pick|you choose|what do you suggest|give me a rate|no)[.!? ]*$/i.test(t);
 if(noRateKnown){p.next='rate';return {state:p,reply:ACE_NO_RATE_QUOTE+' If you don’t have a rate yet, we can leave the calculation until you do.'};}
 const isAnswer=Boolean(recap||rateFamiliarity||zeroYes||Object.keys(paymentAmount(t,expected)).length||Object.keys(paymentTerms(t,expected)).length||asksRate||isVA||isConventional||asksVADown||expected==='price'&&Object.keys(price).length||expected==='priceConfirm'&&/^(?:yes|no|nope|nah|correct|yeah|yep|sure|ok(?:ay)?|go ahead|sounds good|that sounds good|that works|you got it)[.! ]*$/i.test(t));
 if(!isAsk&&!isAnswer){
  if(/^(?:stop|no thanks|not now|not right now|nah not right now|cancel|never mind|maybe later)[.! ]*$/i.test(t))return {state:{...p,active:false},reply:'No problem. We can come back to it anytime.'};
  return null;
 }
 p.active=true;
 if(isAsk){
  if(price.price&&price.price!==p.price){p.price=price.price;delete p.candidate;}
  else if(price.candidate&&price.candidate!==p.price){p.candidate=price.candidate;}
  else if(/\b(?:on|for) (?:that|this) (?:one|home|house|property)\b/i.test(t)&&!buyerPaymentResume(t)){delete p.price;delete p.candidate;if(opts.selectedPrice)p.price=opts.selectedPrice;}
  else if(!p.price&&opts.selectedPrice)p.price=opts.selectedPrice;
 }else if(expected==='price'&&price.price)p.price=price.price;
 else if(expected==='price'&&price.candidate)p.candidate=price.candidate;
 if(expected==='priceConfirm'){
  if(/^(?:yes|correct|yeah|yep|sure|ok(?:ay)?|go ahead|sounds good|that sounds good|that works|you got it)[.! ]*$/i.test(t)){p.price=p.candidate;delete p.candidate;}
  else if(/^(?:no|nope|nah)[.! ]*$/i.test(t))delete p.candidate;
 }
 const priorVA=p.program==='VA';
 const requestedProgram=isVA&&!isConventional?'VA':isConventional&&!isVA?'conventional':null;
 if(requestedProgram&&requestedProgram!==p.program){const previousProgram=p.program;const hadRate=p.rate!==undefined;p.program=requestedProgram;if(previousProgram||hadRate){delete p.rate;delete p.exampleRate;delete p.rateOffered;delete p.down;delete p.downPct;delete p.rateNeedsVAConfirmation;if(requestedProgram==='VA'&&hadRate)p.rateNeedsVAConfirmation=true;}}
 const amount=paymentAmount(t,expected);if(zeroYes)amount.down=0;
 if(amount.downRejected){delete p.down;delete p.downPct;p.next='down';return {state:p,reply:'No problem. How much were you thinking of putting down instead?'};}
 if(amount.downAmbiguous!==undefined){p.next='down';return {state:p,reply:'Did you mean a percentage down or a dollar amount?'};}
 if(expected==='down'&&isVA&&/^\s*no\b/i.test(t))amount.down=0;
 if(amount.down!==undefined){p.down=amount.down;delete p.downPct;}
 else if(amount.downPct!==undefined){p.downPct=amount.downPct;delete p.down;}
 // Numbers like the purchase price may not also become a rate.
 const priorTerm=p.term;const terms=paymentTerms(t,isAsk?'':expected);
 if(!isAsk)Object.assign(p,terms);
 else {if(terms.term)p.term=terms.term;if(/%|percent|\brate\b|\baverage\b/i.test(t)&&terms.rate!==undefined)Object.assign(p,terms);}
 if(terms.exampleRateUnavailable){delete p.rate;delete p.exampleRate;delete p.exampleRateUnavailable;p.next='rate';return {state:p,reply:ACE_NO_RATE_QUOTE+' '+ACE_RATE_INPUT};}
 const explainVA='VA loans can allow zero down for eligible buyers; closing costs and a possible funding fee still matter.';
 if(asksVADown){
  return {state:p,reply:explainVA+' ADT’s Community Heroes program may also reward eligible veterans. Have you heard about it?',source:{label:'VA home purchase loans',url:'https://www.va.gov/housing-assistance/home-loans/loan-types/purchase-loan/'}};
 }
 if(rateFamiliarity&&/^(?:yes|yeah|yep|sure)/i.test(t)){p.next='rate';return {state:p,reply:'What interest rate should we use for the example?'};}
 if(asksRate||rateFamiliarity){p.next='rate';return {state:p,reply:ACE_NO_RATE_QUOTE+' '+ACE_RATE_INPUT};}
 if(p.candidate){p.next='priceConfirm';return {state:p,reply:'Do you mean '+opts.money(p.candidate)+' for the purchase price?'};}
 if(!p.price){p.next='price';return {state:p,reply:(isVA&&!priorVA?explainVA+' ':'')+'What purchase price are you considering?'};}
 const down=p.down!==undefined?p.down:p.downPct!==undefined?p.price*p.downPct/100:undefined;
 if(down===undefined){p.next='down';return {state:p,reply:p.program==='VA'?explainVA+' Would you like me to illustrate zero down?':'Sure. How much were you thinking of putting down?'};}
 if(!(down>=0&&down<p.price)){delete p.down;delete p.downPct;p.next='down';return {state:p,reply:'That exceeds the purchase price. How much would you like to put down?'};}
 if(p.rate===undefined){
  if(p.rateNeedsVAConfirmation){p.next='rate';return {state:p,reply:(isVA&&!priorVA?explainVA+' ':'')+'Do you have a VA rate from your lender, or should we use a hypothetical rate you choose?'};}
  p.next='rate';
  const acknowledge=(isAsk||recap)&&p.price&&down!==undefined?'I have '+opts.money(p.price)+' with '+(p.downPct!==undefined?p.downPct+'%':opts.money(down))+' down. ':'';
  return {state:p,reply:(isVA&&!priorVA?explainVA+' ':'')+acknowledge+ACE_RATE_INPUT};
 }
 delete p.rateNeedsVAConfirmation;
 if(!p.term){p.next='term';return {state:p,reply:'Shall we use a 30-year fixed term?'};}
 const payment=opts.monthly(p.price-down,p.rate,p.term);p.next='done';
 return {state:p,reply:'That’s approximately '+opts.money(payment)+' per month in principal and interest. '+(p.program==='VA'?'Taxes, insurance, HOA and any financed VA funding fee aren’t included.':'Taxes, insurance, HOA and any mortgage insurance aren’t included.'),card:{price:p.price,down,rate:p.rate,term:p.term,payment,program:p.program||'unspecified',notice:'Illustrative payment using your stated rate, not a lender quote. '+'Closing costs and prepaid costs are separate; lender eligibility and actual terms vary.'}};
}
