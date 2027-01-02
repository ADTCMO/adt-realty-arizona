import type { NextRequest } from "next/server";
import {authorizedPublicLiveCookie,authorizedAceCookie,authorizedBetaCookie,PUBLIC_LIVE_ACE_COOKIE,PRIVATE_ACE_COOKIE,BETA_ACE_COOKIE,type PrivateEnv} from "../idx-showing-auth";
import {supabaseStore} from "../ace-public-request";
// Quiet-launch model guard; public voice now uses production anti-abuse limits.
// The durable shared store prevents serverless instance resets from bypassing it.
export const LIVE_VOICE_DAILY_TURNS=1000;
export const LIVE_VOICE_28DAY_TURNS=10000;
// Existing receipt-store schema allows at most 50 attempts per atomic bucket.
// Spread production voice reservations across a fixed number of independent
// buckets instead of modifying the shared CRM database or its access controls.
async function reserveVoice(s:ReturnType<typeof supabaseStore>,key:string,max:number,ttl:number){
 const buckets=max/50,first=Math.floor(Math.random()*buckets);
 for(let i=0;i<Math.min(buckets,4);i++){
  if(await s.rate(key+":"+((first+i)%buckets),50,ttl))return true;
 }
 return false;
}
export async function allowLivePaid(req:NextRequest,kind:"model"|"voice"){
 const env=process.env as PrivateEnv,origin=req.nextUrl.origin,host=req.headers.get("host")||"",now=Date.now();
 if(authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",origin,host,env,now)||authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",origin,host,env,now))return true;
 const live=authorizedPublicLiveCookie(req.cookies.get(PUBLIC_LIVE_ACE_COOKIE)?.value||"",origin,host,env,now);
 if(!live)return true;
 try{
  const s=supabaseStore(process.env.ACE_REQUEST_SUPABASE_URL!,process.env.ACE_REQUEST_STORE_KEY!);
  if(kind==="model")return await s.rate("ace:rate:public-model:"+Math.floor(now/3600000),50,3900);
  // No small shared test quota for voice. Paid calls retain finite durable safety
  // limits; cached public FAQ audio is served without using these counters.
  const day=Math.floor(now/86400000),period=Math.floor(now/(28*86400000));
  if(!await reserveVoice(s,"ace:rate:production-voice-day:"+day,LIVE_VOICE_DAILY_TURNS,86400+300))return false;
  return await reserveVoice(s,"ace:rate:production-voice-28day:"+period,LIVE_VOICE_28DAY_TURNS,28*86400+300);
 }catch{return false;}
}
