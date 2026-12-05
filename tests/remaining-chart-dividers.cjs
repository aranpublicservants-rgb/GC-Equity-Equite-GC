const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const origin = process.env.GCE_TEST_LIVE_BASE || 'http://127.0.0.1:8362/';
const prefix = process.env.GCE_TEST_CHROMIUM;
const live = Boolean(process.env.GCE_TEST_LIVE_BASE);
const isc = [['#rep-chart','>.barchart'],['#sub-chart','>.subrow'],
  ['#psc-chart','>.compare'],['#branch-chart>figure.isc-branch-compare','>.isc-branch-rows','rgb(179, 45, 57)'],['#snps-chart','>.compare']];
const views = {
  overview: [['#histChart','>svg[role="img"]']],
  salary: [['#salBars','>.gbar']],
  profile: [['#langBars','>.gbar']],
  language: [['#langTrainChart','>svg[role="img"]'],['#langDiscChart','>svg[role="img"]']],
  di: [['#diBars','>div>div>span>span']]
};
async function check(page, checks) {
  for(const [id, content, dividerColor='rgb(178, 56, 68)'] of checks) {
    const chart = page.locator(id);
    await chart.waitFor({timeout:20000});
    await chart.locator(':scope '+content).first().waitFor({state:'attached',timeout:12000});
    const style = await chart.evaluate(el => { const st=getComputedStyle(el);return [st.borderTopWidth, st.borderTopStyle, st.borderTopColor, el.getBoundingClientRect().height]; });
    assert.deepEqual(style.slice(0,3), ['2px','solid',dividerColor], id);
    assert.ok(style[3] > 30, id+' must remain open');
  }
}
async function checkExecutive(browser,lang,width) {
  const page=await browser.newPage({viewport:{width,height:850},ignoreHTTPSErrors:true});
  const dataEvents=[];
  const isData=url=>url.includes('/data/executive-population-2010-2026.json');
  page.on('response',r=>{if(isData(r.url()))dataEvents.push(r.status());});
  page.on('requestfailed',r=>{if(isData(r.url()))dataEvents.push(r.failure()?.errorText);});
  const card=page.locator('#gcExPopCard');
  try {
    await page.goto(new URL('explorer.html?lang='+lang+'#ex',origin).href,{waitUntil:'load'});
    await page.waitForFunction(lang=>document.documentElement.lang.startsWith(lang) &&
      document.querySelector('#view-ex.active #gcExPopCard')?.getBoundingClientRect().width>0,lang);
    await page.waitForFunction(()=>{
      const host=document.querySelector('#view-ex.active #gcExPopCard');
      if(!host || !host.getBoundingClientRect().width)return false;
      if(host.dataset.gtSeen==='1')return true;
      // Initial anchor and mobile layout changes can move the card after one scroll.
      const rect=host.getBoundingClientRect();
      if(rect.top<0 || rect.top>=innerHeight)host.scrollIntoView({block:'center',behavior:'instant'});
      return false;
    },null,{timeout:20000,polling:100});
    await card.locator('figure>svg[role="img"]').waitFor({state:'visible',timeout:30000});
    await check(page,[['#gcExPopCard>figure','>svg[role="img"]']]);
    console.log('Executive headcount trend separator',lang,width);
  } catch (error) {
    const state=await card.evaluate(host=>({seen:host.dataset.gtSeen, text:host.textContent.slice(0,140)})).catch(()=>null);
    throw new Error('Executive headcount trend '+lang+' '+width+' '+JSON.stringify({state,dataEvents}),{cause:error});
  } finally {await page.close();}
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
      await page.close();
    })));
    // Run the lazy executive figure on fresh pages, without another view's scroll state.
    for (const lang of ['en','fr']) for (const width of [390,1280]) await checkExecutive(browser,lang,width);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
