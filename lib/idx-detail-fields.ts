// Public-facing residential details. Never select private remarks, contact details,
// occupant/seller data, documents, access instructions, or raw custom fields.
type Kind="text"|"number"|"money"|"yesno"|"list"|"remarks"|"date";
type Spec={key:string;label:string;group:string;kind:Kind;addressOnly?:boolean;suffix?:string};
const f=(key:string,label:string,group:string,kind:Kind="text",suffix?:string,addressOnly=false):Spec=>({key,label,group,kind,suffix,addressOnly});
export const DETAIL_SPECS:Spec[]=[
 f("PublicRemarks","About this home","Overview","remarks"),
 f("PropertySubType","Property type","Overview","list"),f("YearBuilt","Year built","Overview","number"),f("DaysOnMarket","Days on market","Overview","number"),f("OnMarketDate","On market date","Overview","date"),
 f("LotSizeSquareFeet","Lot size","Overview","number"," sq ft"),f("LotSizeAcres","Lot size","Overview","number"," acres"),
 f("LivingArea","Living area","Overview","number"," sq ft"),f("SubdivisionName","Subdivision","Overview","text",undefined,true),
 f("PostalCode","ZIP code","Overview","text",undefined,true),f("NewConstructionYN","New construction","Overview","yesno"),
 f("BathsFull","Full bathrooms","Interior","number"),f("BathsHalf","Half bathrooms","Interior","number"),
 f("BathroomsFull","Full bathrooms","Interior","number"),f("BathroomsHalf","Half bathrooms","Interior","number"),
 f("Heating","Heating","Interior","list"),f("Cooling","Cooling","Interior","list"),f("InteriorFeatures","Interior features","Interior","list"),
 f("Flooring","Flooring","Interior","list"),f("Appliances","Appliances","Interior","list"),f("LaundryFeatures","Laundry","Interior","list"),
 f("FireplaceFeatures","Fireplace features","Interior","list"),f("FireplacesTotal","Fireplaces","Interior","number"),
 f("Basement","Basement","Interior","list"),f("RoomType","Rooms","Interior","list"),
 f("ExteriorFeatures","Exterior features","Exterior & lot","list"),f("ArchitecturalStyle","Architectural style","Exterior & lot","list"),
 f("ConstructionMaterials","Construction","Exterior & lot","list"),f("Roof","Roof","Exterior & lot","list"),
 f("Fencing","Fencing","Exterior & lot","list"),f("LotFeatures","Lot features","Exterior & lot","list"),f("PatioAndPorchFeatures","Patio and porch","Exterior & lot","list"),
 f("PoolYN","Private pool","Exterior & lot","yesno"),f("PoolFeatures","Pool features","Exterior & lot","list"),f("SpaFeatures","Spa features","Exterior & lot","list"),
 f("ParkingFeatures","Parking","Exterior & lot","list"),f("CarportSpaces","Carport spaces","Exterior & lot","number"),
 f("WaterSource","Water","Utilities","list"),f("Sewer","Sewer","Utilities","list"),f("Electric","Electric","Utilities","list"),
 f("AssociationYN","HOA","HOA & financial","yesno"),f("AssociationFee","HOA fee","HOA & financial","money"),
 f("AssociationFeeFrequency","HOA billing frequency","HOA & financial","list"),
 f("AssociationFee2","Additional HOA fee","HOA & financial","money"),f("AssociationFee2Frequency","Additional HOA billing frequency","HOA & financial","list"),
 f("AssociationFeeIncludes","HOA fee includes","HOA & financial","list"),f("AssociationAmenities","HOA amenities","HOA & financial","list"),
 f("CommunityFeatures","Community features","HOA & financial","list"),f("TaxAnnualAmount","Annual property taxes","HOA & financial","money"),f("TaxYear","Tax year","HOA & financial","number"),
 f("ElementarySchool","Elementary school","Schools","text",undefined,true),f("MiddleOrJuniorSchool","Middle school","Schools","text",undefined,true),
 f("HighSchool","High school","Schools","text",undefined,true),f("ElementarySchoolDistrict","Elementary school district","Schools","text",undefined,true),
 f("HighSchoolDistrict","High school district","Schools","text",undefined,true),
];
type Obj=Record<string,unknown>;
const obj=(a:unknown):Obj|undefined=>a&&typeof a==="object"&&!Array.isArray(a)?a as Obj:undefined;
const clean=(a:unknown,max=500):string|undefined=>typeof a==="string"&&a.trim()&&a.trim().length<=max&&!/^\*+$/.test(a.trim())?a.trim():undefined;
const visible=(m:Obj,pt:string)=>{const v=m.MlsVisible;return (Array.isArray(v)?v:obj(v)?.PropertyTypes instanceof Array?obj(v)!.PropertyTypes:[]) as unknown[]};
export type DetailField={spec:Spec;meta:Obj};
export type PublicDetails={description?:string;groups:{name:string;items:{label:string;value:string;plain?:number}[]}[]};
export function selectDetailFields(metadata:unknown,pt:string):DetailField[]{
 const d=obj(obj(metadata)?.D);const results=d?.Results;
 if(d?.Success!==true||!Array.isArray(results))return [];
 const all=Object.assign({},...results.map(r=>obj(r)||{}));
 return DETAIL_SPECS.flatMap(spec=>{const meta=obj(all[spec.key]);return meta&&visible(meta,pt).includes(pt)?[{spec,meta}]:[]});
}
type LabelItem={Value:unknown;Name:unknown;AppliesTo?:unknown};
type LabelMap=Map<string,LabelItem[]>;
const bool=(v:unknown)=>v===true||v===1||v==="true"||v==="Y"||v==="Yes"?true:v===false||v===0||v==="false"||v==="N"||v==="No"?false:undefined;
function listValue(v:unknown,items:LabelItem[]|undefined,pt:string):string|undefined{
 if(!items?.length)return;
 const keys=typeof v==="string"?[v]:Array.isArray(v)?v.filter(x=>typeof x==="string"||typeof x==="number"):Object.entries(obj(v)||{}).filter(([,a])=>bool(a)===true).map(([k])=>k);
 const names=keys.flatMap(k=>{const item=items.find(i=>String(i.Value)===String(k)&&(!Array.isArray(i.AppliesTo)||i.AppliesTo.includes(pt)));const n=clean(item?.Name,120);return n?[n]:[]});
 return [...new Set(names)].slice(0,18).join(" · ")||undefined;
}
export function projectDetailFields(raw:unknown,fields:DetailField[],labels:LabelMap,pt:string,addressShown:boolean):PublicDetails{
 const input=obj(raw)||{};const r:PublicDetails={groups:[]};
 for(const {spec,meta} of fields){
  if(spec.addressOnly&&!addressShown)continue;
  const val=input[spec.key];if(val===undefined||val===null||typeof val==="string"&&/^\*+$/.test(val.trim()))continue;
  if(spec.kind==="remarks"){r.description=clean(val,18000);continue;}
  let value:string|undefined;let plain:number|undefined;
  if(meta.HasList===true||spec.kind==="list"){value=listValue(val,labels.get(spec.key),pt);}
  else if(spec.kind==="yesno"){const b=bool(val);if(b!==undefined)value=b?"Yes":"No";}
  else if(spec.kind==="date"){
   // Preserve the source calendar day; do not compute a restricted DOM count.
   const m=typeof val==="string"?val.match(/^(\d{4}-\d{2}-\d{2})(?:T.*)?$/):null;
   if(m){const dt=new Date(m[1]+"T00:00:00Z");if(Number.isFinite(dt.getTime())&&dt.toISOString().slice(0,10)===m[1])value=m[1];}
  }else if(spec.kind==="money"||spec.kind==="number"){
   if(typeof val==="number"&&Number.isFinite(val)&&val>=0){plain=val;value=(spec.kind==="money"?"$":"")+(spec.key==="YearBuilt"||spec.key==="TaxYear"?String(val):val.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:2}))+(spec.suffix||"");}
  }else value=clean(val,300);
  if(!value)continue;
  let group=r.groups.find(g=>g.name===spec.group);if(!group){group={name:spec.group,items:[]};r.groups.push(group);}
  if(group.items.some(i=>i.label===spec.label&&i.value===value))continue;
  group.items.push({label:spec.label,value,plain});
 }
 return r;
}
const cache=new Map<string,{until:number;value:DetailField[]}>();
const labelCache=new Map<string,{until:number;value:LabelItem[]}>();
const inflight=new Map<string,Promise<DetailField[]>>();
const labelInflight=new Map<string,Promise<LabelItem[]>>();
const headers=(token:string)=>({Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"});
export async function publicDetailMetadata(base:string,token:string,mlsId:string,pt:string,fetcher:typeof fetch):Promise<DetailField[]>{
 const key=mlsId+":"+pt;const old=cache.get(key);if(old&&old.until>Date.now())return old.value;
 const busy=inflight.get(key);if(busy)return busy;
 const p=(async()=>{try{
  const u=new URL(base+"/standardfields");u.searchParams.set("_mls",mlsId);
  const res=await fetcher(u,{headers:headers(token),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!res.ok)return [];const value=selectDetailFields(await res.json(),pt);
  if(value.length)cache.set(key,{until:Date.now()+3600000,value});return value;
 }catch{return [];}finally{inflight.delete(key);}})();
 inflight.set(key,p);return p;
}
export async function publicDetailLabels(base:string,token:string,mlsId:string,fields:DetailField[],raw:Obj,fetcher:typeof fetch):Promise<LabelMap>{
 const result:LabelMap=new Map();const wanted=fields.filter(({spec,meta})=>(meta.HasList===true||spec.kind==="list")&&raw[spec.key]!=null&&!/^\*+$/.test(String(raw[spec.key])));
 const lookup=async({spec,meta}:DetailField)=>{
  if(Array.isArray(meta.FieldList)){result.set(spec.key,meta.FieldList as LabelItem[]);return;}
  const key=mlsId+":"+spec.key;const old=labelCache.get(key);if(old&&old.until>Date.now()){result.set(spec.key,old.value);return;}
  let p=labelInflight.get(key);
  if(!p){p=(async()=>{try{const u=new URL(base+"/standardfields/"+spec.key+"/FieldList");u.searchParams.set("_mls",mlsId);
   const res=await fetcher(u,{headers:headers(token),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(2500)});
   if(!res.ok)return [];const d=obj(obj(await res.json())?.D);
   const value=d?.Success===true&&Array.isArray(d.Results)?d.Results as LabelItem[]:[];
   if(value.length)labelCache.set(key,{until:Date.now()+3600000,value});return value;
  }catch{return [];}finally{labelInflight.delete(key);}})();labelInflight.set(key,p);}
  const labels=await p;if(labels.length)result.set(spec.key,labels);
 };
 // Bounded metadata lookup batches. No listings or photos are cached.
 for(let i=0;i<wanted.length;i+=8)await Promise.all(wanted.slice(i,i+8).map(lookup));
 return result;
}
