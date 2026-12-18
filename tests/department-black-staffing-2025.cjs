'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs/promises'), path=require('node:path');
const {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE;
const base=live||'http://127.0.0.1:8396/';
const file='dfo/data/black-staffing-barriers-2025.csv';
const target='#black-staffing-2025';
(async()=>{
 const bytes=await fs.readFile(path.join(__dirname,'..',file));
 const expected=bytes.toString('utf8').trim().replace(/^\uFEFF/,'').split(/\r?\n/).slice(1).map(s=>s.slice(1,-1).split('","'));
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const p=await b.newPage({viewport:{width,height:844},acceptDownloads:true});
   try{
    const en=lang==='en', id='#'+(en?'black-staffing-2025-dfo':'dotation-2025-noirs-mpo');
    const report=url=>new URL(url,base).href;
    assert.equal((await p.goto(report('dfo/?lang='+lang+id),{waitUntil:'domcontentloaded'})).status(),200);
    const view=p.locator(id), table=view.locator(':scope > .table-scroll > table');
    await table.waitFor({state:'visible'});
    assert.equal(await table.locator('xpath=ancestor::details').count(),0);
    const tableRows=await table.locator('tbody tr').evaluateAll(nodes=>nodes.map(row=>[...row.cells].map(c=>c.textContent.trim())));
    assert.equal(tableRows.length,2);
    tableRows.forEach((row,i)=>{
     assert.equal(row[0],expected[i][en?0:1]);
     assert.deepEqual(row.slice(1,4).map(t=>t.replace(',','.')),expected[i].slice(4,7));
     assert.equal(row[4].replace(/[\s,]/g,''),expected[i][7]);
    });
    const snapshot=p.locator('#dfo-evidence-snapshot-'+lang);
    const master=p.locator('#lang-'+lang+' [data-dfo-master]');
    await p.locator('#lang-'+lang+' [data-dfo-result] > table').waitFor();
    if(await master.getAttribute('aria-expanded')==='false')await master.click();
    await snapshot.waitFor({state:'visible'});
    await snapshot.locator('select').selectOption('black');
    assert.match(await snapshot.locator('[data-dfo-snapshot-value]').last().innerText(),/16[,.]2/);
    const [dl]=await Promise.all([p.waitForEvent('download'),view.locator('a[download]').click()]);
    assert.equal(dl.suggestedFilename(),path.basename(file));
    assert.deepEqual(await fs.readFile(await dl.path()),bytes);
    const jump=report('communities/black/?lang='+lang+target);
    assert.equal(new URL(await view.locator('a[href*="communities/black"]').getAttribute('href'),p.url()).href,jump);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    assert.equal((await p.goto(report('isc/black-employees/'+(en?'':'fr.html')+'#staffing-survey'),{waitUntil:'domcontentloaded'})).status(),200);
    const survey=p.locator('#staffing-survey');
    assert.equal(new URL(await survey.locator('a[href*="communities/black"]').getAttribute('href'),p.url()).href,jump);
    await survey.locator('#snps-question').waitFor({state:'visible'});
    assert.equal(await survey.locator('#snps-year').inputValue(),'2025');
    assert.equal(await survey.locator('#snps-question').inputValue(),'STA_14A');
    assert.match(await survey.locator('[data-content="staffing-survey"]').innerText(),/25[,.]7/);
    assert.match(await survey.locator('[data-content="staffing-survey"]').innerText(),/174/);
    if(live||process.env.GCE_CHECK_CROSS_LINK==='1'){
     await survey.locator('a[href*="communities/black"]').click();
     await p.locator(target+' table').waitFor({state:'visible'});
     assert.match(await p.locator('html').getAttribute('lang'),new RegExp('^'+lang));
    }
    console.log('PASS distinct DFO comparison and existing ISC staffing result with bilingual links',lang,width);
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
