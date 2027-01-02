import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
export type Kind="showing"|"cma"|"contact";
export type Fields={name:string;email:string;contact:"email"|"call"|"text";phone?:string;representation:"unrepresented"|"unsure"|"represented";cmaPurpose?:"buyer"|"seller";listingKey?:string;date?:string;time?:string;address?:string;message?:string;improvements?:string;timeline?:string;details?:string;transcript?:string};
export type Property={key:string;address?:string;city:string;listingNumber?:string};
export type RecordState={state:"pending"|"accepted"|"not_sent"|"unknown";digest:string;kind:Kind;receiptId:string;leadId?:string;acceptedAt?:string;contactRestricted?:boolean;failurePhase?:string;conversationShared?:boolean};
export type Store={claim(key:string,value:string,ttl:number):Promise<boolean>;get(key:string):Promise<string|null>;put(key:string,value:string,ttl:number):Promise<void>;release(key:string,value:string):Promise<void>;rate(key:string,max:number,ttl:number):Promise<boolean>};
type Lead={id:string;emails:string[];phones?:string[];record:Record<string,any>};
type Note={leadId:string;content:string;isPin:boolean;deleteFlag?:boolean};
export type CRM={find(value:string,channel?:"email"|"phone"):Promise<Lead[]>;detail(id:string):Promise<Lead>;notes(id:string):Promise<Note[]>;create(fields:Fields,note:string,kind:Kind):Promise<string>;add(id:string,note:string,isPin?:boolean):Promise<void>};
export type Result={status:number;body:Record<string,unknown>};
const OWNER="844769665620463";
export const PUBLIC_MARKER="ACE PUBLIC CONSENTED REQUEST — OWNER REVIEW";
const TTL=30*86400, lockTTL=180;
const clean=(x:unknown,n:number)=>typeof x==="string"&&x.length<=n?x.trim().replace(/[\u0000-\u001f\u007f]+/g," "):"";
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const sid=(x:unknown)=>typeof x==="string"&&/^\d{1,30}$/.test(x)?x:typeof x==="number"&&Number.isSafeInteger(x)&&x>0?String(x):"";
const fmt=(d:string,t:string,now:number)=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))return false;
 const ms=Date.parse(d+"T"+t+":00-07:00");return Number.isFinite(ms)&&new Date(ms-7*3600000).toISOString().slice(0,16)===d+"T"+t&&ms>now&&ms<=now+90*86400000;
};
const fail=(status:number,error:string,state:"not_sent"|"unknown"="not_sent"):Result=>({status,body:{ok:false,accepted:false,deliveryState:state,error}});
const h=(secret:string,input:string)=>createHmac("sha256",secret).update(input).digest("base64url");
const equal=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
export function validatePublic(kind:unknown,raw:unknown,now:number):{kind:Kind;fields:Fields}|{error:string}{
 if(!["showing","cma","contact"].includes(String(kind))||!raw||typeof raw!=="object"||Array.isArray(raw))return{error:"Choose a valid request type."};
 const k=kind as Kind,v=raw as Record<string,unknown>;
 const keys=["name","email","phone","contact","representation","listingKey","date","time","address","message","improvements","timeline","details","transcript","cmaPurpose"];
 if(Object.keys(v).some(x=>!keys.includes(x)))return{error:"Unexpected request fields."};
 const bounds:Record<string,number>={name:120,email:254,phone:40,contact:10,representation:20,listingKey:32,date:10,time:5,address:300,message:800,improvements:600,timeline:100,details:600,transcript:16000,cmaPurpose:6};
 for(const [key,x] of Object.entries(v))if(typeof x!=="string"||x.length>bounds[key])return{error:"Review and correct the request details."};
 const name=clean(v.name,120),email=clean(v.email,254).toLowerCase(),contact=v.contact,representation=v.representation;
 if(!name||(!email&&(contact==="email"||k==="cma"))||email&&(!/^[-a-z0-9._+]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||/@(?:[^@]+\.)?(?:example|localhost)\.(?:invalid|test|example|com|net|org)$/i.test(email)||/\.(?:invalid|test|example|localhost)$/i.test(email)||/^(?:nigeltest|ace[-_.]?qa|qa[-_.]?ace)@/i.test(email)))return{error:"Enter your real name and valid contact information. A CMA request requires a deliverable email; test addresses are not accepted."};
 if(contact!=="email"&&contact!=="call"&&contact!=="text")return{error:"Choose your preferred contact method."};
 const phone=clean(v.phone,40),digits=phone.replace(/\D/g,"");
 if(contact!=="email"&&!/^1?[2-9]\d{2}[2-9]\d{6}$/.test(digits))return{error:"Enter a valid phone number or choose email."};
 if(contact!=="email"&&/^1?\d{3}55501\d{2}$/.test(digits))return{error:"Enter your real phone number."};
 if(representation!=="unrepresented"&&representation!=="unsure"&&representation!=="represented")return{error:"Please say whether another agent already represents you."};
 if(representation==="represented"&&k!=="contact")return{error:"Please coordinate this request with your current agent. No request was sent."};
 if(v.cmaPurpose!==undefined&&(k!=="cma"||(v.cmaPurpose!=="buyer"&&v.cmaPurpose!=="seller")))return{error:"Choose a valid market analysis purpose."};
 const fields:Fields={name,email,contact,representation,...(contact==="email"?{}:{phone:digits.length===10?"+1"+digits:"+"+digits})};
 if(k==="showing"){
  const listingKey=clean(v.listingKey,32),date=clean(v.date,10),time=clean(v.time,5);
  if(!/^\d{20,32}$/.test(listingKey)||!fmt(date,time,now))return{error:"Select a property and a real future Arizona date/time within 90 days."};
  Object.assign(fields,{listingKey,date,time});
 }
 if(k==="cma"){
  const address=clean(v.address,300);if(!/^\d{1,8}\s+\S/.test(address))return{error:"Enter the complete property street address, city and state."};
  if(v.cmaPurpose==="buyer"){if(contact!=="email"||!/^\d{1,8}\s+[^,]+,\s*[^,]+,\s*(?:AZ|Arizona)(?:\s+\d{5})?$/i.test(address))return{error:"Review the buyer property street address, city, state and email."};fields.cmaPurpose="buyer";}
  Object.assign(fields,{address,improvements:clean(v.improvements,600),timeline:clean(v.timeline,100),details:clean(v.details,600)});
 }
 fields.message=clean(v.message,800);
 if(typeof v.transcript==='string'&&v.transcript.trim())fields.transcript=sanitizeTranscript(v.transcript);
 return{kind:k,fields};
}
export function reviewTicket(secret:string,kind:Kind,fields:Fields,now:number,session=""){
 const receiptId=randomUUID(),expires=now+30*60000,digest=h(secret,"request-data:"+kind+":"+JSON.stringify(fields));
 const plain=receiptId+"."+expires+"."+digest;
 return {receiptId,reviewTicket:plain+"."+h(secret,"review-v1:"+h(secret,session)+":"+plain)};
}
export function verifyReview(secret:string,kind:Kind,fields:Fields,ticket:unknown,now:number,session=""){
 if(typeof ticket!=="string"||ticket.length>250)return null;
 const [id,expiry,digest,sig,...extra]=ticket.split(".");
 if(extra.length||!uuid(id)||!/^\d{13}$/.test(expiry)||Number(expiry)<=now||Number(expiry)>now+30*60000||!sig||!digest)return null;
 const computed=h(secret,"request-data:"+kind+":"+JSON.stringify(fields));
 return equal(computed,digest)&&equal(h(secret,"review-v1:"+h(secret,session)+":"+id+"."+expiry+"."+digest),sig)?{receiptId:id,digest}:null;
}
function sanitizeTranscript(v:string){return v.replace(/\r\n?/g,"\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g," ").replace(/\b\d{3}[- ]\d{2}[- ]\d{4}\b/g,"[Private identifier omitted]").replace(/\b(?:\d[ -]?){13,19}\b/g,"[Private identifier omitted]").replace(/https?:\/\/\S+/gi,"[Link omitted]").split("\n").map(line=>/\b(?:social security|ssn|password|passcode|pin number|routing number|bank account|credit card number|account number)\b/i.test(line)&&/\d/.test(line)?"[Private account or identifier details omitted]":line).join("\n").trim();}
// Lofty shows newest notes first, regardless of pinning. Lead with the same
// two agent-facing lines in every showing note, preserving exact receipt markers.
function markerOffset(content:string,marker:string,id:string){
 const lines=content.split("\n");
 for(const i of [0,2])if(lines[i]===marker&&lines[i+1]==="Request ID: "+id)return i;
 return -1;
}
function showingPreview(name:string,property:string,date:string,time:string,method:string,contact:string){
 let when=date+" "+time;
 try{when=new Intl.DateTimeFormat("en-US",{timeZone:"America/Phoenix",weekday:"long",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(date+"T"+time+":00-07:00"));}catch{}
 const label=method==="email"?"email":method==="text"?"text message":"phone call";
 return name+" wants to see "+property+" on "+when+" Arizona time.\nContact by "+label+": "+contact;
}
function showingPreviewFromNote(content:string){
 const lines=content.split("\n"),field=(key:string)=>lines.find(l=>l.startsWith(key+": "))?.slice(key.length+2)||"";
 const name=field("Name"),property=field("Property"),method=field("Preferred contact"),dateTime=field("Preferred Arizona date/time").match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/),contact=method==="email"?field("Email"):field("Phone");
 return name&&property&&dateTime&&contact&&["email","call","text"].includes(method)?showingPreview(name,property,dateTime[1],dateTime[2],method,contact):"";
}
function followupKeyAnswers(transcript:string){
 const lines=transcript.split("\n"),out:string[]=[];
 const questions=[["Lender/preapproval",/^(?:ACE:).*?(?:spoken with a lender|are you already pre-qualified|have you been pre-approved).*?\?/i],["Buyer-broker familiarity",/^ACE:.*buyer-broker agreement with you\. Are you familiar with that\?/i]] as const;
 for(const [label,pattern] of questions)for(let i=0;i<lines.length-1;i++){
  if(!pattern.test(lines[i])||!/^You: /i.test(lines[i+1]))continue;
  const answer=lines[i+1].slice(5).trim();
  if(answer.length<=140&&!/\d|(?:password|social security|credit card|bank account|income|salary)/i.test(answer))out.push(label+": "+answer);
  break;
 }
 return out.length?out.join("\n")+"\n":"";
}
const CONVERSATION_MARKER="ACE PUBLIC CONSENTED CONVERSATION — OWNER REVIEW";
function conversationNotes(f:Fields,id:string,preview=""){
 if(!f.transcript)return [];
 const parts:string[]=[];
 // Keep each note below the service limit. Split at whitespace when possible
 // without dropping any reviewed text. A long turn may span multiple notes.
 let left=f.transcript;while(left){let n=Math.min(left.length,Math.min(3400,3700-preview.length));if(n<left.length){const breakAt=left.lastIndexOf("\n",n);if(breakAt>n/2)n=breakAt+1;}parts.push(left.slice(0,n).trimEnd());left=left.slice(n);}
 return parts.map((part,i)=>[...(preview?[preview]:[]),CONVERSATION_MARKER,"Request ID: "+id,"Part: "+(i+1)+" of "+parts.length,"Visible conversation shared with request by visitor consent:",part].join("\n"));
}
const FOLLOWUP_MARKER="ACE PUBLIC CONSENTED SHOWING FOLLOW-UP — OWNER REVIEW";
export function followupTicket(secret:string,id:string,session:string,now:number){const plain=id+"."+(now+30*60000);return plain+"."+h(secret,"showing-followup:"+h(secret,session)+":"+plain);}
function verifyFollowup(secret:string,ticket:unknown,session:string,now:number){if(typeof ticket!=="string"||ticket.length>160)return null;const [id,exp,sig,...extra]=ticket.split(".");if(extra.length||!uuid(id)||!/^\d{13}$/.test(exp)||Number(exp)<=now||Number(exp)>now+30*60000||!sig)return null;return equal(h(secret,"showing-followup:"+h(secret,session)+":"+id+"."+exp),sig)?id:null;}
export async function deliverShowingFollowup(args:{secret:string;ticket:unknown;session:string;now:number;transcript:unknown;store:Store;crm:CRM}):Promise<Result>{
 const {secret,ticket,session,now,transcript,store,crm}=args,id=verifyFollowup(secret,ticket,session,now);
 if(!id||typeof transcript!=="string"||!transcript.trim()||transcript.length>3400)return fail(400,"Follow-up not sent.");
 const baseContent=[FOLLOWUP_MARKER,"Request ID: "+id,"Showing-related follow-up conversation shared by visitor consent:",sanitizeTranscript(transcript)].join("\n"),key="ace:req:followup:"+id,digest=h(secret,baseContent),value=(state:string)=>JSON.stringify({digest,state});
 let claimed=false,mutation=false;
 try{
  const raw=await store.get("ace:req:"+id),saved:RecordState|null=raw?JSON.parse(raw):null;
  if(saved?.state!=="accepted"||saved.kind!=="showing"||saved.conversationShared!==true||!saved.leadId||!sid(saved.leadId))return fail(403,"Follow-up not authorized.");
  const leadId=saved.leadId,prefix=PUBLIC_MARKER+"\nRequest ID: "+id+"\n";
  const notes=await crm.notes(leadId);
  const original=notes.filter(n=>n.leadId===leadId&&n.isPin&&!n.deleteFlag&&markerOffset(n.content,PUBLIC_MARKER,id)>=0&&n.content.includes("Request type: showing")&&(n.content.includes("Conversation: Visitor chose to include reviewed visible conversation")||n.content.includes("Conversation: Full reviewed transcript saved separately by visitor consent.")));
  if(original.length!==1)return fail(403,"Original request could not be verified.");
  const preview=showingPreviewFromNote(original[0].content);
  const lender=followupKeyAnswers(sanitizeTranscript(transcript));
  const content=(preview?preview+"\n":"")+baseContent.replace("Showing-related follow-up conversation shared by visitor consent:",lender+"Showing-related follow-up conversation shared by visitor consent:");
  if(content.length>4000)return fail(400,"Follow-up too long; existing showing request unchanged.");
  claimed=await store.claim(key,value("pending"),TTL);
  if(!claimed){const prev=await store.get(key);return prev===value("accepted")?{status:200,body:{ok:true,accepted:true,deduplicated:true}}:fail(409,"Follow-up status could not be reconciled. Do not send another copy.","unknown");}
  const notePrefix=FOLLOWUP_MARKER+"\nRequest ID: "+id+"\n",match=(all:Note[])=>all.filter(n=>n.leadId===leadId&&!n.deleteFlag&&markerOffset(n.content,FOLLOWUP_MARKER,id)>=0);
  const before=match(notes);if(before.length>1||before.length===1&&before[0].content!==content)throw Error("conflicting follow-up");
  if(!before.length){mutation=true;try{await crm.add(leadId,content,false);}catch{}let verified=false;for(const delay of [0,250,750,1500,2500,4000]){if(delay)await new Promise(r=>setTimeout(r,delay));try{const after=match(await crm.notes(leadId));if(after.length===1&&after[0].content===content){verified=true;break;}if(after.length)break;}catch{}}if(!verified)throw Error("follow-up not verified");}
  await store.put(key,value("accepted"),TTL);return {status:200,body:{ok:true,accepted:true,deduplicated:false}};
 }catch{if(claimed)try{await store.put(key,value(mutation?"unknown":"not_sent"),TTL)}catch{}return fail(502,"The showing request is already recorded, but the follow-up note could not be confirmed.","unknown");}
}
function noteText(kind:Kind,f:Fields,id:string,p?:Property){
 const preview=kind==="showing"&&p?showingPreview(f.name,(p.address||"Address not displayed")+", "+p.city+", AZ",f.date!,f.time!,f.contact,f.contact==="email"?f.email:f.phone||""):"";
 const lines=[...(preview?[preview]:[]),PUBLIC_MARKER,"Request ID: "+id,"","Request type: "+kind];
 if(kind==="showing"&&p)lines.push("Property: "+(p.address||"Address not displayed")+", "+p.city+", AZ",...(p.listingNumber?["MLS number: "+p.listingNumber]:[]),"Preferred Arizona date/time: "+f.date+" "+f.time+" (Phoenix MST UTC−07)","Status: Requested, not booked or confirmed. Verify availability, representation and written agreement before touring.");
 if(kind==="cma"){
  lines.push("Property: "+f.address,...(f.cmaPurpose==="buyer"?["CMA purpose: Buyer — review asking price against comparable sales; not a seller/listing inquiry."]:["Seller timeline: "+(f.timeline||"Not provided")]),"Property details: "+(f.details||"Not provided"));
  // Older clients send the same property facts inside their notes as well.
  // Remove only that exact duplicate, never any customer-provided upgrades.
  let improvements=f.improvements||"";
  const duplicate=f.details?"Self-reported home details: "+f.details:"";
  if(duplicate&&improvements.startsWith(duplicate))improvements=improvements.slice(duplicate.length).trimStart();
  const duplicateSystemText=improvements.match(/^(.*?)Self-reported roof \/ AC: (.*?) Improvements: (.*)$/);
  if(duplicateSystemText&&duplicateSystemText[2].trim()===duplicateSystemText[3].trim()){
   improvements=(duplicateSystemText[1].trim()?duplicateSystemText[1].trim()+"; ":"")+duplicateSystemText[2].trim();
  }
  if(improvements)lines.push("Improvements / system ages: "+improvements);
  lines.push("Status: Agent-reviewed CMA requested. No report or email is confirmed; no appraisal.");
 }
 if(kind==="contact")lines.push("Status: Agent contact requested; follow up using the chosen method.");
 lines.push("","CONTACT","Name: "+f.name,"Preferred contact: "+f.contact,...(f.email?["Email: "+f.email]:[]),...(f.phone?["Phone: "+f.phone]:[]),"Representation: "+f.representation);
 if(f.message)lines.push("Visitor note: "+f.message);
 lines.push("","CONSENT","Explicit consent: Contact only about this request using the selected channel; no unrelated marketing. Existing opt-out or do-not-contact flags take precedence. If represented, coordinate with existing agent.");
 if(f.transcript)lines.push("Conversation: Full reviewed transcript saved separately by visitor consent.");
 return lines.join("\n").slice(0,4000);
}
const normalizedPhone=(s:string)=>s.replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"");
function sameLead(l:Lead,f:Fields,id?:string){return !!l&&!!sid(l.id)&&(!id||l.id===id)&&(f.email?Array.isArray(l.emails)&&l.emails.some(x=>typeof x==="string"&&x.toLowerCase()===f.email):!!f.phone&&Array.isArray(l.phones)&&l.phones.some(x=>typeof x==="string"&&normalizedPhone(x)===normalizedPhone(f.phone!)));}

function notesState(ns:Note[],leadId:string,id:string,content:string){
 const convOffset=markerOffset(content,CONVERSATION_MARKER,id),shouldPin=convOffset<0;
 const part=convOffset>=0?content.split("\n")[convOffset+2]:null,marker=shouldPin?PUBLIC_MARKER:CONVERSATION_MARKER;
 const matches=ns.filter(n=>{const off=markerOffset(n.content,marker,id);return n.leadId===leadId&&!n.deleteFlag&&off>=0&&(shouldPin||n.content.split("\n")[off+2]===part);});
 return matches.length===0?"missing":matches.length===1&&matches[0].content===content&&matches[0].isPin===shouldPin?"exact":"conflict";
}
function receipt(kind:Kind,id:string,deduplicated:boolean,contactRestricted:boolean):Result{return{status:200,body:{ok:true,accepted:true,kind,receiptId:id,deduplicated,contactRestricted,appointmentConfirmed:false,emailSent:false}};}
const isBlocked=(v:unknown)=>v===true||v===1||v==='true'||v==='1';
function contactRestricted(record:Record<string,any>,channel:Fields['contact']){const field=channel==='email'?'cannotEmail':channel==='call'?'cannotCall':'cannotText';return isBlocked(record[field])||isBlocked(record.doNotContact)||isBlocked(record.dnc)||isBlocked(record.cannotContact); }
export async function deliverPublic(args:{kind:Kind;fields:Fields;receiptId:string;digest:string;secret:string;store:Store;crm:CRM;property?:Property}):Promise<Result>{
 const {kind,fields:f,receiptId:id,digest,secret,store,crm,property}=args;
 if(kind==="showing"&&(!property||property.key!==f.listingKey||!clean(property.city,90)))return fail(400,"The selected property could not be verified.");
 const reqKey="ace:req:"+id,contactLocks=[...(f.email?["ace:email-lock:"+h(secret,"email:"+f.email)]:[]),...(f.phone?["ace:email-lock:"+h(secret,"phone:"+f.phone)]:[])].sort(),equivKey="ace:equiv:"+h(secret,'equiv:'+kind+':'+JSON.stringify({...f,transcript:undefined})),token=randomUUID();
 const rec=(state:RecordState["state"],leadId?:string,restricted?:boolean,failurePhase?:string)=>JSON.stringify({state,digest,kind,receiptId:id,...(leadId?{leadId}:{}),...(state==="accepted"?{acceptedAt:new Date().toISOString(),contactRestricted:restricted===true,conversationShared:!!f.transcript}:{}),...(failurePhase?{failurePhase}:{} )});
 let mutation=false,claimed=false,equivClaimed=false;let phase='store',verifiedLeadId='';const locked:string[]=[];
 try{
  claimed=await store.claim(reqKey,rec("pending"),TTL);
  if(!claimed){
   const raw=await store.get(reqKey);if(!raw)return fail(503,"Request status is unavailable. Do not send again.","unknown");
   const saved=JSON.parse(raw) as RecordState;
   if(saved.digest!==digest||saved.kind!==kind)return fail(409,"This reference belongs to different request details.");
   if(saved.state==="accepted")return receipt(kind,id,true,saved.contactRestricted!==false);
   return fail(saved.state==="not_sent"?409:202,saved.state==="not_sent"?"This request was not sent. Review a fresh request if you still want to submit.":"Delivery could not yet be confirmed. Please do not submit another request.",saved.state==="not_sent"?"not_sent":"unknown");
  }
  for(const lock of contactLocks){if(!await store.claim(lock,token,lockTTL)){await store.put(reqKey,rec("not_sent"),TTL);return fail(409,"Another request is being processed. Please review again in a moment.");}locked.push(lock);}
  equivClaimed=await store.claim(equivKey,token,600);
  if(!equivClaimed){await store.put(reqKey,rec("not_sent"),TTL);return fail(409,"A matching request has already been processed or is pending. Please do not send another copy.");}
  const channel=f.email?"email":"phone",identity=f.email||f.phone!;
  phase='lookup';const found=await crm.find(identity,channel);
  if(!Array.isArray(found)||found.length>1){await store.put(reqKey,rec('not_sent',undefined,undefined,'ambiguous_contact'),TTL);return fail(409,'We couldn’t uniquely match your contact details. Nothing was sent. Please contact ADT Realty directly or use another contact method.');}
  if(f.email&&f.phone){
   const byPhone=await crm.find(f.phone,"phone");
   if(!Array.isArray(byPhone)||byPhone.length>1||byPhone.length===1&&(found.length!==1||found[0].id!==byPhone[0].id))throw Error("Conflicting contact identity");
  }
  const note=noteText(kind,f,id,property);
  let leadId="";
  if(found.length===1){if(!sameLead(found[0],f))throw Error("Identity mismatch");leadId=found[0].id;}
  else{
   mutation=true;
   // Create once, then reconcile using the exact normalized identity. A
   // new CRM record may take several seconds to appear in search. Never
   // retry the create mutation; only bounded read-only recovery.
   phase='create';try{await crm.create(f,note,kind);}catch{}
   // The create response may contain a leadUserId, an acknowledgement id,
   // or a record whose detail endpoint is not indexed yet. Reconcile by the
   // exact contact identity even when the POST returned a plausible number.
   // This is read-only recovery: never issue a second create mutation.
   phase='reconcile_created_identity';
   for(const delay of [0,500,1500,3000]){
    if(delay)await new Promise(r=>setTimeout(r,delay));
    const recovered=await crm.find(identity,channel);
    if(!Array.isArray(recovered)||recovered.length>1)throw Error('Ambiguous recovery');
    if(recovered.length===1){if(!sameLead(recovered[0],f))throw Error('Identity mismatch');leadId=recovered[0].id;break;}
   }
   if(!leadId)throw Error('Unknown create');
  }
  phase='detail';let actual:Lead|undefined;
  for(const delay of [0,500,1500,3000]){
   if(delay)await new Promise(r=>setTimeout(r,delay));
   let candidate:Lead|undefined;try{candidate=await crm.detail(leadId);}catch{}
   if(!candidate)continue;
   if(!sameLead(candidate,f,leadId))throw Error("Identity mismatch");
   if(found.length===0&&(sid(candidate.record.ownershipId)!==OWNER||sid(candidate.record.assignedUserId)!==OWNER))continue;
   actual=candidate;break;
  }
  if(!actual)throw Error("Identity or new owner not independently verified");
  verifiedLeadId=leadId;phase='note_read';
  // Existing assignment, phone, subscriptions, and permissions are untouched.
  for(const content of [note,...conversationNotes(f,id,kind==="showing"?showingPreviewFromNote(note):"")]){
   phase='note_read';const before=notesState(await crm.notes(leadId),leadId,id,content);
   if(before==='conflict')throw Error('Conflicting receipt');
   if(before!=='exact'){
    phase='note_write';mutation=true;try{await crm.add(leadId,content,markerOffset(content,CONVERSATION_MARKER,id)<0);}catch{}
    let verified=false;
    for(const delay of [0,250,750,1500,2500,4000]){if(delay)await new Promise(r=>setTimeout(r,delay));try{const current=notesState(await crm.notes(leadId),leadId,id,content);if(current==='exact'){verified=true;break;}if(current==='conflict')break;}catch{}}
    if(!verified)throw Error('Note not verified');
   }
  }
  const restricted=contactRestricted(actual.record,f.contact);phase='receipt_store';
  await store.put(reqKey,rec("accepted",leadId,restricted),TTL);
  return receipt(kind,id,false,restricted);
 }catch{
  if(claimed)try{await store.put(reqKey,rec(mutation?"unknown":"not_sent",verifiedLeadId||undefined,undefined,phase),TTL);}catch{}
  return fail(mutation||!claimed?502:503,mutation||!claimed?"The request could not be confirmed. Please do not submit it again; contact ADT if needed.":"Request service unavailable. Nothing was sent.",mutation||!claimed?"unknown":"not_sent");
 }finally{if(equivClaimed&&!mutation)try{await store.release(equivKey,token);}catch{}for(const lock of locked)try{await store.release(lock,token);}catch{}}
}
function leadTypesForRequest(kind:Kind,f:Fields){
 if(kind==="cma")return f.cmaPurpose==="buyer"?[2]:[1]; // Buyer price review or seller CMA
 if(kind==="showing")return [2]; // Buyer
 const topic=(f.message||"").trim();
 if(/^Buying and selling(?:\b|$)/i.test(topic))return [1,2];
 if(/^Buying a home(?:\b|$)/i.test(topic))return [2];
 if(/^Selling a home(?:\b|$)/i.test(topic))return [1];
 return [-1]; // Truly general, or intent not independently established.
}
function boundedResponse(raw:string){if(raw.length>262144)throw Error("Response too large");return raw?JSON.parse(raw):{};}
export function loftyPublic(key:string,fetcher:typeof fetch=fetch):CRM{
 async function call(path:string,init:RequestInit={}){
  const r=await fetcher("https://api.lofty.com"+path,{...init,headers:{Authorization:"token "+key,...(init.body?{"Content-Type":"application/json"}:{})},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("CRM unavailable");
  const data=boundedResponse(await r.text());if(data?.success===false||data?.error||data?.code!==undefined&&![0,"0",200,"200"].includes(data.code)||data?.errorCode!==undefined&&![0,"0",200,"200"].includes(data.errorCode)||data?.status?.code!==undefined&&![0,"0",200,"200"].includes(data.status.code))throw Error("CRM failure");
  return data;
 }
 const lead=(v:any):Lead=>{const id=sid(v?.leadId??v?.id);if(!id||!Array.isArray(v?.emails??[])||!(v.emails??[]).every((x:unknown)=>typeof x==="string")||!Array.isArray(v?.phones??[])||!(v.phones??[]).every((x:unknown)=>typeof x==="string"))throw Error("CRM identity unverified");return{id,emails:v.emails??[],phones:v.phones??[],record:v};};
 return{
  async find(value,channel="email"){const queryValue=channel==='phone'?normalizedPhone(value):value.trim().toLowerCase();if(channel==='phone'&&!/^[2-9]\d{2}[2-9]\d{6}$/.test(queryValue))throw Error('Invalid phone lookup');const r=await call("/v1.0/leads?"+channel+"="+encodeURIComponent(queryValue)+"&preciseSearchFlag=true&limit=2");
   const candidates=[r?.leads,r?.data?.leads,r?.data,r?.results,r?.list].filter(Array.isArray);
   if(candidates.length!==1||r?.hasMore===true||r?.data?.hasMore===true||Number(r?._metadata?.total??r?.data?._metadata?.total??r?.total??r?.data?.total??candidates[0].length)>candidates[0].length)throw Error("Ambiguous lookup");
   return candidates[0].map(lead);
  },
  async detail(id){const r=await call("/v1.0/leads/"+encodeURIComponent(id));return lead(r?.lead??r?.data?.lead??r?.data??r);},
  async notes(id){const r=await call("/v1.0/notes?leadId="+encodeURIComponent(id)),n=r?.notes??r?.data?.notes;
   if(!Array.isArray(n)||r?.hasMore===true||r?.data?.hasMore===true||Number(r?.total??r?.data?.total??n.length)>n.length)throw Error("Unverified notes");
   return n.filter(x=>sid(x?.leadId)===id&&typeof x?.content==="string"&&typeof x?.isPin==="boolean").map(x=>({leadId:id,content:x.content,isPin:x.isPin,deleteFlag:x.deleteFlag===true}));
  },
  async create(f,_note,kind){const [firstName,...rest]=f.name.split(/\s+/);
   const r=await call("/v1.0/leads",{method:"POST",body:JSON.stringify({firstName,lastName:rest.join(" "),emails:f.email?[f.email]:[],phones:f.phone?[normalizedPhone(f.phone)]:[],source:"Website",tagsAdd:["AceAI","adtrealtyaz.com/ask-ace"],leadTypes:leadTypesForRequest(kind,f),assignedUserId:Number(OWNER),ownershipId:Number(OWNER),ownershipScope:"PERSONAL",welcomeEmail:false,leadAlert:true,defaultInquiryParam:false,unsubscription:true,cannotEmail:f.contact!=="email",cannotCall:f.contact!=="call",cannotText:f.contact!=="text"})});
   return sid(r?.leadId)||sid(r?.data?.leadId)||sid(r?.lead?.leadId)||sid(r?.data?.lead?.leadId)||sid(r?.id)||sid(r?.data?.id)||sid(r?.lead?.id)||sid(r?.data)||sid(r);
  },
  async add(id,content,isPin=true){await call("/v1.0/notes",{method:"POST",body:JSON.stringify({leadId:Number.isSafeInteger(Number(id))?Number(id):id,content,isPin})});}
 };
}
export function abuseKey(secret:string,client:string,action:string,now:number){return "ace:rate:"+action+":"+Math.floor(now/3600000)+":"+h(secret,client.slice(0,160));}

// Dedicated authenticated edge bridge; DB RPC remains service-role-only.
// Only UUIDs, keyed digests, state, locks, and rate counters reach this store.
export function supabaseStore(url:string,key:string,fetcher:typeof fetch=fetch):Store{
 const u=new URL(url);if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash||!u.hostname.endsWith(".supabase.co")||!/^[a-f0-9]{64}$/.test(key))throw Error("Invalid durable store");
 async function run(action:string,p_key:string,p_value="",p_ttl=60,p_max=1){
  const headers:Record<string,string>={"X-Ace-Store-Key":key,"Content-Type":"application/json"};
  const r=await fetcher(u.origin+"/functions/v1/ace-request-store",{method:"POST",headers,body:JSON.stringify({p_action:action,p_key,p_value,p_ttl,p_max}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("Store unavailable");return boundedResponse(await r.text());
 }
 return{
  async claim(k,v,ttl){return await run("claim",k,v,ttl)===true},
  async get(k){const r=await run("get",k);return typeof r==="string"?r:null},
  async put(k,v,ttl){if(await run("put",k,v,ttl)!==true)throw Error("Store write failed")},
  async release(k,v){await run("release",k,v)},
  async rate(k,max,ttl){return await run("rate",k,"",ttl,max)===true}
 };
}
