'use strict';
// T19-001 Lane B12: SNPS reader selected-results CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
// selector, caption selector relative to the button's section/mount
const staffingButtons = [
  ['#spr-download', '#snps-2025-promotion-reasons table caption'],
  ['#snps-2025-assessment-accommodation-disability button', '#snps-2025-assessment-accommodation-disability table caption'],
  ['#snps-2025-staffing-barrier-stages button', '#snps-2025-staffing-barrier-stages table caption'],
  ['#snps-wave1-subgroups [data-w1-dl-view]', '#snps-wave1-subgroups table caption'],
  ['[data-grounds-download]', '[data-grounds-results] table caption'],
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
  const downloadAndCheck = async (page, button, pattern, fr, keyboard) => {
    await button.scrollIntoViewIfNeeded();
    const [download] = await Promise.all([
      page.waitForEvent('download',{timeout:30000}),
      keyboard ? (async () => { await button.focus(); await page.keyboard.press('Enter'); })() : button.click(),
    ]);
    assert.match(download.suggestedFilename(), pattern);
    const csv = await fs.readFile(await download.path(),'utf8');
    assert.ok(csv.startsWith('\ufeff'), 'BOM preserved: ' + csv.slice(0,80));
    assert.ok(csv.trim().split('\r\n').length > 1, 'selected rows present');
    return csv;
  };
  try {
    for (const lang of ['en','fr']) for (const width of [320,390,1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(`${origin}staffing.html?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      // Open the reported-grounds details so its module mounts.
      await page.evaluate(()=>{const d=document.getElementById('snps-2025-reported-staffing-grounds'); if(d && !d.open) d.open=true;});
      for (const [selector,captionSelector] of staffingButtons) {
        const button = page.locator(selector).first();
        await button.waitFor({state:'visible',timeout:60000});
        const label = await button.getAttribute('aria-label');
        const caption = await page.locator(captionSelector).first().textContent().then(s=>(s||'').trim());
        assert.ok(caption,`${selector} caption`);
        assert.ok(label && label.endsWith(': '+caption),`${selector} aria-label ${label} vs caption ${caption}`);
        const box = await button.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1,`${selector} fits ${width}`);
      }
      // Actual downloads: promotion reasons (keyboard), barrier stages, Wave1 displayed rows.
      await downloadAndCheck(page, page.locator('#spr-download'),
        new RegExp(`^2025-SNPS-.+-${lang}\\.csv$`), fr, true);
      let status = await page.locator('#spr-download').evaluate(el=>el.parentElement.querySelector('.gce-download-status')?.textContent || '');
      assert.equal(status, fr?'Téléchargement commencé.':'Download started.');
      await downloadAndCheck(page, page.locator('#snps-2025-staffing-barrier-stages button').first(),
        /^snps-2025-GC-\d{4}-.+\.csv$/, fr, false);
      status = await page.locator('#snps-2025-staffing-barrier-stages .gce-download-status').first().textContent();
      assert.equal(status, fr?'Téléchargement commencé.':'Download started.');
      await downloadAndCheck(page, page.locator('#snps-wave1-subgroups [data-w1-dl-view]').first(),
        new RegExp(`^GC-Equity-.+-${lang}\\.csv$`), fr, false);
      status = await page.locator('#snps-wave1-subgroups [data-w1-download-status]').first().textContent();
      assert.equal(status, fr?'Téléchargement commencé.':'Download started.');
      assert.deepEqual(errors.filter(e=>/snps|download-helper/i.test(e)),[]);
      await ctx.close();
    }
    // ISC 2021 reader and a Wave1 community page at phone width, both languages.
    for (const lang of ['en','fr']) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport:{width:390,height:1000},acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(`${origin}isc/employees-with-disabilities/?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      const iscButton = page.locator('[data-isc-snps-2021] button').first();
      await iscButton.waitFor({state:'visible',timeout:60000});
      const iscLabel = await iscButton.getAttribute('aria-label');
      const iscCaption = await page.locator('[data-isc-snps-2021] table caption').first().textContent().then(s=>(s||'').trim());
      assert.ok(iscLabel && iscLabel.endsWith(': '+iscCaption),`isc aria-label ${iscLabel} vs caption ${iscCaption}`);
      await downloadAndCheck(page, iscButton, new RegExp(`^isc-snps-2021-.+-${lang}\\.csv$`), fr, false);
      const iscStatus = await page.locator('[data-isc-snps-2021] .gce-download-status').first().textContent();
      assert.equal(iscStatus, fr?'Téléchargement commencé.':'Download started.');

      await page.goto(`${origin}communities/black/?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      const order = await page.evaluate(()=>{
        const srcs=[...document.scripts].map(s=>s.src);
        return [srcs.findIndex(s=>s.includes('download-helper.js')), srcs.findIndex(s=>s.includes('snps-wave1-subgroups.js'))];
      });
      assert.ok(order[0] >= 0 && order[1] > order[0], 'helper loads before Wave1 module');
      const w1Button = page.locator('#snps-wave1-black [data-w1-dl-view]').first();
      await w1Button.waitFor({state:'visible',timeout:60000});
      const w1Label = await w1Button.getAttribute('aria-label');
      const w1Caption = await page.locator('#snps-wave1-black table caption').first().textContent().then(s=>(s||'').trim());
      assert.ok(w1Label && w1Label.endsWith(': '+w1Caption),`wave1 aria-label ${w1Label} vs caption ${w1Caption}`);
      assert.deepEqual(errors.filter(e=>/snps|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('SNPS downloads: caption-labelled controls, helper downloads with BOM, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
