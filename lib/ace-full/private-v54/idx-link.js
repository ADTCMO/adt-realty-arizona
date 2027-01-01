// Criteria-only adapter. Never fetches, stores, receives or forwards listing data.
(function(root){
  const origin='https://www.adtrealtyaz.com';
  const cities=["Chandler","Gilbert","Mesa","Tempe","Scottsdale","Queen Creek","San Tan Valley","Phoenix","Apache Junction","Anthem","Avondale","Buckeye","Carefree","Cave Creek","El Mirage","Fountain Hills","Gila Bend","Glendale","Goodyear","Guadalupe","Litchfield Park","Paradise Valley","Peoria","Sun City","Sun City West","Surprise","Tolleson","Wickenburg","Youngtown","Aguila","Arlington","Fort McDowell","Laveen","Morristown","New River","Rio Verde","Sun Lakes","Tonopah","Waddell","Wittmann","Arizona City","Casa Grande","Coolidge","Eloy","Florence","Gold Canyon","Kearny","Maricopa","Mammoth","Marana","Oracle","Queen Valley","Superior","Stanfield","San Manuel"];
  const numberFields=[['min','minPrice',1,25000000],['max','maxPrice',1,25000000],['beds','beds',1,10],['baths','baths',1,10],['story','stories',1,2],['garage','garage',1,10],['minSqft','minSqft',100,30000],['maxSqft','maxSqft',100,30000],['minYear','minYear',1800,2100],['maxYear','maxYear',1800,2100],['minLotSqft','minLotSqft',100,10000000]];
  const features=['mountain','golf','basement','guestHouse','waterfront','rvGarage'];
  const advancedKeys=['minSqft','maxSqft','minYear','maxYear','minLotSqft',...features];
  function canonicalCities(value){
    if(typeof value!=='string')return '';
    const list=value.split(',').map(x=>cities.find(c=>c.toLowerCase()===x.trim().toLowerCase()));
    return list.length>=1&&list.length<=5&&list.every(Boolean)&&new Set(list).size===list.length?list.join(','):'';
  }
  // A positive city list followed by explicit exclusions is still a city
  // list, not a request for the whole East Valley.
  function cityExclusionScope(text=''){
    const t=String(text),hits=ownerCityMentions(t);
    const excluded=hits.findIndex((m,i)=>/\b(?:but\s+)?(?:not|except|exclude|avoid|without|anything but|anywhere but|rather than|instead of)\s+(?:in\s+)?$/i.test(t.slice(i?hits[i-1].index+hits[i-1].text.length:0,m.index)));
    if(excluded<0)return null;
    const yes=hits.slice(0,excluded),no=hits.slice(excluded);
    if(!yes.length||yes.length>5||yes.some(m=>no.some(n=>n.city===m.city)))return {issue:true};
    const joined=canonicalCities([...new Set(yes.map(m=>m.city))].join(','));
    for(let i=1;i<yes.length;i++){const gap=t.slice(yes[i-1].index+yes[i-1].text.length,yes[i].index);if(!/^\s*(?:,\s*)?(?:and|or|plus|as well as|&|\/)?\s*$/i.test(gap))return {issue:true};}
    for(let i=1;i<no.length;i++){const gap=t.slice(no[i-1].index+no[i-1].text.length,no[i].index);if(!/^\s*(?:,\s*)?(?:and|or|nor|not|but not|except)?\s*$/i.test(gap))return {issue:true};}
    return joined?{cities:joined}:{issue:true};
  }
  function multiCityPhrase(text=''){
    const scope=cityExclusionScope(text);if(scope)return scope.cities||'';
    const t=String(text),hits=ownerCityMentions(t),distinct=[...new Set(hits.map(x=>x.city))];
    if(distinct.length<2||distinct.length>5||distinct.length!==hits.length)return '';
    if(/\b(?:not|except|avoid|exclude|rather than|instead of|no wait|change from|switch from)\b/i.test(t))return '';
    for(let i=1;i<hits.length;i++){const between=t.slice(hits[i-1].index+hits[i-1].text.length,hits[i].index);// Speech recognition often drops a conjunction: "the Chandler Gilbert area".
      // Adjacent *complete* city names are a list, not a vague East Valley search.
      if(!/^\s*(?:,\s*)?(?:and|or|plus|as well as|&|\/|[-–—])\s*$|^\s*,\s*$|^\s+$/i.test(between))return '';}
    return canonicalCities(distinct.join(','));
  }
  function link(criteria={}){
    const f={};
    if(!criteria.city)return {error:'What city are you thinking?'};
    const canonical=canonicalCities(criteria.city);if(!canonical)return {error:'I can’t search that location in the current IDX feed. Which supported cities are you thinking?'};
    f.city=canonical;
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
    if(criteria.pool&&!['private','none'].includes(criteria.pool))return {error:'I can filter for homes with or without a private pool, but not community pools. Which private-pool preference should I use?'};
    if(['private','none'].includes(criteria.pool))f.pool=criteria.pool;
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
    m=remaining.match(/\bno older than\s+(\d{4})\s+(?:for (?:the )?)?(?:year built|build year|construction year)\b/i);
    if(m){criteria.minYear=+m[1];consume(m);}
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
      if(key==='basement'&&/\b(?:finished|unfinished|walk[- ]?out|full|partial)\s+basement\b|\bbasement\s+(?:with\s+)?(?:walk[- ]?out|finished|unfinished|full|partial)\b/i.test(text)){issues.push('The live IDX currently checks for a basement, not its type or finish. Would any basement be acceptable?');continue;}
      if(key==='golf'&&/\bgolf[- ]course\s+(?:view|membership|nearby)\b/i.test(text)){issues.push('The live IDX can filter for a golf-course lot, not a golf view or membership. Would a golf-course lot work?');continue;}
      if(key==='guestHouse'&&/\b(?:detached|attached|separate)\s+(?:guest[- ]house|casita)\b|\b(?:guest[- ]house|casita)\s+(?:that is\s+)?(?:detached|attached|separate)\b/i.test(text)){issues.push('The live IDX checks for a guest house or casita, not whether it is detached. Would any guest house or casita be acceptable?');continue;}
      criteria[key]=true;
    }
    const orText=text.replace(/\bguest[- ]house\s+or\s+casita\b|\bcasita\s+or\s+guest[- ]house\b/gi,'guest house');
    const present=Object.entries(featurePatterns).filter(([k])=>criteria[k]).map(([k,re])=>({k,m:orText.match(re)})).filter(x=>x.m).sort((a,b)=>a.m.index-b.m.index);
    for(let i=1;i<present.length;i++){const a=present[i-1].m,b=present[i].m,gap=orText.slice(a.index+a[0].length,b.index);if(/^\s*(?:,\s*)?or\s+(?:a\s+|an\s+|the\s+)?$/i.test(gap)){issues.push('The IDX requires every selected feature together. Do you want both features, or should we search one at a time?');break;}}
    for(const key of cleared)delete criteria[key];
    return {criteria,remaining,issues};
  }
  function marketTimeFilter(text=''){
    const t=String(text||'').toLowerCase();
    if(/\b(?:days? on (?:the )?market|dom|market time|listing age|days listed|days active)\b/i.test(t))return true;
    const marker='(?:on (?:the )?market|(?:been )?listed|active|for sale)';
    const duration='(?:\\d+(?:[.,]\\d+)?\\s*\\+?|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)(?:[ -](?:one|two|three|four|five|six|seven|eight|nine|hundred))*)\\s*(?:days?|weeks?|months?|years?)';
    const modifier='(?:for|over|more than|at least|no less than|longer than|under|less than|at most|up to|around|about|roughly|approximately|exactly|a minimum of|a maximum of)';
    if(new RegExp('\\b'+marker+'\\b\\s*(?:'+modifier+'\\s+){0,4}'+duration+'\\b','i').test(t))return true;
    if(new RegExp('\\b'+duration+'\\b\\s*(?:(?:or more|or longer|or less|and up|ago|since|have been|been)\\s+){0,3}'+marker+'\\b','i').test(t))return true;
    // The site also cannot filter/sort by listing date or newest/oldest inventory.
    return /\b(?:newly listed|recently listed|just listed|newest listings?|oldest listings?|stale listings?|listed since|active since|listed (?:in|within) (?:the )?(?:last|past)|list(?:ing)? date|listing recency|listed (?:today|yesterday|this week|last week|this month|last month)|new listings? (?:in|within|from) (?:the )?(?:last|past))\b/i.test(t);
  }
  // Additional common, currently unsupported qualifiers. Never build a broader search from these.
  const unsupportedOther=[
    [/\b(?:school(?:s| district| zone)?|hoa|homeowners association|gated|horse property|condo(?:s)?|townhome(?:s)?|townhouse(?:s)?|duplex|triplex|fourplex|manufactured|mobile home|new construction|new build|open house|accessible|wheelchair|55\s*(?:\+|and (?:older|over)|or older)|senior community|foreclosure|short sale|solar|rv parking|rv gate|mountain access|guest suite|in[- ]law suite)\b/i,'Some requested features are not supported as live filters yet. I will not quietly loosen your search. Which supported filters would you like to use?'],
    [/\b(?:subdivision|neighbo(?:u)?rhood|community name|zip(?: code)?|postal code|school attendance boundary|commute (?:time|distance)|minutes? (?:away|from|of)|distance (?:to|from))\b/i,'This IDX search supports city-level location filters, not that requested neighborhood, ZIP code, boundary or travel-distance filter. Which supported city should I use?'],
    [/\b(?:cul[- ]de[- ]sac|corner lots?|no (?:rear |back )?neighbors|no neighbors behind|lot frontage|lot depth|south[- ]facing|north[- ]facing|east[- ]facing|west[- ]facing|fenced yard|fully fenced|fence(?:d|s)?|backyard size|landscap(?:ing|ed)|covered patio|patio home|covered courtyard)\b/i,'This live IDX does not offer that particular lot, yard, orientation or exterior feature as a verified filter. I can keep your existing search unchanged.'],
    [/\b(?:attached garage|detached garage|tandem garage|oversized garage|garage workshop|motorhome parking|motorhome garage|rv hookups?|no stairs|step[- ]free|single step|open floor plan|great room|split floor plan|primary suite|master bedroom|mother[- ]in[- ]law quarters|separate living quarters|dual primary|dual master|fireplace|elevator|finished attic)\b/i,'The live IDX does not support that more specific interior, accessibility, or garage feature as a verified filter. I can keep your existing criteria and use the supported features.'],
    [/\b(?:heated pools?|saltwater pools?|lap pools?|diving pools?|pool heaters?|pool slides?|spa|hot tub|pool age|pool size|new roof|roof age|year[- ]old roof|old roof|new ac|new hvac|air conditioner age|hvac age|year[- ]old (?:ac|hvac|air conditioner)|recent remodel|fully remodeled|fixer upper|fixer[- ]upper|move[- ]in ready|furnished|unfurnished|remodeled kitchen|granite countertops|quartz countertops)\b/i,'This IDX search cannot verify that specific amenity or condition as a filter. We can keep the existing search and use its verified home features.'],
    [/\b(?:water view|waterfront view|view of (?:the )?golf course|golf[- ]course adjacent|adjacent to (?:the )?golf course|canal frontage|canal[- ]front)\b/i,'I can filter for verified waterfront or golf-course lots, but not that different view or adjacency requirement. Which of the supported lot features would you like?']
  ];
  function fractionalBath(text=''){
    const t=String(text||'').toLowerCase();
    let m=t.match(/\b(\d+)\.(\d+)\s*[- ]?(?:bathrooms?|baths?)\b/);
    if(m&&Number(m[2])>0)return [Number(m[1]),Number(m[1])+1];
    m=t.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine)\s+(?:and\s+(?:a\s+|one\s+)?half|and\s+1\/2|1\/2|½|point\s+five)\s*[- ]?(?:bathrooms?|baths?)\b/);
    if(m){const n=Number(m[1])||wordNums[m[1]];if(n)return [n,n+1];}
    m=t.match(/\b(\d+)½\s*[- ]?(?:bathrooms?|baths?)\b/);if(m)return [+m[1],+m[1]+1];
    return null;
  }
  function resolveBathChoice(text='',choices=[]){
    if(!Array.isArray(choices)||choices.length!==2)return undefined;
    const m=String(text).trim().toLowerCase().match(/^(?:(?:at least|minimum(?: of)?|let's do|let’s do|make it|go with|i(?:'d|’d) like)\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:bathrooms?|baths?)?[.! ]*$/i);
    if(!m)return undefined;const n=Number(m[1])||wordNums[m[1]];return choices.includes(n)?n:undefined;
  }
  function unsupportedCity(text=''){
    const t=String(text||'').toLowerCase();
    // A supported city anywhere in an explicit replacement is valid. In
    // particular, "add Chandler as the city to search in" contains no target
    // after 'to': it already supplied Chandler.
    const mentions=ownerCityMentions(t);
    const explicit=t.match(/\b(?:change|switch|set|move|update)\b[^.!?]{0,28}?\b(?:city|location|area)\b[^.!?]{0,35}?\bto\s+([^.!?]+)/i)||t.match(/\b(?:city|location|area)\s+(?:to|is|should be)\s+([^.!?]+)/i);
    if(explicit){
      const target=explicit[1].trim();
      if(!cities.some(c=>new RegExp('^'+c.toLowerCase()+'\\b').test(target))&&!/^(?:the )?(?:east valley|any city|all cities|anywhere|maricopa county|pinal county|search in|look in)\b/i.test(target))return true;
    }
    const outside=/\b(?:tucson|flagstaff|sedona|prescott|yuma|sierra vista|show low|payson|safford|lake havasu|kingman|fort wayne|scottsdale heights)\b/i;
    if(outside.test(t)&&/\b(?:show|find|search|look|browse|city|change|switch|instead|how about|what about|try|homes?|houses?|listings?|move|now)\b/i.test(t))return true;
    return false;
  }
  function eitherPool(text=''){
    return /\b(?:with\s+(?:a\s+)?(?:private\s+)?pools?\s+(?:and|or)\s+without|with\s+(?:and|or)\s+without\s+(?:a\s+)?(?:private\s+)?pools?|(?:private\s+)?pools?\s+(?:or|and)\s+(?:no\s+(?:private\s+)?pools?|not\b))\b/i.test(text);
  }
  function rentalSearchIssue(text=''){
    const t=String(text);
    const buyingRental=(/\b(?:buy|purchase|invest in|buying)\s+(?:an?\s+|the\s+)?(?:rental|investment property|rental property)\b/i.test(t)||/\brental (?:property|home|house)\s+(?:to buy|for purchase|to purchase)\b/i.test(t))&&!/\b(?:no purchase|not buying|not to buy|rather rent|instead rent)\b/i.test(t);
    const sought=/\b(?:find|show|search(?: for)?|look(?:ing)? for|browse|see|need|want|pull up)\b.{0,55}\b(?:rentals?(?!\s+(?:income|history|market|rates?|comps|estimate|analysis|agreement|law|restriction))|homes?\s+(?:for|to)\s+(?:rent|lease)|houses?\s+(?:for|to)\s+(?:rent|lease)|properties\s+(?:for|to)\s+(?:rent|lease))\b|\b(?:rent|lease)\s+(?:a |an |the )?(?:home|house|property)\b/i.test(t);
    const indirect=/\b(?:find|show|search|browse|look at|see|pull up)\b.{0,65}\b(?:homes?|houses?|properties|listings?)\b.{0,65}\bfor (?:rent|lease)\b/i.test(t);
    return !buyingRental&&(sought||indirect)?'This search is currently set up for homes for sale, not verified rental listings. I won’t treat monthly rent as a purchase price or show sale homes instead.':'';
  }
  function alternativeFeatureHits(text=''){
    const t=String(text),count='(?:[1-9]|10|one|two|three|four|five|six|seven|eight|nine|ten)';
    const descriptors={...featurePatterns,pool:/\b(?:private\s+|community\s+|shared\s+)?pools?\b/i,story:/\b(?:single|one|two|1|2)[- ](?:stor(?:y|ies)|level)\b/i,beds:new RegExp('\\b'+count+'\\s*(?:\\+|plus|or more|and up)?\\s*[- ]?(?:bedrooms?|beds?)\\b','i'),baths:new RegExp('\\b'+count+'\\s*(?:\\+|plus|or more|and up)?\\s*[- ]?(?:bathrooms?|baths?)\\b','i'),garage:new RegExp('\\b'+count+'\\s*[- ]?(?:car garages?|garage (?:spaces?|bays?))\\b','i')};
    const hits=Object.entries(descriptors).flatMap(([key,re])=>[...t.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))].map(m=>({key,start:m.index,end:m.index+m[0].length}))).sort((a,b)=>a.start-b.start||b.end-a.end).filter((m,i,all)=>!all.slice(0,i).some(x=>x.start<=m.start&&x.end>=m.end));
    return hits;
  }
  function alternativeFeatureFields(text=''){
    const t=String(text),hits=alternativeFeatureHits(t),keys=new Set();
    const count='(?:[1-9]|10|one|two|three|four|five|six|seven|eight|nine|ten)';
    const compact=t.match(new RegExp('\\b'+count+'\\s+or\\s+'+count+'\\s*[- ]?(bedrooms?|beds?|bathrooms?|baths?|car garages?|garage (?:spaces?|bays?))\\b','i'));
    if(compact)keys.add(/^bed/i.test(compact[1])?'beds':/^bath/i.test(compact[1])?'baths':'garage');
    for(let i=1;i<hits.length;i++){const a=hits[i-1],b=hits[i],gap=t.slice(a.end,b.start);if(/^\s*(?:,\s*)?or\s+(?:(?:a|an|the|with|without|no|any|at least|homes?|houses?|properties|ones|that have)\s+)*$/i.test(gap)){if(a.key===b.key&&((a.key==='pool'&&eitherPool(t))||a.key==='guestHouse'))continue;keys.add(a.key);keys.add(b.key);}}
    if(/\bor\s+if\b.{0,45}\bthen\b/i.test(t)){const m=t.match(/\bor\s+if\b.{0,45}\bthen\b/i),before=hits.filter(h=>h.end<=m.index).at(-1),after=hits.find(h=>h.start>=m.index+m[0].length);if(before)keys.add(before.key);if(after)keys.add(after.key);}
    return [...keys];
  }
  function alternativeFeatureIssue(text=''){
    const t=String(text);
    if(!/\bor\b|\beither\b/i.test(t))return '';
    if(/\bor\s+if\b.{0,45}\bthen\b/i.test(t)&&/\b(?:pool|basement|garage|casita|mountain|waterfront|golf|bedrooms?|bathrooms?|story|stories)\b/i.test(t))return 'The live IDX uses one combination of filters, so I can’t apply that either-or condition automatically. Which option would you like to search first? I’ll keep your other criteria unchanged.';
    const count='(?:[1-9]|10|one|two|three|four|five|six|seven|eight|nine|ten)';
    if(new RegExp('\\b'+count+'\\s+or\\s+'+count+'\\s*[- ]?(?:bedrooms?|beds?|bathrooms?|baths?|car garages?|garage (?:spaces?|bays?))\\b','i').test(t))return 'I can filter by a minimum bedroom, bathroom or garage count. Which minimum would you like? I’ll keep the rest of your search unchanged.';
    const hits=alternativeFeatureHits(t);
    for(let i=1;i<hits.length;i++){
      const a=hits[i-1],b=hits[i],gap=t.slice(a.end,b.start);
      if(!/^\s*(?:,\s*)?or\s+(?:(?:a|an|the|with|without|no|any|at least|homes?|houses?|properties|ones|that have)\s+)*$/i.test(gap))continue;
      if(a.key===b.key&&a.key==='pool'&&eitherPool(t))continue;
      if(a.key===b.key&&a.key==='guestHouse')continue;
      if(a.key===b.key&&a.key==='story')return 'Would either one- or two-story homes work? I can remove the story filter if you prefer. I’ll keep your other filters unchanged.';
      if(a.key===b.key&&['beds','baths','garage'].includes(a.key))return 'The live IDX accepts a minimum count. Which minimum would you like? I’ll keep the other filters unchanged.';
      if(a.key!==b.key)return 'The live IDX applies selected home features together. You asked for alternatives: should we search for one of those features first, or require both? I’ll keep your other criteria unchanged.';
    }
    return '';
  }
  function explainUnsupported(text=''){
    const rental=rentalSearchIssue(text);if(rental)return rental;
    const cityScope=cityExclusionScope(text);if(cityScope?.issue)return 'Which city or cities would you like to include? I’ll keep the current search unchanged rather than include an excluded city.';
    const alt=alternativeFeatureIssue(text);if(alt)return alt;
    const bath=fractionalBath(text);if(bath)return 'The live IDX currently accepts a whole-number minimum for bathrooms. Did you want at least '+bath[0]+' or at least '+bath[1]+' bathrooms? I’ll keep the prior search unchanged until you choose.';
    if(unsupportedCity(text))return 'That city is not in our currently supported IDX search area. I’ll keep your previous search unchanged. Choose a city in the Maricopa or Pinal area. Available listings depend on our licensed IDX feed.';
    if(marketTimeFilter(text))return 'Days on market and listing-date recency are not available as searchable filters in this IDX feed. I will keep your prior search unchanged and can use the other verified filters.';
    const a=advancedExtract(text);
    if(a.issues.length)return a.issues[0];
    if(/\b(?:at most|up to|no more than|not more than|not over|not above|under|less than|exactly|maximum(?: of)?)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:bedrooms?|beds?|bathrooms?|baths?|car garage)\b|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:or fewer|or less|or under|or below)\s+(?:bedrooms?|beds?|bathrooms?|baths?|car garage)\b|\b\d+\s*[-–]\s*\d+\s+(?:bedrooms?|beds?|bathrooms?|baths?)\b/i.test(text))return 'This live search accepts a minimum bedroom, bathroom or garage count, not an exact count or upper range. What minimum would you like?';
    if(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?(?:bedrooms?|beds?|bathrooms?|baths?|car garages?|garage bays?|garage spaces?)\s+(?:exactly|or fewer|or less|or under|or below|at most|maximum(?!\s+(?:\$|\d{2,})))\b|\b(?:between|from)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:and|to)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?(?:bedrooms?|beds?|bathrooms?|baths?|car garages?|garage bays?|garage spaces?)\b/i.test(text))return 'This live search accepts a minimum bedroom, bathroom or garage count, not an exact count or upper range. What minimum would you like?';
    const prices=priceBounds(a.remaining);if(prices.issue)return prices.issue;

    if(/\b55\s*\+(?!\d)/i.test(text))return 'The live IDX does not support that community age-eligibility filter right now. I can keep your other criteria unchanged.';
    if(/\b(?:within\s+\d+(?:\.\d+)?\s+miles?|\d+(?:\.\d+)?\s+miles?\s+(?:from|of))\b/i.test(text))return 'The live search supports city filters, not a distance radius. Which supported city should I use?';
    for(const [pattern,message] of unsupportedOther)if(pattern.test(text))return message;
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
    // Paired home-price dictation: "five-fifty" means 550, not 55.
    // Range parsing below may infer thousands only from a plausible paired endpoint.
    const colloquial=raw.match(/^(one|two|three|four|five|six|seven|eight|nine)[ -](twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?(?: thousand)?$/);
    if(colloquial){const v=wordNums[colloquial[1]]*100+wordNums[colloquial[2]]+(wordNums[colloquial[3]]||0);return / thousand$/.test(raw)?v*1000:v;}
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
  // A price answer must be interpreted in the context of ACE's last question.
  // Voice dictation may mix clock-shaped shorthand with plain amounts.
  // Only a preceding buyer price/budget question can supply missing thousands.
  function contextualPriceText(raw='',prior={},previous=''){
    const t=String(raw||'');
    const hasClock=/\b\d{1,2}:\d{2}\b/.test(t);
    const explicit=hasClock&&/\b(?:homes?|houses?|listings?|properties|price|budget)\b/i.test(t);
    if((!explicit&&(!prior.city||!/\b(?:price range|price|budget|how much.*(?:spend|pay)|price point)\b/i.test(previous)||!/\?/.test(previous)))
      ||/\b(?:a\.?m\.?|p\.?m\.?|o'clock|time|appointment|showings?|tour|tomorrow|today|morning|afternoon|evening|monthly|per month)\b/i.test(t))return t;
    const token='(?:\\d{1,2}:\\d{2}|\\$?\\d{2,7}(?:,\\d{3}){0,2}(?:\\s*(?:k|thousand))?)';
    const range=new RegExp('\\b(?:between|from|price range(?: is)?|budget(?: is)?)\\s+('+token+')\\s*(?:and|to|[-–—])\\s*('+token+')\\b','i');
    const m=t.match(range);if(!m)return t;
    function resolve(x){
      const c=x.match(/^(\d{1,2}):(\d{2})$/);if(c)return (Number(c[1])*100+Number(c[2]))*1000;
      let v=dollars(x);if(v>=50&&v<5000)v*=1000;return v;
    }
    const lo=resolve(m[1]),hi=resolve(m[2]);if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<50000||hi>25000000||lo>hi)return t;
    return t.replace(m[0],'between $'+lo+' and $'+hi);
  }
  // Owner QA: recover clock-shaped dictated prices only in established buyer
  // search context. Do not reinterpret appointment times or monthly budgets.
  function ownerSearchPriceText(raw='',prior={},previous=''){
    const t=String(raw||'');
    if(!/\b\d{1,2}:\d{2}\b/.test(t)||paused(t)||financeQuestion(t)||/\b(?:a\.?m\.?|p\.?m\.?|o'clock|time|appointment|showings?|tour|meet|meeting|schedule|tomorrow|today|morning|afternoon|evening|monthly|per month)\b/i.test(t))return t;
    const knownCity=!!prior.city||cities.some(c=>new RegExp('\\b'+c+'\\b','i').test(t));
    const budgetContext=/\b(?:price|budget|stay around|stay between|spend|homes?|houses?|listings?)\b/i.test(t)||/\b(?:price|budget|how much.*(?:spend|pay))\b/i.test(previous)&&/\?/.test(previous);
    if(!knownCity||!budgetContext)return t;
    const cap=t.match(/\b(?:raise|increase|lower|reduce|change|set|update|make)\s+(?:(?:my|our|the)\s+)?(?:budget|(?:max(?:imum)?|min(?:imum)?)(?:\s+(?:price|budget|limit))?)\s+to\s+(\d{1,2}):(\d{2})\b/i);
    if(cap&&(prior.min>=50000||prior.max>=50000)){
      const v=(Number(cap[1])*100+Number(cap[2]))*1000;
      if(v>=50000&&v<=25000000)return t.replace(cap[0],cap[0].replace(/\d{1,2}:\d{2}$/,'$'+v));
    }
    const token='(?:\\d{1,2}:\\d{2}|\\$?\\d{1,3}(?:,\\d{3})+|\\$?\\d{2,7}(?:\\s*(?:k|thousand))?)';
    const range=new RegExp('(?:\\b(?:between|from|around|price range(?: is)?|budget(?: is)?)\\s+|^\\s*)('+token+')\\s*(?:and|to|[-–—])\\s*('+token+')\\b','i');
    const m=t.match(range);if(!m||!/:/.test(m[1]+m[2]))return t;
    const asPrice=x=>{const c=x.match(/^(\d{1,2}):(\d{2})$/);if(c)return (Number(c[1])*100+Number(c[2]))*1000;let v=dollars(x);if(v>=50&&v<5000)v*=1000;return v;};
    const lo=asPrice(m[1]),hi=asPrice(m[2]);
    if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<50000||hi>25000000||lo>hi)return t;
    return t.replace(m[0],'between $'+lo+' and $'+hi);
  }
  // Owner-only intent adapter. Kept separate from public extract/refine behavior.
  // Dropping a requirement includes both homes with and without private pools;
  // asking exclusively for no private pool is a distinct IDX constraint.
  function ownerPoolIntent(raw=''){
    const t=String(raw||'').toLowerCase();
    if(!/\bpools?\b/.test(t)||paused(t)&&!/\bno longer (?:need|require)\s+(?:a\s+|any\s+)?(?:private\s+)?pools?\b/i.test(t)||financeQuestion(t)||/\b(?:don['’]t|do not|never)\s+(?:remove|drop|clear|take|forget)\b/i.test(t))return '';
    if(/^\s*(?:what|why|how|does|do|should|would|is|are)\b/i.test(t)&&!/^(?:would you|can you|could you)\s+(?:remove|drop|clear|take|include|show)\b/i.test(t))return '';
    if(eitherPool(t)&&!/\b(?:community|shared|public)\s+pools?\b/i.test(t))return 'remove';
    if(/\b(?:community|shared|public)\s+pools?\b/i.test(t))return 'community';
    const house='(?:homes?|houses?|properties|listings?|ones|those|them)';
    const noPool='(?:without\\s+(?:(?:a|any|private)\\s+)*pools?|(?:that\\s+)?(?:do not|don[’\']t|does not|doesn[’\']t)\\s+have\\s+(?:(?:a|any|private)\\s+)*pools?|with\\s+no\\s+(?:private\\s+)?pools?)';
    const exactNo=new RegExp('\\b(?:only|exclusively|must\\s+(?:be|have))\\b[^.!?]{0,50}'+noPool+'\\b','i');
    if(exactNo.test(t)||/\b(?:only|exclusively)\s+(?:homes?\s+with\s+)?no\s+(?:private\s+)?pools?\b|\b(?:i|we)\s+(?:don't|don’t|do not)\s+want\s+(?:a\s+|any\s+)?(?:private\s+)?pools?\b|\b(?:prefer|rather have|rather see)\s+(?:homes?\s+)?(?:without\s+(?:a\s+)?|no\s+)(?:private\s+)?pools?\b|^\s*(?:no|without)\s+(?:(?:a|any|private)\s+)*pools?(?: at all| whatsoever)?[.! ]*$/i.test(t))return 'exclude';
    const drop=/\b(?:remove|drop|clear|ignore|forget)\s+(?:(?:the|my|our|a)\s+)*(?:private\s+)?pools?\b|\btake\s+(?:(?:the|my|our|a)\s+)*(?:private\s+)?pools?\s+(?:away|out|off)\b|\b(?:remove|drop|clear|take)\b[^.!?]{0,35}\bpools?\s+(?:filter|requirement)\b|\b(?:no longer (?:need|require)|don['’]t need|do not need|no need for)\s+(?:a\s+|any\s+)?(?:private\s+)?pools?\b/i.test(t);
    const include=new RegExp('\\b(?:include|add|also show|show also|show both|both)\\b[^.!?]{0,40}'+house+'\\s+'+noPool+'\\b','i');
    const both=/\b(?:with\s+(?:a\s+)?(?:private\s+)?pools?\s+(?:and|or)\s+without|with\s+(?:and|or)\s+without\s+(?:a\s+)?(?:private\s+)?pools?|pools?\s+(?:or|and)\s+no\s+pools?)\b/i.test(t);
    if(drop||include.test(t)||both||clearedFilters(t).includes('pool'))return 'remove';
    if(new RegExp('\\b(?:show|find|see|want|need|look for|prefer|search)\\b[^.!?]{0,45}'+noPool+'\\b','i').test(t))return 'exclude';
    return '';
  }
  // Owner QA normalization for spoken corrections in a known, active search.
  // Canonical criteria parsing and the public search behavior remain unchanged.
  function ownerRefinementText(raw='',prior={}){
    let t=String(raw||'');
    if(!prior.city||financeQuestion(t)||paused(t)&&!ownerPoolIntent(t))return t;
    t=t.replace(/\b(the|my|our|a|is|to|bedrooms?|bathrooms?|baths?|garage|price|budget)\s+\1\b/gi,'$1');
    // A prior city mentioned as a comparison is not an additional city.
    t=t.replace(/\b(?:same (?:other )?(?:stuff|parameters|criteria|filters|requirements)(?: as| from) (?:in )?)([A-Za-z ]+?)(?=[,.!?]|\s+(?:but|and|except|with|without)\b|$)/gi,(whole,ref)=>ownerCityMentions(ref).some(m=>m.city===prior.city)?'same criteria':whole);
    t=t.replace(/\bmake\s+those\b/gi,'make that');
    t=t.replace(/\b(?:my|our|the) (?:top|upper|highest) price\b/gi,'maximum price');
    t=t.replace(/\b(?:i|we) (?:don['’]t|do not) (?:really )?care (?:how many|what number of) (?:car )?garages?(?: it has| there are)?(?: anymore)?\b/gi,'remove garage filter');
    const featureSwitch=t.match(/\b(?:change|switch|replace|swap)\b.{0,22}\bfrom\s+(.+?)\s+to\s+(.+)$/i)||t.match(/\binstead of\s+(.+?)\s*,?\s+(?:i|we) (?:want|would like|prefer|need)\s+(.+)$/i);
    if(featureSwitch){const from=Object.keys(featurePatterns).filter(k=>featurePatterns[k].test(featureSwitch[1]));const to=Object.keys(featurePatterns).filter(k=>featurePatterns[k].test(featureSwitch[2]));if(from.length===1&&to.length===1&&from[0]!==to[0])t='remove '+featureNames[from[0]]+' filter; require '+featureNames[to[0]];}
    const loc=ownerCityMentions(t);
    if(loc.length===1&&/\b(?:same (?:parameters|criteria|filters|requirements)|add .{0,50} as (?:the |my )?city|i said|switch (?:it )?to|look in)\b/i.test(t)&&!Object.keys(extract(t)).some(k=>k!=='city'&&k!=='area'))t='switch to '+loc[0].city;

    t=t.replace(/^(?:\s*(?:please|actually|okay|yeah)[,. ]+)?(?:make|change|set|update)\s+(?:the\s+)?(?:baths?|bathrooms?)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:baths?|bathrooms?)[.! ]*$/i,'$1 bathrooms');
    t=t.replace(/\b(one|two|1|2)[ -]levels?\b/gi,'$1 story');
    t=t.replace(/\b(?:drop|remove|clear)\s+(?:(?:the|my|our)\s+)?bath(?:s)?\s+(?:filter|requirement)\b/gi,'remove bathroom filter');
    // Normalize several ways of dropping an existing supported requirement.
    const feature='(?:mountain[- ]views?|golf[- ]course(?:[- ]lot)?|basement|guest[- ]house|casita|waterfront|rv[- ]garage|(?:single|one|two|1|2)[- ]stor(?:y|ies)|story|stories|bedrooms?|bathrooms?|baths?|garage|square footage|lot size|year built)';
    t=t.replace(new RegExp('\\btake\\s+(?:(?:the|my|our)\\s+)?('+feature+')\\s+(?:away|out|off)\\b','gi'),'remove $1 filter');
    t=t.replace(new RegExp('\\b('+feature+')\\s+(?:do not|does not|don[’\']t|doesn[’\']t)\\s+matter\\b','gi'),'remove $1 filter');
    // Resolve direction from the actual correction syntax, not mention order.
    const locs=ownerCityMentions(t);
    if(locs.length===2){
      const [a,b]=locs;
      const before=t.slice(0,a.index),between=t.slice(a.index+a.text.length,b.index);
      let chosen='';
      if(/^\s*[,;]?\s*(?:instead of|rather than|not|but not)\s*$/i.test(between))chosen=a.city;
      else if(/\bfrom\s*$/i.test(before)&&/^\s+to\s+$/i.test(between))chosen=b.city;
      else if(/\b(?:not|no)\s*$/i.test(before)&&/^\s*[,;]?\s*(?:(?:but|instead|actually)\s*)?$/i.test(between))chosen=b.city;
      else if(/^\s*[,;]?\s*(?:no[, ]+)?(?:actually|make that|rather|switch to|change to|instead)\s*$/i.test(between))chosen=b.city;
      if(chosen&&a.city!==b.city){
        const start=before.match(/(?:\bfrom|\bnot|\bno)\s*$/i)?.index??a.index;
        t=t.slice(0,start)+'switch to '+chosen+t.slice(b.index+b.text.length);
      }
    }
    return t;
  }
  function ownerCityMentions(text=''){
    const t=String(text||'');
    const hits=cities.flatMap(c=>[...t.matchAll(new RegExp('\\b'+c+'\\b','gi'))].filter(m=>!(c==='Maricopa'&&/^\s+county\b/i.test(t.slice(m.index+m[0].length)))).map(m=>({city:c,index:m.index,text:m[0]})));
    return hits.sort((a,b)=>a.index-b.index||b.text.length-a.text.length).filter((m,i,all)=>!all.slice(0,i).some(x=>x.index<=m.index&&x.index+x.text.length>=m.index+m.text.length));
  }
  function ownerRefinementIssue(text='',prior={}){
    if(!prior.city||paused(text)||financeQuestion(text)||educationQuestion(text))return '';
    const t=String(text||'');
    const alt=alternativeFeatureIssue(t);if(alt)return alt;
    const mentioned=[...new Set(ownerCityMentions(t).map(x=>x.city))];
    const additions=ownerCityMentions(t).some(m=>{
      if(m.city===prior.city)return false;
      const before=t.slice(0,m.index),after=t.slice(m.index+m.text.length);
      return /\b(?:include|add|also(?: look| search| show)?(?: in)?|as well as|along with)\s*(?:(?:homes?|houses?|properties|listings?)\s+(?:in|from)\s+)?$/i.test(before)||/^\s+(?:too|as well|in addition)\b/i.test(after);
    });
    const wide=/\b(?:include|add|also|both|anywhere in|all of)\s+(?:the )?east valley\b/i.test(t);
    if(mentioned.length>1&&(!multiCityPhrase(t)||/\beither\b/i.test(t))||additions||wide)return 'Please choose the cities you want me to search. Which city should I use: '+prior.city+' or '+(mentioned.filter(c=>c!==prior.city).join(' or ')||'another city')+'? I’ll keep all your current filters unchanged until you choose.';
    // A single negative city is not a switch to that rejected city.
    if(mentioned.length===1&&/\b(?:not|exclude|avoid|without|except|anything but|anywhere but)\s+(?:in\s+)?$/i.test(t.slice(0,ownerCityMentions(t)[0].index)))return 'Which city should I search instead? I’ll keep the current search unchanged until you choose.';
    const p=priceBounds(advancedExtract(t).remaining);
    if(p.issue)return p.issue;
    // Incomplete dollar-bound correction is not permission to reissue unchanged filters.
    const explicit=/\b(?:change|raise|lower|increase|decrease|reduce|make|set|update)\b.{0,20}\b(?:budget|price|max(?:imum)?|min(?:imum)?)\b|\b(?:raise|lower|increase|decrease|reduce)\s+it\b[^.!?]{0,20}(?:\$|\d)|\b(?:max(?:imum)?|min(?:imum)?|budget|price)\s*(?:price|budget|limit)?\s*(?:to|is|from|should be)\b|^\s*(?:now\s+)?from\s+\$?\d+/i.test(t);
    if(explicit&&p.criteria.min===undefined&&p.criteria.max===undefined&&!Object.keys(extract(t)).some(k=>['city','area','beds','baths','story','garage','pool',...advancedKeys].includes(k)))return 'What dollar amount or price range should I use? I’ll keep your current search unchanged until you confirm.';
    return '';
  }
  // A conversational turn can describe the sale property, then ask for a
  // different purchase. Only the explicitly identified buyer clause may
  // contribute to IDX criteria; a seller-only description contributes none.
  function buyerCriteriaText(text=''){
    const t=String(text||'').trim();
    const own=/\b(?:my|our)\s+(?:(?:current|existing|own)\s+)?(?:home|house|property|listing)\b(?!\s+search)/i;
    if(!own.test(t))return t;
    const buy=/\b(?:show|see|browse|look at|look for|find|search(?: for)?|pull up)\s+(?:(?:me|some|the|matching|available|single[- ]story|two[- ]story|new|a|an)\s+){0,5}(?:homes?|houses?|properties|listings)\b|\b(?:want|like|need|plan|hope|looking)\s+to\s+buy\s+(?:a |an |my next |our next )?(?:home|house|property)\b/i;
    const cuts=[...t.matchAll(/\b(?:but(?: now)?|and(?: now| then)?|actually|instead|while)\b[,. ]*/gi)];
    for(const c of [...cuts].reverse()){const before=t.slice(0,c.index),after=t.slice(c.index+c[0].length);if(own.test(before)&&buy.test(after)&&!own.test(after))return after.trim();}
    for(const c of cuts){const before=t.slice(0,c.index),after=t.slice(c.index+c[0].length);if(buy.test(before)&&!own.test(before)&&own.test(after))return before.trim();}
    if(/^\s*(?:show|find|browse|look at|search|pull up)\b/i.test(t)&&buy.test(t)&&!/\b(?:sell|selling|listing|listed|has|worth|value)\b/i.test(t))return t;
    return '';
  }
  function ownerSearchConfirmation(text=''){
    const t=String(text||'').trim().replace(/^\s*(?:(?:uh|um|er|well)[,. ]+)+/i,'');
    if(/^(?:(?:yeah|yes|yep|okay|ok|sure)[,. ]+)?(?:that(?:'d|’d| would) be great|sounds good|that sounds good|go ahead)[,. ]+(?:please )?show me (?:the |matching )?(?:homes|houses|listings)[.!?, ]*$/i.test(t))return true;
    return /^(?:(?:yeah|yes|yep|okay|ok|sure|absolutely|of course)[,. ]+)?(?:sounds good|you got it|that sounds good|that(?:'s|’s| is) (?:right|correct|good|fine|perfect)|that(?:'d|’d| would) be great|that works|looks good|correct|right|exactly|perfect)[.!?, ]*$/i.test(t)||/^(?:(?:yes|yeah|yep|sure|okay|ok|of course|absolutely|sounds good|go ahead|i(?:'d|’d| would) love to|show me|please do|please|why not|that works|that(?:'d|’d| would) be great)(?:[,.! ]+please)?|(?:yes|yeah|yep|sure|okay|ok)[,.! ]+(?:go ahead|show me|please do))[.!?, ]*$/i.test(t);
  }
  // Browsing is read-only. Its conversational assent can be broader than
  // the tightly scoped assent used for CMA/showing review and submission.
  function searchOfferAcceptance(text=''){
    if(ownerSearchConfirmation(text))return true;
    // Mobile recognition may hear "yes, that'd be great" as "yes I'd be great".
    // This is deliberately confined to a pending read-only listing offer.
    if(/^(?:yes|yeah|yep|sure|okay|ok)[,. ]+i(?:'d|’d| would) be great[.!?, ]*$/i.test(String(text||'').trim()))return true;
    const t=String(text||'').trim().toLowerCase().replace(/[’‘]/g,"'").replace(/[.!?, ]+$/,'').replace(/^(?:(?:uh|um|er|well|yeah|yes|yep|sure|okay|ok|absolutely|of course)[,. ]+)+/,'');
    return /^(?:please )?(?:(?:go ahead(?: and)? |let's )?(?:(?:show|pull) (?:me(?: (?:them|those|what you (?:have|got)))?|them|those)(?: up)?|(?:see|look at|browse) (?:them|those|the (?:homes|houses|listings|results)|what you (?:have|got))|do (?:that|it))|why not)(?: please)?$/.test(t);
  }
  function ownerSearchDecline(text=''){
    const t=String(text||'').trim().replace(/^\s*(?:(?:uh|um|er|well)[,. ]+)+/i,'');
    return /^(?:(?:no|nope|nah)[,. ]*(?:thanks|thank you|not (?:right )?now|not today|not yet|maybe later|i changed my mind|just browsing)?|not (?:right )?now|not today|not yet|maybe later|rather not|i(?:'m|’m| am) just browsing|just browsing|no thanks maybe later)[.!?, ]*$/i.test(t);
  }
  // Natural elliptical display commands: "let's see single story four bedrooms in Gilbert".
  // A feature list alone is discovery, and "see if/how" is not a search request.
  function featureBrowse(text=''){
    const t=String(text||'').trim().replace(/[’‘]/g,"'");
    if(paused(t)||financeQuestion(t)||educationQuestion(t)||/\b(?:showing|tour|appointment|see if|see how|see whether|see why|show (?:me|us) (?:if|how|why|whether)|find out|what does)\b/i.test(t))return false;
    if(!/\b(?:let's (?:see|look at|browse)|show (?:me|us)|find (?:me|us)|pull up|(?:i|we) (?:would like|want) to see|i'd like to see)\b/i.test(t))return false;
    const f=extract(t);return Object.keys(f).some(k=>['beds','baths','story','garage','pool',...advancedKeys].includes(k))&&(!!f.city||!!f.area||/\b(?:homes?|houses?|listings?|properties|ones|them|results)\b/i.test(t)||Object.keys(f).length>=2);
  }
  // A refusal of a lender referral is not a refusal of home search.
  // Only split a clear referral decision followed by an independent,
  // affirmative browse command. Never strip a substantive financing question.
  function lenderBrowseSplit(raw=''){
    const t=String(raw||'').trim().replace(/[’‘]/g,"'");
    const refusal=/^(?:(?:uh|um|well|actually|okay|ok|yeah)[,. ]+)*(?:(?:no(?: thanks)?[,]?\s+(?:a |an |your )?(?:loan officer|lender|loan expert)(?:\s+(?:referral|introduction|contact))?(?:\s+(?:for now|yet|right now|please))?)|(?:(?:i|we) (?:don't|do not|would rather not) (?:need|want|use|talk to|speak to) (?:a |an |your )?(?:loan officer|lender|loan expert)(?:\s+(?:for now|yet|right now|please))?))[.!?;,]+\s*/i;
    const m=t.match(refusal);if(!m)return null;
    const tail=t.slice(m[0].length).replace(/^(?:(?:can|could) (?:we|i|you) (?:just |still )?(?:browse|look around|search)(?: for homes)?[?!.;,]+\s*)/i,'');
    if(!tail||paused(tail)||financeQuestion(tail)||educationQuestion(tail)||/\b(?:show (?:me|us) (?:if|how|why|whether)|see (?:if|how|why|whether)|find out)\b/i.test(tail))return null;
    const direct=/^(?:(?:yeah|yes|yep|sure|okay|ok|actually|please|well|um|uh)[,. ]+)*(?:let's (?:see|browse|look at)|show (?:me|us)|find (?:me|us)|pull up|(?:i|we) (?:want|would like) to see|i'd like to see|(?:can|could) you show (?:me|us))\b/i.test(tail);
    if(!direct||!featureBrowse(tail)&&!/\b(?:homes?|houses?|listings?|properties|matches|results)\b/i.test(tail))return null;
    return {leading:m[0].trim(),followup:tail,preference:'declined'};
  }
  function shorthandPriceDraft(text=''){
    const t=String(text||'');
    if(!featureBrowse(t)&&!/\b(?:homes?|houses?|listings?|properties|budget|price)\b/i.test(t)||financeQuestion(t)||educationQuestion(t)||paused(t)||/\b(?:a\.?m\.?|p\.?m\.?|appointment|showing|tour|monthly|per month|a month)\b/i.test(t))return null;
    const rx=new RegExp('\\b(under|below|up to|at most|max(?:imum)?(?: price| budget| limit)?)\\s+('+amount+')','i');
    const m=t.match(rx);if(!m)return null;
    const raw=m[2].trim(),tail=t.slice(m.index+m[0].length);
    if(/[$,]|\b(?:thousand|million|\d+k|\d+m|k|m)\b/i.test(raw)||/^\s*(?:dollars?|sq\.?\s*ft|square feet|acres?|feet|years?|days?|miles?|percent|%)/i.test(tail))return null;
    const v=dollars(raw);if(!Number.isSafeInteger(v)||v<50||v>=5000)return null;
    return {value:v*1000,text:t.replace(m[0],m[1]+' $'+v*1000)};
  }
  function contextualBrowse(text=''){
    return /\b(?:show|see|browse|list|pull up|look at)\s+(?:me\s+)?(?:those|them|these|the ones|matching ones|some options|what (?:you (?:have|have got|can find|have available)|is available|we can find)|what['’]s (?:available|out there)|what you['’]ve got)\b/i.test(text);
  }
  function priceBounds(text=''){
    const count='(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)';
    const countUnit='(?:bedrooms?|beds?|bathrooms?|baths?|car(?:\\s+garages?)?|garage(?:s?|\\s+(?:bays?|spaces?))|stor(?:y|ies)|levels?)';
    let t=contextualPriceText(text).toLowerCase();
    // Mobile dictation sometimes turns spoken home prices into clock times
    // (e.g. "homes between 4:50 and 5:50"). Interpret only explicitly
    // price/home-search-qualified ranges, never a requested tour or time.
    const clockRange=/\b(?:between|from|price range(?: is)?)\s+(\d{1,2}):(\d{2})\s*(?:and|to|[-–—])\s*(\d{1,2}):(\d{2})\b/i;
    const clock=t.match(clockRange);
    const timeContext=/\b(?:a\.?m\.?|p\.?m\.?|o'clock|time|appointment|showings?|tour|tomorrow|today|morning|afternoon|evening|at\s+\d{1,2}:\d{2})\b/i.test(t);
    if(clock&&!timeContext){
      const lo=Number(clock[1])*100+Number(clock[2]),hi=Number(clock[3])*100+Number(clock[4]);
      if(lo>=100&&hi>=100&&lo<=4999&&hi<=4999){
        if(/\b(?:homes?|houses?|listings?|properties|price|budget)\b/i.test(t)){
          t=t.replace(clock[0],'between '+lo+'k and '+hi+'k');
        }else{
          return {criteria:{},issue:'Did you mean $'+(lo*1000).toLocaleString('en-US')+'–$'+(hi*1000).toLocaleString('en-US')+' as your home price range? Please give the price range in dollars. I’ll keep the prior search unchanged.'};
        }
      }
    }
    // Strip explicitly supported count criteria to avoid treating "at least 4 bedrooms" as a price.
    t=t.replace(new RegExp('(?:at least|minimum(?: of)?|min|over|above)?\\s*'+count+'\\s*(?:\\+|plus|or more|and up|or greater)?\\s*[- ]?'+countUnit+'\\b','gi'),' ');
    t=t.replace(/\b(?:not|no)\s+(?:over|above|more than|higher than)\b|\b(?:less than|no greater than|not to exceed)\b/g,'up to');
    t=t.replace(/\b(?:not|no)\s+(?:under|below|less than|lower than)\b/g,'at least');
    t=t.replace(/\bmore than\b/g,'over');
    const criteria={},issues=[];
    const valid=v=>Number.isSafeInteger(v)&&v>=50000&&v<=25000000;
    const rangeIssue=(a,b)=>{
      if(a>=50&&a<5000&&b>=50&&b<5000)return 'Do you mean $'+(a*1000).toLocaleString('en-US')+'–$'+(b*1000).toLocaleString('en-US')+'? I’ll keep the prior search unchanged until you confirm the price range.';
      return 'Please clarify the price range in dollars, such as $450,000–$500,000. I’ll keep the prior search unchanged.';
    };
    const add=(key,value)=>{if(!valid(value)){issues.push('Please clarify the price '+(key==='max'?'maximum':'minimum')+' in dollars, such as $600,000. I’ll keep the prior search unchanged.');return;}if(criteria[key]===undefined)criteria[key]=value;else criteria[key]=key==='max'?Math.min(criteria[key],value):Math.max(criteria[key],value)};
    // "Change the max from 500k to 600k" changes only the cap, not the lower endpoint.
    const change=t.match(new RegExp('(?:change|raise|lower|update|increase|decrease)\\b[^.!?]{0,35}?(max(?:imum)?(?: price| budget| limit)?|min(?:imum)?(?: price| budget| limit)?|budget)\\s+from\\s+('+amount+')\\s+to\\s+('+amount+')','i'));
    if(change){const k=/min/.test(change[1])?'min':'max';add(k,dollars(change[3]));t=t.replace(change[0],' ');}
    // Explicit range and dollar-marked shorthand. Infer missing thousands only from a valid paired endpoint.
    let range=t.match(new RegExp('(?:between|from|price range(?: is)?)\\s+('+amount+')\\s*(?:and|to|[-–—]|,)\\s*('+amount+')','i'));
    if(!range)range=t.match(new RegExp('('+amount+')\\s*(?:to|[-–—])\\s*('+amount+')','i'));
    if(range){
      let a=dollars(range[1]),b=dollars(range[2]);
      if(a>=50&&a<5000&&b>=50000)a*=1000;if(b>=50&&b<5000&&a>=50000)b*=1000;
      if(valid(a)&&valid(b)){add('min',a);add('max',b);}
      else if(/\b(?:between|from|price range)\b|\$|\b(?:thousand|million|[km])\b/i.test(range[0])||a>=50&&b>=50)issues.push(rangeIssue(a,b));
      t=t.replace(range[0],' ');
    }
    for(const [k,re] of [['max','(?:under|below|up to|at most|max(?:imum)?(?: price| budget| limit)?(?: to| is| of| should be| will be)?|budget(?: limit)?(?: to| is| of)?|price cap(?: to| is| of)?|upper price limit(?: to| is| of)?)'],['min','(?:over|above|at least|min(?:imum)?(?: price| budget| limit)?(?: to| is| of| should be| will be)?|lower price limit(?: to| is| of)?)']]){
      const pattern=new RegExp('\\b'+re+'\\s+('+amount+')','gi');
      for(const m of [...t.matchAll(pattern)]){add(k,dollars(m[1]));t=t.replace(m[0],' ');}
    }
    // Natural spoken correction: "$600,000 my maximum" / "$450k, our minimum".
    // The explicit bound label controls direction; invalid shorthand clarifies.
    for(const [k,re] of [['max','max(?:imum)?'],['min','min(?:imum)?']]){
      const pattern=new RegExp('('+amount+')(?:\\s*,\\s*|\\s+)(?:as\\s+)?(?:my|our|the)\\s+'+re+'(?:\\s+(?:price|budget|limit))?\\b','gi');
      for(const m of [...t.matchAll(pattern)]){add(k,dollars(m[1]));t=t.replace(m[0],' ');}
    }
    for(const [k,re] of [['max','(?:or less|and less|or under|and under|or below|and below|or lower|or cheaper|maximum|max)'],['min','(?:or more|and more|or over|and over|or above|and above|or higher|and up|minimum|min)']]){
      const pattern=new RegExp('('+amount+')\\s+'+re+'\\b','gi');
      for(const m of [...t.matchAll(pattern)]){add(k,dollars(m[1]));t=t.replace(m[0],' ');}
    }
    if(/\b(?:make|change|set|raise|lower|increase|decrease|update)\b[^.!?]{0,80}\b(?:my|our|the)\s+(?:max(?:imum)?|min(?:imum)?)(?:\s+(?:price|budget|limit))?\b/i.test(t))issues.push('What dollar amount should I use for that price limit? I’ll keep the prior search unchanged.');
    // An explicit price-bound clause left over is not permission to discard it.
    if(/\b(?:price range|max(?:imum)? price|min(?:imum)? price|price cap|budget(?: limit)?|under|below|up to|at most|over|above|at least)\b\s*(?:to|is|of)?\s*(?:\$|\d|one|two|three|four|five|six|seven|eight|nine|ten|half|quarter)/i.test(t))issues.push('I couldn’t reliably interpret that price constraint. Please state the minimum or maximum in dollars; I’ll keep the prior search unchanged.');
    return {criteria,issue:issues[0]||''};
  }
  function extract(text=''){
    const t=text.toLowerCase().replace(/\b(\d+)\.0+\s*[- ]?(bathrooms?|baths?)\b/g,'$1 $2'),a=advancedExtract(text),f={...a.criteria};const hit=[...new Set(ownerCityMentions(t).map(x=>x.city))];
    const cityScope=cityExclusionScope(text);if(cityScope?.cities)f.city=cityScope.cities;else if(!cityScope&&hit.length===1)f.city=hit[0];else if(!cityScope&&hit.length>1){const joined=multiCityPhrase(text);if(joined)f.city=joined;else f.area='East Valley';}
    if(/\beast valley\b/.test(t)&&!f.city&&!cityScope)f.area='East Valley';
    const matches=(p)=>t.match(p);
    const int=m=>m&&(Number(m[1])||wordNums[m[1]]);
    for(const [k,re] of [['beds',/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\+|plus|or more|and up|or greater)?\s*[- ]?(?:bedrooms?|beds?)\b/],['baths',/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\+|plus|or more|and up|or greater)?\s*[- ]?(?:bathrooms?|baths?)\b/],['garage',/(\d+|one|two|three|four|five|six)\s*[- ]?(?:car garages?|garage (?:bays?|spaces?))\b/]]){const first=matches(re),all=[...t.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))],recent=all.at(-1);const n=int(first&&recent&&recent.index>first.index&&/\b(?:sorry|actually|correction|no wait|make that|instead|rather)\b/i.test(t.slice(first.index,recent.index))?recent:first);if(n)f[k]=n;}
    const countValue='(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)';
    for(const [key,label,tail] of [['beds','(?:bedrooms?|beds?)',''],['baths','(?:bathrooms?|baths?)',''],['garage','(?:garage(?:s| spaces| bays)?)','(?:\\s+cars?)?']]){
      const prefix=new RegExp('^(?:\\s*(?:(?:change|make|set|update)\\s+(?:the\\s+)?)?)'+label+'\\s*(?::|to|of|for|is)?\\s*'+countValue+tail+'[.!? ]*$','i');
      const m=t.match(prefix);if(m)f[key]=Number(m[1])||wordNums[m[1]];
    }
    const garageFor=t.match(/\bgarage\s+(?:for|to fit|that fits)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+cars?\b/i);
    if(garageFor)f.garage=Number(garageFor[1])||wordNums[garageFor[1]];
    if(/single[- ]stor(?:y|ies)|single[- ]store(?=\s+(?:homes?|houses?|properties|with|and|under|over))|single[- ]level|one[- ]stor(?:y|ies)|one[- ]level|\b1[- ]stor(?:y|ies)\b|\b1[- ]level\b/.test(t))f.story=1;
    if(/two[- ]stor(?:y|ies)|two[- ]level|\b2[- ]stor(?:y|ies)\b|\b2[- ]level\b/.test(t))f.story=2;
    if(/\bpools?\b/.test(t))f.pool=/\b(?:community|shared|public)\s+pools?\b/.test(t)?'community':/\b(?:no\s+(?:private\s+)?pools?|without\s+(?:any\s+|a\s+)?(?:private\s+)?pools?|(?:don't|don’t|do not)\s+(?:want|need)\s+(?:a\s+|any\s+)?(?:private\s+)?pools?)\b/.test(t)?'none':'private';
    Object.assign(f,priceBounds(a.remaining).criteria);
    if(fractionalBath(text))delete f.baths;
    for(const key of clearedFilters(t))delete f[key];
    return f;
  }
  function clearedFilters(text=''){
    const t=text.toLowerCase(),keys=[];
    if(eitherPool(t)&&!/\b(?:community|shared|public)\s+pools?\b/i.test(t))keys.push('pool');
    if(/\b(?:remove|drop|clear|ignore|forget)\s+(?:(?:the|my|our|a)\s+)?(?:private\s+)?pools?(?:\s+filter|\s+requirement)?\b|\b(?:no pools? (?:filter|preference|requirement)|any pools? (?:is|are) fine|pools? (?:do not|does not|don't|don’t|doesn't|doesn’t) matter|pools? (?:(?:is|are) )?optional|pools? not required)\b/.test(t))keys.push('pool');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:min(?:imum)?|lower)\s+(?:price|budget|limit)(?:\s+filter)?\b|\bno minimum price\b/.test(t))keys.push('min');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:max(?:imum)?|upper)\s+(?:price|budget|limit)(?:\s+filter)?\b|\bno maximum price\b/.test(t))keys.push('max');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?garage(?:\s+filter|\s+requirement)?\b|\b(?:any garage|garage (?:does not|doesn't|doesn’t) matter)\b/.test(t))keys.push('garage');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?(?:story|stories|(?:single|one|two|1|2)[- ]stor(?:y|ies))(?:\s+filter|\s+requirement)?\b|\b(?:any stor(?:y|ies)|any number of stories|stories (?:do not|don't|don’t) matter)\b/.test(t))keys.push('story');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?bedrooms?(?:\s+filter|\s+requirement)?\b|\bany number of bedrooms\b/.test(t))keys.push('beds');
    if(/\b(?:remove|drop|clear|ignore)\s+(?:(?:the|my|our)\s+)?bathrooms?(?:\s+filter|\s+requirement)?\b|\bany number of bathrooms\b/.test(t))keys.push('baths');
    if(/\b(?:anywhere|any city|all cities|remove (?:the )?city filter)\b/.test(t))keys.push('city','area');
    for(const [key,re] of Object.entries(featurePatterns)){
      const mentions=[...t.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))];
      for(const match of mentions){const at=match.index||0,pre=t.slice(Math.max(0,at-50),at),post=t.slice(at+match[0].length,at+match[0].length+90);
      const direct=/\b(?:remove|drop|clear|ignore|forget)\s+(?:(?:the|my|our|a)\s+)?$/i.test(pre);
      const multi=/\b(?:remove|drop|clear|ignore|forget)\b[^.!?]{0,35}(?:,|and)\s*$/i.test(pre)&&!/\b(?:add|include|require|show|with|keep)\b/i.test(pre);
      const optional=/^\s*(?:filter|requirement)?\s*(?:is )?(?:no preference|does(?: not|n't|n’t) matter|no longer matters|not required|optional|no filter|would be nice but (?:it(?:'s|’s| is) )?not required|would be nice but (?:i|we) (?:don't|don’t|do not) need (?:it|one))/i.test(post);
      if(direct||multi||optional){keys.push(key);break;}
      }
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
  // Questions about how real estate works are not new criteria. Remove
  // conversational lead-ins before testing syntax; explicit requests to
  // display/refine homes still win (e.g. "can you show me homes with solar").
  function educationQuestion(text=''){
    const t=String(text||'').trim().replace(/[’‘]/g,"'").replace(/^(?:(?:oh|uh|um|yeah|yes|no|okay|ok|well|actually|hang on|hold on|wait(?: a second)?|so|right|all right|and|by the way|hold off on (?:the )?search(?: for a second| for now)?|pause (?:the )?search)[,.!? ]+)+/i,'');
    if(/\b(?:show|find|search(?: for)?|browse|pull up|filter|narrow|look at|look for)\b.{0,60}\b(?:homes?|houses?|properties|listings?|results|matches|ones|them)\b/i.test(t)&&!/\b(?:what if|what happens|how (?:does|would|should)|not searching|don't search|do not search)\b/i.test(t))return false;
    if(/^(?:can|could|would) (?:you|we) (?:switch|change|add|remove|drop|include|exclude|raise|lower|increase|decrease|make it|keep|try|set)\b/i.test(t)||/^(?:what|how) about\b/i.test(t))return false;
    // Human speakers often state a premise first, then ask about it. A
    // quoted description or concern is not a new shopping requirement.
    const suffixQuestion=/[,.;!?]\s*(?:and\s+|but\s+)?(?:what (?:if|happens|exactly|does|do|is|are|should|would)|how (?:do|does|would|should|can|much|many|long|old|big)|why\b|is that (?:true|normal|right|legal)|can (?:i|we|the seller|the buyer)\b|do (?:i|we) have to\b)/i.test(t);
    const reported=/\b(?:someone|somebody|a friend|my lender|my agent|the seller|the builder|my neighbor) (?:told|said|says)|\b(?:i heard|i was told|we heard)\b/i.test(t)&&/\?|\b(?:what happens|why|is that true|how does)\b/i.test(t);
    const taggedAdvice=/[,;]\s*(?:right|correct|is that true)\s*\?$/i.test(t)&&/\b(?:inspection|permit|contract|appraisal|disclos\w*|escrow|title|earnest money|hoa|loan|mortgage|solar|taxes?)\b/i.test(t)&&!/\b(?:i|we) (?:want|need|prefer|would like) (?:a|an|the) (?:home|house|property)\b/i.test(t);
    if(suffixQuestion||reported||taggedAdvice)return true;
    return /^(?:what (?:if|happens|is|are|does|do|would|should|can|could)|how (?:does|do|would|should|can|could|much|many|long|old|big)|why\b|(?:can|could|would|should|will|do|does|did|is|are|have|has|who|when|where)\b|if\b|tell me (?:about|how|why|what)|explain\b)\b/i.test(t);
  }
  function refineIntent(text='',prior={}){
    if(!prior.city||paused(text)||financeQuestion(text)||educationQuestion(text))return false;
    if(resetSearch(text)||clearedFilters(text).length||ownerPoolIntent(text)==='exclude')return true;
    const f=extract(text);
    const issue=explainUnsupported(text);
    if(issue)return (!/^(?:what|why|how|is|are|does|do|can|should|would)\b/i.test(text.trim())&&!/\b(?:my|our) (?:home|house|property|listing|agent)\b/i.test(text))||/\b(?:show|find|filter|only|add|change|make it|now|include|require|search)\b/i.test(text);
    if(!Object.keys(f).length)return false;
    const explicit=/\b(?:change|update|switch|make (?:it|that)|now|raise|increase|lower|decrease|reduce|instead|actually|only|also|add|filter|refine|limit|show|see|include|look for|how about|what about|try|prefer|must have)\b/i.test(text);
    const directPrice=priceBounds(advancedExtract(text).remaining).criteria.max!==undefined||priceBounds(advancedExtract(text).remaining).criteria.min!==undefined||/^\s*(?:(?:now|just|only)\s+)?(?:under|below|up to|at most|over|above|at least|max(?:imum)?(?: price| budget)?|min(?:imum)?(?: price| budget)?|budget|between|from)\b/i.test(text);
    const exactFeature=/^\s*(?:[a-z]+\s+)?(?:(?:(?:with|without) (?:a )?)?(?:private |community |shared |no )?pools?|single stor(?:y|ies)|two stor(?:y|ies)|(?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\+|plus|or more|and up|or greater)?\s+bedrooms?|(?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\+|plus|or more|and up|or greater)?\s+baths?|[0-9]+\s+car garage)\s*[.!?]?$/i.test(text);
    const exactCity=Object.hasOwn(f,'city')&&(cities.some(c=>text.trim().replace(/[.!?]$/,'').toLowerCase()===c.toLowerCase())||!!multiCityPhrase(text));
    const advancedStandalone=Object.keys(f).some(k=>advancedKeys.includes(k))&&(!/^(?:what|why|how|is|are|does|do|can|should|would)\b/i.test(text.trim())||explicit);
    const poolDesire=Object.hasOwn(f,'pool')&&/^(?:\s*(?:i(?:'d|’d|\s+would)?\s+(?:want|like|prefer|need)|(?:ones|those|them|homes|houses)\s+with|with|without|no\s+pools?))\b/i.test(text);

    // In an active results conversation, a standalone list of supported features
    // is an actual refinement, not another offer requiring confirmation. Keep
    // the expression anchored to avoid misreading educational questions or
    // descriptions of the consumer's existing home.
    const count='(?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)';
    const rooms='(?:(?:at least|minimum(?: of)?|min)\\s+)?'+count+'\\s*(?:\\+|plus|or more|and up|or greater)?\\s*[- ]?(?:bedrooms?|beds?|bathrooms?|baths?|car garages?|garage (?:bays?|spaces?))(?:\\s+(?:or more|and up|or greater|or bigger|or larger))?';
    const story='(?:single|one|two|1|2)[- ](?:stor(?:y|ies)|level)';
    const roomFeature='(?:'+rooms+'|'+story+')';
    const roomPrefix="(?:(?:i(?:'d|’d| would)?\\s+(?:want|like|prefer|need)\\s+)(?:(?:them|those|ones|homes|houses)\\s+)?|(?:ones|those|them|homes|houses)\\s+)?(?:with\\s+)?(?:a\\s+)?";
    const roomList=new RegExp('^\\s*'+roomPrefix+roomFeature+'(?:(?:\\s*,\\s*|\\s+and\\s+|\\s+)(?:with\\s+)?(?:a\\s+)?'+roomFeature+')*[,!.? ]*$','i').test(text);
    const countPrefix=new RegExp('^\\s*(?:bedrooms?|beds?|bathrooms?|baths?|garage(?:s| spaces| bays)?)\\s*(?::|to|of|for|is)?\\s*'+count+'(?:\\s+cars?)?[.!? ]*$','i').test(text);
    const garageForPhrase=new RegExp('^\\s*(?:with\\s+)?(?:a\\s+)?garage\\s+(?:for|to fit|that fits)\\s+'+count+'\\s+cars?[.!? ]*$','i').test(text);
    return explicit||directPrice||exactFeature||exactCity||advancedStandalone||poolDesire||roomList||countPrefix||garageForPhrase||/\b(?:which (?:of (?:those|these|them)|ones|homes|houses|listings|properties))\b.{0,30}\b(?:have|has|with|are)\b/i.test(text);
  }
  function mergeCriteria(prior={},text='',parsed=extract(text)){
    if(alternativeFeatureIssue(text)||cityExclusionScope(text)?.issue||rentalSearchIssue(text))return {...prior};
    const f=resetSearch(text)?{}:{...prior};
    if(parsed.city&&!parsed.area)delete f.area;
    if(parsed.area&&!parsed.city)delete f.city;
    // The newest explicitly provided field replaces only that field.
    Object.assign(f,parsed);
    for(const key of clearedFilters(text))delete f[key];
    return f;
  }
  root.ACE_IDX_LINK_V54={link,cities,alternativeFeatureIssue,alternativeFeatureFields,rentalSearchIssue,canonicalCities,multiCityPhrase,reply,embeddedReply,contextualPriceText,ownerSearchPriceText,ownerPoolIntent,ownerRefinementText,ownerRefinementIssue,buyerCriteriaText,ownerSearchConfirmation,searchOfferAcceptance,ownerSearchDecline,featureBrowse,lenderBrowseSplit,shorthandPriceDraft,contextualBrowse,unsupported,explainUnsupported,marketTimeFilter,fractionalBath,resolveBathChoice,unsupportedCity,priceBounds,extract,advancedExtract,advancedKeys,features,clearedFilters,resetSearch,financeQuestion,educationQuestion,paused,refineIntent,mergeCriteria};
})(globalThis);