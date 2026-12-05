'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_LIVE_BASE || 'http://127.0.0.1:8392/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined,...(base.startsWith('https:')&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const width of [390,1280]) for(const lang of ['en','fr']){
   const p=await b.newPage({viewport:{width,height:820},ignoreHTTPSErrors:base.startsWith('https:'),acceptDownloads:true});
   const home=new URL('racialized-racises/?lang='+lang,base);
   const fr=lang==='fr', route='racialized-racises/asian/'+(fr?'fr.html':'');
   const res=await p.goto(home.href,{waitUntil:'domcontentloaded'});
   assert.equal(res.status(),200);
   const link=p.locator('main .related-community a[lang="'+lang+'-CA"][href^="asian/"]');
   await link.waitFor({state:'visible'});
   await link.click();
   assert.equal(new URL(p.url()).pathname,new URL(route,base).pathname);
   assert.equal(await p.locator('html').getAttribute('lang'),lang+'-CA');
   await p.locator('#gce-global-shell [data-gce-site-guide]').waitFor({state:'visible'});
   assert.equal(await p.locator('#gce-global-shell [data-gce-site-guide]').count(),1);
   assert.equal(await p.locator('main h1').textContent(),fr?'Fonctionnaires asiatiques':'Asian public servants');
   assert.equal(await p.locator('figure.asian-chart').count(),3);
   for(const figure of await p.locator('figure.asian-chart').all()){
    assert.ok(await figure.isVisible());
    assert.equal(await figure.evaluate(e=>parseFloat(getComputedStyle(e).borderTopWidth)),2);
    assert.equal(await figure.evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(178, 56, 68)');
   }
   assert.equal(await p.locator('#experience tbody tr').count(),20);
   assert.equal(await p.locator('#staffing > .asian-scroll tbody tr').count(),7);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'no viewport overflow');
   const picker=p.locator('#department-select');
   await picker.waitFor();
   assert.equal(await picker.locator('option').count(),26);
   assert.equal(await p.locator('#download-current').isVisible(),false);
   await picker.selectOption('Public Services and Procurement Canada');
   const output=p.locator('#department-output');
   assert.match(await output.locator('caption').textContent(),fr?/Services publics et Approvisionnement Canada/i:/Public Services and Procurement Canada/);
   assert.equal(await output.locator('tbody tr').count(),5);
   assert.equal(await output.getByRole('row',{name:fr?/Chinois.*7,6/:/Chinese.*7.6/}).count(),1);
   const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download-current').click()]);
   const csv=fs.readFileSync(await d.path(),'utf8').trim().split(/\r?\n/);
   assert.equal(csv.length,6);
   assert.ok(csv.slice(1).every(line=>line.startsWith(fr?'"Services publics et Approvisionnement Canada",':'"Public Services and Procurement Canada",')));
   await picker.selectOption('');
   assert.equal(await p.locator('#download-current').isVisible(),false);
   assert.equal(await p.locator('#department-output table').count(),0);
   const all=await p.request.get(new URL(route.replace(/fr\.html$/,'')+'staffing-barriers-organizations.csv',base).href);
   assert.equal(all.status(),200);
   assert.equal((await all.text()).trim().split(/\r?\n/).length,85);
   await p.locator('.asian-language').click();
   assert.equal(new URL(p.url()).pathname,new URL('racialized-racises/asian/'+(fr?'':'fr.html'),base).pathname);
   const mismatched=new URL('racialized-racises/asian/'+(fr?'index.html':'fr.html')+'?lang='+lang+'#staffing',base);
   await p.goto(mismatched.href,{waitUntil:'domcontentloaded'});
   await p.waitForURL(u=>u.pathname===new URL(route,base).pathname&&u.hash==='#staffing');
   await p.locator('#gce-global-shell').waitFor();
   assert.equal(await p.locator('html').getAttribute('lang'),lang+'-CA');
   console.log('PASS',lang,width);
   await p.close();
  }
  for(const name of ['','fr.html']){
   const ctx=await b.newContext({javaScriptEnabled:false,ignoreHTTPSErrors:base.startsWith('https:')});
   const p=await ctx.newPage();
   assert.equal((await p.goto(new URL('racialized-racises/asian/'+name,base).href)).status(),200);
   assert.equal(await p.locator('main table').count(),5);
   assert.equal(await p.locator('main a[download], main a[href$=".csv"]').count(),6);
   assert.equal(await p.locator('#organization-filter').isVisible(),false);
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
