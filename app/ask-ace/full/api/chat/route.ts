import type { NextRequest } from "next/server";
import { getVercelOidcToken } from "@vercel/oidc";
import { sanitize,converse } from "../../../../../lib/ace-full/chat.js";
import { apiResponse,boundedFetcher,modelStatus,privateText,readModelRequest } from "../../../../../lib/ace-full/public-gates";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){return apiResponse({enabled:modelStatus(req)})}
export async function POST(req:NextRequest){
 const input=await readModelRequest(req);if("response" in input)return input.response;
 try{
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
