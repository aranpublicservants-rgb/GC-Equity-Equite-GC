'use strict';
// Browser checks for the ISC Black employees barrier and comparison tools.
// Serves the repository root; set GCE_ISC_TOOLKIT_BASE to test a deployed copy instead.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const page = 'isc/black-employees/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8'};

(async () => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith(prefix)) throw Error('outside');
      let rel = decodeURIComponent(url.pathname.slice(prefix.length));
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside');
      const body = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
      res.end(body);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  const serve = !process.env.GCE_ISC_TOOLKIT_BASE;
  if (serve) await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = process.env.GCE_ISC_TOOLKIT_BASE || `http://127.0.0.1:${server.address().port}${prefix}`;
  const data = JSON.parse(await fs.readFile(path.join(root, 'isc/data/isc-black-toolkit.json'), 'utf8'));
  let browser, text0;
  try {
    browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
    for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport: {width, height: 900}, acceptDownloads: true});
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      try {
        await p.goto(new URL(page + (fr ? 'fr.html' : ''), base).href);
        await p.locator('#bt-signals-output .bt-signal-list').waitFor({timeout: 20000});
        await p.locator('#bt-pipeline-output table').waitFor();
        assert.deepEqual(errors, [], 'no script errors');
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 1, `no sideways page scroll (${lang} ${width}: ${overflow})`);

        // 1. Findings: seven items, numbers from the data.
        const findings = p.locator('#bt-signals-output .bt-signal-list > li');
        assert.equal(await findings.count(), 7);
        assert.match(text0 = await p.locator('#bt-signals-output').innerText(), fr ? /15\s*%[\s\S]*Q65/ : /15%[\s\S]*Q65/);
        // Every "See the evidence" link points to a section on this page.
        for (const href of await p.locator('#bt-signals-output .bt-signal-list a').evaluateAll(xs => xs.map(a => a.getAttribute('href')))) assert.ok(href.length > 1 && await p.locator(href).count() === 1, 'finding link ' + href);
        const text = await p.locator('#bt-signals-output').innerText();
        assert.match(text, fr ? /14,8\s*%.*candidature/s : /14\.8%.*applicants/s);
        assert.match(text, fr ? /26\s*%/ : /26%/);
        assert.match(text, /Q24/);

        // 2. Survey gaps: default 15 rows, Q24 first with 48 and 74.
        const gapRows = p.locator('#bt-gaps-output table tbody tr');
        assert.equal(await gapRows.count(), 15);
        const first = await gapRows.first().innerText();
        assert.match(first, /Q24/);
        assert.match(first, fr ? /48\s*%[\s\S]*74\s*%[\s\S]*−26/ : /48%[\s\S]*74%[\s\S]*−26/);
        await p.selectOption('#bt-gap-compare', 'pg');
        assert.match(await p.locator('#bt-gaps-output .bt-status, #survey-gaps [role=status]').first().innerText(), fr ? /fonction publique/ : /public service/);
        await p.selectOption('#bt-gap-view', 'all');
        const all = data.pses.questions.filter(q => q.v.g && q.v.pg).length;
        assert.equal(await gapRows.count(), all, 'all questions with both published values');
        const dl = p.waitForEvent('download');
        await p.locator('#bt-gaps-output button.bt-download').nth(1).click();
        const csv = await fs.readFile(await (await dl).path(), 'utf8');
        assert.ok(csv.startsWith('﻿'));
        assert.equal(csv.trim().split(/\r\n/).length, all + 1, 'CSV has every row');
        await p.selectOption('#bt-gap-compare', 'o');
        await p.selectOption('#bt-gap-view', 'low');

        // 3. Opening a question from the chart updates the question view.
        await p.locator('#bt-gaps-output .bt-diverge .bt-linkish').nth(1).click();
        assert.equal(await p.locator('#bt-question').inputValue(), 'Q50');
        assert.match(await p.locator('#bt-question-output table').innerText(), fr ? /52\s*%/ : /52%/);
        assert.equal(await p.locator('#bt-question-output .bt-bars').count(), 2);

        // 4. Branch gaps: three branches, no zero-response placeholder shown as a result.
        const heads = p.locator('#bt-branch-output table.bt-heat thead th');
        assert.equal(await heads.count(), 4);
        const heat = await p.locator('#bt-branch-output table.bt-heat').innerText();
        assert.doesNotMatch(heat, fr ? /groupe : 0\b/ : /Group responses: 0\b/);

        // 5. Representation: 2025 figures and organization list.
        const rep = await p.locator('#bt-representation-output').innerText();
        assert.match(rep, /380/);
        assert.match(rep, fr ? /13\s741/ : /13,741/);
        assert.equal(await p.locator('#bt-representation-output svg polyline').count(), 2, 'ISC and public service lines; no availability line');
        assert.match(rep, fr ? /repère publié le plus proche/ : /closest published benchmark/);
        await p.selectOption('#bt-dept-size', '0');
        const published = data.representation.depts.filter(r => typeof r[4] === 'number').length;
        assert.equal(await p.locator('#bt-representation-output .bt-tall .bt-bar-row').count(), published);

        // 6. Staffing survey comparison: seven measures.
        assert.equal(await p.locator('#bt-staffing-output .bt-card').count(), 7);
        assert.equal(await p.locator('#bt-staffing-output table tbody tr').count(), 7);

        // 7. Pipeline: latest complete year by default.
        assert.equal(await p.locator('#bt-pipeline-year').inputValue(), '2024-2025');
        assert.match(await p.locator('#bt-pipeline-output .bt-bars').innerText(), fr ? /7,3\s*%/ : /7\.3%/);

        // 8. Data request download.
        const txt = p.waitForEvent('download');
        await p.locator('#bt-request-download').click();
        const request = await fs.readFile(await (await txt).path(), 'utf8');
        assert.match(request, fr ? /Services aux Autochtones Canada/ : /Indigenous Services Canada/);

        // Every new section has a source link and a download beside its results.
        for (const id of ['bt-gaps-output', 'bt-question-output', 'bt-branch-output', 'bt-representation-output', 'bt-staffing-output', 'bt-pipeline-output']) {
          assert.ok(await p.locator(`#${id} .bt-source a[href^="https://"]`).count() >= 1, id + ' source');
          assert.ok(await p.locator(`#${id} button.bt-download`).count() >= 1, id + ' download');
        }
        assert.deepEqual(errors, [], 'no script errors after interaction');
        console.log('PASS ISC Black toolkit', lang, width);
      } finally { await ctx.close(); }
    }
    // Missing data file: the page keeps its other evidence and says so.
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.route('**/isc-black-toolkit.json', r => r.fulfill({status: 404, body: ''}));
    await p.goto(new URL(page, base).href);
    await p.locator('#bt-gaps-output .bt-note').waitFor();
    assert.match(await p.locator('#bt-gaps-output').innerText(), /could not be loaded/);
    await p.locator('#representation table').waitFor();
    await ctx.close();
    console.log('PASS ISC Black toolkit fallback');
  } finally {
    if (browser) await browser.close();
    if (serve) await new Promise(r => server.close(r));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
