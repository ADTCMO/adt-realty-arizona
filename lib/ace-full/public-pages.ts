import type { NextRequest } from "next/server";
import { ORB_HTML,CHAT_HTML } from "./pages";
import { fullActive,sessionCookie } from "./public-gates";
export function renderFullAce(req:NextRequest,child=false,verifiedOwnerQa=false){
 if(!fullActive(req))return new Response("Not found",{status:404});
 const headers:Record<string,string>={
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
  "Permissions-Policy":"microphone=(self), autoplay=(self), screen-wake-lock=(self)",
  // Only first-party scripts. Child can be framed by same-domain ACE only.
  "Content-Security-Policy":"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self'"+(child?" https://aceseller.adtrealtyaz.com":"")+"; form-action 'none'; base-uri 'none'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors "+(child?"'self'":"'none'")
 };
 const cookie=sessionCookie(req);if(cookie&&!child)headers["Set-Cookie"]=cookie;
 const html=child?CHAT_HTML:ORB_HTML.replace('<body>','<body data-owner-qa="'+(verifiedOwnerQa?'1':'0')+'" data-owner-google-voice="'+(verifiedOwnerQa&&process.env.ACE_OWNER_GOOGLE_VOICE_ENABLED==='1'?'1':'0')+'">').replace('sandbox="allow-forms allow-scripts','sandbox="'+(verifiedOwnerQa?'allow-same-origin ':'')+'allow-forms allow-scripts');
 return new Response(html,{status:200,headers});
}
