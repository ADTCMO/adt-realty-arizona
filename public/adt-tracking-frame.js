/* Isolated opaque iframe; no access to the parent's DOM, storage, URL or referrer. */
(function(w,d){
 "use strict";
 const parents=new Set(['https://www.adtrealtyaz.com','https://adtrealtyaz.com']);
 const paths=new Set(['/','/ask-ace','/hero','/join','/leaders','/east-valley','/west-valley','/phoenix','/moving-to-arizona','/chandler','/gilbert','/mesa','/tempe','/scottsdale','/queen-creek','/san-tan-valley','/home','/homes','/other']);
 const events=new Set(["page_view","ace_started","search_started","search_results_viewed","property_viewed","gallery_used","faq_opened","estimate_started","request_reviewed","contact_link_clicked","navigation_cta","engaged_visit","lead_submitted"]);
 const sources={utm_source:['google','youtube','facebook','instagram','meta','adt','newsletter','organic'],utm_medium:['cpc','paid_social','video','email','referral','organic'],utm_campaign:['ask-ace-launch','aceai-launch','ask_ace_launch','aceai_launch','join_adt','adt-agent-page'],utm_content:['orb-reveal','mike-explainer','orb-reveal-15s','mike-explainer-30s']};
 const ga='G-VHVQY9LW1P',meta='267997290538675',oai='CKFr92Yu4a6r1KoBdYYRij';
 let initial=null;
 function script(url){const s=d.createElement('script');s.async=true;s.referrerPolicy='no-referrer';s.src=url;d.head.appendChild(s)}
 function init(consent){
  initial=consent;w.dataLayer=[];w.gtag=function(){w.dataLayer.push(arguments)};
  // No personalized advertising or uploaded personal user data, even with consent.
  w.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  w.gtag('consent','update',{analytics_storage:'granted',ad_storage:consent==='marketing'?'granted':'denied',ad_user_data:'denied',ad_personalization:'denied'});
  w.gtag('js',new Date());
  w.gtag('config',ga,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:'https://www.adtrealtyaz.com/',page_referrer:'',page_title:'ADT Realty Arizona'});
  script('https://www.googletagmanager.com/gtag/js?id='+ga);
  if(consent!=='marketing')return;
  const fbq=function(){fbq.callMethod?fbq.callMethod.apply(fbq,arguments):fbq.queue.push(arguments)};fbq.push=fbq;fbq.loaded=true;fbq.version='2.0';fbq.queue=[];w.fbq=w._fbq=fbq;
  fbq('set','autoConfig',false,meta);fbq('init',meta);script('https://connect.facebook.net/en_US/fbevents.js');
  const q=function(){q.q.push(arguments)};q.q=[];w.oaiq=q;w.oaiq('init',{pixelId:oai,debug:false});script('https://bzrcdn.openai.com/sdk/oaiq.min.js');
 }
 w.addEventListener('message',e=>{
  if(e.source!==w.parent||!parents.has(e.origin))return;
  const m=e.data;if(!m||typeof m!=='object'||Object.keys(m).sort().join(',')!=='campaign,consent,event,path,type'||m.type!=='adt-tracking-event'||!events.has(m.event)||!paths.has(m.path)||!['analytics','marketing'].includes(m.consent)||!m.campaign||typeof m.campaign!=='object'||Array.isArray(m.campaign))return;
  if(w.navigator.globalPrivacyControl===true||w.navigator.doNotTrack==='1'||w.doNotTrack==='1')return;
  if(Object.entries(m.campaign).some(([k,v])=>!Object.hasOwn(sources,k)||!sources[k].includes(v)))return;
  if(initial&&initial!==m.consent)return;
  if(!initial)init(m.consent);
  const campaign={};for(const [k,v] of Object.entries(m.campaign))campaign[({utm_source:'campaign_source',utm_medium:'campaign_medium',utm_campaign:'campaign_name',utm_content:'campaign_content'})[k]]=v;
  const params={send_to:ga,page_location:'https://www.adtrealtyaz.com'+m.path,page_referrer:'',page_title:'ADT Realty Arizona',...campaign};
  w.gtag('set',params);
  w.gtag('event',m.event==='lead_submitted'?'generate_lead':m.event,params);
  if(initial==='marketing'&&m.event==='page_view'){
   w.fbq('track','PageView');
   w.oaiq('measure','page_viewed',{type:'contents',contents:[{id:m.path,name:'ADT Realty Arizona',content_type:'page'}]});
  }
  // A real accepted lead is generic; agency/financing/MLS/address/contact details are never sent.
  if(initial==='marketing'&&m.event==='lead_submitted')w.fbq('track','Lead');
 });
 w.parent.postMessage({type:'adt-tracking-ready'},'*');
})(window,document);

