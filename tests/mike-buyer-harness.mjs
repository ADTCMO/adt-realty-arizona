import {unifiedInput,unifiedConverse} from '../lib/ace-full/unified-brain.js';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=n=>fs.readFileSync(new URL('../public/ace-full/'+n,import.meta.url),'utf8');
const origin='https://www.adtrealtyaz.com',key='20261229000000000000000000';
function fake({owner=true}={}){
 const models=[],plans=[],events=[],frames=[],chatListeners=[],parentListeners=[],timers=[];
 function el(tag='div'){
  return {tagName:tag.toUpperCase(),textContent:'',value:'',children:[],style:{},dataset:{},hidden:false,classList:{add(){},remove(){},contains(){return false}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelector(){return el('button')},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},scrollTo(){},scrollIntoView(){},matches(){},showModal(){},close(){},getBoundingClientRect(){return {top:0,bottom:0,height:0}},get lastElementChild(){return this.children.at(-1)}};
 }
 function doc(){const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};return {body:el('body'),getElementById:node,createElement:el,querySelectorAll:()=>[],addEventListener(){},hidden:false}}
 const parentDoc=doc(),chatDoc=doc(),homesFrame=parentDoc.getElementById('homesFrame'),aceFrame=parentDoc.getElementById('aceFrame');
 parentDoc.body.dataset.ownerQa=owner?'1':'0';parentDoc.getElementById('results').hidden=true;
 const homesWindow={location:{href:'about:blank'}};let displayed=[],detailAddress='',submitted=0,scrolled=0,loadCallback=null,formFields={},resultHeading='';
 const initForm=()=>{formFields={};for(const f of ['date','time','representation','name','contact','phone','listing','email','consent'])formFields[f]={value:f==='listing'?new URL(homesWindow.location.href).searchParams.get('listing'):f==='email'?'nigeltest@example.invalid':'',checked:false,dispatchEvent(){}};resultHeading='';};
 const form={querySelector(sel){if(sel==='button[type=submit]')return {scrollIntoView(){scrolled++}};return formFields[sel.match(/\[name=(.*?)\]/)?.[1]]},checkValidity(){return ['date','time','name','contact','representation'].every(k=>formFields[k].value)&&formFields.consent.checked},requestSubmit(){submitted++;resultHeading='Showing-request preview';loadCallback?.();}};
 homesFrame.addEventListener=(type,cb)=>{if(type==='load')loadCallback=cb};
 homesFrame.contentDocument={get URL(){return homesWindow.location.href},getElementById(id){return id==='showingForm'&&homesWindow.location.href.includes('/ask-ace/showing')&&!resultHeading?form:null},querySelector(sel){if(sel==='h1')return {textContent:resultHeading};assert.equal(sel,'article.detail #overview p.address');return detailAddress?{textContent:detailAddress}:null},querySelectorAll(sel){assert.equal(sel,'article.card > a.propertyLink');return displayed.map(c=>({getAttribute(n){assert.equal(n,'href');return c.href},querySelector(n){assert.equal(n,'p');return {textContent:c.address}}}))}};
 homesFrame.contentWindow=homesWindow;Object.defineProperty(homesFrame,'src',{get(){return homesWindow.location.href},set(v){frames.push(v);homesWindow.location.href=new URL(v,origin).href;if(homesWindow.location.href.includes('/ask-ace/showing'))initForm();}});
 const parent={postMessage(data,target){events.push({direction:'chat-parent',data,target});for(const cb of parentListeners)cb({origin,source:aceWindow,data})}};
 const aceWindow={postMessage(data,target){events.push({direction:'parent-chat',data,target});for(const cb of chatListeners)cb({origin,source:parent,data})}};
 aceFrame.contentWindow=aceWindow;aceFrame.contentDocument=chatDoc;
 const c={SpeechSynthesisUtterance:class{},speechSynthesis:{speak(){},cancel(){},getVoices(){return []}},document:chatDoc,location:{origin,search:'?widget=1'},window:null,parent,globalThis:null,URL,URLSearchParams,Intl,Number,Date,Math,performance:{now:()=>0},crypto:{randomUUID:()=> 'test-uuid'},fetch:async (url,opts)=>{if(opts?.method==='POST'){let body=JSON.parse(opts.body);models.push({url,...body});if(url!='/ask-ace/full/api/chat')throw Error('Unexpected mutation '+url);const plan=plans.shift()||{reply:'Could you tell me a little more?',action:'answer',goal:'buyer',pending:'none'};const verdict=await unifiedConverse('mock',unifiedInput(body),async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(plan)}}]})}));return {ok:true,json:async()=>verdict}}return {ok:true,json:async()=>({enabled:url.includes('cma-demo')?owner:true,unified:true})}},requestAnimationFrame(){},setTimeout(fn){timers.push(fn);return 1},clearTimeout(){},scrollTo(){},navigator:{},console};
 c.window=c;c.globalThis=c;c.addEventListener=(type,f)=>{if(type==='message')chatListeners.push(f)};c.removeEventListener=(type,f)=>{if(type==='message'){const index=chatListeners.indexOf(f);if(index>=0)chatListeners.splice(index,1)}};vm.createContext(c);
 for(const f of ['seller-valuation.js','seller-brain.js','buyer-payment.js','day2-playbook.js','day3-playbook.js','combined-move.js','idx-link.js','public-answers.js','ace.js'])vm.runInContext(read(f),c,{filename:f});
 const o={Event:class{},document:parentDoc,location:{origin,hash:'',pathname:'/ask-ace',search:''},window:null,globalThis:null,URL,URLSearchParams,setTimeout(){},clearTimeout(){},matchMedia:()=>({matches:false}),history:{replaceState(){}},console,fetch(){throw Error('no parent network')},addEventListener:(type,f)=>{if(type==='message')parentListeners.push(f)}};
 o.window=o;o.globalThis=o;vm.createContext(o);vm.runInContext(read('idx-link.js'),o);vm.runInContext(read('orb.js'),o,{filename:'orb.js'});
 const allText=n=>[n.textContent,...n.children.flatMap(allText)].filter(Boolean);
 return{models,plans,events,frames,c,o,homesWindow,homesFrame,get formFields(){return formFields},get submitted(){return submitted},get scrolled(){return scrolled},ask:async t=>{await vm.runInContext('ask('+JSON.stringify(t)+')',c);return allText(chatDoc.getElementById('conversation')).join(' ')},setCurrent(uri,cards=[],address=''){homesWindow.location.href=uri;displayed=cards;detailAddress=address;parentDoc.getElementById('results').hidden=false},parentListeners,aceWindow,timers};
}
const ready=()=>new Promise(r=>setImmediate(r));

export {fake,ready,origin,key,vm,assert};
