'use strict';
// Run against a local server at the repository root; optionally provide an executable.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_BASE||'http://127.0.0.1:19786/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.GCE_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  try{
    for(const width of [320,1280]){
      const page=await browser.newPage({viewport:{width,height:800}});
      await page.route('**/*',x=>x.request().url().startsWith(base)?x.continue():x.abort());
      await page.goto(base+'youth-and-students/?lang=en#staffing-experiences',{waitUntil:'domcontentloaded'});
      const survey=page.locator('#staffing-experiences');
      const cut=survey.locator('.youth-staffing-cut:visible');
      await cut.waitFor();
      assert.equal(await cut.count(),1);
      assert.equal(await cut.locator('tbody tr').count(),4);
      assert.equal(await cut.locator('[data-age-band="24 years or under"] [data-question="STA_14A"]').innerText(),'6.7%');
      await page.locator('#lang').evaluate(button=>button.click());
      assert.equal(await cut.getAttribute('data-lang'),'fr');
      assert.equal(await cut.locator('[data-age-band="All respondents"] [data-question="STA_13"]').innerText(),'44,8 %');
      await survey.locator('a[href*="GC-0151"]').scrollIntoViewIfNeeded();
      const full=new URL(await survey.locator('a[href*="GC-0151"]').getAttribute('href'));
      assert.equal(full.searchParams.get('lang'),'fr');
      assert.equal(full.searchParams.get('part'),'Federal Public Service');
      assert.ok(await cut.locator('table').evaluate(el=>el.getBoundingClientRect().right<=window.innerWidth+1),'table fits without page overflow');
      await page.close();
    }
    console.log('Youth staffing: actual English/French route, exact figures, full-source link and mobile table verified.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
