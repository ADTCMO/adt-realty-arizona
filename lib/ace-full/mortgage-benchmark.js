// Published U.S. weekly average, not AZ or consumer-specific lender quotes.
// Fixed public source; no consumer information, no AI-generated rates.
export const PMMS_SOURCE='https://www.freddiemac.com/pmms';
export const VERIFIED_PMMS=Object.freeze({date:'2026-12-31',long:7.25,short:6.63,source:'Freddie Mac PMMS',url:PMMS_SOURCE});
const maxAge=10*86400000;
export function validBenchmark(b,now=Date.now()){
 if(!b||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!Number.isFinite(b.long)||!Number.isFinite(b.short)||b.long<=0||b.long>=25||b.short<=0||b.short>=25)return false;
 const date=Date.parse(b.date+'T00:00:00Z');
 return Number.isFinite(date)&&new Date(date).toISOString().slice(0,10)===b.date&&now>=date&&now-date<=maxAge;
}
export function parsePublicPMMS(html,now=Date.now()){
 if(typeof html!=='string'||html.length>2_000_000)return null;
 const t=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&(?:nbsp|thinsp);/gi,' ').replace(/\s+/g,' ');
 const date=t.match(/U\.S\. weekly mortgage rate averages as of\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
 if(!date)return null;
 const block=t.slice(date.index,date.index+450),long=block.match(/30-year Fixed-Rate Mortgage\s+(\d{1,2}(?:\.\d+)?)\s*%/i),short=block.match(/15-year Fixed-Rate Mortgage\s+(\d{1,2}(?:\.\d+)?)\s*%/i);
 if(!long||!short)return null;
 const b={date:[date[3],date[1].padStart(2,'0'),date[2].padStart(2,'0')].join('-'),long:Number(long[1]),short:Number(short[1]),source:'Freddie Mac PMMS',url:PMMS_SOURCE};
 return validBenchmark(b,now)?b:null;
}
export async function readPublicBenchmark(fetcher=fetch,now=Date.now()){
 try{
  const r=await fetcher(PMMS_SOURCE,{method:'GET',redirect:'error',headers:{Accept:'text/html'},signal:AbortSignal.timeout(4500),next:{revalidate:3600}});
  if(r.ok&&/text\/html/i.test(r.headers.get('content-type')||'')){
   const b=parsePublicPMMS(await r.text(),now);if(b)return {...b,verifiedLive:true};
  }
 }catch{}
 return validBenchmark(VERIFIED_PMMS,now)?{...VERIFIED_PMMS,verifiedLive:false}:null;
}
export function publishedBenchmarkReply(b,prompt='',now=Date.now()){
 if(!validBenchmark(b,now))return 'I don’t have a recently verified public mortgage-rate benchmark. A licensed mortgage lender can provide current rates and terms for your situation.';
 const only15=/\b15[ -]year\b/i.test(prompt)&&!/\b30[ -]year\b/i.test(prompt),only30=/\b30[ -]year\b/i.test(prompt)&&!/\b15[ -]year\b/i.test(prompt),other=/\b(?:VA|FHA|USDA|ARM|20[ -]year|adjustable)\b/i.test(prompt);
 const ranges=only15?'15-year fixed '+b.short.toFixed(2)+'%':only30?'30-year fixed '+b.long.toFixed(2)+'%':'30-year fixed '+b.long.toFixed(2)+'% and 15-year fixed '+b.short.toFixed(2)+'%';
 return (b.verifiedLive?'Freddie Mac’s U.S. weekly average':'The last verified Freddie Mac U.S. weekly average I have')+' for conventional conforming mortgages, published '+b.date+': '+ranges+'. '+(other?'This is not a benchmark for that loan program. ':'')+'For example, two buyers can receive different terms based on credit, down payment and loan program. These are public averages, not a personal rate quote.';
}
