'use strict';
// T19-001 Lane B9: explorer-tools table Copy/CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml'};

function fixture(lang) {
  const fr = lang === 'fr';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Explorer tools fixture</title>
<style>body{font:1rem/1.5 system-ui,sans-serif;margin:1rem}table{border-collapse:collapse;max-width:100%}th,td{border:1px solid #777;padding:.4rem;overflow-wrap:anywhere}.tblwrap{overflow-x:auto;max-width:100%}button{min-height:44px}.gt-sr{position:absolute;left:-9999px}</style></head>
<body><main><h1>${fr?'Outils de l’explorateur':'Explorer tools'}</h1><section id="gcSubOrgCard"></section></main>
<script src="${prefix}assets/download-helper.js?v=20261216-explorer-tools"></script>
<script src="${prefix}gc-tools.js?v=20261216-explorer-tools"></script>
</body></html>`;
}

const indigenousCsv = [
  'department_or_agency,all_employees,first_nations_number,first_nations_pct',
  'Grand Total,1000,25,2.5',
  '"=SUM(A1:A2) Organization, with comma",100,0,0',
  'Suppressed organization,,,',
  ''
].join('\n');
const disabilityCsv = 'department_or_agency,all_employees\nGrand Total,1000\n';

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
      const ctx = await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
      await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(origin).origin});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/explorer-tools-fixture.html*',route=>route.fulfill({
        contentType:'text/html; charset=utf-8',body:fixture(lang)
      }));
      await page.route('**/data/october-2026/TBS_Indigenous_subgroups_by_department_2025.csv',route=>route.fulfill({
        contentType:'text/csv; charset=utf-8',body:indigenousCsv
      }));
      await page.route('**/data/october-2026/TBS_disability_subgroups_by_department_2024.csv',route=>route.fulfill({
        contentType:'text/csv; charset=utf-8',body:disabilityCsv
      }));
      await page.goto(`${origin}explorer-tools-fixture.html?lang=${lang}`);
      const copy = page.locator('#gcSubOrgCard [data-role="copytbl"]');
      const download = page.locator('#gcSubOrgCard [data-role="csvtbl"]');
      await copy.waitFor({state:'visible',timeout:20000});
      assert.match(await copy.getAttribute('aria-label'),fr
        ? /Copier le tableau : Premières Nations dans chaque organisation, 31 mars 2025/
        : /Copy table: First Nations in each organization, March 31, 2025/);
      assert.match(await download.getAttribute('aria-label'),fr
        ? /Télécharger le CSV : Premières Nations dans chaque organisation, 31 mars 2025/
        : /Download CSV: First Nations in each organization, March 31, 2025/);

      await copy.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(expected=>document.querySelector('#gcSubOrgCard [role="status"]')?.textContent===expected,
        fr?'Copié.':'Copied.');
      const copied = await page.evaluate(()=>navigator.clipboard.readText());
      assert.ok(copied.includes(fr
        ? 'Premières Nations dans chaque organisation, 31 mars 2025'
        : 'First Nations in each organization, March 31, 2025'),copied);
      assert.ok(copied.includes("'=SUM(A1:A2) Organization, with comma\t100\t0\t"+(fr?'0\u00a0%':'0%')),copied);
      assert.ok(copied.includes(fr
        ? 'Suppressed organization\tNon publié\tNon publié\tNon publié'
        : 'Suppressed organization\tNot published\tNot published\tNot published'),copied);
      assert.ok(copied.includes(fr
        ? 'Note : les valeurs supprimées ou non publiées restent telles qu’affichées. Une valeur supprimée n’est pas un zéro.'
        : 'Note: suppressed or not published values stay as shown. A suppressed value is not zero.'),copied);

      await download.focus();
      const [downloaded] = await Promise.all([
        page.waitForEvent('download',{timeout:20000}),
        page.keyboard.press('Enter')
      ]);
      assert.match(downloaded.suggestedFilename(),fr
        ? /^equite-gc-premieres-nations-dans-chaque-organisation-31-mars-2025-tableau-affiche-fr-\d{4}-\d{2}-\d{2}\.csv$/
        : /^gc-equity-first-nations-in-each-organization-march-31-2025-displayed-table-en-\d{4}-\d{2}-\d{2}\.csv$/,
        downloaded.suggestedFilename());
      const csv = await fs.readFile(await downloaded.path(),'utf8');
      assert.ok(csv.startsWith('\ufeff'),csv);
      assert.ok(csv.includes(fr
        ? '"Premières Nations dans chaque organisation, 31 mars 2025"'
        : '"First Nations in each organization, March 31, 2025"'),csv);
      assert.ok(csv.includes(fr
        ? '"Organisation","Ensemble des employés","Employés du sous-groupe","Part de l’organisation"'
        : '"Organization","All employees","Employees in the subgroup","Share of the organization"'),csv);
      assert.ok(csv.includes(fr
        ? '"Administration publique centrale","1\u202f000","25","2,5\u00a0%"'
        : '"Core public administration","1,000","25","2.5%"'),csv);
      assert.ok(csv.includes('"\'=SUM(A1:A2) Organization, with comma","100","0","'+(fr?'0\u00a0%':'0%')+'"'),csv);
      assert.ok(csv.includes(fr
        ? '"Suppressed organization","Non publié","Non publié","Non publié"'
        : '"Suppressed organization","Not published","Not published","Not published"'),csv);
      assert.equal(await page.locator('#gcSubOrgCard [role="status"]').innerText(),fr
        ? 'Téléchargement commencé. Tableau affiché exporté en CSV.'
        : 'Download started. Displayed table exported as CSV.');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,'page fits the screen');
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(`PASS explorer tools downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exit(1);});
