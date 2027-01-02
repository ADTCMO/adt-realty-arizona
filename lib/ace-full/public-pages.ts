import type { NextRequest } from "next/server";
import { conversationalAceCookie, authorizedAceCookie, authorizedBetaCookie, authorizedPublicLiveCookie, PRIVATE_ACE_COOKIE, PUBLIC_LIVE_ACE_COOKIE, BETA_ACE_COOKIE, type PrivateEnv } from "../idx-showing-auth";
import { ORB_HTML,CHAT_HTML } from "./pages";
import { withAceAiAvatar } from "./aceai-avatar";
import { fullActive,sessionCookie } from "./public-gates";
export function renderFullAce(req:NextRequest,child=false,verifiedOwnerQa=false,verifiedBeta=false,verifiedLive=false){
 if(!fullActive(req))return new Response("Not found",{status:404});
 const headers:Record<string,string>={
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
  "Permissions-Policy":"microphone=(self), autoplay=(self), screen-wake-lock=(self)",
  // Only first-party scripts. Child can be framed by same-domain ACE only.
  "Content-Security-Policy":"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self'"+(child?" https://aceseller.adtrealtyaz.com":"")+"; form-action 'none'; base-uri 'none'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors "+(child?"'self'":"'none'")
 };
 const cookie=sessionCookie(req);if(cookie&&!child)headers["Set-Cookie"]=cookie;
 const childBeta=child&&authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());
 const childLive=child&&process.env.ACE_PUBLIC_LIVE_ENABLED==="1"&&!childBeta&&!authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now())&&authorizedPublicLiveCookie(req.cookies.get(PUBLIC_LIVE_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());
 const live=child?childLive:verifiedLive;
 const html=child?CHAT_HTML.replace("<body>",'<body data-beta-qa="'+(childBeta?"1":"0")+'" data-production-live="'+(live?"1":"0")+'">'):ORB_HTML.replace('<body>','<body data-owner-qa="'+(verifiedOwnerQa?'1':'0')+'" data-beta-qa="'+(verifiedBeta?'1':'0')+'" data-production-live="'+(live?"1":"0")+'" data-owner-google-voice="'+((verifiedOwnerQa||verifiedBeta||live)&&process.env.ACE_OWNER_GOOGLE_VOICE_ENABLED==='1'?'1':'0')+'">').replace('sandbox="allow-forms allow-scripts','sandbox="'+((verifiedOwnerQa||verifiedBeta||live)?'allow-same-origin ':'')+'allow-forms allow-scripts');
 const privateBuild=child?conversationalAceCookie(req,process.env as PrivateEnv,Date.now()):verifiedOwnerQa||verifiedBeta||live;
 const display=child?html:withAceAiAvatar(verifiedBeta?html.replace('Welcome to ACE.','Welcome to AceAI.').replace('No registration to start. Real-estate guidance at your pace.','AceAI live preview. Explore without obligation. Requests are previews only; no real appointment or market analysis request is submitted.'):html,verifiedOwnerQa||verifiedBeta||live);
 const publicModes=live?(child?display.replace('<button type="submit" class="send">Send</button>','<button id="silentChat" type="button" class="mic" hidden aria-label="Switch to silent text chat">Text only</button><button type="submit" class="send">Send</button>').replace('</head>','<style>#silentChat[hidden]{display:none!important}#silentChat{min-height:38px;padding:5px 8px;font-size:12px;white-space:nowrap}</style></head>'):display.replace('<form class="ask-form" id="askForm">','<div class="ace-mode-choices" aria-label="Choose how to use AceAI"><button type="button" id="publicTalkChoice" class="ace-mode-choice">Talk with ACE<span>Voice conversation</span></button><button type="button" id="publicChatChoice" class="ace-mode-choice">Chat with ACE<span>Text only · silent</span></button></div><form class="ask-form" id="askForm">').replace('Not sure where to start? Try asking (voice starts after ACE answers; you can type instead)','Not sure where to start? Try asking').replace('</head>',`<style>
 .ace-mode-choices{width:min(100%,520px);display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 auto 12px}
 .ace-mode-choice{background:#173965;color:#fff;border:1px solid #89b6ec;border-radius:13px;padding:12px 8px;font-size:16px;font-weight:750;line-height:1.2;cursor:pointer}
 .ace-mode-choice span{display:block;font-size:12px;font-weight:400;color:#d4e4ff;margin-top:5px}
 .ace-mode-choice:focus-visible{outline:3px solid #fff;outline-offset:2px}
 body[data-production-live="1"] #startVoice{display:none!important}
 @media(max-width:720px){.ace-mode-choice{font-size:14px;padding:11px 6px}.ace-mode-choice span{font-size:11px}.ace-mode-choices{gap:8px;margin-bottom:10px}}
 </style></head>`)):display;
 const contactLayout=privateBuild&&!child?publicModes.replace("</head>",'<style>@media(max-width:720px){.workspace.has-results.contact-chat:has(#mobileExpandChat:checked){grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"summary" "chat"!important}.workspace.has-results.contact-chat:has(#mobileExpandChat:checked) .sample-results{display:none!important}.workspace.has-results.contact-chat:has(#mobileExpandChat:checked) .chat-shell{min-height:0}.workspace.has-results.contact-chat:has(#mobileExpandChat:checked) #aceFrame{min-height:0;flex:1}}</style></head>'):publicModes;
 // Mobile listings retain the active conversation, but the homes get most of the screen.
 // Keep the full review/contact view available via Expand chat; never hide or reload its iframe.
 const mobileDock=privateBuild?contactLayout.replace("</head>",child?`<style>
 @media(max-width:720px) and (max-height:145px){
 body.ace-widget.owner-mobile-results main{padding:2px 5px;gap:0}
 body.ace-widget.owner-mobile-results .conversation{padding:0 2px 2px;gap:3px}
 body.ace-widget.owner-mobile-results .bubble{padding:4px 6px;font-size:12px;line-height:1.3}
 body.ace-widget.owner-mobile-results .composerWrap{padding:2px 0 0}
 body.ace-widget.owner-mobile-results .composerWrap form{display:flex;align-items:center;gap:5px;padding:3px 4px}
 body.ace-widget.owner-mobile-results .composerWrap textarea{flex:1;min-width:0;min-height:40px;max-height:40px;font-size:16px;padding:2px;resize:none}
 body.ace-widget.owner-mobile-results .compose-actions{flex:none;gap:4px;flex-wrap:nowrap}
 body.ace-widget.owner-mobile-results #handsFree,body.ace-widget.owner-mobile-results .send{min-height:38px;padding:5px 6px;font-size:11px;min-width:0}
 body.ace-widget.owner-mobile-results .voice-status{font-size:10px;line-height:1.1;margin:1px 0}
 body.ace-widget.owner-mobile-results footer{display:none}
 }
 </style></head>`:`<style>
 @media(max-width:720px){
 body:is([data-owner-qa="1"],[data-beta-qa="1"],[data-production-live="1"]).results-active .workspace.has-results:not(:has(#mobileExpandChat:checked)){grid-template-rows:auto minmax(0,1fr) clamp(132px,23dvh,174px)}
 body:is([data-owner-qa="1"],[data-beta-qa="1"],[data-production-live="1"]).results-active .workspace.has-results:not(:has(#mobileExpandChat:checked)) #aceFrame{position:static;top:auto;left:auto;width:100%;height:auto;flex:1;min-height:0;visibility:visible;pointer-events:auto}
 }
 @media(max-width:720px) and (max-height:520px){
 body:is([data-owner-qa="1"],[data-beta-qa="1"],[data-production-live="1"]).results-active .workspace.has-results:not(:has(#mobileExpandChat:checked)){grid-template-rows:auto minmax(32px,1fr) clamp(118px,27dvh,145px)}
 }
 </style></head>`):contactLayout;
 // Every production deployment must load its own public JS assets, even on phones
 // that have cached a prior preview-era URL.
 const revision=/^[a-f0-9]{7,40}$/i.test(process.env.VERCEL_GIT_COMMIT_SHA||"")?process.env.VERCEL_GIT_COMMIT_SHA!.slice(0,12):"80-live-public";
 const versioned=privateBuild?mobileDock.replace(/\/ace-full\/(idx-link|orb|ace|buyer-payment|combined-move)\.js(?:\?v=[a-zA-Z0-9-]+)?/g,(_match,name)=>'/ace-full/private-v54/'+name+'.js?v='+(['orb','ace'].includes(name)?revision:name==='idx-link'?'55':'54')):display;
 const tracked=!child&&!verifiedOwnerQa?versioned.replace("</body>",'<script src="/adt-tracking.js?v=1" defer></script></body>'):versioned;
 return new Response(tracked,{status:200,headers});
}
