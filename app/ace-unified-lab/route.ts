import type { NextRequest } from "next/server";
import { getVercelOidcToken } from "@vercel/oidc";
import { randomBytes } from "node:crypto";
import { unifiedInput, unifiedConverse, boundedUnifiedGateway } from "../../lib/ace-full/unified-brain.js";
import { apiResponse, privateText } from "../../lib/ace-full/public-gates";
export const runtime="nodejs";
export const dynamic="force-dynamic";
// This lab exists only in a Vercel-authenticated deployment preview. It cannot
// read any listings or RPR/CRM data, or contact anyone. Never publish on a domain.
function allowed(req:NextRequest){return process.env.VERCEL_ENV==="preview"&&Boolean(process.env.VERCEL_URL)&&req.nextUrl.origin==="https://"+process.env.VERCEL_URL&&req.headers.get("host")===process.env.VERCEL_URL}
let limit={until:0,count:0};
function take(){if(Date.now()>limit.until)limit={until:Date.now()+900000,count:0};return ++limit.count<=80;}
export async function GET(req:NextRequest){
 if(!allowed(req))return new Response("Not found",{status:404});
 const nonce=randomBytes(18).toString("base64");
 return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private ACE reasoning lab</title><style>body{font:16px system-ui;background:#eef2f8;color:#011a59;margin:0}main{max-width:760px;margin:auto;padding:20px}h1{margin-bottom:4px}p{line-height:1.5}#chat{background:white;border:1px solid #d6deea;border-radius:12px;padding:14px;min-height:40vh}.turn{padding:12px;margin:6px 0;border-radius:10px;white-space:pre-wrap}.user{background:#e1e9f8}.ace{background:#f4f6f9}small{display:block;color:#52647c;margin-top:6px}form{display:flex;gap:8px;margin-top:12px}textarea{flex:1;min-width:0;padding:10px;font:inherit;border:1px solid #8297b2;border-radius:8px}button{background:#011a59;color:#fff;border:0;border-radius:9px;padding:10px;font:inherit;cursor:pointer}#reset{background:white;color:#011a59;border:1px solid #8297b2;float:right}</style></head><body><main><button id="reset">New conversation</button><h1>ACE reasoning lab</h1><p>Private synthetic conversations. Ask naturally, push back, or change from buyer to seller. <strong>No real listings, valuations, contacts, payments, or appointments are accessed or submitted here.</strong> Please use fictional details only.</p><div id="chat" aria-live="polite"></div><form><textarea id="prompt" rows="2" placeholder="Ask ACE anything about real estate" required></textarea><button id="send">Send</button></form><p id="status"></p></main><script nonce="${nonce}">
let history=[],state={goal:"general",pending:"none",searchPrepared:false},busy=false,preferences={};const chat=document.querySelector("#chat"),field=document.querySelector("#prompt"),send=document.querySelector("#send"),status=document.querySelector("#status");function add(role,text,meta=""){const row=document.createElement("div");row.className="turn "+role;row.textContent=(role==="user"?"You: ":"ACE: ")+text;if(meta){const small=document.createElement("small");small.textContent=meta;row.appendChild(small)}chat.appendChild(row);row.scrollIntoView({block:"nearest"});}document.querySelector("#reset").onclick=()=>{if(busy)return;history=[];state={goal:"general",pending:"none",searchPrepared:false};preferences={};chat.replaceChildren();status.textContent="";field.focus()};document.querySelector("form").onsubmit=async e=>{e.preventDefault();const prompt=field.value.trim();if(!prompt||busy)return;busy=true;send.disabled=true;field.value="";add("user",prompt);status.textContent="Thinking…";try{const r=await fetch(location.pathname,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prompt,history,conversationState:state,profile:{preferences},ui:"widget"})});const x=await r.json();if(!r.ok)throw Error(x.error||"Unavailable");const meta=x.action==="answer"||x.action==="pause"?"":("Simulated tool decision: "+x.action+(x.action==="search"&&x.cards?.[0]?.criteria?" | "+JSON.stringify(x.cards[0].criteria):""));add("ace",x.reply,meta);history.push({role:"user",content:prompt},{role:"assistant",content:x.reply});history=history.slice(-20);state={goal:x.goal,pending:x.pending,searchPrepared:state.searchPrepared||x.action==="search"};preferences=x.preferences||preferences;status.textContent=""}catch(e){status.textContent="Test error: "+e.message}finally{busy=false;send.disabled=false;field.focus()}};
</script></body></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow, noarchive","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
}
export async function POST(req:NextRequest){
 if(!allowed(req))return apiResponse({error:"Not found"},404);
 if(req.headers.get("origin")!==req.nextUrl.origin||req.headers.get("sec-fetch-site")!=="same-origin"||!req.headers.get("content-type")?.includes("application/json"))return apiResponse({error:"Use the private preview page."},403);
 if(!take())return apiResponse({error:"Private test limit reached. Try later."},429);
 try{
  // Reject sensitive data before any model request. This lab never reaches
  // IDX, RPR, CRM, voice, contact, or customer-facing services.
  const raw=await req.text();if(raw.length>20000)return apiResponse({error:"Question too large"},413);
  const body=JSON.parse(raw);if(privateText(body.prompt)||privateText(body.context)||(Array.isArray(body.history)&&body.history.some((h:{content?:unknown})=>privateText(h?.content))))return apiResponse({error:"Use synthetic, nonidentifying details in this lab."},400);
  const data=unifiedInput(body);
  const token=await getVercelOidcToken();if(!token)return apiResponse({error:"AI unavailable in this preview"},503);
  const plan=await unifiedConverse(token,data,boundedUnifiedGateway());
  return apiResponse({...plan,preferences:data.profile.preferences,cards:plan.cards});
 }catch(e){const safe=e instanceof Error?e.message:"unknown";console.warn("Unified lab failure",/^(?:Model unavailable \d+|Invalid structured dialogue|Invalid action|Unverified action claim|Test model budget rejected|Unexpected model call|The operation was aborted due to timeout)$/.test(safe)?safe:"unexpected");return apiResponse({error:"Private lab model unavailable"},503)}
}
