'use strict';
// T19-001 Lane B8: Women filtered/selected CSV helper migration.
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
  const levels = ['EX-01','EX-02','EX-03','EX-04','EX-05'];
  const counts = [2639,1264,820,186,103];
  const rows = levels.map((level,i)=>`<tr><th><span class="en">${level}</span><span class="fr">${level}</span></th><td data-sort="${counts[i]}"><span class="en">${counts[i]}</span><span class="fr">${counts[i]}</span></td></tr>`).join('')
    + '<tr><th><span class="en">All executive levels</span><span class="fr">Tous les niveaux de cadres supérieurs</span></th><td data-sort="5012"><span class="en">5,012</span><span class="fr">5 012</span></td></tr>';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Women fixture</title>
<style>body{font:1rem/1.5 system-ui,sans-serif;margin:1rem}table{border-collapse:collapse;max-width:100%}th,td{border:1px solid #777;padding:.4rem;overflow-wrap:anywhere}.tblwrap{overflow-x:auto;max-width:100%}button,a{min-height:44px}html[lang="en"] .fr{display:none}html[lang="fr"] .en{display:none}</style></head>
<body><main><h1>${fr?'Femmes':'Women'}</h1>
<div id="women-gc0350-2026">
<div id="women-gc0350-controls" hidden>
<label>Year <select id="women-gc0350-year"></select></label>
<label>Part <select id="women-gc0350-universe"></select></label>
<p id="women-gc0350-status" role="status"></p></div>
<script src="${prefix}assets/download-helper.js?v=20261216-women-tables"></script>
<script type="module" src="${prefix}women-femmes/women-executive-history.js?v=20261216-download-helper"></script>
<div class="tblwrap"><table id="women-gc0350-table"><caption><span class="en">Women executives in the federal public service, March 2026</span><span class="fr">Femmes cadres dans la fonction publique fédérale, mars 2026</span></caption><tbody>${rows}</tbody></table></div>
<p id="women-gc0350-note"><span class="en">Original note.</span><span class="fr">Note originale.</span></p>
<p class="dl"><a class="en" download="women-executives-federal-public-service-march-2026.csv" href="data:text/csv,original">Download this table (CSV)</a><a class="fr" download="femmes-cadres-fonction-publique-federale-mars-2026.csv" href="data:text/csv,original">Télécharger ce tableau (CSV)</a></p>
</div>
<div class="tblwrap"><table id="tdept"><caption><span class="en">Women’s representation and departmental workforce availability, March 31, 2025</span><span class="fr">Représentation des femmes et disponibilité ministérielle, 31 mars 2025</span></caption><tbody>
<tr><td><span class="en">=SUM(A1:A2) Organization</span><span class="fr">=SUM(A1:A2) Organisme</span></td><td data-sort="100"></td><td data-sort="0"></td><td data-sort="0"></td><td data-sort=""></td><td data-sort=""></td><td><span class="en">X</span><span class="fr">X</span></td></tr>
<tr hidden><td><span class="en">Hidden organization</span><span class="fr">Organisme masqué</span></td><td data-sort="9"></td><td data-sort="9"></td><td data-sort="9"></td><td data-sort="9"></td><td data-sort="9"></td><td><span class="en">Hidden</span><span class="fr">Masqué</span></td></tr>
</tbody></table></div>
<p><button type="button" id="women-dept-filtered-csv"><span class="en">Download filtered organizations (CSV)</span><span class="fr">Télécharger les organismes filtrés (CSV)</span></button></p>
</main>
<script defer src="${prefix}women-femmes/assets/women-representation-export.js?v=20261216-download-helper"></script>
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
      const ctx = await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/women-fixture.html*',route=>route.fulfill({
        contentType:'text/html; charset=utf-8',body:fixture(lang)
      }));
      await page.goto(`${origin}women-fixture.html?lang=${lang}`);
      const filtered = page.locator('#women-dept-filtered-csv');
      assert.match(await filtered.getAttribute('aria-label'),fr
        ? /Télécharger les organismes filtrés \(CSV\): Représentation des femmes/
        : /Download filtered organizations \(CSV\): Women’s representation/);
      await filtered.focus();
      const [filteredDownload] = await Promise.all([
        page.waitForEvent('download',{timeout:20000}),
        page.keyboard.press('Enter')
      ]);
      assert.match(filteredDownload.suggestedFilename(),fr
        ? /^equite-gc-representation-des-femmes-et-disponibilite-ministerielle-31-mars-2025-organismes-filtres-fr-\d{4}-\d{2}-\d{2}\.csv$/
        : /^gc-equity-women-s-representation-and-departmental-workforce-availability-march-31-filtered-organizations-en-\d{4}-\d{2}-\d{2}\.csv$/,
        filteredDownload.suggestedFilename());
      const filteredCsv = await fs.readFile(await filteredDownload.path(),'utf8');
      assert.ok(filteredCsv.startsWith('\ufeff'),filteredCsv);
      assert.ok(filteredCsv.includes(fr
        ? '"Date","Organisme","Employés","Femmes (nombre)","Femmes (%)","Disponibilité (%)","Écart (points, calculé)","Remarques"'
        : '"Date","Organization","Employees","Women (number)","Women (%)","Workforce availability (%)","Difference (points, calculated)","Notes"'),filteredCsv);
      assert.ok(filteredCsv.includes(fr
        ? '"2025-03-31","\'=SUM(A1:A2) Organisme","100","0","0","","","X"'
        : '"2025-03-31","\'=SUM(A1:A2) Organization","100","0","0","","","X"'),filteredCsv);
      assert.ok(!filteredCsv.includes(fr?'Organisme masqué':'Hidden organization'),filteredCsv);
      assert.equal(await page.locator('#women-dept-filtered-csv + .status').innerText(),fr
        ? 'Téléchargement commencé. Organismes filtrés exportés. Le tableau complet reste disponible ci-dessus.'
        : 'Download started. Filtered organizations exported. The complete table remains available above.');

      await page.waitForFunction(()=>document.querySelectorAll('#women-gc0350-year option').length===17);
      await page.selectOption('#women-gc0350-year','2025');
      await page.selectOption('#women-gc0350-universe','Separate agencies');
      const selected = page.locator(`#women-gc0350-2026 .dl a.${lang}`);
      assert.match(await selected.getAttribute('aria-label'),fr
        ? /Télécharger ce tableau \(CSV\) : Femmes cadres : Organismes distincts, mars 2025/
        : /Download this table \(CSV\): Women executives: Separate agencies, March 2025/);
      await selected.focus();
      const [selectedDownload] = await Promise.all([
        page.waitForEvent('download',{timeout:20000}),
        page.keyboard.press('Enter')
      ]);
      assert.match(selectedDownload.suggestedFilename(),fr
        ? /^equite-gc-femmes-cadres-organismes-distincts-mars-2025-tableau-selectionne-fr-\d{4}-\d{2}-\d{2}\.csv$/
        : /^gc-equity-women-executives-separate-agencies-march-2025-selected-table-en-\d{4}-\d{2}-\d{2}\.csv$/,
        selectedDownload.suggestedFilename());
      const selectedCsv = await fs.readFile(await selectedDownload.path(),'utf8');
      assert.ok(selectedCsv.startsWith('\ufeff'),selectedCsv);
      assert.equal(selectedCsv.trimEnd().split('\r\n').length,7,selectedCsv);
      assert.ok(selectedCsv.includes(fr
        ? '"Année","Partie de la fonction publique","Niveau de cadres supérieurs","Femmes"'
        : '"Year","Part of the public service","Executive level","Women"'),selectedCsv);
      assert.ok(selectedCsv.includes(fr
        ? '"2025","Organismes distincts","EX-01",'
        : '"2025","Separate agencies","EX-01",'),selectedCsv);
      assert.ok(!selectedCsv.includes(fr?'Administration publique centrale':'Core public administration'),selectedCsv);
      assert.equal(await page.locator('#women-gc0350-2026 .dl + .status').innerText(),fr
        ? 'Téléchargement commencé. Année et partie de la fonction publique sélectionnées exportées.'
        : 'Download started. Selected year and part of the public service exported.');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,'page fits the screen');
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(`PASS women table downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exit(1);});
