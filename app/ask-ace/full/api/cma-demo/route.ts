import type {NextRequest} from "next/server";
import {authorizedAceCookie,authorizedBetaCookie,BETA_ACE_COOKIE,type PrivateEnv,BROKER_ORIGIN,PRIVATE_ACE_COOKIE} from "../../../../../lib/idx-showing-auth";
import {submitCma,validateCma} from "../../../../../lib/ace-cma-qa";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const res=(b:Record<string,unknown>,status=200)=>Response.json(b,{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex,nofollow,noarchive","Referrer-Policy":"no-referrer"}});
function auth(r:NextRequest){return authorizedAceCookie(r.cookies.get(PRIVATE_ACE_COOKIE)?.value||"",r.nextUrl.origin,r.headers.get("host")||"",{VERCEL_ENV:process.env.VERCEL_ENV,IDX_LIVE_ENABLED:process.env.IDX_LIVE_ENABLED,IDX_HOSTING_CONFIRMED:process.env.IDX_HOSTING_CONFIRMED,IDX_PRIVATE_PREVIEW_ENABLED:process.env.IDX_PRIVATE_PREVIEW_ENABLED,IDX_PREVIEW_PASSWORD:process.env.IDX_PREVIEW_PASSWORD,IDX_PRIVATE_EXPIRES_AT:process.env.IDX_PRIVATE_EXPIRES_AT},Date.now());}
function enabled(){return process.env.ACE_CMA_QA_DELIVERY==="1"&&typeof process.env.ACE_QA_CMA_BRIDGE_SECRET==="string"&&process.env.ACE_QA_CMA_BRIDGE_SECRET.length>=32;}
export async function GET(req:NextRequest){
 if(!auth(req)){if(authorizedBetaCookie(req.cookies.get(BETA_ACE_COOKIE)?.value||"",req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now()))return res({enabled:true,betaPreviewOnly:true,deliveryEnabled:false});return res({enabled:false},404);}
 return res({enabled:true,deliveryEnabled:enabled()});
}
export async function POST(req:NextRequest){
 if(!auth(req)||req.headers.get("origin")!==BROKER_ORIGIN||req.headers.get("sec-fetch-site")!=="same-origin")return res({error:"Private owner QA access required.",queued:false},403);
 if(!req.headers.get("content-type")?.startsWith("application/json"))return res({error:"JSON required."},415);
 const len=req.headers.get("content-length");if(len&&(!/^\d+$/.test(len)||Number(len)>6000))return res({error:"Request too large."},413);
 const reader=req.body?.getReader();if(!reader)return res({error:"Invalid request."},400);
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const n=await reader.read();if(n.done)break;size+=n.value.length;if(size>6000){await reader.cancel();return res({error:"Request too large."},413);}chunks.push(n.value)}}catch{return res({error:"Invalid request."},400)}finally{reader.releaseLock();}
 const buf=new Uint8Array(size);let offset=0;for(const c of chunks){buf.set(c,offset);offset+=c.length}
 let data:unknown;try{data=JSON.parse(new TextDecoder().decode(buf));}catch{return res({error:"Invalid JSON."},400);}
 const p=validateCma(data);if(!p)return res({error:"Use the reserved QA contact and explicitly confirm a test CMA request."},400);
 if(process.env.ACE_CMA_QA_DELIVERY==="1"&&!enabled())return res({error:"Private QA delivery is not configured. No request submitted.",queued:false},503);
 const out=await submitCma(p,enabled(),process.env.ACE_QA_CMA_BRIDGE_SECRET);
 return res(out.body,out.status);
}
