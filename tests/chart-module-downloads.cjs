'use strict';
// T19-001 Lane B10: chart-module SVG/PNG/CSV and copy helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml'};

function fixture(lang) {
  const fr = lang === 'fr';
  const title = fr ? 'Résultats publiés par groupe' : 'Published results by group';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font:1rem/1.5 system-ui,sans-serif;margin:1rem}table{border-collapse:collapse;max-width:100%}th,td{border:1px solid #777;padding:.4rem;overflow-wrap:anywhere}button{min-height:44px}</style></head>
<body><main><h1>${title}</h1>
<table><caption>${title}</caption><thead><tr><th>${fr?'Groupe':'Group'}</th><th>${fr?'Résultat publié (%)':'Published result (%)'}</th></tr></thead>
<tbody>
<tr><td>Alpha</td><td>${fr?'25 %':'25%'}</td></tr>
<tr><td>=SUM(A1:A2) Group</td><td>${fr?'0 %':'0%'}</td></tr>
<tr><td>${fr?'Groupe supprimé':'Suppressed group'}</td><td>X</td></tr>
<tr><td>${fr?'Groupe absent':'Missing group'}</td><td></td></tr>
</tbody></table>
<p class="source"><a href="https://example.gc.ca/source">${fr?'Source publiée':'Published source'}</a></p>
</main>
<script src="${prefix}assets/data-visuals.js?v=20261216-chart-module"></script>
</body></html>`;
}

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
      const title = fr ? 'Résultats publiés par groupe' : 'Published results by group';
      const ctx = await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});
      await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(origin).origin});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/chart-module-fixture.html*',route=>route.fulfill({
        contentType:'text/html; charset=utf-8',body:fixture(lang)
      }));
      await page.goto(`${origin}chart-module-fixture.html?lang=${lang}`);
      const widget = page.locator('main > .dv-widget').first();
      const csvButton = widget.locator('[data-dv-action="download-csv"]');
      await csvButton.waitFor({state:'visible',timeout:20000});
      assert.equal(await csvButton.getAttribute('aria-label'),
        `${fr?'Télécharger les lignes filtrées (CSV)':'Download filtered rows (CSV)'}: ${title}`);

      await csvButton.focus();
      const [csvDownload] = await Promise.all([
        page.waitForEvent('download',{timeout:20000}),
        page.keyboard.press('Enter')
      ]);
      assert.equal(csvDownload.suggestedFilename(),fr
        ? 'gc-equity-resultats-publies-par-groupe-lignes-filtrees-fr.csv'
        : 'gc-equity-published-results-by-group-filtered-rows-en.csv');
      const csv = await fs.readFile(await csvDownload.path(),'utf8');
      assert.ok(csv.startsWith('\ufeff'),csv);
      assert.ok(csv.includes(fr
        ? '"Groupe","Résultat publié (%)"\r\n"Alpha","25 %"\r\n"\'=SUM(A1:A2) Group","0 %"'
        : '"Group","Published result (%)"\r\n"Alpha","25%"\r\n"\'=SUM(A1:A2) Group","0%"'),csv);
      assert.ok(csv.includes(fr
        ? '"Groupe supprimé","X"\r\n"Groupe absent",""'
        : '"Suppressed group","X"\r\n"Missing group",""'),csv);
      assert.equal(await widget.locator('.dv-download-status').innerText(),
        fr?'Téléchargement commencé.':'Download started.');
      assert.equal(await page.evaluate(()=>typeof window.GCEDownloads?.downloadBlob),'function');
      assert.equal(await page.evaluate(()=>[...document.scripts].some(s=>s.src.includes('download-helper.js?v=20261216-chart-module'))),true);

      await widget.locator('summary[data-dv-action="options"]').click();
      const svgButton = widget.locator('[data-dv-action="download-svg"]');
      const pngButton = widget.locator('[data-dv-action="download-png"]');
      await svgButton.waitFor({state:'visible',timeout:20000});
      assert.equal(await svgButton.getAttribute('aria-label'),
        `${fr?'Télécharger le graphique (SVG)':'Download chart (SVG)'}: ${title}`);
      assert.equal(await pngButton.getAttribute('aria-label'),
        `${fr?'Télécharger le graphique (PNG)':'Download chart (PNG)'}: ${title}`);

      await svgButton.focus();
      const [svgDownload] = await Promise.all([
        page.waitForEvent('download',{timeout:20000}),
        page.keyboard.press('Enter')
      ]);
      assert.equal(svgDownload.suggestedFilename(),fr
        ? 'gc-equity-resultats-publies-par-groupe-graphique-fr.svg'
        : 'gc-equity-published-results-by-group-chart-en.svg');
      const svg = await fs.readFile(await svgDownload.path(),'utf8');
      assert.ok(svg.includes(title),svg.slice(0,500));
      assert.ok(svg.includes(fr?'Données sources et définitions :':'Source data and definitions:'),svg.slice(0,1000));

      await pngButton.focus();
      const [pngDownload] = await Promise.all([
        page.waitForEvent('download',{timeout:20000}),
        page.keyboard.press('Enter')
      ]);
      assert.equal(pngDownload.suggestedFilename(),fr
        ? 'gc-equity-resultats-publies-par-groupe-graphique-fr.png'
        : 'gc-equity-published-results-by-group-chart-en.png');
      const png = await fs.readFile(await pngDownload.path());
      assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);

      const explorer = page.locator('.dv-explorer');
      await explorer.locator('summary').click();
      const copyButton = explorer.locator('[data-dv-action="copy"]');
      await copyButton.waitFor({state:'visible',timeout:20000});
      assert.equal(await copyButton.getAttribute('aria-label'),
        `${fr?'Copier les données sélectionnées':'Copy selected evidence'}: ${title}`);
      await copyButton.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(expected=>document.querySelector('.dv-explorer .dv-copy-status')?.textContent===expected,
        fr?'Données copiées.':'Evidence copied.');
      const copied = await page.evaluate(()=>navigator.clipboard.readText());
      assert.ok(copied.startsWith(title),copied);
      assert.ok(copied.includes('https://example.gc.ca/source'),copied);
      assert.ok(copied.includes(fr
        ? 'Les valeurs absentes ou supprimées ne sont pas des zéros.'
        : 'Missing and suppressed values are not zero.'),copied);

      await explorer.locator('.dv-share').click();
      await page.waitForFunction(expected=>document.querySelector('.dv-share-status')?.textContent===expected,
        fr?'Lien du graphique copié.':'Chart link copied.');
      const shared = await page.evaluate(()=>navigator.clipboard.readText());
      assert.ok(shared.includes('chart='),shared);
      assert.ok(shared.endsWith('#gce-chart-explorer'),shared);

      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,'page fits the screen');
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(`PASS chart module downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exit(1);});
