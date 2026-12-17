'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const anchor = 'psc-non-advertised-appointment-shares-2024-25';
const csv = 'data/psc-annual-report-2025-26/psc-annex4-non-advertised-appointment-shares.csv';
const root = process.cwd();
const expected = [['5.6','4.0'],['9.3','12.0'],['24.4','22.7'],['61.7','54.9']];
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.csv':'text/csv','.json':'application/json'};
const listen = () => new Promise(resolve=>{
  const s=http.createServer(async (req,res)=>{
    try {
      const rel=new URL(req.url,'http://localhost').pathname.slice(1);
      const f=path.resolve(root,rel);
      if (!f.startsWith(root+path.sep)) throw Error('Invalid path');
      const b=await fs.readFile(f);
      res.setHeader('Content-Type',(mime[path.extname(f)]||'application/octet-stream')+'; charset=utf-8');
      res.end(b);
    } catch {res.writeHead(404).end();}
  });
  s.listen(0,'127.0.0.1',()=>resolve(s));
});
(async()=>{
  const server=await listen();
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch();
    for (const lang of ['en','fr']) {
      for (const width of [320,390,1280]) {
        const context=await browser.newContext({locale:lang==='fr'?'fr-CA':'en-CA',viewport:{width,height:850},hasTouch:width<600,acceptDownloads:true});
        await context.route('**/*',r=>{
          const u=new URL(r.request().url());
          return u.origin===origin && !/\b(?:GC-0515|decision-11|salary-disproportionality)\b/i.test(u.pathname)?r.continue():r.abort();
        });
        const page=await context.newPage();
        await page.goto(origin+'/staffing.html?lang='+lang+'#'+anchor,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(l=>document.documentElement.lang.toLowerCase().startsWith(l),lang);
        const section=page.locator('#'+anchor);
        assert.equal(await section.count(),1);
        assert.equal(await page.locator('#appointments-by-type-and-equity-group').count(),1);
        assert.equal(await section.locator('table tbody tr').count(),4);
        for(let i=0;i<4;i++) {
          const cells=section.locator('table tbody tr').nth(i).locator('td');
          for(let j=0;j<2;j++) {
            const n=lang==='fr'?expected[i][j].replace('.',',')+' %':expected[i][j]+'%';
            const l=cells.nth(j).locator('[lang="'+lang+'"]');
            assert(await l.isVisible());
            assert.equal((await l.innerText()).trim(),n);
            assert.equal(await cells.nth(j).locator('[lang="'+(lang==='en'?'fr':'en')+'"]').isVisible(),false);
          }
        }
        assert((await section.locator('h2').innerText()).includes(lang==='en'?'Non-advertised appointments':'Nominations non annoncées'));
        assert.equal(await page.evaluate(()=>location.hash),'#'+anchor);
        const p=section.locator('[role="region"]');
        await p.focus();
        assert.equal(await p.evaluate(e=>e===document.activeElement),true);
        const bounds=await section.evaluate(e=>({l:e.getBoundingClientRect().left,r:e.getBoundingClientRect().right,w:innerWidth}));
        assert(bounds.l>=-1&&bounds.r<=bounds.w+1,JSON.stringify(bounds));
        assert.match(await section.locator('a[lang="'+lang+'"]').getAttribute('href'),/#annex4$/);
        const waiting=page.waitForEvent('download');
        await section.locator('a[download]').click();
        const download=await waiting;
        assert.deepEqual(await fs.readFile(await download.path()),await fs.readFile(csv));
        await context.close();
        console.log('PASS',lang,width,'eight cells, region focus, source and native CSV');
      }
    }
    const plain=await browser.newContext({javaScriptEnabled:false});
    const page=await plain.newPage();
    await page.goto(origin+'/staffing.html#'+anchor,{waitUntil:'domcontentloaded'});
    assert(await page.locator('#'+anchor+' table tbody tr').first().isVisible());
    assert(await page.locator('#'+anchor+' h2 [lang="fr"]').isVisible());
    await plain.close();
    console.log('PASS bilingual no-script fallback');
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
