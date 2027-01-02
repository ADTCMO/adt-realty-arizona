// Public Ask ACE entrance, with explicit owner-only QA access.
import {PUBLIC_LIVE_ACE_COOKIE,publicLiveAceCookie,publicBetaPreviewCookie,betaAceActive,authorizedBetaCookie,redeemBetaInvitation,BETA_ACE_COOKIE,OWNER_ACE_MAX_MS,type PrivateEnv} from "../../lib/idx-showing-auth";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { type NextRequest } from "next/server";
import { allowedIdxHost } from "../../lib/spark-idx";
import { fullActive as fullAceActive } from "../../lib/ace-full/public-gates";
import { renderFullAce } from "../../lib/ace-full/public-pages";
import { ACE_PARSER, ACE_SEARCH_SCRIPT, ACE_SEARCH_CSS, ACE_SEARCH_MARKUP } from "../../lib/idx-ace-search";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const PATH="/ask-ace", COOKIE="adt_ace_idx_private", BROKER="https://www.adtrealtyaz.com";
const script=ACE_PARSER+"\n"+ACE_SEARCH_SCRIPT;
const scriptHash=createHash("sha256").update(script).digest("base64");
const headersForPage={
 "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer",
 "X-Content-Type-Options":"nosniff",
 "Permissions-Policy":"microphone=(self), autoplay=(self), screen-wake-lock=(self)",
 "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-"+scriptHash+"'; connect-src 'self'; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; img-src 'self'"
};
function response(html:string,status=200,extra:Record<string,string>={}){return new Response(html,{status,headers:{...headersForPage,...extra}})}
function publicActive(req:NextRequest){return process.env.IDX_LIVE_ENABLED==="1"&&process.env.IDX_HOSTING_CONFIRMED==="1"&&process.env.VERCEL_ENV==="production"&&allowedIdxHost(req.headers.get("host")||"")&&req.nextUrl.origin===BROKER;}
function active(req:NextRequest){return process.env.IDX_PRIVATE_PREVIEW_ENABLED==="1"&&process.env.IDX_LIVE_ENABLED==="1"&&process.env.IDX_HOSTING_CONFIRMED==="1"&&process.env.VERCEL_ENV==="production"&&allowedIdxHost(req.headers.get("host")||"")&&req.nextUrl.origin===BROKER&&!!process.env.IDX_PREVIEW_PASSWORD&&Date.now()<Date.parse(process.env.IDX_PRIVATE_EXPIRES_AT||"")}
function same(x:string,y:string){const a=Buffer.from(x),b=Buffer.from(y);return a.length===b.length&&timingSafeEqual(a,b)}
function signature(exp:number){return createHmac("sha256",process.env.IDX_PREVIEW_PASSWORD!).update("adt-private-ace-idx:"+exp).digest("base64url")}
function authorized(req:NextRequest){const value=req.cookies.get(COOKIE)?.value||"";const [exp,sig,...extra]=value.split(".");if(extra.length||!exp||!sig||!/^\d{13}$/.test(exp)||Number(exp)<=Date.now()||Number(exp)>Date.now()+OWNER_ACE_MAX_MS)return false;return same(sig,signature(Number(exp)))}
const baseStyle="*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;background:#071943;color:#fff}header{display:flex;align-items:center;padding:12px 18px;gap:10px;background:#011a59}header a{margin-left:auto;color:white;font-weight:bold}header img{height:42px;background:white;border-radius:4px}h1{font-size:20px;margin:0}p{line-height:1.5}main{padding:12px}#shell{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}iframe{width:100%;border:0;border-radius:12px;display:block;background:#fff;min-height:550px;height:calc(100dvh - 125px)}#resultsPanel{display:none}.has-results{grid-template-columns:minmax(330px,44%) minmax(0,56%) !important}.has-results #resultsPanel{display:block}#status{margin:0 0 8px;font-size:14px;color:#d1eaff}.fallback{font-size:13px;color:#d1eaff;margin-top:6px}.fallback a{color:#e6f3ff}.login{max-width:460px;margin:10vh auto;background:white;color:#071943;padding:32px;border-radius:14px}.login form{display:grid;gap:14px}.login label{font-size:14px;font-weight:bold}.login input{width:100%;min-height:46px;font-size:17px;padding:10px;border:1px solid #bdc7d8;border-radius:5px}.login button{min-height:46px;background:#b00101;color:white;border:0;border-radius:5px;font-weight:bold;cursor:pointer}@media(max-width:760px){header{padding:10px 12px}main{padding:8px}.has-results{grid-template-columns:minmax(0,1fr) !important}.has-results #resultsPanel{grid-row:1}.has-results #conversationPanel{grid-row:2}.has-results iframe{height:70dvh;min-height:420px}}";
const layout=(body:string)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Ask ACE — ADT Realty Arizona private test</title><style>'+baseStyle+ACE_SEARCH_CSS+'</style></head><body><header><img src="/adt-realty-arizona-outline.png" alt=""><h1>Ask ACE · Private IDX test</h1><a href="/">ADT Realty</a></header><main>'+body+'</main></body></html>';
const login=(invalid=false)=>layout('<div class="login"><h2>Private Ask ACE preview</h2><p>Use your existing private IDX test access code. Public home search does not require a code.</p>'+(invalid?"<p>Incorrect or expired code.</p>":"")+'<form action="'+PATH+'" method="post"><label for="password">Private preview access code</label><input type="password" required id="password" name="password" autocomplete="current-password"><button>Open private ACE test</button></form></div>');
export async function GET(req:NextRequest){
 if(!publicActive(req))return response("Not found",404);
 // Signed tester link can redeem directly on navigation, without depending
 // on a browser retaining a URL fragment or running cached public scripts.
 // The capability is beta-only, expiring, and stripped before the page loads.
 const production=process.env.ACE_PUBLIC_LIVE_ENABLED==="1"&&process.env.ACE_PUBLIC_REQUESTS_ENABLED==="1";
 const invite=req.nextUrl.searchParams.get("invite");
 if(invite!==null){
  // Retired invitation URLs now lead to the real public experience. No preview or owner privileges are granted.
  if(production)return new Response(null,{status:303,headers:{...headersForPage,Location:PATH}});
  const cookie=invite.length<=180?redeemBetaInvitation(invite,req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now()):null;
  if(!cookie)return response("Beta invitation invalid or expired.",403);
  return new Response(null,{status:303,headers:{...headersForPage,Location:PATH+"?v=55-faq2"+(process.env.ACE_PUBLIC_LIVE_ENABLED==="1"?"&beta=1":""),"Set-Cookie":cookie}});
 }
 const qaRequested=req.nextUrl.searchParams.get("qa")==="1";
 const qa=active(req)&&authorized(req)&&(qaRequested||!production);
 const beta=!qa&&authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());
 if(req.nextUrl.searchParams.get("qa")==="1"&&!qa&&active(req))return response(login(),200);
 if(fullAceActive(req)){
  if(production&&!qa){
   const key=(req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim();
   const live=publicLiveAceCookie(req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now(),key);
   if(live){const page=renderFullAce(req,false,false,false,true);page.headers.append("Set-Cookie",live);page.headers.append("Set-Cookie",BETA_ACE_COOKIE+"=; Path=/ask-ace; Secure; HttpOnly; SameSite=Strict; Max-Age=0");if(req.cookies.get(COOKIE)?.value)page.headers.append("Set-Cookie",COOKIE+"=; Path=/ask-ace; Secure; HttpOnly; SameSite=Strict; Max-Age=0");return page;}
   return response("AceAI is temporarily unavailable. Please try again shortly.",503);
  }
  // Mike-authorized limited public preview: no URL credential or redirect,
  // no owner capability, no real request delivery. Server cap remains.
  if(!qa&&!beta){
   const key=(req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim();
   const open=publicBetaPreviewCookie(req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now(),key);
   if(open){const page=renderFullAce(req,false,false,true);page.headers.append("Set-Cookie",open);return page;}
  }
  return renderFullAce(req,false,qa,beta);
 }
 const view=ACE_SEARCH_MARKUP.replace('id="shell"','id="shell" data-qa="'+(qa?"1":"0")+'"').replace(/<p class="smallprint">[\s\S]*?<\/p>/,qa?'<p class="smallprint">Private showing-request QA · Device voice. No appointments confirmed.</p>':'<p class="smallprint">ACE home search · Voice or text. Information without obligation.</p>');
 const html=layout(view+'<script>'+script+'</script>').replace("Ask ACE · Private IDX test",qa?"Ask ACE · Private showing test":"Ask ACE").replace("Ask ACE — ADT Realty Arizona private test",qa?"Ask ACE — Private showing test":"Ask ACE — ADT Realty Arizona");
 return response(html);
}
export async function POST(req:NextRequest){
 if((!active(req)&&!betaAceActive(req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now()))||req.headers.get("origin")!==BROKER)return response("Not found",404);
 let pw="",grant="",betaGrant="";try{const f=await req.formData();const p=f.get("password"),g=f.get("grant"),b=f.get("betaGrant");if(typeof b==="string"&&b.length<=180)betaGrant=b;if(typeof p==="string"&&p.length<=100)pw=p;if(typeof g==="string"&&g.length<=180)grant=g;}catch{return response(login(true),403)}
 if(betaGrant){if(process.env.ACE_PUBLIC_LIVE_ENABLED==="1"&&process.env.ACE_PUBLIC_REQUESTS_ENABLED==="1")return new Response(null,{status:303,headers:{...headersForPage,Location:PATH}});const cookie=redeemBetaInvitation(betaGrant,req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());if(!cookie)return response("Beta invitation invalid or expired.",403);return new Response(null,{status:303,headers:{...headersForPage,Location:PATH,"Set-Cookie":cookie}});}
 if(!active(req))return response("Not found",404);
 let allowed=same(pw,process.env.IDX_PREVIEW_PASSWORD!),grantExpiry=Infinity;
 if(grant){const [exp,nonce,sig,...extra]=grant.split(".");const n=Number(exp);grantExpiry=n;allowed=!extra.length&&/^\d{13}$/.test(exp)&&/^[a-f0-9]{24}$/.test(nonce||"")&&!!sig&&n>Date.now()&&n<=Date.now()+OWNER_ACE_MAX_MS&&n<=Date.parse(process.env.IDX_PRIVATE_EXPIRES_AT!)&&same(sig,createHmac("sha256",process.env.IDX_PREVIEW_PASSWORD!).update("adt-private-ace-grant:"+exp+"."+nonce).digest("base64url"));}
 if(!allowed)return response(login(true),403);
 const exp=Math.min(Date.now()+OWNER_ACE_MAX_MS,Date.parse(process.env.IDX_PRIVATE_EXPIRES_AT!),grantExpiry);
 return new Response(null,{status:303,headers:{...headersForPage,Location:PATH+"?qa=1","Set-Cookie":COOKIE+"="+exp+"."+signature(exp)+"; Path="+PATH+"; Secure; HttpOnly; SameSite=Strict; Max-Age="+Math.max(1,Math.floor((exp-Date.now())/1000))}});
}

