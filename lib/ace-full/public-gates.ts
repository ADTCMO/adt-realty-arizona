import { createHmac,randomBytes,timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
const BROKER="https://www.adtrealtyaz.com",COOKIE="adt_ace_public_session";
const buckets=new Map<string,{until:number;count:number}>();
const PERIOD=15*60*1000;
const maxBody=20000;
export function fullActive(req:NextRequest){return process.env.ACE_PUBLIC_FULL_ENABLED==="1"&&process.env.IDX_LIVE_ENABLED==="1"&&process.env.IDX_HOSTING_CONFIRMED==="1"&&process.env.VERCEL_ENV==="production"&&req.nextUrl.origin===BROKER&&req.headers.get("host")==="www.adtrealtyaz.com"}
export function aiActive(req:NextRequest){return fullActive(req)&&process.env.ACE_PUBLIC_AI_ENABLED==="1"&&process.env.ACE_PUBLIC_AI_BUDGET_CONFIRMED==="1"&&Date.now()<Date.parse(process.env.ACE_PUBLIC_AI_EXPIRES_AT||"")&&(process.env.ACE_PUBLIC_SESSION_SECRET||"").length>=32}
function mac(value:string){return createHmac("sha256",process.env.ACE_PUBLIC_SESSION_SECRET!).update("public-ace:"+value).digest("base64url")}
function equal(x:string,y:string){const a=Buffer.from(x),b=Buffer.from(y);return a.length===b.length&&timingSafeEqual(a,b)}
function session(req:NextRequest){if(!aiActive(req))return null;const [exp,id,signature,...extra]=(req.cookies.get(COOKIE)?.value||"").split(".");if(extra.length||!exp||!id||!signature||!/^[0-9]{13}$/.test(exp)||!/^[a-f0-9]{32}$/.test(id)||Number(exp)<=Date.now()||Number(exp)>Date.now()+3600000||!equal(signature,mac(exp+"."+id)))return null;return id}
export function sessionCookie(req:NextRequest){if(!aiActive(req)||session(req))return undefined;const exp=Math.min(Date.now()+3600000,Date.parse(process.env.ACE_PUBLIC_AI_EXPIRES_AT!));const id=randomBytes(16).toString("hex");return COOKIE+"="+exp+"."+id+"."+mac(exp+"."+id)+"; Path=/ask-ace; Secure; HttpOnly; SameSite=Strict; Max-Age="+Math.max(1,Math.floor((exp-Date.now())/1000))}
export function modelStatus(req:NextRequest){return aiActive(req)&&!!session(req)}
export function apiResponse(value:unknown,status=200){return Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}})}
// Best-effort per-instance limiter; verified external Gateway spend cap remains mandatory.
// Never store raw IP; only a short-lived keyed hash and signed random session IDs.
function take(key:string,limit:number){const now=Date.now();for(const [k,b] of buckets)if(b.until<=now)buckets.delete(k);if(buckets.size>2000&&!buckets.has(key))return false;const b=buckets.get(key)||{count:0,until:now+PERIOD};if(b.count>=limit)return false;b.count++;buckets.set(key,b);return true}
export async function readModelRequest(req:NextRequest,ownerQA=false):Promise<{body:unknown}|{response:Response}> {
 if(!modelStatus(req))return {response:apiResponse({error:"AI conversation is not enabled. Local search and tools remain available."},503)};
 if(req.headers.get("origin")!==BROKER||req.headers.get("sec-fetch-site")!=="same-origin"||!(req.headers.get("content-type")||"").toLowerCase().includes("application/json"))return {response:apiResponse({error:"Use the same-site conversation."},403)};
 const ip=(req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-forwarded-for")||"unknown").slice(0,120);
 const bucket=ownerQA?"verified-owner-qa:":"";
 if(!take(bucket+"session:"+session(req),ownerQA?40:12)||!take(bucket+"ip:"+mac(ip),ownerQA?60:30))return {response:apiResponse({error:"AI conversation limit reached. Try again later or use the local tools."},429)};
 if(Number(req.headers.get("content-length")||0)>maxBody)return {response:apiResponse({error:"Question too large."},413)};
 try{
  const reader=req.body?.getReader();if(!reader)return {response:apiResponse({error:"Invalid question."},400)};
  let n=0;const chunks:Uint8Array[]=[];
  for(;;){const c=await reader.read();if(c.done)break;n+=c.value.length;if(n>maxBody){await reader.cancel();return {response:apiResponse({error:"Question too large."},413)}}chunks.push(c.value)}
  const raw=Buffer.concat(chunks);return {body:JSON.parse(raw.toString("utf8"))};
 }catch{return {response:apiResponse({error:"Invalid question."},400)}}
}
export function privateText(value:unknown):boolean{
 if(typeof value!=="string")return false;
 return /[\w.+-]+\s*(?:@| at )\s*[\w.-]+(?:\.[a-z]{2,}| dot [a-z]{2,})|\b(?:\d{3}[-. ]?){2}\d{4}\b|\b\d{1,6}\s+(?:[NSEW]\s+)?(?:[a-z]+\s+){1,5}(?:street|st|road|rd|drive|dr|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd)\b|\b(?:my name is|call me|MLS\s*(?:#|number))\b/i.test(value);
}
// No model tool may reach another provider, MLS, CRM, or paid voice.
export function boundedFetcher(base:typeof fetch=fetch,max=2):typeof fetch{
 let calls=0;
 return async (input:RequestInfo|URL,init?:RequestInit)=>{
  if(++calls>max||String(input)!=="https://ai-gateway.vercel.sh/v1/chat/completions"||init?.method!=="POST")throw Error("Model request rejected");
  const data=JSON.parse(String(init.body||"{}"));if(data.model!=="openai/gpt-4o-mini"||!Number.isInteger(data.max_tokens)||data.max_tokens>350||data.max_tokens<1||!Array.isArray(data.messages)||JSON.stringify(data).length>90000)throw Error("Model budget rejected");
  return base(input,{...init,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8500)});
 };
}

