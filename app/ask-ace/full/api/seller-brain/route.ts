import type { NextRequest } from "next/server";
import { getVercelOidcToken } from "@vercel/oidc";
import { sanitizeSellerBrain,planSellerBrain } from "../../../../../lib/ace-full/seller-brain.js";
import { apiResponse,boundedFetcher,privateText,readModelRequest } from "../../../../../lib/ace-full/public-gates";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 const input=await readModelRequest(req);if("response" in input)return input.response;
 try{
  const data=sanitizeSellerBrain(input.body);
  if(privateText(data.text))return apiResponse({action:"answer",reply:"Please use the ADT Realty website for personal property details. Nothing was submitted."});
  data.context.education=true;data.context.stage="none";data.context.addressKnown=false;data.context.partialKnown=false;
  const token=await getVercelOidcToken();if(!token)return apiResponse({error:"AI temporarily unavailable."},503);
  const result=await planSellerBrain(token,data,boundedFetcher(fetch,1));
  // Never honor a planner action; this surface is read-only education.
  return apiResponse({action:"answer",reply:/\b(?:sent|emailed|submitted|booked|scheduled|your email|your phone number)\b/i.test(result.reply)?"I can explain that process. No report or appointment has been submitted.":result.reply});
 }catch{return apiResponse({error:"AI temporarily unavailable."},503)}
}
