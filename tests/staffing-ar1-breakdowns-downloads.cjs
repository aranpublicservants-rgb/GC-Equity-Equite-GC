'use strict';
// T19-001 Lane B17: dynamically loaded AR1 breakdown selected-row CSV helper migration.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};

async function chooseFirst(page, label) {
  const select = page.locator(`#gce-placed-orgs-staffing select[aria-label="${label}"]`);
  await select.waitFor({state:'visible',timeout:60000});
  await page.waitForFunction((aria) => {
    const el = document.querySelector(`#gce-placed-orgs-staffing select[aria-label="${aria}"]`);
    return el && [...el.options].some(option => option.value);
  }, label, {timeout:60000});
  const value = await select.evaluate(el => [...el.options].find(option => option.value)?.value || '');
  assert.ok(value, `${label} has a published choice`);
  await select.selectOption(value);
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
      const ctx = await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(`${origin}organizations.html?lang=${lang}`,{waitUntil:'domcontentloaded',timeout:60000});
      await page.evaluate(()=>{
        for (const details of document.querySelectorAll('details')) {
          if (!details.open) { details.open=true; details.dispatchEvent(new Event('toggle')); }
        }
      });
      const type = page.locator(`#gce-placed-orgs-staffing select[aria-label="${fr?'Ventilation de la dotation':'Staffing breakdown'}"]`);
      await type.waitFor({state:'visible',timeout:60000});
      assert.equal(await page.evaluate(()=>{
        const srcs=[...document.scripts].map(s=>s.src);
        const helper=srcs.findIndex(s=>s.includes('download-helper.js?v=20261216-ar1-breakdowns-downloads'));
        const reader=srcs.findIndex(s=>s.includes('gc-ar1-breakdowns.js?v=20261216-ar1-breakdowns-downloads'));
        const waves=srcs.findIndex(s=>s.includes('gc-waves-evidence.js?v=20261216-ar1-breakdowns-downloads'));
        return waves>=0 && helper>waves && reader>helper && typeof window.GCEDownloads?.downloadText==='function';
      }),true);
      await type.selectOption('regional');
      await chooseFirst(page, fr?'Organisme':'Organization');
      await chooseFirst(page, fr?'Exercice':'Fiscal year');
      await chooseFirst(page, fr?'Région':'Region');
      const button = page.getByRole('button',{name:new RegExp(fr?'Télécharger cette sélection':'Download this selection')});
      await button.scrollIntoViewIfNeeded();
      await button.waitFor({state:'visible',timeout:60000});
      const label = await button.getAttribute('aria-label');
      const caption = await button.evaluate(el=>el.parentElement.querySelector('caption')?.textContent.trim() || '');
      assert.equal(caption, fr?'Lignes régionales publiées':'Published regional rows');
      assert.ok(label && label.endsWith(': '+caption), `${label} vs caption ${caption}`);
      const box = await button.boundingBox();
      assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `button fits ${width}`);
      await button.focus();
      const [download] = await Promise.all([
        page.waitForEvent('download',{timeout:30000}),
        page.keyboard.press('Enter')
      ]);
      assert.match(download.suggestedFilename(), new RegExp(`^GC-021[15]-selection${fr?'-fr':''}\\.csv$`));
      const csv = await fs.readFile(await download.path(),'utf8');
      assert.ok(csv.startsWith('\ufeff'), csv.slice(0,80));
      assert.ok(csv.includes(fr?'Identifiant de la source':'Source ID'), csv.slice(0,240));
      assert.ok(csv.trim().split('\r\n').length > 1, 'selected rows present');
      const status = await button.evaluate(el=>el.parentElement.querySelector('.gce-download-status')?.textContent || '');
      assert.equal(status, fr?'Téléchargement commencé.':'Download started.');
      assert.deepEqual(errors.filter(e=>/ar1-breakdowns|gc-waves-evidence|download-helper/i.test(e)),[]);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('AR1 breakdown downloads: dynamic helper load order, caption-labelled control, actual CSV, bilingual status, EN/FR 320/390/1280 passed.');
})().catch(error=>{console.error(error);process.exit(1);});
