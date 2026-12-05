'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'..');
const workspace=path.resolve(here,'../..');
const inRepo=fs.existsSync(path.join(here,'barrier-comparisons/index.html'));
const site=process.env.GCE_Q72_SITE_ROOT||(inRepo?here:path.join(workspace,'gce-black-department-paths'));
const candidate=process.env.GCE_Q72_EXPLORER_HTML||path.join(here,'explorer.html');
const additions=process.env.GCE_Q72_ADDITIONS_JS||(inRepo?path.join(here,'gc-equity-additions.js'):path.join(workspace,'gce-queue/explorer-route-worker/candidate/gc-equity-additions.js'));
const asset=process.env.GCE_Q72_ASSET_JS||(inRepo?path.join(here,'assets/q72-organization-comparison.js'):path.join(workspace,'gce-queue/q72-component-worker/assets/q72-organization-comparison.js'));
const csvPath='barrier-comparisons/pses-2024-organization-source-cells.csv';
const raw=fs.readFileSync(path.join(site,csvPath));
const overrides={'explorer.html':candidate,'gc-equity-additions.js':additions,'assets/q72-organization-comparison.js':asset};
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.svg':'image/svg+xml'};
const parse=b=>JSON.parse(execFileSync('python3',['-c','import csv,json,sys;print(json.dumps(list(csv.reader(sys.stdin))))'],{input:b.toString().replace(/^\uFEFF/,'')}));
const [, ...all]=parse(raw);
const exact=all.filter(r=>/^\d+$/.test(r[3]));
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const local=decodeURIComponent(url.pathname).replace(/^\/project\//,'');
 const file=overrides[local]||path.resolve(site,local.endsWith('/')?local+'index.html':local);
 if(!url.pathname.startsWith('/project/')||(!overrides[local]&&!file.startsWith(path.resolve(site)+path.sep))){res.writeHead(404);res.end();return;}
 try{const body=fs.readFileSync(file);res.setHeader('Content-Type',(types[path.extname(file)]||'application/octet-stream')+'; charset=utf-8');res.end(body);}
 catch{res.writeHead(404);res.end();}
});
async function download(p,link){const [file]=await Promise.all([p.waitForEvent('download'),link.click()]);return fs.readFileSync(await file.path());}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const root='http://127.0.0.1:'+server.address().port+'/project/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const width of process.env.GCE_Q72_TEST_ONLY_STATIC ? [] : [320,390,1280])for(const lang of ['en','fr']){
   const fr=lang==='fr', context=await b.newContext({viewport:{width,height:844},acceptDownloads:true,reducedMotion:'reduce'});
   try{
    const p=await context.newPage();
    const url=root+'explorer.html?lang='+lang;
    await p.goto(url+'#orgextras');
    const section=p.getByRole('region',{name:fr?/comparer les organisations/i:/compare organizations/i});
    await section.getByRole('heading',{level:2}).waitFor();
    const q=section.locator('#q72-organizations');
    const title=fr?/Règlement des plaintes de racisme \(Q72\)/:/Racism complaint resolution \(Q72\)/;
    await q.getByRole('heading',{name:title}).waitFor();
    const t=q.getByRole('table');
    await t.waitFor();
    assert.equal(await p.locator('[data-gce-q72-comparison]').count(),1);
    assert.equal(await q.locator('table:visible').count(),1);
    assert.equal(await q.locator('table.mobile-cards').count(),0);
    assert.equal(await q.locator('.mobile-record-picker').count(),0);
    assert.equal(await q.locator('.dv-widget').count(),0);
    const seen=await t.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent)));
    const numbers=text=>text.replace(/\D/g,'');
    const expected=new Map(exact.map(r=>[r[fr?1:0],r.slice(3,5)]));
    assert.equal(seen.length,44);
    for(const [name,pct,base] of seen)assert.deepEqual([numbers(pct),numbers(base)],expected.get(name),name);
    const h2=section.getByRole('heading',{level:2}).first();
    // Measure after the same fonts and two paint frames as the strict first-viewport test.
    await p.evaluate(async()=>{
     await document.fonts.ready;
     await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    });
    const pos=await h2.boundingBox();
    assert.ok(pos.y>=-40&&pos.y<740,'direct route scrolls to the labelled section: '+pos.y);
    assert.equal(new URL(p.url()).hash,'#orgextras');
    const field=q.locator('input[type=search]');
    const jump=section.locator('#eqQ72SearchJump');
    const jumpLabel=fr?'Trouver un organisme dans les résultats sur le règlement des plaintes de racisme':'Find an organization in the racism complaint resolution results';
    assert.equal(await jump.innerText(),jumpLabel);
    const jbox=await jump.boundingBox();
    assert.ok(jbox.y>=0&&jbox.y+jbox.height<=844,'jump must be in first viewport');
    assert.ok(jbox.height>=44,'jump must have touchable height');
    await jump.focus();
    await jump.press('Enter');
    assert.equal(await field.evaluate(e=>e===document.activeElement),true);
    const fbox=await field.boundingBox();
    assert.ok(fbox.y>=0&&fbox.y+fbox.height<=844,'jump reveals and focuses the enabled search');
    assert.equal(new URL(p.url()).hash,'#orgextras');
    await field.fill(fr?'verificateur general':'auditor general');
    assert.equal(await t.locator('tbody tr').count(),1);
    const row=t.locator('tbody tr').first();
    assert.match(await row.innerText(),fr?/vérificateur général/i:/auditor general/i);
    assert.deepEqual((await row.locator('td').allTextContents()).map(numbers),['0','20']);
    const filtered=await download(p,q.locator('[data-q72-control=filtered]'));
    const parsed=parse(filtered);
    assert.equal(parsed.length,2);
    assert.deepEqual(parsed[1],['Office of the Auditor General of Canada','Bureau du vérificateur général du Canada','2024','Q72','0','20']);
    const full=parse(await download(p,q.locator('[data-q72-control=full]')));
    assert.equal(full.length,45);
    assert.deepEqual(await download(p,q.locator('[data-q72-control=source]')),raw);
    await field.fill('No match anywhere 9999');
    assert.equal(await t.isVisible(),false);
    assert.equal(await q.locator('.gcw-capture:visible,.gce-local-table-tools:visible').count(),0);
    assert.ok(await q.locator('[data-q72-control=source]').isVisible());
    const destination=q.locator('[data-q72-control=official]');
    assert.match(await destination.getAttribute('href'),/^https:\/\/www\.canada\.ca\/.*subset-1-sous-ensemble-1\.csv$/);
    // Existing group-based table remains independently usable; it is not this all-respondents table.
    assert.equal(await section.locator('#eqCompareSurveyGroup').count(),1);
    await section.locator('#eqCompareSurveyGroup').waitFor();
    assert.equal(await section.locator('#eqCompareQuestion option[value=Q72]').count(),1);
    // Legacy Barrier Comparisons language bookmark and direct source CSV stay available.
    const legacy=await context.newPage();
    await legacy.goto(root+'barrier-comparisons/?lang='+lang+'#'+lang+'-q72');
    await legacy.locator('#'+lang+'-q72').waitFor();
    assert.equal(new URL(legacy.url()).hash,'#'+lang+'-q72');
    assert.deepEqual(Buffer.from(await (await context.request.get(root+csvPath)).body()),raw);
    await legacy.close();
    await p.goto(url);
    const entry=p.locator('#view-home').getByRole('link',{name:fr?/comparer les réponses au sondage/i:/compare survey results across organizations/i});
    await entry.click();
    await section.getByRole('heading',{level:2}).waitFor();
    await q.getByRole('heading',{name:title}).waitFor();
    assert.equal(new URL(p.url()).hash,'#orgextras');
    console.log('PASS',lang,width,'Explorer direct section, all 44 values/bases, scoped and raw CSVs, and standalone bookmark');
   }finally{await context.close();}
  }
  if (!process.env.GCE_Q72_TEST_ONLY_STATIC) {
   for (const lang of ['en','fr']) for (const malformed of [false,true]) {
    const ctx=await b.newContext({viewport:{width:320,height:740},reducedMotion:'reduce'});
    try {
     await ctx.route('**/*', route=>{
      const request=route.request();
      if(new URL(request.url()).origin!==new URL(root).origin)return route.abort();
      if(request.resourceType()==='fetch' && request.url()===root+csvPath){
       return route.fulfill(malformed
        ? {status:200,contentType:'text/csv',body:'organization,truncated\nExample,0'}
        : {status:503,body:'Unavailable'});
      }
      return route.continue();
     });
     const p=await ctx.newPage();
     await p.goto(root+'explorer.html?lang='+lang+'#orgextras',{waitUntil:'domcontentloaded'});
     const comparison=p.locator('#q72-organizations [data-gce-q72-content]');
     await p.waitForFunction(()=>/could not be loaded|Impossible de charger/.test(document.querySelector('#q72-organizations [role=status]')?.textContent||''));
     assert.match(await comparison.getByRole('status').innerText(),lang==='fr'?/Impossible de charger/:/could not be loaded/);
     assert.equal(await comparison.getByRole('table').isVisible(),false);
     assert.equal(await comparison.locator('.gcw-capture:visible,.gce-local-table-tools:visible').count(),0);
     const jump=p.locator('#eqQ72SearchJump');
     await jump.focus(); await p.keyboard.press('Enter');
     assert.equal(await comparison.getByRole('heading').evaluate(e=>e===document.activeElement),true);
     await p.keyboard.press('Tab');
     const source=comparison.locator('[data-q72-control=source]');
     assert.equal(await source.evaluate(e=>e===document.activeElement),true);
     assert.deepEqual(await (await ctx.request.get(await source.getAttribute('href'))).body(),raw);
     assert.match(await comparison.locator('[data-q72-control=official]').getAttribute('href'),/^https:\/\/www\.canada\.ca\//);
     console.log('PASS',lang,malformed?'malformed CSV':'HTTP 503','unavailable results leave only the source links');
    } finally {await ctx.close();}
   }
  }
  const context=await b.newContext({javaScriptEnabled:false,acceptDownloads:true,reducedMotion:'reduce',viewport:{width:320,height:844}});
  try{
   const p=await context.newPage();
   await p.goto(root+'explorer.html');
   const jump=p.locator('#eqQ72SearchJump');
   assert.match(await jump.textContent(),/Find an organization.+Trouver un organisme/s);
   await jump.focus();
   await jump.press('Enter');
   assert.equal(new URL(p.url()).hash,'#orgextras');
   const fallback=p.locator('[data-gce-q72-fallback]');
   await fallback.getByRole('heading',{name:/Racism complaint resolution/}).waitFor();
   assert.equal(await p.locator('[data-gce-q72-content]').count(),0);
   const heading=await fallback.getByRole('heading').boundingBox();
   assert.ok(heading.y>=-10&&heading.y<844,'native no-script jump reveals the fallback heading: '+heading.y);
   const rawLink=fallback.getByRole('link',{name:/Télécharger/});
   const rawUrl=new URL(await rawLink.getAttribute('href'),p.url()).href;
   assert.equal(rawUrl,root+csvPath);
   assert.ok(await rawLink.isVisible());
   assert.deepEqual(await (await context.request.get(rawUrl)).body(),raw);
   console.log('PASS no-JavaScript landing and bilingual raw fallback');
  }finally{await context.close();}
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
