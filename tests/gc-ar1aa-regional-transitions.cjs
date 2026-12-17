'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),hash=require('node:crypto'),p=require('../assets/gc-ar1aa-regional-transitions.js');
const b=fs.readFileSync(process.argv[2]), text=b.toString('utf8');
a.equal(hash.createHash('sha256').update(b).digest('hex'),'e502f663fedbf5b341def2a663a6afe46025e21895f26b36db13ab0fdb6c5ec2');
const rows=p.parse(text);
const ys=[...new Set(rows.map(r=>r.year))],rs=[...new Set(rows.map(r=>r.region[0]))];
a.equal(ys.length,10);a.equal(rs.length,16);
const all=ys.flatMap(y=>rs.map(r=>p.select(rows,y,r)));
a.equal(all.length,160);a.equal(all.flat().length,2255);
a.equal(rows.filter(x=>x.n==='0').length,0);
a.equal(p.select(rows,'2015-2016','National Capital Region (NCR)').length,14);
const n=p.select(rows,'2024-2025','National Capital Region (NCR)');
a.equal(n.length,25);
const before=n.find(x=>x.prior[0]==='Specified Term'&&x.after[0]==='Indeterminate');
a(before);
for(const r of all)for(const i of [0,1]){
 const csv=p.csv(r,i);a.equal(csv.split('\r\n').length,r.length+2);
 a.match(csv,i?/"Nombre d’activités publié"/:/"Published activity count"/);
}
a.deepEqual(p.select(rows,'2024-2025','All regions'),[]);
a.throws(()=>p.parse(text.replace('geo_region_e','region_en')));
a.throws(()=>p.parse(text.replace(',631\r',',X\r')));
a.throws(()=>p.parse(text.replace(/[^\r\n]+\r\n[^\r\n]+\r\n/,e=>e.split('\r\n')[0]+'\r\n')));
console.log('GC-0209: 2,255 exact source values in 160 scopes; 320 localized CSV views, disallowed tokens and key checks passed.');
