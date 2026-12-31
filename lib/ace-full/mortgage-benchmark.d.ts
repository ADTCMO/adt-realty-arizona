export type PublicMortgageBenchmark={date:string;long:number;short:number;source:string;url:string;verifiedLive?:boolean};
export const PMMS_SOURCE:string;
export const VERIFIED_PMMS:Readonly<PublicMortgageBenchmark>;
export function validBenchmark(value:unknown,now?:number):boolean;
export function parsePublicPMMS(html:unknown,now?:number):PublicMortgageBenchmark|null;
export function readPublicBenchmark(fetcher?:typeof fetch,now?:number):Promise<PublicMortgageBenchmark|null>;
export function publishedBenchmarkReply(benchmark:PublicMortgageBenchmark|null,prompt?:string,now?:number):string;
