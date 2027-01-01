type Goal="buyer"|"seller"|"both"|"recruiting"|"general";
type Action="answer"|"search"|"rates"|"valuation"|"cma"|"payment"|"affordability"|"showing"|"human"|"pause";
type Pending="none"|"search"|"valuation"|"cma"|"payment"|"affordability"|"showing"|"human";
export type UnifiedInput={prompt:string;context:string;history:{role:string;content:string}[];profile:{preferences?:Record<string,unknown>;monthly?:number;saved?:number;paused?:boolean};ui:string;idx:boolean;idxEmbedded:boolean;conversationState:{goal:Goal;pending:Pending;searchPrepared:boolean}};
export type UnifiedPlan={reply:string;action:Action;goal:Goal;pending:Pending;cards:unknown[];source?:unknown};
export function unifiedInput(body:unknown):UnifiedInput;
export function unifiedConverse(token:string,data:UnifiedInput,fetcher?:typeof fetch):Promise<UnifiedPlan>;

export function boundedUnifiedGateway(base?:typeof fetch):typeof fetch;
