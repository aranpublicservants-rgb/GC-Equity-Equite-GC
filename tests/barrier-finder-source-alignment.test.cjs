'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const T=JSON.parse(read('data/tbs-departmental-representation-2017-2025.json'));
const W=JSON.parse(read('data/tbs-women-departmental-2025.json'));
const src=read('barrier-finder.js');
const init="if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load);else load();";
assert.equal(src.split(init).length,2);
function model(lang='en',t=T,w=W){
 const context={document:{documentElement:{lang}},window:{},MutationObserver:class{observe(){}},input:{t,w}};
 vm.createContext(context);
 vm.runInContext(src.replace(init,`T=input.t;W=input.w;
 globalThis.model={womenDeptRecord,deptCell,deptTotalRow,quote,state,deptRows,deptCsv};
 save=(name,rows)=>{globalThis.exported={name,rows};};`),context);
 return context;
}
test('all 72 2025 source identities match exactly, with the same published population',()=>{
 const {model:m}=model();
 assert.equal(Object.keys(T.orgs).length,Object.keys(W.orgs).length);
 const matched=new Set();
 for(const [name,record] of Object.entries(T.orgs)){
  const expected=W.orgs[name]||W.orgs[record.labels?.['2025']];
  assert.ok(expected,name);
  assert.equal(m.womenDeptRecord(name,'2025'),expected,name);
  matched.add(expected);
 }
 assert.equal(matched.size,Object.keys(W.orgs).length);
});
test('the three formerly missing organization results and total preserve exact published values',()=>{
 const {model:m}=model();
 for(const [name,pop,rep,wfa,gap] of [
  ['Royal Canadian Mounted Police (public service employees)',10822,69.8,64.2,5.6],
  ['Western Economic Diversification Canada (incl. PacifiCan and PrairiesCan)',476,60.7,49.2,11.5],
  ['Office of the Secretary to the Governor General',140,62.9,54.7,8.2],
  ['Public Service',266935,56.8,54.9,1.9]
 ]){
  const c=m.deptCell(name,'w','2025');
  assert.equal(c.pop,pop);assert.equal(c.rep,rep);assert.equal(c.wfa,wfa);assert.equal(c.gap,gap);
  assert.equal(m.womenDeptRecord(name,'2024'),null);
 }
 const w=JSON.parse(JSON.stringify(W));w.orgs['Royal Canadian Mounted Police (RCMP)'].population++;
 assert.equal(model('en',T,w).model.womenDeptRecord('Royal Canadian Mounted Police (public service employees)','2025'),null);
 assert.equal(m.deptCell('Public Service','b','2025').gap,null);
});
test('filtered exports include the same all-organization total and numeric gaps in both languages',()=>{
 for(const lang of ['en','fr']){
  const ctx=model(lang),m=ctx.model;m.state.group='women';m.state.find='Royal Canadian Mounted Police';m.state.size=0;m.deptCsv();
  const rows=ctx.exported.rows;
  assert.equal(rows.length,m.deptRows().length+2);
  assert.equal(rows[1][0],m.deptTotalRow().info.label);
  assert.equal(rows[1][2],266935);
  assert.equal(rows[1][3],151528);
  assert.equal(rows[1][4],56.8);
  assert.equal(rows[1][5],54.9);
  assert.equal(rows[1][6],1.9);
  assert.equal(m.quote(-3),'"-3"');
  assert.equal(m.quote(0),'"0"');
  assert.equal(m.quote('=1+1'),'"\'=1+1"');
  assert.equal(m.quote('-3'),'"\'-3"');
 }
});
