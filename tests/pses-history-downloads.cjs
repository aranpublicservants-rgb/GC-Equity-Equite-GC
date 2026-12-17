'use strict';
// T19-001 Lane B13: PSES history reader selected-results CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const readers = [
  {section:'#pses-2017-equity', button:'[data-p17-download]', caption:'#pses-2017-equity table caption', question:'[data-p17-question]', file:/^pses-2017-g_q63\.csv$/, source:'GC-0019'},
  {section:'#pses-2019-equity', button:'[data-p19-download]', caption:'#pses-2019-equity table caption', file:/^pses-2019-gc-0040-group-1-topic-7-(en|fr)\.csv$/, source:'GC-0040'},
  {section:'#pses-2020-equity', button:'[data-p20-download]', caption:'#pses-2020-equity table caption', file:/^pses-2020-gc-0051-group-1-topic-7-(en|fr)\.csv$/, source:'GC-0051'},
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
  const downloadAndCheck = async (page, reader, keyboard) => {
    const button = page.locator(reader.button).first();
    await button.scrollIntoViewIfNeeded();
    const [download] = await Promise.all([
      page.waitForEvent('download',{timeout:30000}),
      keyboard ? (async () => { await button.focus(); await page.keyboard.press('Enter'); })() : button.click(),
    ]);
    assert.match(download.suggestedFilename(), reader.file);
    const csv = await fs.readFile(await download.path(),'utf8');
    assert.ok(csv.startsWith('\ufeff'), 'BOM preserved: ' + csv.slice(0,80));
    assert.ok(csv.includes(reader.source), `${reader.source} in CSV`);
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
      await page.goto(`${origin}equity-history/?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      const order = await page.evaluate(()=>{
        const srcs=[...document.scripts].map(s=>s.src);
        const helper=srcs.findIndex(s=>s.includes('download-helper.js'));
        return [helper, ...['pses-2019-history.js','pses-2020-confirmed-history.js','pses-2017-equity-history.js'].map(name=>srcs.findIndex(s=>s.includes(name)))];
      });
      assert.ok(order[0] >= 0 && order.slice(1).every(index=>index > order[0]), 'helper loads before PSES history modules');
      for (const reader of readers) {
        await page.locator(reader.section).scrollIntoViewIfNeeded();
        const button = page.locator(reader.button).first();
        await button.waitFor({state:'visible',timeout:60000});
        const label = await button.getAttribute('aria-label');
        const caption = await page.locator(reader.caption).first().textContent().then(s=>(s||'').trim());
        assert.ok(caption,`${reader.section} caption`);
        assert.ok(label && label.endsWith(caption),`${reader.section} aria-label ${label} vs caption ${caption}`);
        if (reader.question) {
          const question = await page.locator(reader.question).first().textContent().then(s=>(s||'').trim());
          assert.ok(question && label.includes(question),`${reader.section} aria-label includes question`);
        }
        const box = await button.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1,`${reader.section} fits ${width}`);
      }
      await downloadAndCheck(page, readers[0], false);
      assert.equal(await page.locator('#pses-2017-equity .gce-download-status').first().textContent(), fr?'Téléchargement commencé.':'Download started.');
      await downloadAndCheck(page, readers[1], true);
      assert.equal(await page.locator('#pses-2019-equity .gce-download-status').first().textContent(), fr?'Téléchargement commencé.':'Download started.');
      await downloadAndCheck(page, readers[2], false);
      assert.equal(await page.locator('#pses-2020-equity .gce-download-status').first().textContent(), fr?'Téléchargement commencé.':'Download started.');
      assert.deepEqual(errors.filter(e=>/pses-(2017|2019|2020)|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('PSES history downloads: caption-labelled controls, helper downloads with BOM, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
