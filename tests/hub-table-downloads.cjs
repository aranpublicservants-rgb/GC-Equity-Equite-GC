'use strict';
// T19-001 Lane B7: hub displayed-results CSV/copy-link helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};

function fixture(lang, hubPath) {
  const fr = lang === 'fr';
  const config = {
    prefix: 'fixture-',
    title: {en: 'Fixture hub | GC Equity', fr: 'Carrefour fictif | Équité GC'},
    surveyFile: 'fixture-survey.json',
    explorerComparator: 'other',
    explorerDefaultQ: 'Q1',
  };
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Hub fixture</title>
<style>body{font:1rem/1.5 system-ui,sans-serif;margin:1rem}table{border-collapse:collapse;max-width:100%}th,td{border:1px solid #777;padding:.4rem;overflow-wrap:anywhere}.tblwrap{overflow-x:auto;max-width:100%}.btn{min-height:44px;margin:.25rem}.status input{max-width:100%}</style></head>
<body><main><h1>${fr ? 'Résultats du carrefour' : 'Hub results'}</h1>
<script type="application/json" id="hub-config">${JSON.stringify(config)}</script>
<section id="explorer"><div id="qxTool">
<label><input type="radio" name="qxView" value="question" checked> ${fr ? 'Question' : 'Question'}</label>
<label><input type="radio" name="qxView" value="group"> ${fr ? 'Groupe' : 'Group'}</label>
<div id="qxQuestionWrap"><label>${fr ? 'Question' : 'Question'} <select id="qxQuestion"></select></label></div>
<div id="qxGroupWrap" hidden><label>${fr ? 'Groupe' : 'Group'} <select id="qxGroup"></select></label></div>
<label>${fr ? 'Sujet' : 'Topic'} <select id="qxTheme"></select></label>
<p id="qxStatus" role="status"></p><div id="qxOut"></div>
</div></section></main>
<script src="${prefix}assets/download-helper.js?v=20261216-hub-tables"></script>
<script src="${prefix}${hubPath}?v=20261216-download-helper"></script>
</body></html>`;
}

function surveyData() {
  return {
    groups: [
      {id: 'group', en: 'Fixture group', fr: 'Groupe fictif'},
      {id: 'other', en: 'Comparison group', fr: 'Groupe de comparaison'},
      {id: 'zero', en: 'Published zero', fr: 'Zéro publié'},
    ],
    q: [{
      id: 'Q1',
      ind_en: 'Fixture topic', ind_fr: 'Sujet fictif',
      sub_en: 'Displayed scope', sub_fr: 'Portée affichée',
      full_en: '=SUM(A1:A2) displayed question',
      full_fr: '=SUM(A1:A2) question affichée',
      dir: 'higher',
      ps: [50, 100],
    }],
    r: {Q1: {group: [null, null], other: [50, 40], zero: [0, 25]}},
  };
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
    for (const hubPath of ['pride-fierte/assets/hub.js', 'racialized-racises/assets/hub.js']) {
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
        await page.route('**/hub-fixture.html*', route => route.fulfill({
          contentType: 'text/html; charset=utf-8', body: fixture(lang, hubPath),
        }));
        await page.route('**/fixture-survey.json', route => route.fulfill({
          contentType: 'application/json; charset=utf-8', body: JSON.stringify(surveyData()),
        }));
        await page.goto(`${origin}hub-fixture.html?lang=${lang}`);
        const downloadButton = page.locator('[data-hub-download="survey"]');
        const shareButton = page.locator('[data-hub-share="survey"]');
        await downloadButton.waitFor({state: 'visible', timeout: 20000});
        await page.waitForFunction(() => {
          const button = document.querySelector('[data-hub-download="survey"]');
          return button && !button.disabled && button.getAttribute('aria-label').includes('SUM');
        });
        assert.equal(await downloadButton.innerText(), fr
          ? 'Télécharger les résultats affichés (CSV)'
          : 'Download displayed results (CSV)');
        assert.match(await downloadButton.getAttribute('aria-label'), fr
          ? /Télécharger les résultats affichés \(CSV\): =SUM\(A1:A2\) question affichée \(fonction publique, sondage de 2024\)/
          : /Download displayed results \(CSV\): =SUM\(A1:A2\) displayed question \(public service, 2024 survey\)/);
        assert.match(await shareButton.getAttribute('aria-label'), fr
          ? /Copier le lien vers cette vue: =SUM/
          : /Copy link to this view: =SUM/);

        await downloadButton.focus();
        const [download] = await Promise.all([
          page.waitForEvent('download', {timeout: 20000}),
          page.keyboard.press('Enter'),
        ]);
        const name = download.suggestedFilename();
        assert.match(name, fr
          ? /^equite-gc-sum-a1-a2-question-affichee-fonction-publique-sondage-de-2024-resultats-affiches-survey-fr-\d{4}-\d{2}-\d{2}\.csv$/
          : /^gc-equity-sum-a1-a2-displayed-question-public-service-2024-survey-displayed-results-survey-en-\d{4}-\d{2}-\d{2}\.csv$/, name);
        const csv = await fs.readFile(await download.path(), 'utf8');
        assert.ok(csv.startsWith('\ufeff'), csv);
        assert.ok(csv.includes(fr
          ? `"'=SUM(A1:A2) question affichée (fonction publique, sondage de 2024)"`
          : `"'=SUM(A1:A2) displayed question (public service, 2024 survey)"`), csv);
        assert.ok(csv.includes(fr
          ? '"Groupe de répondants","Résultat","Comparativement à l’ensemble des répondants"'
          : '"Respondent group","Result","Compared with all respondents"'), csv);
        assert.ok(csv.includes(fr
          ? '"Groupe fictif","Non publié","Non disponible"'
          : '"Fixture group","Not published","Not available"'), csv);
        assert.ok(csv.includes(fr
          ? '"Zéro publié","0 % n=25","50 points plus bas"'
          : '"Published zero","0% n=25","50 points lower"'), csv);
        assert.ok(csv.includes(fr
          ? '"Ensemble des répondants","50 % n=100",""'
          : '"All respondents","50% n=100",""'), csv);
        const status = page.locator('.hub-result-actions .status');
        assert.equal(await status.innerText(), fr
          ? 'Téléchargement commencé. Résultats affichés exportés. Consultez les sources et la méthode pour les définitions.'
          : 'Download started. Displayed results exported. See Sources and methods for definitions.');

        await shareButton.focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__copied.includes('#explorer'));
        assert.equal(await status.innerText(), fr ? 'Lien copié.' : 'Link copied.');

        await page.evaluate(() => {
          Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText: async () => { throw Error('blocked'); }},
          });
        });
        await shareButton.click();
        const fallback = status.locator('input');
        await fallback.waitFor({state: 'visible'});
        assert.match(await fallback.inputValue(), /#explorer$/);
        assert.equal(await fallback.getAttribute('aria-label'), fr ? 'Lien vers cette vue' : 'Link to this view');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
          'page fits the screen');
        assert.deepEqual(errors, []);
        await ctx.close();
        console.log(`PASS hub table downloads ${hubPath} ${lang} ${width}`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
