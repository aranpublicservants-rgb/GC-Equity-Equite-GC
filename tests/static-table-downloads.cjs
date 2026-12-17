'use strict';
// T19-001 Lane B6: static non-chartable table CSV/copy and shared helper.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};

function fixture(lang) {
  const fr = lang === 'fr';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Static table fixture</title>
<style>body{font:1rem/1.5 system-ui,sans-serif;margin:1rem}table{border-collapse:collapse;max-width:100%}th,td{border:1px solid #777;padding:.4rem}.fr[lang="fr"]{display:${fr ? 'inline' : 'none'}}.en[lang="en"]{display:${fr ? 'none' : 'inline'}}</style></head>
<body><main><h1>${fr ? 'Tableau statique' : 'Static table'}</h1>
<section><h2>${fr ? 'Résultats affichés' : 'Displayed results'}</h2>
<table id="static-table"><caption><span class="en" lang="en">Representation, displayed rows</span><span class="fr" lang="fr">Représentation, lignes affichées</span></caption>
<thead><tr><th rowspan="2"><span class="en" lang="en">Group</span><span class="fr" lang="fr">Groupe</span></th><th colspan="2">${fr ? 'Valeur' : 'Value'}</th></tr>
<tr><th>${fr ? 'Part' : 'Share'}</th><th>${fr ? 'Note' : 'Note'}</th></tr></thead>
<tbody>
<tr><td>${fr ? 'Femmes' : 'Women'}</td><td>X</td><td></td></tr>
<tr><td>${fr ? 'Zéro publié' : 'Published zero'}</td><td>0</td><td>=SUM(A1:A2)</td></tr>
<tr hidden><td>${fr ? 'Ligne masquée' : 'Hidden row'}</td><td>99</td><td>${fr ? 'Ne pas exporter' : 'Do not export'}</td></tr>
</tbody><tfoot><tr><td>${fr ? 'Total affiché' : 'Displayed total'}</td><td>0</td><td>X</td></tr></tfoot></table>
<p class="source-note">${fr ? 'Source : fichier publié fictif, population fictive, 2024.' : 'Source: fixture published file, fixture population, 2024.'} <a href="https://example.gc.ca/source">example.gc.ca</a></p></section>
<section><h2>${fr ? 'Tableau visualisable' : 'Chartable table'}</h2>
<div class="dv-widget"><button type="button" data-dv-action="download-csv">${fr ? 'Télécharger les lignes filtrées (CSV)' : 'Download filtered rows (CSV)'}</button></div>
<table id="chartable-table"><caption>${fr ? 'Tableau déjà servi' : 'Already served table'}</caption><thead><tr><th>${fr ? 'Groupe' : 'Group'}</th><th>${fr ? 'Valeur' : 'Value'}</th></tr></thead><tbody><tr><td>A</td><td>1</td></tr></tbody></table>
</section></main>
<script>document.querySelector('.dv-widget')._gceSourceTable=document.getElementById('chartable-table');</script>
<script src="gc-built-in-ai.js"></script></body></html>`;
}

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
      await ctx.addInitScript(() => {
        window.__copied = '';
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {writeText: async text => { window.__copied = text; }},
        });
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/static-table-fixture.html*', route => route.fulfill({
        contentType: 'text/html; charset=utf-8', body: fixture(lang),
      }));
      await page.goto(`${origin}static-table-fixture.html?lang=${lang}`);
      const bars = page.locator('.gce-local-table-tools');
      await bars.first().waitFor({state: 'visible', timeout: 20000});
      assert.equal(await bars.count(), 2);

      const staticBar = bars.nth(0);
      await staticBar.locator('.gce-local-table-toggle').click();
      const downloadButton = staticBar.locator('[data-local-label="download"]');
      const copyButton = staticBar.locator('[data-local-label="copy"]');
      await downloadButton.waitFor({state: 'visible'});
      assert.match(await downloadButton.getAttribute('aria-label'),
        fr ? /Représentation, lignes affichées/ : /Representation, displayed rows/);
      const [download] = await Promise.all([
        page.waitForEvent('download', {timeout: 20000}),
        downloadButton.click(),
      ]);
      const name = download.suggestedFilename();
      assert.match(name, fr
        ? /^equite-gc-representation-lignes-affichees-lignes-affichees-fr-\d{4}-\d{2}-\d{2}\.csv$/
        : /^gc-equity-representation-displayed-rows-displayed-rows-en-\d{4}-\d{2}-\d{2}\.csv$/, name);
      const csv = await fs.readFile(await download.path(), 'utf8');
      assert.ok(csv.startsWith('\ufeff'), csv);
      assert.ok(csv.includes(fr ? '"Groupe","Valeur","Valeur"' : '"Group","Value","Value"'), csv);
      assert.ok(csv.includes(fr ? '"Groupe","Part","Note"' : '"Group","Share","Note"'), csv);
      assert.ok(csv.includes(fr ? '"Femmes","X",""' : '"Women","X",""'), csv);
      assert.ok(csv.includes(fr ? '"Zéro publié","0","\'=SUM(A1:A2)"' : '"Published zero","0","\'=SUM(A1:A2)"'), csv);
      assert.ok(csv.includes(fr ? '"Total affiché","0","X"' : '"Displayed total","0","X"'), csv);
      assert.ok(!csv.includes(fr ? 'Ligne masquée' : 'Hidden row'), csv);
      assert.ok(!csv.includes(fr ? 'Representation, displayed rows' : 'Représentation, lignes affichées'), csv);
      assert.equal(await staticBar.locator('.gce-local-table-status').innerText(),
        fr ? 'Téléchargement commencé.' : 'Download started.');

      await copyButton.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.__copied.length > 0);
      const copied = await page.evaluate(() => window.__copied);
      assert.ok(copied.includes(fr ? 'Représentation, lignes affichées' : 'Representation, displayed rows'), copied);
      assert.ok(copied.includes(fr ? 'Femmes\tX\t' : 'Women\tX\t'), copied);
      assert.ok(copied.includes(fr ? 'Zéro publié\t0\t=SUM(A1:A2)' : 'Published zero\t0\t=SUM(A1:A2)'), copied);
      assert.ok(copied.includes(fr ? 'population fictive, 2024' : 'fixture population, 2024'), copied);
      assert.ok(copied.includes(fr
        ? 'Les valeurs manquantes ou supprimées ne sont pas des zéros.'
        : 'Missing and suppressed values are not zero.'), copied);
      assert.ok(!copied.includes(fr ? 'Ligne masquée' : 'Hidden row'), copied);
      assert.equal(await staticBar.locator('.gce-local-table-status').innerText(), fr ? 'Copié.' : 'Copied.');

      const chartableBar = bars.nth(1);
      await chartableBar.locator('.gce-local-table-toggle').click();
      assert.equal(await chartableBar.locator('[data-local-label="download"]').isHidden(), true,
        'chartable table must not get a duplicate CSV action');
      assert.equal(await chartableBar.locator('[data-local-label="copy"]').isHidden(), true,
        'chartable table must not get a duplicate copy action');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        'page fits the screen');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS static table downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
