'use strict';
// T19-001 Lane B6 D18: shared page print/save-as-PDF control.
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
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Print fixture</title>
<link rel="stylesheet" href="gc-shared-shell.css"></head>
<body><main><h1>${fr ? 'Page à imprimer' : 'Page to print'}</h1>
<nav aria-label="${fr ? 'Sur cette page' : 'On this page'}"><a href="#results">${fr ? 'Résultats' : 'Results'}</a></nav>
<section id="results"><h2>${fr ? 'Résultats' : 'Results'}</h2>
<div class="gce-local-table-tools"><button type="button">${fr ? 'Imprimer / enregistrer le tableau affiché' : 'Print / save displayed table'}</button></div>
<table><caption>${fr ? 'Population fictive, 2024' : 'Fixture population, 2024'}</caption>
<thead><tr><th>${fr ? 'Groupe' : 'Group'}</th><th>${fr ? 'Valeur' : 'Value'}</th></tr></thead>
<tbody><tr><td>${fr ? 'Femmes' : 'Women'}</td><td>X</td></tr><tr><td>${fr ? 'Zéro publié' : 'Published zero'}</td><td>0</td></tr></tbody></table>
<p class="source-note">${fr ? 'Source : fichier publié fictif.' : 'Source: fixture published file.'}</p>
<details id="method"><summary>${fr ? 'Méthode' : 'Method'}</summary><p>${fr ? 'Les valeurs supprimées ne sont pas des zéros.' : 'Suppressed values are not zero.'}</p></details>
</section></main>
<script src="gc-shared-shell.js"></script></body></html>`;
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
      const ctx = await browser.newContext({viewport: {width, height: 900}});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/page-print-fixture.html*', route => route.fulfill({
        contentType: 'text/html; charset=utf-8', body: fixture(lang),
      }));
      await page.goto(`${origin}page-print-fixture.html?lang=${lang}`);
      const button = page.locator('.gce-page-print button[data-gce-page-print]');
      await button.waitFor({state: 'visible', timeout: 20000});
      assert.equal(await page.locator('.gce-page-print').count(), 1);
      assert.equal(await button.innerText(), fr
        ? 'Imprimer / enregistrer cette page en PDF'
        : 'Print / save this page as PDF');
      assert.ok((await button.boundingBox()).height >= 44);
      assert.equal(await page.locator('.gce-local-table-tools button').count(), 1,
        'table print remains distinct');
      await page.evaluate(() => {
        window.__printState = null;
        window.print = () => {
          window.__printState = {
            methodOpen: document.getElementById('method').open,
            caption: document.querySelector('caption').textContent,
          };
        };
      });
      await button.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.__printState !== null);
      const printState = await page.evaluate(() => window.__printState);
      assert.equal(printState.methodOpen, true, 'closed method details open for print');
      assert.match(printState.caption, fr ? /Population fictive, 2024/ : /Fixture population, 2024/);
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      assert.equal(await page.locator('#method').evaluate(el => el.open), false,
        'details restore after print');

      await page.emulateMedia({media: 'print'});
      assert.equal(await button.isHidden(), true, 'page print control hidden in print');
      assert.equal(await page.locator('main nav').first().isHidden(), true, 'navigation hidden in print');
      assert.equal(await page.locator('.gce-local-table-tools').isHidden(), true, 'table tools hidden in print');
      assert.equal(await page.locator('caption').isVisible(), true, 'caption retained in print');
      assert.equal(await page.locator('.source-note').isVisible(), true, 'source retained in print');
      assert.equal(await page.locator('thead').evaluate(el => getComputedStyle(el).display), 'table-header-group');
      await page.emulateMedia({media: 'screen'});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        'page fits the screen');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS page print ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
