export const PRIVATE_MODEL_REPLY:string;
export function privateModelText(value:unknown):boolean;
export function safeModelHistory(value:unknown,limit?:number,length?:number,clean?:(s:string,n:number)=>string):{role:'user'|'assistant';content:string}[];
export function safeModelInput<T extends {prompt?:unknown;context?:unknown;history?:unknown;privatePrompt?:boolean}>(data:T):T;
