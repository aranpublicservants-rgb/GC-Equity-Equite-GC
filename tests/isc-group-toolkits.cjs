'use strict';
// Browser checks for the comparison tools on the ISC racialized, Indigenous and disability pages.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.gz': 'application/gzip', '.svg': 'image/svg+xml'};
const PAGES = [
  {group: 'racialized', en: 'isc/racialized-employees/?lang=en', fr: 'isc/racialized-employees/?lang=fr', pipeline: true, snps: 6, pg: true},
  {group: 'indigenous', en: 'isc/indigenous-employees/', fr: 'isc/indigenous-employees/fr.html', pipeline: false, snps: 6, pg: true},
  {group: 'disability', en: 'isc/employees-with-disabilities/?lang=en', fr: 'isc/employees-with-disabilities/?lang=fr', pipeline: false, snps: 0, pg: true},
];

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
  const base = `http://127.0.0.1:${server.address().port}${prefix}`;
  const browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const page of PAGES) {
      const data = JSON.parse(await fs.readFile(path.join(root, `isc/data/isc-${page.group}-toolkit.json`), 'utf8'));
      for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
        const fr = lang === 'fr';
        const ctx = await browser.newContext({viewport: {width, height: 900}, acceptDownloads: true});
        const p = await ctx.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        try {
          await p.goto(new URL(page[lang], base).href);
          await p.locator('#gt-signals-output .bt-signal-list').waitFor({timeout: 20000});
          await p.locator('#gt-representation-output table').waitFor();
          assert.deepEqual(errors, [], 'no script errors');
          // The new sections must not push the page sideways. (The racialized page has a
          // separate, pre-existing 2 px overflow from its own representation table at 320 px.)
          const wide = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('.gt-section *')].filter(e => e.getBoundingClientRect().right > W + 1 && !e.closest('.bt-scroll,.bt-tall')).map(e => e.tagName + '.' + e.className).slice(0, 5); });
          assert.deepEqual(wide, [], `new sections fit the screen (${page.group} ${lang} ${width})`);
          assert.equal(await p.locator('#gt-survey-gaps h2').innerText(), fr ? 'Trouver les plus grands écarts au sondage' : 'Find the largest survey gaps');
          // Findings
          assert.ok(await p.locator('#gt-signals-output .bt-signal-list > li').count() >= 3);
          // Survey gaps: rows, full download
          const gapRows = p.locator('#gt-gaps-output table tbody tr');
          assert.ok(await gapRows.count() >= 1);
          await p.selectOption('#gt-gap-view', 'all');
          const all = data.pses.questions.filter(q => q.v.g && q.v.o).length;
          assert.equal(await gapRows.count(), all);
          const dl = p.waitForEvent('download');
          await p.locator('#gt-gaps-output button.bt-download').nth(1).click();
          const csv = await fs.readFile(await (await dl).path(), 'utf8');
          assert.equal(csv.trim().split(/\r\n/).length, all + 1, 'CSV has every row');
          assert.equal(await p.locator('#gt-gap-compare option[value="pg"]').count(), page.pg ? 1 : 0, 'public service comparator only where published');
          // Question view opens from the chart
          await p.selectOption('#gt-gap-view', 'low');
          const first = p.locator('#gt-gaps-output .bt-diverge .bt-linkish').first();
          if (await first.count()) {
            const id = (await first.innerText()).split(' ')[0];
            await first.click();
            assert.equal(await p.locator('#gt-question').inputValue(), id);
          }
          assert.equal(await p.locator('#gt-question-output .bt-bars').count(), 2);
          // Branch gaps
          const branches = new Set(data.branches.questions.flatMap(q => Object.keys(q.cells))).size;
          assert.equal(await p.locator('#gt-branch-output table.bt-heat thead th').count(), branches + 1);
          assert.doesNotMatch(await p.locator('#gt-branch-output table.bt-heat').innerText(), fr ? /Réponses du groupe : 0\b/ : /Group responses: 0\b/);
          // Representation: ISC 2025 count and organization list
          const isc = data.representation.isc.at(-1);
          assert.match(await p.locator('#gt-representation-output table').first().innerText(), new RegExp(String(isc[1]).replace(/\B(?=(\d{3})+(?!\d))/g, fr ? '\\s' : ',')));
          await p.selectOption('#gt-dept-size', '0');
          assert.equal(await p.locator('#gt-representation-output .bt-tall .bt-bar-row').count(), data.representation.depts.filter(r => typeof r[4] === 'number').length);
          // Staffing survey and pipeline
          assert.equal(await p.locator('#gt-staffing-output .bt-card').count(), page.snps);
          if (page.snps) { await p.selectOption('#gt-snps-year', '2023'); assert.match(await p.locator('#gt-staffing-output table').innerText(), /2023/); }
          assert.equal(await p.locator('#gt-pipeline-output table').count(), page.pipeline ? 1 : 0);
          // Request download
          const txt = p.waitForEvent('download');
          await p.locator('#gt-request-download').click();
          assert.match(await fs.readFile(await (await txt).path(), 'utf8'), fr ? /Services aux Autochtones Canada/ : /Indigenous Services Canada/);
          // Every rendered block has a source link and a download
          for (const id of ['gt-gaps-output', 'gt-question-output', 'gt-branch-output', 'gt-representation-output', ...(page.snps ? ['gt-staffing-output'] : []), ...(page.pipeline ? ['gt-pipeline-output'] : [])]) {
            assert.ok(await p.locator(`#${id} .bt-source a[href^="https://"]`).count() >= 1, id + ' source');
            assert.ok(await p.locator(`#${id} button.bt-download`).count() >= 1, id + ' download');
          }
          assert.deepEqual(errors, [], 'no script errors after interaction');
          console.log('PASS', page.group, lang, width);
        } finally { await ctx.close(); }
      }
      // The tools follow a language change made on the page.
      if (page.group !== 'indigenous') {
        const ctx = await browser.newContext();
        const p = await ctx.newPage();
        await p.goto(new URL(page.en, base).href);
        await p.locator('#gt-signals-output .bt-signal-list').waitFor();
        await p.evaluate(() => { document.documentElement.lang = 'fr-CA'; });
        await p.waitForFunction(() => document.querySelector('#gt-survey-gaps h2').textContent.startsWith('Trouver'));
        assert.match(await p.locator('#gt-signals-output').innerText(), /Voir les données/);
        await ctx.close();
        console.log('PASS', page.group, 'language change');
      }
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
