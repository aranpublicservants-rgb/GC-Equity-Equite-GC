'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const {assets:ageAssets,route}=require('../p18-staffing-age/case.cjs');
const {verifyWave}=require('../psc-staffing-evidence/wave.cjs');
const model='data/wave11-psc-series-2026-12/wave11dash-summary.json';
const script='assets/gc-psc-hiring-organizations.js';
const annexCsv='data/psc-annual-report-2025-26/psc-annex3-external-applicant-shares.csv';
const annex='#psc-annual-external-applicant-shares';
const wave='#psc-hiring-by-organization';
const annexHash='74c7b9af2154ce508674de88d9859ddf9dd0ca3bedc41cb0f233fe0053bbdb47';
const assets=new Set([...ageAssets,model,script,annexCsv]);
const names=['Atlantic','British Columbia','National Capital Region (NCR)','Ontario (except NCR)','Outside Canada','Prairies','Quebec (except NCR)','Territories'];
const groupCounts={all:4,indigenous:4,disability:6,racialized:4};
const sha=b=>createHash('sha256').update(b).digest('hex');
const csvCells=line=>[...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replaceAll('""','"'));
const number=x=>Number(x.replace(/[,\s\u00a0\u202f]/g,''));
async function verifyNext({page,base,lang,width,native=false,noJS=false,publicAnnexCsv=false}){
 const raw=await fs.readFile(annexCsv);
 assert.equal(sha(raw),annexHash);
 const lines=raw.toString('utf8').trimEnd().split(/\r?\n/).slice(1).map(csvCells);
 assert.equal(lines.length,18);
 const pending=noJS?null:page.waitForResponse(r=>r.url()===String(new URL(model,base)),{timeout:45000});
 const result=await page.goto(String(new URL(route+'?lang='+lang+annex,base)),{waitUntil:'domcontentloaded'});
 assert.equal(result?.status(),200);
 const node=page.locator(annex);
 const dropdown=node.locator('select');
 assert.equal(await node.count(),1);
 assert.equal(await node.locator('table').count(),1);
 if(noJS){
   assert.equal(await node.locator('tbody:not([hidden]) tr>td').count(),18);
   assert.equal(await dropdown.isVisible(),false);
   assert.equal(await node.locator('td [lang=en]:visible').count(),18);
   assert.equal(await node.locator('td [lang=fr]:visible').count(),18);
   return {noJS:true,annexRows:18,bothLanguageLabels:true};
 }
 await dropdown.waitFor({state:'visible'});
 const visible=()=>node.locator('tbody:not([hidden]) tr>td').evaluateAll(r=>r.map(x=>x.innerText.trim().replace(/[\s%]/g,'').replace(',','.')));
 for(const [key,len] of Object.entries(groupCounts)){
   if(key==='all')assert.equal(await dropdown.inputValue(),key);
   else await dropdown.selectOption(key);
   const rows=await visible();
   assert.equal(rows.length,len);
   assert.deepEqual(rows,lines.filter(r=>r[2]===key).map(r=>r[8]));
 }
 const asian=lang==='fr'?'racialized-racises/asian/fr.html#hiring':'racialized-racises/asian/#hiring';
 assert.equal(await node.locator('a[href="'+asian+'"]:visible').count(),1);
 assert.equal(new URL(page.url()).searchParams.get('pscApplicantScope'),'racialized');
 assert.equal(new URL(page.url()).hash,annex);
 const download=node.locator('a[href="'+annexCsv+'"]:visible');
 assert.equal(await download.getAttribute('href'),annexCsv);
 let annexPublicDigest=null;
 if(native){
   const p=page.waitForEvent('download');
   await download.focus();await download.press('Enter');
   const f=await p;
   assert.deepEqual(await fs.readFile(await f.path()),raw);
   await f.delete();
   const scoped=node.locator('[data-app-download]');
   const want=raw.toString('utf8').split(/(?<=\n)/);
   const expected=Buffer.from(want[0]+want.slice(1).filter(line=>csvCells(line.trimEnd())[2]==='racialized').join(''));
   const next=page.waitForEvent('download');
   await scoped.focus();await scoped.press('Enter');
   const saved=await next;
   assert.equal(saved.suggestedFilename(),(lang==='fr'?'cfp-postulants-2025-2026-':'psc-applicants-2025-2026-')+'racialized.csv');
   assert.deepEqual(await fs.readFile(await saved.path()),expected);
   await saved.delete();
 }else if(publicAnnexCsv){
   const live=await download.evaluate(async a=>{
     const r=await fetch(a.href,{redirect:'error',cache:'no-store'});
     return {status:r.status,bytes:[...new Uint8Array(await r.arrayBuffer())]};
   });
   assert.equal(live.status,200);
   assert.deepEqual(Buffer.from(live.bytes),raw);
   annexPublicDigest=sha(raw);
 }
 await verifyWave({page,lang,width,native:false,bodyResponse:pending});
 const wrap=page.locator(wave),take=k=>wrap.locator('[data-hiring-control="'+k+'"]');
 const field=wrap.locator('[data-hiring-region-note]:visible');
 await take('search').fill('');
 await take('dimension').selectOption('region');
 assert.equal(await field.count(),1);
 await take('year').selectOption('2025-2026');
 await take('activity').selectOption('Casual');
 const opts=await take('category').locator('option').evaluateAll(o=>o.map(x=>x.value));
 assert.deepEqual([...opts].sort(),[...names].sort());
 const payload=JSON.parse(await fs.readFile(model,'utf8'));
 const geography=payload.views.psc_dash_hiring_region_org.rows.filter(r=>names.includes(r[3][0]));
 assert.equal(geography.length,10896);
 assert.equal(geography.filter(r=>r[4]===0).length,7813);
 const ag='Canadian Transportation Agency';
 await take('search').fill(ag);
 for(const n of ['National Capital Region (NCR)','Atlantic']){
   await take('category').selectOption(n);
   const entries=geography.filter(r=>r[0][0]===ag&&r[1]==='2025-2026'&&r[2][0]==='Casual'&&r[3][0]===n);
   assert.equal(entries.length,1);
   const bodies=wrap.locator('table tbody tr');
   assert.equal(await bodies.count(),1);
   assert.equal(number(await bodies.locator('td').innerText()),entries[0][4]);
   assert.equal(entries[0][4],n==='Atlantic'?0:10);
 }
 const csvButton=wrap.locator('[data-hiring-export]');
 let regionCsvSha=null;
 if(native){
   const pending=page.waitForEvent('download');await csvButton.focus();await csvButton.press('Enter');const file=await pending;
   const body=await fs.readFile(await file.path());
   assert.equal(file.suggestedFilename(),'psc-hiring-by-organization-region-2025-2026.csv');
   const words=body.toString('utf8');
   assert.ok(words.includes('"GC-0234"')&&words.includes(lang==='fr'?'"Atlantique"':'"Atlantic"')&&!words.includes('"check"'));
   assert.ok(words.includes(lang==='fr'?'"0","Publié"':'"0","Published"'));
   regionCsvSha=sha(body);
   await file.delete();
 }
 await take('year').selectOption('2026-2027');
 await take('search').fill('Secretariat of the National Security and Intelligence Committee');
 assert.equal(await wrap.locator('tbody tr').count(),1);
 assert.equal(await wrap.locator('tbody td').innerText(),lang==='fr'?'Non publié':'Not published');
 for(const section of [node,wrap]){
   const sizes=await section.evaluate(e=>({section:e.getBoundingClientRect().width,
     table:e.querySelector('.cta-scroll').getBoundingClientRect().width,
     document:document.documentElement.scrollWidth}));
   assert.ok(sizes.table<=sizes.section+1&&sizes.section<=width+1&&sizes.document<=width+1,JSON.stringify(sizes));
 }
 if(native){
   const checkBookmark=async()=>{
     await dropdown.waitFor({state:'visible'});
     assert.equal(await dropdown.inputValue(),'racialized');
     assert.equal(new URL(page.url()).hash,annex);
     assert.equal(new URL(page.url()).searchParams.get('pscApplicantScope'),'racialized');
     assert.equal(await node.locator('tbody:visible tr>td').count(),4);
     await wrap.scrollIntoViewIfNeeded();
     await take('dimension').waitFor({state:'visible'});
     assert.equal(await take('dimension').inputValue(),'region');
     assert.equal(await take('year').inputValue(),'2026-2027');
     assert.equal(await take('category').inputValue(),'Atlantic');
     assert.equal(await take('search').inputValue(),'Secretariat of the National Security and Intelligence Committee');
   };
   await page.reload({waitUntil:'domcontentloaded'});
   await checkBookmark();
   const toggle=page.locator('.gce-global-language:visible').first();
   await toggle.waitFor({state:'visible'});
   await toggle.focus();await toggle.press('Enter');
   const other=lang==='fr'?'en':'fr';
   await page.waitForFunction(l=>document.documentElement.lang.startsWith(l),other);
   await checkBookmark();
   assert.equal(await node.locator('h2 [lang='+other+']:visible').count(),1);
   assert.equal(await wrap.locator('tbody td').innerText(),other==='fr'?'Non publié':'Not published');
   assert.equal(await node.locator('[data-app-download]').getAttribute('download'),
     (other==='fr'?'cfp-postulants-2025-2026-':'psc-applicants-2025-2026-')+'racialized.csv');
 }
 await take('dimension').selectOption('age');assert.equal(await field.count(),0);
 return {annexRows:18,scopes:Object.keys(groupCounts).length,annexPublicDigest,
   regionSourceRows:10896,explicitPublishedZeros:7813,excludedUndocumentedCodes:true,
   bookmarkAndLanguageChecked:native,nativeSelectedCsv:native,regionCsvSha};
}
module.exports={route,assets,verifyNext};
