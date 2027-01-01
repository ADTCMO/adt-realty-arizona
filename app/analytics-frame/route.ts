// Privacy isolation: opaque sandbox, no same-origin privileges or referrer.
export const dynamic="force-dynamic";
export async function GET(){
 const body='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ADT Analytics</title><script src="/adt-tracking-frame.js?v=2" defer></script></head><body></body></html>';
 return new Response(body,{headers:{
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex,nofollow","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
  "Content-Security-Policy":"default-src 'none'; sandbox allow-scripts; script-src 'self' https://www.googletagmanager.com https://connect.facebook.net https://bzrcdn.openai.com; connect-src https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.facebook.com https://*.openai.com; img-src https://*.google-analytics.com https://*.googletagmanager.com https://*.facebook.com; frame-ancestors 'self'; form-action 'none'; base-uri 'none'",
 }});
}

