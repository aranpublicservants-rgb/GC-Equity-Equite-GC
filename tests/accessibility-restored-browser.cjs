const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium, devices} = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const mime = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.gz':'application/gzip'};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (!u.pathname.startsWith(prefix)) { res.writeHead(404); return res.end(); }
  let f = path.resolve(root, decodeURIComponent(u.pathname.slice(prefix.length)));
  if (f !== root && !f.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (err, body) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'content-type': mime[path.extname(f)] || 'application/octet-stream'});
    res.end(body);
  });
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  const browser = await chromium.launch({headless:true});
  try {
    for (const [lang, opts] of [['en',{viewport:{width:1366,height:850}}], ['fr',{...devices['Pixel 5']}]]) {
      const context = await browser.newContext({...opts, acceptDownloads:true});
      try {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const response = await page.goto(base + 'accessibility-inclusion/?lang=' + lang);
        assert.equal(response.status(), 200);
        const publications = page.locator('#access-publications-' + lang);
        assert.equal(await publications.evaluate(el=>el.open),false,'publication search stays secondary on first visit');
        await publications.locator('summary').click();
        await publications.locator('[data-results] li').first().waitFor({state:'visible', timeout:20000});
        const indexedCount = await publications.locator('[data-results] li').count();
        assert.ok(indexedCount > 1, 'indexed accessibility publications must load');
        const query = lang === 'fr' ? 'sante canada' : 'health canada';
        await publications.locator('input').fill(query);
        assert.ok(await publications.locator('[data-results] li').count() > 0);
        assert.ok(await publications.locator('[data-results] li').count() < indexedCount);
        const otherLang = lang === 'fr' ? 'en' : 'fr';
        assert.equal(await page.locator('#access-query-' + otherLang).inputValue(), query);
        await publications.locator('select').selectOption('plan');
        assert.ok(await publications.locator('[data-results] li').count() > 0);
        assert.equal(await page.locator('#access-type-' + otherLang).inputValue(), 'plan');
        await publications.locator('input').fill('NO_MATCH_83201');
        assert.equal(await publications.locator('[data-results] li').count(), 0);
        await publications.locator('input').fill('');
        await publications.locator('select').selectOption('all');
        assert.equal(await publications.locator('[data-results] li').count(), indexedCount);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+3),false,'publication finder overflows');
        console.log('PASS publication finder: '+lang+', search, type filter, language state, responsive width');
        const link = page.locator('#' + lang + '-content a[href^="disability-data.html"]');
        assert.equal(await link.count(), 1);
        await link.click();
        await page.waitForURL('**/accessibility-inclusion/disability-data.html?lang=' + lang);
        await page.waitForFunction(l => document.documentElement.lang.startsWith(l), lang);
        await page.locator('#data-explorer').waitFor({state:'visible'});
        const suffix = lang === 'fr' ? '-fr' : '';
        const results = page.locator('#exOut' + suffix + ' table tbody tr');
        await results.first().waitFor({state:'visible',timeout:20000});
        assert.ok(await results.count() > 1);
        await page.locator('#exDs' + suffix).selectOption('trend');
        await results.first().waitFor({state:'visible',timeout:20000});
        assert.ok(await results.count() > 1);
        const download = page.waitForEvent('download');
        await page.locator('#exCsv' + suffix).click();
        assert.match((await download).suggestedFilename(), /\.csv$/i);
        await page.locator(lang === 'fr' ? '#enBtn' : '#frBtn').click();
        const other = lang === 'fr' ? 'en' : 'fr';
        await page.waitForFunction(l => document.documentElement.lang.startsWith(l), other);
        assert.equal(new URL(page.url()).searchParams.get('lang'), other);
        await page.reload();
        await page.waitForFunction(l => document.documentElement.lang.startsWith(l), other);
        assert.equal(await page.locator('a[href*="Accessibility-and-Inclusion-Accessibilit-et-inclusion"]').count(), 0);
        assert.equal(await page.locator('a[href*="pses-2024-branch.html"]').count(), 0);
        assert.deepEqual(errors, []);
        console.log('PASS disability data: entry route, ' + lang + ', dataset selection, CSV and language persistence');
        await page.goto(base+'duty-to-accommodate/?lang='+lang);
        const overview=page.locator('a[data-local="../accessibility-inclusion/"]:not([data-local-fragment])');
        const comparison=page.locator('a[data-local-fragment="q86"]');
        const audit=page.locator('a[data-local-fragment="audit"]');
        const assertURL=async(locator,pathname,locale,hash='')=>{
          const url=new URL(await locator.getAttribute('href'),page.url());
          assert.equal(url.pathname,prefix+pathname);assert.equal(url.searchParams.get('lang'),locale);assert.equal(url.hash,hash);
        };
        await assertURL(overview.first(),'accessibility-inclusion/',lang);
        await assertURL(overview.last(),'accessibility-inclusion/',lang);
        await assertURL(comparison,'barrier-comparisons/',lang,'#'+lang+'-q86');
        await assertURL(audit,'accessibility-inclusion/',lang,'#oag-audit-'+lang);
        await page.locator(lang==='fr'?'#enLang':'#frLang').evaluate(el=>el.click());
        await page.waitForFunction(l=>document.documentElement.lang===l,other);
        await assertURL(comparison,'barrier-comparisons/',other,'#'+other+'-q86');
        console.log('PASS connected accommodation evidence routes: '+lang);
        await page.goto(base+'recourse/cases/?lang='+lang);
        const explicit=page.locator('a[data-recourse-explicit-language="fr"]');
        await explicit.waitFor({state:'visible'});
        await assertURL(explicit,'recourse/cases/static.html','fr');
        const network=page.locator('a[data-recourse-network]');
        assert.match(await network.getAttribute('href'),/https:\/\/aranpublicservants-rgb\.github\.io\/aran-raar\//);
        console.log('PASS decision library language and network destinations: '+lang);
        await page.goto(base+'equity-history/?lang='+lang+'#networks');
        await page.waitForFunction(l=>document.documentElement.lang===l,lang);
        await assertURL(page.locator('a[data-history-route]').first(),'equity-history/employee-networks/',lang);
        await assertURL(page.locator('a[data-history-route]').nth(1),'equity-history/employee-networks/support-tracker/',lang);
        await page.locator('#langbtn').evaluate(el=>el.click());
        await page.waitForFunction(l=>document.documentElement.lang===l,other);
        assert.equal(new URL(page.url()).hash,'#networks');
        await assertURL(page.locator('a[data-history-route]').first(),'equity-history/employee-networks/',other);
        await page.goto(base+'equity-history/employee-networks/?lang='+lang+'#networks');
        await page.waitForFunction(l=>document.documentElement.lang===l,lang);
        await assertURL(page.locator('a[data-history-route]').first(),'equity-history/',lang,'#networks');
        await assertURL(page.locator('a[data-history-route]').nth(1),'equity-history/employee-networks/support-tracker/',lang);
        console.log('PASS history and tracker language continuity: '+lang);

      } finally { await context.close(); }
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
