import type { NextRequest } from "next/server";
import { getVercelOidcToken } from "@vercel/oidc";
import { unifiedInput,unifiedConverse,boundedUnifiedGateway } from "../../../../../lib/ace-full/unified-brain.js";
import { sanitize,converse } from "../../../../../lib/ace-full/chat.js";
import { apiResponse,boundedFetcher,modelStatus,privateText,readModelRequest } from "../../../../../lib/ace-full/public-gates";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){return apiResponse({enabled:modelStatus(req),unified:modelStatus(req)&&process.env.ACE_UNIFIED_ENABLED==="1"})}
export async function POST(req:NextRequest){
 const input=await readModelRequest(req);if("response" in input)return input.response;
 try{
  const request=input.body as {unified?:unknown;prompt?:unknown;context?:unknown;history?:Array<{content?:unknown}>};
  if(process.env.ACE_UNIFIED_ENABLED==="1"&&request?.unified===true){
   // The unified path is separately gated. It receives only safe public context
   // and has no authority to submit or access private data or services.
   if(privateText(request.prompt))return apiResponse({error:"Please keep contact and property specifics in the local tool."},400);
   const d=unifiedInput(input.body);
   if(privateText(d.context))d.context="";
   d.history=d.history.filter(h=>!privateText(h.content));
   const token=await getVercelOidcToken();if(!token)return apiResponse({error:"AI temporarily unavailable."},503);
   return apiResponse(await unifiedConverse(token,d,boundedUnifiedGateway()));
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
 }catch{return apiResponse({error:"AI temporarily unavailable. Local search and tools remain available."},503)}
}

