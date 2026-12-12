'use strict';
// Run against a local server at the repository root; optionally provide an executable.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_BASE||'http://127.0.0.1:19786/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.GCE_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  try{
    for(const width of [320,390,1280]){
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
      for(const lang of ['en','fr']){
        await page.goto(base+'youth-and-students/?lang='+lang+'#fswep-external-appointments',{waitUntil:'domcontentloaded'});
        const table=page.locator('#fswep-external-appointments [data-lang="'+lang+'"]');
        await table.waitFor();
        assert.equal(await table.locator('tbody tr').count(),5);
        assert.equal(await page.locator('#fswep-external-appointments [data-lang]:visible').count(),1);
        assert.equal(await page.locator('#fswep-external-appointments + #fswep-snapshot-comparison').count(),1);
        const normalized=await table.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.querySelectorAll('td'),t=>t.innerText.replace(/[\s,](?=\d{3})/g,'').replace(',', '.').replace(/\s+/g,''))));
        assert.deepEqual(normalized,[['8946(100%)','7124(100%)'],['527(5.9%)','364(5.1%)'],['929(10.4%)','637(8.9%)'],['2984(33.4%)','2289(32.1%)'],['5463(61.1%)','4237(59.5%)']]);
        const csv=table.locator('a[download]');
        const res=await page.request.get(await csv.evaluate(a=>a.href));
        assert(res.ok()&&/8946,100/.test(await res.text())&&/7124,100/.test(await res.text()));
        assert.equal(await table.locator('a[href$="#annex2"]').count(),1);
        assert.equal(await table.locator('a[href$="'+(lang==='fr'?'#recrutement':'#public')+'"]').count(),1);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      }
      await page.close();
    }
    console.log('Youth staffing: actual English/French route, exact figures, full-source link and mobile table verified.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
