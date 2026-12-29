/* Only the already verified private QA record may be written; no creation, reassignment,
  marketing tags, tasks, welcome email, alerts, or contacts from this adapter. */
import {QA_EMAIL,QA_LEAD_ID,type CRM,type Lead,type Note} from "./idx-showing-core";
type Fetch=(input:string|URL|Request,init?:RequestInit)=>Promise<Response>;
const sid=(v:unknown)=>typeof v==="string"&&/^\d{1,30}$/.test(v)?v:typeof v==="number"&&Number.isSafeInteger(v)&&v>0?String(v):"";
const rec=(v:unknown)=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,any>:null;
function leadOf(raw:unknown):Lead {
 const j=rec(raw);const l=rec(j?.lead??j?.data?.lead??j?.data??j);
 if(!l||!sid(l.leadId??l.id)||!Array.isArray(l.emails)||!l.emails.every((x:unknown)=>typeof x==="string"))throw Error("QA lead identity missing");
 if(l.phones!=null&&(!Array.isArray(l.phones)||!l.phones.every((x:unknown)=>typeof x==="string")))throw Error("QA phone shape unverified");
 return {id:sid(l.leadId??l.id),emails:l.emails,ownerId:sid(l.ownershipId),assignedUserId:sid(l.assignedUserId),firstName:typeof l.firstName==="string"?l.firstName:"",lastName:typeof l.lastName==="string"?l.lastName:"",phones:l.phones||[],cannotEmail:l.cannotEmail===true,cannotCall:l.cannotCall===true,cannotText:l.cannotText===true,unsubscription:l.unsubscription===true,ownershipScope:l.ownershipScope||""};
}
function boundedPost(j:unknown){
 const x=rec(j);if(x&&(x.success===false||x.error||x.code!==undefined&&![0,"0",200,"200"].includes(x.code)||x.status?.code!==undefined&&![0,"0",200,"200"].includes(x.status.code)||x.errorCode!==undefined&&![0,"0",200,"200"].includes(x.errorCode)))throw Error("CRM did not confirm");
}
export function existingQaLofty(key:string,fetcher:Fetch=fetch):CRM {
 if(!key.trim())throw Error("QA connection unavailable");
 async function request(path:string,init:RequestInit={}){
  const r=await fetcher("https://api.lofty.com"+path,{...init,headers:{Authorization:"token "+key,"Content-Type":"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("CRM unavailable");
  const buf=await r.text();
  if(buf.length>262144)throw Error("CRM response too large");
  if(!buf.trim()){if(init.method==="POST")return null;throw Error("Empty CRM read");}
  const j=JSON.parse(buf);boundedPost(j);return j;
 }
 const ensure=(id:string)=>{if(id!==QA_LEAD_ID)throw Error("QA target not allowed")};
 return {
  async findByEmail(email){
   if(email!==QA_EMAIL)throw Error("QA email required");
   // Read the fixed existing contact directly; do not search other customers.
   const lead=leadOf(await request("/v1.0/leads/"+QA_LEAD_ID));
   if(lead.id!==QA_LEAD_ID||lead.emails.length!==1||lead.emails[0]!==QA_EMAIL)throw Error("QA identity mismatch");
   return [lead];
  },
  async readLead(id){ensure(id);return leadOf(await request("/v1.0/leads/"+id));},
  async readNotes(id){
   ensure(id);const j=await request("/v1.0/notes?leadId="+id);
   const n=j?.notes??j?.data?.notes;if(!Array.isArray(n))throw Error("Notes unavailable");
   // A filtered read may have pagination: fail closed on explicit truncation.
   if(j?.hasMore===true||j?.data?.hasMore===true||Number(j?.total??j?.data?.total??n.length)>n.length)throw Error("Notes read truncated");
   const notes:Note[]=[];
   for(const x of n){if(sid(x?.leadId)!==id||typeof x?.content!=="string"||typeof x?.isPin!=="boolean")continue;notes.push({leadId:id,content:x.content,isPin:x.isPin,deleteFlag:x.deleteFlag===true});}
   return notes;
  },
  async addPinnedNote(id,content){ensure(id);await request("/v1.0/notes",{method:"POST",body:JSON.stringify({leadId:Number(id),content,isPin:true})});},
 };
}
