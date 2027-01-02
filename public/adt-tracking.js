/* ADT tracking: no third-party code on website or AceAI conversations. */
(function(w,d){
 "use strict";
 if(w.ADTTracking||w.top!==w||!['www.adtrealtyaz.com','adtrealtyaz.com'].includes(w.location.hostname)||w.location.protocol!=='https:')return;
 const KEY='adtConsentV2', OLD='adtSiteAnalyticsChoiceV1', origin='https://www.adtrealtyaz.com', paths=new Set(['/','/ask-ace','/hero','/join','/leaders','/east-valley','/west-valley','/phoenix','/moving-to-arizona','/chandler','/gilbert','/mesa','/tempe','/scottsdale','/queen-creek','/san-tan-valley']);
 const events=new Set(["ace_started","search_started","search_results_viewed","property_viewed","gallery_used","faq_opened","estimate_started","request_reviewed","contact_link_clicked","navigation_cta","engaged_visit","lead_submitted"]);
 let frame=null,ready=false,lastPath='',seen=new Set(),receiptIds=new Set(),choice='none',ui=null,queue=[],explicit=false,regionalDefault=false,storageAvailable=true;
 const blocked=()=>w.navigator.globalPrivacyControl===true||w.navigator.doNotTrack==='1'||w.doNotTrack==='1';
 const route=()=>paths.has(w.location.pathname)?w.location.pathname:w.location.pathname.startsWith('/home/')?'/home':w.location.pathname.startsWith('/homes')?'/homes':'/other';
 const safeCampaign=()=>{
  const q=new URLSearchParams(w.location.search),out={};
  const allow={utm_source:['google','youtube','facebook','instagram','meta','adt','newsletter','organic'],utm_medium:['cpc','paid_social','video','email','referral','organic'],utm_campaign:['ask-ace-launch','aceai-launch','ask_ace_launch','aceai_launch','join_adt','adt-agent-page'],utm_content:['orb-reveal','mike-explainer','orb-reveal-15s','mike-explainer-30s']};
  for(const [k,vals] of Object.entries(allow)){const v=q.get(k);if(q.getAll(k).length===1&&vals.includes(v))out[k]=v}
  return out;
 };
 // A clean fixed URL is generated, never document.location.href or document.referrer.
 const campaign=safeCampaign();
 const publicSession=()=>d.body?.dataset.ownerQa!=='1'&&d.body?.dataset.betaQa!=='1'&&!w.location.hash&&!new URLSearchParams(w.location.search).has('qa')&&!new URLSearchParams(w.location.search).has('invite');
 const allowed=()=>choice!=='none'&&!blocked()&&publicSession();
 try{const saved=w.localStorage.getItem(KEY); if(['none','analytics','marketing'].includes(saved)){choice=saved;explicit=true}else if(w.localStorage.getItem(OLD)==='off'){choice='none';explicit=true}}catch{storageAvailable=false}
 const dispatch=(event)=>{
  if(!allowed())return;
  const msg={type:'adt-tracking-event',event,path:route(),consent:choice,campaign};
  // First-party anonymous aggregate backup. Accepted lead totals come from
  // the signed CRM receipt ledger; this endpoint never counts leads.
  if(event!=='lead_submitted'&&typeof w.fetch==='function')void w.fetch('/api/site-measurement',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer',keepalive:true,body:JSON.stringify({event,path:msg.path,consent:choice,source:campaign.utm_source||'direct',campaign:campaign.utm_campaign||'none'})}).catch(()=>{});
  if(ready&&frame)frame.contentWindow.postMessage(msg,'*');
  else if(queue.length<30)queue.push(msg)
 };
 function stop(){ready=false;queue=[];frame?.remove();frame=null;lastPath='';seen.clear()}
 function launch(){if(frame||!allowed())return;frame=d.createElement('iframe');frame.title='Site measurement';frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.src='/analytics-frame';d.body.appendChild(frame)}
 w.addEventListener('message',e=>{
  if(!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='adt-tracking-ready'||!allowed())return;
  ready=true;for(const m of queue)frame.contentWindow.postMessage(m,'*');queue=[];
 });
 function page(){if(!allowed()){stop();return}launch();const p=route();if(p===lastPath)return;lastPath=p;seen.clear();dispatch('page_view')}
 function track(name){if(!events.has(name)||name==='lead_submitted'||!allowed()||seen.has(name))return false;seen.add(name);dispatch(name);return true}
 // Call ONLY on a verified production response from the request endpoint.
 function receipt(r){if(!allowed()||!r||r.ok!==true||r.accepted!==true||r.deduplicated!==false||!['showing','cma','contact'].includes(r.kind)||typeof r.receiptId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.receiptId)||receiptIds.has(r.receiptId))return false;receiptIds.add(r.receiptId);dispatch('lead_submitted');return true}
 function choose(value){if(!['none','analytics','marketing'].includes(value)||blocked())return;explicit=true;regionalDefault=false;stop();choice=value;try{w.localStorage.setItem(KEY,value)}catch{}render();page();observeBrowse(d)}
 function render(){
  if(!ui)return;
  ui.replaceChildren(); const summary=d.createElement('summary');summary.textContent='Privacy & cookies · Tracking choices';ui.append(summary);
  const p=d.createElement('p');p.textContent=blocked()?'Your browser privacy signal disables optional tracking.':'We use optional analytics to understand website activity and marketing measurement to understand ad effectiveness. We do not sell your contact information or conversations. Limited site-activity signals are shared with measurement providers; chat, addresses and private financial details are not included. Select Essential only to turn optional tracking off.';ui.append(p);
  const state=d.createElement('p');state.textContent='Current choice: '+(blocked()?'Essential only (browser privacy signal)':choice==='none'?'Essential only':choice==='analytics'?'Analytics only':regionalDefault?'Analytics and marketing (Arizona default; you may opt out)':'Analytics and marketing');ui.append(state);const privacy=d.createElement('a');privacy.href='/privacy';privacy.textContent='Privacy information';privacy.style.cssText='display:block;margin:6px 0;color:inherit;text-decoration:underline';ui.append(privacy);
  for(const [v,label] of [['none','Opt out · Essential only'],['analytics','Analytics only'],['marketing','Analytics and marketing']]){const b=d.createElement('button');b.type='button';b.textContent=label;b.disabled=blocked();b.style.cssText='display:inline-block;margin:4px;padding:8px 10px;border:1px solid #44658c;border-radius:7px;background:white;color:#10264b;cursor:pointer';if(v==='none')b.style.cssText+=';background:#011a59;color:white;font-weight:bold';b.addEventListener('click',()=>{choose(v);ui.open=true});ui.append(b)}
 }
 const observed=new WeakSet();
 function observeBrowse(doc){
  if(!doc||typeof doc.querySelector!=='function')return;
  const detail=doc.querySelector('article.detail');
  if(detail){track('property_viewed');const gallery=detail.querySelector('.carouselTrack');if(gallery&&!observed.has(gallery)){observed.add(gallery);const used=()=>track('gallery_used');gallery.addEventListener('scroll',used,{passive:true});detail.querySelectorAll('.carouselNav,.carouselFull').forEach(x=>x.addEventListener('click',used));}}
  else if(doc.querySelector('article.card'))track('search_results_viewed');
  const form=doc.querySelector('form[action="/homes"]');if(form&&!observed.has(form)){observed.add(form);form.addEventListener('submit',()=>track('search_started'));}
 }
 function init(){if(!d.body||!publicSession())return;
  // Deliberately classify only link type / fixed internal destination; never
  // read link titles, telephone numbers, email addresses or form contents.
  d.addEventListener?.('click',e=>{if(!allowed())return;const a=e.target?.closest?.('a');if(!a)return;const href=a.getAttribute('href')||'';if(/^(?:tel|mailto|sms):/i.test(href)){track('contact_link_clicked');return;}try{const u=new URL(href,w.location.href);if(u.origin===w.location.origin&&['/ask-ace','/homes','/join','/hero','/contact'].includes(u.pathname))track('navigation_cta');}catch{}});
  w.addEventListener('scroll',()=>{if(!allowed())return;const max=(d.documentElement?.scrollHeight||0)-(w.innerHeight||0);if(max>250&&(w.scrollY||0)>=max/2)track('engaged_visit');},{passive:true});ui=d.createElement('details');ui.setAttribute('aria-label','Privacy and cookie preferences');ui.style.cssText='position:static;display:block;max-width:760px;margin:16px auto 0;padding:10px 16px;text-align:center;font:12px/1.45 Arial,sans-serif;color:inherit';ui.open=false;const footer=d.querySelector?.('footer');(footer||d.body).append(ui);render();page();observeBrowse(d);void regionalPreference()}
 async function regionalPreference(){if(explicit||!storageAvailable||blocked()||!publicSession()||typeof w.fetch!=='function')return;try{const r=await w.fetch('/api/site-measurement/region',{method:'GET',credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)return;const result=await r.json();if(result?.arizonaDefault!==true||explicit||blocked()||!publicSession())return;regionalDefault=true;choice='marketing';render();page();observeBrowse(d)}catch{}}
 w.ADTTracking=Object.freeze({page,track,receipt,observeBrowse});
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window,document);
