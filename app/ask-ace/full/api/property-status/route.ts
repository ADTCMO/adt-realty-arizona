import type {NextRequest} from 'next/server';
import {conversationalAceCookie,BROKER_ORIGIN,type PrivateEnv} from '../../../../../lib/idx-showing-auth';
import {searchSparkIdxAddress} from '../../../../../lib/spark-idx';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const res=(b:Record<string,unknown>,status=200)=>Response.json(b,{status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow,noarchive','Referrer-Policy':'no-referrer'}});
export async function POST(req:NextRequest){
 if(!conversationalAceCookie(req,process.env as PrivateEnv,Date.now())||req.headers.get('origin')!==BROKER_ORIGIN||req.headers.get('sec-fetch-site')!=='same-origin'||process.env.ACE_UNIFIED_OWNER_QA_ENABLED!=='1')return res({state:'unavailable'},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return res({state:'invalid'},415);
 const len=req.headers.get('content-length');if(len&&(!/^\d+$/.test(len)||Number(len)>600))return res({state:'invalid'},413);
 const reader=req.body?.getReader();if(!reader)return res({state:'invalid'},400);
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const n=await reader.read();if(n.done)break;size+=n.value.length;if(size>600){await reader.cancel();return res({state:'invalid'},413);}chunks.push(n.value);}}catch{return res({state:'invalid'},400);}finally{reader.releaseLock();}
 const buf=new Uint8Array(size);let offset=0;for(const c of chunks){buf.set(c,offset);offset+=c.length;}
 let p;try{p=JSON.parse(new TextDecoder().decode(buf));}catch{return res({state:'invalid'},400);}
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['street','city'].includes(k)))return res({state:'invalid'},400);
 const result=await searchSparkIdxAddress(p.street,p.city,req.headers.get('host')||'');
 return res(result);
}
