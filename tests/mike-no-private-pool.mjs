import {fake,ready,vm,assert} from './mike-buyer-harness.mjs';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
let count=0;
const get=(a,x)=>JSON.parse(vm.runInContext('JSON.stringify('+x+')',a.c));
const search=a=>a.events.filter(e=>e.data.type==='ace-widget-idx-link').at(-1)?.data.criteria;
for(const phrase of ["yeah I'm looking in Scottsdale and Tempe I want a single story 4 bedrooms no pool","Scottsdale or Tempe single story four bedrooms without a pool","Scottsdale Tempe area four beds single story no pool at all"]){
 const a=fake();await ready();let prev='';
 async function ask(t,reply='I have your preferences. Would you like to see matching homes now?',pending='search'){a.plans.splice(0);a.plans.push({reply,action:'answer',goal:'buyer',pending});let v=await a.ask(t),res=v.slice(prev.length);prev=v;return res;}
 await ask("I'd like to start searching for homes",'Which city or area are you interested in for your home search?','none');await ask(phrase);
 assert.equal(get(a,'buyerProfile.preferences.pool'),'none');await ask('yes');
 assert.equal(search(a).pool,'none');assert.equal(search(a).city,'Scottsdale,Tempe');assert.equal(search(a).beds,4);assert.equal(search(a).story,1);
 await ask('actually include homes with and without a pool');assert.equal(search(a).pool,undefined);
 await ask('no pool at all');assert.equal(search(a).pool,'none');
 await ask('private pool');assert.equal(search(a).pool,'private');count++;
}
const src=readFileSync(new URL('../lib/idx-search.ts',import.meta.url),'utf8');
const parser=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(src)).toString('base64'));
assert.equal(parser.parseSearchCriteria({city:'Scottsdale,Tempe',pool:'none'}).criteria.pool,'none');assert.ok(parser.parseSearchCriteria({city:'Scottsdale',pool:'community'}).errors.length);count++;
let s=readFileSync(new URL('../lib/spark-idx.ts',import.meta.url),'utf8');
s=s.replace(/import \{ EAST_VALLEY_CITIES,[^\n]+\n/,'const EAST_VALLEY_CITIES='+JSON.stringify(parser.EAST_VALLEY_CITIES)+';\n').replace(/import \{ ADVANCED_KEYS,[^\n]+\n/,'const ADVANCED_KEYS=[],advancedTerms=()=>[],resolveAdvancedOptions=()=>({}),EMPTY_ADVANCED={};\n').replace(/import \{ publicDetailMetadata,[^\n]+\n/,'const publicDetailMetadata=()=>[],publicDetailLabels=()=>({}),projectDetailFields=()=>({});\n');
const spark=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(s)).toString('base64'));
const fields=['MlsId','PropertyType','StandardStatus','City','ListPrice','ListingKey','PermitInternetYN','IDXParticipant','VOWAddressDisplayYN','ListingUpdateTimestamp','ListOfficePhone','ListOfficeEmail','ListOfficeName','BedsTotal','StoriesTotal','PoolYN'];
const profile={mlsId:'123',residentialType:'A',searchFields:['MlsId','PropertyType','StandardStatus','City','ListPrice','BedsTotal','StoriesTotal','PoolYN'],displayFields:fields,listingOfficeField:'ListOfficeName',listingAttributionField:'ListOfficePhone',approvedPhotoHosts:['example.test'],logoUrl:'https://example.test/logo.png',disclaimer:'Test only',poolFilter:{field:'PoolYN',value:true}};
const criteria={city:'Scottsdale,Tempe',beds:4,stories:1,pool:'none'};
assert.match(spark.buildSparkQuery(criteria,profile).searchParams.get('_filter'),/PoolYN Eq false/);
assert.equal(spark.buildSparkQuery(criteria,{...profile,poolFilter:{field:'PoolFeatures',value:'Private'}}),undefined);count++;
process.env.IDX_LIVE_ENABLED='1';process.env.IDX_HOSTING_CONFIRMED='1';process.env.VERCEL_ENV='production';process.env.SPARK_IDX_ACCESS_TOKEN='synthetic-only';process.env.SPARK_IDX_PROFILE=JSON.stringify(profile);
const fakeRecord=(id,pool)=>({StandardFields:{MlsId:'123',PropertyType:'A',StandardStatus:'Active',City:'Scottsdale',ListPrice:800000,ListingKey:id,PermitInternetYN:true,IDXParticipant:true,VOWAddressDisplayYN:false,ListingUpdateTimestamp:'2026-12-31T00:00:00Z',ListOfficePhone:'2025550100',ListOfficeEmail:'test@example.test',ListOfficeName:'Synthetic office',BedsTotal:4,StoriesTotal:1,PoolYN:pool},DisplayCompliance:{IDXLogo:{Type:'Uri',LogoUri:'https://example.test/logo.png'}}});
let actualQuery;
const response=await spark.searchSparkIdx(criteria,'www.adtrealtyaz.com',1,async u=>{
 let url=new URL(u);
 if(url.pathname.endsWith('/standardfields'))return {ok:true,json:async()=>({D:{Success:true,Results:[{PoolYN:{Searchable:true,Label:'Private Pool Y/N',Type:'Boolean',HasList:false,MlsVisible:['A']}}]}})};
 actualQuery=url.searchParams.get('_filter');
 return {ok:true,json:async()=>({D:{Success:true,Results:[fakeRecord('explicitNo',false),fakeRecord('explicitYes',true),fakeRecord('unknown',null),fakeRecord('missing',undefined)],Pagination:{TotalRows:4}}})};
});
assert.match(actualQuery,/PoolYN Eq false/);assert.equal(response.state,'ok');assert.deepEqual(response.cards.map(c=>c.key),['explicitNo']);count++;
console.log(JSON.stringify({passed:count,failed:0}));
