'use strict';
// T19-001 Lane B4: workspace briefing, evidence, views and working-record downloads.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};

async function downloadFrom(page, selector) {
  const [download] = await Promise.all([
    page.waitForEvent('download', {timeout: 20000}),
    page.locator(selector).click(),
  ]);
  return {
    name: download.suggestedFilename(),
    text: await fs.readFile(await download.path(), 'utf8'),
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
    for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport: {width, height: 900}, acceptDownloads: true});
      await ctx.addInitScript(({lang, origin}) => {
        const fr = lang === 'fr';
        const evidence = [{
          id: 'fixture-1',
          title: fr ? 'Résultat fictif' : 'Fixture finding',
          text: fr ? 'Valeur supprimée X et zéro publié 0.' : 'Suppressed value X and published zero 0.',
          url: origin + 'index.html',
          source: 'https://example.gc.ca/source',
          sourceTitle: fr ? 'Source fictive' : 'Fixture source',
          period: '2024',
          population: fr ? 'Population fictive' : 'Fixture population',
          calculation: fr ? 'Valeur publiée.' : 'Published value.',
          limitation: fr ? 'Ne pas déduire la valeur supprimée.' : 'Do not infer the suppressed value.',
          kind: 'published figure',
          table: [[fr ? 'Groupe' : 'Group', fr ? 'Part' : 'Share'], ['Women', 'X'], ['Zero', '0']],
        }];
        localStorage.setItem('gcEquityWorkspace:evidence', JSON.stringify(evidence));
        localStorage.setItem('gcEquityWorkspace:views', JSON.stringify([{name: fr ? 'Vue fictive' : 'Fixture view', url: origin + 'index.html'}]));
        localStorage.setItem('gcEquityWorkspace:brief', JSON.stringify({
          title: fr ? 'Note fictive' : 'Fixture briefing',
          notes: fr ? 'Objet fictif.' : 'Fixture purpose.',
        }));
        localStorage.setItem('gcEquityWorkspace:commitments', JSON.stringify([{
          id: 'record-1', org: 'Fixture Organization', title: '=SUM(A1:A2)',
          source: 'https://example.gc.ca/commitment', owner: fr ? 'Fonction fictive' : 'Fixture function',
          date: '2027-01-31', status: 'gap', note: fr ? 'Limite fictive.' : 'Fixture limit.',
        }]));
      }, {lang, origin});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/workspace-download-fixture.html*', route => route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>Workspace fixture</title></head><body><main id="main"><h1>Workspace fixture</h1><p>Download test.</p></main><script src="gc-workspace.js"></script></body></html>`,
      }));
      await page.route('**/assets/workspace-data.json', route => route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          plans: [{name: 'Fixture Organization', url: 'https://example.gc.ca/plan', t: [0, 0, 0, 0, 0, 0]}],
          DEPTS: [], PSES_DEPT: {}, groups: [], planOrgs: {},
        }),
      }));
      await page.route('**/data/call-to-action-letters.json', route => route.fulfill({
        contentType: 'application/json', body: JSON.stringify({organizations: []}),
      }));

      await page.goto(`${origin}workspace-download-fixture.html?tool=basket&lang=${lang}`);
      await page.locator('[data-gcw="export-html"]').waitFor({state: 'visible', timeout: 20000});
      const html = await downloadFrom(page, '[data-gcw="export-html"]');
      assert.match(html.name, fr ? /^equite-gc-note-fr-\d{4}-\d{2}-\d{2}\.html$/ : /^gc-equity-briefing-en-\d{4}-\d{2}-\d{2}\.html$/, html.name);
      assert.ok(html.text.includes(fr ? 'Langue : français' : 'Language: English'), html.text);
      assert.ok(html.text.includes(fr ? 'Résultats retenus : 1' : 'Saved findings: 1'), html.text);
      assert.ok(html.text.includes('<td>X</td>') && html.text.includes('<td>0</td>'), html.text);
      assert.equal(await page.locator('#gcw-toast').innerText(), fr ? 'Téléchargement commencé.' : 'Download started.');

      const text = await downloadFrom(page, '[data-gcw="export-text"]');
      assert.match(text.name, fr ? /^equite-gc-note-fr-\d{4}-\d{2}-\d{2}\.txt$/ : /^gc-equity-briefing-en-\d{4}-\d{2}-\d{2}\.txt$/, text.name);
      assert.ok(text.text.includes(fr ? 'Exporté d’Équité-GC le ' : 'Exported from GC Equity on '), text.text);
      assert.ok(text.text.includes('Women\tX') && text.text.includes('Zero\t0'), text.text);

      const evidence = await downloadFrom(page, '[data-gcw="export-json"]');
      assert.match(evidence.name, fr ? /^equite-gc-donnees-retenues-fr-\d{4}-\d{2}-\d{2}\.json$/ : /^gc-equity-evidence-en-\d{4}-\d{2}-\d{2}\.json$/, evidence.name);
      const evidenceJson = JSON.parse(evidence.text);
      assert.equal(evidenceJson.schema, 1);
      assert.equal(evidenceJson.language, lang);
      assert.equal(evidenceJson.count, 1);
      assert.match(evidenceJson.exportedAt, /^\d{4}-\d{2}-\d{2}T/);
      assert.equal(evidenceJson.evidence[0].table[1][1], 'X');
      assert.equal(evidenceJson.evidence[0].table[2][1], '0');

      await page.goto(`${origin}workspace-download-fixture.html?tool=views&lang=${lang}`);
      await page.locator('[data-gcw="export-views"]').waitFor({state: 'visible', timeout: 20000});
      const views = await downloadFrom(page, '[data-gcw="export-views"]');
      assert.match(views.name, fr ? /^equite-gc-vues-enregistrees-fr-\d{4}-\d{2}-\d{2}\.json$/ : /^gc-equity-saved-views-en-\d{4}-\d{2}-\d{2}\.json$/, views.name);
      const viewsJson = JSON.parse(views.text);
      assert.equal(viewsJson.schema, 1);
      assert.equal(viewsJson.language, lang);
      assert.equal(viewsJson.count, 1);
      assert.equal(viewsJson.views.length, 1);

      await page.goto(`${origin}workspace-download-fixture.html?tool=commitments&lang=${lang}`);
      await page.locator('[data-gcw="export-commitments"]').waitFor({state: 'visible', timeout: 20000});
      const records = await downloadFrom(page, '[data-gcw="export-commitments"]');
      assert.match(records.name, fr ? /^equite-gc-dossiers-de-travail-fr-\d{4}-\d{2}-\d{2}\.csv$/ : /^gc-equity-working-records-en-\d{4}-\d{2}-\d{2}\.csv$/, records.name);
      assert.ok(records.text.startsWith(fr
        ? '\ufeff"Organisme","Engagement","Adresse de la source"'
        : '\ufeff"Organization","Commitment","Source URL"'), records.text);
      assert.ok(records.text.includes('"\'=SUM(A1:A2)"'), records.text);
      assert.equal(await page.locator('#gcw-toast').innerText(), fr ? 'Téléchargement commencé.' : 'Download started.');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        'page fits the screen');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS workspace downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
