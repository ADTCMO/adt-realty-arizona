// Criteria-only adapter. Never fetches, stores, receives or forwards listing data.
(function(root){
  const origin='https://www.adtrealtyaz.com';
  const cities=['Chandler','Gilbert','Mesa','Tempe','Scottsdale','Queen Creek','San Tan Valley','Phoenix'];
  const numberFields=[['min','minPrice',1,25000000],['max','maxPrice',1,25000000],['beds','beds',1,10],['baths','baths',1,10],['story','stories',1,2],['garage','garage',1,10]];
  function link(criteria={}){
    const f={};
    if(criteria.area&&!criteria.city)return {error:'The live search currently needs one city. Which East Valley city should I start with?'};
    if(!cities.includes(criteria.city))return {error:'Which supported Arizona city should I search? Try Chandler, Gilbert, Mesa, Tempe, Scottsdale, Queen Creek, San Tan Valley or Phoenix.'};
    f.city=criteria.city;
    for(const [key,param,min,max] of numberFields){
      const v=criteria[key];if(v===undefined||v===null)continue;
      if(!Number.isSafeInteger(v)||v<min||v>max)return {error:'Please clarify that search filter.'};
      f[param]=v;
    }
    if(f.minPrice&&f.maxPrice&&f.minPrice>f.maxPrice)return {error:'The minimum price exceeds the maximum. What price range should I use?'};
    if(criteria.pool&&criteria.pool!=='private')return {error:'The live search currently supports a private-pool filter, but not other pool options. Would you like a private pool or no pool filter?'};
    if(criteria.pool==='private')f.pool='private';
    const u=new URL('/homes',origin);for(const [k,v] of Object.entries(f))u.searchParams.set(k,String(v));
    return {url:u.href,criteria:Object.fromEntries(Object.entries(criteria).filter(([k])=>['city','area','min','max','beds','baths','story','garage','pool'].includes(k)))};
  }
  const reply='Your search is ready. Open it to see current ARMLS listings on the ADT Realty website. No sign-in is needed.';
  const embeddedReply='I’ll show that search alongside our conversation. You can keep talking to me while you browse.';
  // Unsupported filters must never be silently discarded.
  function unsupported(text=''){
    return /\b(?:school(?:s| district| zone)?|hoa|acre(?:s|age)?|waterfront|gated|basement|horse property|condo(?:s)?|townhome(?:s)?|manufactured|new construction|new build|year built|days on market|square feet|sq\.?\s*ft|lot size|open house|accessible|55\+|senior community|foreclosure|short sale|guest house|casita|solar|rv garage)\b/i.test(text);
  }
  // Interpret only the explicit supported criteria; never search by raw utterance.
  const wordNums={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
  function dollars(text){
    const raw=text.trim().toLowerCase().replace(/[$,]/g,'');
    const m=raw.match(/^(\d+(?:\.\d+)?)\s*(k|m|thousand|million)?$/);
    if(m)return Math.round(Number(m[1])*(m[2]==='m'||m[2]==='million'?1e6:m[2]==='k'||m[2]==='thousand'?1e3:1));
    let total=0,part=0,recognized=false;for(const w of raw.split(/[ -]+/)){
      if(w==='and')continue;
      if(Object.hasOwn(wordNums,w)){part+=wordNums[w];recognized=true;}
      else if(w==='hundred'){part=(part||1)*100;recognized=true;}
      else if(w==='thousand'||w==='million'){total+=(part||1)*(w==='thousand'?1000:1000000);part=0;recognized=true;}
      else return null;
    }
    return recognized?total+part:null;
  }
  const amount='(?:\\$?(?:\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*(?:million|thousand|k|m)?|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)(?:[ -](?:and|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million))*)';
  function extract(text=''){
    const t=text.toLowerCase(),f={};const hit=cities.filter(c=>new RegExp('\\b'+c.toLowerCase()+'\\b').test(t));
    if(hit.length===1)f.city=hit[0];else if(hit.length>1)f.area='East Valley';
    if(/\beast valley\b/.test(t)&&!f.city)f.area='East Valley';
    const matches=(p)=>t.match(p);
    const int=m=>m&&(Number(m[1])||wordNums[m[1]]);
    for(const [k,re] of [['beds',/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?(?:bedrooms?|beds?)\b/],['baths',/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?(?:bathrooms?|baths?)\b/],['garage',/(\d+|one|two|three|four|five|six)\s*[- ]?car garage\b/]]){const n=int(matches(re));if(n)f[k]=n;}
    if(/single[- ]stor(?:y|ies)|single[- ]level|one[- ]story|one[- ]level/.test(t))f.story=1;
    if(/two[- ]stor(?:y|ies)|two[- ]level|2[- ]story/.test(t))f.story=2;
    if(/\bpool\b/.test(t))f.pool=/no pool|without (?:a )?pool/.test(t)?'none':/private pool/.test(t)?'private':/community pool/.test(t)?'community':'any';
    const range=matches(new RegExp('(?:between|from)\\s+('+amount+')\\s*(?:and|to|[-–]|,)\\s*('+amount+')','i'));
    if(range){const a=dollars(range[1]),b=dollars(range[2]);if(a>=50000&&b>=50000){f.min=a;f.max=b;}}
    else for(const [k,re] of [['max','(?:under|below|up to|at most|max(?:imum)?(?: price| budget| limit)?(?: to| is| of)?|budget(?: limit)?(?: to| is| of)?|price cap(?: to| is| of)?|upper price limit(?: to| is| of)?)'],['min','(?:over|above|at least|min(?:imum)?(?: price| budget| limit)?(?: to| is| of)?|lower price limit(?: to| is| of)?)']]){const m=matches(new RegExp(re+'\\s+('+amount+')','i'));const v=m&&dollars(m[1]);if(v>=50000&&v<=25000000)f[k]=v;}
    for(const key of clearedFilters(t))delete f[key];
    return f;
  }
  function clearedFilters(text=''){
    const t=text.toLowerCase(),keys=[];
    if(/\b(?:remove|drop|clear|ignore|forget)\s+(?:(?:the|my|our|a)\s+)?(?:private\s+)?pool(?:\s+filter|\s+requirement)?\b|\b(?:no pool (?:filter|preference|requirement)|any pool is fine|pool (?:does not|doesn't|doesn’t) matter|pool (?:is )?optional|pool not required)\b/.test(t))keys.push('pool');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:min(?:imum)?|lower)\s+(?:price|budget|limit)(?:\s+filter)?\b|\bno minimum price\b/.test(t))keys.push('min');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:max(?:imum)?|upper)\s+(?:price|budget|limit)(?:\s+filter)?\b|\bno maximum price\b/.test(t))keys.push('max');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?garage(?:\s+filter|\s+requirement)?\b|\b(?:any garage|garage (?:does not|doesn't|doesn’t) matter)\b/.test(t))keys.push('garage');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:story|stories|single story)(?:\s+filter|\s+requirement)?\b|\b(?:any stor(?:y|ies)|any number of stories|stories (?:do not|don't|don’t) matter)\b/.test(t))keys.push('story');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?bedrooms?(?:\s+filter|\s+requirement)?\b|\bany number of bedrooms\b/.test(t))keys.push('beds');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?bathrooms?(?:\s+filter|\s+requirement)?\b|\bany number of bathrooms\b/.test(t))keys.push('baths');
    if(/\b(?:anywhere|any city|all cities|remove (?:the )?city filter)\b/.test(t))keys.push('city','area');
    return keys;
  }
  function resetSearch(text=''){return /\b(?:start (?:over|fresh)|new search|reset (?:all )?(?:search|filters)|clear all (?:search )?filters|forget (?:the )?previous (?:search|filters))\b/i.test(text);}
  function financeQuestion(text=''){
    return /\b(?:mortgage|monthly payment|loan|closing costs?|down payment|interest rate|pre.?approv|DTI|debt.to.income|income|afford(?:ability)?|principal and interest|payment estimate|what (?:would|will) (?:my|the) payment|taxes and insurance)\b/i.test(text);
  }
  function paused(text=''){
    return /\b(?:don['’]?t|do not|rather not|never)\s+(?:change|remove|drop|clear|raise|lower|search|show|look)|\b(?:not ready|not looking|no longer|stop (?:the )?(?:search|showing)|cancel (?:the )?search)\b/i.test(text);
  }
  function refineIntent(text='',prior={}){
    if(!prior.city||paused(text)||financeQuestion(text))return false;
    if(resetSearch(text)||clearedFilters(text).length)return true;
    const f=extract(text);
    if(!Object.keys(f).length)return false;
    const explicit=/\b(?:change|update|switch|make it|now|raise|increase|lower|decrease|reduce|instead|actually|only|also|add|filter|refine|limit|show|see|include|look for|how about|what about|try|prefer|must have)\b/i.test(text);
    const directPrice=/^\s*(?:(?:now|just|only)\s+)?(?:under|below|up to|at most|over|above|at least|max(?:imum)?(?: price| budget)?|min(?:imum)?(?: price| budget)?|budget|between|from)\b/i.test(text);
    const exactFeature=/^\s*(?:[a-z]+\s+)?(?:private pool|community pool|no pool|single stor(?:y|ies)|two stor(?:y|ies)|[0-9]+\s+bedrooms?|[0-9]+\s+baths?|[0-9]+\s+car garage)\s*[.!?]?$/i.test(text);
    const exactCity=Object.hasOwn(f,'city')&&cities.some(c=>text.trim().replace(/[.!?]$/,'').toLowerCase()===c.toLowerCase());
    return explicit||directPrice||exactFeature||exactCity;
  }
  function mergeCriteria(prior={},text='',parsed=extract(text)){
    const f=resetSearch(text)?{}:{...prior};
    if(parsed.city&&!parsed.area)delete f.area;
    if(parsed.area&&!parsed.city)delete f.city;
    // The newest explicitly provided field replaces only that field.
    Object.assign(f,parsed);
    for(const key of clearedFilters(text))delete f[key];
    return f;
  }
  root.ACE_IDX_LINK={link,cities,reply,embeddedReply,unsupported,extract,clearedFilters,resetSearch,financeQuestion,paused,refineIntent,mergeCriteria};
})(globalThis);
