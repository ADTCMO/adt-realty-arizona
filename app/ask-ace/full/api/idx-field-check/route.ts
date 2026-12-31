// Owner-only, read-only metadata diagnostics. Never returns MLS record values,
// raw metadata, identifiers, credentials, or data outside the existing license.
import type {NextRequest} from "next/server";
import {authorizedAceCookie,PRIVATE_ACE_COOKIE,type PrivateEnv} from "../../../../../lib/idx-showing-auth";
import {parseSparkProfile,allowedIdxHost} from "../../../../../lib/spark-idx";
import {selectDetailFields} from "../../../../../lib/idx-detail-fields";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function out(data:object,status=200){return Response.json(data,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});}
const object=(v:unknown):Record<string,unknown>|undefined=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:undefined;
export async function GET(req:NextRequest){
 const host=req.headers.get("host")||"";
 if(!allowedIdxHost(host)||req.headers.get("sec-fetch-site")!=="same-origin"||!authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",req.nextUrl.origin,host,process.env as PrivateEnv,Date.now()))return out({error:"Not found"},404);
 const profile=parseSparkProfile(process.env.SPARK_IDX_PROFILE),token=process.env.SPARK_IDX_ACCESS_TOKEN;
 if(!profile||!token)return out({status:"unavailable"},503);
 try{
  const u=new URL("https://replication.sparkapi.com/v1/standardfields");u.searchParams.set("_mls",profile.mlsId);
  const r=await fetch(u,{headers:{Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!r.ok)return out({status:"metadata_unavailable"},503);
  const raw=await r.json(),d=object(object(raw)?.D);
  if(d?.Success!==true||!Array.isArray(d.Results))return out({status:"metadata_unavailable"},503);
  const fields=Object.assign({},...d.Results.map(x=>object(x)||{})) as Record<string,unknown>;
  const display=selectDetailFields(raw,profile.residentialType);
  const dom=object(fields.DaysOnMarket);
  const related=["DaysOnMarket","CumulativeDaysOnMarket","OnMarketDate","ListingContractDate","OriginalEntryTimestamp","ListingEntryDate"].map(k=>{
   const meta=object(fields[k]);const v=meta?.MlsVisible,types=(Array.isArray(v)?v:object(v)?.PropertyTypes);
   return {field:k,present:!!meta,residentialDisplay:Array.isArray(types)&&types.includes(profile.residentialType)};
  });
  return out({status:"ok",daysOnMarket:{present:!!dom,approvedForDisplay:display.some(f=>f.spec.key==="DaysOnMarket"),inConfiguredBaseDisplay:profile.displayFields.includes("DaysOnMarket"),inConfiguredSearch:profile.searchFields.includes("DaysOnMarket")},related});
 }catch{return out({status:"metadata_unavailable"},503);}
}
