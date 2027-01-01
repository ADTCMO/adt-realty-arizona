// Server-side private input boundary shared by public and owner model paths.
// Browser tools handle addresses, contacts and actual borrower records. Drop
// the entire affected turn rather than risk retaining a partial identifier.
// A search price, city, target payment, or generic loan example is not a record.
export const PRIVATE_MODEL_REPLY='Please keep personal contact, property and financial details in the local tools. Nothing was submitted.';
const email=/[\w.+-]+\s*(?:@|\bat\b)\s*[\w.-]+(?:\.[a-z]{2,}|\s+dot\s+[a-z]{2,})\b/i;
const phone=/\b(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/;
const ssn=/\b\d{3}[- ]\d{2}[- ]\d{4}\b/;
const street=/\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[a-z0-9.'’-]+\s+){1,6}(?:street|st|road|rd|drive|dr|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd|terrace|ter|loop|parkway|pkwy|highway|hwy|path|row|point|pt|crossing|xing|square|sq|walk|pass|run|crescent|cres|alley|aly|vista)\b/i;
const identity=/\b(?:my name is|your name is|call me|MLS\s*(?:#|number))\b/i;
const namedIntro=/\b(?:[Ii](?:['’]m| am)|[Yy]ou(?:['’]re| are)|[Tt]his is)\s+[A-Z][a-z]+(?:[-'’][A-Z][a-z]+)?\s+[A-Z][a-z]+(?:[-'’][A-Z][a-z]+)?(?=[\s,.!;]|$)/;
const record=/\b(?:SSN|social security(?: number)?|bank account(?: number)?|routing number|credit card number|debit card number|account number|passport number|driver.s license number|taxpayer identification number)\s*(?:is|was|:|#|=|number)?\s*(?:\d|zero\b|one\b|two\b|three\b|four\b|five\b|six\b|seven\b|eight\b|nine\b)/i;
const explicitContact=/\b(?:my|our|your)\s+(?:email(?: address)?|phone(?: number)?|mobile(?: number)?|street address|home address|mailing address|address)\s+(?:is|was|would be|:)\s*(?=\S)/i;
const disclosedRecord=/\b(?:my|our|your)\s+(?:SSN|social security(?: number)?|bank account(?: number)?|routing number|credit card number|debit card number|account number|passport number|driver.s license number)\s+(?:is|was|would be)\b/i;
const financialLabel='(?:gross (?:monthly |annual )?income|monthly income|annual income|household income|income|salary|wages|credit score|(?:monthly |card |credit card |student loan |car loan |other |total )?debts?|credit card (?:balance|minimum|payment)|student loan (?:balance|payment)|car (?:payment|loan)|bank balance|savings balance|savings|(?:monthly )?debt payments?)';
const personalFinance=new RegExp('\\b(?:my|our|your|his|her|their)\\s+'+financialLabel+'\\b[^.!?;]{0,50}(?:\\$\\s*\\d|\\d{2,}|\\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:hundred|thousand)\\b)','i');
const financeRecord=new RegExp('\\b'+financialLabel+'\\s*(?::|=|is|was|of)\\s*(?:\\$\\s*)?\\d[\\d,]*(?:\\.\\d+)?\\b','i');
const recordedSavings=/\b(?:buyer|seller|borrower|visitor)\s+(?:stated|reported|provided)\s+savings\s*(?:is|:)?\s*\$?\s*\d/i;
const savingsDisclosure=/\b(?:i|we|you)\s+(?:have|have got|got)\s+(?:about\s+|roughly\s+|around\s+)?(?:\$\s*)?\d[\d,]*(?:\.\d+)?(?:\s*[kK])?\s+(?:saved|in savings|in the bank|in my account|in our account)\b/i;
const earnings=/\b(?:i|we|you|he|she|they)\s+(?:earn|make|am paid|are paid|owe|have saved|saved)\s+(?:about\s+|roughly\s+|around\s+)?(?:\$\s*\d[\d,]*(?:\.\d+)?|\d{2,}|\d,\d{3}(?:,\d{3})*|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:hundred|thousand))\b/i;
export function privateModelText(value){
 if(typeof value!=='string')return false;
 const s=value.normalize('NFKC');
 return email.test(s)||phone.test(s)||ssn.test(s)||street.test(s)||identity.test(s)||namedIntro.test(s)||record.test(s)||explicitContact.test(s)||disclosedRecord.test(s)||personalFinance.test(s)||financeRecord.test(s)||recordedSavings.test(s)||savingsDisclosure.test(s)||earnings.test(s);
}
export function safeModelHistory(value,limit=12,length=500,clean=(s,n)=>s.slice(0,n)){
 return Array.isArray(value)?value.slice(-limit).filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.content==='string'&&!privateModelText(x.content)).map(x=>({role:x.role,content:clean(x.content,length)})).filter(x=>x.content&&!privateModelText(x.content)):[];
}
// A second check at model adapter entry protects future non-route callers.
export function safeModelInput(data){
 const privatePrompt=data.privatePrompt===true||privateModelText(data.prompt);
 return {...data,privatePrompt,prompt:privatePrompt?'[private details withheld]':data.prompt,context:privateModelText(data.context)?'':data.context,history:safeModelHistory(data.history,20,550)};
}
