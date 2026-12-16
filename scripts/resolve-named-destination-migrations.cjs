'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
// Only the explicit approved retirements in the separate migration contract can retarget a frozen case.
function loadNamedDestinationContract(root,reg,dir){
 const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
 const frozen='scripts/keyword-search-named-destinations-2026-11-30.json';
 const fixture=json(frozen);
 const contract=json('scripts/keyword-search-named-destination-migrations-2026-12-15.json');
 assert.equal(contract.schema,1);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,frozen))).digest('hex'),contract.frozenFixtureSha256,'Frozen named-destination fixture changed');
 assert.equal(contract.retirements.length,2,'This contract covers only the two approved retirements');
 const migrations=new Map(),froms=new Set(),tos=new Set();
 const routePattern=/^[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
 const tupleKey=(lang,q,want)=>JSON.stringify([lang,q,want]);
 for(const {from,to,queries,publisherUrls} of contract.retirements){
  assert(routePattern.test(from)&&routePattern.test(to)&&from!==to&&!froms.has(from)&&!tos.has(to),'Retirement must name two distinct, unique literal local profile roots');
  froms.add(from);tos.add(to);
  assert(!fs.existsSync(path.join(root,from,'index.html')),'Retired profile file is still present: '+from);
  assert(!reg.organizations.some(o=>o.path===from)&&!dir.some(r=>r.path===from),'Retired profile remains in registry or directory: '+from);
  assert(reg.organizations.some(o=>o.path===to)&&dir.some(r=>r.path===to),'Missing retained profile in registry or directory: '+to);
  const profile=read(to+'index.html');
  assert.equal(queries.length,2);
  assert.deepEqual(queries.map(x=>x[0]),['en','fr']);
  assert.equal(publisherUrls.length,2);
  assert.equal(new Set(publisherUrls).size,2);
  for(const link of publisherUrls)assert.equal(new URL(link).protocol,'https:');
  for(const suffix of ['','-fr']){
   const section=profile.match(new RegExp('<section aria-labelledby="publications'+suffix+'">([\\s\\S]*?)</section>'))?.[1];
   assert(section?.includes('id="publications'+suffix+'"'),'Missing publication bookmark: '+to+'#publications'+suffix);
   for(const link of publisherUrls)assert(section.includes('href="'+link+'"'),'Publisher reference missing from '+to+'#publications'+suffix+': '+link);
  }
  for(const [lang,q] of queries){
   const key=tupleKey(lang,q,from);
   assert(!migrations.has(key)&&fixture.cases.filter(x=>tupleKey(...x)===key).length===1,'Migration must correspond to exactly one byte-for-byte frozen case: '+key);
   migrations.set(key,{from,to});
  }
 }
 const forwards=contract.forwardRetirements??[];
 assert(forwards.length<=1,'This contract permits one approved directory forward retirement');
 for(const {from,to,queries} of forwards){
  assert.equal(from,'companion-sites/');
  assert.equal(to,'website-directory/#browse');
  assert(!froms.has(from)&&!tos.has(to));
  assert(!fs.existsSync(path.join(root,from,'index.html')),'Retired forward file is still present');
  assert(!reg.organizations.some(o=>o.path===from)&&!dir.some(r=>r.path===from),'Retired forward remains indexed');
  assert(dir.some(r=>r.path==='website-directory/'),'The directory root stopped being discoverable');
  assert(/\bid="browse"/.test(read('website-directory/index.html')),'Missing canonical directory browse anchor');
  assert.deepEqual(queries,[['en','Websites and tools'],['fr','Sites Web et outils par thème']]);
  for(const [lang,q] of queries){
   const key=tupleKey(lang,q,from);
   assert(!migrations.has(key)&&fixture.cases.filter(x=>tupleKey(...x)===key).length===1,'Forward migration must match one frozen case');
   migrations.set(key,{from,to});
  }
  froms.add(from);tos.add(to);
 }
 assert.equal(migrations.size,4+2*forwards.length);
 for(const from of froms)assert(!tos.has(from),'Chained or circular migrations are not in scope');
 return {fixture, resolve(lang,q,want){return migrations.get(tupleKey(lang,q,want));}};
}
module.exports={loadNamedDestinationContract};
