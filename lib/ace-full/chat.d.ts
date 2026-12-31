export function sanitize(body:unknown):{prompt:string;context:string;history:{role:string;content:string}[];profile:object;ui:string;idx:boolean;idxEmbedded:boolean};
export function converse(token:string,data:ReturnType<typeof sanitize>,fetcher?:typeof fetch):Promise<{reply:string;cards:unknown[]}>;
export function runTool(name:string,args:object,data:object):unknown;
export const NO_RATE_QUOTE:string;
export function mortgageRateRequest(raw:unknown):boolean;
export function noInventedRateReply(reply:unknown,prompt?:string):string;
