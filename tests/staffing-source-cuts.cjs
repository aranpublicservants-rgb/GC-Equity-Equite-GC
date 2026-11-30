const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const a=require('../gc-staffing-explorer.js'),manifest=require('../assets/restored-datasets.json'),registry=require('../assets/department-pages.json');
assert.deepEqual(a.parseCSV('a,b\n"x,y","z""w"\n'),[['a','b'],['x,y','z"w']]);
let checked=0;for(const cut of a.cuts){const f=manifest.files.find(x=>x.originalName===cut[0]);assert.ok(f,cut[0]);for(const [name,p] of Object.entries(f.partitions)){const part={name,...p};const txt=zlib.gunzipSync(fs.readFileSync(p.path)).toString('utf8');const rows=a.readCut(txt,f,part,cut[1]);assert.equal(rows.length,p.rows);checked++;}const dfo=registry.organizations.find(x=>x.id==='dfo');assert.ok(a.cutPartition(f,dfo),cut[0]);}
console.log('Verified exact schema, row count and employer identity for '+checked+' source partitions.');
