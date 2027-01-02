// A shareable, scoped beta landing URL. Never redirects the visitor through
// the public orb: the first HTML response is the verified private beta view.
import type {NextRequest} from "next/server";
import {redeemBetaInvitation,type PrivateEnv} from "../../../../lib/idx-showing-auth";
import {fullActive} from "../../../../lib/ace-full/public-gates";
import {renderFullAce} from "../../../../lib/ace-full/public-pages";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const denied=(status:number)=>new Response("Beta invitation invalid or expired.",{status,headers:{"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","Content-Type":"text/plain; charset=utf-8"}});
export async function GET(req:NextRequest,context:{params:Promise<{invite:string}>}){
 if(!fullActive(req))return denied(404);
 if(process.env.ACE_PUBLIC_LIVE_ENABLED==="1"&&process.env.ACE_PUBLIC_REQUESTS_ENABLED==="1")return new Response(null,{status:303,headers:{"Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer",Location:"/ask-ace"}});
 const {invite}=await context.params;
 if(typeof invite!=="string"||invite.length>180)return denied(403);
 const cookie=redeemBetaInvitation(invite,req.nextUrl.origin,req.headers.get("host")||"",process.env as PrivateEnv,Date.now());
 if(!cookie)return denied(403);
 // Render the beta experience on this exact address, without redirect or
 // requiring a pre-existing cookie; subsequent same-origin chat uses the
 // newly installed expiring beta cookie. Owner privileges are never granted.
 const page=renderFullAce(req,false,false,true);
 if(page.status!==200)return denied(404);
 page.headers.append("Set-Cookie",cookie);
 return page;
}
