import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {loadVerifiedCta,CTA_SCOPE_SHA256,CTA_SCOPE_URL,CTA_SCOPE_VERSION} from '../assets/cta-source-projection.js';
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root));
const data=read('data/call-to-action-letters.json');
assert.equal(createHash('sha256').update(data).digest('hex'),CTA_SCOPE_SHA256);
const calls=[];
const projected=await loadVerifiedCta(async(url,options)=>{calls.push([url,options]);return new Response(data)});
assert.equal(calls.length,1);assert.equal(calls[0][1].cache,'no-store');assert.equal(calls[0][1].redirect,'error');assert.equal(new URL(calls[0][0]).searchParams.get('v'),CTA_SCOPE_VERSION);
assert.ok(projected.organizations.every(o=>!o.letter?.author&&!o.letter?.author_note));
const stale=structuredClone(projected);stale.organizations.find(o=>o.letter).letter.author='synthetic stale signatory';
await assert.rejects(()=>loadVerifiedCta(async()=>new Response(JSON.stringify(stale))),/scope not verified/);
const staleMoney=structuredClone(projected);staleMoney.organizations.find(o=>o.self_assessment).self_assessment.progress.push('synthetic stale $1 disclosure');
await assert.rejects(()=>loadVerifiedCta(async()=>new Response(JSON.stringify(staleMoney))),/scope not verified/);
const redirected=Object.defineProperty(new Response(data),'redirected',{value:true});
await assert.rejects(()=>loadVerifiedCta(async()=>redirected),/redirect refused/);
await assert.rejects(()=>loadVerifiedCta(async()=>new Response('',{status:404})),/source unavailable/);
const scripts=["call-to-action.js", "gc-dashboard.js", "gc-tools.js", "gc-workspace.js", "systemic-change/department-evidence.js", "systemic-change/tools.js"];
for(const p of scripts){const s=read(p).toString();assert.ok(s.includes('cta-source-projection.js?v='+CTA_SCOPE_VERSION));assert.ok(s.includes('loadVerifiedCta()'));}
assert.ok(!/le\.author(?:_note)?/.test(read('call-to-action.js').toString()));
assert.ok(!/L\.author/.test(read('gc-tools.js').toString()));
console.log('PASS CTA exact projected SHA, versioned no-store fetch, rejected stale money/signatory bytes, all six consumers pinned');

// Actual source functions with synthetic, independent responses. No original source
// contents are used for this missing-CTA boundary regression.
const vm=await import('node:vm');
const dashboard=read('gc-dashboard.js').toString();
const loadCode=dashboard.slice(dashboard.indexOf('async function load(){'),dashboard.indexOf('\nfunction findKey('));
assert.ok(loadCode.startsWith('async function load(){'));
const callsIndependent=[];
const fetchIndependent=async path=>{callsIndependent.push(path);return {ok:true,json:async()=>({published:'independent'}),text:async()=>'synthetic source'};};
// Dynamic import is intentionally unavailable in this VM. The CTA rejection must
// never fail all independent sources, and no raw CTA source request or substitute is made.
const loaded=await vm.runInNewContext(loadCode+';load()', {fetch:fetchIndependent,csvParse:v=>v});
assert.equal(loaded.cta,undefined);assert.equal(loaded.model.published,'independent');assert.equal(loaded.series.published,'independent');assert.equal(loaded.snps.published,'independent');assert.equal(loaded.pscPopulation,'synthetic source');
assert.ok(!callsIndependent.some(x=>x.includes('call-to-action-letters.json')));
await assert.rejects(()=>vm.runInNewContext(loadCode+';load()', {fetch:async p=>p==='assets/workspace-data.json'?{ok:false,status:404}:fetchIndependent(p),csvParse:v=>v}),/Unavailable source files: assets\/workspace-data.json/);
const unavailableCode=dashboard.slice(dashboard.indexOf('const ctaRecords='),dashboard.indexOf('\nfunction planFor('));
for(const french of [false,true]){
 const neutral=vm.runInNewContext(unavailableCode+`;({records:ctaRecords(),record:recordFor('Test Org'),notice:ctaUnavailable('public-cta','CTA')})`,{D:{},L:(en,fr)=>french?fr:en,sCard:(id,title,desc,body)=>({id,title,desc,body}),escape:x=>x,norm:x=>x});
 assert.equal(neutral.records.length,0);assert.equal(neutral.record,null);assert.equal(neutral.notice.id,'public-cta');assert.match(neutral.notice.body,french?/Aucun chiffre ni état documentaire/:/No Call to Action figures or document status/);assert.doesNotMatch(neutral.notice.body,/<table|\b0\b/);
}
const tool=read('gc-tools.js').toString();const snpsCode=tool.slice(tool.indexOf('function renderSnpsOrg('),tool.indexOf('\nfunction orgCards('));
assert.ok(snpsCode.startsWith('function renderSnpsOrg('));
function snpsExactProbe(name,french){
 const messages=[];const q={en:'Exact question',fr:'Question exacte',base:'Base',base_fr:'Base',dir:'neg'};const sn={orgs:{'Example Agency (A)':{all:{q:12},rac:{q:15},nonrac:{q:11}},'Library and Archives of Canada':{all:{q:17},rac:{q:19},nonrac:{q:15}}},questions:{q},period:'2025',period_fr:'2025',method:'Source',method_fr:'Source'};
 const el={getAttribute:()=>name,querySelector:()=>null};
 vm.runInNewContext(snpsCode+';renderSnpsOrg(el,sn,null)',{sn,el,mount:(el,html)=>messages.push(html),tr:(en,fr)=>french?fr:en,nkey:v=>String(v).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),SNPS_SAME:{'library and archives canada':'Library and Archives of Canada'},SN_PAIRS:[['rac','nonrac',['R','R'],['N','N'],['Pair','Paire']]],snPair:'rac',isNum:v=>typeof v==='number',isFr:()=>french,esc:x=>x,pc:x=>String(x)+'%',notPub:()=>'-',signed:x=>String(x),mark:()=>'',GAP:3,gtTable:(id,caption,headers,rows)=>'<table>'+rows.map(r=>r.cells.join('|')).join('')+'</table>'});return messages.join('');
}
for(const fr of [false,true]){
 assert.match(snpsExactProbe('Example Agency (A)',fr),/15%/);assert.match(snpsExactProbe('Library and Archives Canada',fr),/19%/);const unavailable=snpsExactProbe('Example Agency',fr);assert.doesNotMatch(unavailable,/<table|15%/);assert.match(unavailable,fr?/Aucun organisme exact/:/No exact staffing survey organization/);
}
console.log('PASS CTA rejection preserves independent dashboard sources, bilingual neutral CTA notices and exact SNPS only');
