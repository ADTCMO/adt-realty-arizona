import {parseSearchCriteria} from './idx-search';
import {ADVANCED_KEYS} from './idx-advanced';
const origin='https://www.adtrealtyaz.com';
const keys=['city','minPrice','maxPrice','beds','baths','stories','pool','garage',...ADVANCED_KEYS];
// Return navigation only: never forward arbitrary host, unknown query or listing key.
export function showingBackUrl(key:string,value:unknown):string{
 const out=new URLSearchParams();
 if(typeof value==='string'&&value.length<=1500&&/^\/homes(?:\?|$)/.test(value))try{
  const u=new URL(value,origin);if(u.origin===origin&&u.pathname==='/homes'&&!u.hash){
   const p:Record<string,string|string[]>={};for(const k of keys){const vs=u.searchParams.getAll(k);if(vs.length)p[k]=vs.length===1?vs[0]:vs}
   const {criteria,errors}=parseSearchCriteria(p);if(!errors.length){for(const [k,v] of Object.entries(criteria))if(v!==undefined)out.set(k,String(v));const page=u.searchParams.get('page');if(page&&/^\d{1,3}$/.test(page)&&Number(page)>=1&&Number(page)<=100)out.set('page',String(Number(page)));if(u.searchParams.get('advanced')==='1')out.set('advanced','1');}
  }
 }catch{}
 if(/^\d{20,32}$/.test(key))out.set('listing',key);out.set('embed','ace');out.set('qa','1');return '/homes?'+out.toString();
}
