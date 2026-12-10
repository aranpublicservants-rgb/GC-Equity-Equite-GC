'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_LIVE_BASE||'http://127.0.0.1:8394/';
const route='racialized-racises/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined,...(base.startsWith('https:')&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:840},ignoreHTTPSErrors:base.startsWith('https:')});
  await p.goto(new URL(route+'?lang='+lang,base).href,{waitUntil:'load'});
  const h=p.locator('main h1'),global=p.locator('#gce-global-shell'),menu=p.locator('.gce-page-layout .gce-section-menu');
  await menu.waitFor();
  A.equal(await h.innerText(),lang==='fr'?'Personnes racisées':'Racialized');
  A.ok((await h.boundingBox()).y<600,'title visible on a normal first screen');
  A.equal(await global.locator('[data-gce-site-guide]').count(),1);
  const links=p.locator('main .related-community a:visible');
  A.equal(await links.count(),2);
  A.equal(new URL(await links.first().evaluate(a=>a.href)).pathname,new URL(route+'asian/'+(lang==='fr'?'fr.html':''),base).pathname);
  A.equal(new URL(await links.last().evaluate(a=>a.href)).pathname,new URL('communities/filipino/',base).pathname);
  A.equal(await links.last().evaluate(a=>new URL(a.href).searchParams.get('lang')),lang);
  const lastLink=await links.last().boundingBox();
  A.ok(lastLink.y+lastLink.height<=840,"both community links fit in the first viewport");
  if(width===390){
   A.ok(await menu.evaluate(x=>x.parentElement.tagName==='MAIN'));
   A.ok((await h.boundingBox()).y<(await menu.boundingBox()).y,'mobile title before menu');
   A.ok((await menu.boundingBox()).y<(await p.locator('#findings').boundingBox()).y);
   await menu.locator('summary').click();
   A.ok(await menu.locator('a[href="#representation"]').isVisible());
  }else A.ok(await menu.evaluate(x=>x.parentElement.classList.contains('gce-page-layout')));
  A.equal(await menu.locator('a[href^="#"]').count(),25,'18 page sections plus 7 data panels');
  A.equal(await p.locator('#gcw-header').evaluate(n=>n.closest('#gce-global-shell')?.id),'gce-global-shell','workspace tools belong in the single shared header');
  A.equal(await global.locator('#gcw-search-button').isVisible(),true,'search remains available');
  A.equal(await global.locator('.gcw-tools-menu > summary').isVisible(),true,'saved evidence and briefing tools remain available');
  A.equal(await p.locator('#gce-group-comparison-links').evaluate(n=>n.closest('section').id),'sources');
  const explorer=p.locator('#gce-chart-explorer');
  await explorer.waitFor({state:'attached',timeout:25000});
  A.equal(await explorer.evaluate(n=>n.closest('section').id),'sources');
  A.equal(await explorer.getAttribute('open'),null);
  A.ok(await p.locator('#representation figure').first().isVisible(),'original evidence chart stays open');
  A.ok(await p.locator('#representation table').count()>0);
  const good=p.locator('#gce-chart-explorer > summary');
  await good.click();
  const topic=p.locator('#gce-chart-family'),choose=p.locator('#gce-chart-dataset');
  await choose.locator('option').first().waitFor({state:'attached',timeout:20000});
  let tested=0;
  for(const id of await topic.locator('option').evaluateAll(es=>es.map(o=>o.value))){
   await topic.selectOption(id);
   const choices=await choose.locator('option').allTextContents();
   A.ok(choices.length);
   for(const text of choices){
    A.doesNotMatch(text,/[+-]?\d[.,]\d+[+-]\d[.,]\d+/,'no two concatenated localized numeric values');
    A.doesNotMatch(text,/(?:RepresentationReprésentation|EmployeesEmployés|TotalTotal|BlackNoirs)/);
    tested++;
   }
  }
  A.ok(tested>10,'multiple genuine chart datasets remain selectable');
  A.ok(await explorer.locator('.dv-explorer-preview table').count());
  const docs=await p.locator('main a[href$=".csv"]').count();
  A.ok(docs>10);
  const other=lang==='en'?'fr':'en';
  await global.locator('.gce-global-language').click();
  await p.waitForFunction(l=>document.documentElement.lang.startsWith(l),other);
  A.equal(await h.innerText(),other==='fr'?'Personnes racisées':'Racialized');
  A.equal(await links.count(),2);
  A.equal(await links.last().evaluate(a=>new URL(a.href).searchParams.get('lang')),other);
  console.log('PASS',lang,width,tested,'chart datasets',docs,'original CSV links');
  await p.close();
 }
 for(const [id,label] of [['1o92za6.0',/Résultats selon le groupe racial/],['fqvtd5.0',/Femmes racisées et cadres racisés/]]){
  const p=await b.newPage({viewport:{width:390,height:840},ignoreHTTPSErrors:base.startsWith('https:')});
  await p.goto(new URL(route+'?lang=fr&chart='+id+'#gce-chart-explorer',base).href,{waitUntil:'load'});
  const selected=p.locator('#gce-chart-dataset option:checked');
  await p.waitForFunction(pattern=>new RegExp(pattern).test(document.querySelector('#gce-chart-dataset option:checked')?.textContent||''),label.source,{timeout:15000});
  A.match(await selected.textContent(),label,'legacy French share link selects its original table');
  A.equal(await p.locator('#gce-chart-explorer').evaluate(n=>n.open),true);
  console.log('PASS legacy chart link',id);
  await p.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
