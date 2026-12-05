'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const repository=fs.existsSync(path.join(__dirname,'fixtures'))?__dirname:path.join(__dirname,'..');
const asset=process.env.GCE_ASSISTANT_JS||path.join(repository,'gc-built-in-ai.js');
const fixture=process.env.GCE_ASSISTANT_SITE||(repository===__dirname?path.join(__dirname,'fixtures'):repository);
const docs=['assets/search-index.json','assets/local-search-pages.json','assets/department-pages.json','website-directory/routes.json'];
const stages=process.argv.slice(2);
const selected=k=>!stages.length||stages.includes(k);
const html=lang=>'<!doctype html><html lang="'+lang+'"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script defer src="/gc-built-in-ai.js"></script></head><body><main><h1>Fixture</h1></main></body></html>';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),p=url.pathname.slice(1);
 if(p==='gc-built-in-ai.js'){res.setHeader('Content-Type','text/javascript;charset=utf-8');return res.end(fs.readFileSync(asset));}
 if(p==='index.html'||p==='website-directory/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html(url.searchParams.get('lang')==='fr'?'fr':'en'));}
 if(docs.includes(p)){res.setHeader('Content-Type','application/json;charset=utf-8');return res.end(fs.readFileSync(path.join(fixture,p)));}
 res.statusCode=404;res.end();
});
const mock="export async function pipeline(){return async x=>{ if(typeof x==='string'){(self.meaningQueries||=[]).push(x);if(x.includes('zzz-mocked-delay'))await new Promise(r=>setTimeout(r,250));} return {data:new Float32Array(typeof x==='string'?[1]:x.map(()=>1))};};}";
const localized=(en,fr,lang)=>lang==='en'?en:fr;
async function waitText(loc,regex) {await loc.filter({hasText:regex}).waitFor();}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const root='http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for (const lang of process.env.GCE_ASSISTANT_LANG?[process.env.GCE_ASSISTANT_LANG]:['en','fr'])for(const width of [390,1280]) {
   const context=await b.newContext({viewport:{width,height:800}});
   let blockedMeaning=false, meaningLoads=0, otherNetwork=[];
   try {
    await context.route('**/*',async route=>{
     const url=route.request().url();
     if(url.startsWith(root))return route.continue();
     if(url.startsWith('https://cdn.jsdelivr.net/npm/@huggingface/transformers@')){meaningLoads++;return blockedMeaning?route.abort():route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:mock});}
     otherNetwork.push(url);return route.abort();
    });
    const p=await context.newPage();
    const failures=[];p.on('pageerror',x=>failures.push(x.message));
    const nav=async surface=>{
      await p.goto(root+surface+'?lang='+lang);
      const panel=p.locator('#gce-local-search');
      const input=panel.getByRole('searchbox');
      const status=panel.getByRole('status');
      const first=panel.locator('.gce-assistant-matches ol').first().locator('a').first();
      const smart=panel.getByRole('button',{name:localized('Search by meaning','Rechercher par sens',lang)});
      return {input,status,first,smart,panel};
    };
    if(selected('routes')) for(const surface of ['index.html','website-directory/']){
     const {input,status,first}=await nav(surface);
     for(const [en,fr,expectedEn,expectedFr] of [
       ['Compare barriers','Comparer des obstacles','/barrier-comparisons/','/barrier-comparisons/'],
       ['My manager refuses medical accommodation','Mon gestionnaire refuse mon adaptation médicale','/duty-to-accommodate/','/duty-to-accommodate/'],
       ['I want to file a grievance','Je veux déposer un grief','/recourse/','/recourse/fr/']
     ]){
      const phrase=localized(en,fr,lang);
      await input.fill(phrase);await input.press('Enter');await first.waitFor();
      const u=new URL(await first.getAttribute('href'));
      assert.equal(u.pathname,localized(expectedEn,expectedFr,lang),phrase);
      assert.equal(u.searchParams.get('lang'),lang,phrase);
      assert.doesNotMatch(await status.textContent(),/may not fit|peuvent ne pas convenir/,phrase);
     }
     await input.fill('zqp8qlz-syntax-unrelated');
     await input.press('Enter');
     await waitText(status,/No results found|Aucun résultat trouvé/);
    }
    assert.equal(meaningLoads,0,'ordinary keyword action does not fetch a model');
    if(selected('focus')) {
      blockedMeaning=false;
      const {input,status,first,smart,panel}=await nav('index.html');
      await input.fill(localized('grievance','grief',lang)+' zzz-mocked-delay');
      await panel.locator('summary').focus();
      await p.keyboard.press('Enter');
      await p.keyboard.press('Tab');
      assert.equal(await smart.evaluate(e=>document.activeElement===e),true,'reach opt-in control by keyboard');
      await p.keyboard.press('Enter');
      await waitText(status,/Loading meaning search|Chargement de la recherche par sens/);
      await first.waitFor();
      assert.equal(await smart.evaluate(e=>document.activeElement===e),true,'keep keyboard focus on the pending opt-in');
      assert.equal(await smart.getAttribute('aria-disabled'),'true','expose pending control without removing focus');
      await p.keyboard.press('Enter');
      await waitText(status,/Resources matched by meaning|Ressources trouvées par sens/);
      assert.equal(await smart.getAttribute('aria-disabled'),null);
      assert.equal(await smart.evaluate(e=>document.activeElement===e),true);
      assert.equal(await p.evaluate(()=>self.meaningQueries.length),1,'repeated activation ran no duplicate semantic query');
      await input.fill(localized('grievance','grief',lang)+' zzz-mocked-delay');
      await smart.press('Enter');
      await waitText(status,/Loading meaning search|Chargement de la recherche par sens/);
      await input.fill(localized('medical accommodation','adaptation médicale',lang));
      await input.press('Enter');
      await first.waitFor();
      assert.equal(new URL(await first.getAttribute('href')).pathname,'/duty-to-accommodate/');
      await p.waitForFunction(()=>!document.querySelector('#gce-local-search details button').hasAttribute('aria-disabled'));
      assert.equal(new URL(await first.getAttribute('href')).pathname,'/duty-to-accommodate/','stale meaning result did not override keyword search');
      assert.equal(await input.evaluate(e=>document.activeElement===e),true,'never steal focus from new action');
      blockedMeaning=true;
      const failure=await nav('website-directory/');
      await failure.input.fill(localized('grievance','grief',lang));
      await failure.panel.locator('summary').focus();await p.keyboard.press('Enter');await p.keyboard.press('Tab');
      await p.keyboard.press('Enter');
      await waitText(failure.status,/unavailable on this device|n’est pas disponible sur cet appareil/);
      assert.equal(await failure.smart.getAttribute('aria-disabled'),null);
      assert.equal(await failure.smart.evaluate(e=>document.activeElement===e),true);
      assert.equal(new URL(await failure.first.getAttribute('href')).pathname,localized('/recourse/','/recourse/fr/',lang));
    }
    assert.deepEqual(failures,[]);assert.deepEqual(otherNetwork,[]);
    console.log('PASS Assistant',lang,width,stages.join('/')||'routes/focus');
   }finally{await context.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
