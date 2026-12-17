'use strict';
// T19-001 Lane B16: remaining staffing AR1 selected/matching-row CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const controls = [
  ['ar1t-download','[data-ar1t-reader] caption'],
  ['ar1aa-download','[data-ar1aa-reader] caption'],
  ['ar1p-download','[data-ar1p-reader] caption'],
  ['ar1-download','#ar1-results caption'],
  ['ar1q-download','#ar1q-regional-table caption'],
  ['ar1b-year-csv','[data-ar1b-reader] caption']
];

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
      assert.equal(await page.evaluate(()=>{
        const srcs=[...document.scripts].map(s=>s.src);
        const helper=srcs.findIndex(s=>s.includes('download-helper.js?v=20261216-staffing-ar1-remainder'));
        return helper>=0 && ['gc-ar1t-historical-recruitment.js','gc-ar1aa-regional-transitions.js','gc-ar1p-historical-occupations.js','gc-ar1-staffing.js','gc-ar1q-staffing.js','gc-ar1b-hiring-population.js']
          .every(name=>srcs.findIndex(s=>s.includes(name+'?v=20261216-staffing-ar1-remainder'))>helper);
      }),true);
      await page.evaluate(()=>{
        for (const details of document.querySelectorAll('details')) {
          if (!details.open) { details.open=true; details.dispatchEvent(new Event('toggle')); }
        }
      });
      for (const [id,captionSelector] of controls) {
        const button = page.locator('#'+id);
        await button.scrollIntoViewIfNeeded().catch(()=>{});
        await button.waitFor({state:'visible',timeout:60000});
        const label = await button.getAttribute('aria-label');
        const caption = await page.locator(captionSelector).first().textContent();
        assert.ok(caption?.trim(),`${id} caption`);
        assert.ok(label && label.endsWith(': '+caption.trim()),`${id} aria-label ${label} vs caption ${caption}`);
        const box = await button.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1,`${id} fits ${width}`);
      }
      for (const [id,pattern,header] of [
        ['ar1-download',new RegExp(`^gc-equity-staffing-ar1-${lang}\\.csv$`),fr?'Sujet':'Topic'],
        ['ar1q-download',new RegExp(`^GC-0200-\\d{4}-\\d{4}-${lang}\\.csv$`),'publication_status'],
        ['ar1b-year-csv',new RegExp(`^GC-0185-regional-\\d{4}-\\d{4}-${lang}\\.csv$`),fr?'Exercice':'Fiscal year']
      ]) {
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
        assert.ok(csv.includes(header),csv.slice(0,240));
        assert.ok(csv.trim().split('\r\n').length > 2,'selected rows present');
        const status = await button.evaluate(el=>el.parentElement.querySelector('.gce-download-status')?.textContent || '');
        assert.equal(status,fr?'Téléchargement commencé.':'Download started.');
      }
      assert.deepEqual(errors.filter(e=>/ar1aa|ar1b|ar1p|ar1q|ar1t|gc-ar1-staffing|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('Staffing AR1 remainder downloads: six caption-labelled controls, helper downloads, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
