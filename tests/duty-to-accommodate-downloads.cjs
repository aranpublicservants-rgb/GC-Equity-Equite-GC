'use strict';
// T19-001 Batch D: Duty to Accommodate filtered CSV download checks.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};
const header = 'record_type,organization,social_model_plan_reviewed,audited_2026,audit_avg_calendar_days_to_case_closure,pses_source_url,plan_source_url,q87_satis_2024,q87_n_2024';
const fixtureRows = [
  '=2+2 Organization,0,10',
  'Blank Organization,,20',
  'Suppressed Organization,X,30',
];
for (let i = 4; i <= 15; i++) fixtureRows.push(`Organization ${i},${40 + i},${100 + i}`);
const fixture = header + '\n' + fixtureRows.map((row, i) => {
  const [organization, percent, sample] = row.split(',');
  return `organization,"${organization}",no,no,,https://example.gc.ca/pses,https://example.gc.ca/plan,${percent},${sample}`;
}).join('\n') + '\n';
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
      await p.route('**/duty-to-accommodate/data.csv', route => route.fulfill({contentType: 'text/csv; charset=utf-8', body: fixture}));
      await p.route('**/duty-to-accommodate/organization-search-fr.json', route => route.fulfill({contentType: 'application/json', body: '{"schema":1,"names":{}}'}));
      await p.goto(`${origin}duty-to-accommodate/?lang=${lang}`);
      await p.locator('#tableArea').waitFor({state: 'visible', timeout: 20000});
      assert.deepEqual(errors, []);
      assert.equal(await p.locator('#orgTbody tr').count(), 12, 'only first page is displayed');
      assert.equal(await p.locator('a[href="data.csv"]').getAttribute('download'),
        fr ? 'obligation-d-accommodement-fichier-complet-94-entrees-fr.csv' : 'duty-to-accommodate-full-94-row-research-file-en.csv');
      await p.locator('#exportRows').focus();
      assert.equal(await p.evaluate(() => document.activeElement.id), 'exportRows', 'download button is keyboard focusable');
      const event = p.waitForEvent('download');
      await p.locator('#exportRows').click();
      const download = await event;
      assert.match(download.suggestedFilename(), fr
        ? /^obligation-d-accommodement-organisations-filtrees-q87_satis_2024-fr-\d{4}-\d{2}-\d{2}\.csv$/
        : /^duty-to-accommodate-filtered-organizations-q87_satis_2024-en-\d{4}-\d{2}-\d{2}\.csv$/);
      const csv = await fs.readFile(await download.path(), 'utf8');
      assert.ok(csv.startsWith('\ufeff'), 'CSV has UTF-8 BOM');
      const lines = csv.trim().split(/\r\n/);
      assert.equal(lines.length, 16, 'all 15 filtered rows export, not only 12 displayed');
      assert.match(lines[0], fr ? /Organisation.*Portée.*Date de téléchargement.*Page source/ : /Organization.*Scope.*Download_date.*Source_page/);
      assert.ok(lines.slice(1).every(line => line.includes(fr ? 'Organisations filtrées : 15 sur 15' : 'Filtered organizations: 15 of 15')), 'scope travels with every row');
      assert.ok(csv.includes('"\'=2+2 Organization"'), 'formula-like organization is guarded');
      assert.match(csv, /"'=2\+2 Organization","[^"]*","0"/, 'zero percent is preserved');
      assert.match(csv, /"Blank Organization","[^"]*",""/, 'blank percent stays blank, never zero');
      assert.match(csv, /"Suppressed Organization","[^"]*","X"/, 'suppressed value stays verbatim');
      assert.match(await p.locator('#exportStatus').innerText(), fr ? /Téléchargement commencé/ : /Download started/);
      await p.evaluate(() => { URL.createObjectURL = () => { throw Error('blocked'); }; });
      await p.locator('#exportRows').click();
      assert.match(await p.locator('#exportStatus').innerText(), fr ? /n’a pas pu commencer/ : /could not start/);
      await ctx.close();
      console.log(`PASS duty-to-accommodate downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
