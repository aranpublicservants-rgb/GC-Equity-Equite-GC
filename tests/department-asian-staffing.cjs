'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const dataset = '/GC-Equity-Equite-GC/racialized-racises/asian/staffing-barriers-organizations.csv';
const script = '/GC-Equity-Equite-GC/assets/department-asian-staffing.js';
const asset = path.join(root, 'assets/department-asian-staffing.js');
const csvFile = process.env.GCE_ASIAN_STAFFING_CSV || path.join(root, 'racialized-racises/asian/staffing-barriers-organizations.csv');

const cases = [
  {id:'esdc', en:'Employment and Social Development Canada', fr:'Emploi et Développement social Canada',
   checks:[['Japanese','Japonais','0.0','67.0','33.0','30'], ['South Asian','Sud-Asiatique','18.8','48.9','32.3','1093']], count:7},
  {id:'immigration-refugees-and-citizenship-canada', en:'Immigration, Refugees and Citizenship Canada', fr:'Immigration, Réfugiés et Citoyenneté Canada',
   checks:[['West Asian','Asiatique occidental','30.5','29.8','39.7','73']], count:6},
  {id:'public-services-and-procurement-canada', en:'Public Services and Procurement Canada', fr:'Services publics et Approvisionnement Canada',
   checks:[['Chinese','Chinois','7.6','59.8','32.6','171']], count:5}
];
const page = (org, {optIn = true, french = true, twice = false} = {}) => `<!doctype html><html lang="en-CA"><meta charset="utf-8">
<main><div id="lang-en" lang="en"><section><h2 id="hiring">Hiring and advancement</h2><p id="en-old">Existing staffing evidence</p></section></div>
<div id="lang-fr" lang="fr" hidden>${french ? '<section><h2 id="embauche">Embauche et avancement</h2><p id="fr-old">Résultats existants</p></section>' : ''}</div>
<section><h2>Other content</h2></section></main><button id="toggle" type="button">Switch</button>
<script type="application/json" id="dp-data">${JSON.stringify(org)}</script>
<script>document.querySelector('#toggle').onclick=()=>{const en=document.querySelector('#lang-en'),fr=document.querySelector('#lang-fr');en.hidden=!en.hidden;fr.hidden=!en.hidden;document.documentElement.lang=en.hidden?'fr-CA':'en-CA'}</script>
<script defer ${optIn ? 'data-gce-asian-staffing' : ''} src="${script}"></script>${twice ? `<script defer data-gce-asian-staffing src="${script}"></script>` : ''}`;

(async () => {
  const [assetBytes, csvBytes] = await Promise.all([fs.readFile(asset),fs.readFile(csvFile)]);
  const state = {assetRequests:0,sourceRequests:0,error:false,corrupt:false};
  const server = http.createServer((req,res) => {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname === script) { state.assetRequests++;res.setHeader('content-type','text/javascript');return res.end(assetBytes); }
    if (url.pathname === dataset) {
      state.sourceRequests++;
      if (state.error) {res.statusCode=404;return res.end('Not found');}
      if (state.corrupt) return res.end('Wrong headings\nESDC,x,0.0');
      res.setHeader('content-type','text/csv');
      return res.end(csvBytes);
    }
    const segment = url.pathname.split('/')[2];
    const org = cases.find(row => row.id === segment) || cases[0];
    const mode = url.searchParams.get('mode');
    res.setHeader('content-type','text/html; charset=UTF-8');
    res.end(page(mode === 'alias' ? {...org,en:org.en+' '} : org,
      {optIn:mode!=='disabled',french:mode!=='no-french',twice:mode==='twice'}));
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const base = `http://127.0.0.1:${server.address().port}/GC-Equity-Equite-GC/`;
  let browser;
  try {
    browser = await chromium.launch({headless:true, executablePath:process.env.GCE_TEST_CHROMIUM || undefined});
    for (const cfg of cases) {
      for (const width of [390,1280]) {
        const context = await browser.newContext({viewport:{width,height:850},acceptDownloads:true});
        try {
          const p = await context.newPage();
          const old = state.sourceRequests;
          await p.goto(base+cfg.id+'/?mode=twice',{waitUntil:'load'});
          const en = p.locator('#lang-en [data-gce-asian-staffing-view]');
          const fr = p.locator('#lang-fr [data-gce-asian-staffing-view]');
          await en.waitFor();
          assert.equal(state.sourceRequests,old+1,'one source fetch for both locales');
          assert.equal(await p.locator('[data-gce-asian-staffing-view]').count(),2,'one widget per locale');
          for(const [lang, view, oldId, format] of [
            ['en',en,'en-old', x => x],['fr',fr,'fr-old',x => x.replace('.',',')]
          ]) {
            if(lang==='fr') await p.locator('#toggle').click();
            await view.waitFor({state:'visible'});
            assert.equal(await p.locator('#'+oldId).isVisible(),true,'preserves prior section');
            assert.equal(await view.locator('tbody tr').count(),cfg.count);
            assert.match(await view.locator('caption').textContent(),/STA_14A/);
            assert.equal(new URL(await view.locator('a').last().getAttribute('href')).hash,'#department-results');
            for(const [enName,frName,yes,no,unknown,base] of cfg.checks) {
              const row = view.getByRole('row').filter({hasText:lang==='en'?enName:frName});
              assert.equal(await row.count(),1,'unique subgroup');
              const cells=await row.locator('td').allTextContents();
              assert.deepEqual(cells.slice(0,3),[yes,no,unknown].map(format));
              assert.equal(cells[3].replace(/[^0-9]/g,''),base);
            }
            const [download] = await Promise.all([p.waitForEvent('download'),view.locator('button').click()]);
            assert.equal(download.suggestedFilename(),cfg.id+'-staffing-barriers-asian-subgroups-'+lang+'.csv');
            const result = (await fs.readFile(await download.path(),'utf8')).replace(/^\uFEFF/,'').trim().split(/\r?\n/);
            assert.equal(result.length,cfg.count+1);
            assert.ok(result.slice(1).every(row=>row.startsWith('"'+cfg[lang]+'",')),'download exactly scoped to raw organization label');
            for(const [enName,frName,yes,no,unknown,base] of cfg.checks) {
              assert.ok(result.some(row=>row.endsWith(`,"${lang==='en'?enName:frName}","${yes}","${no}","${unknown}","${base}"`)));
            }
          }
        } finally {await context.close();}
      }
    }
    const p = await browser.newPage();
    for (const suffix of ['esdc/?mode=disabled','esdc/?mode=alias','esdc/?mode=no-french','not-an-employer/']) {
      const old=state.sourceRequests;
      await p.goto(base+suffix);
      assert.equal(await p.locator('[data-gce-asian-staffing-view]').count(),0);
      assert.equal(state.sourceRequests,old,'no data fetch without eligible exact opt-in');
    }
    for (const error of ['error','corrupt']) {
      state[error]=true;
      await p.goto(base+'esdc/index.html');
      const view=p.locator('#lang-en [data-gce-asian-staffing-view]');
      await view.waitFor();
      assert.match(await view.innerText(),/could not be loaded/);
      assert.equal(await view.locator('a').count(),2);
      assert.equal(await view.locator('table, button').count(),0);
      state[error]=false;
    }
    await p.close();
    console.log('PASS: 12 bilingual phone/desktop department views and original-study/download checks, exact-identity opt-in, duplicate guard and unavailable fallback.');
  } finally {
    if(browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {console.error(error);process.exitCode=1;});
