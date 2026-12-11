'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),parser=require('../assets/gc-ar1p-historical-occupations.js');
const source=process.argv[2];a(source,'Pass the exact hosted original CSV');
const b=fs.readFileSync(source),s=b.toString('utf8');
a.equal(crypto.createHash('sha256').update(b).digest('hex'),'85348a891b1da6b1c564df1e59f3d3ca6c4a562186b74c593b9af091f584f780');
const all=parser.parse(s);a.equal(all.length,794);
a.equal(all.filter(r=>!r.unresolved).length,793);a.equal(all.filter(r=>r.n==='0').length,0);
const [unresolved]=all.filter(r=>r.unresolved);
a.equal(unresolved.year,'2015_2016');a.deepEqual(unresolved.occ,['EX - Executive','EX - Direction']);a.equal(unresolved.kind,1);a.equal(unresolved.n,'');
const byYear=['2015_2016','2016_2017','2017_2018'].map(y=>[0,1,2,3].map(k=>parser.select(all,y,k)));
a.equal(byYear.flat(2).length,794);
for(const j of [0,1])for(const year of byYear)for(const section of year){
 const csv=parser.exportCsv(section,j);
 a.equal(csv.split('\r\n').length,section.length+2);
 a.match(csv,j?/"Nombre publié","État"/:/"Published count","Status"/);
 if(section.some(r=>r.unresolved)){
  a.match(csv,j?/"EX - Direction","Promotions","","Valeurs contradictoires"/:/"EX - Executive","Promotions","","Conflicting values"/);
  a.doesNotMatch(csv,/"EX - (Executive|Direction)","Promotions","(717|1|718)"/);
 }
}
a.throws(()=>parser.parse(s.replace(',"Promotions",717',',"Promotions",718')));
a.throws(()=>parser.parse(s.replace('occ_group_e','occupation_en')));
console.log('GC-0199: all 12 filtered sets, 24 localized exports, publisher SHA and held key passed.');
