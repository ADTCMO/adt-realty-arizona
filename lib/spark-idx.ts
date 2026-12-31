// Server-side Spark IDX transport. This deliberately fails closed until ARMLS
// hosting, IDX scope and the actual metadata/display profile have been verified.
// No credential is stored in this source and no raw-feed endpoint is exposed.
import { EAST_VALLEY_CITIES, type SearchCriteria } from "./idx-search";
import { ADVANCED_KEYS, advancedTerms, resolveAdvancedOptions, EMPTY_ADVANCED, type AdvancedOptions } from "./idx-advanced";
import { publicDetailMetadata, publicDetailLabels, projectDetailFields, type PublicDetails } from "./idx-detail-fields";

export type SparkProfile = {
  mlsId: string;
  residentialType: string;
  searchFields: string[];
  displayFields: string[];
  listingOfficeField: string;
  listingAttributionField: string;
  approvedPhotoHosts: string[];
  disclaimer: string;
  logoUrl: string;
  poolFilter?: { field: string; value: string | boolean };
};
export type IdxCard = {
  key: string; listingNumber?: string; city: string; price: number;
  address?: string; beds?: number; baths?: number; sqft?: number;
  office: string; attribution: string; officePhone?: string; officeEmail?: string; updatedAt: string; photo?: string; logoUrl: string; disclaimer: string;
  stories?: number; garage?: number; privatePool?: boolean;
};
export type IdxResult =
  | { state: "not_configured" | "not_authorized" | "unavailable" | "unsupported_filter" }
  | { state: "ok"; cards: IdxCard[]; fetchedAt: string; page: number; totalRows?: number; hasNext: boolean; diagnostics?: Record<string, number> };

const SPARK = "https://replication.sparkapi.com/v1";
const HOSTS = new Set(["adtrealtyaz.com", "www.adtrealtyaz.com"]);
const FIELD = /^[A-Za-z][A-Za-z0-9]{0,79}$/;
const MLS_ID = /^[A-Za-z0-9_-]{1,80}$/;
const MASK = /^\*+$/;
const ALLOWED_DISPLAY = new Set(["ListingKey","ListingId","MlsId","PropertyType","StandardStatus","ListPrice","City","StateOrProvince","UnparsedFirstLineAddress","BedsTotal","BathsTotal","BuildingAreaTotal","ListOfficeName","ListOfficePhone","ListOfficeEmail","ListAgentDirectPhone","ListAgentEmail","BrokerAttribution","AttributionContact","StoriesTotal","GarageSpaces","PoolFeatures","PoolYN","PermitInternetYN","IDXParticipant","VOWAddressDisplayYN","ListingUpdateTimestamp"]);
const REQUIRED_SEARCH = ["MlsId","PropertyType","StandardStatus","City"];
const REQUIRED_DISPLAY = ["MlsId","PropertyType","StandardStatus","ListingKey","ListPrice","City","PermitInternetYN","IDXParticipant","VOWAddressDisplayYN","ListingUpdateTimestamp","ListOfficePhone","ListOfficeEmail"];

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
function str(value: unknown, max = 500): string | undefined {
  if (typeof value !== "string") return;
  const v = value.trim();
  return v && v.length <= max && !MASK.test(v) ? v : undefined;
}
function number(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}
function isYes(value: unknown): boolean { return value === true || value === 1 || (typeof value==="string" && ["y","yes","true","1"].includes(value.toLowerCase())); }
function isNo(value: unknown): boolean { return value === false || value === 0 || (typeof value==="string" && ["n","no","false","0"].includes(value.toLowerCase())); }
function safeImage(value: unknown, hosts: string[]): string | undefined {
  const raw = str(value, 2048); if (!raw) return;
  try { const u = new URL(raw); if (u.protocol === "https:" && !u.username && !u.password && hosts.includes(u.hostname.toLowerCase())) return u.href; } catch { /* Drop invalid metadata. */ }
}
// Spark documents CurrentPrivacy as the active value. Automatic desired privacy
// can be Public while a listing is active; only the active privacy governs display.
function publicPhoto(photo: Record<string,unknown>|undefined, hosts: string[], sizes: number[]):string|undefined {
  if(!photo)return;
  if(photo.CurrentPrivacy!==undefined ? photo.CurrentPrivacy!=="Public" : photo.Privacy!==undefined && photo.Privacy!=="Public")return;
  for(const size of sizes){const uri=safeImage(photo["Uri"+size],hosts);if(uri)return uri;}
}
export function parseSparkProfile(json?: string): SparkProfile | undefined {
  if (!json) return;
  try {
    const p = JSON.parse(json) as SparkProfile;
    if (!p || !MLS_ID.test(p.mlsId) || !str(p.residentialType, 30) || !/^[A-Za-z0-9_-]+$/.test(p.residentialType)) return;
    if (!Array.isArray(p.searchFields) || !p.searchFields.every(f=>typeof f==="string"&&FIELD.test(f)) || !REQUIRED_SEARCH.every(f=>p.searchFields.includes(f))) return;
    if (!Array.isArray(p.displayFields) || !p.displayFields.every(f=>ALLOWED_DISPLAY.has(f)) || !REQUIRED_DISPLAY.every(f=>p.displayFields.includes(f))) return;
    if (!["ListOfficeName"].includes(p.listingOfficeField) || !["ListOfficePhone","ListOfficeEmail","ListAgentDirectPhone","ListAgentEmail","BrokerAttribution","AttributionContact"].includes(p.listingAttributionField) || ![p.listingOfficeField,p.listingAttributionField].every(f=>p.displayFields.includes(f))) return;
    if (!Array.isArray(p.approvedPhotoHosts) || !p.approvedPhotoHosts.length || p.approvedPhotoHosts.some(h=>typeof h!=="string"||!/^[a-z0-9.-]+$/.test(h))) return;
    if (!str(p.disclaimer, 3000) || !safeImage(p.logoUrl,p.approvedPhotoHosts)) return;
    if (p.poolFilter && (!FIELD.test(p.poolFilter.field) || !p.searchFields.includes(p.poolFilter.field) || !(typeof p.poolFilter.value==="boolean" || (typeof p.poolFilter.value==="string" && /^[A-Za-z0-9 _-]{1,60}$/.test(p.poolFilter.value))))) return;
    return p;
  } catch { return; }
}
export function allowedIdxHost(host: string): boolean {
  return HOSTS.has(host.toLowerCase().trim());
}
function quote(value: string): string {
  // Spark's query language uses quoted strings; allow only a bounded field value.
  if (!/^[A-Za-z0-9 _-]{1,80}$/.test(value)) throw new Error("Unsupported filter value");
  return "'" + value + "'";
}
export function buildSparkQuery(criteria: SearchCriteria, profile: SparkProfile, page=1, advanced:AdvancedOptions=EMPTY_ADVANCED): URL | undefined {
  if (!Number.isInteger(page) || page<1 || page>100) return;
  const terms=[`MlsId Eq ${quote(profile.mlsId)}`,`PropertyType Eq ${quote(profile.residentialType)}`, "StandardStatus Eq 'Active'"];
  const fields = new Set(profile.searchFields);
  function numeric(key: string, op: "Ge"|"Le"|"Eq", n: number|undefined) {
    if (n===undefined) return true;
    if (!fields.has(key) || !Number.isSafeInteger(n) || n<1 || n>25000000) return false;
    terms.push(`${key} ${op} ${n}`); return true;
  }
  if(criteria.city) { if (!fields.has("City")) return; const selected=criteria.city.split(",");if(!selected.length||selected.length>5)return;const cityTerms=selected.map(c=>`City Eq ${quote(c)}`);terms.push(cityTerms.length===1?cityTerms[0]:"("+cityTerms.join(" Or ")+")"); }
  if(!numeric("ListPrice","Ge",criteria.minPrice) || !numeric("ListPrice","Le",criteria.maxPrice) || !numeric("BedsTotal","Ge",criteria.beds) || !numeric("BathsTotal","Ge",criteria.baths) || !numeric("StoriesTotal","Eq",criteria.stories) || !numeric("GarageSpaces","Ge",criteria.garage)) return;
  if(criteria.minPrice && criteria.maxPrice && criteria.minPrice>criteria.maxPrice) return;
  if(criteria.pool) {
    if(!profile.poolFilter || !["private","none"].includes(criteria.pool)) return;
    // Exclusion requires a verified boolean private-pool field, not a
    // missing/unknown value or inversion of an arbitrary string feature.
    if(criteria.pool==="none"&&(profile.poolFilter.field!=="PoolYN"||profile.poolFilter.value!==true))return;
    const v=criteria.pool==="none"?false:profile.poolFilter.value; terms.push(`${profile.poolFilter.field} Eq ${typeof v==="boolean" ? (v?"true":"false") : quote(v)}`);
  }
  const extra=advancedTerms(criteria,advanced);if(!extra)return;terms.push(...extra);
  const u = new URL(SPARK+"/listings");
  u.searchParams.set("_filter",terms.join(" And "));
  u.searchParams.set("_select",profile.displayFields.join(","));
  u.searchParams.set("_expand","PrimaryPhoto");
  u.searchParams.set("_limit","24");
  u.searchParams.set("_page",String(page));
  u.searchParams.set("_pagination","1");
  return u;
}
export function toIdxCard(raw: unknown, profile: SparkProfile): IdxCard | undefined {
  const record=object(raw), f=object(record?.StandardFields), compliance=object(record?.DisplayCompliance);
  if (!record || !f || !compliance || f.StandardStatus!=="Active" || f.MlsId!==profile.mlsId || f.PropertyType!==profile.residentialType) return;
  const get=(key:string)=>profile.displayFields.includes(key)?f[key]:undefined;
  const key=str(get("ListingKey"),100), city=str(get("City"),120), price=number(get("ListPrice"));
  const office=str(get(profile.listingOfficeField),200), preferredAttribution=str(get(profile.listingAttributionField),250);
  const officePhone=str(get("ListOfficePhone"),100), officeEmail=str(get("ListOfficeEmail"),250), updatedAt=str(get("ListingUpdateTimestamp"),100);
  // When the designated attribution field is empty, the IDX feed's listing-office
  // phone or email is the participant's published office contact. Never use the
  // buyer/seller/occupant or private agent fields or replace an explicit preference.
  const officeContact=officePhone && /\d/.test(officePhone) ? officePhone : officeEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officeEmail) ? officeEmail : undefined;
  const attribution=preferredAttribution || officeContact;
  if(!key||!city||price===undefined||price===0||!office||!attribution||!updatedAt||!Number.isFinite(Date.parse(updatedAt))) return;
  if(!isYes(get("PermitInternetYN"))||!isYes(get("IDXParticipant"))) return;
  // Only display approved list brokerage attribution; do not fall back to other contacts.
  const photoSource=Array.isArray(f.Photos)?object(f.Photos[0]):object(f.PrimaryPhoto);
  const photo=publicPhoto(photoSource,profile.approvedPhotoHosts,[640,300]);
  const logo = object(compliance.IDXLogo);
  const logoUrl = logo?.Type==="Uri" ? safeImage(logo.LogoUri,profile.approvedPhotoHosts) : undefined;
  if(!logoUrl) return;
  const pool = object(get("PoolFeatures"));
  return {key,listingNumber:str(get("ListingId"),100),city,price,address:isYes(get("VOWAddressDisplayYN"))?str(get("UnparsedFirstLineAddress"),250):undefined,beds:number(get("BedsTotal")),baths:number(get("BathsTotal")),sqft:number(get("BuildingAreaTotal")),office,attribution,officePhone,officeEmail,updatedAt,photo,logoUrl,disclaimer:profile.disclaimer,stories:number(get("StoriesTotal")),garage:number(get("GarageSpaces")),privatePool:isYes(get("PoolYN"))?true:isNo(get("PoolYN"))?false:pool?.Private===true?true:undefined};
}
// ARMLS supplies a dedicated Private Pool Y/N standard field. Verify the current
// licensed role before projecting/filtering it; generic PoolFeatures is not reliable here.
let poolSchemaCache: {mlsId:string;pt:string;until:number;ok:boolean}|undefined;
async function privatePoolProfile(profile:SparkProfile,token:string,fetcher:typeof fetch):Promise<SparkProfile|undefined>{
  const cached=poolSchemaCache;
  let ok=cached?.mlsId===profile.mlsId&&cached.pt===profile.residentialType&&cached.until>Date.now()?cached.ok:undefined;
  if(ok===undefined){
    try{
      const u=new URL(SPARK+"/standardfields");u.searchParams.set("_mls",profile.mlsId);
      const r=await fetcher(u,{headers:{Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3500)});
      const d=r.ok?object(object(await r.json())?.D):undefined;
      const all=Object.assign({},...((d?.Success===true&&Array.isArray(d.Results)?d.Results:[]).map(x=>object(x)||{})));
      const field=object(all.PoolYN),v=field?.MlsVisible;
      const types=Array.isArray(v)?v:object(v)?.PropertyTypes;
      ok=field?.Searchable===true&&typeof field.Label==="string"&&field.Label.trim().toLowerCase()==="private pool y/n"&&String(field.Type).toLowerCase()==="boolean"&&field.HasList!==true&&Array.isArray(types)&&types.includes(profile.residentialType);
    }catch{ok=false;}
    poolSchemaCache={mlsId:profile.mlsId,pt:profile.residentialType,ok,until:Date.now()+(ok?3600000:60000)};
  }
  if(!ok)return;
  return {...profile,poolFilter:{field:"PoolYN",value:true},searchFields:[...new Set([...profile.searchFields,"PoolYN"])],displayFields:[...new Set([...profile.displayFields,"PoolYN"])]};
}
export async function searchSparkIdx(criteria: SearchCriteria, host: string, page=1, fetcher: typeof fetch=fetch, privatePreview=false): Promise<IdxResult> {
  const authorized = privatePreview ? process.env.IDX_PRIVATE_PREVIEW_ENABLED==="1" : process.env.IDX_LIVE_ENABLED==="1";
  if(!authorized || process.env.IDX_HOSTING_CONFIRMED!=="1") return {state:"not_authorized"};
  // Render exclusively on licensed production domain. No previews, agents or
  // generic API route; a request cannot supply an upstream URL or arbitrary query.
  if(!allowedIdxHost(host)||process.env.VERCEL_ENV!=="production") return {state:"not_authorized"};
  const token=process.env.SPARK_IDX_ACCESS_TOKEN;
  let profile=parseSparkProfile(process.env.SPARK_IDX_PROFILE);
  if(!token||!profile) return {state:"not_configured"};
  if(criteria.pool==="private"||criteria.pool==="none"){const verified=await privatePoolProfile(profile,token,fetcher);if(!verified)return {state:"unsupported_filter"};profile=verified;}
  let url: URL|undefined;
  try { const options=ADVANCED_KEYS.some(k=>criteria[k]!==undefined)?await resolveAdvancedOptions(SPARK,token,profile.mlsId,profile.residentialType,fetcher):EMPTY_ADVANCED;url=buildSparkQuery(criteria,profile,page,options); } catch { return {state:"unsupported_filter"}; }
  if(!url) return {state:"unsupported_filter"};
  try {
    const res=await fetcher(url,{method:"GET",headers:{Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!res.ok) return {state:"unavailable"};
    const json=object(await res.json()), data=object(json?.D);
    if(data?.Success!==true||!Array.isArray(data.Results)) return {state:"unavailable"};
    const cards=data.Results.slice(0,24).map(r=>toIdxCard(r,profile)).filter((r):r is IdxCard=>!!r).filter(card=>{
      if(criteria.city && !criteria.city.split(",").some(c=>c.toLowerCase()===card.city.toLowerCase())) return false;
      if(criteria.minPrice!==undefined&&card.price<criteria.minPrice || criteria.maxPrice!==undefined&&card.price>criteria.maxPrice) return false;
      if(criteria.beds!==undefined&&(card.beds===undefined||card.beds<criteria.beds)) return false;
      if(criteria.baths!==undefined&&(card.baths===undefined||card.baths<criteria.baths)) return false;
      if(criteria.stories!==undefined&&card.stories!==criteria.stories) return false;
      if(criteria.garage!==undefined&&(card.garage===undefined||card.garage<criteria.garage)) return false;
      if(criteria.pool==="private"&&card.privatePool!==true) return false;
      if(criteria.pool==="none"&&card.privatePool!==false) return false;
      return true;
    });
    const diagnostics:Record<string,number>={};
    if(privatePreview){const count=(name:string)=>{diagnostics[name]=(diagnostics[name]||0)+1;};for(const row of data.Results){count("returned");const r=object(row),f=object(r?.StandardFields),co=object(r?.DisplayCompliance);
      if(!f||!co){count("missingFieldsOrCompliance");continue;}
      if(!isYes(f.PermitInternetYN))count("internetNotExplicitlyYes");
      if(!isYes(f.IDXParticipant))count("idxParticipantNotExplicitlyYes");
      if(!str(f[profile.listingAttributionField]))count("missingAttribution");
      if(!str(f.ListOfficePhone))count("missingOfficePhone");
      if(!str(f.ListOfficeEmail))count("missingOfficeEmail");
      if(!str(f.ListOfficeName))count("missingOfficeName");
      if(!str(f.ListingUpdateTimestamp)||!Number.isFinite(Date.parse(String(f.ListingUpdateTimestamp))))count("missingUpdateTime");
      if(!str(f.ListingKey))count("missingKey");
      if(!str(f.City)||!number(f.ListPrice))count("missingCityOrPrice");
      if(!isYes(f.VOWAddressDisplayYN))count("addressNotExplicitlyYes");
      if(!object(co.IDXLogo))count("missingLogo");
      if(toIdxCard(row,profile))count("passedProjection");
    }}
    const paging=object(data.Pagination);
    const totalPages=number(paging?.TotalPages); const totalRows=number(paging?.TotalRows);
    return {state:"ok",cards,fetchedAt:new Date().toISOString(),page,totalRows,...(privatePreview?{diagnostics}:{}),hasNext:page<100&&(totalPages!==undefined?page<totalPages:data.Results.length===24)};
  } catch { return {state:"unavailable"}; }
}

// Read-only, exact, address-specific IDX lookup; the browser never gets raw
// rows or hidden-address data. Restrict to public active residential cards.
export const normalizeLookupStreet=(raw:unknown)=>{
 if(typeof raw!=="string"||raw.length>120)return "";
 const t=raw.trim().toLowerCase().replace(/\./g,"").replace(/\s+/g," ");
 if(!/^[1-9]\d{0,7} [a-z0-9' -]+(?:street|st|drive|dr|road|rd|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd|terrace|ter|parkway|pkwy)(?: (?:n|s|e|w|north|south|east|west))?(?: (?:unit|apt) [a-z0-9-]+)?$/.test(t))return "";
 const aliases:Record<string,string>={north:"n",south:"s",east:"e",west:"w",street:"st",drive:"dr",road:"rd",avenue:"ave",lane:"ln",court:"ct",circle:"cir",place:"pl",trail:"trl",boulevard:"blvd",terrace:"ter",parkway:"pkwy",apt:"unit"};
 return t.split(" ").map(x=>aliases[x]||x).join(" ");
};
export type AddressLookupResult={state:"found";key:string}|{state:"no_match"|"ambiguous"|"unavailable"|"invalid"};
export async function searchSparkIdxAddress(street:unknown,city:unknown,host:string,fetcher:typeof fetch=fetch):Promise<AddressLookupResult>{
 const normalized=normalizeLookupStreet(street),canonical=typeof city==="string"&&EAST_VALLEY_CITIES.find(c=>c.toLowerCase()===city.toLowerCase());
 if(!normalized||!canonical)return {state:"invalid"};
 if(!allowedIdxHost(host)||process.env.VERCEL_ENV!=="production"||process.env.IDX_LIVE_ENABLED!=="1"||process.env.IDX_HOSTING_CONFIRMED!=="1")return {state:"unavailable"};
 const token=process.env.SPARK_IDX_ACCESS_TOKEN,profile=parseSparkProfile(process.env.SPARK_IDX_PROFILE);
 if(!token||!profile||!profile.displayFields.includes("UnparsedFirstLineAddress"))return {state:"unavailable"};
 const headers={Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"};
 try{
  // Check the actual licensed search metadata, not assumptions about columns.
  const meta=new URL(SPARK+"/standardfields");meta.searchParams.set("_mls",profile.mlsId);
  const mr=await fetcher(meta,{headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3500)});
  const md=mr.ok?object(object(await mr.json())?.D):undefined;
  const all=Object.assign({},...((md?.Success===true&&Array.isArray(md.Results)?md.Results:[]).map(x=>object(x)||{})));
  const field=object(all.StreetNumber),vis=field?.MlsVisible,types=Array.isArray(vis)?vis:object(vis)?.PropertyTypes;
  const type=String(field?.Type||"").toLowerCase();
  if(field?.Searchable!==true||field.HasList===true||!Array.isArray(types)||!types.includes(profile.residentialType)||!['character','string','integer','numeric','number'].includes(type))return {state:"unavailable"};
  const num=normalized.split(" ")[0];const value=['character','string'].includes(type)?quote(num):String(Number(num));
  const u=buildSparkQuery({city:canonical},profile);if(!u)return {state:"unavailable"};
  u.searchParams.set("_filter",u.searchParams.get("_filter")+" And StreetNumber Eq "+value);
  // One bounded page; never call a partial address result a definitive negative.
  const rr=await fetcher(u,{headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  const d=rr.ok?object(object(await rr.json())?.D):undefined;
  if(d?.Success!==true||!Array.isArray(d.Results))return {state:"unavailable"};
  const p=object(d.Pagination),total=number(p?.TotalRows);
  if(d.Results.length>24||total!==undefined&&total>d.Results.length||(number(p?.TotalPages)??0)>1)return {state:"unavailable"};
  const cards=d.Results.map(r=>toIdxCard(r,profile)).filter((r):r is IdxCard=>!!r);
  const matches=cards.filter(c=>c.city.toLowerCase()===canonical.toLowerCase()&&normalizeLookupStreet(c.address)===normalized&&/^\d{20,32}$/.test(c.key));
  if(matches.length===1)return {state:"found",key:matches[0].key};
  if(matches.length>1)return {state:"ambiguous"};
  if(d.Results.length===24&&total===undefined)return {state:"unavailable"};
  return {state:"no_match"};
 }catch{return {state:"unavailable"};}
}
// Individual listing detail is fetched only from the authorized IDX feed.
export async function getSparkIdxDetail(key: string, host: string, fetcher: typeof fetch=fetch): Promise<{card: IdxCard; photos: string[]; details: PublicDetails}|undefined> {
  if (!/^\d{20,32}$/.test(key) || !allowedIdxHost(host) || process.env.VERCEL_ENV!=="production" || process.env.IDX_LIVE_ENABLED!=="1" || process.env.IDX_HOSTING_CONFIRMED!=="1") return;
  const token=process.env.SPARK_IDX_ACCESS_TOKEN, profile=parseSparkProfile(process.env.SPARK_IDX_PROFILE);
  if(!token||!profile) return;
  try {
    const fields=await publicDetailMetadata(SPARK,token,profile.mlsId,profile.residentialType,fetcher);
    const url=new URL(SPARK+"/listings/"+key);
    url.searchParams.set("_select",[...new Set([...profile.displayFields,...fields.map(x=>x.spec.key)])].join(","));
    url.searchParams.set("_expand","Photos");
    const request=()=>fetcher(url,{headers:{Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
    let res=await request();
    if(!res.ok&&fields.length){url.searchParams.set("_select",profile.displayFields.join(","));res=await request();}
    if(!res.ok)return;
    const data=object(object(await res.json())?.D);
    if(data?.Success!==true||!Array.isArray(data.Results)||data.Results.length!==1)return;
    const raw=object(data.Results[0]), f=object(raw?.StandardFields), card=toIdxCard(raw,profile);
    if(!card||card.key!==key)return;
    const approvedPhoto=(p:unknown)=>{
      const x=object(p);
      return publicPhoto(x,profile.approvedPhotoHosts,[1280,640,300]);
    };
    const photos=Array.isArray(f?.Photos)?f.Photos.slice(0,100).map(approvedPhoto).filter((v):v is string=>!!v):[];
    // The replication listing expansion may return only a primary photograph.
    // Get the listing's photo collection directly when the expansion is sparse.
    if(photos.length<=1){
      const pr=await fetcher(new URL(SPARK+"/listings/"+key+"/photos"),{headers:{Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)}).catch(()=>undefined);
      if(pr?.ok){const pd=object(object(await pr.json())?.D);if(pd?.Success===true&&Array.isArray(pd.Results))
        photos.push(...pd.Results.slice(0,100).map(approvedPhoto).filter((v):v is string=>!!v));}
    }
    const labels=await publicDetailLabels(SPARK,token,profile.mlsId,fields,f||{},fetcher);
    const details=projectDetailFields(f,fields,labels,profile.residentialType,!!card.address);
    return {card,photos:[...new Set(photos)],details};
  }catch{return;}
}

export async function getIdxAdvancedOptions(host:string,fetcher:typeof fetch=fetch):Promise<AdvancedOptions>{
 if(!allowedIdxHost(host)||process.env.VERCEL_ENV!=="production"||process.env.IDX_LIVE_ENABLED!=="1"||process.env.IDX_HOSTING_CONFIRMED!=="1")return EMPTY_ADVANCED;
 const token=process.env.SPARK_IDX_ACCESS_TOKEN,profile=parseSparkProfile(process.env.SPARK_IDX_PROFILE);
 return token&&profile?resolveAdvancedOptions(SPARK,token,profile.mlsId,profile.residentialType,fetcher):EMPTY_ADVANCED;
}
