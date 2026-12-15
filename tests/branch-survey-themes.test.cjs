'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const zlib=require('node:zlib');
const model=require('../assets/branch-survey-themes.js');
const meta=JSON.parse(fs.readFileSync('assets/department-branch-definitions.json'));
const orgs=JSON.parse(fs.readFileSync('assets/department-branch-index.json'));
const read=o=>JSON.parse(zlib.gunzipSync(fs.readFileSync('data/pses-2024-branches/'+o.id+'.json.gz')));
const pairs=model.buildPairs(meta);
test('every indexed organization and all 207 published question items can be explored',()=>{
  assert.equal(Object.keys(orgs).length,66);
  assert.equal(meta.questions.length,207);
  assert.equal(pairs.length,9);
  let records=0;const supported=new Set();
  for(const o of Object.values(orgs)){
    const raw=read(o);records+=raw.length;
    const indexed=model.indexRows(raw,meta,o);
    const n=indexed.fields.ANSCOUNT;
    for(const r of raw) if(r[n]!==null&&r[n]!==''&&+r[n]>0&&+r[n]!==9999&&meta.schema.some((k,i)=>k!=='ANSCOUNT'&&r[3+i]!==null&&r[3+i]!==''&&+r[3+i]>=0&&+r[3+i]<=100))supported.add(r[2]);
  }
  assert.equal(records,1929447);
  assert.equal(supported.size,207);
  for(const [code,theme] of Object.entries({Q19g:'job',Q42:'organization',Q57_2:'retention',Q58:'harassment',Q65:'discrimination',Q72:'discrimination',Q73w:'wellbeing',Q84:'accommodation',Q93:'compensation'})) assert.equal(model.themeFor(code),theme);
});
test('only published results with a response count can be compared',()=>{
  const fields={ANSCOUNT:0,AGREE:1};
  assert.deepEqual(model.result(undefined,fields,'AGREE'),{value:null,count:null,status:'unavailable'});
  for(const x of [[null,44],[9999,12],['',12],['9999',0],[' ',5]]) assert.deepEqual(model.result(x,fields,'AGREE'),{value:null,count:null,status:'suppressed'});
  for(const x of [[29,9999],[29,''],[29,' '],[29,null]]) assert.equal(model.result(x,fields,'AGREE').status,'not-published');
  assert.deepEqual(model.result([0,88],fields,'AGREE'),{value:null,count:0,status:'no-responses'});
  assert.deepEqual(model.result([20,0],fields,'AGREE'),{value:0,count:20,status:'published'});
});
test('theme comparisons keep separate question measures and enforce both thresholds',()=>{
  const o={branches:[1,2,3,4,5].map(id=>({id}))}, sh=meta.questions.findIndex(q=>q.id==='Q58'),sd=meta.questions.findIndex(q=>q.id==='Q65');
  const pair=pairs.find(p=>p.name==='Black');
  const rows=[], count=3+meta.schema.indexOf('ANSCOUNT'), agree=3+meta.schema.indexOf('AGREE');
  for(const q of [sh,sd])for (const b of o.branches)for(const [j,d] of pair.members.entries()){
    const row=[b.id,d,q,...meta.schema.map(()=>null)];
    row[count]=b.id>=(q===sh?5:4)&&j===1?19:20;
    row[agree]=j===0?b.id*5:0;
    rows.push(row);
  }
  const indexed=model.indexRows(rows,meta,o);
  const h=model.themeRows(indexed,meta,o,pair,'harassment').find(r=>r.i===sh);
  const d=model.themeRows(indexed,meta,o,pair,'discrimination').find(r=>r.i===sd);
  assert.deepEqual([h.key,h.eligible,h.largest.branch.id,h.largest.gap],['AGREE',4,4,20]);
  assert.deepEqual([d.eligible,d.largest],[3,null]);
  assert.deepEqual(model.questionRows(indexed,o,sh,pair,'AGREE','1')[0].values.map(x=>x.value),[5,0]);
});
