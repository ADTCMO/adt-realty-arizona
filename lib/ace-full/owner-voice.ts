import { createHmac,timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { authorizedAceCookie,authorizedBetaCookie,authorizedPublicLiveCookie,PRIVATE_ACE_COOKIE,BETA_ACE_COOKIE,PUBLIC_LIVE_ACE_COOKIE,type PrivateEnv } from "../idx-showing-auth";
import { modelStatus,privateText } from "./public-gates";
import phrases from "./owner-voice-phrases.json";
export const VOICE="en-US-Wavenet-J";
export const WELCOME="Hi, I’m ACE with ADT Realty Arizona. Ask me anything about real estate. Looking to buy? You can search for homes here. Thinking of selling? We can help you understand your home’s value. Or just ask your real estate question, and I’ll do my best to answer.";
export const RETURN_WELCOME="Welcome back to ACE. I’m still here to answer any questions you might have.";
const PROJECT="brave-drive-519322-e0";
const SERVICE="ace-private-tts@"+PROJECT+".iam.gserviceaccount.com";
const PROVIDER="iam.googleapis.com/projects/415062955031/locations/global/workloadIdentityPools/ace-vercel/providers/ace-production";
const AUDIENCE="https://"+PROVIDER;
let cachedAccess:{token:string,expires:number}|null=null;
let tokenInFlight:Promise<string>|null=null;
export function ownerVoiceSelected(){return process.env.ACE_OWNER_GOOGLE_VOICE_ENABLED==="1";}

const FIXED=new Set([...phrases,WELCOME,RETURN_WELCOME,"Hi, I’m ACE. Are you looking to buy, sell, do both, or ask a general real estate question?"]);
const MAX=700, TTL=120_000;
const AMOUNT="\\$[1-9]\\d{0,2}(?:,\\d{3}){1,2}";
const budgetSpeech=new RegExp("^I heard "+ "(?:a home price range of "+AMOUNT+" to "+AMOUNT+"|a home price maximum of "+AMOUNT+"|a home price minimum of "+AMOUNT+")\\. (?:Is that correct|Should I show matching homes)\\?$");
const isBudgetSpeech=(text:string)=>budgetSpeech.test(text)&&[...text.matchAll(/\$[\d,]+/g)].every(m=>{const v=Number(m[0].replace(/[$,]/g,""));return Number.isInteger(v)&&v>=50000&&v<=25000000;});
export const BROKER_PRONUNCIATION_SAMPLE="I work for ADT Realty Arizona.";
export type BrokerPronunciationVariant="ipa"|"letters"|"spaced"|"phonetic";
export function brokerPronunciationVariant(value:unknown):BrokerPronunciationVariant|null{return value==="ipa"||value==="letters"||value==="spaced"||value==="phonetic"?value:null;}
export function pronunciation(text:string,variant:BrokerPronunciationVariant="phonetic"){
 const escaped=text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
 const letters=variant==="letters"?'<say-as interpret-as="characters">A</say-as><break time="100ms"/><say-as interpret-as="characters">D</say-as><break time="100ms"/><say-as interpret-as="characters">T</say-as>':variant==="phonetic"?'<phoneme alphabet="ipa" ph="ˌeɪdiːˈtiː">ADT</phoneme>':variant==="spaced"?'A, D, T':'<phoneme alphabet="ipa" ph="ˈeɪ">A</phoneme> <break time="60ms"/> <phoneme alphabet="ipa" ph="ˈdiː">D</phoneme> <break time="60ms"/> <phoneme alphabet="ipa" ph="ˈtiː">T</phoneme>';
 return "<speak>"+escaped.replace(/\bAceAI\b/g,"Ace AI").replace(/\b(?:ADT|A[ .-]+D[ .-]+T|Ay Dee Tee)\b/gi,letters).replace(/\b(?:SPDS|SPSD|S[ .-]+P[ .-]+(?:D[ .-]+S|S[ .-]+D))\b/gi,"spuds")+"</speak>";
}

const sessions=new Map<string,{count:number,chars:number,until:number}>();
export function ownerVoiceEnabled(req:NextRequest){
 const env=process.env as PrivateEnv,now=Date.now(),origin=req.nextUrl.origin,host=req.headers.get("host")||"";
 const owner=authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",origin,host,env,now);
 const beta=!owner&&authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",origin,host,env,now);
 const liveCookie=req.cookies.get("adt_ace_live")?.value||"";
 const live=!owner&&!beta&&!!liveCookie&&typeof authorizedPublicLiveCookie==="function"&&authorizedPublicLiveCookie(liveCookie,origin,host,env,now);
 if(live)return modelStatus(req)&&process.env.ACE_UNIFIED_OWNER_QA_ENABLED==="1"&&ownerVoiceSelected()&&process.env.ACE_LIVE_GOOGLE_VOICE_ENABLED==="1";
 const end=owner?process.env.ACE_OWNER_GOOGLE_VOICE_EXPIRES_AT:beta?(env.IDX_BETA_EXPIRES_AT||process.env.ACE_OWNER_GOOGLE_VOICE_EXPIRES_AT):undefined;
 return modelStatus(req)&&process.env.ACE_UNIFIED_OWNER_QA_ENABLED==="1"&&ownerVoiceSelected()&&(owner||beta)&&now<Math.min(Date.parse(end||""),Date.parse("2027-03-31T00:00:00Z"));
}
function signed(req:NextRequest,expires:number,text:string){
 return createHmac("sha256",process.env.ACE_PUBLIC_SESSION_SECRET!).update("ace-owner-voice-v1\0"+(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||req.cookies.get(BETA_ACE_COOKIE)?.value||req.cookies.get("adt_ace_live")?.value||"")+"\0"+String(expires)+"\0"+text).digest("base64url");
}
function spoken(text:string){return text.replace(/\*\*/g,"").replace(/https?:\/\/\S+/g,"source available on screen").trim();}
function safeModelReply(text:unknown):text is string{
 return typeof text==="string"&&text.length>0&&text.length<=MAX&&!privateText(text)&&!/[\w.+-]+@|https?:\/\/|\b(?:social security|bank account|credit card|routing number|MLS listing|property address)\b/i.test(text)&&!/(?:\d[\s-]?){8,}/.test(text);
}
export function ownerSpeechTicket(req:NextRequest,text:unknown){
 if(!ownerVoiceEnabled(req)||!safeModelReply(text))return undefined;
 const value=spoken(text);const expires=Date.now()+TTL;return expires+"."+signed(req,expires,value);
}
export function allowedOwnerSpeech(req:NextRequest,body:unknown){
 if(!ownerVoiceEnabled(req)||!body||typeof body!=="object")return null;
 const {text,ticket}=body as {text?:unknown,ticket?:unknown};
 if(typeof text!=="string"||text.length>MAX||!text.trim())return null;
 if(FIXED.has(text)||/^Did you mean (?:[1-9]|1[0-2])(?::[0-5]\d)? AM or PM Arizona time\?$/.test(text)||isBudgetSpeech(text)||/^You’d like to see this home on (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (?:January|February|March|April|May|June|July|August|September|October|November|December) [1-9]\d? at (?:[1-9]|1[0-2]):[0-5]\d (?:AM|PM) Arizona time\. We’ll check availability\. How should we contact you after we check availability: email, phone call, or text\?$/.test(text))return text;
 if(!safeModelReply(text)||typeof ticket!=="string")return null;
 const [exp,sig,...extra]=ticket.split(".");
 const n=Number(exp);if(extra.length||!/^\d{13}$/.test(exp)||n<=Date.now()||n>Date.now()+TTL||!sig)return null;
 const a=Buffer.from(sig),b=Buffer.from(signed(req,n,text));return a.length===b.length&&timingSafeEqual(a,b)?text:null;
}
export function takeOwnerSpeech(req:NextRequest,text:string){
 const id=signed(req,0,"session"),now=Date.now();
 for(const [k,v] of sessions)if(v.until<=now)sessions.delete(k);
 if(sessions.size>500&&!sessions.has(id))return false;
 const b=sessions.get(id)||{count:0,chars:0,until:now+30*60_000};
 const origin=req.nextUrl.origin,host=req.headers.get("host")||"",env=process.env as PrivateEnv;
 const isLive=typeof authorizedPublicLiveCookie==="function"&&authorizedPublicLiveCookie(req.cookies.get("adt_ace_live")?.value||"",origin,host,env,now)&&!authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",origin,host,env,now)&&!authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",origin,host,env,now);
 // Thirty-minute session safeguards, not the original short QA test run.
 if(b.count>=(isLive?120:25)||b.chars+text.length>(isLive?84000:4000))return false;
 b.count++;b.chars+=text.length;sessions.set(id,b);return true;
}
async function oidcToken(){const {getVercelOidcToken}=await import("@vercel/oidc");return getVercelOidcToken({audience:AUDIENCE});}
async function accessToken(base:typeof fetch,identity:()=>Promise<string>):Promise<string>{
 if(cachedAccess&&cachedAccess.expires>Date.now()+60_000)return cachedAccess.token;
 if(tokenInFlight)return tokenInFlight;
 tokenInFlight=(async()=>{
  const jwt=await identity();
  const st=await base("https://sts.googleapis.com/v1/token",{
   method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
   body:new URLSearchParams({audience:"//"+PROVIDER,grant_type:"urn:ietf:params:oauth:grant-type:token-exchange",requested_token_type:"urn:ietf:params:oauth:token-type:access_token",scope:"https://www.googleapis.com/auth/cloud-platform",subject_token_type:"urn:ietf:params:oauth:token-type:jwt",subject_token:jwt}),
   cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!st.ok)throw Error("Voice identity unavailable");
  const stj=await st.json();if(typeof stj.access_token!=="string"||!stj.access_token)throw Error("Voice identity unavailable");
  const iam=await base("https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/"+encodeURIComponent(SERVICE)+":generateAccessToken",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+stj.access_token},
    body:JSON.stringify({scope:["https://www.googleapis.com/auth/cloud-platform"],lifetime:"600s"}),
    cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!iam.ok)throw Error("Voice identity unavailable");
  const data=await iam.json();const expires=Date.parse(data.expireTime);
  if(typeof data.accessToken!=="string"||!data.accessToken||!Number.isFinite(expires)||expires<=Date.now())throw Error("Voice identity unavailable");
  cachedAccess={token:data.accessToken,expires};return cachedAccess.token;
 })();
 try{return await tokenInFlight;}finally{tokenInFlight=null;}
}
export async function renderOwnerSpeech(text:string,base:typeof fetch=fetch,identity:()=>Promise<string>=oidcToken,variant:BrokerPronunciationVariant="phonetic"){
 const token=await accessToken(base,identity);
 const result=await base("https://texttospeech.googleapis.com/v1/text:synthesize",{
  method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,"x-goog-user-project":PROJECT},
  body:JSON.stringify({input:{ssml:pronunciation(text,variant)},voice:{languageCode:"en-US",name:VOICE},audioConfig:{audioEncoding:"MP3",speakingRate:0.99,pitch:-0.2}}),
  cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)
 });
 if(!result.ok)throw Error("Voice unavailable");
 const data=await result.json();if(typeof data.audioContent!=="string"||data.audioContent.length>2_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data.audioContent))throw Error("Voice unavailable");
 const audio=Uint8Array.from(Buffer.from(data.audioContent,"base64"));if(audio.length<3)throw Error("Voice unavailable");
 return new Response(audio,{status:200,headers:{"Content-Type":"audio/mpeg","Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}});
}
