import type { NextRequest } from "next/server";
import { conversationalAceCookie, authorizedBetaCookie, BETA_ACE_COOKIE, type PrivateEnv } from "../idx-showing-auth";
import { ORB_HTML,CHAT_HTML } from "./pages";
import { withAceAiAvatar } from "./aceai-avatar";
import { fullActive,sessionCookie } from "./public-gates";
export function renderFullAce(req:NextRequest,child=false,verifiedOwnerQa=false,verifiedBeta=false){
 if(!fullActive(req))return new Response("Not found",{status:404});
 const headers:Record<string,string>={
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
  "Permissions-Policy":"microphone=(self), autoplay=(self), screen-wake-lock=(self)",
  // Only first-party scripts. Child can be framed by same-domain ACE only.
  "Content-Security-Policy":"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self'"+(child?" https://aceseller.adtrealtyaz.com":"")+"; form-action 'none'; base-uri 'none'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors "+(child?"'self'":"'none'")
 };
 const cookie=sessionCookie(req);if(cookie&&!child)headers["Set-Cookie"]=cookie;
 const childBeta=child&&authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());
 const html=child?CHAT_HTML.replace("<body>",'<body data-beta-qa="'+(childBeta?"1":"0")+'">'):ORB_HTML.replace('<body>','<body data-owner-qa="'+(verifiedOwnerQa?'1':'0')+'" data-beta-qa="'+(verifiedBeta?'1':'0')+'" data-owner-google-voice="'+((verifiedOwnerQa||verifiedBeta)&&process.env.ACE_OWNER_GOOGLE_VOICE_ENABLED==='1'?'1':'0')+'">').replace('sandbox="allow-forms allow-scripts','sandbox="'+((verifiedOwnerQa||verifiedBeta)?'allow-same-origin ':'')+'allow-forms allow-scripts');
 const privateBuild=child?conversationalAceCookie(req,process.env as PrivateEnv,Date.now()):verifiedOwnerQa||verifiedBeta;
 const display=child?html:withAceAiAvatar(verifiedBeta?html.replace('Welcome to ACE.','Welcome to AceAI.').replace('No registration to start. Real-estate guidance at your pace.','AceAI live preview. Explore without obligation. Requests are previews only; no real appointment or market analysis request is submitted.'):html,verifiedOwnerQa||verifiedBeta);
 const contactLayout=privateBuild&&!child?display.replace("</head>",'<style>@media(max-width:720px){.workspace.has-results.contact-chat:has(#mobileExpandChat:checked){grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"summary" "chat"!important}.workspace.has-results.contact-chat:has(#mobileExpandChat:checked) .sample-results{display:none!important}.workspace.has-results.contact-chat:has(#mobileExpandChat:checked) .chat-shell{min-height:0}.workspace.has-results.contact-chat:has(#mobileExpandChat:checked) #aceFrame{min-height:0;flex:1}}</style></head>'):display;
 const versioned=privateBuild?contactLayout.replace(/\/ace-full\/(idx-link|orb|ace|buyer-payment|combined-move)\.js(?:\?v=[a-zA-Z0-9-]+)?/g,(_match,name)=>'/ace-full/private-v54/'+name+'.js?v='+(['orb','ace'].includes(name)?'61-first-question-draft':name==='idx-link'?'55':'54')):display;
 return new Response(versioned,{status:200,headers});
}
