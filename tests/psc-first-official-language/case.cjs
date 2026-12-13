'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const anchor='#gc0232-first-official-language',route='staffing.html';
const source='data/psc/demo_fol.csv';
const assets=new Set([route,'gc-workspace.css','gc-workspace.js','gc-shared-shell.css','gc-shared-shell.js',
 'assets/aran-shell.css','assets/aran-workspace.css','assets/aran-shell.js','assets/gc-psc-first-official-language.js',source]);
const hash=b=>createHash('sha256').update(b).digest('hex');
const locale={en:{head:'Staffing by first official language',miss:'Not published',past:'Federal total',partial:'incomplete in this file',agency:'Canada School of Public Service',file:'first-official-language'},
 fr:{head:'Dotation selon la première langue officielle',miss:'Non publié',past:'Total fédéral',partial:'incomplet dans ce fichier',agency:'École de la fonction publique du Canada',file:'premiere-langue-officielle'}};
async function verify({page,base,lang,width,native=false,noJS=false}){
 const raw=await fs.readFile(source);
 assert.equal(raw.length,335062);assert.equal(hash(raw),'d5433a074eaddbe05a26640a3c597f3ac416caf92c2f1ad4c31031a2c9cfe024');
 const pending=noJS?null:page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/'+source)&&new URL(r.url()).searchParams.get('v')==='fe1e4f8');
 const response=await page.goto(new URL(route+'?lang='+lang+anchor,base).href,{waitUntil:'domcontentloaded'});
 assert.equal(response?.status(),200);
 const p=page.locator(anchor),f=k=>p.locator(anchor+'-'+k),x=locale[lang];
 assert.equal(await p.count(),1);
 assert.equal(await p.locator('table').count(),1);
 if(noJS){
  assert.equal(await p.locator('[data-fol-fallback]').isVisible(),true);
  assert.equal(await p.locator('a[download][href="'+source+'"]').count(),1);
  return {noJS:true,sourceAvailable:true};
 }
 if(pending){
  const r=await pending;assert.equal(r.status(),200);
  const visibleBytes=await r.body();
  // Chromium's DevTools response view can omit the UTF-8 BOM on CSV.
  // Accept only that exact representation, not mismatched data or line endings.
  assert.deepEqual(raw.subarray(0,3),Buffer.from([0xef,0xbb,0xbf]));
  assert.deepEqual(visibleBytes,visibleBytes.length===raw.length-3?raw.subarray(3):raw);
 }
 // The application has its own exact 335,062-byte arrayBuffer SHA guard before showing controls.
 await f('scope').waitFor({state:'visible'});
 assert.equal(await p.locator('h2 span:visible').innerText(),x.head);
 assert.equal(await f('scope').inputValue(),'federal');
 assert.equal(await f('year').inputValue(),'2025-2026');
 assert.equal(await f('year').locator('option').count(),16);
 const nums=async()=>p.locator('tbody td').evaluateAll(c=>c.map(v=>v.innerText.replace(/[\s,\u00a0\u202f]/g,'')));
 assert.deepEqual(await nums(),['11875','4513']);
 await f('year').selectOption('2026-2027');
 assert.match(await p.locator('[data-fol-partial]').innerText(),new RegExp(x.partial));
 assert.deepEqual(await nums(),['2308','803']);
 await f('scope').selectOption('organization');
 assert.equal(await p.locator('tbody tr').count(),91);
 await f('find').fill('ecole de la fonction publique du canada');
 assert.equal(await p.locator('tbody tr').count(),1);
 assert.equal(await p.locator('tbody th').innerText(),x.agency);
 assert.deepEqual(await nums(),['0','1']);
 let csv=null;
 if(native){
   const d=page.waitForEvent('download');const link=p.locator('[data-fol-filtered]');
   await link.focus();await link.press('Enter');const file=await d;
   assert.match(file.suggestedFilename(),new RegExp(x.file+'-2026-2027\\.csv$'));
   const bytes=await fs.readFile(await file.path());
   const sourceLines=raw.toString('utf8').split('\r\n'), rows=sourceLines.filter(l=>l.startsWith('"Canada School of Public Service",')&&l.includes('"2026-2027"'));
   assert.equal(rows.length,2);
   assert.deepEqual(bytes,Buffer.from(sourceLines[0]+'\r\n'+rows.sort((a,b)=>a.includes('"Anglophones"')?-1:b.includes('"Anglophones"')?1:0).join('\r\n')+'\r\n'));
   csv=hash(bytes);await file.delete();
 }
 await f('find').fill('Canada Industrial Relations Board');
 assert.equal(await p.locator('tbody tr').count(),1);
 assert.deepEqual(await p.locator('tbody td').allTextContents(),[x.miss,x.miss]);
 assert.equal(await p.locator('[data-fol-filtered]').isVisible(),false);
 await f('find').fill('no approved employer matches this text');
 assert.equal(await p.locator('tbody tr').count(),0);
 assert.equal(await p.locator('[data-fol-filtered]').isVisible(),false);
 const size=await page.evaluate(()=>{
   const width=document.documentElement.clientWidth,total=document.documentElement.scrollWidth;
   const outside=total>width+1?[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>width+1&&!e.closest('.cta-scroll, [hidden]')).slice(-9).map(e=>[e.tagName,e.id||e.className,Math.round(e.getBoundingClientRect().right)]):[];
   return {width,total,viewport:innerWidth,outside};
 });
 assert.ok(size.total<=size.width+1,JSON.stringify(size));
 return {lang,width,originalSha:hash(raw),organizations:91,years:16,realZeroVerified:true,nativeCsv:csv};
}
module.exports={anchor,route,source,assets,verify};
