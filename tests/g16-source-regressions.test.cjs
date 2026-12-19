'use strict';
// G16 real-source regression checks. No production code is copied or altered.
const test=require('node:test'), A=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), {gunzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'..'), read=p=>fs.readFileSync(path.join(root,p));
const spec=JSON.parse(read('tests/fixtures/g16-base-cases.json'));
const ids=spec.cases.map(c=>c.test_id);
const meta=JSON.parse(read('assets/department-branch-definitions.json'));
const rows=JSON.parse(gunzipSync(read('data/pses-2024-branches/10.json.gz')));
const src=read('gc-dashboard.js').toString();
const pick=re=>{const m=src.match(re);A.ok(m,'production helper missing: '+re);return m[0]};
const code=[pick(/const branchValue=[^\n]+/),pick(/function branchRowState\([^\n]+/),pick(/function branchCell\([^\n]+/)].join('\n');
const key=(a,b)=>a.length===b.length&&a.every((v,i)=>i===0?String(v)===String(b[i]):v===b[i]);
const fromSource=expected=>{const found=rows.find(r=>key(r,expected));A.ok(found,'G16 pinned source row absent: '+JSON.stringify(expected));return found};
const fixtures={
  'G16-TC-01':[200,17,20,0,0,28,31,29,0,12,68,32,0,0,75,10],
  'G16-TC-03':[211,15,69,0,0,9999,9999,9999,9999,9999,9999,9999,9999,0,9999,0],
  'G16-TC-05':[206,5,0,null,null,null,9999,9999,9999,9999,9999,9999,9999,null,9999,null]
};
test('G16 catalogue preserves the original 22 ordered specifications',()=>{
 A.deepEqual(ids,Array.from({length:22},(_,i)=>'G16-TC-'+String(i+1).padStart(2,'0')));
 for(const c of spec.cases) { A.equal(Object.keys(c).length,12); A.ok(Object.values(c).every(v=>typeof v==='string'&&v.trim()),c.test_id); }
});
for(const lang of ['en','fr']){
 const fr=lang==='fr', supp=fr?'Supprimé':'Suppressed', zero=fr?'0 répondant • Sans objet':'0 respondents • Not applicable';
 const ctx={L:(e,f)=>fr?f:e,N:v=>String(v),missing:()=>fr?'Non publié':'Not published'};
 vm.createContext(ctx);vm.runInContext(code+';this.cell=branchCell;this.state=branchRowState;',ctx);
 test('G16-TC-01 '+lang+' genuine published zero from retained source',()=>{
  const row=fromSource(fixtures['G16-TC-01']);
  A.equal(ctx.state(row,meta),'ok'); A.equal(ctx.cell(row,meta,'AGREE'),'0'); A.equal(ctx.cell(row,meta,'MOSTNEG'),'0'); A.equal(ctx.cell(row,meta,'ANSCOUNT'),'10');
 });
 test('G16-TC-03 '+lang+' zero respondents are not percentages',()=>{
  const row=fromSource(fixtures['G16-TC-03']);
  A.equal(ctx.state(row,meta),'zero'); A.equal(ctx.cell(row,meta,'AGREE'),zero); A.equal(ctx.cell(row,meta,'MOSTPOS'),zero); A.equal(ctx.cell(row,meta,'ANSCOUNT'),'0');
 });
 test('G16-TC-05 '+lang+' suppressed source row is not zero or sentinel',()=>{
  const row=fromSource(fixtures['G16-TC-05']);
  A.equal(ctx.cell(row,meta,'AGREE'),supp); A.equal(ctx.cell(row,meta,'ANSCOUNT'),supp);
 });
}
