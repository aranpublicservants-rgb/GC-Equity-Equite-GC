'use strict';
// T19-001 D08: catalogue filtered export provenance and archived-file format labels.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml'};
const entries = [
  {id:'GC-0001',name:'Women employee survey fixture',publisher:'Fixture publisher',period:'2024',format:'CSV',family:'PSES',scope:'workforce-context',kind:'file',approved:true,source:'https://example.gc.ca/women',bytes:100},
  {id:'GC-0002',name:'Staffing fixture',publisher:'Fixture publisher',period:'2025',format:'CSV',family:'PSC-staffing',scope:'workforce-context',kind:'file',approved:true,source:'https://example.gc.ca/staffing',bytes:100},
];
const status = {entries:2,rows:[
  {id:'GC-0001',excluded:null,source:'https://example.gc.ca/women',hosted:['data/fixture-women.csv.gz'],analysis:[]},
  {id:'GC-0002',excluded:null,source:'https://example.gc.ca/staffing',hosted:[],analysis:[]},
]};
async function downloadFrom(page, selector) {
  const [download] = await Promise.all([page.waitForEvent('download',{timeout:20000}), page.locator(selector).click()]);
  return {name:download.suggestedFilename(), text:await fs.readFile(await download.path(),'utf8')};
}
(async () => {
  const server = http.createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      let rel = decodeURIComponent(url.pathname.slice(1));
      if (!rel || rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root,rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside');
      res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
      res.end(await fs.readFile(file));
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0,'127.0.0.1',r));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, executablePath:process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const lang of ['en','fr']) for (const width of [320,390,1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e => errors.push(e.message));
      await page.route('**/*.json', route => {
        const url = route.request().url();
        let body = {};
        if (url.includes('public-source-register')) body = {entries};
        else if (url.includes('source-register-status')) body = status;
        else if (url.includes('public-source-archive')) body = {files:[]};
        else if (url.includes('pses-large-manifest')) body = {datasets:[]};
        else if (url.includes('restored-datasets')) body = {files:[]};
        else if (url.includes('added-sources')) body = {packages:[]};
        return route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
      });
      await page.goto(`${origin}data-catalogue.html?lang=${lang}`);
      await page.locator('#download:not([disabled])').waitFor({timeout:20000});
      await page.locator('#records').getByText('fixture-women.csv.gz (CSV, GZIP)').waitFor({timeout:20000});
      assert.ok((await page.locator('#additional-source-downloads').innerText()).includes('pses2011-overall.csv (CSV)'));
      assert.ok((await page.locator('#october-source-documents').innerText()).includes(fr ? 'Télécharger le fichier archivé (DOCX)' : 'Download archived file (DOCX)'));

      const all = await downloadFrom(page,'#download');
      assert.match(all.name, fr ? /^equite-gc-sources-toutes-fr-\d{4}-\d{2}-\d{2}\.csv$/ : /^gc-equity-sources-all-en-\d{4}-\d{2}-\d{2}\.csv$/, all.name);
      assert.ok(all.text.includes('"export_scope","matching_records","catalogue_records"'), all.text);
      assert.ok(all.text.includes('"GC-0001"') && all.text.includes('"GC-0002"'), all.text);
      assert.ok(all.text.includes(fr ? '"all","2","2"' : '"all","2","2"'), all.text);
      assert.equal(await page.locator('#download-status').innerText(), fr ? 'Téléchargement commencé.' : 'Download started.');

      await page.locator('#q').fill('Women');
      await page.waitForFunction(() => document.querySelectorAll('#records tr').length === 1);
      const filtered = await downloadFrom(page,'#download');
      assert.match(filtered.name, fr ? /^equite-gc-sources-filtrees-fr-\d{4}-\d{2}-\d{2}\.csv$/ : /^gc-equity-sources-filtered-en-\d{4}-\d{2}-\d{2}\.csv$/, filtered.name);
      assert.ok(filtered.text.includes('"GC-0001"') && !filtered.text.includes('"GC-0002"'), filtered.text);
      assert.ok(filtered.text.includes('"filtered","1","2","Women"'), filtered.text);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, 'page fits');
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(`PASS catalogue downloads ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
