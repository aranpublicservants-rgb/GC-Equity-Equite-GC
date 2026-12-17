'use strict';
// T19-001 Lane B11: AR1 staffing reader selected-results CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const buttons = ['ar1bb-download','ar1bb-moves-download','ar1bb-hp-download','ar1dd-csv','ar1ee-csv'];

(async () => {
  const server = http.createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      if (!url.pathname.startsWith(prefix)) throw Error('outside');
      let rel = decodeURIComponent(url.pathname.slice(prefix.length));
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root,rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside');
      const body = await fs.readFile(file);
      res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
      res.end(body);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin = `http://127.0.0.1:${server.address().port}${prefix}`;
  const browser = await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const lang of ['en','fr']) for (const width of [320,390,1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(`${origin}staffing.html?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      assert.equal(await page.evaluate(()=>[...document.scripts].some(s=>s.src.includes('download-helper.js?v=20261216-staffing-ar1'))),true);
      for (const id of buttons) {
        const button = page.locator('#'+id);
        await button.waitFor({state:'visible',timeout:60000});
        const label = await button.getAttribute('aria-label');
        const caption = await button.evaluate(el=>el.closest('section')?.querySelector('table caption')?.textContent?.trim() || '');
        assert.ok(caption,`${id} caption`);
        assert.ok(label && label.endsWith(': '+caption),`${id} aria-label ${label} vs caption ${caption}`);
        const box = await button.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1,`${id} fits ${width}`);
      }
      // Actual downloads: acting appointments and staffing language.
      for (const [id,pattern] of [['ar1bb-download',new RegExp(`^GC-0210-acting-\\d{4}-\\d{4}-${lang}\\.csv$`)],
                                  ['ar1dd-csv',new RegExp(`^GC-0212-staffing-language-\\d{4}-\\d{4}-.+ -${lang}\\.csv$`.replace(' ',''))]]) {
        const button = page.locator('#'+id);
        await button.scrollIntoViewIfNeeded();
        await button.focus();
        const [download] = await Promise.all([
          page.waitForEvent('download',{timeout:30000}),
          page.keyboard.press('Enter')
        ]);
        assert.match(download.suggestedFilename(),pattern);
        const csv = await fs.readFile(await download.path(),'utf8');
        assert.ok(csv.startsWith('\ufeff'),csv.slice(0,80));
        assert.ok(csv.includes('fiscal_year'),csv.slice(0,200));
        assert.ok(csv.trim().split('\r\n').length > 2,'selected rows present');
        const status = await button.evaluate(el=>el.parentElement.querySelector('.gce-download-status')?.textContent || '');
        assert.equal(status,fr?'Téléchargement commencé.':'Download started.');
      }
      assert.deepEqual(errors.filter(e=>/ar1bb|ar1dd|ar1ee|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('Staffing AR1 downloads: five caption-labelled controls, helper downloads, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
