'use strict';
// T19-001 Lane B14: organizations directory CSV helper migration.
// Root organizations.js has no HTML loader on the current site (organizations.html
// uses the static directory), so this test mounts the module's expected directory
// DOM in a harness page, loads the real helper before the real module, stubs only
// the four directory JSON responses, and checks the actual filtered CSV download.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const fixtures = {
  'assets/workspace-data.json': {DEPT_FR:{'Alpha Department':'Ministère Alpha'},DEPTS:[],PSES_DEPT:{},plans:[],sources:{}},
  'assets/federal-organizations-2026-10-15.json': {organizations:['Alpha Department','Beta Agency']},
  'data/call-to-action-comparisons.json': {organizations:[]},
  'data/snps-2025-by-organization.json': {orgs:{}},
};
const harness = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Organizations download harness</title>
<style>body{margin:0;font-family:sans-serif}button{max-inline-size:100%;white-space:normal;min-block-size:44px}.table-wrap{overflow:auto}</style>
<script src="${prefix}assets/download-helper.js"></script></head><body><main>
<button type="button" id="lang">Français</button>
<a id="official" href="https://www.canada.ca/en/government/dept.html">Official</a>
<form id="filters"><label for="q">Search</label><input id="q" type="search">
<label for="category">Show</label><select id="category"><option value="all">All</option><option value="data">With data</option><option value="nodata">Without data</option></select></form>
<p id="count" role="status"></p>
<div class="table-wrap"><table><caption data-i18n="caption">Federal organizations and available published datasets</caption>
<thead><tr><th>Organization</th><th>Coverage</th><th>Details</th></tr></thead><tbody id="rows"></tbody></table></div>
<p><button type="button" id="download" data-i18n="csv">Download CSV</button></p>
<div id="details"></div>
</main><script src="${prefix}organizations.js"></script></body></html>`;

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
      await page.route('**/organizations-download-harness.html*', route => route.fulfill({contentType:'text/html; charset=utf-8',body:harness}));
      for (const [rel,data] of Object.entries(fixtures)) {
        await page.route('**/' + rel, route => route.fulfill({contentType:'application/json',body:JSON.stringify(data)}));
      }
      await page.goto(`${origin}organizations-download-harness.html?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadText),'function');
      const order = await page.evaluate(()=>{
        const srcs=[...document.scripts].map(s=>s.src);
        return [srcs.findIndex(s=>s.includes('download-helper.js')),srcs.findIndex(s=>s.endsWith('/organizations.js'))];
      });
      assert.ok(order[0] >= 0 && order[1] > order[0], 'helper loads before organizations module');
      const button = page.locator('#download');
      await button.waitFor({state:'visible',timeout:60000});
      await page.waitForFunction(()=>document.querySelectorAll('#rows tr').length >= 2,null,{timeout:60000});
      const caption = fr ? 'Organismes fédéraux et jeux de données publiés disponibles' : 'Federal organizations and available published datasets';
      assert.equal((await page.locator('table caption').textContent()).trim(), caption);
      assert.equal(await button.getAttribute('aria-label'), (fr?'Télécharger CSV: ':'Download CSV: ') + caption);
      const box = await button.boundingBox();
      assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1,`download button fits ${width}`);
      // Filter to one organization: the CSV must carry only the matching row.
      await page.fill('#q','Alpha');
      await page.waitForFunction(()=>document.querySelectorAll('#rows tr').length === 1,null,{timeout:60000});
      const [download] = await Promise.all([
        page.waitForEvent('download',{timeout:30000}),
        (async () => { await button.focus(); await page.keyboard.press('Enter'); })(),
      ]);
      assert.equal(download.suggestedFilename(),'GC-Equity-Federal-Organizations.csv');
      const csv = await fs.readFile(await download.path(),'utf8');
      assert.ok(csv.startsWith('\ufeff'), 'BOM preserved');
      assert.ok(csv.includes('"Government of Canada directory entry"'), 'header preserved');
      assert.ok(csv.includes('"Alpha Department","Ministère Alpha"'), 'matching row with French name');
      assert.ok(!csv.includes('Beta Agency'), 'non-matching row excluded');
      assert.equal(csv.trim().split('\r\n').length,2,'header plus one filtered row');
      assert.equal(await page.locator('.gce-download-status').textContent(), fr?'Téléchargement commencé.':'Download started.');
      assert.deepEqual(errors.filter(e=>/organizations\.js|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('Organizations downloads: caption-labelled control, filtered helper CSV with BOM, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
