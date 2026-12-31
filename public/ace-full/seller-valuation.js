// Browser-local RPR bridge. Shared by text and voice; no address sent to AI.
const RPR_ORIGIN='https://aceseller.adtrealtyaz.com';
const US=Object.fromEntries('alabama:AL,alaska:AK,arizona:AZ,arkansas:AR,california:CA,colorado:CO,connecticut:CT,delaware:DE,district of columbia:DC,florida:FL,georgia:GA,hawaii:HI,idaho:ID,illinois:IL,indiana:IN,iowa:IA,kansas:KS,kentucky:KY,louisiana:LA,maine:ME,maryland:MD,massachusetts:MA,michigan:MI,minnesota:MN,mississippi:MS,missouri:MO,montana:MT,nebraska:NE,nevada:NV,new hampshire:NH,new jersey:NJ,new mexico:NM,new york:NY,north carolina:NC,north dakota:ND,ohio:OH,oklahoma:OK,oregon:OR,pennsylvania:PA,rhode island:RI,south carolina:SC,south dakota:SD,tennessee:TN,texas:TX,utah:UT,vermont:VT,virginia:VA,washington:WA,west virginia:WV,wisconsin:WI,wyoming:WY,puerto rico:PR'.split(',').map(x=>x.split(':')));
const stateRx=new RegExp('(?:^|[ ,])('+[...Object.keys(US).sort((a,b)=>b.length-a.length),...Object.values(US)].join('|')+')\\s*,?\\s*(\\d{5}(?:-\\d{4})?)?$','i');
const digitWords={zero:'0',oh:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9'};
// Only recognize credible street fragments, not bedroom counts, budgets or timing numbers.
function credibleStreetStart(raw){
 const text=String(raw||'');
 const matches=[...text.matchAll(/\b(\d{1,8})\s+(?=[A-Za-z])/g)];
 const suffix=/\b(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|court|ct|lane|ln|way|boulevard|blvd|place|pl|trail|trl|parkway|pkwy|terrace|ter|highway|hwy|loop|path|walk|row|square|sq)\b/i;
 for(const m of matches){
  const phrase=text.slice(m.index+m[0].length).split(/[,;!?]/)[0].trim();
  if(/^(?:bed(?:room)?s?|bath(?:room)?s?|stor(?:y|ies)|levels?|floors?|car(?:s)?|garage|square|sq(?:\.?\s*ft)?|feet|months?|weeks?|days?|years?|thousand|million|dollars?|percent|hundred|k\b|m\b|pm\b|am\b|and\b|or\b|to\b)\b/i.test(phrase))continue;
  const explicit=/\b(?:address(?:\s+is)?|located at|home at|property at|house at)\s*$/i.test(text.slice(0,m.index));
  if(suffix.test(phrase)||/^(?:north|south|east|west|n|s|e|w|ne|nw|se|sw)\s+[A-Za-z]/i.test(phrase)||explicit)return m.index;
 }
 return -1;
}
function asksAddressReadback(raw){
 return /\b(?:part of (?:the |my |an )?address|what (?:address|street|city|state|zip)(?:\s+(?:do you have|did you hear|did you get|have you got|did you capture))?|what did you (?:hear|get|capture)|read (?:the |my |that )?address back|repeat (?:the |my )?address|i (?:haven.t|didn.t|did not) (?:give|tell|say|provide|enter)(?: you)? (?:an?|the|my|any of the)?\s*(?:address|anything))\b/i.test(String(raw||''));
}
function looksLikeAddressContinuation(raw){
 const text=String(raw||'').trim();
 if(asksAddressReadback(text)||/\b(?:what|why|how|did|do|you|i|my|don't|not|no|yes|please|want|need|think|sell|buy|bedrooms?|baths?|timeline|roof|pool)\b/i.test(text))return false;
 return /^[A-Za-z][A-Za-z .,'-]{0,65}(?:\s+\d{5}(?:-\d{4})?)?$/.test(text)||/^(?:zip(?: code)?\s*)?\d{5}(?:-\d{4})?$/i.test(text)||/^(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)(?:[ ,]+(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)){4}$/i.test(text);
}
function cleanSellerAddress(raw){
 let t=String(raw||'').trim();
 // ASR commonly spells a street number one digit at a time. Only combine
 // consecutive digit words when followed by a credible street phrase.
 t=t.replace(/\b((?:zero|oh|one|two|three|four|five|six|seven|eight|nine)(?:[ ,-]+(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)){1,7})\s+(?=[A-Za-z][A-Za-z .'-]{0,100}\b(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Circle|Cir|Court|Ct|Lane|Ln|Way|Boulevard|Blvd|Place|Pl|Trail|Trl|Parkway|Pkwy|Terrace|Ter|Loop)\b)/ig,(_,words)=>words.toLowerCase().split(/[ ,-]+/).map(w=>digitWords[w]).join('')+' ');
 const streetStart=credibleStreetStart(t);if(streetStart>=0)t=t.slice(streetStart);
 // Strip conversational suffixes without changing the address itself.
 return t.replace(/\s+located\s+in\s+(?=[A-Za-z])/ig,', ').replace(/\s+(?:it(?:['’]s| is)|that(?:['’]s| is))\s+in\s+(?=[A-Za-z])/ig,', ').replace(/\s*[,;.!?]?\s+(?:i (?:need|want|would like|am looking|would love)|can you|could you|please (?:get|find|tell|give|estimate)|what(?:'s| is| would be)|how much|tell me)\b.*$/i,'').replace(/\s+(?:(?:is|would be|might be|could be)\s+)?(?:worth|valued at|estimated at)\s*[.!?]*$/i,'').replace(/\s+in\s+(?=[A-Za-z])/ig,', ').trim();
}
function parseSellerAddress(raw){
 let t=cleanSellerAddress(raw).replace(/[.!?]+$/,'').replace(/\b(?:zip code|zip is|zip)\b/ig,' ').replace(/\s+/g,' ').replace(/(?:,?\s+)(?:usa|united states)$/i,'').trim();
 t=t.replace(/\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)(?:[ ,]+(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)){4}$/i,x=>x.toLowerCase().split(/[ ,]+/).map(w=>digitWords[w]).join(''));
 t=t.replace(/\b(\d)(?:[ ,]+\d){4}$/,x=>x.replace(/[ ,]/g,''));
 const start=credibleStreetStart(t);if(start<0)return null;t=t.slice(start);
 const m=t.match(stateRx);if(!m)return null;
 const prefix=t.slice(0,m.index).trim().replace(/,+$/,'');
 // Require a street name and city, without guessing either. Street suffix is used only for parsing, never for validation.
 const split=prefix.match(/^(\d{1,8}\s+.+?\b(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|court|ct|lane|ln|way|boulevard|blvd|place|pl|trail|trl|parkway|pkwy|terrace|ter|highway|hwy|loop|path|walk|row|square|sq)(?:\s+(?:N|S|E|W|NE|NW|SE|SW))?(?:\s+(?:apt|unit|#)\s*[\w-]+)?)\s*,?\s+([A-Za-z][A-Za-z .'-]+)$/i);
 let street,city;if(split){street=split[1];city=split[2]}else{const fields=prefix.split(',').map(x=>x.trim()).filter(Boolean);if(fields.length!==2)return null;[street,city]=fields;if(!/^\d+\s+[\w .'-]+$/.test(street)||!/[A-Za-z]{2,}/.test(city))return null;}
 const state=US[m[1].toLowerCase()]||m[1].toUpperCase();if(!city||street.length<5)return null;
 return [street,city,state+(m[2]?' '+m[2]:'')].join(', ');
}
// Natural speech may use “evaluation” instead of “valuation”. Route the
// property-value goal locally rather than asking the generic AI to accept an address.
function sellerValuationLanguage(raw,knownSeller=false){
 const t=String(raw||'').toLowerCase().replace(/[’‘]/g,"'");
 const property=/\b(?:home|house|property|address|real estate)\b/.test(t);
 const conflicting=/\b(?:mortgage|payments?|interest rates?|closing costs?|insurance|taxes|repairs?|commission|net proceeds|comparables?|cma|market analysis|inspection|inspect|agent|brokerage|neighborhood|risk|offer)\b/.test(t);
 if(conflicting)return false;
 if(/\b(?:evaluation|evaluate|evaluated|evaluating|valuation|valuate|valuated|valuating|appraisal|appraise)\b/.test(t)&&(property||knownSeller)&&!/\b(?:what (?:is|are)|what does|how does|difference between|definition of)\b.*\b(?:evaluation|valuation|appraisal)\b/.test(t))return true;
 if(knownSeller&&/\b(?:i|we)\s+(?:can|could|will|would like to|want to|need to)\s+(?:give|tell|share|provide|send)(?:\s+(?:you|us))?\s+(?:(?:the|my|our|an?|that)\s+)?(?:property\s+|street\s+)?address\b/.test(t))return true;
 return false;
}
// An explicitly requested value of one's current home is a different goal
// from seeing a listed property, even if speech says "see ... first".
function explicitOwnerValuation(raw){
 const t=String(raw||'').replace(/[’‘]/g,"'");
 if(/\b(?:don.t want|do not want|not interested in|no need for)\b.{0,30}\b(?:estimate|valuation|appraisal)\b/i.test(t))return false;
 if(/\b(?:mortgage payment|closing costs|net proceeds|insurance|taxes|market analysis|CMA|comparables|repair|upgrade|pool|roof|appraisal process)\b/i.test(t))return false;
 const own=/\b(?:my|our)\s+(?:(?:current|existing|own)\s+)?(?:home|house|property)(?:['’]?s)?\b/i;
 return own.test(t)&&/\b(?:worth|valu(?:e|ation|ed)|estimate|apprais(?:al|e)|what.*sell for)\b/i.test(t)&&/\b(?:what|how much|want|need|like|show|see|find|tell|get|give|know|estimate|valuation|appraise)\b/i.test(t);
}
function wantsSellerEstimate(t,knownSeller=false){const text=String(t||'');if(/\b(?:do not|don.t|not interested in|no need for)\b.{0,35}\b(?:estimate|valuation|appraisal)\b/i.test(text)||/\b(?:what does|what is|what are|definition of)\b.{0,40}\b(?:appraisal|valuation|estimate)\b/i.test(text)&&!/\b(?:my|our)\b/i.test(text)||/\b(?:will|does|would|how does|how will)\b.{0,50}\b(?:roof|repair|remodel|upgrade|improvement|flooring|countertops|cabinets|landscaping)\b.{0,50}\b(?:value|worth)\b/i.test(text))return false;if(explicitOwnerValuation(t))return true;if(sellerValuationLanguage(text,knownSeller))return true;if(/(?:mortgage|payments?|interest rates?|closing costs?)/i.test(text)&&!/(?:home|house|property)\s+(?:valu(?:e|ation)|worth)/i.test(text))return false;if((knownSeller||partialSellerAddress(text))&&/\b(?:estimate|estimated|valuation|appraisal|worth|value|price assessment)\b/i.test(text)&&!/\b(?:insurance|taxes|repairs|commission|net proceeds|closing costs|comparables|cma)\b/i.test(text))return true;if(/\b(?:valuation|appraisal)\b/i.test(text)&&/\b(?:my|our|home|house|property|address|estimate|need|want|give|get|find|pull|how much|rpr)\b/i.test(text))return true;if(/\b(?:my|our)\s+(?:house|home|property)\b/i.test(text)&&/\b(?:worth|value|valued|estimate|appraisal)\b/i.test(text))return true;return /(?:what(?:'s| is| would be)?\s+(?:my|our|the|this)\s+(?:home|house|property)\s+(?:worth|value)|(?:home|house|property)\s+(?:value|valuation|worth|estimate)|(?:value|worth)\s+of\s+(?:my|our|the|this)\s+(?:home|house|property)|(?:estimate|appraise|valuate|valuation|rpr)\s+(?:my|our|the|this|a|for|on|at|home|house|property)|how much (?:is|could|can|would).*(?:home|house|property).*(?:worth|sell|value)|(?:what|how much).*(?:sell|sale price).*(?:my|our)\s+(?:home|house|property)|\b(?:rpr|home valuation|seller estimate)\b)/i.test(t)&&!/(?:payment|mortgage|interest rate|closing costs)/i.test(t)}
function partialSellerAddress(raw){
 const t=cleanSellerAddress(raw);const start=credibleStreetStart(t);return start<0?'':t.slice(start).replace(/[.!?]+$/,'').trim();
}
function missingSellerAddressPrompt(partial){
 const p=String(partial||'').trim();
 if(!p||credibleStreetStart(p)<0)return 'What’s the property’s street address, city and state?';
 if(parseSellerAddress(p)&&!/(?:\b\d{5}(?:-\d{4})?)$/.test(p))return 'What is the ZIP code for that address?';
 const tail=p.match(/\b(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|court|ct|lane|ln|way|boulevard|blvd|place|pl|trail|trl|parkway|pkwy|terrace|ter|highway|hwy|loop|path|walk|row|square|sq)\b(?:\s*,?\s*(.*))?$/i);
 if(tail&&tail[1]?.trim()&&!stateRx.test(p))return 'What state is that city in?';
 return 'What are the city and state?';
}
function sellerAddressReadback(partial,address=''){
 const heard=String(partial||address||'').trim();
 if(!heard||credibleStreetStart(heard)<0)return {text:'I haven’t captured an address yet. What’s the property’s street address, city and state?',spokenFallback:null};
 const follow=partial?missingSellerAddressPrompt(partial):'Is that correct?';
 return {text:'I heard '+heard+'. '+follow,spokenFallback:'I’ve put the address I heard in the chat. '+follow};
}
function sellerStatusReply(status){
 switch(status){
 case 'success':return 'Here’s your free estimate. For more accurate pricing, would you like us to prepare a market analysis and email it to you?';
 case 'not_found':return 'I couldn’t find that property. Could you double-check the address and ZIP code?';
 case 'no_estimate':return 'An automated estimate isn’t available. Would you like us to prepare a free market analysis?';
 case 'timeout':return 'The estimator is taking longer than expected. Would you like to try again?';
 default:return 'I couldn’t get an estimate. Could you double-check the address or try another property?';
 }
}

// Mike's Phoenix CMA process: general guidance only; no property data or prices are generated.
function sellerCmaMethodReply(t,knownSeller=false){
 const x=String(t||'');
 if(!/\b(?:cma|comparables?|comps|comparative market analysis|market analysis|appraisal|appraiser|home value|home valuation|pool|roof|air conditioning|hvac|waterfront|golf.course|premium lot|square foot|single.story|two.story)\b/i.test(x))return null;
 if(!/^(?:\s*(?:what|how|why|does|do|can|could|would|will|is|are|tell me|explain)\b)/i.test(x)&&!/[?]$/.test(x))return null;
 if(/\b(?:please (?:prepare|send|make)|(?:can|could|would) you (?:please )?(?:prepare|make|send|get|run|do) (?:me )?(?:a |the |my )?(?:cma|comps|market analysis|comparative market analysis)|(?:give|show) me (?:a |the |my )?(?:cma|comps|market analysis)|\d{2,8}\s+[A-Za-z])\b/i.test(x))return null;
 if(/\b(?:pool|roof|air conditioning|hvac|updates?|improvements?|renovat(?:ed|ion)|premium lot|waterfront|golf.course)\b/i.test(x)&&knownSeller){
  return 'Features and condition matter. We compare nearby sales with and without those features, including the pool, roof and AC age, updates, and lot or view; we don’t apply a fixed premium. What’s changed at your home since you bought it?';
 }
 if(/\b(?:range|accurate|accuracy|appraisal|appraiser|estimate)\b/i.test(x)&&/\b(?:cma|comps|comparables?|market analysis|appraisal|appraiser)\b/i.test(x))return 'An automated estimate is a starting point. A CMA uses comparable closed sales and the property’s actual condition to suggest a range. An agent should see the home before giving a confident listing recommendation.';
 if(/\b(?:cma|comps|comparables?|comparative market analysis|market analysis)\b/i.test(x))return 'We start in your subdivision and look for homes like yours, ideally the same model and story count, with sales from the last three months. If there aren’t enough, we widen the search and account for condition, upgrades and premium lots. Would you like us to prepare a free market analysis?';
 return null;
}

// Seller facts stay in the widget until the visitor reviews a consented test request.
// Every field is either self-reported or explicitly unknown; they never modify the provider AVM.
const SELLER_FACT_KEYS=['beds','baths','stories','pool','garage','basement'];
const SELLER_FACT_LABELS={beds:'Bedrooms',baths:'Bathrooms',stories:'Stories',pool:'Pool',garage:'Garage spaces',basement:'Basement'};
const sellerNumberWords={zero:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',single:'1',double:'2'};
function normalizeSellerNumbers(raw){
 return String(raw||'').toLowerCase().replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,w=>sellerNumberWords[w]).replace(/\b(\d+)\s+(?:and\s+)?(?:a\s+)?half\b/g,'$1.5').replace(/\b(\d+)\s*(?:½|1\/2)\b/g,'$1.5');
}
function collectSellerFacts(raw,facts={},expected=''){
 const chunks=String(raw||'').split(/\b(?:actually|sorry|correction|rather|instead)[:, ]+/i).map(x=>x.trim()).filter(Boolean);
 if(chunks.length>1)return chunks.reduce((p,x)=>collectSellerFacts(x,p,expected),facts);
 const t=normalizeSellerNumbers(raw), next={...facts};
 const put=(key,value)=>{if(value!==undefined&&value!==null&&String(value).trim())next[key]=String(value).slice(0,30);};
 const count=(m,key,max=30)=>{if(m&&Number(m[1])>=0&&Number(m[1])<=max)put(key,m[1]);};
 count(t.match(/\b(\d{1,2}(?:\.\d+)?)\s*[- ]?\s*(?:bedrooms?|beds?)\b/),'beds');
 count(t.match(/\b(\d{1,2}(?:\.\d+)?)\s*[- ]?\s*(?:bathrooms?|baths?)\b/),'baths');
 const story=t.match(/\b(\d{1,2})\s*[- ]?\s*(?:stor(?:y|ies)|levels?|floors?)\b/);
 if(story)count(story,'stories',10);else if(/\b(?:single[- ](?:story|level)|one[- ]story|ranch)\b/.test(t))put('stories','1');
 if(/\b(?:no|without|doesn.t have|do not have|don.t have)\s+(?:a\s+)?basement\b/.test(t))put('basement','No');
 else if(/\b(?:finished|fully finished)\s+basement\b/.test(t)&&!/\bunfinished\s+basement\b/.test(t))put('basement','Finished');
 else if(/\bunfinished\s+basement\b/.test(t))put('basement','Unfinished');
 else if(/\bbasement\b/.test(t)&&!/\b(?:basement homes?|what is|do you|does it|is there)\b/.test(t))put('basement',next.basement||'Yes; finish not confirmed');

 if(/\b(?:no|without|doesn.t have|do not have|don.t have|not a)\s+(?:(?:a|private|swimming)\s+)*pool\b|\b(?:only|just)\s+(?:a\s+)?(?:community|shared|hoa) pool\b/.test(t)||expected==='pool'&&/\b(?:community|shared|hoa) pool\b/.test(t)&&!/\b(?:private|our own|my own) pool\b/.test(t))put('pool','No');
 else if(/\b(?:has|have|with|yes(?:,? it has)?)\s+(?:(?:a|private|swimming)\s+)*pool\b|\b(?:private|swimming|heated|diving|play) pool\b|\b(?:has|have|with)\b[^.!?]{0,90}\b(?:and|plus|also)\s+(?:a\s+)?pool\b/.test(t)&&!/\b(?:community|shared|hoa) pool\b/.test(t))put('pool','Yes');
 if(/\bno (?:car )?garage\b|\bno garage spaces?\b|\bstreet parking only\b/.test(t))put('garage','0');
 else count(t.match(/\b(\d{1,2})\s*(?:-\s*)?(?:car(?:s)?\s+(?:garage|spaces?)|garage\s+spaces?|carport\s+spaces?)\b/),'garage',20);
 if(expected==='bedsBaths'&&!next.beds&&!next.baths){const m=t.match(/^\s*(\d{1,2})(?:\s*(?:and|,|\/|by)\s*)(\d{1,2}(?:\.\d+)?)\s*[.!?]?$/);if(m){put('beds',m[1]);put('baths',m[2]);}}
 if(expected==='bedsBaths'&&/^(?:\s*\d{1,2}\s*[.!]?\s*)$/.test(t)&&!next.beds)put('beds',t.match(/\d+/)[0]);
 if(['beds','baths','stories','garage'].includes(expected)&&/^\s*\d{1,2}(?:\.\d+)?\s*(?:cars?|spaces?|floors?|levels?)?\s*[.!]?\s*$/.test(t)&&!next[expected])put(expected,t.match(/\d{1,2}(?:\.\d+)?/)[0]);
 if(expected==='pool'&&!next.pool){if(/^\s*(?:yes|yep|yup|yeah|we do|we sure do|i do|you bet|pool|there is|absolutely|(?:as|has|have|with) (?:a )?pool|a pool)\b/.test(t))put('pool','Yes');else if(/^\s*(?:no|nope|nah|we don.t|i don.t|not currently|not anymore|no longer|none)\b/.test(t))put('pool','No');}
 if(expected==='garage'&&!next.garage){if(/^\s*(?:no|none|nope)\b/.test(t))put('garage','0');else count(t.match(/^\s*(\d{1,2})\s*[- ]?\s*car\b/),'garage',20);}
 if(expected==='stories'&&!next.stories){
  // Speech recognition can hear "single story" as "single store". Only
  // interpret that near-homophone when answering the story-count question.
  if(/^(?:(?:it(?:'s| is)|this is|it has|we have)\s+)?(?:a\s+)?(?:single(?:[- ](?:story|storey|store|level|floor))?|ranch|1(?:[- ](?:story|storey|store|level|floor))?)[.! ]*$/.test(t))put('stories','1');
  else count(t.match(/^(?:(?:it(?:'s| is)|this is|it has|we have)\s+)?(?:a\s+)?(\d{1,2})\s*[- ]?(?:story|stories|storey|storeys|store|level|floor)\b/),'stories',10);
 }
 if(expected&&/^(?:\s*(?:skip|not sure|i don.t know|don.t know|unknown|no idea|prefer not to say)\s*[.!?]?\s*)$/i.test(t)){
   for(const key of expected==='bedsBaths'?['beds','baths']:[expected])if(!next[key])put(key,'Unknown');
 }
 return next;
}
function nextSellerFact(facts={}){
 if(!facts.beds&&!facts.baths)return {key:'bedsBaths',question:'How many bedrooms and bathrooms does the home have?'};
 if(!facts.beds)return {key:'beds',question:'And how many bedrooms?'};
 if(!facts.baths)return {key:'baths',question:'And how many bathrooms?'};
 if(!facts.stories)return {key:'stories',question:'Is it a single-story or two-story home?'};
 if(!facts.pool)return {key:'pool',question:'Does it have a private pool?'};
 if(!facts.garage)return {key:'garage',question:'How many garage spaces does it have?'};
 return null;
}
function sellerFactsSummary(facts={}){return SELLER_FACT_KEYS.filter(k=>facts[k]).map(k=>SELLER_FACT_LABELS[k]+': '+facts[k]).join('; ');}
function sellerIntakeNotes(facts={},improvements='',systemAges='',profile={}){
 const summary=sellerFactsSummary(facts);
 return [summary?'Self-reported home details: '+summary:'',profile.intent==='considering'?'Considering selling'+(profile.timeline?'; timeline: '+profile.timeline:''):'',profile.intent==='curious'?'Just curious about value; not currently planning to sell.':'',profile.contactPreference?'Contact preference: '+profile.contactPreference:'',systemAges?'Self-reported roof / AC: '+systemAges:'',improvements?'Improvements: '+improvements:''].filter(Boolean).join('\n').slice(0,600);
}

function sellerEstimateRevealDelay(started,now){return Math.max(0,5000-(now-started));}

function extractSellerTimeline(raw){
 const text=String(raw||'').toLowerCase().replace(/[’‘]/g,"'");
 if(/\b(?:not sure when|no rush|no timeline|(?:do not|don.t|haven.t|have not) have (?:a )?timeline|no set date|not decided|haven.t decided|no deadline|not in a hurry|whenever)\b/.test(text))return 'Not decided / flexible';
 const correction=text.match(/\b(?:actually|but now|instead|sorry|correction|rather than|on second thought)\b[,: ]*(.+)$/);
 if(correction){const revised=extractSellerTimeline(correction[1]);if(revised)return revised;}
 const immediate=text.match(/\b(?:as soon as possible|asap|right away|immediately|this week|this month|next week|next month|this year|next year|(?:this|next) (?:spring|summer|fall|winter))\b/);
 if(immediate)return immediate[0];
 const duration='(?:\\d{1,3}|a|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\\s*(?:days?|weeks?|months?|years?)';
 const m=text.match(new RegExp('\\b(?:within|in|by|around|about|over the next)\\s+(?:the next\\s+)?(?:'+duration+'|(?:january|february|march|april|may|june|july|august|september|october|november|december)(?:\\s+20\\d{2})?)\\b'));
 if(m)return m[0];
 const bare=text.trim().replace(/[.!?]+$/,'').match(new RegExp('^'+duration+'$'));return bare?'in '+bare[0]:null;
}
function rememberSellerContext(raw,profile={}){
 const text=String(raw||'').toLowerCase().replace(/[’‘]/g,"'"),p={...profile};
 const negative=/\b(?:not (?:going|looking|planning|ready|thinking|trying|wanting) to sell|not selling|decided not to sell|not (?:thinking (?:of|about)|considering) selling|don.t (?:want|plan|intend) to sell|no plans to sell|just curious|only curious|just checking (?:the|my|our) value)\b/;
 const positive=/^(?:sell|selling)[.! ]*$|\b(?:i|we)(?:'m|'re| am| are)?\s+(?:(?:been )?thinking (?:of|about) selling|considering selling|(?:now )?(?:looking|planning|plan|ready|want|need|intend|going|hoping) to sell|(?:might|may|will) sell|going to be selling|(?:am|are) selling|would like to sell)\b|\b(?:need|want|looking) to sell (?:my|our|a) (?:home|house|property)\b/;
 if(negative.test(text)){p.intent='curious';p.timeline='';return p;}
 if(p.intent==='considering'&&/\b(?:no timeline|(?:do not|don.t|haven.t|have not) have (?:a )?timeline|no set date)\b/.test(text)){p.timeline='Not decided / flexible';return p;}
 if(positive.test(text)){p.intent='considering';const t=extractSellerTimeline(text);if(t)p.timeline=t;}
 else if(p.intent==='considering'&&(!p.stage||p.stage==='cmaOffer'||p.stage==='cmaTimeline')&&!/\b(?:roof|ac|hvac|improvements?|renovat|kitchen|bathrooms?|bedrooms?|pool|garage|mortgage|payment)\b/.test(text)){const t=extractSellerTimeline(text);if(t)p.timeline=t;}
 return p;
}
function needsSellerTimeline(profile={}){return profile.intent==='considering'&&!profile.timeline;}

// A decline about SELLING is not necessarily a decline of the free report.
// Only close the report offer for an explicit decline or an unqualified "no".
function sellerCmaOfferDecision(raw){
 const t=String(raw||'').trim().toLowerCase().replace(/[’‘]/g,"'");
 if(/\b(?:cancel|forget|stop|never mind)\s+(?:the |my |a )?(?:report|cma|market analysis|request|email|it)\b/i.test(t))return 'decline';
 if(/^(?:yes|sure|ok(?:ay)?|yeah)[, ]+(?:but|first)[, ]+(?:why|what|how|when|where|do i|can i)\b/i.test(t))return 'other';
 if(/\b(?:no (?:phone )?calls?|no texts?|no texting|don.t call|do not call|don.t text|do not text)\b/i.test(t)&&/\b(?:please )?(?:email|send) (?:me |my |the |a )?(?:cma|market analysis|report)\b/i.test(t)&&!/\b(?:do not|don.t|never mind|cancel|stop|no) (?:email|send|report|cma|contact)\b/i.test(t))return 'accept';
 // Consent to email a requested report is not consent to call or text.
 if(/\b(?:prepare|send|email)\b.{0,35}\b(?:report|cma|market analysis)\b/i.test(t)&&/\b(?:by email|email it|email me)\b/i.test(t)&&/\b(?:do not|don.t|no)\b.{0,18}\b(?:call|text)\b/i.test(t)&&!/\b(?:do not|don.t|never mind|cancel)\b.{0,28}\b(?:send|email|report|cma|contact)\b/i.test(t))return 'accept';
 // Consent is contextual and a later refusal overrides a positive prefix.
 if(/\b(?:do not|don't|dont|rather not|not now|never mind|cancel|stop)\b.{0,32}\b(?:email|send|contact|call|text|report|cma)\b|\b(?:email|send|contact|call|text)\b.{0,18}\b(?:not now|not yet|later)\b|\b(?:never mind|cancel it|forget it)\s*[.!]*$/.test(t))return 'decline';

 if(/\b(?:no\s+(?:cma|report|analysis|market analysis)|(?:do not|don't|dont|not interested in|don't need|don't want|not looking for)\s+(?:a |the |any |an )?(?:cma|report|market analysis|comparative market analysis|comps)|(?:just|only)\s+(?:want|need|looking for)\s+(?:the |an |my )?(?:estimate|home value|valuation)|(?:estimate|value)\s+is\s+(?:enough|all i need)|rather not)\b/.test(t))return 'decline';
 if(/\b(?:not now|not yet|no thanks|no thank you)\b/.test(t)&&!/(?:but|however).*(?:yes|please|want|would like|prepare|send)/.test(t))return 'decline';
 if(/^(?:no|nope|negative|not interested)[.! ]*$/.test(t))return 'decline';
 if(/^(?:no|nope)[, ]+(?:i|we)(?:'m|'re| am| are)?\s*(?:not selling|not going to sell|not planning to sell|not ready to sell|just curious|only curious)\b/.test(t)&&!/(?:but|however).*(?:yes|please|want|would like|prepare|send)/.test(t))return 'clarify';
 if(/\b(?:yes|yep|absolutely|please do|go ahead|(?:that would|that'd) be (?:good|great|helpful)|i(?:'d| would) like (?:one|that|the report|a cma|a market analysis)|(?:prepare|send|email|make|get)(?: me)? (?:a |the |my )?(?:cma|market analysis|report))\b/.test(t)&&(!/^no\b/.test(t)||/\b(?:but|however|still|yes)\b/.test(t)))return 'accept';
 if(/^(?:yeah|yup|sure|ok(?:ay)?|great|yes please|please|sounds good|that works|do it|you got it|perfect)[.! ]*$/.test(t))return 'accept';
 if(/^(?:no |not |without )?(?:\d+\s*)?(?:pool|garage|bath|bed|roof|ac\b|hvac|upgrades?|improvements?)\b/.test(t))return 'propertyInfo';
 return 'other';
}
function sellerAcknowledgement(raw){return /^(?:ok(?:ay)?|alright|all right|great|cool|thanks|thank you|got it|understood|sounds good|perfect|fine|yep|yeah|sure)[.! ]*$/i.test(String(raw||'').trim());}

// Read volunteered contact details locally. A real address stays in the
// conversation only; the demo request always uses a non-deliverable address.
function extractCmaContact(raw){
 const original=String(raw||'').trim();
 let details=original;
 const explicit=original.search(/\b(?:my email(?: address)?|email(?: address)? is|you can email (?:it to )?me at|send it to|email it to|my name is|name is|call me)\b/i);
 if(explicit>=0)details=original.slice(0,explicit).replace(/[\s,.;]+$/,'');
 const spoken=original.replace(/\bnigel\s+test(?=\s*(?:@|at\b)\s*example(?:\s*\.|\s+dot\s+)invalid\b)/ig,'nigeltest').replace(/\s+at\s+/ig,'@').replace(/\s+dot\s+/ig,'.').replace(/\s*@\s*/g,'@').replace(/\s*\.\s*(?=[a-z])/ig,(match,offset,whole)=>{const after=whole.slice(offset+match.length);return explicit>=0||! /\s/.test(match)||/^(?:com|net|org|edu|gov|mil|us|co|io|ai|biz|info|invalid|realty|homes|realtor)\b/i.test(after)?'.':match;});
 const emails=[...spoken.matchAll(/[-a-z0-9._+]+@[a-z0-9.-]+\.[a-z]{2,}/ig)];
 const email=emails.length?emails.at(-1)[0].toLowerCase():'';
 if(explicit<0&&email){
  const m=original.search(/[-a-z0-9._+]+\s*(?:@|\bat\b)\s*[a-z0-9]/i);
  if(m>=0)details=original.slice(0,m).replace(/[\s,.;]+$/,'');
 }
 const name=original.match(/\b(?:my name is|name is|call me)\s+([\p{L}][\p{L}'’. -]{0,90})(?=$|[,;]|\.\s)/iu)?.[1]?.trim().replace(/[.]$/,'')||'';
 return {details,email,name};
}
function cmaConditionFacts(raw,state={}){
 const contact=extractCmaContact(raw),t=contact.details.trim(),next={...state};
 const paired=/\b(?:both(?: (?:are|were|still are|of them are))?|they(?:'re| are) both)\s+(?:original|new|about|approximately|\d|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(t);
 const append=(prior,value,max)=>[prior,value].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join('; ').slice(0,max);
 const unknown=/^(?:not sure|skip|i don.t know|unknown|no idea)[.! ]*$/i.test(t);
 const roof=/\b(?:roof|roofing|shingles)\b/i.test(t);
 const ac=/\b(?:a\.?c\.?|hvac|air conditioning|air conditioner|heat pump|furnace)\b/i.test(t);
 const question=/[?]\s*$/.test(t)||/^(?:can|could|would|will|how|why|what|when|where|do|does|is|are)\b/i.test(t);
 const upgrades=!question&&/\b(?:kitchen|bathroom|bathrooms|bath|flooring|floors|cabinets|counters|countertops|windows|remodel|remodeled|renovat(?:ed|ion)|upgrad(?:ed|es?)|improvements?|addition|solar)\b/i.test(t)&&!/^\s*(?:yes|yeah|yep|sure|we did|i did)[.! ]*$/i.test(t);
 const no=/^(?:no|nope|none|nothing|not really|no (?:other |major )?(?:improvements?|upgrades?))[.! ]*$/i.test(t);
 if(state.stage==='cmaSystems'){
  if(!question&&(roof||ac||paired)){next.systemAges=append(next.systemAges,t,250);if(roof||paired)next.roofAnswered=true;if(ac||paired)next.acAnswered=true;}
  if(unknown){next.roofAnswered=true;next.acAnswered=true;next.systemAges=next.systemAges||'Unknown';}
  if(!roof&&!ac&&!upgrades&&!unknown&&t&&/\b(?:years?|months?|original|new|replaced)\b/i.test(t)){
   // Only infer which system when exactly one question is outstanding.
   if(next.roofAnswered&&!next.acAnswered){next.acAnswered=true;next.systemAges=[next.systemAges,'AC: '+t].filter(Boolean).join('; ').slice(0,250);}
   else if(next.acAnswered&&!next.roofAnswered){next.roofAnswered=true;next.systemAges=[next.systemAges,'Roof: '+t].filter(Boolean).join('; ').slice(0,250);}
  }
  if(upgrades){next.improvements=append(next.improvements,t,350);next.upgradesAnswered=true;}
 }else if(state.stage==='cmaUpgrades'){
  if((upgrades&&!no)||(!unknown&&!no&&t&&!/[?]$/.test(t)&&!/^(?:can|could|would|will|how|why|what|when|where|do|does|is|are)\b/i.test(t)&&!/^(?:yes|yep|yeah|sure|we did|i did)[.! ]*$/i.test(t)&&!/\b(?:already|just) asked\b/i.test(t))){next.improvements=append(next.improvements,t,350);next.upgradesAnswered=true;}
  else if(no||unknown){next.improvements=next.improvements||(no?'No other major improvements reported.':'Not provided');next.upgradesAnswered=true;}
 }
 return {next,contact};
}

// A completed request is not reopened or cancelled by conversational courtesy.
function sellerCompletedAcknowledgement(raw,p={}){
 if(p.stage||!['saved','declined','held','used'].includes(p.cmaDisposition))return '';
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 if(/^(?:(?:okay|ok|great|cool|perfect|awesome|alright|all right)[,!. ]+)?(?:thanks(?: so much| a lot)?|thank you(?: very much| so much)?|appreciate it)(?:[, ]+(?:anyway|that is all|that's all|i appreciate it))?[.! ]*$/i.test(t))return "You're welcome!";
 if(sellerAcknowledgement(t))return 'Of course.';
 return '';
}

function explicitCmaAgentReviewIntent(raw){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 return /^(?:actually[, ]+|on second thought[, ]+|yes[, ]+)?(?:i(?:'d| would) like|i want|please have|have) (?:an?|the|your) agent (?:to )?(?:review|go over|explain)\b/i.test(t);
}
function cmaAgentReviewDecision(raw,status='offered'){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 const refusal=/\b(?:do not|don't|rather not|not now|no need|don't want)\b.{0,40}\b(?:call|text|email|contact|review|go over|agent|follow.?up)\b|\bno (?:contact|agent review|follow.?up)\b/i.test(t)||/^(?:no(?:pe)?(?:[, ]+(?:thanks|thank you|not now)(?: anyway)?)?|not now|not yet|not this week(?:,? please)?|rather not|no need)[.! ]*$/i.test(t);
 if(refusal)return 'decline';
 if(status==='uncertain')return /^(?:yes|yes please|sure|ok(?:ay)?|check(?: its)? status|go ahead|please do)[.! ]*$/i.test(t)?'reconcile':'other';
 const corrected=t.match(/^no[, ]+(?:actually|on second thought)[, ]+(yes(?:,? please)?[, ]+(?:please )?have (?:an?|the|your) agent (?:to )?(?:review|go over|explain)\b.*)$/i);
 if(corrected)return 'accept';
 if(/^(?:(?:okay|ok|great|cool|perfect|awesome)[,!. ]+)?(?:thanks(?: so much)?|thank you(?: very much| so much)?|appreciate it)(?:[, ]+(?:anyway|i appreciate it|that is all|that's all))?[.! ]*$/i.test(t))return 'thanks';
 if(/^(?:yes(?:,? please(?: do)?)?|yeah(?: that'd be great)?|yep|sure|ok(?:ay)?|go ahead|please do|sounds good|that works|that'd be great|that would be great|absolutely)[.! ]*$/i.test(t)||explicitCmaAgentReviewIntent(t))return 'accept';
 return 'other';
}

function sellerContactPreference(raw,prior=''){
 const t=String(raw||'').replace(/[’‘]/g,"'");
 const noCalls=/\b(?:no (?:phone )?calls?|do not call|don't call|no phone|not by phone|email only|(?:don't|do not) want (?:any )?(?:phone )?calls?)\b/i.test(t);
 const noTexts=/\b(?:no text(?:s|ing)?|don't text|do not text|no sms|email only)\b/i.test(t);
 if(!noCalls&&!noTexts)return prior;
 return [noCalls||/no calls/i.test(prior)?'no calls':'',noTexts||/no texts/i.test(prior)?'no texts':'','email only for the requested CMA, not marketing consent'].filter(Boolean).join('; ');
}
function cmaReportWithdrawal(raw){
 const t=String(raw||'').replace(/[’‘]/g,"'");
 return /\b(?:only|just) (?:wanted|want|need) (?:the |a |an |my |free )*(?:estimate|valuation|home value)\b.{0,45}\b(?:not|no) (?:the |a |an )?(?:report|cma|market analysis)\b/i.test(t);
}
function cmaReviewCorrection(raw,p){
 const t=String(raw||'').trim(),out={};if(/[?]$/.test(t)||/^(?:why|how|what|when|where|can|could|would|will|do|does|is|are)\b/i.test(t))return out;
 const facts=collectSellerFacts(t,p.facts||{});if(JSON.stringify(facts)!==JSON.stringify(p.facts||{}))out.facts=facts;
 const time=extractSellerTimeline(t);if(time&&!/\b(?:roof|ac|hvac|upgrades?|kitchen|bathroom|bedroom|pool|garage)\b/i.test(t)&&/\b(?:actually|correction|instead|sell|timeline|now|rather)\b/i.test(t)){out.timeline=time;}
 if(/\b(?:roof|roofing|shingles|a\.?c\.?|hvac|air conditioner|air conditioning|kitchen|bathroom|countertops|flooring|upgrades?|remodel\w*)\b/i.test(t)){
  const facts2=cmaConditionFacts(t,{...p,stage:'cmaSystems'}).next;
  if(facts2.systemAges!==p.systemAges){out.systemAges=facts2.systemAges;out.roofAnswered=facts2.roofAnswered;out.acAnswered=facts2.acAnswered;}
  if(facts2.improvements!==p.improvements){out.improvements=facts2.improvements;out.upgradesAnswered=facts2.upgradesAnswered;}
 }
 return out;
}

function sellerProcessEducation(raw,lastTopic=''){
 const t=String(raw||'').trim().replace(/[’‘]/g,"'");
 if(/\b(?:my email is|email me at|send (?:me|the) (?:cma|report)|schedule (?:an? |the )?(?:appointment|showing)|prepare (?:a|the|my) (?:cma|market analysis))\b/i.test(t))return null;
 if(lastTopic&&/\b(?:what happens|what comes|what is next|what do i do)\b.{0,26}\bafter (?:i|we) get[?! .]*$/i.test(t))return {topic:lastTopic,reply:'After you get what? An offer, or something else?'};
 const ask=/\b(?:process|steps?|what happens|what comes|walk me through|how does|how do|how can|what.s next|explain|what should|what do i do)\b/i.test(t);
 if(!ask)return null;
 if(/\b(?:escrow|accepted offer|accept(?:ed)? (?:an?|the|my) offer|offer (?:is|gets|was) accepted|purchase contract (?:is|was) signed|under contract|contract (?:is|was) accepted)\b/i.test(t))
 return {topic:'escrow',reply:'After an offer is accepted, escrow opens. Your agent tracks contract deadlines, earnest money, inspections, repairs if negotiated, appraisal and financing if needed, and title. Then come the final walkthrough, signing and closing; possession follows your agreement. We’re there to guide you throughout.'};
 if(/\b(?:get|receive|receiving|got|received) (?:an?|the|my) offer\b|\b(?:offer review|offers come in|review (?:an?|the) offers?)\b/i.test(t))
 return {topic:'offers',reply:'When an offer comes in, review the price, financing, timing, contingencies and likely net proceeds with your agent. You can accept it, reject it or make a counteroffer. Once both parties agree in writing, the next stage is escrow.'};
 if(/\b(?:sell(?:ing)? (?:my|our|a|the) (?:home|house|property)|selling process|listing process|home sale process|process of selling|how (?:does|do) (?:selling|listing) work)\b/i.test(t))
 return {topic:'listing',reply:'We start with a consultation, review comparable sales and agree on pricing. Then we prepare the home and disclosures, arrange photography and marketing, list it, manage showings and review offers. Once you accept an offer, escrow begins and your agent guides you through closing.'};
 return null;
}
function sellerBuyerPivot(text){
 const t=String(text||'').replace(/[’‘]/g,"'");
 if(/\b(?:before (?:i|we) sell|buy before selling|sell before buying|purchase and sale|sell and buy|buy and sell|need to sell to buy)\b/i.test(t))return false;
 // Explicit live home-search request is a goal switch, not an address answer.
 if(/\b(?:show|find|search(?: for)?|browse|look at)\s+(?:(?:me|some|matching|the available|new)\s+){0,3}(?:homes?|houses?|listings?)\b/i.test(t)&&!explicitOwnerValuation(t))return true;

 return /\b(?:want|would like|like|ready|need|let's|can (?:i|you|we)|show me|switch|talk about)\b.{0,50}\b(?:buy(?:ing)? (?:a|an|another|my next|the) (?:home|house|property)|look at homes|search (?:for )?homes|look(?:ing)? for (?:a )?(?:home|house)|schedule (?:a |the )?(?:showing|tour))\b/i.test(t)||/\b(?:let's|switch|instead)\b.{0,25}\b(?:buying|buyer search)\b/i.test(t);
}
function localCmaEducation(t){
 const text=String(t||'').replace(/[’‘]/g,"'");
 if(/\b(?:why|what|how|do i|can i)\b.{0,60}\b(?:phone|call|text)\b/i.test(text)&&!/\b(?:send|schedule|call me|text me)\b/i.test(text))
   return 'You don’t need to provide a phone number to receive a requested market analysis. An email is enough for delivery; an agent review is a separate, optional request.';
 if(/\b(?:what (?:is|does)|how (?:do|does)|what.{0,20}include|explain)\b/i.test(text)&&/\b(?:cma|market analysis|comparables?|comps)\b/i.test(text)&&!/\b(?:prepare|send|make|get me)\b/i.test(text))
   return 'A comparative market analysis uses recent comparable closed sales, plus the property’s size, condition and features, to suggest a price range. It’s more specific than an automated starting estimate, but an agent’s visit helps verify it.';
 return null;
}
