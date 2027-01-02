import {timingSafeEqual} from "node:crypto";
import type {NextRequest} from "next/server";
import {authorizedPublicLiveCookie,PUBLIC_LIVE_ACE_COOKIE,BETA_ACE_COOKIE,PRIVATE_ACE_COOKIE,BROKER_ORIGIN,type PrivateEnv} from "../../../../../lib/idx-showing-auth";
import {getSparkIdxDetail} from "../../../../../lib/spark-idx";
import {abuseKey,deliverPublic,loftyPublic,supabaseStore,reviewTicket,validatePublic,verifyReview,followupTicket,deliverShowingFollowup} from "../../../../../lib/ace-public-request";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=90;
const res=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex,nofollow,noarchive","Referrer-Policy":"no-referrer"}});
function active(req:NextRequest){
 const origin=req.nextUrl.origin,host=req.headers.get("host")||"";
 if(process.env.VERCEL_ENV!=="production"||origin!==BROKER_ORIGIN||host!=="www.adtrealtyaz.com"||process.env.ACE_PUBLIC_REQUESTS_ENABLED!=="1"||!process.env.LOFTY_API_KEY?.trim()||!process.env.ACE_REQUEST_SECRET||process.env.ACE_REQUEST_SECRET.length<32||!process.env.ACE_REQUEST_SUPABASE_URL||!process.env.ACE_REQUEST_STORE_KEY)return false;
 // Never transform an owner or invited beta preview into a real consumer submission.
 // Launch must cease public beta-cookie issuance; existing beta cookie holders can
 // clear preview cookies before using the real public request surface.
 if(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||req.cookies.get(BETA_ACE_COOKIE)?.value)return false;
 if(!authorizedPublicLiveCookie(req.cookies.get(PUBLIC_LIVE_ACE_COOKIE)?.value||"",origin,host,process.env as PrivateEnv,Date.now()))return false;
 try{supabaseStore(process.env.ACE_REQUEST_SUPABASE_URL,process.env.ACE_REQUEST_STORE_KEY);return true;}catch{return false;}
}
export async function GET(req:NextRequest){
 // Read-only readiness probe: only the server-held launch secret can call it.
 // Test the pre-existing reserved QA record; never create, send, or return PII.
 if(req.nextUrl.searchParams.get("probe")==="1"){
  const secret=process.env.ACE_REQUEST_SECRET||"",provided=req.headers.get("x-ace-launch-probe")||"";
  const x=Buffer.from(secret),y=Buffer.from(provided);
  if(req.nextUrl.origin!==BROKER_ORIGIN||req.headers.get("host")!=="www.adtrealtyaz.com"||x.length<32||x.length!==y.length||!timingSafeEqual(x,y))return res({error:"Unauthorized"},403);
  const checks={store:false,lookup:false,detail:false,notes:false};
  try{await supabaseStore(process.env.ACE_REQUEST_SUPABASE_URL!,process.env.ACE_REQUEST_STORE_KEY!).get("ace:req:qa-launch-probe-read-only");checks.store=true;}catch{}
  try{const crm=loftyPublic(process.env.LOFTY_API_KEY!);const records=await crm.find("nigeltest@example.invalid","email");checks.lookup=records.length===1;if(checks.lookup){const selected=records[0];const actual=await crm.detail(selected.id);checks.detail=actual.id===selected.id&&actual.emails.includes("nigeltest@example.invalid");if(checks.detail){const notes=await crm.notes(actual.id);checks.notes=notes.some(n=>n.isPin&&n.content.startsWith("QA / DEMONSTRATION ONLY"));}}}catch{}
  return res({ok:Object.values(checks).every(Boolean),checks},Object.values(checks).every(Boolean)?200:503);
 }
 return res({enabled:active(req)});
}
export async function POST(req:NextRequest){
 if(!active(req)||req.headers.get("origin")!==BROKER_ORIGIN||req.headers.get("sec-fetch-site")!=="same-origin")return res({ok:false,accepted:false,error:"Real requests are unavailable in this preview. Nothing was sent."},403);
 if(!req.headers.get("content-type")?.startsWith("application/json"))return res({error:"JSON required."},415);
 const len=req.headers.get("content-length");if(len&&(!/^\d+$/.test(len)||Number(len)>64000))return res({error:"Request too large."},413);
 const reader=req.body?.getReader();if(!reader)return res({error:"Invalid request."},400);
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const n=await reader.read();if(n.done)break;size+=n.value.length;if(size>64000){await reader.cancel();return res({error:"Request too large."},413);}chunks.push(n.value)}}catch{return res({error:"Invalid request."},400)}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
 let b:any;try{b=JSON.parse(new TextDecoder().decode(bytes));}catch{return res({error:"Invalid JSON."},400);}
 if(!b||typeof b!=="object"||Array.isArray(b)||!["review","submit","followup"].includes(b.action))return res({error:"Invalid request."},400);
 if(b.action==='followup'){
  if(b.consent!==true||Object.keys(b).some(k=>!['action','followupTicket','transcript','consent'].includes(k)))return res({error:'Invalid follow-up.'},400);
  try{const secret=process.env.ACE_REQUEST_SECRET!,session=req.cookies.get(PUBLIC_LIVE_ACE_COOKIE)!.value,store=supabaseStore(process.env.ACE_REQUEST_SUPABASE_URL!,process.env.ACE_REQUEST_STORE_KEY!),now=Date.now();if(!await store.rate(abuseKey(secret,req.headers.get('x-vercel-forwarded-for')||'unknown','followup',now),12,3700))return res({error:'Please wait before requesting again.'},429);const result=await deliverShowingFollowup({secret,ticket:b.followupTicket,session,now,transcript:b.transcript,store,crm:loftyPublic(process.env.LOFTY_API_KEY!)});return res(result.body,result.status);}catch{return res({error:'Follow-up delivery could not be confirmed.'},503);}
 }
 if(Object.keys(b).some(k=>!["action","kind","fields","reviewTicket","consent"].includes(k)))return res({error:"Invalid request."},400);
 const validated=validatePublic(b.kind,b.fields,Date.now());if("error" in validated)return res({ok:false,accepted:false,error:validated.error},400);
 const {kind,fields}=validated,secret=process.env.ACE_REQUEST_SECRET!,session=req.cookies.get(PUBLIC_LIVE_ACE_COOKIE)!.value;
 try{
  const store=supabaseStore(process.env.ACE_REQUEST_SUPABASE_URL!,process.env.ACE_REQUEST_STORE_KEY!);
  const client=req.headers.get("x-vercel-forwarded-for")||"unknown",now=Date.now();
  if(!await store.rate(abuseKey(secret,client,b.action,now),b.action==="review"?24:12,3700))return res({error:"Please wait before requesting again.",accepted:false},429);
  const ticket=b.action==="submit"?verifyReview(secret,kind,fields,b.reviewTicket,now,session):null;
  if(b.action==="submit"&&(b.consent!==true||!ticket))return res({error:"Review the details and explicitly approve this request before submitting.",accepted:false},400);
  let property;
  if(kind==="showing"){
   const detail=await getSparkIdxDetail(fields.listingKey!,req.headers.get("host")||"");
   if(!detail||detail.card.key!==fields.listingKey)return res({error:"The selected listing is no longer available. Nothing was sent.",accepted:false},404);
   const c=detail.card;property={key:c.key,address:c.address,city:c.city,listingNumber:c.listingNumber};
  }
  if(b.action==="review")return res({ok:true,...reviewTicket(secret,kind,fields,now,session),accepted:false});
  const result=await deliverPublic({kind,fields,...ticket!,secret,store,crm:loftyPublic(process.env.LOFTY_API_KEY!),property});
  return res(result.body.accepted===true&&kind==='showing'&&fields.transcript?{...result.body,followupTicket:followupTicket(secret,ticket!.receiptId,session,now)}:result.body,result.status);
 }catch{return res({error:"Request service unavailable. No delivery is confirmed.",accepted:false,deliveryState:"unknown"},503);}
}
