'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const root=process.env.GCE_SSC_SOURCE_BASE||path.join(__dirname,'..');
const base=process.env.GCE_SSC_TEST_URL||'http://127.0.0.1:8378/';
const ids={en:'aae683dc-c33c-47c9-8ffe-7b6bdef8ef40',fr:'7a743875-2b16-4464-ae28-524def42e692'};
const data={en:['Women','Indigenous people','Racialized employees','Persons with disabilities'],fr:['Femmes','Autochtones','Personnel racisé','Personnes handicapées']};
function values(id){
 const s=fs.readFileSync(path.join(root,'data/restored',id+'.csv'));
 return [s,JSON.parse(execFileSync('python3',['-c','import csv,json,sys;print(json.dumps(list(csv.reader(sys.stdin))))'],{input:s.toString().replace(/^\uFEFF/,'')})).slice(1)];
}
(async()=>{const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
try{for(const lang of ['en','fr'])for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:844},acceptDownloads:true});
 try{
  const anchor=lang==='en'?'who-works':'qui-travaille';
  assert.equal((await p.goto(new URL('shared-services-canada/?lang='+lang+'#'+anchor,base).href,{waitUntil:'domcontentloaded'})).status(),200);
  const x=p.locator('[data-ssc-series="'+lang+'"]');
  const table=x.locator(':scope > .table-scroll > table');await table.waitFor({state:'visible'});
  assert.equal(await x.evaluate(y=>y.parentElement.getAttribute('aria-labelledby')),anchor);
  assert.equal(await p.locator('[data-ssc-series]:visible').count(),1);
  assert.equal(await p.locator('#lang-'+lang+' [data-representation="true"]').count(),1);
  const [bytes,raw]=values(ids[lang]);
  const found=await table.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent.trim())));
  assert.equal(found.length,44);
  const norm=s=>s.replace(/[\s%]/gu,'').replace(',','.');
  for(const [i,row] of found.entries()){
   assert.ok(row[1].startsWith(data[lang][i%4]));
   const record=raw.find((r,n)=>n%4===i%4&&r[0].replace('/','-')===row[0].replace('–','-'));
   assert.ok(record,row[0]);
   assert.deepEqual(row.slice(2).map(norm),record.slice(2).map(norm));
  }
  const [dl]=await Promise.all([p.waitForEvent('download'),x.locator('a[download]').click()]);
  assert.deepEqual(fs.readFileSync(await dl.path()),bytes);
  assert.match(await x.locator('p').first().innerText(),lang==='en'?/no headcounts or exact snapshot date/:/ni effectifs ni date de référence précise/);
  const hiring=p.locator('#black-staffing-2025-department-'+lang);
  assert.ok(await hiring.isVisible());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  console.log('PASS exact SSC publisher series, TBS retained, and Black staffing still visible',lang,width);
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
