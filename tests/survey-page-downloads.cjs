'use strict';
// T19-001 Lane B15: Public Service Employee Survey page CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const outputs = [
  {host:'#history-out', file:'pses-history-00-Q12.csv'},
  {host:'#groups-out', file:'pses-2024-groups-00-Q12.csv'},
  {host:'#gaps-out', file:'pses-2024-gaps-00-Q12.csv'},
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
      await page.goto(`${origin}public-service-employee-survey/?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      const order = await page.evaluate(()=>{
        const srcs=[...document.scripts].map(s=>s.src);
        return [srcs.findIndex(s=>s.includes('download-helper.js')),srcs.findIndex(s=>s.includes('public-service-employee-survey/page.js'))];
      });
      assert.ok(order[0] >= 0 && order[1] > order[0], 'helper loads before survey page module');
      for (const [index,output] of outputs.entries()) {
        const button = page.locator(`${output.host} button.gcw-btn`).first();
        await button.waitFor({state:'visible',timeout:60000});
        await button.scrollIntoViewIfNeeded();
        const caption = (await page.locator(`${output.host} table caption`).first().textContent() || '').trim();
        const label = await button.getAttribute('aria-label');
        assert.ok(caption, `${output.host} caption`);
        assert.equal(label, `${fr?'Télécharger ces lignes (CSV)':'Download these rows (CSV)'}: ${caption}`);
        const box = await button.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `${output.host} fits ${width}`);
        const [download] = await Promise.all([
          page.waitForEvent('download',{timeout:30000}),
          index === 1
            ? (async () => { await button.focus(); await page.keyboard.press('Enter'); })()
            : button.click(),
        ]);
        assert.equal(download.suggestedFilename(), output.file);
        const csv = await fs.readFile(await download.path(),'utf8');
        assert.ok(csv.startsWith('\ufeff'), `${output.file} BOM preserved`);
        assert.ok(csv.includes(fr?'"Organisme","Question","Mesure"':'"Organization","Question","Measure"'), `${output.file} header preserved`);
        assert.ok(csv.trim().split('\r\n').length > 1, `${output.file} rows present`);
        if (output.host === '#gaps-out') {
          assert.ok(csv.trim().split('\r\n').length > 21, 'gaps download keeps every ranked row, not only the 20 shown');
        }
        assert.equal(
          await page.locator(`${output.host} .gce-download-status`).first().textContent(),
          fr?'Téléchargement commencé.':'Download started.'
        );
      }
      assert.deepEqual(errors.filter(e=>/public-service-employee-survey\/page\.js|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('Survey page downloads: caption-labelled controls, helper CSVs with BOM, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
