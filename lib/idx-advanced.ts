import type { SearchCriteria } from "./idx-search";
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj|undefined=>x&&typeof x==="object"&&!Array.isArray(x)?x as Obj:undefined;
const norm=(x:unknown)=>typeof x==="string"?x.toLowerCase().replace(/[^a-z0-9]/g,""):"";
const visible=(m:Obj,pt:string)=>{const v=m.MlsVisible;return (Array.isArray(v)?v:obj(v)?.PropertyTypes instanceof Array?obj(v)!.PropertyTypes:[]) as unknown[]};
const safeIdent=(s:string)=>/^[A-Za-z0-9 _()&/:-]{1,100}$/.test(s);
const safeValue=(s:string)=>/^[A-Za-z0-9 _()./,&+-]{1,100}$/.test(s);
type Candidate={field:string;group?:string;meta:Obj};
type Term={field:string;value:string|boolean};
export const FEATURES=[["mountain","Mountain view"],["golf","Golf course lot"],["basement","Basement"],["guestHouse","Guest house / casita"],["waterfront","Waterfront lot"],["rvGarage","RV garage"]] as const;
export type Feature=typeof FEATURES[number][0];
export type AdvancedOptions={features:Partial<Record<Feature,Term[]>>;numeric:Partial<Record<"sqft"|"year"|"lot"|"dom",string>>};
export const ADVANCED_KEYS=["minSqft","maxSqft","minYear","maxYear","minLotSqft","minDOM",...FEATURES.map(([f])=>f)] as const;
const FIELD_NAMES=new Set(["view","viewfeatures","lotfeatures","propertydescription","propertyfeatures","exteriorfeatures","basement","basementyn","basementdescription","guesthouse","guesthouseyn","guesthousefeatures","otherstructures","additionaldwelling","additionaldwellingyn","casita","casitayn","parkingfeatures","parking","garagetype","rvgarage","rvgarageyn","waterfrontfeatures","waterfrontyn","propertylotdescription","lotdescription","mountainview","mountainviews","mountainviewyn","golfcourselot","golfcourselotyn","golfcourse","separateguesthouse","guesthouseyn","otherrooms","guestquarters","guesthousecasita","guesthouseaccessorydwellingunit","additionaldwellingunit","additionaldwellingunityn","accessorydwellingunit","accessorydwellingunityn","views","propertyviews","viewyn","lotfeaturesyn"]);
function makeCandidates(standard:unknown,custom:unknown,pt:string):Candidate[]{
 const out:Candidate[]=[];const add=(field:string,meta:Obj,group?:string)=>{
   const n=[norm(field),norm(meta.Label)];if(!n.some(x=>FIELD_NAMES.has(x))||meta.Searchable!==true||!visible(meta,pt).includes(pt))return;
   if(!safeIdent(field)||(group&&!safeIdent(group)))return;
   if(!group&&!/^[A-Za-z][A-Za-z0-9]{0,79}$/.test(field))return;
   out.push({field,group,meta});
 };
 for(const raw of [standard]){
  const d=obj(obj(raw)?.D);if(d?.Success!==true||!Array.isArray(d.Results))continue;
  for(const result of d.Results)for(const [field,v] of Object.entries(obj(result)||{})){const m=obj(v);if(m)add(field,m);}
 }
 const c=obj(obj(custom)?.D);if(c?.Success===true&&Array.isArray(c.Results))for(const r of c.Results)for(const [group,g] of Object.entries(obj(r)||{}))for(const [field,v] of Object.entries(obj(obj(g)?.Fields)||{})){const m=obj(v);if(m)add(field,m,group);}
 return out.slice(0,35);
}
type Item={Name:unknown;Value:unknown;AppliesTo?:unknown};
const yesNames=new Set(["yes","y","true"]);
const basementNames=new Set(["basement","finished","unfinished","full","partial","walkoutaccess","walkout","daylight","partiallyfinished","finishedbasement","unfinishedbasement"]);
const guestNames=new Set(["guesthouse","casita","guestquarters","separateguesthouse","additionaldwellingunit","accessorydwellingunit","guesthousecasita"]);
const mountainNames=new Set(["mountain","mountains","mountainview","mountainviews","mountainviews","mountainsview"]);
const golfNames=new Set(["golfcourselot","ongolfcourse","golfcourse"]);
const waterNames=new Set(["waterfront","waterfrontlot","lakefront","lakefrontlot"]);
const rvNames=new Set(["rvgarage","recreationalvehiclegarage","rvgarageparking"]);
function classify(c:Candidate,items:Item[],pt:string):Partial<Record<Feature,Term[]>>{
 const name=norm(c.meta.Label)||norm(c.field),key=norm(c.field);
 const names=new Set([name,key]);
 const match=(xs:string[])=>xs.some(x=>names.has(x));
 const dedicatedBasement=match(["basement","basementyn","basementdescription"]);
 const dedicatedGuest=match(["guesthouse","guesthouseyn","guesthousefeatures","additionaldwelling","additionaldwellingyn","casita","casitayn","separateguesthouse","guesthousecasita","additionaldwellingunit","additionaldwellingunityn","accessorydwellingunit","accessorydwellingunityn"]);
 const dedicatedMountain=match(["mountainview","mountainviews","mountainviewyn"]),dedicatedGolf=match(["golfcourselot","golfcourselotyn"]);
 const dedicatedRV=match(["rvgarage","rvgarageyn"]),dedicatedWater=match(["waterfrontyn"]);
 const expr=c.group?'"'+c.group+'"."'+c.field+'"':c.field;
 const options:Partial<Record<Feature,Term[]>>={};const add=(feature:Feature,value:string|boolean)=>{const a=options[feature]||(options[feature]=[]);if(!a.some(t=>t.value===value))a.push({field:expr,value});};
 if(c.meta.HasList!==true&&/^boolean$/i.test(String(c.meta.Type))){
  if(dedicatedMountain)add("mountain",true);if(dedicatedGolf)add("golf",true);if(dedicatedBasement)add("basement",true);if(dedicatedGuest)add("guestHouse",true);if(dedicatedRV)add("rvGarage",true);if(dedicatedWater)add("waterfront",true);
 }
 for(const i of items){
   if(Array.isArray(i.AppliesTo)&&!i.AppliesTo.includes(pt))continue;
   const n=norm(i.Name);const v=i.Value;if(typeof v!=="string"||!safeValue(v))continue;
   if(mountainNames.has(n)||(dedicatedMountain&&yesNames.has(n)))add("mountain",v);
   if((dedicatedGolf&&yesNames.has(n))||golfNames.has(n)&&(n!=="golfcourse"||match(["lotfeatures","propertydescription","propertylotdescription","lotdescription"])))add("golf",v);
   if((dedicatedBasement&&(yesNames.has(n)||basementNames.has(n)))||n==="basement")add("basement",v);
   if((dedicatedGuest&&yesNames.has(n))||guestNames.has(n))add("guestHouse",v);
   if((dedicatedWater&&yesNames.has(n))||waterNames.has(n))add("waterfront",v);
   if((dedicatedRV&&yesNames.has(n))||rvNames.has(n))add("rvGarage",v);
 }
 return options;
}
export const EMPTY_ADVANCED:AdvancedOptions={features:{},numeric:{}};
const cache=new Map<string,{until:number;value:AdvancedOptions}>(),inflight=new Map<string,Promise<AdvancedOptions>>();
export async function resolveAdvancedOptions(base:string,token:string,mlsId:string,pt:string,fetcher:typeof fetch):Promise<AdvancedOptions>{
 const key=mlsId+":"+pt;const prev=cache.get(key);if(prev&&prev.until>Date.now())return prev.value;
 const busy=inflight.get(key);if(busy)return busy;
 const fetchJson=async(path:string)=>{try{const u=new URL(base+path);u.searchParams.set("_mls",mlsId);const r=await fetcher(u,{headers:{Authorization:"OAuth "+token,Accept:"application/json","User-Agent":"ADT Realty Arizona IDX"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3500)});return r.ok?await r.json():null;}catch{return null;}};
 const p=(async()=>{try{
   const [standard,custom]=await Promise.all([fetchJson("/standardfields"),fetchJson("/customfields")]);
   const candidates=makeCandidates(standard,custom,pt);
   // One-time schema-only developer diagnostics: metadata labels, never listing values,
   // contact info, or secrets. Helps match local ARMLS feature names.
   if(process.env.VERCEL_ENV==="production"){
    const relevant=(v:string)=>/mountain|golf|guest|casita|view|basement|propertydescription|lotfeatures|otherstructures|additionaldwelling|accessorydwelling|otherrooms/i.test(norm(v));
    const metaSummary=(field:string,m:Obj,group?:string)=>({field,group,label:m.Label,searchable:m.Searchable,visible:visible(m,pt).includes(pt),type:m.Type,list:m.HasList});
    const infos:unknown[]=[];
    const std=obj(obj(standard)?.D)?.Results;
    if(Array.isArray(std))for(const row of std)for(const [f,v] of Object.entries(obj(row)||{})){const m=obj(v);if(m&&(relevant(f)||relevant(String(m.Label||""))))infos.push(metaSummary(f,m));}
    const cus=obj(obj(custom)?.D)?.Results;
    if(Array.isArray(cus))for(const row of cus)for(const [group,g] of Object.entries(obj(row)||{}))for(const [f,v] of Object.entries(obj(obj(g)?.Fields)||{})){const m=obj(v);if(m&&(relevant(f)||relevant(String(m.Label||""))))infos.push(metaSummary(f,m,group));}
    console.info("IDX advanced schema",JSON.stringify(infos.slice(0,45)));
   }
   const all=Object.assign({},...((obj(obj(standard)?.D)?.Results as unknown[]||[]).map(x=>obj(x)||{})));
   const numeric:AdvancedOptions["numeric"]={};
   for(const [k,fields] of [["sqft",["BuildingAreaTotal","LivingArea"]],["year",["YearBuilt"]],["lot",["LotSizeSquareFeet"]],["dom",["DaysOnMarket"]]] as const){
    const f=fields.find(name=>{const m=obj(all[name]);return m?.Searchable===true&&visible(m,pt).includes(pt)&&/integer|decimal|number/i.test(String(m.Type));});if(f)numeric[k]=f;
   }
   const result:AdvancedOptions={features:{},numeric};
   const mappings=await Promise.all(candidates.map(async c=>{
    let items:Item[]=[];
    if(c.meta.HasList===true){
      if(Array.isArray(c.meta.FieldList))items=c.meta.FieldList as Item[];
      else{const j=await fetchJson("/"+(c.group?"customfields":"standardfields")+"/"+encodeURIComponent(c.field)+"/FieldList");const r=obj(obj(j)?.D);if(r?.Success===true&&Array.isArray(r.Results))items=r.Results as Item[];}
    }
    if(process.env.VERCEL_ENV==="production"&&items.length)console.info("IDX advanced options",JSON.stringify({field:c.field,group:c.group,options:items.map(i=>String(i.Name)).filter(n=>/mountain|golf|guest|casita|view|basement|yes|house|waterfront|rv garage/i.test(n)).slice(0,20)}));
    return classify(c,items,pt);
   }));
   for(const feature of FEATURES.map(([k])=>k)){
    const terms=mappings.flatMap(m=>m[feature]||[]);const seen=new Set<string>();const uniq=terms.filter(t=>{const k=t.field+":"+t.value;if(seen.has(k))return false;seen.add(k);return true;});
    if(uniq.length)result.features[feature]=uniq.slice(0,16);
   }
   cache.set(key,{until:Date.now()+(Object.keys(result.features).length||Object.keys(result.numeric).length?3600000:60000),value:result});
   return result;
 }catch{return EMPTY_ADVANCED;}finally{inflight.delete(key);}})();
 inflight.set(key,p);return p;
}
export function advancedTerms(c:SearchCriteria,o:AdvancedOptions):string[]|undefined{
 const terms:string[]=[];
 for(const [k,field,op] of [["minSqft","sqft","Ge"],["maxSqft","sqft","Le"],["minYear","year","Ge"],["maxYear","year","Le"],["minLotSqft","lot","Ge"],["minDOM","dom","Ge"]] as const){
  const v=c[k];if(v===undefined)continue;const f=o.numeric[field];if(!f||!/^[A-Za-z][A-Za-z0-9]{0,79}$/.test(f)||!Number.isSafeInteger(v)||v<0)return;
  terms.push(f+" "+op+" "+v);
 }
 for(const [feature] of FEATURES){if(!c[feature])continue;const t=o.features[feature];if(!t?.length)return;
  const q=t.map(x=>x.field+" Eq "+(typeof x.value==="boolean"?String(x.value):"'"+x.value+"'"));
  terms.push(q.length===1?q[0]:"("+q.join(" Or ")+")");
 }
 return terms;
}
