import {createHmac,timingSafeEqual,randomUUID} from "node:crypto";
import {isListingKey,isRequestId} from "./idx-showing-core";
export const PRIVATE_ACE_COOKIE="adt_ace_idx_private";
export const OWNER_ACE_MAX_MS=24*60*60*1000;
export const BROKER_ORIGIN="https://www.adtrealtyaz.com";
export type PrivateEnv={VERCEL_ENV?:string;IDX_LIVE_ENABLED?:string;IDX_HOSTING_CONFIRMED?:string;IDX_PRIVATE_PREVIEW_ENABLED?:string;IDX_PREVIEW_PASSWORD?:string;IDX_PRIVATE_EXPIRES_AT?:string;IDX_BETA_EXPIRES_AT?:string;ACE_PUBLIC_BETA_EXPIRES_AT?:string;IDX_SHOWING_QA_DELIVERY?:string;LOFTY_API_KEY?:string;ACE_PUBLIC_LIVE_ENABLED?:string;ACE_PUBLIC_REQUESTS_ENABLED?:string;ACE_PUBLIC_SESSION_SECRET?:string};
const hmac=(s:string,m:string)=>createHmac("sha256",s).update(m).digest("base64url");
const same=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
export function privateAceActive(origin:string,host:string,env:PrivateEnv,now:number){
 const end=Date.parse(env.IDX_PRIVATE_EXPIRES_AT||"");
 return env.VERCEL_ENV==="production"&&env.IDX_LIVE_ENABLED==="1"&&env.IDX_HOSTING_CONFIRMED==="1"&&env.IDX_PRIVATE_PREVIEW_ENABLED==="1"&&origin===BROKER_ORIGIN&&host==="www.adtrealtyaz.com"&&typeof env.IDX_PREVIEW_PASSWORD==="string"&&env.IDX_PREVIEW_PASSWORD.length>=16&&Number.isFinite(end)&&now<end;
}
export function authorizedAceCookie(cookie:string,origin:string,host:string,env:PrivateEnv,now:number){
 if(!privateAceActive(origin,host,env,now))return false;
 const [exp,sig,...extra]=cookie.split(".");
 const n=Number(exp);
 if(extra.length||!/^\d{13}$/.test(exp)||!sig||n<=now||n>now+OWNER_ACE_MAX_MS||n>Date.parse(env.IDX_PRIVATE_EXPIRES_AT!))return false;
 return same(sig,hmac(env.IDX_PREVIEW_PASSWORD!,"adt-private-ace-idx:"+exp));
}
export function issueShowingTicket(cookie:string,key:string,password:string,now:number){
 if(!isListingKey(key))throw Error("Invalid property key");
 const id=randomUUID(), exp=Math.min(now+30*60*1000,Number(cookie.split(".")[0]));
 const body=id+"."+key+"."+exp;
 return body+"."+hmac(password,"adt-private-showing-v1:"+cookie+":"+body);
}
export function verifyShowingTicket(ticket:unknown,cookie:string,password:string,key:string,now:number){
 if(typeof ticket!=="string"||ticket.length>220||!isListingKey(key))return null;
 const [id,signedKey,exp,sig,...extra]=ticket.split(".");
 const n=Number(exp);
 if(extra.length||!isRequestId(id)||signedKey!==key||!/^\d{13}$/.test(exp)||n<=now||n>now+30*60*1000||n>Number(cookie.split(".")[0])||!sig)return null;
 return same(sig,hmac(password,"adt-private-showing-v1:"+cookie+":"+id+"."+signedKey+"."+exp))?id:null;
}

// External beta testers receive a different, time-limited capability. It never
// creates or satisfies the owner QA cookie and cannot authorize CRM writes.
export const BETA_ACE_COOKIE="adt_ace_beta";
const maxBetaMs=(env:PrivateEnv)=>env.IDX_BETA_EXPIRES_AT?48*60*60*1000:8*60*60*1000;
export function betaAceActive(origin:string,host:string,env:PrivateEnv,now:number){
 return privateAceActive(origin,host,{...env,IDX_PRIVATE_EXPIRES_AT:env.IDX_BETA_EXPIRES_AT||env.IDX_PRIVATE_EXPIRES_AT},now);
}
function betaTokenValid(value:string,domain:string,origin:string,host:string,env:PrivateEnv,now:number){
 if(!betaAceActive(origin,host,env,now))return false;
 const [exp,nonce,sig,...rest]=String(value||"").split(".");
 const n=Number(exp);
 if(rest.length||!/^\d{13}$/.test(exp)||!/^[a-f0-9]{24}$/.test(nonce||"")||!sig||n<=now||n>now+maxBetaMs(env)||n>Date.parse(env.IDX_BETA_EXPIRES_AT||env.IDX_PRIVATE_EXPIRES_AT!))return false;
 return same(sig,hmac(env.IDX_PREVIEW_PASSWORD!,domain+exp+"."+nonce));
}
// Public preview grants are deterministic per short-lived keyed client
// identifier and fixed window. Reloading/clearing cookies cannot create
// repeated independent voice allowances from the same network address.
export function publicBetaPreviewCookie(origin:string,host:string,env:PrivateEnv,now:number,clientKey:string){
 const end=Date.parse(env.ACE_PUBLIC_BETA_EXPIRES_AT||""),betaEnd=Date.parse(env.IDX_BETA_EXPIRES_AT||"");
 if(!Number.isFinite(betaEnd)||!betaAceActive(origin,host,env,now)||!Number.isFinite(end)||end<=now||end>now+48*60*60*1000||end>betaEnd)return null;
 const exp=Math.floor(end),nonce=createHmac("sha256",env.IDX_PREVIEW_PASSWORD!).update("adt-ace-open-preview:"+exp+":"+String(clientKey||"unknown").slice(0,120)).digest("hex").slice(0,24);
 const body=exp+"."+nonce;
 return BETA_ACE_COOKIE+"="+body+"."+hmac(env.IDX_PREVIEW_PASSWORD!,"adt-ace-beta-cookie:"+body)+"; Path=/ask-ace; Secure; HttpOnly; SameSite=Strict; Max-Age="+Math.max(1,Math.floor((exp-now)/1000));
}
export function authorizedBetaCookie(cookie:string,origin:string,host:string,env:PrivateEnv,now:number){
 return betaTokenValid(cookie,"adt-ace-beta-cookie:",origin,host,env,now);
}
export function redeemBetaInvitation(grant:string,origin:string,host:string,env:PrivateEnv,now:number){
 if(!betaTokenValid(grant,"adt-ace-beta-invite:",origin,host,env,now))return null;
 const [exp,nonce]=grant.split(".");
 return BETA_ACE_COOKIE+"="+exp+"."+nonce+"."+hmac(env.IDX_PREVIEW_PASSWORD!,"adt-ace-beta-cookie:"+exp+"."+nonce)+"; Path=/ask-ace; Secure; HttpOnly; SameSite=Strict; Max-Age="+Math.floor((Number(exp)-now)/1000);
}
// Production public conversation capability. Independent from the owner QA
// and invited beta tokens. It grants conversation only; the request endpoint
// requires its own reviewed consent and durable receipt.
export const PUBLIC_LIVE_ACE_COOKIE="adt_ace_live";
const LIVE_DAY=24*60*60*1000;
export function publicLiveAceActive(origin:string,host:string,env:PrivateEnv){
 return env.VERCEL_ENV==="production"&&env.IDX_LIVE_ENABLED==="1"&&env.IDX_HOSTING_CONFIRMED==="1"&&env.ACE_PUBLIC_LIVE_ENABLED==="1"&&env.ACE_PUBLIC_REQUESTS_ENABLED==="1"&&origin===BROKER_ORIGIN&&host==="www.adtrealtyaz.com"&&(env.ACE_PUBLIC_SESSION_SECRET||"").length>=32;
}
export function authorizedPublicLiveCookie(cookie:string,origin:string,host:string,env:PrivateEnv,now:number){
 if(!publicLiveAceActive(origin,host,env))return false;
 const [exp,nonce,sig,...rest]=String(cookie||"").split(".");const n=Number(exp);
 return !rest.length&&/^\d{13}$/.test(exp)&&/^[a-f0-9]{32}$/.test(nonce||"")&&!!sig&&n>now&&n<=now+LIVE_DAY&&n%LIVE_DAY===0&&same(sig,hmac(env.ACE_PUBLIC_SESSION_SECRET!,"adt-ace-live-cookie:"+exp+"."+nonce));
}
export function publicLiveAceCookie(origin:string,host:string,env:PrivateEnv,now:number,clientKey:string){
 if(!publicLiveAceActive(origin,host,env))return null;
 const end=(Math.floor(now/LIVE_DAY)+1)*LIVE_DAY,nonce=createHmac("sha256",env.ACE_PUBLIC_SESSION_SECRET!).update("adt-ace-live-network:"+end+":"+String(clientKey||"unknown").slice(0,120)).digest("hex").slice(0,32),body=end+"."+nonce;
 return PUBLIC_LIVE_ACE_COOKIE+"="+body+"."+hmac(env.ACE_PUBLIC_SESSION_SECRET!,"adt-ace-live-cookie:"+body)+"; Path=/ask-ace; Secure; HttpOnly; SameSite=Strict; Max-Age="+Math.max(1,Math.floor((end-now)/1000));
}
// Keep owner authorization separate for every submission endpoint.
export function conversationalAceCookie(req:{cookies:{get:(key:string)=>{value:string}|undefined},nextUrl:{origin:string},headers:{get:(key:string)=>string|null}},env:PrivateEnv,now:number){
 const origin=req.nextUrl.origin,host=req.headers.get("host")||"";
 const owner=req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"";
 const beta=req.cookies.get(BETA_ACE_COOKIE)?.value||"";
 return authorizedAceCookie(owner,origin,host,env,now)||authorizedBetaCookie(beta,origin,host,env,now)||authorizedPublicLiveCookie(req.cookies.get(PUBLIC_LIVE_ACE_COOKIE)?.value||"",origin,host,env,now);
}
