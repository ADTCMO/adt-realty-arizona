import {createHash} from "node:crypto";
import {type NextRequest} from "next/server";
import {getSparkIdxDetail} from "../../../lib/spark-idx";
import {authorizedAceCookie,BROKER_ORIGIN,PRIVATE_ACE_COOKIE,issueShowingTicket,verifyShowingTicket,type PrivateEnv} from "../../../lib/idx-showing-auth";
import {arizonaToday,deliverShowing,reconcileShowing,propertyLabel,isListingKey,validateShowing,QA_EMAIL,QA_LEAD_ID,SHOWING_STATUS,type Property,type ShowingRequest} from "../../../lib/idx-showing-core";
import {showingBackUrl} from "../../../lib/idx-showing-return";
import {existingQaLofty} from "../../../lib/idx-showing-lofty";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const PATH="/ask-ace/showing";
const script='(()=>{const f=document.getElementById("showingForm");if(!f)return;let pressed=false;f.addEventListener("submit",e=>{if(pressed){e.preventDefault();return;}pressed=true;const b=f.querySelector("button[type=submit]");b.disabled=true;b.textContent="Checking request…";});const c=f.querySelector("[name=contact]"),p=f.querySelector("[name=phone]"),r=f.querySelector("[name=representation]"),hint=document.getElementById("representedHint");const update=()=>{p.required=c.value==="call"||c.value==="text";hint.hidden=r.value!=="represented";};c.addEventListener("change",update);r.addEventListener("change",update);update();})();';
const hash=createHash("sha256").update(script).digest("base64");
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-"+hash+"'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'"};
const css='*{box-sizing:border-box}body{font-family:Arial,sans-serif;background:#f3f6fa;color:#14233c;margin:0;padding:16px}main{max-width:680px;margin:0 auto;background:white;border:1px solid #dce3ee;border-radius:14px;padding:22px}h1{font-size:25px;margin:9px 0 12px}.sub{font-size:15px;line-height:1.5;color:#516177}.qa{background:#e7f0ff;color:#183b78;padding:10px;border-radius:7px;font-size:13px}form{display:grid;gap:14px;margin-top:18px}.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}label{display:block;font-size:14px;font-weight:bold}input:not([type=checkbox]),select,textarea{width:100%;padding:11px;border:1px solid #bbc6d7;border-radius:7px;background:white;font-size:16px;margin-top:6px}input[type=checkbox]{width:20px;height:20px;flex:none}textarea{min-height:78px;font:inherit;resize:vertical}.consent{display:flex;gap:10px;align-items:flex-start;font-weight:400;line-height:1.5}.note{background:#eef2f7;color:#40516b;padding:12px;border-radius:7px;font-size:13px;line-height:1.6}.error{background:#fff0ef;color:#84241d;padding:12px;line-height:1.5}.status{display:inline-block;padding:6px 10px;border-radius:20px;color:#183b78;background:#e7f0ff;font-size:13px;font-weight:700}button{background:#b00101;color:white;border:none;border-radius:8px;padding:14px;font-weight:700;font-size:15px;width:100%;cursor:pointer}button:disabled{opacity:.65}a{color:#011a59}.foot{font-size:13px;color:#516177;line-height:1.5}.trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}.facts{line-height:1.6}@media(max-width:480px){body{padding:8px}main{padding:16px}.row{grid-template-columns:1fr}}';
const esc=(v:unknown)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
function page(body:string,status=200){return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>ADT Realty Arizona — private showing request</title><style>'+css+'</style></head><body><main>'+body+'</main><script>'+script+'</script></body></html>',{status,headers});}
function auth(req:NextRequest){const cookie=req.cookies.get(PRIVATE_ACE_COOKIE)?.value||"";return authorizedAceCookie(cookie,req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now())?cookie:"";}
function back(key:string,returnTo?:unknown){return showingBackUrl(key,returnTo);}
function errorPage(text:string,key="",status=400,returnTo?:unknown){return page('<h1>Showing request</h1><p class="error">'+esc(text)+'</p><p><a href="'+esc(isListingKey(key)?back(key,returnTo):"/ask-ace")+'">Return to private ACE</a></p>',status);}
function formPage(p:Property,cookie:string,existing?:Record<string,unknown>,error?:string,status=200,returnTo?:unknown){
 const key=p.listingKey, label=propertyLabel(p), ticket=issueShowingTicket(cookie,key,process.env.IDX_PREVIEW_PASSWORD!,Date.now());
 // Never repopulate authentication input or an unknown request's sensitive data.
 const v=(field:string,max=500)=>typeof existing?.[field]==="string"?esc(String(existing[field]).slice(0,max)):"";
 const selected=(field:string,option:string)=>existing?.[field]===option?" selected":"";
 const delivery=process.env.IDX_SHOWING_QA_DELIVERY==="1";
 return page('<p><a href="'+esc(back(key,returnTo))+'">‹ Back to property</a></p><span class="status">Showing request only</span><h1>Request a showing</h1><p class="sub">'+esc(label)+'</p><p class="qa">'+(delivery?"Private QA. The reserved do-not-contact test record may receive a note for the owner to review. Nothing will be confirmed or sent to the test visitor.":"Private QA preview. Nothing will be written to Lofty or emailed. Use fictional test details only.")+'</p>'+
 (error?'<p class="error">'+esc(error)+'</p>':'')+
 '<form id="showingForm" method="post" action="'+PATH+'"><input type="hidden" name="ticket" value="'+esc(ticket)+'"><input type="hidden" name="listing" value="'+esc(key)+'"><input type="hidden" name="returnTo" value="'+esc(back(key,returnTo))+'">'+
 '<label>Your preferred date<input type="date" name="date" min="'+arizonaToday(Date.now())+'" max="'+arizonaToday(Date.now()+90*86400000)+'" value="'+v("date",10)+'" required></label>'+
 '<label>Preferred time (Arizona time, Phoenix)<input type="time" name="time" value="'+v("time",5)+'" required></label>'+
 '<label>Name<input name="name" autocomplete="off" maxlength="120" placeholder="ACE Buyer Test" value="'+v("name",120)+'" required></label>'+
 '<label>Test email<input name="email" type="email" maxlength="254" readonly value="'+QA_EMAIL+'" required></label>'+
 '<label>How should the agent contact you?<select name="contact" required><option value="email"'+selected("contact","email")+'>Email</option><option value="call"'+selected("contact","call")+'>Phone call</option><option value="text"'+selected("contact","text")+'>Text message</option></select></label>'+
 '<label>Fictional test phone (only for call/text)<input name="phone" type="tel" autocomplete="off" maxlength="40" placeholder="202-555-0100" value="'+v("phone",40)+'"></label>'+
 '<label>Are you already working with another real estate agent?<select name="representation" required><option value="">Choose an answer</option><option value="unrepresented"'+selected("representation","unrepresented")+'>No</option><option value="unsure"'+selected("representation","unsure")+'>Not sure</option><option value="represented"'+selected("representation","represented")+'>Yes</option></select></label><p id="representedHint" class="note" hidden>If you already have an agent, please contact them to arrange the showing. We will not solicit you or send this request.</p>'+
 '<label>Anything else? (optional)<textarea name="message" maxlength="500">'+v("message")+'</textarea></label>'+
 '<p class="note">The preferred date and time are a request, not an appointment. An agent must verify the listing, representation, availability and any required written buyer agreement before an agent-conducted tour. Agreement terms and compensation are negotiable. You are not signing an agreement here.</p>'+
 '<label class="consent"><input name="consent" type="checkbox" value="yes" required><span>I authorize contact only about this requested showing using my chosen method. No general marketing consent. This is a private QA test, not an actual consumer inquiry.</span></label>'+
 '<label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label><button type="submit">'+(delivery?"Send test showing request":"Preview test showing request")+'</button></form><p class="foot">Information without obligation. No showing is booked or confirmed by this form.</p>',status);
}
const project=(detail:NonNullable<Awaited<ReturnType<typeof getSparkIdxDetail>>>):Property=>({listingKey:detail.card.key,city:detail.card.city,address:detail.card.address,listingNumber:detail.card.listingNumber});
export async function GET(req:NextRequest){
 const cookie=auth(req);
 if(!cookie)return errorPage("Private ACE access required. Open the private ACE test before requesting a showing.","",404);
 const key=req.nextUrl.searchParams.get("listing");
 if(req.nextUrl.searchParams.getAll("listing").length!==1||!isListingKey(key))return errorPage("Select a real property in the private ACE search first.","",400);
 const detail=await getSparkIdxDetail(key,req.headers.get("host")||"");
 if(!detail||detail.card.key!==key)return errorPage("This property is no longer available to display. Return to your search.",key,404,req.nextUrl.searchParams.get("returnTo"));
 return formPage(project(detail),cookie,undefined,undefined,200,req.nextUrl.searchParams.get("returnTo"));
}
function receivedPage(r:ShowingRequest,mode:"preview"|"recorded",repeated=false,returnTo?:unknown){
 return page('<span class="status">'+esc(mode==="preview"?"Preview only":SHOWING_STATUS)+'</span><h1>'+(mode==="preview"?"Showing-request preview":"Test showing request recorded")+'</h1>'+
 '<div class="facts"><p><strong>Property:</strong> '+esc(propertyLabel(r.property))+'</p><p><strong>Preferred Arizona date / time:</strong> '+esc(r.date+" "+r.time+" (Phoenix, UTC−07)")+'</p><p><strong>Preferred contact:</strong> '+esc(r.contact)+'</p><p><strong>Request reference:</strong> '+esc(r.requestId)+'</p></div>'+
 '<p class="note">'+(mode==="preview"?"Preview only. No Lofty note, email, appointment, or customer contact was made.":"The private QA note was verified in Lofty."+ (repeated?" This was an existing request, not a new note.":"") +" The owner may review this request. Email alert delivery is separate and has not been confirmed here. No appointment is scheduled or confirmed. Do not contact the test visitor.")+'</p><p><a href="'+esc(back(r.property.listingKey,returnTo))+'">Return to the property</a> · <a href="/ask-ace" target="_top">Private ACE search</a></p>');
}
export async function POST(req:NextRequest){
 const cookie=auth(req);
 if(!cookie||req.headers.get("origin")!==BROKER_ORIGIN)return errorPage("Private ACE authorization required.","",404);
 const len=req.headers.get("content-length");if(len&&(!/^\d+$/.test(len)||Number(len)>8192))return errorPage("Request too large.","",413);
 if(!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return errorPage("Use the private showing request form.","",415);
 // Bound the actual request body as well as Content-Length.
 const reader=req.body?.getReader();if(!reader)return errorPage("Invalid request.","",400);let size=0;const parts:Uint8Array[]=[];
 try{while(true){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>8192){await reader.cancel();return errorPage("Request too large.","",413);}parts.push(next.value)}}finally{reader.releaseLock()}
 const body=new Uint8Array(size);let off=0;for(const b of parts){body.set(b,off);off+=b.length;}
 const params=new URLSearchParams(new TextDecoder().decode(body));
 const allowed=new Set(["ticket","listing","date","time","name","email","contact","phone","representation","message","consent","website","mode","returnTo"]);
 for(const k of params.keys())if(!allowed.has(k)||params.getAll(k).length!==1)return errorPage("Invalid request fields.","",400);
 if(params.get("website"))return errorPage("Invalid request.","",400);
 const returnTo=params.get("returnTo");const key=params.get("listing");if(!isListingKey(key))return errorPage("Invalid property.","",400);
 const requestId=verifyShowingTicket(params.get("ticket"),cookie,process.env.IDX_PREVIEW_PASSWORD!,key,Date.now());
 if(!requestId)return errorPage("The private request expired or changed. Open the property again.",key,400,returnTo);
 const detail=await getSparkIdxDetail(key,req.headers.get("host")||"");if(!detail||detail.card.key!==key)return errorPage("This property is no longer available to display.",key,404,returnTo);
 const property=project(detail), input:Record<string,unknown>={...Object.fromEntries(params),requestId,consent:params.get("consent")==="yes"};delete input.returnTo;
 const validated=validateShowing(input,property,Date.now());
 // Represented buyers get a clear redirect rather than a form immediately resending.
 if(!validated.ok){if(input.representation==="represented")return errorPage(validated.error,key,400,returnTo);return formPage(property,cookie,input,validated.error,400,returnTo);}
 if(process.env.IDX_SHOWING_QA_DELIVERY!=="1")return receivedPage(validated.request,"preview",false,returnTo);
 const crmKey=process.env.LOFTY_API_KEY?.trim();if(!crmKey)return errorPage("Private QA delivery has not been configured. No note was sent.",key,503,returnTo);
 const crm=existingQaLofty(crmKey);const reconcile=params.get("mode")==="reconcile";
 if(params.has("mode")&&!reconcile)return errorPage("Invalid private request mode.",key,400,returnTo);
 const result=reconcile?await reconcileShowing(validated.request,crm):await deliverShowing(validated.request,crm,{fixedLeadId:QA_LEAD_ID});
 if(!result.ok&&result.state==="unknown"){
  const fields=Array.from(params.entries()).filter(([k])=>k!=="mode"&&k!=="website").map(([k,v])=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">').join("");
  return page('<span class="status">Verification pending</span><h1>Showing request status</h1><p class="note">The request may have been recorded, but we are still checking. Do not submit another request. No showing has been confirmed.</p><form method="post" action="'+PATH+'">'+fields+'<input type="hidden" name="mode" value="reconcile"><button type="submit">Check request status</button></form><p><a href="'+esc(back(key,returnTo))+'">Return to property</a></p>',202);
 }
 if(!result.ok)return errorPage(result.message,key,result.state==="not_sent"?503:409,returnTo);
 return receivedPage(validated.request,"recorded",result.state==="already_recorded",returnTo);
}
