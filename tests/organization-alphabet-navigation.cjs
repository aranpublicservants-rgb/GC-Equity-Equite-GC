const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8373/';
async function verify(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  try{
    const home=new URL('?lang='+lang,base);
    await page.goto(home.href,{waitUntil:'domcontentloaded'});
    const topics=page.locator('.gce-hub-departments .gce-hub-links');
    await topics.locator(':scope>summary').waitFor();
    if(await topics.evaluate(x=>!x.open))await topics.locator(':scope>summary').click();
    const directory=topics.locator('a').filter({hasText:lang==='en'?'directory (A–Z)':'(A à Z)'});
    await directory.click();
    await page.waitForURL(u=>u.pathname.endsWith('/organizations.html')&&u.hash==='#static-org-directory');
    await page.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    const alpha=page.locator('.org-alpha-index a[href="#org-alpha-A"]');
    const first=page.locator('#org-alpha-A');
    const second=page.locator('#org-alpha-C');
    assert.equal(await first.evaluate(x=>x.open),false);
    assert.equal(await second.evaluate(x=>x.open),false);
    assert.equal(await first.locator('li a').first().isVisible(),false);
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
    assert.equal(await first.evaluate(x=>x.open),false);
    assert.equal(new URL(page.url()).searchParams.get('lang'),lang);
    assert.equal(await page.locator('.org-alpha-index a').count(),21);
    assert.equal(await page.locator('#static-org-directory details li a').count(),247);
    console.log('Homepage to directory, first activation and direct link passed:',lang,width);
  }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch();
 try{for(const lang of ['en','fr'])for(const width of [390,1280])await verify(browser,lang,width);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
