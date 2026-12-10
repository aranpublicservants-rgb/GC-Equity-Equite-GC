'use strict';
// Browser checks for the department comparison on the federal Black employees page.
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
  const base = `http://127.0.0.1:${server.address().port}${prefix}communities/black/`;
  const data = JSON.parse(await fs.readFile(path.join(root, 'communities/black/data/black-department-compare.json'), 'utf8'));
  const browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
  try {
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
        assert.match(text, fr ? /15\s*%/ : /15%/);
        assert.match(text, fr ? /4,5\s*%/ : /4\.5%/);
        assert.match(text, fr ? /26\s*%/ : /26%/);
        const wide = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('#dept-compare *')].filter(e => e.getBoundingClientRect().right > W + 1 && !e.closest('.bt-scroll')).length; });
        assert.equal(wide, 0, 'section fits the screen');
        // Cross-organization view, ordered by gap by default
        const crossRows = p.locator('#dc-cross').locator('tbody tr');
        const qi = data.questions.findIndex(q => q.id === 'Q24');
        const q24 = data.orgs.filter(o => o.id !== '00' && o.v[qi][0] && o.v[qi][1]).length;
        const q24All = q24 + 1;
        assert.equal(await crossRows.count(), q24);
        const dl = p.waitForEvent('download');
        await p.locator('#dc-cross').locator('button.bt-download').click();
        const csv = await fs.readFile(await (await dl).path(), 'utf8');
        assert.equal(csv.trim().split(/\r\n/).length, q24All + 1, 'CSV includes the public service row and every organization');
        // Change organization and question
        await p.selectOption('#dc-org', data.orgs[2].id);
        assert.match(await p.locator('#dept-compare .bt-signal-list').innerText(), new RegExp(data.orgs[2][lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        await p.selectOption('#dc-q', 'Q65');
        assert.match(await p.locator('#dc-cross').locator('caption').innerText(), /^Q65/);
        for (const id of ['dc-gaps', 'dc-cross', 'dc-representation']) assert.ok(await p.locator('#' + id + ' .bt-source a[href^="https://"]').count() >= 1, id);
        // The page re-renders its own content on a language change; the section follows.
        await p.evaluate(l => document.getElementById(l === 'fr' ? 'enBtn' : 'frBtn').click(), lang);
        await p.waitForFunction(l => document.querySelector('#dept-compare h2')?.textContent === (l === 'fr' ? 'Compare departments and agencies' : 'Comparer les ministères et organismes'), lang);
        assert.equal(await p.locator('#dept-compare').count(), 1, 'one section after re-render');
        assert.deepEqual(errors, []);
        console.log('PASS black department comparison', lang, width);
      } finally { await ctx.close(); }
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
