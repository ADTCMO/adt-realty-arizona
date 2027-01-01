// Privacy-preserving, consented aggregate counts. This does not record people,
// addresses, search criteria, conversations, contact details or lead conversions.
import {abuseKey} from "./ace-public-request";
import type {Store} from "./ace-public-request";
const paths=new Set(["/","/ask-ace","/hero","/join","/leaders","/east-valley","/west-valley","/phoenix","/moving-to-arizona","/chandler","/gilbert","/mesa","/tempe","/scottsdale","/queen-creek","/san-tan-valley","/home","/homes","/other"]);
const events=new Set(["page_view","ace_started","search_started","search_results_viewed","property_viewed","gallery_used","faq_opened","estimate_started","request_reviewed","contact_link_clicked","navigation_cta","engaged_visit"]);
const sources=new Set(["direct","google","youtube","facebook","instagram","meta","adt","newsletter","organic"]);
const campaigns=new Set(["none","ask-ace-launch","aceai-launch","ask_ace_launch","aceai_launch","join_adt","adt-agent-page"]);
export function measurementFields(raw:unknown){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const v=raw as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="campaign,consent,event,path,source")return null;
 if(typeof v.event!=="string"||!events.has(v.event)||typeof v.path!=="string"||!paths.has(v.path)||typeof v.source!=="string"||!sources.has(v.source)||typeof v.campaign!=="string"||!campaigns.has(v.campaign)||v.consent!=="analytics"&&v.consent!=="marketing")return null;
 return{event:v.event,path:v.path,source:v.source,campaign:v.campaign};
}
export async function recordMeasurement(store:Store,secret:string,network:string,data:NonNullable<ReturnType<typeof measurementFields>>,now:number){
 // Rate limit keys use only a keyed ephemeral network digest, not analytics
 // dimensions or a persistent visitor identity. Count totals in separate keys.
 if(!await store.rate("ace:rate:measure-global:"+Math.floor(now/60000),50,90))return false;
 if(!await store.rate(abuseKey(secret,network,"measure",now),50,3700))return false;
 const day=new Date(now-7*3600000).toISOString().slice(0,10).replace(/-/g,"");
 const path=data.path==="/"?"root":data.path.slice(1);
 // rate() increments even above the threshold. Ignore its boolean only for the
 // aggregate counter, not the two preceding abuse gates.
 await store.rate(["ace:rate:measure-v1",day,data.event,path,data.source,data.campaign].join(":"),50,30*86400);
 return true;
}
