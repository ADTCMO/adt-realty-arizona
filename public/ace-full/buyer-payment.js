// Browser-local payment intent and confirmed inputs. No personal financial
// figures are sent to the chat model or shared with the CRM.
function buyerPaymentRequest(t){return /\b(?:payments?|monthly mortgage|mortgage payments?)\b/i.test(t)&&/\b(?:what|see|show|estimate|calculate|work out|figure|look like|how much|on|at)\b/i.test(t)&&!/(?:afford|qualify|walk away|seller proceeds|net after|car payment|student loan)/i.test(t);}
function vaLoan(t){return /\b(?:v\.?\s*a\.?\s*(?:loan|financ(?:ing|e)|home loan|benefit|mortgage)|my v\.?a\.?|use (?:the |my )?v\.?a\.?|using (?:the |my )?v\.?a\.?)\b/i.test(t);}
function paymentPrice(raw,prices=[]){
 const t=String(raw||'');const m=t.match(/(?:\bat\b|\bon\b|\bprice(?:d)?(?: at| is| of)?\b|\bhome (?:at|for)\b)\s*\$?([\d,.]+)\s*(k|thousand)?\b/i)||t.match(/^\s*\$?([\d,.]+)\s*(k|thousand)?\s*(?:home|house)?[.! ]*$/i);
 if(!m)return {};
 let n=Number(m[1].replace(/,/g,''))*(m[2]?1000:1);
 if(!Number.isFinite(n)||n<=0)return {};
 if(n<5000&&n>=50){if(prices.includes(n*1000))return {price:n*1000};return {candidate:n*1000};}
 return n>=50000&&n<=5000000?{price:n}:{};
}
function paymentAmount(raw,expected){
 const t=String(raw||'').trim().toLowerCase().replace(/[’‘]/g,"'");
 if(/\b(?:no (?:money|cash|down payment)|nothing down|zero down|don't have to put (?:any )?money down|do not have to put (?:any )?money down|no money down)\b/.test(t)||expected==='down'&&/^(?:none|zero|no)[.! ]*$/.test(t))return {down:0};
 const pct=t.match(/\b(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:down|deposit)\b/);if(pct&&Number(pct[1])<100)return {downPct:+pct[1]};
 const formal=t.match(/\$?([\d,.]+)\s*(k|thousand)?\s*(?:down payment|down|deposit)\b/);
 const bare=expected==='down'?t.match(/^\$?([\d,.]+)\s*(k|thousand|%|percent)?[.! ]*$/):null;
 const m=formal||bare;if(m){const n=Number(m[1].replace(/,/g,''));if(Number.isFinite(n)&&n>=0){if(m[2]==='%'||m[2]==='percent'){if(n<100)return {downPct:n};}else return {down:n*(m[2]?1000:1)}}}return {};
}
function paymentTerms(raw,expected,latest){
 const t=String(raw||'').toLowerCase().replace(/[’‘]/g,"'");let out={};
 const r=t.match(/(?:\b(?:at|rate(?: of| is)?)\s*)(\d+(?:\.\d+)?)\s*(?:%|percent)?\b|\b(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:interest|rate)\b/);
 const bare=['rate','rateChoice','rateFamiliarity'].includes(expected)?t.match(/^\s*(\d+(?:\.\d+)?)\s*(?:%|percent)?[.! ]*$/):null;
 const rate=r?Number(r[1]||r[2]):bare?Number(bare[1]):null;
 if(rate!==null&&rate>=0&&rate<=25)out.rate=rate;
 if(/\b(?:use|go with|try|let.s use)\s+(?:(?:the |that |latest |current |today.s |published |national |example )+)?(?:rate|average)\b/.test(t)||expected==='rateChoice'&&/^(?:yes(?: please)?|yeah(?: please)?|sure|that works|okay|ok|please do)[.! ]*$/.test(t)){out.rate=latest.long;out.exampleRate=true;}
 const term=t.match(/\b(15|20|30)[ -]?(?:years?|yr)\b/);if(term)out.term=Number(term[1]);
 if(expected==='term'&&/^(?:yes(?: please)?|yeah(?: please)?|sure|okay|ok|30)[.! ]*$/.test(t))out.term=30;
 if(expected==='term'&&/^(?:15|20)[.! ]*$/.test(t))out.term=Number(t.match(/\d+/)[0]);
 return out;
}
function buyerPaymentDecision(raw,old={},opts={}){
 const t=String(raw||'').trim(),latest=opts.rateSnapshot||{date:'2026-12-24',long:7.21,short:6.59};
 const p={...old};
 if(p.active&&/\b(?:seller|sellers)\b.*\b(?:closing costs|closing fees|concessions)\b/i.test(t)){
  return {state:p,reply:'Possibly. ADT can help negotiate a seller credit toward closing costs, subject to the seller agreeing and your lender’s program limits. Would you like to explore those costs?'};
 }
 const isVA=vaLoan(t),isAsk=buyerPaymentRequest(t);
 const recap=Boolean(p.active&&/\b(?:down payment amount|down payment|my rate|my mortgage|my payment|already (?:gave|said|told)|what(?:'s| is) (?:it|that) going to be)\b/i.test(t)&&!/\b(?:closing costs|seller|afford|qualify|lender call|showing|tour)\b/i.test(t));
 const asksRate=/\b(?:today.s rate|current (?:mortgage |interest )?rates?|mortgage rates?|what(?:'s| is) (?:the |today.s )?(?:interest )?rate|rate today)\b/i.test(t)&&!/\buse (?:the |that |current |latest |today.s )*rate\b/i.test(t);
 const asksVADown=/^(?:so |well |okay |tell me |i want to know )*(?:how much|do i|do (?:you|we)|what|is (?:there|a))\b.*\b(?:put (?:money )?down|down payment)\b/i.test(t)&&(isVA||p.program==='VA');
 if(!p.active&&!isAsk&&!asksVADown)return null;
 if(/\b(?:walk away|seller proceeds|sell my|sell the|net after)\b/i.test(t))return null;
 const expected=p.next||'';
 const price=paymentPrice(t,opts.prices||[]);
 const zeroYes=expected==='down'&&p.program==='VA'&&/^(?:yes|yeah|sure|okay|ok|please do)[.! ]*$/i.test(t);
 const rateFamiliarity=expected==='rateFamiliarity'&&/^(?:yes|yeah|yep|sure|no|nope|not really|i don.t know|not sure)[.! ]*$/i.test(t);
 const isAnswer=Boolean(recap||rateFamiliarity||zeroYes||Object.keys(paymentAmount(t,expected)).length||Object.keys(paymentTerms(t,expected,latest)).length||asksRate||isVA||asksVADown||expected==='price'&&Object.keys(price).length||expected==='priceConfirm'&&/^(?:yes|no|correct|yeah|yep|sure|ok(?:ay)?|go ahead|sounds good|that works)[.! ]*$/i.test(t));
 if(!isAsk&&!isAnswer){
  if(/^(?:stop|no thanks|not now|cancel|never mind)[.! ]*$/i.test(t))return {state:{...p,active:false},reply:'No problem. We can come back to it anytime.'};
  return null;
 }
 p.active=true;
 if(isAsk){
  if(price.price&&price.price!==p.price){p.price=price.price;delete p.candidate;}
  else if(price.candidate&&price.candidate!==p.price){p.candidate=price.candidate;}
  else if(!p.price&&opts.selectedPrice)p.price=opts.selectedPrice;
 }else if(expected==='price'&&price.price)p.price=price.price;
 else if(expected==='price'&&price.candidate)p.candidate=price.candidate;
 if(expected==='priceConfirm'){
  if(/^(?:yes|correct|yeah|yep|sure|ok(?:ay)?|go ahead|sounds good|that works)[.! ]*$/i.test(t)){p.price=p.candidate;delete p.candidate;}
  else if(/^no[.! ]*$/i.test(t))delete p.candidate;
 }
 const priorVA=p.program==='VA';if(isVA&&!priorVA){p.program='VA';if(p.rate!==undefined){p.rateNeedsVAConfirmation=true;delete p.rate;delete p.exampleRate;delete p.rateOffered;}}
 const amount=paymentAmount(t,expected);if(zeroYes)amount.down=0;
 if(expected==='down'&&isVA&&/^\s*no\b/i.test(t))amount.down=0;
 if(amount.down!==undefined){p.down=amount.down;delete p.downPct;}
 else if(amount.downPct!==undefined){p.downPct=amount.downPct;delete p.down;}
 // Numbers like the purchase price may not also become a rate.
 if(!isAsk)Object.assign(p,paymentTerms(t,expected,latest));
 else {const both=paymentTerms(t,'',latest);if(both.term) p.term=both.term;if(/%|percent|\brate\b/i.test(t)&&both.rate!==undefined)Object.assign(p,both);}
 const explainVA='VA loans can allow zero down for eligible buyers; closing costs and a possible funding fee still matter.';
 if(asksVADown){
  return {state:p,reply:explainVA+' ADT’s Community Heroes program may also reward eligible veterans. Have you heard about it?',source:{label:'VA home purchase loans',url:'https://www.va.gov/housing-assistance/home-loans/loan-types/purchase-loan/'}};
 }
 if(rateFamiliarity&&/^(?:yes|yeah|yep|sure)/i.test(t)){p.next='rate';return {state:p,reply:'What interest rate should we use for the example?'};}
 if((asksRate||rateFamiliarity)&&p.rateNeedsVAConfirmation){p.next='rate';return {state:p,reply:'The available national average is for a conventional loan, not VA. Do you have a VA rate from your lender, or should we use a hypothetical rate you choose?'};}
 if(asksRate||rateFamiliarity){p.rateOffered=true;p.next='rateChoice';return {state:p,reply:'The '+latest.date+' national 30-year average was '+latest.long.toFixed(2)+'%. '+(p.program==='VA'?'A VA rate could differ. ':'Your rate may differ. ')+'Want to use that as an example?',source:{label:'Freddie Mac weekly average · Dec. 24',url:'https://www.freddiemac.com/pmms'}};}
 if(p.candidate){p.next='priceConfirm';return {state:p,reply:'Do you mean '+opts.money(p.candidate)+' for the purchase price?'};}
 if(!p.price){p.next='price';return {state:p,reply:(isVA&&!priorVA?explainVA+' ':'')+'What purchase price are you considering?'};}
 const down=p.down!==undefined?p.down:p.downPct!==undefined?p.price*p.downPct/100:undefined;
 if(down===undefined){p.next='down';return {state:p,reply:p.program==='VA'?explainVA+' Would you like me to illustrate zero down?':'Sure. How much were you thinking of putting down?'};}
 if(!(down>=0&&down<p.price)){delete p.down;delete p.downPct;p.next='down';return {state:p,reply:'That exceeds the purchase price. How much would you like to put down?'};}
 if(p.rate===undefined){
  if(p.rateNeedsVAConfirmation){p.next='rate';return {state:p,reply:(isVA&&!priorVA?explainVA+' ':'')+'Do you have a VA rate from your lender, or should we use a hypothetical rate you choose?'};}
  p.next=p.rateOffered?'rateChoice':'rateFamiliarity';
  const acknowledge=(isAsk||recap)&&p.price&&down!==undefined?'I have '+opts.money(p.price)+' with '+(p.downPct!==undefined?p.downPct+'%':opts.money(down))+' down. ':'';
  return {state:p,reply:(isVA&&!priorVA?explainVA+' ':'')+acknowledge+(p.rateOffered?'Shall we use the '+latest.long.toFixed(2)+'% national example, or your own quoted rate?':'Are you familiar with current mortgage rates?')};
 }
 delete p.rateNeedsVAConfirmation;
 if(!p.term){p.next='term';return {state:p,reply:'Shall we use a 30-year fixed term?'};}
 const payment=opts.monthly(p.price-down,p.rate,p.term);p.next='done';
 return {state:p,reply:'That’s approximately '+opts.money(payment)+' per month in principal and interest. '+(p.program==='VA'?'Taxes, insurance, HOA and any financed VA funding fee aren’t included.':'Taxes, insurance, HOA and any mortgage insurance aren’t included.'),card:{price:p.price,down,rate:p.rate,term:p.term,payment,program:p.program||'unspecified',notice:(p.exampleRate?'Illustrative national average, not a VA or lender quote. ':'Illustrative payment, not a lender quote. ')+'Closing costs and prepaid costs are separate; lender eligibility and actual terms vary.'}};
}
