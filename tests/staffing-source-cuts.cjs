const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const a=require('../gc-staffing-explorer.js'),manifest=require('../assets/restored-datasets.json'),registry=require('../assets/department-pages.json');
assert.deepEqual(a.parseCSV('a,b\n"x,y","z""w"\n'),[['a','b'],['x,y','z"w']]);
const dictionaries={};for(const [year,name] of Object.entries(a.questionLists)){const file=manifest.files.find(x=>x.originalName===name);assert.ok(file,year);dictionaries[year]=a.readQuestionList(fs.readFileSync(file.path,'utf8'),file);assert.ok(dictionaries[year].size>100,year);}
const unmatched={2023:new Set(),2025:new Set()},matched={2023:new Set(),2025:new Set()};
let checked=0;for(const cut of a.cuts){const f=manifest.files.find(x=>x.originalName===cut[0]);assert.ok(f,cut[0]);for(const [name,p] of Object.entries(f.partitions)){const part={name,...p};const txt=zlib.gunzipSync(fs.readFileSync(p.path)).toString('utf8');const rows=a.readCut(txt,f,part,cut[1]);assert.equal(rows.length,p.rows);for(const row of rows){const m=dictionaries[cut[2]];if(m.has(a.questionKey(row.question))){matched[cut[2]].add(row.question);assert.ok(a.questionLabel(m,row.question,'en').length>row.question.length);assert.ok(a.questionLabel(m,row.question,'fr').length>row.question.length)}else unmatched[cut[2]].add(row.question)}checked++;}const dfo=registry.organizations.find(x=>x.id==='dfo');assert.ok(a.cutPartition(f,dfo),cut[0]);}
console.log('Verified exact schema, row count and employer identity for '+checked+' source partitions.');

for(const year of Object.keys(dictionaries)){console.log(year+' exact published question labels: '+matched[year].size+'; unmatched source codes: '+[...unmatched[year]].sort().join(', '));assert.ok(matched[year].size>0,year);}
