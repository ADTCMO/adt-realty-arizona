import type { NextRequest } from 'next/server';
import { authorizedAceCookie, PRIVATE_ACE_COOKIE, type PrivateEnv } from '../../../../lib/idx-showing-auth';
import { parseSparkProfile } from '../../../../lib/spark-idx';
export const runtime='nodejs'; export const dynamic='force-dynamic';
const base='https://replication.sparkapi.com/v1';
const object=(x:unknown):Record<string,any>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,any>:{};
const safe=(x:unknown)=>typeof x==='string'&&/^[a-zA-Z0-9 _()&/:-]{1,100}$/.test(x);
export async function GET(req:NextRequest){
 if(!authorizedAceCookie(req.cookies.get(PRIVATE_ACE_COOKIE)?.value||'',req.nextUrl.origin,req.headers.get('host')||'',process.env as PrivateEnv,Date.now()))return new Response('Not found',{status:404});
 const token=process.env.SPARK_IDX_ACCESS_TOKEN,p=parseSparkProfile(process.env.SPARK_IDX_PROFILE); if(!p||!token)return new Response('Unavailable',{status:503});
 const j=async(path:string,filter?:string)=>{let u=new URL(base+path);u.searchParams.set('_mls',p.mlsId);if(filter){u.searchParams.set('_filter',filter);u.searchParams.set('_pagination','count');}try{const r=await fetch(u,{headers:{Authorization:'OAuth '+token,Accept:'application/json','User-Agent':'ADT Realty Arizona IDX'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)});return r.ok?object(await r.json()).D??{}:{status:r.status}}catch{return {status:0}}};
 const [s,c]=await Promise.all([j('/standardfields'),j('/customfields')]);
 const fields:{field:string;group?:string;label:string;searchable:boolean;visible:boolean;type:string;hasList:boolean;items?:any[]}[]=[];
 function add(k:string,v:unknown,g?:string){const f=object(v);if(!safe(k)||(g&&!safe(g))||!/pool/i.test(k+' '+String(f.Label)))return;const vv=object(f.MlsVisible).PropertyTypes||f.MlsVisible||[];fields.push({field:k,group:g,label:String(f.Label||'').slice(0,100),searchable:f.Searchable===true,visible:Array.isArray(vv)&&vv.includes(p!.residentialType),type:String(f.Type||'').slice(0,30),hasList:f.HasList===true,items:Array.isArray(f.FieldList)?f.FieldList.slice(0,20):undefined});}
 for(const item of (Array.isArray(s.Results)?s.Results:[]))for(const [k,v] of Object.entries(object(item)))add(k,v);
 for(const item of (Array.isArray(c.Results)?c.Results:[]))for(const [g,v] of Object.entries(object(item)))for(const [k,f] of Object.entries(object(object(v).Fields)))add(k,f,g);
 const out=await Promise.all(fields.slice(0,20).map(async f=>{let items=f.items;if(!items&&f.hasList&&f.visible&&f.searchable){const l=await j('/'+(f.group?'customfields':'standardfields')+'/'+encodeURIComponent(f.field)+'/FieldList');items=Array.isArray(l.Results)?l.Results.slice(0,20):[];}return {...f,items:(items||[]).map(v=>({name:String(v.Name||'').slice(0,100),value:String(v.Value||'').slice(0,100),applies:Array.isArray(v.AppliesTo)?v.AppliesTo.includes(p.residentialType):null}))}}));
 return Response.json({configuredPoolFilter:p.poolFilter,fields:out},{headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'}});
}
