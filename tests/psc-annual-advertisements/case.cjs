'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const route='staffing.html',anchor='#st-annual-advertisements',dataPath='data/psc/annual-advertisement-counts-by-organization.json';
const assets=new Set([route,'staffing.js','gc-shared-shell.js','gc-shared-shell.css','gc-workspace.js','gc-workspace.css','assets/aran-shell.js','assets/aran-shell.css','assets/aran-workspace.css','data/psc/catalogue.json','data/psc/psc-equity.json',dataPath]);
const sha=b=>createHash('sha256').update(b).digest('hex');
const original={en:'Regular Advertisement',fr:'Affiche regulier'};
const toNumber=text=>Number(text.replace(/[,\s\u00a0\u202f]/g,''));
async function verifyAds({page,base,lang,width,native=false}){
 const input=await fs.readFile(dataPath);
 const data=JSON.parse(input);
 assert.equal(data.years.length,1);
 const [[fy,rows]]=data.years;
 assert.equal(fy,'2026-2027');
 assert.equal(rows.length,116);
 assert.equal(rows.reduce((sum,row)=>sum+row[5],0),2429);
 const byOrg=new Map();
 for(const [code,en,fr,typeEn,typeFr,n] of rows){
   assert.ok(n>0);
   const o=byOrg.get(code)||[code,en,fr,0];
   assert.deepEqual([en,fr],o.slice(1,3));
   o[3]+=n;
   byOrg.set(code,o);
 }
 assert.equal(byOrg.size,69);
 const dataUrl=String(new URL(dataPath,base));
 const responseP=page.waitForResponse(res=>res.url()===dataUrl);
 const response=await page.goto(String(new URL(route+'?lang='+lang+anchor,base)),{waitUntil:'domcontentloaded'});
 assert.equal(response?.status(),200);
 const model=await responseP;
 assert.equal(model.status(),200);
 assert.deepEqual(await model.body(),input);
 const box=page.locator(anchor);
 const type=box.locator('#st-annual-type'), search=box.locator('#st-annual-org');
 await type.waitFor({state:'visible'});
 assert.equal(await box.count(),1);
 assert.equal(await box.locator('table:visible').count(),1);
 assert.equal(await box.locator('#st-annual-year').count(),0);
 assert.equal(await type.inputValue(),'all');
 if(width===320){
   const size=await page.evaluate(()=>{
     const doc=document.documentElement,w=doc.clientWidth,s=doc.scrollWidth;
     const d=e=>{const a=getComputedStyle(e),r=e.getBoundingClientRect();
       return [e.tagName,e.id,String(e.className).slice(0,140),Math.round(r.left),Math.round(r.right),
        e.clientWidth,e.scrollWidth,a.whiteSpace,a.overflowX,a.minWidth,a.maxWidth];};
     const tags=s>w+3?[...document.querySelectorAll('body *')]
       .filter(e=>e instanceof HTMLElement&&!e.closest('[hidden],table,pre,[class*=scroll]')&&e.getBoundingClientRect().right>w+3)
       .sort((x,y)=>y.getBoundingClientRect().right-x.getBoundingClientRect().right).slice(0,12).map(d):[];
     const shell=s>w+3?[...document.querySelectorAll('#gcw-header, #gce-global-shell, .gce-workspace-tools .gcw-nav, .gce-workspace-tools .gcw-tools-menu>summary, #st-annual-reader')].map(d):[];
     return {w,s,tags,shell};
   });
   assert.ok(size.s<=size.w+3,'Staffing must not scroll sideways: '+JSON.stringify(size));
   const tools=page.locator('#gce-global-shell .gce-workspace-tools .gcw-tools-menu>summary').first();
   const menu=page.locator('#gce-global-shell .gce-aran-menu>summary:visible').first();
   if(await menu.isVisible()&&!await menu.evaluate(e=>e.parentElement.open)){await menu.focus();await menu.press('Enter');}
   await tools.waitFor({state:'visible'});
   await tools.focus();await tools.press('Enter');
   assert.equal(await tools.evaluate(e=>e.parentElement.open),true);
   const menuWidth=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
   assert.ok(menuWidth.s<=menuWidth.w+3,'An open Tools and guides menu must not scroll sideways: '+JSON.stringify(menuWidth));
   await tools.press('Escape');
   assert.equal(await tools.evaluate(e=>e.parentElement.open),false);
 }
 assert.match(await box.locator('#st-annual-edition-note').innerText(),lang==='fr'?/Fichier partiel/:/Partial 2026 to 2027 fiscal-year file/);
 assert.match(await box.locator('#st-dashboard-coverage').innerText(),/1[\s,]?405/);
 const loc=lang==='fr'?2:1;
 const read=()=>box.locator('table tbody tr').evaluateAll(rs=>rs.map(r=>[r.cells[0].textContent.trim(),r.cells[2].innerText.trim()]));
 const compare=async expected=>{
   const current=await read();
   assert.equal(current.length,expected.length);
   const asMap=new Map(current.map(([label,n])=>[label,toNumber(n)]));
   assert.equal(asMap.size,current.length);
   for(const [label,n] of expected)assert.equal(asMap.get(label),n,label);
 };
 await compare([...byOrg.values()].map(r=>[r[loc],r[3]]));
 await type.focus();
 await type.press('ArrowDown');
 if(await type.inputValue()!=='0')await type.selectOption('0');
 const regular=rows.filter(r=>r[3]===original.en&&r[4]===original.fr);
 assert.equal(regular.reduce((a,b)=>a+b[5],0),1869);
 await compare(regular.map(r=>[r[loc],r[5]]));
 await search.fill('PSC');
 const xp=regular.filter(r=>r[0]==='PSC');
 assert.equal(xp.length,1);
 await compare(xp.map(r=>[r[loc],r[5]]));
 assert.equal(await box.locator('tbody td').first().innerText(),lang==='fr'?'Annonce régulière':'Regular Advertisement');
 let filteredCsvSha256=null;
 const save=box.locator('#st-annual-download');
 if(native){
   const d=page.waitForEvent('download');
   await save.focus();await save.press('Enter');
   const download=await d;
   assert.equal(download.suggestedFilename(),'GC-0252-advertisement-counts-2026-2027.csv');
   const bytes=await fs.readFile(await download.path());
   const csv=bytes.toString('utf8').trimEnd().split('\r\n');
   assert.equal(csv.length,2);
   for(const field of ['GC-0252','2026-2027',...xp[0]])assert.ok(csv[1].includes('"'+String(field).replaceAll('"','""')+'"'),String(field));
   assert.ok(csv[0].includes('source_id')&&csv[0].includes('distinct_advertisements'));
   const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
   assert.equal(bytes.toString('utf8'),'\ufeffsource_id,fiscal_year,organization_code,organization_en,organization_fr,advertisement_type_en,advertisement_type_fr,distinct_advertisements,coverage_en,coverage_fr\r\n'+
    ['GC-0252','2026-2027',...xp[0],'Partial fiscal-year file','Fichier partiel de l’exercice'].map(quote).join(',')+'\r\n');
   filteredCsvSha256=sha(bytes);
   await download.delete();
 }
 await search.fill('no published organization in this selection');
 assert.equal(await box.locator('tbody tr').count(),0);
 assert.equal(await save.isEnabled(),false);
 assert.equal(await box.locator('[data-annual-status]').innerText(),lang==='fr'
  ? 'Aucune ligne publiée ne correspond à ces filtres. Cela ne signifie pas qu’il n’y a eu aucune annonce.'
  : 'No published rows match these filters. This does not mean zero advertisements.');
 assert.ok(await box.locator('[data-annual-table-wrap]').evaluate(el=>el.getBoundingClientRect().width)<=width+1);
 return {distinctAdvertisements:2429,sourceGroupRows:116,organizations:69,signedPayloadSha256:sha(input),nativeFilteredCsv:native,filteredCsvSha256};
}
module.exports={route,assets,verifyAds};
