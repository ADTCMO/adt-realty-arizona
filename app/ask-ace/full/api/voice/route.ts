import { allowLivePaid } from "../../../../../lib/ace-full/live-budget";
import type { NextRequest } from "next/server";
import faqVoice from "../../../../../lib/ace-full/faq-voice.json";
import {apiResponse} from "../../../../../lib/ace-full/public-gates";
import {allowedOwnerSpeech,ownerVoiceEnabled,takeOwnerSpeech,renderOwnerSpeech,WELCOME,RETURN_WELCOME,brokerPronunciationVariant,BROKER_PRONUNCIATION_SAMPLE} from "../../../../../lib/ace-full/owner-voice";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 if(!ownerVoiceEnabled(req))return apiResponse({error:"Private voice not available."},403);
 if(req.headers.get("origin")!=="https://www.adtrealtyaz.com"||req.headers.get("sec-fetch-site")!=="same-origin"||!(req.headers.get("content-type")||"").includes("application/json"))return apiResponse({error:"Same-site voice required."},403);
 try{
  const reader=req.body?.getReader();if(!reader)return apiResponse({error:"Invalid voice turn."},400);
  const chunks:Uint8Array[]=[];let count=0;
  for(;;){const r=await reader.read();if(r.done)break;count+=r.value.length;if(count>5000){await reader.cancel();return apiResponse({error:"Voice turn too large."},413)}chunks.push(r.value)}
  const text=allowedOwnerSpeech(req,JSON.parse(Buffer.concat(chunks).toString("utf8")));
  if(!text)return apiResponse({error:"Voice turn not authorized."},400);
  if(!takeOwnerSpeech(req,text)||!await allowLivePaid(req,"voice"))return apiResponse({error:"Voice limit reached."},429);
  return await renderOwnerSpeech(text);
 }catch{return apiResponse({error:"Voice unavailable."},503)}
}

export async function GET(req:NextRequest){
 const faqId=req.nextUrl.searchParams.get("faq");
 if(faqId!==null){
  if(req.headers.get("sec-fetch-site")!=="same-origin"||req.nextUrl.origin!=="https://www.adtrealtyaz.com")return apiResponse({error:"Same-site voice required."},403);
  if(!Object.prototype.hasOwnProperty.call(faqVoice,faqId))return apiResponse({error:"Unknown FAQ."},400);
  const item=faqVoice[faqId as keyof typeof faqVoice];
  if(item.audio){return new Response(Uint8Array.from(Buffer.from(item.audio,"base64")),{headers:{"Content-Type":"audio/mpeg","Cache-Control":"public,max-age=86400","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});}
  if(!ownerVoiceEnabled(req)||allowedOwnerSpeech(req,{text:item.text})!==item.text)return apiResponse({error:"Voice not available."},403);
  if(!takeOwnerSpeech(req,item.text)||!await allowLivePaid(req,"voice"))return apiResponse({error:"Voice limit reached."},429);
  try{return await renderOwnerSpeech(item.text);}catch{return apiResponse({error:"Voice unavailable."},503)}
 }
 if(!ownerVoiceEnabled(req)||req.headers.get("sec-fetch-site")!=="same-origin")return apiResponse({error:"Private voice not available."},403);
 const sampleParam=req.nextUrl.searchParams.get("pronunciationSample");
 if(sampleParam!==null){
  const variant=brokerPronunciationVariant(sampleParam);
  if(!variant)return apiResponse({error:"Unknown pronunciation sample."},400);
  if(!takeOwnerSpeech(req,BROKER_PRONUNCIATION_SAMPLE)||!await allowLivePaid(req,"voice"))return apiResponse({error:"Voice test limit reached."},429);
  try{return await renderOwnerSpeech(BROKER_PRONUNCIATION_SAMPLE,undefined,undefined,variant);}catch{return apiResponse({error:"Voice unavailable."},503);}
 }
 const welcome=req.nextUrl.searchParams.get("welcome")==="returning"?RETURN_WELCOME:WELCOME;
 if(!takeOwnerSpeech(req,welcome)||!await allowLivePaid(req,"voice"))return apiResponse({error:"Voice test limit reached."},429);
 try{return await renderOwnerSpeech(welcome);}catch{return apiResponse({error:"Voice unavailable."},503)}
}
