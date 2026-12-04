const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('../accessibility-inclusion/publication-finder.js');
const catalogue={organizations:{'Example Department':{publications:[
 {title:'Accessibility plan 2026–2028',titleFr:'Plan d’accessibilité 2026–2028',url:'https://example.ca/plan',urlFr:'https://example.ca/fr/plan'},
 {title:'Accessibility progress report 2024',titleFr:'Rapport d’étape sur l’accessibilité 2024',url:'https://example.ca/report'},
 {title:'Accessibility plan 2026–2028',url:'https://example.ca/plan'},
 {title:'Employment equity report',url:'https://example.ca/ee'},
 {title:'Accessibility plan',url:'javascript:alert(1)'}
]}}};
const reg={organizations:[{en:'Example Department',fr:'Ministère exemple',id:'example-department',path:'example-department/'}]};
test('only accessibility publications with safe HTTPS URLs; duplicate copies do not inflate results',()=>{
 const x=F.records(catalogue,reg);assert.equal(x.length,2);assert.equal(x[0].profile,'example-department/');assert.equal(x[1].urlFr,null);
});
test('search understands accented French and English organization and publication names',()=>{
 const x=F.records(catalogue,reg);assert.equal(F.filter(x,'ministere exemple','all','fr').length,2);assert.equal(F.filter(x,'rapport etape','progress','fr').length,1);assert.equal(F.filter(x,'2026','plan','en').length,1);assert.equal(F.filter(x,'other ministry','all','en').length,0);
});
test('combined plan and progress publication is available in both categories',()=>{
 assert.ok(F.kinds('Accessibility plan and progress report').includes('plan'));assert.ok(F.kinds('Accessibility plan and progress report').includes('progress'));
});
test('unindexed organization does not receive invented profile or French name',()=>{
 const x=F.records(catalogue,{organizations:[]});assert.equal(x[0].orgFr,x[0].org);assert.equal(x[0].profile,'');
});

test('employer directory adds only missing links to the exact organization',()=>{
 const x=F.records(catalogue,reg);
 assert.deepEqual(F.directoryAdditions(x,'example-department',['https://example.ca/plan']),[[{url:'https://example.ca/fr/plan',lang:'fr',title:'Plan d’accessibilité 2026–2028'}],[{url:'https://example.ca/report',lang:'en',title:'Accessibility progress report 2024'}]]);
 assert.deepEqual(F.directoryAdditions(x,'another-department',[]),[]);
});

test('2026 accessibility audit: published bilingual tables on the accommodation page match the downloadable extract',()=>{
 const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'../accessibility-inclusion');
 const [header,...rows]=fs.readFileSync(path.join(dir,'oag-accessibility-2026.csv'),'utf8').trim().split(/\r?\n/).map(s=>s.split(','));
 assert.equal(rows.length,7);assert.equal(new Set(rows.map(r=>r[0])).size,7);assert.ok(rows.every(r=>r.length===header.length));
 const html=fs.readFileSync(path.join(__dirname,'../duty-to-accommodate/index.html'),'utf8');
 const num=(v,l)=>Number(v.replace(/[\s\u00a0\u202f%]/g,'').replaceAll(',',l==='fr'?'.':''));
 for(const l of ['en','fr']){
  const section=html.slice(html.indexOf('<section id="oag-audit-'+l+'"'),html.indexOf('<details id="access-publications-'+l+'"'));
  const tables=[...section.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)];assert.equal(tables.length,3);
  const vals=tables.map(t=>[...t[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td>(.*?)<\/td>/g)].map(x=>x[1])));
  for(const [table,start,end] of [[0,3,7],[1,9,13],[2,7,9]])assert.deepEqual(vals[table].map(r=>r.slice(0,end-start).map(x=>num(x,l))),rows.map(r=>r.slice(start,end).map(Number)));
  assert.equal((section.match(/oag-accessibility-2026\.csv/g)||[]).length,1);
 }
});
