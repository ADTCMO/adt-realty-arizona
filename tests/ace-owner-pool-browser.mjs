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
 const c={document,location:{origin:'https://www.adtrealtyaz.com',search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'test-uuid'},fetch:async (url,opts)=>{if(opts?.method==='POST'){let body=JSON.parse(opts.body);modelCalls.push({url,...body});const plan=plans.shift();if(!plan)throw Error('Unexpected model request '+url);return {ok:true,json:async()=>plan}}return {ok:true,json:async()=>({enabled:ai,unified:true})}},requestAnimationFrame(){},setTimeout(){return 0},clearTimeout(){},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=()=>{};vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const allText=n=>[n.textContent,...n.children.flatMap(allText)].filter(Boolean);
 return {modelCalls,plans,ask:async t=>{await vm.runInContext('ask('+JSON.stringify(t)+')',c);return allText(node('conversation')).join(' ')},events,c,node};
}
function results(a){return a.events.filter(e=>e.data.type==='ace-widget-idx-link').map(e=>JSON.parse(JSON.stringify(e.data.criteria)))}

test('Owner browser sends correct canonical criteria through removal/exclusion and repeat',async()=>{
 const a=fake();await new Promise(r=>setImmediate(r));
 const base={city:'Gilbert',min:600000,max:650000,beds:4,story:1,pool:'private'},both={...base};delete both.pool;
 const plan=(criteria,reply='Showing matching homes.')=>a.plans.push({reply,action:'search',goal:'buyer',pending:'none',cards:[{type:'idx-link',criteria}]});
 plan(base);await a.ask('Show me homes in Gilbert between 600k and 650k, four bedrooms, single story private pool');assert.deepEqual(results(a).at(-1),base);
 a.plans.push({reply:'No exclusive no-pool filter. Keeping your existing preferences.',action:'answer',goal:'buyer',pending:'none',cards:[]});
 await a.ask('only homes that do not have a pool');assert.deepEqual(a.modelCalls.at(-1).profile.preferences,base);assert.equal(results(a).length,1);
 for(const p of ['okay include houses that do not have a pool','but remove the the pool','but I want you to take the pool away is not an option']){
  plan(both,'I’ve removed the pool requirement.');await a.ask(p);assert.deepEqual(a.modelCalls.at(-1).profile.preferences,both);assert.deepEqual(results(a).at(-1),both);
 }
 assert.equal(results(a).length,4);
});
