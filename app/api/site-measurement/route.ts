import {supabaseStore} from "../../../lib/ace-public-request";
import {measurementFields,recordMeasurement} from "../../../lib/site-measurement";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const hosts=new Set(["www.adtrealtyaz.com","adtrealtyaz.com"]);
const response=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function POST(req:Request){
 const host=req.headers.get("host")||"",origin=req.headers.get("origin");
 if(!hosts.has(host)||origin!=="https://"+host||req.headers.get("sec-fetch-site")!=="same-origin"||req.headers.get("sec-gpc")==="1"||req.headers.get("dnt")==="1")return response(403);
 if(process.env.VERCEL_ENV!=="production"||!process.env.ACE_REQUEST_SECRET||!process.env.ACE_REQUEST_SUPABASE_URL||!process.env.ACE_REQUEST_STORE_KEY)return response(503);
 if(!req.headers.get("content-type")?.startsWith("application/json"))return response(415);
 const len=req.headers.get("content-length");if(len&&(!/^\d+$/.test(len)||Number(len)>1000))return response(413);
 const reader=req.body?.getReader();if(!reader)return response(400);
 let size=0,parts:Uint8Array[]=[];
 try{for(;;){const c=await reader.read();if(c.done)break;size+=c.value.length;if(size>1000){await reader.cancel();return response(413)}parts.push(c.value);}}catch{return response(400)}finally{reader.releaseLock();}
 let raw:unknown;try{const bytes=new Uint8Array(size);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length}raw=JSON.parse(new TextDecoder().decode(bytes));}catch{return response(400)}
 const data=measurementFields(raw);if(!data)return response(400);
 try{const store=supabaseStore(process.env.ACE_REQUEST_SUPABASE_URL,process.env.ACE_REQUEST_STORE_KEY);const network=req.headers.get("x-vercel-forwarded-for")||"unknown";return response(await recordMeasurement(store,process.env.ACE_REQUEST_SECRET,network,data,Date.now())?204:429);}catch{return response(503);}
}
