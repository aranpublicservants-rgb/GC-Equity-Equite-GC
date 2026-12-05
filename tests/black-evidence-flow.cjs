'use strict';
const {chromium}=require('playwright'),A=require('node:assert/strict');
const live=process.env.GCE_TEST_LIVE_BASE,base=live||'http://127.0.0.1:8362/';
const anchors=['first-representation','first-departments','first-careers','first-pay','first-experience','first-brief'];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844},acceptDownloads:true});
   try{
    const nav=p.locator('nav.first-visit.jump');
    await p.goto(base+'communities/black/?lang='+lang,{waitUntil:'domcontentloaded'});
    await nav.waitFor({state:'attached'});
    await p.locator('nav.first-visit.jump.gce-replaced-toc').waitFor({state:'attached'});
    A.equal(await nav.isVisible(),false,'fallback shortcuts hide only when the shared index is available');
    A.deepEqual(await nav.locator('a').evaluateAll(xs=>xs.map(x=>x.hash.slice(1))),anchors);
    A.equal(await p.locator('.gce-section-menu nav[aria-label]').count(),1);
    const shared=await p.locator('.gce-section-menu nav a').evaluateAll(xs=>xs.map(x=>x.hash.slice(1)));
    for(const hash of anchors)A.ok(shared.includes(hash),hash+' remains in the single page index');
    const scope=lang==='en'?'gce-section-explore-the-evidence-by-topic':'gce-section-explorer-les-donnees-par-sujet';
    A.ok(await p.locator('#'+scope).isVisible(),'scope note stays visible');
    for(const id of ['black-recruitment-stages','black-staffing-chart','black-pay-chart','black-survey-chart','black-accommodation-chart']){
     A.ok(await p.locator('#'+id).isVisible(),id+' stays open');
    }
    A.ok(await p.locator('#content table').count()>=14);
    const summaries=await p.locator('#content .black-chart-summary').evaluateAll(xs=>xs.map(x=>getComputedStyle(x).maxInlineSize));
    A.ok(summaries.length>=4&&summaries.every(x=>x==='none'),'summaries are not capped at half width');
    const choose=p.locator('#black-staffing-org');A.equal(await choose.locator('option').count(),43);
    A.equal(await choose.inputValue(),'Indigenous Services Canada');
    const before=await p.locator('#black-staffing-plot').innerText();
    await choose.selectOption('Health Canada');
    A.notEqual(await p.locator('#black-staffing-plot').innerText(),before);
    const expand=p.locator('details.black-staffing-exact');
    if(!(await expand.evaluate(e=>e.open)))await expand.locator('summary').click();
    A.equal(await expand.locator('tbody tr').count(),43);
    const d=p.waitForEvent('download');
    await p.locator('#black-staffing-2023 .black-table-download').click();
    A.equal((await d).suggestedFilename(),'gc-equity-black-staffing-2023-'+lang+'.csv');
    console.log('PASS Black hub single index, open charts and data access',lang,width);
   }finally{await p.close()}
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
