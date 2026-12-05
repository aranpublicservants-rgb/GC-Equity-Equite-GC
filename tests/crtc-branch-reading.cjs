'use strict';
const A = require('node:assert/strict');
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const commit = process.env.GCE_CRTC_COMMIT;
const repo = path.resolve(process.env.GCE_CRTC_REPO || path.join(__dirname, '..'));
const overlay = process.env.GCE_CRTC_OVERLAY === '1' ? __dirname : null;
const profile = 'canadian-radio-television-and-telecommunications-commission/';
const content = f => overlay && f.startsWith(profile) && fs.existsSync(path.join(overlay, f))
  ? fs.readFileSync(path.join(overlay, f))
  : commit ? execFileSync('git', ['-C', repo, 'show', commit + ':' + f], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
  : fs.readFileSync(path.join(repo, f));
const cache = new Map();
const server = http.createServer((req, res) => {
  let f = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).slice(1);
  if (f.endsWith('/')) f += 'index.html';
  if (f.split('/').includes('..')) return res.writeHead(403).end();
  try {
    if (!cache.has(f)) cache.set(f, content(f));
    res.writeHead(200, { 'Content-Type': ({'.js':'text/javascript','.html':'text/html; charset=utf-8','.json':'application/json','.css':'text/css'})[path.extname(f)] || 'application/octet-stream' });
    res.end(cache.get(f));
  } catch { res.writeHead(404).end(); }
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const b = await chromium.launch({ executablePath: process.env.GCE_TEST_CHROMIUM });
  try {
    for (const width of [390,1280]) for (const l of ['en','fr']) {
      const p = await b.newPage({ viewport: {width,height:900} });
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      await p.goto(origin + '/' + profile + '?lang=' + l + '#' + (l === 'fr' ? 'bibliotheque' : 'data-library'));
      const root = p.locator('#lang-' + l + ' .dp-library').first(), view = root.locator('.dp-data-view');
      const picker = root.locator('.dp-file-picker');
      const downloadCsv = async () => {
        const [download] = await Promise.all([p.waitForEvent('download'),view.locator('.dp-rows-download').click()]);
        return fs.readFileSync(await download.path(),'utf8');
      };
      await picker.locator('option[value="pses-2024-branches"]').waitFor({state:'attached'});
      const original = await picker.inputValue();
      await picker.selectOption('pses-2024-branches');
      const filters = view.locator('.dp-record-filters select');
      await filters.nth(2).locator('option[value="Q58"]').waitFor({state:'attached'});
      const fr = l === 'fr';
      const headings = [fr?'Réponse 1 (%)':'Answer 1 (%)',fr?'Réponse 2 (%)':'Answer 2 (%)'];
      await view.getByRole('columnheader',{name:headings[0],exact:true}).waitFor({timeout:7000});
      await filters.nth(0).selectOption({label:fr?'Radiodiffusion':'Broadcasting'});
      await filters.nth(1).selectOption({label:fr?'Femme':'Woman'});
      await filters.nth(2).selectOption('Q58');
      const labels = await view.locator('thead button').allTextContents();
      const row = (await view.locator('tbody tr').first().locator('th,td').allTextContents());
      A.equal(row[labels.indexOf(headings[0])],'16');
      A.equal(row[labels.indexOf(headings[1])],'84');
      A.equal(await view.locator('.dp-record-filters label').first().evaluate(el=>el.firstChild.textContent),fr?'Unité':'Unit');
      A.match(await view.locator('a').filter({hasText:/survey data dictionary|dictionnaire bilingue du sondage/}).getAttribute('href'),/6e005f62-530c-4bc1-babe-126d9cbab128$/);
      const csv = await downloadCsv();
      A.match(csv,/ANS1.*ANS2/);
      A.match(csv,/Q58/);
      A.equal(csv.trim().split(/\r?\n/).length,2);
      await view.locator('.dp-columns summary').click();
      await view.getByLabel(headings[0],{exact:true}).uncheck();
      await filters.nth(2).selectOption('Q58');
      A.equal(await view.getByRole('columnheader',{name:headings[0],exact:true}).count(),0);
      A.equal(await downloadCsv(),csv,'exports do not follow column visibility');
      if(original && original !== 'pses-2024-branches'){
        await picker.selectOption(original);
        await view.locator('thead button').first().waitFor();
        A.equal(await view.locator('a[href*="6e005f62-530c-4bc1-babe-126d9cbab128"]').count(),0);
        A.equal(await view.getByRole('columnheader',{name:headings[1],exact:true}).count(),0);
      }
      A.equal(errors.length,0,errors.join('\n'));
      await p.close();
      console.log('PASS CRTC branch reading',l,width);
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode=1; }).finally(()=>server.close());
