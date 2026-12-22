const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8373/';
async function verify(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  try{
    const home=new URL('?lang='+lang,base);
    await page.goto(home.href,{waitUntil:'domcontentloaded'});
    const legacy=page.locator('#gce-legacy-home-links');
    assert.equal(await legacy.evaluate(panel=>panel.open),width>=1050);
    if(width<1050)await legacy.locator(':scope > summary').click();
    await legacy.locator('.gce-hub-departments .gce-sidebar-theme > summary').click();
    assert.equal(await legacy.locator('.gce-sidebar-theme[open]').count(),1);
    const topics=page.locator('.gce-hub-departments section[aria-labelledby="gce-home-lane-dept-find"]');
    const legacyFinder=topics.locator('a[href*="organizations.html"][href$="#static-org-directory"]');
    await legacyFinder.waitFor({state:'visible'});
    assert.equal(await topics.locator('details').count(),0);
    assert.equal(await legacyFinder.count(),1);
    assert.equal(new URL(await legacyFinder.getAttribute('href'),base).searchParams.get('lang'),lang);
    if(width<1050)await legacy.locator(':scope > summary').click();
    const entry=page.locator('.gce-launch-entry[href*="website-directory/"][href$="#data"]');
    await entry.waitFor({state:'visible'});
    assert.equal(await entry.count(),1);
    await entry.focus();
    assert.equal(await entry.evaluate(e=>e===document.activeElement),true);
    await page.keyboard.press('Enter');
    await page.waitForURL(u=>u.pathname.endsWith('/website-directory/')&&u.hash==='#data'&&u.searchParams.get('lang')===lang);
    await page.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    const directory=page.locator('#data a[href*="organizations.html"][href$="#static-org-directory"]');
    await directory.waitFor({state:'visible'});
    assert.equal(await directory.count(),1);
    assert.equal(new URL(await directory.getAttribute('href'),page.url()).searchParams.get('lang'),lang);
    await directory.focus();
    assert.equal(await directory.evaluate(e=>e===document.activeElement),true);
    await page.keyboard.press('Enter');
    await page.waitForURL(u=>u.pathname.endsWith('/organizations.html')&&u.hash==='#static-org-directory');
    await page.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    const alpha=page.locator('.org-alpha-index a[href="#org-alpha-A"]');
    const first=page.locator('#org-alpha-A');
    const second=page.locator('#org-alpha-C');
    assert.equal(await first.evaluate(x=>x.open),true,'profile names are visible without first choosing a letter');
    assert.equal(await second.evaluate(x=>x.open),true);
    assert.equal(await first.locator('li a').first().isVisible(),true);
    await first.locator('summary').click();
    await second.locator('summary').click();
    assert.equal(await first.evaluate(x=>x.open),false);
    assert.equal(await second.evaluate(x=>x.open),false);
    const size=await alpha.boundingBox();
    assert.ok(size&&size.width>=44&&size.height>=44,'A–Z links must have mobile-size targets');
    await alpha.focus();
    await page.keyboard.press('Enter');
    assert.equal(await first.evaluate(x=>x.open),true);
    await first.locator('li a').first().waitFor();
    assert.equal(await second.evaluate(x=>x.open),false);
    await page.waitForFunction(()=>document.activeElement===document.querySelector('#org-alpha-A>summary'));
    await page.waitForURL(u=>u.hash==='#org-alpha-A');
    const direct=new URL('organizations.html?lang='+lang+'#org-alpha-C',base);
    await page.goto(direct.href,{waitUntil:'domcontentloaded'});
    await second.locator('li a').first().waitFor();
    assert.equal(await second.evaluate(x=>x.open),true);
    assert.equal(await first.evaluate(x=>x.open),true,'moving to another hash preserves other open groups');
    const fresh=await browser.newPage({viewport:{width,height:850}});
    try {
      await fresh.goto(direct.href,{waitUntil:'domcontentloaded'});
      await fresh.locator('#org-alpha-C li a').first().waitFor();
      assert.equal(await fresh.locator('#org-alpha-C').evaluate(x=>x.open),true);
      assert.equal(await fresh.locator('#org-alpha-A').evaluate(x=>x.open),true,'the default list is visible even on a fresh letter bookmark');
      assert.equal(new URL(fresh.url()).searchParams.get('lang'),lang);
    } finally {await fresh.close();}
    assert.equal(await page.locator('.org-alpha-index a').count(),21);
    assert.equal(await page.locator('#static-org-directory details li a').count(),244);
    assert.equal(await page.locator('#static-org-directory details li:not([data-directory-alias]) a').count(),231);
    assert.equal(await page.locator('a[href="youth/"]').count(),1);
    for(const slug of ['bank-of-canada-museum','environmental-protection-review-canada']){
      assert.equal(await page.locator('#static-org-directory a[href*="'+slug+'/"]').count(),0);
    }
    for (const letter of ['B','E']) {
      const group=page.locator('#org-alpha-'+letter);
      const count=await group.locator('li:not([hidden]) a').count();
      assert.equal((await group.locator('summary').innerText()).match(/\d+$/)[0],String(count));
    }
    await page.locator('.org-alpha-index a[href="#org-alpha-I"]').click();
    const isc=page.locator('#org-alpha-I li a').filter({hasText:'Indigenous Services Canada'});
    assert.equal(await isc.count(),1);
    await isc.click();
    await page.waitForURL(u=>u.pathname.endsWith('/isc/')&&u.searchParams.get('lang')===lang);
    const pane=page.locator('#lang-'+lang);
    await pane.waitFor({state:'visible'});
    assert.equal(await pane.locator('.isc-group-profiles a').count(),4);
    // The ISC profile keeps its detailed sections behind one button. Open them the way a visitor does.
    await pane.locator('.isc-master-reveal').first().click();
    for(const leaf of ['equity-explorer','indigenous-employees','racialized-employees','black-employees','employees-with-disabilities']){
      const link=pane.locator('a[href*="/isc/'+leaf+'/"]').first();
      assert.ok(await link.isVisible(),'ISC profile must retain '+leaf);
      const destination=new URL(await link.getAttribute('href'),page.url());
      if (leaf==='black-employees'&&lang==='fr') {
        // This profile has a dedicated French document rather than a language query.
        assert.ok(destination.pathname.endsWith('/isc/black-employees/fr.html'));
        assert.equal(destination.searchParams.get('lang'),null);
        const french=await page.request.get(new URL('isc/black-employees/fr.html',base).href);
        assert.equal(french.status(),200);
        assert.match(await french.text(),/<html\b[^>]*\blang=["']fr(?:-CA)?["']/i);
      } else {
        assert.equal(destination.searchParams.get('lang')||'en',lang);
      }
    }
    console.log('Homepage to directory, first activation and direct link passed:',lang,width);
  }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch();
 try{for(const lang of ['en','fr'])for(const width of [390,1280])await verify(browser,lang,width);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
