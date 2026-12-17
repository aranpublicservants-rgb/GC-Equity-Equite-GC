'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const fallback = process.env.GCE_TEST_REFERENCE_ROOT;
const excludedId = 'GC-0515';
const excludedPath = 'data/public-source-archive-2026-11-24/pbo-personnel-expenditure-db.xlsx';
const allowedPath = 'data/public-source-archive-2026-11-24/csps-ee-representation-2017-2018.xlsx';
const spendingIds = ['GC-0361','GC-0362','GC-0366','GC-0367'];
const spendingPaths = [
  'data/public-source-archive-2026-11-24/rbpo-rppo-2020-21-to-2025-26-en.csv',
  'data/register-gaps-2026-11/u-985103c2cc5349e1/rbpo_rppo_fr.csv.gz',
  'data/public-source-archive-2026-11-24/rbpo-rppo-2018-to-2021-en.csv',
  'data/public-source-archive-2026-11-24/rbpo-rppo-2018-to-2021-fr.csv'
];
const config = fs.readFileSync(path.join(root,'_config.yml'),'utf8');
const status = JSON.parse(fs.readFileSync(path.join(root,'data/source-register-status.json'),'utf8'));
const excluded = status.rows.find(x=>x.id===excludedId);
assert.ok(excluded.excluded && !excluded.hosted.length && !excluded.downloadable && !excluded.searchable);
assert.ok(status.rows.filter(x=>['GC-0514','GC-0516','GC-0406'].includes(x.id)).every(x=>!x.excluded));
assert.ok(config.split('\n').includes('  - '+excludedPath));
assert.ok(!config.split('\n').includes('  - '+allowedPath));
for(const spendingPath of spendingPaths)assert.ok(config.split('\n').includes('  - '+spendingPath),spendingPath);
const registerBuilder = fs.readFileSync(path.join(root,'scripts/reconcile-source-register.py'),'utf8');
assert.ok(registerBuilder.includes("DOWNLOAD_EXCLUDED = {'GC-0361', 'GC-0362', 'GC-0366', 'GC-0367'}"));
for(const surface of ['data-catalogue.html','source-table.html','assets/survey-file-browser.js']){
  const text = fs.readFileSync(path.join(root,surface),'utf8');
  assert.ok(!/rbpo-rppo|rbpo_rppo/i.test(text),surface+' must not link RBPO/RPPO originals');
}
const fteHeader = fs.readFileSync(path.join(root,'data/wave5-silos-fte-2026-12/employment-only-fte-pbo-and-infobase.csv'),'utf8').split(/\r?\n/,1)[0];
assert.ok(!/spending|expenditure/i.test(fteHeader),'derived FTE file has no spending columns');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice('/project/'.length));
  const file=path.resolve(root,rel);
  if(!req.url.startsWith('/project/')||!file.startsWith(root+path.sep)||rel===excludedPath||spendingPaths.includes(rel)){res.writeHead(404).end();return;}
  const src=!fs.existsSync(file)&&fallback?path.resolve(fallback,rel):file;
  fs.readFile(src,(err,body)=>{if(err){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(body)});
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port+'/project/';
  const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
  try{
    for(const lang of ['en','fr'])for(const width of [390,1280]){
      const opt={viewport:{width,height:844},acceptDownloads:true};
      const ctx=await b.newContext(opt); const p=await ctx.newPage();
      await ctx.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('blob:')?r.continue():r.abort());
      for(const degraded of [false,true]){
        const broken=base+'data/source-register-status.json';
        if(degraded)await p.route(broken,r=>r.abort());
        await p.goto(base+'data-catalogue.html?lang='+lang);
        if(degraded){
          const message=lang==='fr'?/Catalogue indisponible/:/Catalogue unavailable/;
          await p.waitForFunction(()=>/Catalogue (unavailable|indisponible)/.test(document.querySelector('#count')?.textContent||''));
          assert.match(await p.locator('#count').innerText(),message);
          assert.equal(await p.locator('#download').isDisabled(),true);
          assert.equal(await p.locator('#records tr').count(),0);
          await p.locator('#q').fill('A test filter');
          assert.match(await p.locator('#count').innerText(),message);
          assert.equal(await p.locator('#download').isDisabled(),true);
          assert.equal(await p.locator('#catalogue-related-links a[href*="reports.html"]').isVisible(),true);
          assert.equal(await p.locator('#catalogue-related-links a[href*="source-access.html"]').isVisible(),true);
          await p.unroute(broken);
        }else{
          await p.waitForFunction(()=>!document.querySelector('#download').disabled);
          const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);
          const csv=fs.readFileSync(await d.path(),'utf8');
          assert.ok(!csv.includes(excludedId)); assert.ok(!csv.includes('pbo-personnel-expenditure-db'));
          assert.ok(csv.includes('GC-0514')&&csv.includes('GC-0516'));
          assert.ok(csv.includes('GC-0361')&&!csv.includes('rbpo-rppo')&&!csv.includes('expenditures and FTE'));
          for(const spendingId of spendingIds){
            await p.locator('#q').fill(spendingId);
            await p.waitForFunction(()=>document.querySelectorAll('#records tr').length===1);
            const row=p.locator('#records tr');
            assert.match(await row.innerText(),lang==='fr'?/ETP seulement sur ce site/:/FTE only on this site/);
            assert.match(await row.innerText(),lang==='fr'?/colonnes de dépenses ne sont pas publiées/:/Spending columns are not published/);
            assert.equal(await row.locator('a[href*="rbpo"]').count(),0);
            assert.equal(await row.locator('a[href^="source-table.html"]').count(),0);
            assert.equal(await row.locator('a[href^="survey-file-browser.html?catalogue="]').count(),0);
          }
          await p.locator('#q').fill(excludedId); assert.equal(await p.locator('#records tr').count(),0);
        }
        assert.equal(await p.locator('a[href*="pbo-personnel-expenditure-db"]').count(),0);
      }
      const seen=[];
      p.on('request',r=>{if(r.url().endsWith('.xlsx'))seen.push(r.url());});
      for(const entry of ['id=GC-0515','id=GC%2D0515','dataset=GC-0515']){
        await p.goto(base+'workbook-browser.html?'+entry+'&lang='+lang);
        assert.match(await p.locator('#status').innerText(),lang==='en'?/not available/:/n.est pas disponible/u);
        assert.equal(await p.locator('#table tbody tr').count(),0);
        assert.equal(await p.locator('#original').isVisible(),false);
        assert.equal(await p.locator('#publisher').isVisible(),false);
        assert.equal(await p.locator('#export').isDisabled(),true);
        assert.deepEqual(seen,[]);
      }
      await p.goto(base+'workbook-browser.html?id=GC-0406&lang='+lang);
      await p.locator('#table tbody tr').first().waitFor();
      assert.equal(await p.locator('#original').getAttribute('href'),allowedPath);
      assert.equal(await p.locator('#export').isEnabled(),true);
      assert.deepEqual(seen,[base+allowedPath]);
      assert.equal((await ctx.request.get(base+excludedPath)).status(),404);
      const rbpoRequests=[];
      p.on('request',r=>{if(/rbpo/i.test(r.url()))rbpoRequests.push(r.url());});
      await p.goto(base+'source-table.html?id=GC-0361&lang='+lang);
      await p.waitForFunction(()=>document.querySelectorAll('#dataset option').length>0);
      assert.equal(await p.locator('#dataset option[value="GC-0361"],#dataset option[value="GC-0366"],#dataset option[value="GC-0367"]').count(),0);
      await p.goto(base+'survey-file-browser.html?catalogue=GC-0362&lang='+lang);
      await p.waitForFunction(()=>document.querySelectorAll('#dataset option').length>0);
      assert.equal(await p.locator('#dataset option[value="GC-0362"]').count(),0);
      assert.deepEqual(rbpoRequests,[]);
      for(const spendingPath of spendingPaths)assert.equal((await ctx.request.get(base+spendingPath)).status(),404,spendingPath);
      await ctx.close();
      const noJS=await b.newContext({...opt,javaScriptEnabled:false});
      const catalogue=await noJS.newPage();
      await catalogue.goto(base+'data-catalogue.html?lang='+lang);
      assert.equal(await catalogue.locator('a[href*="pbo-personnel-expenditure-db"]').count(),0);
      assert.equal(await catalogue.locator('a[href*="rbpo"]').count(),0);
      await noJS.close();
      console.log('PASS personnel and RBPO spending exclusion / FTE and workbook positive controls',lang,opt.viewport.width);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
