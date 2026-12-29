import { type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { INQUIRY_CSS, INQUIRY_SCRIPT } from "../../lib/idx-inquiry";
import { allowedIdxHost, searchSparkIdx, getSparkIdxDetail, getIdxAdvancedOptions } from "../../lib/spark-idx";
import { DETAIL_CSS, renderDetailPage } from "../../lib/idx-detail-view";
import { ADVANCED_KEYS, FEATURES, EMPTY_ADVANCED } from "../../lib/idx-advanced";
import { EAST_VALLEY_CITIES, PRICE_OPTIONS, parseSearchCriteria } from "../../lib/idx-search";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PATH="/homes";
const scriptHash=createHash("sha256").update(INQUIRY_SCRIPT).digest("base64");
const CSP="script-src 'sha256-"+scriptHash+"'; connect-src 'self'; default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://sparkmark-cdn.flexmls.cloud https://cdn.photos.sparkplatform.com; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const common = {"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","Content-Security-Policy":CSP,"X-Content-Type-Options":"nosniff"};
const esc=(s: unknown)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
function response(html:string,status=200,extras:Record<string,string>={}){return new Response(html,{status,headers:{...common,...extras}})}
function enabled(req:NextRequest){return process.env.IDX_LIVE_ENABLED==="1"&&process.env.IDX_HOSTING_CONFIRMED==="1"&&process.env.VERCEL_ENV==="production"&&allowedIdxHost(req.headers.get("host")||"")&&req.nextUrl.protocol==="https:"}
function layout(body:string, inquiry=false){return '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>ADT Realty Arizona — Search Arizona Homes</title><style>body{font-family:Arial,sans-serif;background:#f3f6fa;margin:0;color:#071943}header{padding:14px 22px;background:#011a59;color:#fff;font-weight:800;display:flex;align-items:center;gap:12px}header img{height:60px;background:white;border-radius:5px}main{max-width:1080px;margin:24px auto;padding:0 18px}h1{font-size:clamp(27px,5vw,42px)}.box{background:white;padding:22px;border:1px solid #d4dce9;border-radius:10px;margin:18px 0}form{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;align-items:end}label{font-size:13px;font-weight:bold}select,input{width:100%;height:44px;border:1px solid #b8c3d6;padding:8px 10px;border-radius:5px;margin:5px 0 0;font:inherit;box-sizing:border-box}button{background:#b00101;color:white;border:0;border-radius:5px;min-height:44px;font:bold 14px Arial;cursor:pointer}button:focus,select:focus,input:focus{outline:3px solid #69aaff}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}.card{background:white;padding:14px;border:1px solid #d8e0ea;border-radius:10px}.card img.photo{width:100%;height:180px;object-fit:contain;background:#eef1f6}.card img.logo{max-width:100px;max-height:38px;object-fit:contain}.card p{line-height:1.5;margin:9px 0;font-size:14px}.card .cardAttribution{margin:10px 0 6px;font-size:14px;line-height:1.35;color:#344258}.card .cardSource{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:30px;border-top:1px solid #eef1f5;padding-top:8px;margin-top:8px;font-size:12px;color:#42536b;flex-wrap:wrap}.card .cardSource .logo{max-height:25px;max-width:74px;object-fit:contain}.resultDisclaimer{border-top:1px solid #d1d9e4;margin-top:25px;padding:16px 0;color:#42536b;font-size:13px;line-height:1.55}.resultDisclaimer p{margin:4px 0}.card h2{font-size:24px;margin:12px 0}.propertyLink{display:block;text-decoration:none;color:inherit}.propertyLink:hover h2{text-decoration:underline}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}.gallery img{width:100%;height:240px;object-fit:contain;background:#eef1f6}.photoViewer{display:block;color:#011a59}.propertyLink:focus-visible{outline:3px solid #69aaff}.detailFacts{font-size:17px;line-height:1.6}.more{display:block;font-weight:bold;color:#011a59;margin-top:10px}.attribution{font-size:15px!important;color:#071943}.fine{font-size:12px!important;color:#3c4a61}.nav{display:flex;gap:15px;padding:16px 0}.notice{background:#e8effa;padding:12px;font-size:13px}.login form{grid-template-columns:1fr;max-width:440px}.login input{font-size:18px}a{color:#011a59}.advancedLink{display:inline-block;padding:12px 0;font-size:15px;font-weight:800}.advancedFields{grid-column:1/-1;border:1px solid #d7e0eb;border-radius:8px;padding:16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin:0}.advancedFields legend{font-weight:800;padding:0 7px}.featureChecks{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:10px 20px}.featureChecks label{display:flex;align-items:center;gap:8px;font-size:14px;min-height:32px}.featureChecks input{width:20px;height:20px;margin:0;accent-color:#011a59}.advancedNotice{grid-column:1/-1;color:#536178;font-size:13px;margin:0}'+DETAIL_CSS+INQUIRY_CSS+'</style></head><body><header><img src="/adt-realty-arizona-outline.png" alt="">ADT Realty Arizona · Search homes<a href="/" style="margin-left:auto;color:white">Return to ADT Realty</a></header><main>'+body+'</main>'+(inquiry?'<script>'+INQUIRY_SCRIPT+'</script>':'')+'</body></html>'}
function select(name:string,label:string,options:Array<[string,string]>,selected:unknown){return '<label>'+esc(label)+'<select name="'+esc(name)+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'"'+(String(selected??"")===v?' selected':'')+'>'+esc(t)+'</option>').join("")+'</select></label>'}
export async function GET(req:NextRequest){
 if(!enabled(req))return response("Not found",404);
 
 const search=req.nextUrl.searchParams;
 const listing=search.get("listing");
 if(listing){
  const detail=await getSparkIdxDetail(listing,req.headers.get("host")||"");
  if(!detail)return response(layout('<p><a href="/homes">Return to home search</a></p><div class="box"><h1>Listing unavailable</h1><p>This listing is no longer available for display. Return to search for current homes.</p></div>'),404);
  const back=new URLSearchParams();for(const k of ["city","minPrice","maxPrice","beds","baths","stories","pool","garage",...ADVANCED_KEYS,"advanced","page"]){const v=search.get(k);if(v)back.set(k,v);}
  const backUrl=PATH+(back.size?"?"+back.toString():"");
  return response(layout(renderDetailPage(detail,backUrl),true));
 }
 const params:Record<string,string|string[]>={};for(const key of ["city","minPrice","maxPrice","beds","baths","stories","pool","garage",...ADVANCED_KEYS]){const v=search.getAll(key);if(v.length)params[key]=v.length===1?v[0]:v}
 const {criteria,errors}=parseSearchCriteria(params);
 const pageRaw=search.get("page")||"1";const pg=/^\d{1,3}$/.test(pageRaw)?Math.min(100,Math.max(1,Number(pageRaw))):1;
 const advancedOpen=search.get("advanced")==="1"||ADVANCED_KEYS.some(k=>criteria[k]!==undefined);
 const options=advancedOpen?await getIdxAdvancedOptions(req.headers.get("host")||""):EMPTY_ADVANCED;
 const result=criteria.city&&!errors.length?await searchSparkIdx(criteria,req.headers.get("host")||"",pg):null;
 const prices=PRICE_OPTIONS.map(v=>[String(v),"$"+v.toLocaleString("en-US")] as [string,string]);
 const simple=(ns:number[])=>ns.map(n=>[String(n),n+"+"] as [string,string]);
 const fields=[select("city","City",[["","Choose city"],...EAST_VALLEY_CITIES.map(c=>[c,c] as [string,string])],criteria.city),select("minPrice","Min price",[["","Any"],...prices],criteria.minPrice),select("maxPrice","Max price",[["","Any"],...prices],criteria.maxPrice),select("beds","Bedrooms",[["","Any"],...simple([2,3,4,5,6])],criteria.beds),select("baths","Bathrooms",[["","Any"],...simple([1,2,3,4,5])],criteria.baths),select("stories","Exterior stories",[["","Any"],["1","Single story"],["2","Two story"]],criteria.stories),select("pool","Pool",[["","Any"],["private","Private pool"]],criteria.pool),select("garage","Garage spaces",[["","Any"],...simple([1,2,3,4])],criteria.garage)].join("");
 const numInput=(name:string,label:string,min:number,max:number,v:unknown)=>'<label>'+esc(label)+'<input name="'+esc(name)+'" type="number" min="'+min+'" max="'+max+'" step="1" inputmode="numeric" value="'+esc(v??"")+'" placeholder="Any"></label>';
 const advUrl=new URLSearchParams();for(const [k,v] of Object.entries(criteria))if(v!==undefined)advUrl.set(k,String(v));advUrl.set("advanced","1");
 const checks=FEATURES.filter(([k])=>options.features[k]?.length).map(([k,label])=>'<label><input type="checkbox" name="'+esc(k)+'" value="1"'+(criteria[k]?" checked":"")+'>'+esc(label)+'</label>').join("");
 const numbers=[
  options.numeric.sqft?numInput("minSqft","Min square feet",100,30000,criteria.minSqft)+numInput("maxSqft","Max square feet",100,30000,criteria.maxSqft):"",
  options.numeric.year?numInput("minYear","Year built from",1800,2100,criteria.minYear)+numInput("maxYear","Year built to",1800,2100,criteria.maxYear):"",
  options.numeric.lot?numInput("minLotSqft","Min lot sq ft",100,10000000,criteria.minLotSqft):"",
  options.numeric.dom?numInput("minDOM","Min days on market",0,10000,criteria.minDOM):""
 ].join("");
 const advFields=advancedOpen?'<input type="hidden" name="advanced" value="1"><fieldset class="advancedFields"><legend>Advanced search</legend>'+numbers+(checks?'<div class="featureChecks">'+checks+'</div>':'')+(!numbers&&!checks?'<p class="advancedNotice">Advanced filters are temporarily unavailable. Please try again shortly.</p>':'')+'<p class="advancedNotice">Choose the features you want. Matching homes must meet every selected filter.</p></fieldset>':'';
 const advLink=advancedOpen?'<a class="advancedLink" href="'+esc(PATH+"?"+new URLSearchParams(Object.entries(criteria).filter(([k])=>!ADVANCED_KEYS.includes(k as typeof ADVANCED_KEYS[number])).map(([k,v])=>[k,String(v)])))+'">‹ Basic search</a>':'<a class="advancedLink" href="'+esc(PATH+"?"+advUrl.toString())+'">+ Advanced search</a>';
 let data='<div class="box">Choose a city to start.</div>';
 if(errors.length)data='<div class="box">'+errors.map(e=>'<p>'+esc(e)+'</p>').join("")+'</div>';
 else if(result?.state==="ok"){
  data='<p class="resultCount">'+(result.totalRows!==undefined?esc(result.totalRows)+' matches, ':'')+result.cards.length+' displayed</p>';
  if(!result.cards.length)data+='<div class="box">No displayable listings on this page. Continue to the next page if available, or adjust the filters.</div>';
  else data+='<div class="grid">'+result.cards.map(c=>{
   const q=new URLSearchParams();for(const [k,v] of Object.entries(criteria))if(v!==undefined)q.set(k,String(v));q.set("page",String(pg));if(advancedOpen)q.set("advanced","1");q.set("listing",c.key);
   return '<article class="card"><a class="propertyLink" href="'+esc(PATH+"?"+q.toString())+'">'+(c.photo?'<img class="photo" loading="lazy" src="'+esc(c.photo)+'" alt="Listing photo">':'')+'<h2>$'+esc(c.price.toLocaleString("en-US"))+'</h2><p>'+esc(c.address?c.address+", "+c.city:c.city+" · Address not displayed")+'</p><span class="more">View property details ›</span></a><p class="cardAttribution"><strong>Listed by '+esc(c.office)+'</strong><br>'+esc(c.attribution)+'</p><div class="cardSource"><img class="logo" alt="ARMLS IDX" src="'+esc(c.logoUrl)+'"><span>Updated '+esc(new Date(c.updatedAt).toLocaleString("en-US",{timeZone:"America/Phoenix",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}))+' AZ</span></div></article>';
  }).join("")+'</div>';
  const url=(page:number)=>{const q=new URLSearchParams();for(const [key,value] of Object.entries(criteria))if(value!==undefined)q.set(key,String(value));q.set("page",String(page));if(advancedOpen)q.set("advanced","1");return PATH+"?"+q.toString()};
  data+='<div class="nav">'+(pg>1?'<a href="'+esc(url(pg-1))+'">Previous page</a>':'')+(result.hasNext?'<a href="'+esc(url(pg+1))+'">Next page</a>':'')+'</div>';
  if(result.cards.length)data+='<footer class="resultDisclaimer"><p><strong>Source: ARMLS</strong> · Search retrieved '+esc(new Date(result.fetchedAt).toLocaleString("en-US",{timeZone:"America/Phoenix"}))+' Arizona time.</p><p>'+esc(result.cards[0].disclaimer)+'</p></footer>';
 }else if(result)data='<div class="box">The IDX search could not return verified displayable listings. '+(result.state==="unsupported_filter"?"This filter is not available in the current feed.": "Please try again or adjust the filters.")+'</div>';
 return response(layout('<div class="notice">Information without obligation · No registration required</div><h1>Search homes</h1><div class="box"><form method="get" action="'+PATH+'">'+fields+advFields+'<button>Search homes</button></form>'+advLink+'</div>'+data));
}
