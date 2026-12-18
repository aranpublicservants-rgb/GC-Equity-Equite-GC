'use strict';
const A=require('node:assert/strict');
const {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE,base=live||'http://127.0.0.1:8398/';
const prefix='/GC-Equity-Equite-GC/';
const routes=['indigenous-employees','racialized-employees','black-employees','employees-with-disabilities'];
const expected=[
 [/autochtone/i,/indigenous/i],
 [/racialis|racis/i,/racialized/i],
 [/noir/i,/black/i],
 [/handicap/i,/disabilit/i]
];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try {
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:840},ignoreHTTPSErrors:!!live});
  const p=await ctx.newPage();
  const url=new URL('isc/?lang='+lang,base).href;
  A.equal((await p.goto(url,{waitUntil:'domcontentloaded'})).status(),200);
  const visible=p.locator('#lang-'+lang);
  await visible.waitFor({state:'visible'});
  const menu=visible.locator('nav.isc-group-profiles');
  A.equal(await menu.count(),1);
  const links=menu.locator('a');
  A.equal(await links.count(),4);
  A.ok(await visible.locator('article table').count()>=12,'original evidence remains in ISC department page');
  const explorer=visible.locator('.isc-guide');
  await explorer.locator('table').waitFor({state:'visible',timeout:25000});
  A.ok(await menu.isVisible(),'specialized group links remain accessible');
  A.ok((await explorer.boundingBox()).y<(await menu.boundingBox()).y,'unified group-first explorer precedes specialized group links');
  for(let i=0;i<routes.length;i++){
   const a=links.nth(i),u=new URL(await a.evaluate(x=>x.href));
   const directFrench=lang==='fr'&&routes[i]==='black-employees';
   const relative='isc/'+routes[i]+'/'+(directFrench?'fr.html':'');
   A.equal(u.pathname,prefix+relative);
   A.equal(u.searchParams.get('lang'),lang==='fr'&&!directFrench?'fr':null);
   A.match(await a.textContent(),expected[i][lang==='fr'?0:1]);
   const child=await ctx.newPage();
   const target=live?u.href:new URL(relative+u.search,base).href;
   A.equal((await child.goto(target,{waitUntil:'domcontentloaded'})).status(),200);
   await child.waitForFunction(l=>document.documentElement.lang.toLowerCase().startsWith(l),lang,{timeout:20000});
   const h=child.locator('main h1:visible, body > header h1:visible').first();
   await h.waitFor({state:'visible',timeout:20000});
   A.match(await h.textContent(),expected[i][lang==='fr'?0:1]);
   A.ok(await child.locator('main table, table').count()>0,'subpage displays original group evidence');
   await child.close();
  }
  console.log('PASS ISC and all four group pages',lang,width);
  await ctx.close();
 }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
