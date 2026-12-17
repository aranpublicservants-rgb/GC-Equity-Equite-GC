'use strict';
// T19-001 Batch E: survey file browser dynamic download label checks.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};
const manifest = {datasets: [{sources: [{
  directory: 'pses-2024/fixture',
  title: {en: 'Fixture survey', fr: 'Sondage fictif'},
  url: 'https://example.gc.ca/source',
  parts: [
    {file: '01-1.csv.gz', rows: 10, bytes: 12345678},
    {file: '02-1.csv.gz', rows: 5},
  ],
}]}]};
const catalogue = {
  'data/source-register-status.json': {rows: [{id: 'GC-9999', name: 'Fixture source', excluded: false, verified: true, hosted: ['data/fixture.csv'], source: 'https://example.gc.ca/source'}]},
  'data/register-gaps-manifest.json': {entries: []},
  'data/csv-header-review-2026-11-26.json': {files: [{path: 'data/fixture.csv', dataRows: 3}]},
  'data/public-source-archive-2026-11-24/manifest.json': {files: [{path: 'data/fixture.csv', bytes: 2500000, rows: 3}]},
  'assets/added-sources.json': {packages: []},
};
(async () => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith(prefix)) throw Error('outside');
      let rel = decodeURIComponent(url.pathname.slice(prefix.length));
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside');
      const body = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
      res.end(body);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}${prefix}`;
  const browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport: {width, height: 900}, acceptDownloads: true});
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/data/pses-large-manifest.json', route => route.fulfill({contentType: 'application/json', body: JSON.stringify(manifest)}));
      // Cross-origin GZIP part with a known size: format, GZIP and localized size.
      await p.goto(`${origin}survey-file-browser.html?lang=${lang}`);
      await p.locator('#download').waitFor({state: 'visible', timeout: 20000});
      assert.deepEqual(errors, []);
      assert.equal(await p.locator('#download').innerText(),
        fr ? 'Télécharger le fichier choisi au complet (CSV, GZIP, 12,35 Mo)'
           : 'Download full chosen file (CSV, GZIP, 12.35 MB)');
      assert.match(await p.locator('#part-info').innerText(), fr ? /12,35 Mo/ : /12\.35 MB/);
      assert.equal(await p.locator('#download').getAttribute('download'), null,
        'no download attribute cross-origin');
      assert.equal(await p.locator('#download').getAttribute('href'),
        'https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/pses-data/pses/pses-2024/fixture/01-1.csv.gz',
        'href unchanged');
      // Unknown bytes: format only, no invented size.
      await p.selectOption('#part', '02-1.csv.gz');
      assert.equal(await p.locator('#download').innerText(),
        fr ? 'Télécharger le fichier choisi au complet (CSV, GZIP)'
           : 'Download full chosen file (CSV, GZIP)');
      assert.doesNotMatch(await p.locator('#part-info').innerText(), /MB|Mo/);
      // Language toggle relabels the dynamic label and part info.
      await p.selectOption('#part', '01-1.csv.gz');
      await p.evaluate(() => document.getElementById('language').click()); // sticky shell nav can intercept a pointer click
      assert.equal(await p.locator('#download').innerText(),
        fr ? 'Download full chosen file (CSV, GZIP, 12.35 MB)'
           : 'Télécharger le fichier choisi au complet (CSV, GZIP, 12,35 Mo)');
      assert.match(await p.locator('#part-info').innerText(), fr ? /12\.35 MB/ : /12,35 Mo/);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        'page fits the screen');
      // Same-origin catalogue CSV: download attribute carries the file name.
      for (const [rel, body] of Object.entries(catalogue)) {
        await p.route('**/' + rel, route => route.fulfill({contentType: 'application/json', body: JSON.stringify(body)}));
      }
      await p.goto(`${origin}survey-file-browser.html?lang=${lang}&catalogue=GC-9999`);
      await p.locator('#download').waitFor({state: 'visible', timeout: 20000});
      assert.equal(await p.locator('#download').innerText(),
        fr ? 'Télécharger le fichier choisi au complet (CSV, 2,5 Mo)'
           : 'Download full chosen file (CSV, 2.5 MB)');
      assert.equal(await p.locator('#download').getAttribute('download'), 'fixture.csv',
        'download attribute same-origin');
      assert.equal(await p.locator('#download').getAttribute('href'), 'data/fixture.csv', 'href unchanged');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS survey-file-browser downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
