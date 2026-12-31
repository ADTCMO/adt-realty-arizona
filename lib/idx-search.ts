// Draft only. No credentials, MLS data or network requests.
export const EAST_VALLEY_CITIES = ["Chandler", "Gilbert", "Mesa", "Tempe", "Scottsdale", "Queen Creek", "San Tan Valley", "Phoenix", "Apache Junction", "Anthem", "Avondale", "Buckeye", "Carefree", "Cave Creek", "El Mirage", "Fountain Hills", "Gila Bend", "Glendale", "Goodyear", "Guadalupe", "Litchfield Park", "Paradise Valley", "Peoria", "Sun City", "Sun City West", "Surprise", "Tolleson", "Wickenburg", "Youngtown", "Aguila", "Arlington", "Fort McDowell", "Laveen", "Morristown", "New River", "Rio Verde", "Sun Lakes", "Tonopah", "Waddell", "Wittmann", "Arizona City", "Casa Grande", "Coolidge", "Eloy", "Florence", "Gold Canyon", "Kearny", "Maricopa", "Mammoth", "Marana", "Oracle", "Queen Valley", "Superior", "Stanfield", "San Manuel"] as const;
export const PRICE_OPTIONS = [200000,250000,300000,350000,400000,450000,500000,550000,600000,650000,700000,750000,800000,900000,1000000,1250000,1500000,2000000];
export type SearchCriteria = { city?: string; minPrice?: number; maxPrice?: number; beds?: number; baths?: number; stories?: number; pool?: "private"|"none"; garage?: number; minSqft?:number; maxSqft?:number; minYear?:number; maxYear?:number; minLotSqft?:number; minDOM?:number; mountain?:true; golf?:true; basement?:true; guestHouse?:true; waterfront?:true; rvGarage?:true };
export function parseSearchCriteria(params: Record<string,string|string[]|undefined>): { criteria: SearchCriteria; errors: string[] } {
  const criteria: SearchCriteria = {};
  const errors: string[] = [];
  const take = (field: string) => {
    const val = params[field];
    if (Array.isArray(val)) { errors.push("Choose one value for " + field + "."); return undefined; }
    return val || undefined;
  };
  const city = take("city");
  if (city) {
    const parts=city.split(",").map(v=>v.trim());
    const matched=parts.map(v=>EAST_VALLEY_CITIES.find(c=>c.toLowerCase()===v.toLowerCase()));
    if(parts.length>=1&&parts.length<=5&&matched.every(Boolean)&&new Set(matched).size===matched.length)criteria.city=matched.join(",");
    else errors.push("Choose up to five supported cities.");
  }
  for (const [field, min, max] of [["minPrice",1,25000000],["maxPrice",1,25000000],["beds",1,10],["baths",1,10],["stories",1,2],["garage",1,10],["minSqft",100,30000],["maxSqft",100,30000],["minYear",1800,2100],["maxYear",1800,2100],["minLotSqft",100,10000000],["minDOM",0,10000]] as const) {
    const raw = take(field);
    if (raw === undefined) continue;
    if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) < min || Number(raw) > max) { errors.push("Check " + field + "."); continue; }
    criteria[field] = Number(raw);
  }
  const pool = take("pool");
  if (pool === "private" || pool === "none") criteria.pool = pool;
  else if (pool) errors.push("Choose a supported pool preference.");
  if (criteria.minPrice && criteria.maxPrice && criteria.minPrice > criteria.maxPrice) errors.push("Minimum price must not exceed maximum price.");
  for(const f of ["mountain","golf","basement","guestHouse","waterfront","rvGarage"] as const){const v=take(f);if(v==="1"||v==="true")criteria[f]=true;else if(v)errors.push("Check "+f+".");}
  if(criteria.minSqft&&criteria.maxSqft&&criteria.minSqft>criteria.maxSqft)errors.push("Minimum square footage must not exceed maximum.");
  if(criteria.minYear&&criteria.maxYear&&criteria.minYear>criteria.maxYear)errors.push("From year must not exceed to year.");
  return { criteria, errors };
}
