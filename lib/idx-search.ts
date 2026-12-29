// Draft only. No credentials, MLS data or network requests.
export const EAST_VALLEY_CITIES = ["Chandler", "Gilbert", "Mesa", "Tempe", "Scottsdale", "Queen Creek", "San Tan Valley", "Phoenix"] as const;
export const PRICE_OPTIONS = [200000,250000,300000,350000,400000,450000,500000,550000,600000,650000,700000,750000,800000,900000,1000000,1250000,1500000,2000000];
export type SearchCriteria = { city?: string; minPrice?: number; maxPrice?: number; beds?: number; baths?: number; stories?: number; pool?: "private"; garage?: number };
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
    const match = EAST_VALLEY_CITIES.find(c => c.toLowerCase() === city.toLowerCase());
    if (match) criteria.city = match; else errors.push("Choose a supported city.");
  }
  for (const [field, min, max] of [["minPrice",1,25000000],["maxPrice",1,25000000],["beds",1,10],["baths",1,10],["stories",1,2],["garage",1,10]] as const) {
    const raw = take(field);
    if (raw === undefined) continue;
    if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) < min || Number(raw) > max) { errors.push("Check " + field + "."); continue; }
    criteria[field] = Number(raw);
  }
  const pool = take("pool");
  if (pool === "private") criteria.pool = pool;
  else if (pool) errors.push("Choose a supported pool preference.");
  if (criteria.minPrice && criteria.maxPrice && criteria.minPrice > criteria.maxPrice) errors.push("Minimum price must not exceed maximum price.");
  return { criteria, errors };
}
