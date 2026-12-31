import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../lib/ace-full/pages.ts',import.meta.url),'utf8');
const html=JSON.parse(page.split('export const ORB_HTML=')[1].split(';\nexport const CHAT_HTML=')[0]);
const chat=JSON.parse(page.split('export const CHAT_HTML=')[1].trim().replace(/;$/,''));
const src=readFileSync(new URL('../public/ace-full/orb.js',import.meta.url),'utf8');
test('owner mobile dock overrides legacy hidden iframe while public/desktop unchanged',()=>{
 const css=html.slice(html.indexOf('/* Owner mobile results keep'));
 assert.match(css,/@media\(max-width:720px\)/);
 assert.match(css,/body\[data-owner-qa="1"\]\.results-active \.workspace\.has-results\{grid-template-rows:auto minmax\(0,1fr\) clamp\(230px,36dvh,300px\)/);
 assert.match(css,/#aceFrame\{position:static;top:auto;left:auto;width:100%;height:auto;flex:1;min-height:0;visibility:visible;pointer-events:auto\}/);
 assert.match(css,/#mobileExpandChat:checked\)/);
 assert.match(css,/max-height:520px/);
 assert.match(html,/<iframe id="aceFrame"[^>]*allow="microphone; autoplay; screen-wake-lock"/);
 assert.match(html,/<iframe id="homesFrame"[^>]*sandbox="allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"/);
 assert.match(chat,/body\.ace-widget\.owner-mobile-results \.conversation\{[^}]*min-height:0/);
 assert.match(chat,/body\.ace-widget\.owner-mobile-results #handsFree,body\.ace-widget\.owner-mobile-results \.send\{min-height:36px/);
 assert.match(chat,/<textarea id="prompt"/);
});
function harness(owner){
 const nodes=new Map(),listeners={},messages=[],frames=[],classSet=new Set();let scrolled=0,clicks=0;
 const get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:id==='results',checked:false,dataset:{},textContent:'',value:'',classList:{add(...xs){xs.forEach(x=>classSet.add(id+':'+x))},remove(){}},addEventListener(){},removeAttribute(){},setAttribute(){},scrollIntoView(){},focus(){}});return nodes.get(id)};
 const childBody=get('chat-body'),frame=get('aceFrame');
 frame.src='/ask-ace/full/chat?widget=1';
 frame.contentDocument={body:childBody,getElementById(id){return id==='handsFree'?{click(){clicks++}}:get('child:'+id)}};
 frame.contentWindow={postMessage(x){messages.push(x)},scrollLatest(){scrolled++}};
 const body=get('body');body.dataset.ownerQa=owner?'1':'0';
 const c={document:{body,getElementById:get,querySelectorAll:()=>[],querySelector:()=>get('compact'),addEventListener(){},hidden:false},window:null,location:{origin:'https://www.adtrealtyaz.com',hash:'',pathname:'/ask-ace',search:''},globalThis:null,URL,URLSearchParams,Date,history:{replaceState(){}},localStorage:{getItem:()=>null,setItem(){}},MutationObserver:class{observe(){}disconnect(){}},setTimeout(){},clearTimeout(){},matchMedia:()=>({matches:true}),scrollTo(){},requestAnimationFrame:fn=>frames.push(fn),addEventListener:(event,fn)=>(listeners[event]??=[]).push(fn),ACE_IDX_LINK:{link:()=>({url:'https://www.adtrealtyaz.com/homes?city=Gilbert'})}};
 c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(src,c);
 return {get,frame,body,classSet,messages,frames,c,show(){for(const fn of listeners.message)fn({origin:c.location.origin,source:frame.contentWindow,data:{type:'ace-widget-idx-link',criteria:{city:'Gilbert'}}});},get scrolled(){return scrolled},get clicks(){return clicks}};
}
test('transition preserves owner child, mic, and transcript, then updates only homes URL',()=>{
 const f=harness(true),child=f.frame.contentDocument,original=f.frame.src;
 f.show();assert.equal(f.get('results').hidden,false);assert.equal(f.frame.src,original);assert.equal(f.frame.contentDocument,child);assert.ok(f.classSet.has('chat-body:owner-mobile-results'));assert.equal(f.get('mobileExpandChat').checked,false);assert.equal(f.get('compact').textContent,'Compact chat');
 assert.equal(f.get('homesFrame').src,'/homes?city=Gilbert&embed=ace&qa=1');assert.equal(f.messages.length,0);for(const fn of f.frames)fn();assert.equal(f.scrolled,1);
 f.get('chatVoice').onclick();assert.equal(f.clicks,1);
 f.show();assert.equal(f.frame.src,original);assert.equal(f.frames.length,1);assert.equal(f.messages.length,0);
});
test('public existing collapse and listing isolation remain unchanged',()=>{
 const f=harness(false);f.show();assert.equal(f.classSet.has('chat-body:owner-mobile-results'),false);assert.equal(f.get('homesFrame').src,'/homes?city=Gilbert&embed=ace');assert.equal(f.frames.length,0);
});
test('owner voice error or quota is not displayed as falsely ready',()=>{
 const f=harness(true);assert.match(vm.runInContext('ownerVoiceStatus("ACE voice is temporarily unavailable or its test limit was reached. Continue by typing.")[1]',f.c),/Voice unavailable/);
 assert.match(vm.runInContext('ownerVoiceStatus("ACE’s private voice test limit is reached. Continue by typing.")[1]',f.c),/Voice test limit reached/);
});
test('Glass Pulse design is owner-only, logo stays faint, speaking and reduced motion styles explicit',()=>{
 const css=html.slice(html.indexOf('/* Glass Pulse:'));
 assert.match(css,/body\[data-owner-qa="1"\] \.orb-wrap \.orb\{/);
 assert.match(css,/body\[data-owner-qa="1"\] \.orb img\.orb-watermark\{[\s\S]{0,250}opacity:\.17/);
 assert.match(css,/body\[data-owner-qa="1"\] \.orb-wrap\[data-state="speaking"\] \.orb\{\s*animation:glass-talk/);
 assert.match(css,/data-state="speaking"\] \.orb-wave i\{animation:glass-wave/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[\s\S]*animation:none!important/);
 assert.equal((html.match(/class="orb-watermark" src="\/adt-realty-arizona-outline.png"/g)||[]).length,2);
 assert.match(html,/id="orbVoice"[^>]*aria-label="Tap here to talk to ACE"/);
 assert.match(html,/id="chatVoice"[^>]*aria-label="Start or stop ACE voice"/);
});
test('darker sapphire crystal is a new self-contained owner-only texture and preserves compact mobile results',()=>{
 const css=html.slice(html.indexOf('/* Glass Pulse:'));
 assert.match(css,/body\[data-owner-qa="1"\] \.orb-wrap \.orb\{\s*border:[^;]+;\s*background: #071c56 url\("data:image\/webp;base64,[A-Za-z0-9+/=]+"/);
 assert.match(css,/@keyframes glass-talk\{[^}]+\}50%\{transform:scale\(1\.058\)/);
 assert.match(css,/body\[data-owner-qa="1"\] \.welcome \.orb-wrap\{width:202px/);
 assert.match(css,/data-owner-qa="1"\] \.has-results \.orb-wrap \.orb\{/);
});
