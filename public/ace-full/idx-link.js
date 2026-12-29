// Criteria-only adapter. Never fetches, stores, receives or forwards listing data.
(function(root){
  const origin='https://www.adtrealtyaz.com';
  const cities=['Chandler','Gilbert','Mesa','Tempe','Scottsdale','Queen Creek','San Tan Valley','Phoenix'];
  const numberFields=[['min','minPrice',1,25000000],['max','maxPrice',1,25000000],['beds','beds',1,10],['baths','baths',1,10],['story','stories',1,2],['garage','garage',1,10],['minSqft','minSqft',100,30000],['maxSqft','maxSqft',100,30000],['minYear','minYear',1800,2100],['maxYear','maxYear',1800,2100],['minLotSqft','minLotSqft',100,10000000]];
  const features=['mountain','golf','basement','guestHouse','waterfront','rvGarage'];
  const advancedKeys=['minSqft','maxSqft','minYear','maxYear','minLotSqft',...features];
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
    if(f.minSqft&&f.maxSqft&&f.minSqft>f.maxSqft)return {error:'Minimum square footage exceeds the maximum. What range should I use?'};
    if(f.minYear&&f.maxYear&&f.minYear>f.maxYear)return {error:'The starting build year exceeds the ending year. What range should I use?'};
    if(criteria.minDOM!==undefined)return {error:'Days on market is not a supported searchable IDX filter right now.'};
    for(const key of features){if(criteria[key]===undefined||criteria[key]===null)continue;if(criteria[key]!==true)return {error:'This search supports including that feature, not excluding it. Would you like to remove the filter?'};f[key]='1';}
    if(criteria.pool&&criteria.pool!=='private')return {error:'The live search currently supports a private-pool filter, but not other pool options. Would you like a private pool or no pool filter?'};
    if(criteria.pool==='private')f.pool='private';
    const u=new URL('/homes',origin);for(const [k,v] of Object.entries(f))u.searchParams.set(k,String(v));
    return {url:u.href,criteria:Object.fromEntries(Object.entries(criteria).filter(([k])=>['city','area','min','max','beds','baths','story','garage','pool',...advancedKeys].includes(k)))};
  }
  const reply='Your search is ready. Open it to see current ARMLS listings on the ADT Realty website. No sign-in is needed.';
  const embeddedReply='I’ll show that search alongside our conversation. You can keep talking to me while you browse.';
  // Advanced criteria are limited to the site's verified search parameters.
  const featurePatterns={
    mountain:/\bmountain[- ]views?\b|\bviews? (?:of|overlooking) (?:the )?mountains?\b/i,
    golf:/\bgolf[- ]course(?:[- ]lot)?\b|\bon (?:a|the) golf course\b/i,
    basement:/\bbasement\b/i,
    guestHouse:/\bguest[- ]house\b|\bcasita\b/i,
    waterfront:/\b(?:waterfront|lakefront)(?: lot)?\b/i,
    rvGarage:/\b(?:rv|recreational vehicle)[- ]garage\b/i
  };
  const featureNames={mountain:'mountain view',golf:'golf-course lot',basement:'basement',guestHouse:'guest house / casita',waterfront:'waterfront',rvGarage:'RV garage'};
  const numeric='(?:\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)(?:\\s*k)?';
  const sqUnit='(?:square\\s*(?:feet|foot|footage)|sq\\.?\\s*ft\\.?|sqft|sf)';
  const normNum=v=>{const t=String(v||'').trim().toLowerCase().replace(/,/g,'');const n=Number(t.replace(/k$/,'').trim())*(/k$/.test(t)?1000:1);return Number.isFinite(n)?Math.round(n):null};
  function advancedExtract(text=''){
    let remaining=text.toLowerCase(),criteria={},issues=[];
    const consume=(m)=>{if(m)remaining=remaining.replace(m[0],' ');};
    const lotWord='(?:lot(?:\\s+size)?|land|parcel)(?:\\s+size)?';
    const minWord='(?:at least|minimum(?: of)?|min(?:imum)?|more than|over|above|greater than|larger than)';
    const maxWord='(?:at most|no more than|maximum(?: of)?|max(?:imum)?|under|below|less than|up to|smaller than)';
    const acreNum='(?:'+numeric+'|half(?:\\s+an?)?|quarter(?:\\s+of\\s+an?|\\s+an?)?|one|two|three)';
    const acreValue=v=>{const x=String(v||'').toLowerCase();return /half/.test(x)?.5:/quarter/.test(x)?.25:x==='one'?1:x==='two'?2:x==='three'?3:Number(x.trim().replace(/,/g,''))};
    // Lot area must be handled before interior square footage.
    let m=remaining.match(new RegExp('(?:'+maxWord+'\\s+'+acreNum+'\\s*acres?|'+maxWord+'\\s+'+numeric+'\\s*'+sqUnit+'\\s*(?:of\\s+)?(?:lot|land)|'+lotWord+'\\s*(?:of|is|:)?\\s*'+maxWord+'\\s+(?:'+acreNum+'\\s*acres?|'+numeric+'(?:\\s*'+sqUnit+')?))','i'));
    if(m){issues.push('The live IDX supports a minimum lot size only, not a maximum lot-size filter. Would you like to set a minimum lot size instead?');consume(m);}
    m=remaining.match(new RegExp(lotWord+'\\s*(?:of|is|:)?\\s*(?:between|from)\\s+'+acreNum+'\\s*(?:acres?|'+sqUnit+')?\\s*(?:and|to|[-–]|,)\\s*'+acreNum+'\\s*(?:acres?|'+sqUnit+')?','i'));
    if(m){issues.push('The live IDX supports a minimum lot size only, not a lot-size range. What minimum lot size should I use?');consume(m);}
    m=remaining.match(new RegExp('(?:between|from)\\s+'+acreNum+'\\s*(?:acres?)?\\s*(?:and|to|[-–]|,)\\s*'+acreNum+'\\s*(?:acres?|'+sqUnit+'\\s*(?:of\\s+)?(?:lot|land))','i'));
    if(m){issues.push('The live IDX supports a minimum lot size only, not a lot-size range. What minimum lot size should I use?');consume(m);}
    m=remaining.match(new RegExp('(?:'+minWord+'\\s+('+acreNum+')\\s*acres?|('+acreNum+')\\s*acres?\\s+(?:or more|or bigger|or larger|and up|minimum)|'+lotWord+'\\s*(?:of|is|:)?\\s*'+minWord+'\\s+('+acreNum+')\\s*acres?|(?:minimum|min)\\s+'+lotWord+'(?:\\s+(?:to|is|of))?\\s+('+acreNum+')\\s*acres?)','i'));
    if(m){const a=acreValue(m[1]||m[2]||m[3]||m[4]);if(a>0)criteria.minLotSqft=Math.round(a*43560);consume(m);}
    m=remaining.match(new RegExp('(?:'+minWord+'\\s+('+numeric+')\\s*'+sqUnit+'\\s*(?:of\\s+)?(?:lot|land)|('+numeric+')\\s*'+sqUnit+'\\s*(?:lot|land)\\s+(?:or more|or bigger|or larger|and up|minimum)|'+lotWord+'\\s*(?:of|is|:)?\\s*'+minWord+'\\s+('+numeric+')(?:\\s*'+sqUnit+')?|(?:minimum|min)\\s+'+lotWord+'(?:\\s+(?:to|is|of))?\\s+('+numeric+')(?:\\s*'+sqUnit+')?)','i'));
    if(m){criteria.minLotSqft=normNum(m[1]||m[2]||m[3]||m[4]);consume(m);}
    // A bare lot-size figure is ambiguous because only a minimum can be searched.
    m=remaining.match(new RegExp('(?:'+acreNum+'\\s*acres?|'+numeric+'\\s*'+sqUnit+'\\s*(?:lot|land)|'+lotWord+'\\s*(?:of|is|:)?\\s*'+numeric+'(?:\\s*'+sqUnit+')?)','i'));
    if(m){issues.push('We can filter by minimum lot size. Do you mean at least that size?');consume(m);}
    // Year built, inclusive endpoints per existing provider query.
    m=remaining.match(/\b(?:year built(?: range)?(?: is)?|built|construction year)\s*(after|since|in or after|at least|no earlier than)\s+(\d{4})\s*(?:and|to)\s*(before|by|in or before|up to|at most|no later than)\s+(\d{4})\b/i);
    if(m){criteria.minYear=+m[2]+(m[1]==='after'?1:0);criteria.maxYear=+m[4]-(m[3]==='before'?1:0);consume(m);}
    m=remaining.match(/\b(?:year built(?: range)?(?: is)?|built|construction year)\s*(?:between|from)?\s*(\d{4})\s*(?:and|to|[-–]|,)\s*(\d{4})\b/i);
    if(m){criteria.minYear=+m[1];criteria.maxYear=+m[2];consume(m);}
    else{
      m=remaining.match(/\b(?:year built(?: range)?|built|construction year)\s*(?:after|since|in or after|from|at least|minimum|min(?:imum)?(?: of)?|no earlier than)\s+(\d{4})\b|\b(?:built|year built|construction year)\s+(\d{4})\s+(?:or newer|or later|and newer|and later|or after)\b/i);
      if(m){criteria.minYear=+(m[1]||m[2])+(/\bbuilt after\b|\byear built after\b|\bconstruction year after\b/.test(m[0])?1:0);consume(m);}
      m=remaining.match(/\b(?:year built(?: range)?|built|construction year)\s*(?:before|by|in or before|up to|at most|maximum|max(?:imum)?(?: of)?|no later than)\s+(\d{4})\b|\b(?:built|year built|construction year)\s+(\d{4})\s+(?:or older|or earlier|and older|or before)\b/i);
      if(m){criteria.maxYear=+(m[1]||m[2])-(/\bbuilt before\b|\byear built before\b|\bconstruction year before\b/.test(m[0])?1:0);consume(m);}
      m=remaining.match(/\b(?:min(?:imum)?|earliest|from)\s+(?:year built|build year|construction year)(?:\s+(?:to|is|of))?\s+(\d{4})\b/i);
      if(m){criteria.minYear=+m[1];consume(m);}
      m=remaining.match(/\b(?:max(?:imum)?|latest|to)\s+(?:year built|build year|construction year)(?:\s+(?:to|is|of))?\s+(\d{4})\b/i);
      if(m){criteria.maxYear=+m[1];consume(m);}
      m=remaining.match(/\b(?:built in|built exactly in|year built(?: is| exactly)?)\s+(\d{4})\b/i);
      if(m){criteria.minYear=criteria.maxYear=+m[1];consume(m);}
      m=remaining.match(/\b(?:built|year built|construction year)\s+(\d{4})\b/i);
      if(m){issues.push('Do you mean homes built in that year, that year or newer, or that year or older?');consume(m);}
    }
    // Interior living area, inclusive endpoints; don't treat lot area as interior.
    m=remaining.match(new RegExp('(?:between|from|square footage(?: range)?(?: is)?)\\s+('+numeric+')\\s*(?:'+sqUnit+')?\\s*(?:and|to|[-–]|,)\\s*('+numeric+')\\s*'+sqUnit,'i'));
    if(!m)m=remaining.match(new RegExp('('+numeric+')\\s*(?:'+sqUnit+')?\\s*(?:to|[-–])\\s*('+numeric+')\\s*'+sqUnit,'i'));
    if(m){criteria.minSqft=normNum(m[1]);criteria.maxSqft=normNum(m[2]);consume(m);}
    else{
      m=remaining.match(new RegExp('(?:'+minWord+'\\s+('+numeric+')\\s*'+sqUnit+'|('+numeric+')\\s*'+sqUnit+'\\s+(?:or more|or larger|or bigger|and up|minimum)|(?:min(?:imum)?|lower)\\s+(?:interior\\s+)?square footage(?:\\s+(?:to|is|of))?\\s+('+numeric+'))','i'));
      if(m){criteria.minSqft=normNum(m[1]||m[2]||m[3]);consume(m);}
      m=remaining.match(new RegExp('(?:'+maxWord+'\\s+('+numeric+')\\s*'+sqUnit+'|('+numeric+')\\s*'+sqUnit+'\\s+(?:or less|or smaller|maximum)|(?:max(?:imum)?|upper)\\s+(?:interior\\s+)?square footage(?:\\s+(?:to|is|of))?\\s+('+numeric+'))','i'));
      if(m){criteria.maxSqft=normNum(m[1]||m[2]||m[3]);consume(m);}
      m=remaining.match(new RegExp('(?:exactly|equal to)\\s+('+numeric+')\\s*'+sqUnit,'i'));
      if(m){criteria.minSqft=criteria.maxSqft=normNum(m[1]);consume(m);}
      m=remaining.match(new RegExp(numeric+'\\s*'+sqUnit,'i'));
      if(m){issues.push('Do you mean at least that square footage, at most, or exactly that size?');consume(m);}
    }
    const cleared=new Set(clearedFilters(text));
    for(const [key,re] of Object.entries(featurePatterns)){
      if(!re.test(text)||cleared.has(key))continue;
      const match=text.match(re),at=match.index||0,pre=text.slice(Math.max(0,at-35),at),post=text.slice(at+match[0].length,at+match[0].length+28);
      if(/\b(?:no|not|without|exclude|avoid|don['’]?t want|do not want|not interested in|don['’]?t need|do not need)\s+(?:a\s+|any\s+|the\s+)?$/i.test(pre)||/^\s+(?:is not allowed|excluded|not wanted)/i.test(post)){issues.push('The live IDX can require a '+featureNames[key]+', but cannot exclude it. Would you like to remove that filter instead?');continue;}
      // A more specific unverified subtype must not silently become the broader feature.
      if(key==='basement'&&/\b(?:finished|unfinished|walk[- ]?out|full|partial)\s+basement\b/i.test(text)){issues.push('The live IDX currently checks for a basement, not its type or finish. Would any basement be acceptable?');continue;}
      if(key==='golf'&&/\bgolf[- ]course\s+(?:view|membership|nearby)\b/i.test(text)){issues.push('The live IDX can filter for a golf-course lot, not a golf view or membership. Would a golf-course lot work?');continue;}
      if(key==='guestHouse'&&/\b(?:detached|attached|separate)\s+(?:guest[- ]house|casita)\b/i.test(text)){issues.push('The live IDX checks for a guest house or casita, not whether it is detached. Would any guest house or casita be acceptable?');continue;}
      criteria[key]=true;
    }
    const orText=text.replace(/\bguest[- ]house\s+or\s+casita\b|\bcasita\s+or\s+guest[- ]house\b/gi,'guest house');
    const present=Object.entries(featurePatterns).filter(([k])=>criteria[k]).map(([k,re])=>({k,m:orText.match(re)})).filter(x=>x.m).sort((a,b)=>a.m.index-b.m.index);
    for(let i=1;i<present.length;i++){const a=present[i-1].m,b=present[i].m,gap=orText.slice(a.index+a[0].length,b.index);if(/^\s*(?:,\s*)?or\s+(?:a\s+|an\s+|the\s+)?$/i.test(gap)){issues.push('The IDX requires every selected feature together. Do you want both features, or should we search one at a time?');break;}}
    for(const key of cleared)delete criteria[key];
    return {criteria,remaining,issues};
  }
  function explainUnsupported(text=''){
    if(/\b(?:days? on (?:the )?market|DOM|listed (?:for|over|more than) (?:\d+|thirty|sixty)|on (?:the )?market\s+(?:(?:for|over|more than|at least)\s+)?(?:\d+|thirty|sixty))\b/i.test(text))return 'Days on market is not available as a searchable filter in this IDX feed. I can keep your prior search unchanged and use the other verified filters.';
    const a=advancedExtract(text);
    if(a.issues.length)return a.issues[0];
    if(/\b(?:school(?:s| district| zone)?|hoa|gated|horse property|condo(?:s)?|townhome(?:s)?|manufactured|new construction|new build|open house|accessible|55\+|senior community|foreclosure|short sale|solar|rv parking|rv gate|mountain access|guest suite|in-law suite)\b/i.test(text))return 'Some requested features are not supported as live filters yet. I will not quietly loosen your search. Which supported filters would you like to use?';
    if(/\b(?:square footage|square feet|sq\.?\s*ft|sqft|lot size|year built|acre(?:s|age)?)\b/i.test(a.remaining)&&!clearedFilters(text).length)return 'Please give a supported minimum or maximum square footage, build year range, or minimum lot size.';
    return '';
  }
  const unsupported=text=>!!explainUnsupported(text);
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
    const t=text.toLowerCase(),a=advancedExtract(text),f={...a.criteria};const hit=cities.filter(c=>new RegExp('\\b'+c.toLowerCase()+'\\b').test(t));
    if(hit.length===1)f.city=hit[0];else if(hit.length>1)f.area='East Valley';
    if(/\beast valley\b/.test(t)&&!f.city)f.area='East Valley';
    const matches=(p)=>t.match(p);
    const int=m=>m&&(Number(m[1])||wordNums[m[1]]);
    for(const [k,re] of [['beds',/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?(?:bedrooms?|beds?)\b/],['baths',/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?(?:bathrooms?|baths?)\b/],['garage',/(\d+|one|two|three|four|five|six)\s*[- ]?car garage\b/]]){const n=int(matches(re));if(n)f[k]=n;}
    if(/single[- ]stor(?:y|ies)|single[- ]level|one[- ]story|one[- ]level/.test(t))f.story=1;
    if(/two[- ]stor(?:y|ies)|two[- ]level|2[- ]story/.test(t))f.story=2;
    if(/\bpool\b/.test(t))f.pool=/no pool|without (?:a )?pool/.test(t)?'none':/private pool/.test(t)?'private':/community pool/.test(t)?'community':'any';
    const range=a.remaining.match(new RegExp('(?:between|from)\\s+('+amount+')\\s*(?:and|to|[-–]|,)\\s*('+amount+')','i'));
    if(range){const a=dollars(range[1]),b=dollars(range[2]);if(a>=50000&&b>=50000){f.min=a;f.max=b;}}
    else for(const [k,re] of [['max','(?:under|below|up to|at most|max(?:imum)?(?: price| budget| limit)?(?: to| is| of)?|budget(?: limit)?(?: to| is| of)?|price cap(?: to| is| of)?|upper price limit(?: to| is| of)?)'],['min','(?:over|above|at least|min(?:imum)?(?: price| budget| limit)?(?: to| is| of)?|lower price limit(?: to| is| of)?)']]){const m=a.remaining.match(new RegExp(re+'\\s+('+amount+')','i'));const v=m&&dollars(m[1]);if(v>=50000&&v<=25000000)f[k]=v;}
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
    for(const [key,re] of Object.entries(featurePatterns)){
      const match=t.match(re);if(!match)continue;const at=match.index||0,pre=t.slice(Math.max(0,at-50),at),post=t.slice(at+match[0].length,at+match[0].length+35);
      const direct=/\b(?:remove|drop|clear|ignore|forget)\s+(?:(?:the|my|our|a)\s+)?$/i.test(pre);
      const multi=/\b(?:remove|drop|clear|ignore|forget)\b[^.!?]{0,35}(?:,|and)\s*$/i.test(pre)&&!/\b(?:add|include|require|show|with|keep)\b/i.test(pre);
      const optional=/^\s*(?:filter|requirement)?\s*(?:is )?(?:no preference|does(?: not|n't|n’t) matter|no longer matters|not required|optional|no filter)/i.test(post);
      if(direct||multi||optional)keys.push(key);
    }
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:min(?:imum)?|lower)\s+(?:interior\s+)?square footage\b/.test(t))keys.push('minSqft');
    else if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:max(?:imum)?|upper)\s+(?:interior\s+)?square footage\b/.test(t))keys.push('maxSqft');
    else if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:interior\s+)?(?:square footage|sqft|size)(?:\s+(?:filter|range))?\b|\b(?:square footage|size) (?:does not|doesn't|doesn’t) matter\b/.test(t))keys.push('minSqft','maxSqft');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:min(?:imum)?|earliest)\s+(?:year built|build year|year)\b/.test(t))keys.push('minYear');
    else if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:max(?:imum)?|latest)\s+(?:year built|build year|year)\b/.test(t))keys.push('maxYear');
    else if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:year built|build year|age)(?:\s+(?:filter|range))?\b|\b(?:any year built|year built (?:does not|doesn't|doesn’t) matter)\b/.test(t))keys.push('minYear','maxYear');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:min(?:imum)?\s+)?(?:lot size|lot square footage|acreage)(?:\s+filter)?\b|\blot size (?:does not|doesn't|doesn’t) matter\b/.test(t))keys.push('minLotSqft');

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
    const issue=explainUnsupported(text);
    if(issue&&(/\b(?:show|find|filter|only|add|change|make it|now|include|require|search)\b/i.test(text)||(!/^(?:what|why|how|is|are|does|do|can|should|would)\b/i.test(text.trim())&&/\b(?:lot|acre|square footage|sqft|square feet|year built|built|basement|casita|guest house|mountain|golf|waterfront|rv garage|days on market|on the market)\b/i.test(text))))return true;
    if(!Object.keys(f).length)return false;
    const explicit=/\b(?:change|update|switch|make it|now|raise|increase|lower|decrease|reduce|instead|actually|only|also|add|filter|refine|limit|show|see|include|look for|how about|what about|try|prefer|must have)\b/i.test(text);
    const directPrice=/^\s*(?:(?:now|just|only)\s+)?(?:under|below|up to|at most|over|above|at least|max(?:imum)?(?: price| budget)?|min(?:imum)?(?: price| budget)?|budget|between|from)\b/i.test(text);
    const exactFeature=/^\s*(?:[a-z]+\s+)?(?:private pool|community pool|no pool|single stor(?:y|ies)|two stor(?:y|ies)|[0-9]+\s+bedrooms?|[0-9]+\s+baths?|[0-9]+\s+car garage)\s*[.!?]?$/i.test(text);
    const exactCity=Object.hasOwn(f,'city')&&cities.some(c=>text.trim().replace(/[.!?]$/,'').toLowerCase()===c.toLowerCase());
    const advancedStandalone=Object.keys(f).some(k=>advancedKeys.includes(k))&&(!/^(?:what|why|how|is|are|does|do|can|should|would)\b/i.test(text.trim())||explicit);
    return explicit||directPrice||exactFeature||exactCity||advancedStandalone;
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
  root.ACE_IDX_LINK={link,cities,reply,embeddedReply,unsupported,explainUnsupported,extract,advancedExtract,advancedKeys,features,clearedFilters,resetSearch,financeQuestion,paused,refineIntent,mergeCriteria};
})(globalThis);
