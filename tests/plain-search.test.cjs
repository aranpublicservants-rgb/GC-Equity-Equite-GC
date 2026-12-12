'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const script=fs.readFileSync(path.join(root,'gc-plain-search.js'),'utf8');
const context={URL};vm.createContext(context);vm.runInContext(script,context);
const search=context.GCEPlainSearch;
const examples=[
['promotion','I keep getting passed over for promotion','Je suis toujours ignoré pour une promotion'],
['accommodation','I waited a long time for accommodation','J’ai attendu longtemps pour une mesure d’adaptation'],
['fairness','Staffing is not fair','La dotation n’est pas juste'],
['harassment','I was harassed at work','J’ai subi du harcèlement au travail'],
['language','Second language test BBB','Test de langue seconde'],
['stability','My contract keeps ending','Emploi à durée déterminée'],
['retention','I am thinking of leaving','Je pense à quitter'],
['leadership','No one like me in leadership','Personne comme moi à la direction']];
const base='https://example.invalid/GC-Equity-Equite-GC/';
for(const [id,en,fr] of examples)for(const [phrase,french] of [[en,false],[fr,true]]){
 assert.ok(search.match(phrase).some(x=>x.key===id),phrase);
 const results=search.pointers(phrase,base,french);
 assert.ok(results.length>=2,phrase);
 for(const hit of results){
  const u=new URL(hit.url);assert.equal(u.origin,'https://example.invalid');
  assert.equal(u.searchParams.get('lang'),french?'fr':'en');
  assert.ok(!u.searchParams.has('q'));
  const route=u.pathname.slice('/GC-Equity-Equite-GC/'.length);
  const file=route.endsWith('/')?route+'index.html':route;
  assert.ok(fs.existsSync(path.join(root,file)),'missing route '+route);
  assert.ok(hit.en&&hit.fr&&hit.text&&hit.textFr);
 }
}
for(const q of ['zxqv random nonsense','ISC',''])assert.equal(search.match(q).length,0);
console.log('PASS: 16 bilingual examples, 3 negative cases, canonical local destinations, language and query privacy');
