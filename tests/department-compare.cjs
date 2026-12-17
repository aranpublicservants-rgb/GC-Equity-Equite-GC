'use strict';
// Browser checks for the department comparison on the federal Black, racialized and disability pages.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};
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
  const PAGES = [
    {group: 'black', page: 'communities/black/', data: 'communities/black/data/black-department-compare.json', toggle: true, items: 5, iscRe: {en: /15%[\s\S]*4\.5%|4\.5%[\s\S]*15%/, fr: /15\s*%/}},
    {group: 'racialized', page: 'racialized-racises/', data: 'racialized-racises/data/racialized-department-compare.json', toggle: false, items: 5, iscRe: {en: /22\.9%/, fr: /22,9\s*%/}},
    {group: 'disability', page: 'accessibility-inclusion/disability-data.html', data: 'accessibility-inclusion/data/disability-department-compare.json', toggle: false, items: 4, iscRe: {en: /12%/, fr: /12\s*%/}},
  ];
  const browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const P of PAGES) {
    const base = origin + P.page;
    const data = JSON.parse(await fs.readFile(path.join(root, P.data), 'utf8'));
    for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport: {width, height: 900}, acceptDownloads: true});
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      try {
        await p.goto(`${base}?lang=${lang}&dept=17`);
        await p.locator('#dept-compare .bt-signal-list').waitFor({timeout: 20000});
        assert.deepEqual(errors, []);
        assert.equal(await p.locator('#dept-compare h2').innerText(), fr ? 'Comparer les ministères et organismes' : 'Compare departments and agencies');
        assert.equal(await p.locator('#dc-org').inputValue(), '17', 'organization from the link');
        assert.equal(await p.locator('#dc-org option').count(), data.orgs.length - 1);
        const text = await p.locator('#dept-compare .bt-signal-list').innerText();
        assert.equal(await p.locator('#dept-compare .bt-signal-list > li').count(), P.items);
        assert.match(text, P.iscRe[lang]);
        assert.equal(await p.locator('#dc-comp option[value="others"]').count(), P.group === 'black' ? 0 : 1, 'others comparator only where published');
        const wide = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('#dept-compare *')].filter(e => e.getBoundingClientRect().right > W + 1 && !e.closest('.bt-scroll')).length; });
        assert.equal(wide, 0, 'section fits the screen');
        // Cross-organization view, ordered by gap by default
        const crossRows = p.locator('#dc-cross').locator('tbody tr');
        const qi = data.questions.findIndex(q => q.id === 'Q24');
        const ci = P.group === 'black' ? 1 : 2;
        const q24 = data.orgs.filter(o => o.id !== '00' && o.v[qi][0] && o.v[qi][ci]).length;
        const q24All = q24 + 1;
        assert.equal(await crossRows.count(), q24);
        const dl = p.waitForEvent('download');
        await p.locator('#dc-cross').locator('button.bt-download').click();
        const csv = await fs.readFile(await (await dl).path(), 'utf8');
        assert.equal(csv.trim().split(/\r\n/).length, q24All + 1, 'CSV includes the public service row and every organization');
        // Charts use the shared palette, show exact comparison values and have a direct SVG export.
        const chart = p.locator('#dc-cross .dc-chart');
        assert.equal(await chart.count(), 1);
        const chartCount = await chart.locator('.bt-bar-row').count();
        assert.ok(chartCount >= 2 && chartCount <= 16 && chartCount % 2 === 0, 'paired group/comparator bars with a bounded preview');
        const svgEvent = p.waitForEvent('download');
        await chart.locator('button.bt-chart-download', {hasText: '(SVG)'}).click();
        const svgDownload = await svgEvent;
        assert.match(svgDownload.suggestedFilename(), new RegExp(`^${P.group}-question-Q24-${lang}\\.svg$`));
        const svg = await fs.readFile(await svgDownload.path(), 'utf8');
        assert.match(svg, /<svg[\s>]/);
        assert.match(svg, /#346397/);
        assert.match(svg, /#163b57/);
        assert.match(svg, /<desc[\s>]/);
        assert.match(await chart.locator('.bt-status').innerText(), fr ? /Téléchargement commencé/ : /Download started/);
        const pngEvent = p.waitForEvent('download');
        await chart.locator('button.bt-chart-download', {hasText: '(PNG)'}).click();
        const pngDownload = await pngEvent;
        assert.match(pngDownload.suggestedFilename(), new RegExp(`^${P.group}-question-Q24-${lang}\\.png$`));
        const png = await fs.readFile(await pngDownload.path());
        assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
        assert.ok(png.length > 1000, 'PNG has chart content');
        const rowsEvent = p.waitForEvent('download');
        await chart.locator('button.bt-chart-download', {hasText: fr ? 'lignes du graphique' : 'chart rows'}).click();
        const rowsDownload = await rowsEvent;
        assert.match(rowsDownload.suggestedFilename(), new RegExp(`^${P.group}-employees-question-Q24-chart-rows-${lang}\\.csv$`));
        const chartCsv = await fs.readFile(await rowsDownload.path(), 'utf8');
        assert.ok(chartCsv.startsWith('\ufeff'), 'CSV has UTF-8 BOM');
        const chartLines = chartCsv.trim().split(/\r\n/);
        assert.equal(chartLines.length, chartCount + 1, 'CSV contains exactly the plotted rows');
        assert.match(chartLines[0], fr ? /Titre du graphique.*Contexte.*Ligne.*Pourcentage/ : /Chart title.*Context.*Row.*Percent/);
        assert.ok(chartLines.slice(1).every(line => line.includes('Q24') || line.length > 20), 'provenance travels with every row');
        // A topic filter affects only the gap table, not the overall findings.
        const summaryBefore = await p.locator('#dept-compare .bt-signal-list').innerText();
        const theme = Object.keys(data.themes)[0];
        await p.selectOption('#dc-theme', theme);
        assert.equal(await p.locator('#dept-compare .bt-signal-list').innerText(), summaryBefore);
        assert.match(await p.locator('#dc-gaps button.bt-download').innerText(), fr ? /thème sélectionné/ : /selected topic/);
        await p.selectOption('#dc-theme', 'all');
        // Representation uses the exact 2025 and 2021 rows, never an older substitute.
        const formatter = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', {maximumFractionDigits: 1});
        const repRows = await p.locator('#dc-representation tbody tr').evaluateAll(rs => rs.map(r => [r.cells[0].textContent, r.cells[1].textContent]));
        for (const [orgName, value] of repRows) {
          const o = data.orgs.find(o => o[lang] === orgName);
          const v = o.tbs.find(r => r[0] === 2025)?.[3];
          assert.equal(value, typeof v === 'number' ? formatter.format(v) + (fr ? ' %' : '%') : fr ? 'Non publié' : 'Not published');
        }
        // Change organization and question
        await p.selectOption('#dc-org', data.orgs[2].id);
        assert.match(await p.locator('#dept-compare .bt-signal-list').innerText(), new RegExp(data.orgs[2][lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        await p.selectOption('#dc-q', 'Q65');
        assert.match(await p.locator('#dc-cross').locator('caption').innerText(), /^Q65/);
        for (const id of ['dc-gaps', 'dc-cross', 'dc-representation']) assert.ok(await p.locator('#' + id + ' .bt-source a[href^="https://"]').count() >= 1, id);
        // The section follows a language change made on the page (the Black page also rebuilds its content).
        if (P.toggle) await p.evaluate(l => document.getElementById(l === 'fr' ? 'enBtn' : 'frBtn').click(), lang);
        else await p.evaluate(l => { document.documentElement.lang = l === 'fr' ? 'en-CA' : 'fr-CA'; }, lang);
        await p.waitForFunction(l => document.querySelector('#dept-compare h2')?.textContent === (l === 'fr' ? 'Compare departments and agencies' : 'Comparer les ministères et organismes'), lang);
        assert.equal(await p.locator('#dept-compare').count(), 1, 'one section after re-render');
        assert.deepEqual(errors, []);
        console.log('PASS department comparison', P.group, lang, width);
      } finally { await ctx.close(); }
    }
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
