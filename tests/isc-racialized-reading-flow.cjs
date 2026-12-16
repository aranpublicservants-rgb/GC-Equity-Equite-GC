'use strict';
const A=require('node:assert/strict'), fs=require('node:fs'),{chromium}=require('playwright');
const ROOT=process.env.GCE_TEST_LIVE_BASE || 'http://127.0.0.1:8375/';
const BASE=new URL('isc/racialized-employees/',ROOT).href;
const pth='isc/racialized-employees/';
const original=process.env.GCE_ISC_RACIALIZED_BASELINE ? fs.readFileSync(process.env.GCE_ISC_RACIALIZED_BASELINE,'utf8') : (ROOT.startsWith('https:') ? null : require('node:child_process').execFileSync('git',['show','HEAD:'+pth+'index.html'],{encoding:'utf8',maxBuffer:10000000}));
const changed=fs.readFileSync(pth+'index.html','utf8');
const baseShell=process.env.GCE_ISC_RACIALIZED_BASELINE_SHELL?fs.readFileSync(process.env.GCE_ISC_RACIALIZED_BASELINE_SHELL,'utf8'):null;
const baseStyle=process.env.GCE_ISC_RACIALIZED_BASELINE_STYLE?fs.readFileSync(process.env.GCE_ISC_RACIALIZED_BASELINE_STYLE,'utf8'):null;
const embed=s=>s.match(/<script type="application\/json" id="portal-data">([\s\S]*?)<\/script>/)?.[1];
const data=JSON.parse(embed(changed));
if(original)A.equal(embed(original),embed(changed),'embedded source evidence is exactly the same bytes');
A.deepEqual(data,JSON.parse(fs.readFileSync(pth+'data.json','utf8')));
A.deepEqual([...new Set(data.pses.rows.map(r=>r[0]))].sort(),['0','17']);
A.equal(data.pses.rows.filter(r=>r[0]==='17').length,5175);
A.equal(data.branch.branches.length,11);
A.equal(data.subgroups.filter(r=>r.status==='suppressed').length,10);
A.ok(data.subgroups.filter(r=>r.status==='suppressed').every(r=>r.count===null&&r.share===null));
const snapshot=(p,include2021=true)=>p.evaluate(include2021=>{
// The comparison tools (.gt-section and their menu links) are additions tested in tests/isc-group-toolkits.cjs.
const retained=e=>(include2021||!e.closest('#staffing-2021'))&&!e.closest('.gt-section')&&!(e.matches('a[href^="#gt-"]'));
return {
sections:[...document.querySelectorAll('main section[id]')].filter(retained).map(e=>e.id),
tables:[...document.querySelectorAll('main table')].filter(retained).map(t=>t.outerHTML),
sources:[...document.querySelectorAll('main a[href]:not(#isc-parent-link)')].filter(retained).filter(a=>!a.closest('.gce-section-menu')).map(a=>a.getAttribute('href')).sort(),
selects:[...document.querySelectorAll('main select')].filter(retained).map(e=>[e.id,e.value,[...e.options].map(o=>[o.value,o.textContent])])
};},include2021);
const csv=async(p,id)=>{
 if(id==='raw-csv'){const details=p.locator('details.helpdetails').filter({has:p.locator('#raw-csv')});if(await details.getAttribute('open')===null)await details.locator(':scope > summary').click();}
 const [d]=await Promise.all([p.waitForEvent('download',{timeout:15000}),p.locator('#'+id).click()]).catch(e=>{throw Error(id+': '+e.message);});
 return [d.suggestedFilename(),fs.readFileSync(await d.path())];
};
const init=async(p,l)=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(BASE+'?lang='+l,{waitUntil:'load'});
 await p.locator('#gce-global-shell').waitFor();
 await p.locator('#branch-table tbody tr').first().waitFor();
 return errors;
};
(async()=>{const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const w of [390,1280])for(const l of ['en','fr']){
   const c=await b.newContext({viewport:{width:w,height:850},acceptDownloads:true});
   const p=await c.newPage(),old=original?await c.newPage():null;
   if(old)await old.route(/\/isc\/racialized-employees\/\?lang=/,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:original}));
   if(old&&baseShell)await old.route(/\/gc-shared-shell\.js(?:\?|$)/,r=>r.fulfill({contentType:'text/javascript; charset=utf-8',body:baseShell}));
   if(old&&baseStyle)await old.route(/\/gc-shared-shell\.css(?:\?|$)/,r=>r.fulfill({contentType:'text/css; charset=utf-8',body:baseStyle}));
   const [errs,oldErrs]=await Promise.all([init(p,l),old?init(old,l):Promise.resolve([])]);
   if(old){
    const had2021=await old.locator('#staffing-2021').count()>0;
    if(!had2021){
     const added=p.locator('#staffing-2021');
     await added.locator('.scroll-table table tbody tr').first().waitFor();
     A.equal(await added.count(),1,'one additional source-backed 2021 section');
     A.ok(await added.locator('select option').count()>60,'2021 questions remain selectable');
     A.equal(await added.locator('a[download]').getAttribute('href'),'isc-snps-2021-visible-minorities.csv');
    }
    A.deepEqual(await snapshot(p,had2021),await snapshot(old),'every pre-existing table, control, link and section is intact alongside the separately tested 2021 addition');
   }
   A.equal(await p.locator('html').getAttribute('lang'),l+'-CA');
   A.equal(await p.locator('body>.navigation').isVisible(),false);
   A.equal(await p.locator('#gce-global-shell .gce-global-language').isVisible(),true);
   A.equal(await p.locator('#page-title').count(),1);
   const bounds=await Promise.all([p,old].filter(Boolean).map(t=>t.locator('#page-title').boundingBox()));
   if(old){
    if(await old.locator('body>.navigation').isVisible()){
     A.ok(bounds[0].y<bounds[1].y-100,'the title moves up when replacing the legacy navigation');
    }else{
     A.ok(bounds[0].y<=bounds[1].y+1,'an already updated title does not move down');
    }
   }
   const menu=p.locator('.gce-section-menu');
   A.equal(await menu.count(),1);
   A.equal(await menu.evaluate(m=>m.parentElement.classList.contains('gce-page-layout')),w===1280);
   if(w===390)A.ok((await menu.boundingBox()).y>bounds[0].y,'title precedes the menu');
   A.ok(await menu.locator('a[href="#branches"]').count());
   A.equal(await p.locator('#isc-parent-link').getAttribute('href'),'../?lang='+l);
   A.equal(await p.locator('#isc-parent-link').innerText(),l==='fr'?'Retour à Services aux Autochtones Canada':'Back to Indigenous Services Canada');
   A.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w);
   A.equal(await p.locator('#p-group').inputValue(),'10');
   A.equal(await p.locator('#p-compare').inputValue(),'11');
   A.equal(await p.locator('#branch-table tbody tr').count(),11);
   A.ok(await p.locator('#sub-table .supp').count()>=2);
   for(const id of ['rep-chart','psc-chart','branch-chart','snps-chart']){
    const chart=p.locator(id==='branch-chart'?'#branch-chart figure.isc-branch-compare':'#'+id);A.ok(await chart.isVisible());
    A.equal(await chart.evaluate(e=>getComputedStyle(e).borderTopColor),id==='branch-chart'?'rgb(179, 45, 57)':'rgb(178, 56, 68)');
   }
   for(const t of [p,old].filter(Boolean)){
    await t.locator('#sub-year').selectOption('2024');
    await t.locator('#psc-type').selectOption({index:1});
    await t.locator('#p-search').fill('Q65');
    await t.locator('#p-compare').selectOption('ps-same'); // opt-in, never the default
    await t.locator('#b-group').selectOption('16'); // select Black employees
    await t.locator('#s-year').selectOption('2023');
   }
   for(const id of ['rep-csv','sub-csv','psc-csv','pses-csv','branch-csv','snps-csv','raw-csv']){
    const [newCsv,oldCsv]=await Promise.all([csv(p,id),old?csv(old,id):Promise.resolve(null)]);
    A.ok(newCsv[1].length>30); if(old)A.deepEqual(newCsv,oldCsv,id+' retains the exact filtered filename and CSV bytes');
   }
   const links=await p.locator('#downloads a[download]').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
   A.equal(links.filter(x=>x.endsWith('.csv')).length,6);
   await p.locator('#gce-global-shell .gce-global-language').click();
   await p.waitForFunction(l=>document.documentElement.lang!==l+'-CA',l);
   A.equal(await p.locator('#isc-parent-link').getAttribute('href'),'../?lang='+(l==='en'?'fr':'en'));
   A.equal(await p.locator('#gce-global-shell .gce-global-language').isVisible(),true);
   await p.locator('#gce-global-shell .gce-global-language').click();
   await p.waitForFunction(l=>document.documentElement.lang===l+'-CA',l);
   const docked=width=>p.waitForFunction(width=>{
     const m=document.querySelector('.gce-section-menu');
     return m && m.parentElement.classList.contains('gce-page-layout')===(width>850);
   },width);
   await docked(w);
   const alternate=w===390?1280:390;
   await p.setViewportSize({width:alternate,height:850});
   await docked(alternate);
   A.equal(await menu.count(),1);
   await p.setViewportSize({width:w,height:850});
   await docked(w);
   A.deepEqual(errs,[]);A.deepEqual(oldErrs,[]);
   console.log('PASS',l,w,'title',old?Math.round(bounds[1].y):'live','to',Math.round(bounds[0].y),'all seven CSV views exact');
   await c.close();
  }
  const noJS=await b.newContext({javaScriptEnabled:false});
  const p=await noJS.newPage();await p.goto(BASE);
  A.ok(await p.locator('body>.navigation').isVisible());
  for(const file of await p.locator('#downloads a[href$=".csv"]').evaluateAll(ns=>ns.map(a=>a.getAttribute('href')))){
   const exposed=await p.request.get(new URL(file,BASE).href);
   A.ok(exposed.ok(),file);A.deepEqual(await exposed.body(),fs.readFileSync(pth+file));
  }
  await noJS.close();
  console.log('PASS JS-disabled access to original six direct CSVs');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
