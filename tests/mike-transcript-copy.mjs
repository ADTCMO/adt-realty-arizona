import vm from 'node:vm';import assert from 'node:assert/strict';import fs from 'node:fs';
const source=fs.readFileSync(new URL('../public/ace-full/orb.js',import.meta.url),'utf8');
const part=source.slice(source.indexOf('// In private tests, keep transcript review'),source.indexOf("$('mobileCopyChat').onclick"));
function setup({write='ok',read='match',permission='granted',legacy=false}={}){
 const nodes=new Map();let clipboard='old transcript',download=null,rows=[['You','first'],['ACE','first answer']];
 const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',open:false,showModal(){this.open=true},close(){this.open=false;this.cb?.()},addEventListener(type,cb){this.cb=cb},focus(){},select(){this.selected=true}});return nodes.get(id)};
 const doc={getElementById:id=>id==='conversation'?{querySelectorAll:()=>rows.map(([who,t])=>({classList:{contains:()=>who==='You'},querySelector:()=>({textContent:t})}))}:null};
 const ctx={$,testerQa:true,frame:{contentDocument:doc},navigator:{clipboard:{async writeText(v){if(write==='fail')throw Error('blocked');if(write==='ok')clipboard=v;},async readText(){return read==='match'?clipboard:'old transcript'}},permissions:{async query(){return {state:permission}}}},document:{execCommand(){if(legacy){clipboard=$('aceCopyText').value;return true;}return false;},body:{append(){}},createElement(){return {click(){download={href:this.href,name:this.download}},remove(){}}}},Blob,URL:{createObjectURL(b){ctx.blob=b;return 'blob:fake'},revokeObjectURL(){}},Date,setTimeout(){}};
 vm.createContext(ctx);vm.runInContext(part,ctx);
 return {ctx,$,setRows:r=>rows=r,get clipboard(){return clipboard},get download(){return download}};
}
let checks=0;
for(const spec of [{},{write:'stale'},{permission:'prompt'},{write:'fail',legacy:true},{write:'fail',legacy:false}]){
 const h=setup(spec);vm.runInContext('openAceCopyReview()',h.ctx);assert.equal(h.$('aceCopyReview').open,true);assert.match(h.$('aceCopyText').value,/first answer/);
 await h.$('aceCopyNow').onclick();const status=h.$('aceCopyStatus').textContent;
 if(spec.write==='stale'||spec.permission==='prompt')assert.match(status,/Copy requested/);
 else if(spec.write==='fail'&&!spec.legacy)assert.match(status,/Could not copy/);
 else assert.match(status,/Copied and verified/);
 h.$('aceCopyReview').close();h.setRows([['You','second'],['ACE','fresh answer']]);vm.runInContext('openAceCopyReview()',h.ctx);assert.match(h.$('aceCopyText').value,/fresh answer/);assert.doesNotMatch(h.$('aceCopyText').value,/first answer/);
 h.$('aceCopyDownload').onclick();assert.match(h.download.name,/Ask-ACE-conversation-.*\.txt/);assert.match(await h.ctx.blob.text(),/fresh answer/);checks++;
}
console.log(JSON.stringify({passed:checks,failed:0}));
