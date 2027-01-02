// Use platform-provided approximate country/region only. Never export IP or location.
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const h=req.headers,host=h.get("host")||"";
 const arizonaDefault=process.env.VERCEL_ENV==="production"&&["www.adtrealtyaz.com","adtrealtyaz.com"].includes(host)&&h.get("sec-fetch-site")==="same-origin"&&h.get("x-vercel-ip-country")==="US"&&h.get("x-vercel-ip-country-region")==="AZ"&&h.get("sec-gpc")!=="1"&&h.get("dnt")!=="1";
 return Response.json({arizonaDefault},{headers:{"Cache-Control":"private, no-store, max-age=0","Vercel-CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
}
