import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=n=>{const local=new URL('../public/ace-full/'+n,import.meta.url);return fs.readFileSync(fs.existsSync(local)?local:new URL('../../ace-full-brokerage-candidate/public/ace-full/'+n,import.meta.url),'utf8');};
function fake(ai=true){
 const messages=[],nodes=new Map(),events=[],modelCalls=[],plans=[];
 function el(tag='div'){
  return {tagName:tag.toUpperCase(),textContent:'',value:'',children:[],style:{},dataset:{},hidden:false,classList:{add(){},remove(){},contains(){return false}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelector(){return el('button')},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},scrollTo(){},scrollIntoView(){},matches(){return false},showModal(){},close(){},getBoundingClientRect(){return {top:0,bottom:0,height:0}},get lastElementChild(){return this.children.at(-1)}};
 }
 const node=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
 const document={body:el('body'),getElementById:node,createElement:el,querySelectorAll:()=>[],addEventListener(){},hidden:false};
 const parent={postMessage(data,origin){events.push({data,origin})}};
 const c={document,location:{origin:'https://www.adtrealtyaz.com',search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'test-uuid'},fetch:async (url,opts)=>{if(opts?.method==='POST'){let body=JSON.parse(opts.body);modelCalls.push({url,...body});const plan=plans.shift();if(!plan)throw Error('Unexpected model request '+url);const actual=await unifiedConverse('mock',unifiedInput(body),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(plan)}}]})}));return {ok:true,json:async()=>actual}}return {ok:true,json:async()=>({enabled:ai,unified:true})}},requestAnimationFrame(){},setTimeout(){return 0},clearTimeout(){},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=()=>{};vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const allText=n=>[n.textContent,...n.children.flatMap(allText)].filter(Boolean);
 return {modelCalls,plans,ask:async t=>{await vm.runInContext('ask('+JSON.stringify(t)+')',c);return allText(node('conversation')).join(' ')},events,c,node};
}
function results(a){return a.events.filter(e=>e.data.type==='ace-widget-idx-link').map(e=>JSON.parse(JSON.stringify(e.data.criteria)))}

test('Browser + owner server roundtrip: spoken corrections, removal, no-pool clarification, confirmation',async()=>{
 const a=fake();await new Promise(r=>setImmediate(r));
 const initial={city:'Gilbert',min:550000,max:650000,beds:4,story:1,garage:3,pool:'private',basement:true};
 const plan=(action='answer')=>a.plans.push({reply:action==='search'?'Showing homes.':'Synthetic broker reply.',action,goal:'buyer',pending:'none'});
 plan('answer');await a.ask("I'm thinking about buying a home in Gilbert");
 plan('answer');await a.ask('between 550k and 650k, four bedrooms, single story, three car garage, private pool and basement');
 plan('answer');await a.ask('yes please');assert.deepEqual(results(a).at(-1),initial);
 let exp={...initial};
 for(const [t,fn] of [
 ['okay the max is is 700,000',f=>f.max=700000],
 ['bedrooms bedrooms five',f=>f.beds=5],
 ['take the basement away',f=>delete f.basement],
 ['garage garage four cars',f=>f.garage=4],
 ['Gilbert no make that Mesa',f=>f.city='Mesa'],
 ['include houses that do not have a pool',f=>delete f.pool],
 ['take the garage away',f=>delete f.garage],
 ['add mountain views',f=>f.mountain=true],
 ['remove the the mountain views',f=>delete f.mountain]
 ]){plan();await a.ask(t);fn(exp);assert.deepEqual(a.modelCalls.at(-1).profile.preferences,exp,t);assert.deepEqual(results(a).at(-1),exp,t);}
 const n=results(a).length;
 for(const t of ['community pool only','only homes without pools','okay change my budget from $600','max price to a little higher','why do houses with more bedrooms cost more','thanks']){
  plan('search');await a.ask(t);assert.equal(results(a).length,n,t);assert.deepEqual(a.modelCalls.at(-1).profile.preferences,exp,t);
 }
});
