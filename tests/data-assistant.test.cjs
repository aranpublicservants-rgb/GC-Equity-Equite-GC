const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),F=require('../gc-data-assistant-flow.js'),root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p))),data=read('assets/assistant-catalogue.json');
test('every registered source remains discoverable and the compressed catalogue matches',()=>{const h=read('assets/hosted-datasets.json'),a=read('assets/added-sources.json'),r=read('assets/restored-datasets.json'),psc=read('data/psc/catalogue.json'),paths=new Set(data.datasets.map(e=>e.path));assert.equal(paths.size,data.datasets.length);for(const f of read('dfo/data/catalogue.json').files)assert.ok(paths.has('dfo/'+f.path),'DFO source missing: '+f.path);assert.ok(data.datasets.some(e=>e.path==='explorer.html'&&e.scopes.includes('org')&&!e.scopes.includes('public')));for(const f of [...Object.values(h.hostedAdditional).flat(),...psc.files,...a.packages.flatMap(p=>p.files),...r.files])assert.ok(paths.has(f.path||'partitioned:'+f.originalName),f.path||f.originalName);assert.deepEqual(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'assets/assistant-catalogue.json.gz')))),data);for(const f of read('dfo/data/catalogue.json').files.filter(f=>/snps-20/.test(f.sourceFile))){const e=data.datasets.find(e=>e.path==='dfo/'+f.path);assert.ok(e.topics.includes('experience')&&e.topics.includes('staffing'),'Survey topics: '+e.en);assert.ok(!e.topics.includes('representation'),'Survey is not workforce representation: '+e.en);}assert.equal(F.results(data,{}).length,data.datasets.length);assert.ok(data.datasets.length>250);});
test('every topic supports adaptive questions, early stopping and changed answers',()=>{for(const topic of F.topics)for(const scope of ['public','org']){let a=F.set({},'scope',scope);if(scope==='org'){assert.equal(F.next(a).id,'organization');a=F.set(a,'organization','Fisheries and Oceans Canada');}assert.ok(F.results(data,a).length>0);a=F.set(a,'topic',topic.id);let i=0;while(F.next(a)){const q=F.next(a);a=F.set(a,q.id,q.options.at(-1).id);assert.ok(++i<8);}assert.ok(F.results(data,a).every(m=>m.entry.scopes.includes(scope)));}let a=F.set({scope:'org',organization:'Fisheries and Oceans Canada',topic:'representation',group:'b',detail:'executives'},'topic','plans');assert.equal(a.group,undefined);assert.equal(a.detail,undefined);a=F.set(a,'scope','public');assert.equal(a.organization,undefined);});
test('department results cannot substitute a national total or another employer',()=>{const e={scopes:['public'],path:'national.csv',topics:['representation'],groups:['b'],details:[]};assert.equal(F.match(e,{scope:'org',organization:'Fisheries and Oceans Canada'}),null);const csv=F.parseCSV('Organization,Value,Note\r\nFisheries and Oceans Canada,x,"Suppressed, not zero"\r\nHealth Canada,30,Published\r\nFisheries and Oceans Canada Total,20,Published\r\nFederal Public Service,50,National\r\n');const rows=F.organizationRows(csv,{organization:'Fisheries and Oceans Canada',field:'Organization'});assert.equal(rows.length,2);assert.equal(rows[0][1],'x');assert.equal(rows[0][2],'Suppressed, not zero');assert.ok(rows.every(r=>!['Health Canada','Federal Public Service'].includes(r[0])));assert.throws(()=>F.organizationRows(csv,{organization:'Fisheries and Oceans Canada',field:'missing'}));});
test('source paths, bilingual labels, aliases and CSV exports remain valid',()=>{for(const e of data.datasets){assert.ok(e.id&&e.en&&e.fr&&e.scopes.length&&e.topics.length&&e.source,e.path);assert.ok(e.path.startsWith('partitioned:')||fs.existsSync(path.join(root,e.path)),e.path);}assert.ok(data.aliases.some(a=>a.en==='Fisheries and Oceans Canada'&&a.names.includes('Pêches et Océans Canada')));assert.equal(F.csvCell('=1+1'),'"\'=1+1"');assert.equal(F.csvCell('x'),'"x"');assert.equal(F.csvCell('-3'),'"-3"');});

test('register catalogue entries preserve original provenance and translated labels',()=>{
 const register=new Map(read('data/public-source-register-2026-11-24.json').entries.map(e=>[e.id,e]));
 const coverage=new Map(read('data/source-register-status.json').rows.map(e=>[e.id,e]));
 const indexed=new Map(data.datasets.map(e=>[e.path,e]));
 const entries=read('assets/hosted-datasets.json').hostedAdditional.register||[];
 assert.ok(entries.length>0,'Register catalogue is empty');
 for(const f of entries){
  const source=register.get(f.registerId), status=coverage.get(f.registerId), e=indexed.get(f.path);
  assert.ok(source&&status&&status.approved&&!status.excluded&&e,f.path);
  if(source.source)assert.equal(e.source,source.source,f.path);
  if(source.period)assert.equal(e.period[0],source.period,f.path);
  if(source.publisher)assert.equal(e.publisher[0],source.publisher,f.path);
  if(/^GC-03(8[1-4]|89|9[0-3]|9[5-9])$|^GC-04(0[0179]|1[167]|2[23])$/.test(f.registerId)){
   assert.notEqual(e.en,e.fr,'Missing French title: '+f.path);
   assert.notEqual(e.publisher[0],e.publisher[1],'Missing French publisher: '+f.path);
  }
 }
});

test('employer-specific register data and NRC transcriptions cannot substitute public totals or other employers',()=>{
 const datasets=new Map(data.datasets.map(e=>[e.path,e]));
 const entries=read('assets/hosted-datasets.json').hostedAdditional.register||[];
 const scopes=new Map([
  ...['GC-0381','GC-0382','GC-0383','GC-0384','GC-0423'].map(id=>[id,'Communications Security Establishment']),
  ...['GC-0389','GC-0390','GC-0391','GC-0392','GC-0393','GC-0422'].map(id=>[id,'Canadian Security Intelligence Service']),
  ...Array.from({length:7},(_,i)=>['GC-'+String(395+i).padStart(4,'0'),'Canada School of Public Service']),
  ['GC-0407','Veterans Affairs Canada'],['GC-0409','National Defence'],['GC-0411','National Defence'],['GC-0416','Shared Services Canada']
 ]);
 function check(e,org){
  assert.equal(e.organizationScope,org,e.path);
  assert.deepEqual(e.scopes,['org'],e.path);
  assert.ok(F.match(e,{scope:'org',organization:org}),e.path);
  assert.equal(F.match(e,{scope:'public'}),null,e.path);
  assert.equal(F.match(e,{scope:'org',organization:'Health Canada'}),null,e.path);
 }
 for(const f of entries)if(scopes.has(f.registerId))check(datasets.get(f.path),scopes.get(f.registerId));
 for(const p of ['data/nrc-ee-representation-2022-2025.csv','data/nrc-ee-staffing-2024-2025.csv']){
  const e=datasets.get(p);check(e,'National Research Council of Canada');assert.equal(e.kind,'extract');
 }
});

test('reviewed legal names resolve to one selector choice and preserve published source labels',()=>{
 const alias=new Map();
 for(const a of data.aliases)for(const n of [a.en,...a.names])alias.set(F.normalize(n),a.en);
 const key=n=>F.normalize(alias.get(F.normalize(n))||n);
 for(const [canonical,variants] of [
  ['Health Canada',['Department of Health','Santé Canada']],
  ['National Defence',['Department of National Defence','Ministère de la Défense nationale']],
  ['Department of Justice Canada',['Justice Canada (Department of)','Department of Justice']],
  ['Department of Finance Canada',['Finance Canada','Department of Finance']],
  ['National Research Council of Canada',['National Research Council Canada']]
 ]){
  assert.equal(data.organizations.filter(o=>key(o.en)===key(canonical)).length,1,canonical);
  for(const variant of variants)assert.equal(key(variant),key(canonical),variant);
 }
 const source=F.parseCSV('Department,Value\nDepartment of Health,7\nPublic Health Agency of Canada,8\nHealth Canada,9\n');
 assert.deepEqual(F.organizationRows(source,{organization:'Health Canada',field:'Department'},key),[['Department of Health','7'],['Health Canada','9']]);
 assert.notEqual(key('Health Canada'),key('Public Health Agency of Canada'));
 assert.notEqual(key('National Defence'),key('Canadian Armed Forces'));
 assert.notEqual(key('Indigenous Services Canada'),key('Crown-Indigenous Relations and Northern Affairs Canada'));
});

test('large CSV preview handles chunk boundaries, accents, quotes and organization scope',async()=>{
 const csv='\ufeffDepartment,Question,Value,Note\r\nHealth Canada,Q1,99,Published\r\nFisheries and Oceans Canada,Q65,x,"Libellé ""français"", line\r\nwrapped"\r\nPêches et Océans Canada,Q26,7,Published\r\nFederal Public Service,Q65,55,National\r\nFisheries and Oceans Canada Total,Q65,8,Published';
 const bytes=new TextEncoder().encode(csv);
 const stream=()=>new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}});
 const coverage={organization:'Fisheries and Oceans Canada',field:'Department'},key=n=>F.normalize(n)==='pechesetoceanscanada'?'fisheriesandoceanscanada':F.normalize(n);
 const baseline=F.organizationRows(F.parseCSV(csv),coverage,key);
 assert.deepEqual(await F.previewCSV(stream(),coverage,{key}),{head:['Department','Question','Value','Note'],rows:baseline,truncated:false});
 const preview=await F.previewCSV(stream(),coverage,{key,limit:1});assert.equal(preview.truncated,true);assert.deepEqual(preview.rows,baseline.slice(0,1));
 assert.deepEqual((await F.previewCSV(stream(),coverage,{key,query:'Libellé français'})).rows,baseline.slice(0,1));
 assert.deepEqual((await F.previewCSV(stream(),coverage,{key,query:'Q26'})).rows,baseline.slice(1,2));
 assert.equal((await F.previewCSV(stream(),coverage,{key,query:'Q404'})).truncated,false);
 await assert.rejects(F.previewCSV(stream(),{...coverage,field:'Missing'},{key}),/organization field missing/);
});

test('large CSV preview stops reading when it hits the result budget',async()=>{
 let cancelled=false,i=0;
 const byte=s=>new TextEncoder().encode(s);
 const stream=new ReadableStream({
  pull(c){if(i++>4)throw Error('reader failed to stop');c.enqueue(byte(i===1?'Question,Value\n':'Q1,2\n'));},
  cancel(){cancelled=true;}
 });
 assert.deepEqual(await F.previewCSV(stream,{}, {limit:1}),{head:['Question','Value'],rows:[['Q1','2']],truncated:true});
 assert.ok(cancelled);
});

test('known archived PSES files retain Windows-1252 punctuation and accented text',async()=>{
 const source='data/open-canada-2026-11/pses-2018/2018_PSES_SAFF_Subset-1_Sous-ensemble-1.csv.gz';
 assert.equal(F.archiveEncoding(source),'windows-1252');
 assert.equal(F.archiveEncoding('data/open-canada-2026-11/other.csv.gz'),'utf-8');
 const stream=new ReadableStream({start(c){c.enqueue(Uint8Array.from(Buffer.from('Question,Value\nDid you?,\xe9\x92','latin1')));c.close();}});
 assert.deepEqual((await F.previewCSV(stream,{}, {encoding:F.archiveEncoding(source)})).rows,[['Did you?','é’']]);
});

test('large archive indexes include employers beyond the sampled first rows',()=>{
 const org='Fisheries and Oceans Canada',find=p=>data.datasets.find(e=>e.path===p);
 for(const suffix of ['pses-2024/subset-1-sous-ensemble-1.csv.gz','snps-2018/CFPPSC_SNPS08.csv.gz','snps-2021/CFPPSC_SNPS08.csv.gz']){
  const e=find('data/open-canada-2026-11/'+suffix);
  assert.ok(F.resolve(e,{scope:'org',organization:org}),suffix);
  assert.equal(F.resolve(e,{scope:'org',organization:'Fictitious employer for regression tests'}),null);
 }
});
