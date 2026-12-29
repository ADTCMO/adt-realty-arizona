export function sanitizeSellerBrain(body:unknown):{text:string;context:Record<string,unknown>};
export function planSellerBrain(token:string,data:ReturnType<typeof sanitizeSellerBrain>,fetcher?:typeof fetch):Promise<{action:string;reply:string}>;
