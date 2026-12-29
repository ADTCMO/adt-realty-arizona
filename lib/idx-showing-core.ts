/* Private QA showing-request intake. No calendar, showing system, consumer email,
   phone calls/texts, or smart-plan enrollment. Test notes are owner-only. */
export const QA_EMAIL="nigeltest@example.invalid";
export const QA_LEAD_ID="1150736242278246";
export const QA_OWNER="844769665620463";
export const MARKER="ACE QA IDX SHOWING REQUEST ONLY — DO NOT CONTACT";
export const SHOWING_STATUS="Requested — not confirmed";
export type ContactMethod="email"|"call"|"text";
export type Representation="unrepresented"|"unsure"|"represented";
export type Property={listingKey:string;listingNumber?:string;city:string;address?:string};
export type ShowingRequest={requestId:string;property:Property;name:string;email:string;phone?:string;contact:ContactMethod;date:string;time:string;representation:Representation;message:string;preferredAt:number};
export type Validation={ok:true;request:ShowingRequest}|{ok:false;error:string};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LISTING=/^\d{20,32}$/;
const clean=(s:unknown,max:number):string=>typeof s==="string"&&s.length<=max?s.trim().replace(/[\u0000-\u001f\u007f]+/g," "):"";
export const isListingKey=(s:unknown):s is string=>typeof s==="string"&&LISTING.test(s);
export const isRequestId=(s:unknown):s is string=>typeof s==="string"&&UUID.test(s);
export function propertyLabel(p:Property){
 const city=clean(p.city,90);
 const street=clean(p.address,240);
 const mls=clean(p.listingNumber,40);
 return street?street+", "+city+", AZ":mls?"MLS #"+mls+" in "+city+", AZ":"Listing in "+city+", AZ";
}
export function arizonaToday(now:number){return new Date(now-7*3600000).toISOString().slice(0,10)}
export function preferredArizonaTime(date:string,time:string,now:number):number|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const n=Date.parse(date+"T"+time+":00-07:00");
 if(!Number.isFinite(n)||new Date(n-7*3600000).toISOString().slice(0,16)!==date+"T"+time)return null;
 if(n<=now||n>now+90*86400000)return null;
 return n;
}
export function validateShowing(input:Record<string,unknown>,property:Property,now:number,qa=true):Validation{
 const bad=(error:string):Validation=>({ok:false,error});
 if(!isRequestId(input.requestId)||!isListingKey(property.listingKey)||!clean(property.city,90))return bad("The selected property or request could not be verified. Open the listing again.");
 const name=clean(input.name,120), email=clean(input.email,254).toLowerCase(), phone=clean(input.phone,40), date=clean(input.date,10), time=clean(input.time,5);
 if(!name||!/^[-a-z0-9._+]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))return bad("Enter a name and valid email address.");
 if(qa&&email!==QA_EMAIL)return bad("Private QA only: use the reserved test email shown in the form. Do not enter a real visitor's details.");
 const contact=input.contact;
 if(contact!=="email"&&contact!=="call"&&contact!=="text")return bad("Choose how you want the agent to respond.");
 const digits=phone.replace(/\D/g,"");
 if(contact!=="email"&&(digits.length!==10&&!/^1\d{10}$/.test(digits)))return bad("Enter a valid phone number for calls or texts, or choose email.");
 if(qa&&contact!=="email"&&!/^1?20255501\d{2}$/.test(digits))return bad("Private QA only: use a fictional 202-555-01xx number.");
 const representation=input.representation;
 if(representation==="represented")return bad("Because you are already represented, please ask your current agent to arrange this showing. No request has been sent.");
 if(representation!=="unrepresented"&&representation!=="unsure")return bad("Let us know whether you already have an agent.");
 const preferredAt=preferredArizonaTime(date,time,now);
 if(preferredAt===null)return bad("Choose a real future Arizona date and time within the next 90 days.");
 if(input.consent!==true)return bad("Please explicitly authorize contact only about this requested showing.");
 if(typeof input.message==="string"&&input.message.length>500)return bad("Keep optional notes under 500 characters.");
 const request:ShowingRequest={requestId:input.requestId,property,name,email,contact,date,time,representation,message:clean(input.message,500),preferredAt,...(contact!=="email"?{phone}: {})};
 return {ok:true,request};
}
export function buildShowingNote(r:ShowingRequest):string{
 const cleanId=clean(r.property.listingNumber,40);
 return [
  MARKER,"Request ID: "+r.requestId,"Status: "+SHOWING_STATUS,
  "Property: "+propertyLabel(r.property), ...(cleanId?["MLS number: "+cleanId]:[]),
  "Preferred time (Phoenix/MST UTC−07): "+r.date+" "+r.time,
  "Test visitor: "+r.name,"Test email: "+r.email,"Preferred contact: "+r.contact,
  ...(r.phone?["Fictional test phone: "+r.phone]:[]),
  "Representation: "+(r.representation==="unsure"?"Unsure — confirm before arranging":"Not represented"),
  ...(r.message?["Test note: "+r.message]:[]),
  "Private QA only. No real consumer or marketing consent; no calls, texts, email to the test address, showing confirmations, or automatic scheduling. Owner review only. A buyer agreement may be required before an agent conducts a tour.",
 ].join("\n");
}
export type Lead={id:string;emails:string[];ownerId:string;assignedUserId:string;firstName:string;lastName:string;phones?:string[];cannotEmail:boolean;cannotCall:boolean;cannotText:boolean;unsubscription:boolean;ownershipScope:string};
export type Note={leadId:string;content:string;isPin:boolean;deleteFlag?:boolean};
export type CRM={
 findByEmail(email:string):Promise<Lead[]>;
 readLead(id:string):Promise<Lead>;
 readNotes(id:string):Promise<Note[]>;
 createQaLead?(payload:{firstName:string;lastName:string;emails:string[];phones:string[];ownerId:string;assignedUserId:string;source:"Other";cannotEmail:true;cannotCall:true;cannotText:true;unsubscription:true;welcomeEmail:false;leadAlert:false;ownershipScope:"PERSONAL";defaultInquiryParam:false;}):Promise<string>;
 addPinnedNote(leadId:string,content:string):Promise<void>;
};
export type Delivery={ok:true;state:"recorded"|"already_recorded";leadId:string;requestId:string;appointmentConfirmed:false}|{ok:false;state:"not_sent"|"unknown"|"conflict";message:string};
const failure=(state:"not_sent"|"unknown"|"conflict",message:string):Delivery=>({ok:false,state,message});
export function exactQaIdentity(lead:Lead,id:string,email:string){
 return lead.id===id&&lead.ownerId===QA_OWNER&&lead.assignedUserId===QA_OWNER&&lead.ownershipScope==="PERSONAL"&&lead.firstName==="QA ACE"&&lead.lastName==="CMA Test - DO NOT CONTACT"&&lead.emails.length===1&&lead.emails[0]===email&&(!lead.phones||!lead.phones.length)&&lead.cannotEmail&&lead.cannotCall&&lead.cannotText&&lead.unsubscription;
}
export function noteState(notes:Note[],id:string,requestId:string,content:string):"missing"|"exact"|"conflict" {
 const pinned=notes.filter(n=>n.leadId===id&&n.isPin&&!n.deleteFlag&&n.content.startsWith(MARKER+"\n"));
 if(pinned.some(n=>n.content.replace(/\r\n/g,"\n").trimEnd()===content.replace(/\r\n/g,"\n").trimEnd()))return "exact";
 if(pinned.some(n=>n.content.includes("\nRequest ID: "+requestId+"\n")))return "conflict";
 return "missing";
}
// This instance guard prevents a double click issuing concurrent duplicate mutations.
// The durable pinned note is checked before writing and after any response. Cross-instance
// concurrent retries cannot be guaranteed without an atomic persistence layer; QA live
// writes are separately disabled unless a single authorized tester is exercising them.
const requests=new Map<string,{content:string;promise:Promise<Delivery>;expires:number}>();
export function deliverShowing(r:ShowingRequest,crm:CRM,opts:{allowMockCreate?:boolean;fixedLeadId?:string}={}):Promise<Delivery>{
 const content=buildShowingNote(r);
 for(const [k,v] of requests)if(v.expires<Date.now())requests.delete(k);
 const existing=requests.get(r.requestId);
 if(existing)return existing.content===content?existing.promise:Promise.resolve(failure("conflict","This request identifier already belongs to different details."));
 const run=async():Promise<Delivery>=>{
  let mutation=false,id="";
  try{
   if(r.email!==QA_EMAIL)return failure("not_sent","Private QA requires the designated test email.");
   const found=await crm.findByEmail(r.email);
   if(!Array.isArray(found)||found.length>1)return failure("not_sent","The exact QA contact could not be verified. No new record was made.");
   if(found.length===1)id=found[0].id;
   else{
    if(!opts.allowMockCreate||opts.fixedLeadId||!crm.createQaLead)return failure("not_sent","The existing QA contact was not found. No contact was created.");
    // Only exercise this branch with a synthetic CRM adapter. Actual route supplies
    // fixedLeadId, never enables allowMockCreate, and has no create method.
    mutation=true;
    id=await crm.createQaLead({firstName:"QA ACE",lastName:"CMA Test - DO NOT CONTACT",emails:[r.email],phones:[],ownerId:QA_OWNER,assignedUserId:QA_OWNER,source:"Other",cannotEmail:true,cannotCall:true,cannotText:true,unsubscription:true,welcomeEmail:false,leadAlert:false,ownershipScope:"PERSONAL",defaultInquiryParam:false});
   }
   if(!/^\d{1,30}$/.test(id)||opts.fixedLeadId&&id!==opts.fixedLeadId)return failure(mutation?"unknown":"not_sent","The verified QA contact identity did not match. No further writes made.");
   const actual=await crm.readLead(id);
   if(!exactQaIdentity(actual,id,r.email))return failure(mutation?"unknown":"not_sent","The QA contact's owner or do-not-contact settings were not verified. No further writes made.");
   const before=noteState(await crm.readNotes(id),id,r.requestId,content);
   if(before==="exact")return {ok:true,state:"already_recorded",leadId:id,requestId:r.requestId,appointmentConfirmed:false};
   if(before==="conflict")return failure("conflict","This request is already recorded with different details. Do not duplicate it.");
   mutation=true;
   try{await crm.addPinnedNote(id,content);}catch{/* ambiguous write: read back only */}
   // No automatic retry of mutation. The owner can reconcile ambiguous writes.
   for(let i=0;i<5;i++){
    try{const s=noteState(await crm.readNotes(id),id,r.requestId,content);if(s==="exact")return {ok:true,state:"recorded",leadId:id,requestId:r.requestId,appointmentConfirmed:false};if(s==="conflict")return failure("conflict","A conflicting note was found. Do not submit again.");}catch{}
    if(i<4)await new Promise(resolve=>setTimeout(resolve,[750,1250,2000,3000][i]));
   }
   return failure("unknown","The CRM write could not be verified. Do not submit again; ask the owner to check the test contact.");
  }catch{return failure(mutation?"unknown":"not_sent",mutation?"The note delivery status is uncertain. Do not submit again.":"The private QA CRM service was unavailable. No write was attempted.");}
 };
 const promise=run();
 requests.set(r.requestId,{content,promise,expires:Date.now()+7200000});
 return promise;
}

export async function reconcileShowing(r:ShowingRequest,crm:CRM):Promise<Delivery>{
 try{
  const actual=await crm.readLead(QA_LEAD_ID);
  if(!exactQaIdentity(actual,QA_LEAD_ID,QA_EMAIL))return failure("not_sent","QA identity could not be verified; no new write was made.");
  const status=noteState(await crm.readNotes(QA_LEAD_ID),QA_LEAD_ID,r.requestId,buildShowingNote(r));
  if(status==="exact")return {ok:true,state:"already_recorded",leadId:QA_LEAD_ID,requestId:r.requestId,appointmentConfirmed:false};
  if(status==="conflict")return failure("conflict","A conflicting note was found. Do not submit again.");
  return failure("unknown","The request is not yet verified. Check status again later; do not submit another request.");
 }catch{return failure("unknown","The request is not yet verified. Check status again later; do not submit another request.");}
}
