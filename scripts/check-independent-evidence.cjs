// Independent reproducibility check. No publisher requests, no generator imports.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const json = p => JSON.parse(read(p));
const w = json('data/where-data-agree.json');
const cta = json('data/call-to-action-comparisons.json');
const cross = json('data/department-identity-crosswalk.json');
const norm = s => (s||'').normalize('NFKD').replace(/[^\x00-\x7f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const alias = new Map();
for(const o of cross.organizations){
  for(const n of [o.en,o.fr,...(o.datasetNames||[]),...Object.values(o.sources||{}).flat()]) if(n) alias.set(norm(n),o.en);
}
for(const a of cross.identityAliases||[]) alias.set(norm(a.alias),alias.get(norm(a.canonical))||a.canonical);
const canon = s => alias.get(norm(s))||s.trim();
const rows = cta.organizations;
const by = new Map(rows.map(r=>[canon(r.name_en),r]));
function csv(p){
  const ls=read(p).trim().replace(/^\uFEFF/,'').split(/\r?\n/).map(l=>[...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m=>m[1]===undefined?m[2]:m[1].replaceAll('""','"')));
  return ls.slice(1).map(r=>Object.fromEntries(ls[0].map((x,i)=>[x,r[i]])));
}
for(const [file,map] of [
 ['data/october-2026/TBS_Indigenous_subgroups_by_department_2025.csv',{first_nations_pct:'rep_fn_2025',metis_pct:'rep_mt_2025'}],
 ['data/october-2026/TBS_disability_subgroups_by_department_2024.csv',{mobility_pct:'rep_dmo_2024',deaf_hard_of_hearing_pct:'rep_ddh_2024',blind_visual_impairment_pct:'rep_dbv_2024',other_disability_pct:'rep_dot_2024'}]
]) for(const r of csv(file)){
  const o=by.get(canon(r.department_or_agency.replace(/\s*\([^)]*\)/g,'')));
  if(!o)continue;
  for(const [x,k] of Object.entries(map)) if(r[x]!==undefined&&r[x].trim()!==''&&Number.isFinite(Number(r[x])))o[k]=Number(r[x]);
}
// Pairwise midrank counts, not the generator's sorted-index ranking.
function ranks(v){return v.map(x=>1+v.filter(y=>y<x).length+(v.filter(y=>y===x).length-1)/2)}
function corr(a,b){
  const ma=a.reduce((s,x)=>s+x,0)/a.length,mb=b.reduce((s,x)=>s+x,0)/b.length;
  let xy=0,xx=0,yy=0;
  for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;xy+=x*y;xx+=x*x;yy+=y*y}
  return xx&&yy?xy/Math.sqrt(xx*yy):null;
}
// Closed-form partial correlation, rather than residualizing two rank vectors.
function adjusted(a,b){
  const tbs=k=>/^(rep_|chg_|chg2325_|ratio_)/.test(k);
  const valid=rows.filter(o=>o.size>0&&typeof o[a]==='number'&&typeof o[b]==='number'&&(!o.shared_row||!(tbs(a)||tbs(b))));
  if(valid.length<w.rules.min_orgs)return null;
  const x=ranks(valid.map(o=>o[a])),y=ranks(valid.map(o=>o[b])),z=ranks(valid.map(o=>o.size));
  const xy=corr(x,y),xz=corr(x,z)||0,yz=corr(y,z)||0,den=Math.sqrt((1-xz*xz)*(1-yz*yz));
  return xy===null||den<1e-14?null:[valid.length,Math.max(-1,Math.min(1,(xy-xz*yz)/den))];
}
// Independent Student t tail quadrature, not the generator's incomplete beta function.
const cache=new Map();
function pvalue(r,n){
  const df=n-3,theta=Math.asin(Math.abs(r)),f=t=>Math.cos(t)**(df-1);
  function integral(lo,hi){const N=2048,h=(hi-lo)/N;let s=f(lo)+f(hi);for(let i=1;i<N;i++)s+=(i%2?4:2)*f(lo+h*i);return s*h/3}
  if(!cache.has(df))cache.set(df,integral(0,Math.PI/2));
  return integral(theta,Math.PI/2)/cache.get(df);
}
const keys=Object.keys(w.measures),computed=[];
for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){
  const a=keys[i],b=keys[j];if(w.measures[a].src===w.measures[b].src)continue;
  const v=adjusted(a,b);if(v)computed.push([a,b,v[0],v[1],pvalue(v[1],v[0])]);
}
computed.sort((a,b)=>a[4]-b[4]);
let q=1;
for(let i=computed.length-1;i>=0;i--){q=Math.min(q,computed[i][4]*computed.length/(i+1));computed[i].push(q)}
const orig=new Map(w.scan.pairs.map(p=>[p.slice(0,2).join('|'),p]));
assert.equal(orig.size,w.scan.tests);
assert.equal(computed.length,w.scan.tests);
for(const p of computed){
  const key=p.slice(0,2).join('|'),o=orig.get(key);assert.ok(o,key);
  assert.equal(o[2],p[2],key+' organizations');
  assert.ok(Math.abs(o[3]-p[3])<=0.000501,key+' r');
  for(const i of [4,5])assert.ok(Math.abs(o[i]-p[i])<=Math.max(1e-12,Math.abs(o[i])*0.0051),key+' p or q');
}
assert.equal(computed.filter(p=>p[4]<0.05).length,w.scan.p05);
assert.equal(computed.filter(p=>p[5]<w.rules.clear_q).length,w.scan.clear);
console.log('PASS independent cross-source scan:',computed.length,'comparisons;',w.scan.p05,'unadjusted;',w.scan.clear,'FDR threshold.');
// Check retained NRC data against separately transcribed publisher cells.
const audit=json('docs/nrc-selected-table-source-audit-2026-11-29.json');
let total=0;
for(const section of [audit.representation,audit.staffing]){
  const source=csv(section.path);assert.equal(source.length,section.rows.length);
  for(const row of section.rows){
    const found=source.filter(x=>String(x.year||x.fiscal_year)===String(row.year)&&x.group_en===row.group&&(!row.action||x.action_en===row.action));
    assert.equal(found.length,1);
    const values=section.columns.map(k=>found[0][k]==='SUPP'?'SUPP':Number(found[0][k]));
    assert.deepEqual(values,row.values);total+=values.length;
  }
}
console.log('PASS retained NRC cells:',total);
const recourse=read('recourse/index.html');
assert.ok(recourse.includes('When grievance deadlines may be suspended'));
assert.ok(recourse.includes('Quand les délais de grief peuvent être suspendus'));
assert.ok(recourse.includes('section 62 of the Regulations'));
assert.ok(!recourse.includes('Informal help does not pause formal filing deadlines.'));
assert.ok(!recourse.includes('Le soutien informel ne suspend pas les délais des recours officiels.'));
JSON.parse(recourse.match(/<script id="data-json" type="application\/json">([\s\S]*?)<\/script>/)[1]);
console.log('PASS recourse statutory suspension and embedded JSON checks.');
