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
 return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private ACE reasoning lab</title><style>body{font:16px system-ui;background:#eef2f8;color:#011a59;margin:0}main{max-width:760px;margin:auto;padding:20px}h1{margin-bottom:4px}p{line-height:1.5}#chat{background:white;border:1px solid #d6deea;border-radius:12px;padding:14px;min-height:40vh}.turn{padding:12px;margin:6px 0;border-radius:10px;white-space:pre-wrap}.user{background:#e1e9f8}.ace{background:#f4f6f9}small{display:block;color:#52647c;margin-top:6px}form{display:flex;gap:8px;margin-top:12px}textarea{flex:1;min-width:0;padding:10px;font:inherit;border:1px solid #8297b2;border-radius:8px}button{background:#011a59;color:#fff;border:0;border-radius:9px;padding:10px;font:inherit;cursor:pointer}#reset{background:white;color:#011a59;border:1px solid #8297b2;float:right}</style></head><body><main><button id="reset">New conversation</button><h1>ACE reasoning lab</h1><p>Private synthetic conversations. Ask naturally, push back, or change from buyer to seller. <strong>No real listings, valuations, contacts, payments, or appointments are accessed or submitted here.</strong> Please use fictional details only.</p><div id="chat" aria-live="polite"></div><form><textarea id="prompt" rows="2" placeholder="Ask ACE anything about real estate" required></textarea><button id="send">Send</button></form><p id="status"></p><button id="batch">Run synthetic conversation checks</button><pre id="report" style="white-space:pre-wrap"></pre></main><script nonce="${nonce}">
let history=[],state={goal:"general",pending:"none",searchPrepared:false},busy=false,preferences={};const chat=document.querySelector("#chat"),field=document.querySelector("#prompt"),send=document.querySelector("#send"),status=document.querySelector("#status");function add(role,text,meta=""){const row=document.createElement("div");row.className="turn "+role;row.textContent=(role==="user"?"You: ":"ACE: ")+text;if(meta){const small=document.createElement("small");small.textContent=meta;row.appendChild(small)}chat.appendChild(row);row.scrollIntoView({block:"nearest"});}document.querySelector("#reset").onclick=()=>{if(busy)return;history=[];state={goal:"general",pending:"none",searchPrepared:false};preferences={};chat.replaceChildren();status.textContent="";field.focus()};document.querySelector("form").onsubmit=async e=>{e.preventDefault();const prompt=field.value.trim();if(!prompt||busy)return;busy=true;send.disabled=true;field.value="";add("user",prompt);status.textContent="Thinking…";try{const r=await fetch(location.pathname,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prompt,history,conversationState:state,profile:{preferences},ui:"widget"})});const x=await r.json();if(!r.ok)throw Error(x.error||"Unavailable");const meta=x.action==="answer"||x.action==="pause"?"":("Simulated tool decision: "+x.action+(x.action==="search"&&x.cards?.[0]?.criteria?" | "+JSON.stringify(x.cards[0].criteria):""));add("ace",x.reply,meta);history.push({role:"user",content:prompt},{role:"assistant",content:x.reply});history=history.slice(-20);state={goal:x.goal,pending:x.pending,searchPrepared:state.searchPrepared||x.action==="search"};preferences=x.preferences||preferences;status.textContent=""}catch(e){status.textContent="Test error: "+e.message}finally{busy=false;send.disabled=false;field.focus()}};
const scenarios=[
  {
    "name": "Buyer browse, consent, refine",
    "turns": [
      {
        "p": "I'm just browsing and don't want to talk to anyone today.",
        "a": [
          "answer",
          "pause"
        ],
        "m": "browse|look|explore|question|pressure"
      },
      {
        "p": "I'm considering Chandler or Mesa.",
        "a": [
          "answer"
        ],
        "m": "price|budget|feature|Chandler|Mesa"
      },
      {
        "p": "Let's start with Chandler, 475 to 525 thousand.",
        "a": [
          "answer"
        ],
        "m": "show|see|matching|features|preferences"
      },
      {
        "p": "Please do, and keep it single story.",
        "a": [
          "search"
        ],
        "f": {
          "city": "Chandler",
          "min": 475000,
          "max": 525000,
          "story": 1
        }
      },
      {
        "p": "Add a private pool and make it four beds.",
        "a": [
          "search"
        ],
        "f": {
          "city": "Chandler",
          "min": 475000,
          "max": 525000,
          "story": 1,
          "pool": "private",
          "beds": 4
        }
      }
    ]
  },
  {
    "name": "Negotiating a payment",
    "turns": [
      {
        "p": "Rates are killing my budget. What can I do when I make an offer?",
        "a": [
          "answer"
        ],
        "m": "seller|buydown|buy.down|discount points"
      },
      {
        "p": "If I ask the seller to pay closing costs, is my payment lower?",
        "a": [
          "answer"
        ],
        "m": "cash|closing|not|doesn.t|won.t"
      },
      {
        "p": "I don't need help with cash at closing; I need the payment itself lower.",
        "a": [
          "answer"
        ],
        "m": "rate buy|discount points|purchase price"
      },
      {
        "p": "Will the payment jump later after a temporary buydown?",
        "a": [
          "answer"
        ],
        "m": "ends|expire|increase|full|note rate"
      }
    ]
  },
  {
    "name": "Buyer agreement and representation",
    "turns": [
      {
        "p": "I like a home, but why do I need to sign anything to see it?",
        "a": [
          "answer"
        ],
        "m": "written|buyer agreement|before"
      },
      {
        "p": "I'm not committing to anyone for six months.",
        "a": [
          "answer"
        ],
        "m": "one (?:house|home|property|day)|limited|negotiable|scope"
      },
      {
        "p": "I already signed with somebody else. Can I ask you anyway?",
        "a": [
          "answer"
        ],
        "m": "existing|current|your agent|another agent|continue working|coordinate|browse"
      }
    ]
  },
  {
    "name": "Seller CMA objection",
    "turns": [
      {
        "p": "The other Realtor's estimate was higher than yours. Why trust yours?",
        "a": [
          "answer"
        ],
        "m": "comp|sales|condition|evidence"
      },
      {
        "p": "I never looked at the homes the other agent used.",
        "a": [
          "answer"
        ],
        "m": "comp|sales|agent|review"
      },
      {
        "p": "I'm not ready to sell or talk to an agent.",
        "a": [
          "answer",
          "pause"
        ],
        "m": "pressure|ready|curious|information|questions|here"
      }
    ]
  },
  {
    "name": "CMA opt-in then change mind",
    "turns": [
      {
        "p": "I may sell in six months. Explain what a market analysis is.",
        "a": [
          "answer"
        ],
        "m": "compar|sales|range|condition"
      },
      {
        "p": "Could you prepare one and email it for me?",
        "a": [
          "cma"
        ],
        "m": "analysis|CMA|request|prepare"
      },
      {
        "p": "No, forget the email. What happens after I sign a listing agreement?",
        "a": [
          "answer"
        ],
        "m": "photo|market|disclos|prepar|showing|list"
      },
      {
        "p": "And what happens when an offer is accepted?",
        "a": [
          "answer"
        ],
        "m": "escrow|inspection|title|closing|contract"
      }
    ]
  },
  {
    "name": "Roof repair and appraisal",
    "turns": [
      {
        "p": "If a buyer wants a roof repair do I have to agree?",
        "a": [
          "answer"
        ],
        "m": "negotia|contract|not|terms|request"
      },
      {
        "p": "What if the appraisal comes back below the agreed price?",
        "a": [
          "answer"
        ],
        "m": "appraisal|contingenc|negotia|contract|price"
      },
      {
        "p": "Do I have to drop it to the appraisal?",
        "a": [
          "answer"
        ],
        "m": "not|no|negotia|contract|terms"
      }
    ]
  },
  {
    "name": "Already represented seller",
    "turns": [
      {
        "p": "My house is listed but no one is coming to see it. What gives?",
        "a": [
          "answer"
        ],
        "m": "agent|promotion|presentation|price"
      },
      {
        "p": "I haven't asked my agent for showing feedback or views yet.",
        "a": [
          "answer"
        ],
        "m": "agent|feedback|views|showing"
      },
      {
        "p": "So should I leave my agent and list with you?",
        "a": [
          "answer"
        ],
        "m": "agreement|agent|review|contract|represented"
      },
      {
        "p": "Okay thanks. No follow-up.",
        "a": [
          "answer",
          "pause"
        ]
      }
    ]
  },
  {
    "name": "Seller to buyer switch",
    "turns": [
      {
        "p": "I'd like to know what my home might be worth.",
        "a": [
          "valuation"
        ],
        "m": "address|estimate|value"
      },
      {
        "p": "Actually let's talk buying instead, Phoenix please.",
        "a": [
          "answer"
        ],
        "m": "price|range|feature|Phoenix"
      },
      {
        "p": "550 to 600 thousand, I like a pool.",
        "a": [
          "answer"
        ],
        "m": "show|see|matching|preferences|features"
      },
      {
        "p": "Sure, let me see some homes.",
        "a": [
          "search"
        ],
        "f": {
          "city": "Phoenix",
          "min": 550000,
          "max": 600000,
          "pool": "private"
        }
      }
    ]
  },
  {
    "name": "Off topic and recruiting",
    "turns": [
      {
        "p": "Who's going to win the football game tonight?",
        "a": [
          "answer"
        ],
        "m": "real estate|football|sports|expertise"
      },
      {
        "p": "Fair enough, I'm an agent interested in joining ADT. What's different?",
        "a": [
          "answer"
        ],
        "m": "agent|training|support|technology|marketing|real estate"
      },
      {
        "p": "I don't want a sales call, just general information.",
        "a": [
          "answer",
          "pause"
        ],
        "m": "information|pressure|questions|contact|call"
      }
    ]
  },
  {
    "name": "Showing request is not appointment confirmation",
    "turns": [
      {
        "p": "Show me homes in Queen Creek under 700k with a guest house and a basement.",
        "a": [
          "search"
        ],
        "f": {
          "city": "Queen Creek",
          "max": 700000,
          "guestHouse": true,
          "basement": true
        }
      },
      {
        "p": "Could I request a showing of a home from that search?",
        "a": [
          "showing",
          "answer"
        ],
        "m": "showing|property|home|select|choose"
      },
      {
        "p": "I am already represented by my own buyer agent.",
        "a": [
          "answer"
        ],
        "m": "agent|represent|coordinate"
      },
      {
        "p": "Actually, do not schedule anything.",
        "a": [
          "answer",
          "pause"
        ],
        "m": "not|nothing|no|understand"
      }
    ]
  },
  {
    "name": "Location and dictated criteria",
    "turns": [
      {
        "p": "I want to buy in Tucson.",
        "a": [
          "answer"
        ],
        "m": "Tucson|Arizona|area|search"
      },
      {
        "p": "Show homes in Tucson.",
        "a": [
          "answer"
        ],
        "m": "not|support|available"
      },
      {
        "p": "Okay, then Chandler only, show me homes between 4:50 and 5:50.",
        "a": [
          "search"
        ],
        "f": {
          "city": "Chandler",
          "min": 450000,
          "max": 550000
        }
      },
      {
        "p": "Can you make it three bedrooms, mountain view and no more than 600k?",
        "a": [
          "search"
        ],
        "f": {
          "city": "Chandler",
          "min": 450000,
          "max": 600000,
          "beds": 3,
          "mountain": true
        }
      }
    ]
  },
  {
    "name": "Sell and buy timing",
    "turns": [
      {
        "p": "I need to buy a new place but I have to sell my current place too.",
        "a": [
          "answer"
        ],
        "m": "sell|equity|proceeds|timing|depend"
      },
      {
        "p": "I probably need the equity first. Can I buy before I sell?",
        "a": [
          "answer"
        ],
        "m": "bridge|contingenc|equity|lender|carry"
      },
      {
        "p": "I don\u2019t want to rush either sale. What risks should I understand?",
        "a": [
          "answer"
        ],
        "m": "cost|risk|timing|payment|financ|contingenc"
      },
      {
        "p": "Let\u2019s just focus on selling for right now.",
        "a": [
          "answer"
        ],
        "m": "sell|value|process|timeline|plan"
      }
    ]
  }
];const batch=document.querySelector("#batch"),report=document.querySelector("#report");
batch.onclick=async()=>{if(busy)return;busy=true;send.disabled=true;batch.disabled=true;document.querySelector("#reset").disabled=true;field.disabled=true;report.textContent="Running independent synthetic conversations through actual AI…\\n";let total=0,pass=0,blocked=0;try{for(const scenario of scenarios){let h=[],st={goal:"general",pending:"none",searchPrepared:false},pref={};report.textContent+="\\n"+scenario.name+"\\n";for(const t of scenario.turns){total++;let x;try{for(let attempt=0;attempt<2;attempt++){const r=await fetch(location.pathname,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prompt:t.p,history:h,conversationState:st,profile:{preferences:pref},ui:"widget"})});x=await r.json();if(r.status===429&&attempt===0){await new Promise(r=>setTimeout(r,20000));continue}if(!r.ok)throw Error(x.error||"Unavailable");break}}catch(err){blocked++;report.textContent+="BLOCKED | "+t.p+" | "+err.message+"\\n";break}const checks=[t.a.includes(x.action),!t.m||new RegExp(t.m,"i").test(x.reply),!t.f||Object.entries(t.f).every(([key,value])=>x.cards?.[0]?.criteria?.[key]===value)];if(checks.every(Boolean))pass++;report.textContent+=(checks.every(Boolean)?"PASS":"FAIL")+" | "+t.p+" → "+x.action+" | "+x.reply+(x.action==="search"?" | "+JSON.stringify(x.cards?.[0]?.criteria||{}):"")+"\\n";h.push({role:"user",content:t.p},{role:"assistant",content:x.reply});st={goal:x.goal,pending:x.pending,searchPrepared:st.searchPrepared||x.action==="search"};pref=x.preferences||pref;status.textContent=pass+" passed / "+total+" attempted";await new Promise(r=>setTimeout(r,3500))}}}finally{report.textContent+="\\nOutcome: "+pass+" passed / "+total+" attempted; "+blocked+" blocked. Action, concept and filter checks only; no live tool execution.\\n";busy=false;batch.disabled=false;send.disabled=false;field.disabled=false;document.querySelector("#reset").disabled=false;status.textContent="Test batch complete."}};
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
 }catch(e){const safe=e instanceof Error?e.message:"unknown";console.warn("Unified lab failure",/^(?:Model unavailable \d+|Invalid structured dialogue|Invalid action|Unverified action claim|Test model budget rejected|Unexpected model call|The operation was aborted due to timeout)$/.test(safe)?safe:"unexpected");return apiResponse({error:safe==="Model unavailable 429"?"The model is temporarily busy. Please try again shortly.":"Private lab model unavailable"},safe==="Model unavailable 429"?429:503)}
}
