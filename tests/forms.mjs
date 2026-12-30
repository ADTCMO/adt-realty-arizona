import test from 'node:test';
import assert from 'node:assert/strict';
import {FORMS,findForms,formsGuidance,SOURCES,REVIEWED} from '../lib/ace-full/az-forms.js';
import {formsGuidance as playbookGuidance} from '../lib/ace-full/az-forms.js';
const byId=id=>FORMS.find(x=>x.id===id);
test('Catalog structural integrity, unique forms and public education source URLs',()=>{
 assert.equal(FORMS.length,100);assert.equal(new Set(FORMS.map(f=>f.id)).size,100);
 for(const f of FORMS){assert.equal(f.verifiedOn,REVIEWED);assert(f.title&&f.revision&&f.summary&&f.aliases.length);assert(f.sources.length);for(const url of f.sources){assert.match(url,/^https:\/\/(?:www\.|dev\.)?aaronline\.com\/|^https:\/\/armls\.com\//);assert(!url.includes('.pdf'));}}
});
for(const f of FORMS)test('Retrieve '+f.id,()=>assert(findForms(f.aliases[0]).some(x=>x.id===f.id),f.aliases[0]));
for(const [prompt,id] of [
 ['What is a BINSR?','binsr'],['What is a SPDS?','spds'],['What is commercial BINSR?','commercial-binsr'],['SPDS for vacant land?','land-spds'],
 ['What is a buyer broker agreement?','bba-exclusive'],['Can I sign a one showing agreement?','bba-show'],
 ['What is a solar lease?','solar'],['What is the HOA addendum?','hoa'],['Does ERAS have to be signed?','eras'],
 ['Is there a builder contract?','builder-contract'],['What is a cure notice?','cure'],['What is a security deposit accounting?','deposits']
])test('Natural form query '+prompt,()=>{assert.equal(findForms(prompt)[0]?.id,id);assert.match(playbookGuidance(prompt),new RegExp(byId(id).title.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')));});
test('Version and legal limitations visible through actual ACE guidance entry',()=>{
 const g=playbookGuidance('Does ERAS have to be signed?');assert.match(g,/November 25, 2026/);assert.match(g,/no longer required/);assert(g.includes(SOURCES.erasUpdate));
 const h=playbookGuidance('What is the HOA addendum?');assert.match(h,/November 2026/);assert(h.includes(SOURCES.hoaUpdate));
 const rpc=playbookGuidance('What is the residential resale purchase contract?');assert.match(rpc,/February 2026/);assert.match(rpc,/signed contract|signed selections/);
 const aff=playbookGuidance('What is an affidavit of disclosure?');assert.match(aff,/conflicting|disagree/);
 const builder=playbookGuidance('What is a builder contract?');assert.match(builder,/removed October 3, 2015/);assert.match(builder,/Do not claim an AAR new-build form is current/);
});
test('No blank forms, deadlines, or unrelated home-search interference',()=>{
 for(const s of ['Send me a blank BINSR','Copy the exact clause in the purchase contract','Which forms do I need for Arizona real estate?']){const g=formsGuidance(s);assert.match(g,/No blank form|No sufficiently specific form/);assert.match(g,/not.*deadline|deadlines from memory/i);}
 assert.equal(formsGuidance('Show homes in Chandler under $500k with private pools'),'');
 assert.equal(formsGuidance('What mortgage rate can I get?'),'');
 assert.equal(formsGuidance('Thanks, bye'),'');
});
