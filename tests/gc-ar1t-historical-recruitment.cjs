'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),hash=require('node:crypto'),reader=require('../assets/gc-ar1t-historical-recruitment.js');
const b=fs.readFileSync(process.argv[2]),text=b.toString('utf8');
a.equal(hash.createHash('sha256').update(b).digest('hex'),'25e0e83c294f95c773de045950dce168cb5c7d3aa2006ebeb5bba03a514d2e97');
const d=reader.parse(text),all=d.results;
a.deepEqual([all.length,d.duplicate.length,d.held.length],[159,56,6]);
a(d.held.every(r=>r.program==='RPL'));
a.equal(d.duplicate.filter(r=>r.measure==='student').length,43);
a.equal(d.duplicate.filter(r=>r.program==='PSR').length,13);
const scopes={
 '2015_2016':{student:43,appointments:29},
 '2016_2017':{student:42,appointments:29},
 '2017_2018':{student:0,appointments:16}
};
for(const [fy,ms] of Object.entries(scopes))for(const [measure,n] of Object.entries(ms)){
 const rows=reader.select(all,fy,measure);
 a.equal(rows.length,n);a(rows.every(r=>r.measure===measure));
 for(const i of [0,1]){
  const out=reader.csv(rows,i);
  a.equal(out.split('\r\n').length,n+2);
  a.match(out,i?/"Exercice","Région","Programme publié"/:/"Fiscal year","Region","Published program"/);
  a.doesNotMatch(out,/"(RPL|RLP)"/);
 }
}
a.strictEqual(reader.select(all,'2016_2017','student').find(r=>r.region[0]==='National Capital Region (NCR)'&&r.program==='FSWEP').n,'3026');
a.strictEqual(reader.select(all,'2017_2018','appointments').find(r=>r.region[0]==='National Capital Region (NCR)'&&r.program==='General recruitment').n,'18449');
a.throws(()=>reader.parse(text.replace('descdription_f','description_f')));
a.throws(()=>reader.parse(text.replace('2015_2016','2015_2017')));
console.log('GC-0203: 159 publishable source cells, 56 overlapping and six held; exact measures, all five visible views and both locales passed.');
