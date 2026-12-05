const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const origin = process.env.GCE_TEST_LIVE_BASE || 'http://127.0.0.1:8362/';
const prefix = process.env.GCE_TEST_CHROMIUM;
const live = Boolean(process.env.GCE_TEST_LIVE_BASE);
const isc = [['#rep-chart','>.barchart'],['#sub-chart','>.subrow'],
  ['#psc-chart','>.compare'],['#branch-chart','>.compare'],['#snps-chart','>.compare']];
const views = {
  overview: [['#histChart','>svg[role="img"]']],
  salary: [['#salBars','>.gbar']],
  profile: [['#langBars','>.gbar']],
  language: [['#langTrainChart','>svg[role="img"]'],['#langDiscChart','>svg[role="img"]']],
  di: [['#diBars','>div>div>span>span']]
};
async function check(page, checks) {
  for(const [id, content] of checks) {
    const chart = page.locator(id);
    await chart.waitFor({timeout:20000});
    await chart.locator(':scope '+content).first().waitFor({state:'attached',timeout:12000});
    const style = await chart.evaluate(el => { const st=getComputedStyle(el);return [st.borderTopWidth, st.borderTopStyle, st.borderTopColor, el.getBoundingClientRect().height]; });
    assert.deepEqual(style.slice(0,3), ['2px','solid','rgb(178, 56, 68)'], id);
    assert.ok(style[3] > 30, id+' must remain open');
  }
}
(async()=>{
  const browser=await chromium.launch({...prefix&&{executablePath:prefix},
    ...live&&process.env.HTTPS_PROXY&&{proxy:{server:process.env.HTTPS_PROXY}}});
  try {
    await Promise.all(['en','fr'].flatMap(lang=>[390,1280].map(async width=>{
      const page=await browser.newPage({viewport:{width,height:850},ignoreHTTPSErrors:true});
      const href=new URL('isc/racialized-employees/?lang='+lang,origin);
      await page.goto(href.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
      await check(page,isc);
      console.log('ISC legacy chart separators',lang,width,isc.length);
      for(const [view,charts] of Object.entries(views)){
        const next=new URL('explorer.html?lang='+lang+'#'+view,origin);
        await page.goto(next.href,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
        await check(page,charts);
        console.log('Explorer chart separators',view,lang,width,charts.length);
      }
      await page.goto(new URL('explorer.html?lang='+lang+'#ex',origin).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
      // The executive trend is filled only once this card enters the viewport.
      await page.locator('#gcExPopCard').scrollIntoViewIfNeeded({timeout:20000});
      await check(page,[['#gcExPopCard>figure','>svg[role="img"]']]);
      console.log('Executive headcount trend separator',lang,width);
      await page.close();
    })));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
