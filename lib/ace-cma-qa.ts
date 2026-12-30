import { createHash } from "node:crypto";
export const RESERVED_EMAIL="nigeltest@example.invalid";
export const FIXED_LEAD="1150736242278246";
export const FIXED_OWNER="844769665620463";
export const RECEIVER="https://aceseller.adtrealtyaz.com/api/ace-owner-qa-cma";
export const NOTE_MARKER="QA / DEMONSTRATION ONLY — DO NOT CONTACT.";
export const REVIEW_MARKER="ACE QA AGENT REVIEW ONLY";
export const validId=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
const clean=(v:unknown,max:number)=>typeof v==="string"&&v.length<=max?v.trim().replace(/[\r\n\u0000-\u001f\u007f]/g," "):"";
export type Payload={demo:true;consent:true;mode:"existing_qa";reconcileOnly:boolean;requestId:string;name:string;email:string;address:string;improvements:string;status:"not_checked";agentReview:boolean;parentRequestId?:string};
export function validateCma(b:unknown):Payload|null {
 if(!b||typeof b!=="object"||Array.isArray(b))return null;
 const d=b as Record<string,unknown>;
 if(d.demo!==true||d.consent!==true||!validId(d.requestId)||clean(d.email,160).toLowerCase()!==RESERVED_EMAIL)return null;
 const name=clean(d.name,100), address=clean(d.address,220), improvements=clean(d.improvements,600);
 if(!name||!/^\d{1,8}\s+\S/.test(address)||!address||typeof d.improvements==="string"&&d.improvements.length>600)return null;
 if(/[\r\n]/.test(name+address)||improvements.includes(REVIEW_MARKER)||improvements.includes(NOTE_MARKER))return null;
 const review=d.agentReview===true;
 if(review&&(!validId(d.parentRequestId)||d.parentRequestId===d.requestId))return null;
 if(!review&&d.parentRequestId!==undefined)return null;
 return {demo:true,consent:true,mode:"existing_qa",reconcileOnly:d.reconcileOnly===true,requestId:d.requestId,name,email:RESERVED_EMAIL,address,improvements:review?(REVIEW_MARKER+" | Original CMA Request ID: "+d.parentRequestId+" | Explicitly requested agent review of existing CMA. NOT A NEW CMA. DO NOT CONTACT TEST ADDRESS."):improvements,status:"not_checked",agentReview:review,...(review?{parentRequestId:d.parentRequestId as string}:{})};
}
type Output={status:number;body:Record<string,unknown>};
const fail=(status:number,error:string):Output=>({status,body:{ok:false,queued:false,error}});
const signed=(p:Payload)=>createHash("sha256").update(JSON.stringify({...p,reconcileOnly:false})).digest("hex");
const pending=new Map<string,{digest:string;promise:Promise<Output>;expires:number}>();
export async function submitCma(p:Payload,enabled:boolean,key:string|undefined,fetcher:typeof fetch=fetch):Promise<Output>{
 if(!enabled)return{status:200,body:{ok:true,demo:true,mode:"create_one",requestId:p.requestId,previewOnly:true,queued:false,agentReview:p.agentReview}};
 if(!key||key.length<32)return fail(503,"Private QA CMA connection is not configured. No request submitted.");
 for(const [id,v] of pending)if(v.expires<Date.now())pending.delete(id);
 const digest=signed(p),existing=pending.get(p.requestId);
 if(existing&&existing.digest!==digest)return fail(409,"That request ID already belongs to different details.");
 if(existing&&!p.reconcileOnly)return existing.promise;
 const run=async():Promise<Output>=>{
  try{
   const r=await fetcher(RECEIVER,{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(p),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});
   const raw=await r.text();if(raw.length>8192)return fail(502,"Request status could not be verified. Do not send again; check the existing request.");
   const j=JSON.parse(raw);
   if(!r.ok||j.ok!==true||j.demo!==true||j.mode!=="existing_qa"||j.leadId!==FIXED_LEAD||j.requestId!==p.requestId||j.agentReview!==p.agentReview||j.queued!==true)return fail(r.status===409?409:502,"Request status could not be verified. No delivery is claimed. Reconcile the existing request; do not create another.");
   return {status:200,body:{ok:true,demo:true,mode:"create_one",requestId:p.requestId,leadId:FIXED_LEAD,existingLead:true,queued:true,agentReview:p.agentReview,emailSent:false}};
  }catch{return fail(502,"Request status could not be verified. No delivery is claimed. Reconcile the existing request; do not create another.");}
 };
 const promise=run();pending.set(p.requestId,{digest,promise,expires:Date.now()+7200000});return promise;
}
