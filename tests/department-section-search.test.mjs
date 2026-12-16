import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {load} from 'cheerio';
import {sectionDocuments,pilotIds} from '../scripts/department-section-search.mjs';
const registry=JSON.parse(fs.readFileSync('assets/department-pages.json','utf8'));
test('Pilot uses real bilingual headings, exact existing anchors, bounded excerpts, unique records',()=>{
 for(const org of registry.organizations.filter(o=>pilotIds.has(o.id))){
  const html=fs.readFileSync(org.path+'index.html','utf8'),$=load(html),docs=sectionDocuments(load,html,org);
  assert.ok(docs.length>=20,org.id);
  assert.equal(new Set(docs.map(d=>d.id)).size,docs.length);
  for(const d of docs){
   const u=new URL(d.url,'https://example.invalid/'),id=decodeURIComponent(u.hash.slice(1));
   const h=$('#lang-'+d.lang).find('h2[id]').filter((_,n)=>$(n).attr('id')===id);
   assert.equal(h.length,1);assert.equal(u.searchParams.get('lang'),d.lang);
   assert.ok(d[d.lang].includes(h.text().trim().replace(/\s+/g,' ')));
   assert.equal(d[d.lang==='fr'?'en':'fr'],'');
   assert.ok((d.text||d.textFr).length<=1800);
   assert.ok(d.organizationNames.includes(org.en));
  }
  assert.ok(docs.some(d=>d.url.endsWith('#harassment')));
  assert.ok(docs.some(d=>d.url.endsWith('#harcelement')));
 }
});
test('No index records for non-pilot departments or hidden script/table cell text',()=>{
 const org=registry.organizations.find(o=>o.id==='isc');
 const html='<main><div id="lang-en"><section><h2 id="en">Evidence</h2><script>SECRET_SCRIPT</script><p hidden>SECRET_HIDDEN</p><table><caption>2024 survey</caption><tr><th scope="row">Published measure</th><td>SECRET_CELL</td></tr></table></section></div><div id="lang-fr" hidden><section><h2 id="fr">Données</h2><p>Résultats publiés</p></section></div></main>';
 const docs=sectionDocuments(load,html,org);
 assert.equal(docs.length,2);assert.match(docs[0].text,/2024 survey/);assert.match(docs[0].text,/Published measure/);
 assert.doesNotMatch(JSON.stringify(docs),/SECRET_/);
 assert.deepEqual(sectionDocuments(load,html,{...org,id:'other'}),[]);
});

test('Scoped search prioritizes matching department and language without changing global or personal guidance routing',()=>{
 const src=fs.readFileSync('gc-built-in-ai.js','utf8');
 const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {scopedDepartmentSections};})();';
 const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
 const api=new Function('window','document','URL','location','fetch','return '+body)({}, {currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang:'en'}},URL,new URL(base),()=>{throw Error('No fetch expected')});
 const docs=registry.organizations.filter(o=>pilotIds.has(o.id)).flatMap(o=>sectionDocuments(load,fs.readFileSync(o.path+'index.html','utf8'),o));
 for(const [q,lang,org,anchor] of [
  ['CRA harassment 2024','en','cra','#harassment'],
  ['Harcèlement ARC 2024','fr','cra','#harcelement'],
  ['ISC harassment 2024','en','isc','#harassment'],
  ['Harcèlement SAC 2024','fr','isc','#harcelement']
 ]){
  const hits=api.scopedDepartmentSections(docs,q,lang);
  assert.ok(hits.length,q);assert.equal(hits[0].organization,org,q);
  assert.ok(hits.every(d=>d.lang===lang&&d.organization===org),q);
  assert.ok(hits[0].url.endsWith(anchor),q);
 }
 for(const q of ['harassment','CRA','ISC and CRA harassment','CRA zxqvzz','My manager at ISC refused accommodation','I want to file a grievance at CRA'])assert.deepEqual(api.scopedDepartmentSections(docs,q,'en'),[],q);
});
