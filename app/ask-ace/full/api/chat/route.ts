import { allowLivePaid } from "../../../../../lib/ace-full/live-budget";
import type { NextRequest } from "next/server";
import { getVercelOidcToken } from "@vercel/oidc";
import { unifiedInput,unifiedConverse,boundedUnifiedGateway } from "../../../../../lib/ace-full/private-v54/unified-brain.js";
import {authorizedAceCookie,conversationalAceCookie,PRIVATE_ACE_COOKIE,type PrivateEnv} from "../../../../../lib/idx-showing-auth";
import { sanitize,converse } from "../../../../../lib/ace-full/chat.js";
import { mortgageRateIntent } from "../../../../../lib/ace-full/private-v54/chat.js";
import { privateModelText } from "../../../../../lib/ace-full/private-v54/model-privacy.js";
import { apiResponse,boundedFetcher,modelStatus,privateText,readModelRequest } from "../../../../../lib/ace-full/public-gates";
import {ownerVoiceEnabled,ownerVoiceSelected,ownerSpeechTicket} from "../../../../../lib/ace-full/owner-voice";
import { readPublicBenchmark } from "../../../../../lib/ace-full/mortgage-benchmark.js";
export const runtime="nodejs";
export const dynamic="force-dynamic";
// Owner-only trial. The public site remains on its existing engine even
// after this candidate is deployed, unless a future explicitly reviewed
// release changes these gates. Never accept a client-side flag as authority.
function ownerUnified(req:NextRequest){
 return modelStatus(req)&&process.env.ACE_UNIFIED_OWNER_QA_ENABLED==="1"&&conversationalAceCookie(req,process.env as PrivateEnv,Date.now());
}
export async function GET(req:NextRequest){return apiResponse({enabled:modelStatus(req),unified:ownerUnified(req),ownerSpeechSelected:ownerVoiceSelected()&&conversationalAceCookie(req,process.env as PrivateEnv,Date.now()),ownerSpeechEnabled:ownerVoiceEnabled(req)})}
export async function POST(req:NextRequest){
 const owner=authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());
 const input=await readModelRequest(req,owner&&ownerUnified(req));if("response" in input)return input.response;
 if(!await allowLivePaid(req,"model"))return apiResponse({error:"AI conversation limit reached. Local search and request tools remain available."},429);
 try{
  const request=input.body as {unified?:unknown;prompt?:unknown;context?:unknown;history?:Array<{content?:unknown}>;publicBenchmarkOffer?:unknown};
  if(request?.unified===true){
   if(!ownerUnified(req))return apiResponse({error:"The private unified ACE test is not enabled for this session."},403);
   // The unified path is separately gated. It receives only safe public context
   // and has no authority to submit or access private data or services.
   if(privateModelText(request.prompt))return apiResponse({error:"Please keep contact and property specifics in the local tool."},400);
   const d=unifiedInput(input.body);
   if(privateModelText(d.context))d.context="";
   d.history=d.history.filter(h=>!privateModelText(h.content));
   const rateIntent=mortgageRateIntent(d.prompt,d.history);
   const directBenchmark=rateIntent==='public';
   const publicBenchmark=directBenchmark?await readPublicBenchmark():null;
   const token=rateIntent?"":await getVercelOidcToken();if(!rateIntent&&!token)return apiResponse({error:"AI temporarily unavailable."},503);
   const result=await unifiedConverse(token,{...d,...(directBenchmark?{publicBenchmark,publicBenchmarkOffer:request.publicBenchmarkOffer===true}:{})},boundedUnifiedGateway());
   return apiResponse({...result,voiceTicket:ownerSpeechTicket(req,result.reply)});
  }
  const data=sanitize(input.body);
  if(privateText(data.prompt))return apiResponse({reply:"Please use the ADT Realty contact or listing page for personal information. Nothing was submitted.",cards:[]});
  if(privateText(data.context))data.context="";
  data.history=data.history.filter(h=>!privateText(h.content));
  // Always use criteria-only IDX mode, never private pilot inventory/operations.
  data.idx=true;data.idxEmbedded=true;
  const token=await getVercelOidcToken();if(!token)return apiResponse({error:"AI temporarily unavailable."},503);
  const result=await converse(token,data,boundedFetcher());
  return apiResponse(result);
 }catch(e){const busy=e instanceof Error&&e.message==="Model unavailable 429";return apiResponse({error:busy?"AI conversation limit reached. Try again later.":"AI temporarily unavailable. Local search and tools remain available."},busy?429:503)}
}

