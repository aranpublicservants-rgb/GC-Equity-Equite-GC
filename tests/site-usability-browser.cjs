'use strict';
// Review every substantive tracked page at desktop and phone widths. Keep a
// complete machine-readable record of failures rather than a sampled success claim.
const {chromium,devices}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.b64':'text/plain'};
const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');const stream=fs.createReadStream(f);stream.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end()});stream.on('open',()=>{res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});stream.pipe(res)})}catch{res.writeHead(400);res.end()}});
const files=execFileSync('git',['ls-files','*.html'],{cwd:root,encoding:'utf8'}).split('\n').filter(Boolean).filter(p=>! /^(archive-source|lib|vendor|tests|racialized-executives)\//.test(p)).filter(p=>{const s=fs.readFileSync(path.join(root,p),'utf8');return !/http-equiv=["']?refresh/i.test(s)&&!(s.length<4000&&/location\.replace\(/.test(s))&&!/<meta[^>]+name=["']robots["'][^>]*noindex/i.test(s)&&s.includes('data-gce-shared-shell')});
const groups=['women-femmes/','communities/indigenous/','communities/black/','racialized-racises/','pride-fierte/','accessibility-inclusion/disability-data.html'];
const out=process.argv[2]||'site-usability-report.json',report={pages:files.length,results:[],functional:[]};
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port+prefix,browser=await chromium.launch({headless:true});
 try{
 for(const [lang,opts] of [['en',{viewport:{width:1366,height:900}}],['fr',{...devices['Pixel 5']}]]){const ctx=await browser.newContext(opts);let index=0;
  async function worker(){const page=await ctx.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));while(index<files.length){const file=files[index++];errors=[];const item={file,lang,problems:[]};try{
   const response=await page.goto(base+file.replace(/index\.html$/,'')+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:45000});
   if(!response?.ok())item.problems.push('HTTP '+response?.status());
   await page.locator('#gce-global-shell').waitFor({state:'attached',timeout:10000});
   await page.waitForTimeout(350);
   const facts=await page.evaluate(()=>({title:document.title,main:!!document.querySelector('main,[role=main]'),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,lang:document.documentElement.lang,viewport:document.documentElement.clientWidth,globalHeaders:document.querySelectorAll('#gce-global-shell').length}));
   item.facts=facts;if(!facts.title.trim()||!facts.main)item.problems.push('missing title or main');if(facts.overflow>4)item.problems.push('horizontal page overflow: '+facts.overflow);if(facts.globalHeaders!==1)item.problems.push('shared shell count: '+facts.globalHeaders);if(errors.length)item.problems.push(...errors.map(e=>'JS: '+e.slice(0,240)));
  }catch(e){item.problems.push(String(e.message).slice(0,300))}report.results.push(item);if(item.problems.length)console.log('USABILITY',file,lang,JSON.stringify(item.problems));}await page.close()}
  await Promise.all(Array.from({length:5},worker));await ctx.close();
 }
 // Actual end-user workflow for all six hubs, a detailed and a sparse department,
 // and a catalogue filtered by a specific group. Do not use fake source responses.
 for(const [lang,opts] of [['en',{viewport:{width:1366,height:900}}],['fr',{...devices['Pixel 5']}]]){const ctx=await browser.newContext(opts),page=await ctx.newPage();
 for(const route of [...groups,'isc/','bank-of-canada/']){const item={route,lang,problems:[]};try{
  await page.goto(base+route+'?lang='+lang,{waitUntil:'domcontentloaded'});
  if(route==='women-femmes/'){
   const source=page.locator('#src-deptwomen h3 .'+lang+' a');
   await source.waitFor({state:'visible'});
   assert.equal(await source.getAttribute('href'),lang==='fr'
    ? 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-femmes-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html'
    : 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-women-department-agency-departmental-workforce-availability-estimates.html');
   assert.equal(await page.locator('#dept-table ~ p a[download][href="data/csv/women-by-organization-2025.csv"]:visible').first().getAttribute('href'),
    'data/csv/women-by-organization-2025.csv');
  }
  // The ISC profile keeps its detailed sections behind one button. Open them the way a visitor does.
  if(route==='isc/')await page.locator('.isc-master-reveal:visible').first().click();
  const panel=page.locator('details[data-gce-original-source]:visible').first();await panel.waitFor({timeout:15000});if(!await panel.evaluate(e=>e.open))await panel.locator('summary').first().click();await panel.locator('.gce-context-files-body > a').first().waitFor({timeout:30000});
  if(groups.includes(route)){const select=panel.locator('select').first();await select.waitFor();assert.ok(await select.locator('option').count()>1);const org=await select.locator('option').nth(1).getAttribute('value');await select.selectOption(org);}
  if(route!=='bank-of-canada/'){const read=panel.getByRole('button',{name:lang==='fr'?'Lire les lignes originales':'Read original rows'});await read.click();try{await panel.locator('.gce-context-preview > .table-scroll > table > tbody > tr').first().waitFor({timeout:30000})}catch(error){throw Error('Source preview: '+(await panel.locator('.gce-context-preview').innerText()).slice(0,300)+'; '+error.message)}assert.ok(await panel.locator('.gce-context-preview > .table-scroll > table > tbody > tr').count()>0);}
  if(route===groups[2]){const compare=panel.locator('.gce-context-preview > details.gce-source-compare');await compare.locator(':scope > summary').click();const compared=compare.locator('.gce-source-share-chart > .table-scroll > table > tbody > tr');await compared.first().waitFor({state:'visible',timeout:30000});assert.ok(await compared.count()>0);const event=page.waitForEvent('download');await panel.getByRole('button',{name:lang==='fr'?'Télécharger les lignes sélectionnées (CSV)':'Download selected rows (CSV)'}).click();const download=await event;assert.match(download.suggestedFilename(),/\.csv$/);}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+4),'source preview overflows page');
 }catch(e){item.problems.push(String(e.message).slice(0,300))}report.functional.push(item);if(item.problems.length)console.log('FUNCTIONAL',route,lang,JSON.stringify(item.problems));}
 try{await page.goto(base+'data-catalogue.html?lang='+lang+'&group=black',{waitUntil:'domcontentloaded'});await page.locator('#records tr').first().waitFor({timeout:30000});assert.equal(await page.locator('#group').inputValue(),'black');await page.locator('#use').selectOption('pending');await page.locator('#reset').click();assert.equal(await page.locator('#group').inputValue(),'');assert.equal(await page.locator('#use').inputValue(),'');report.functional.push({route:'data-catalogue.html',lang,problems:[]})}catch(e){report.functional.push({route:'data-catalogue.html',lang,problems:[String(e.message).slice(0,300)]})}
 await ctx.close();}
 }finally{await browser.close();server.close();fs.writeFileSync(out,JSON.stringify(report,null,2));}
 const failures=[...report.results,...report.functional].filter(x=>x.problems.length);console.log('USABILITY',report.results.length,'rendered checks;',report.functional.length,'functional checks;',failures.length,'failures');if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exit(1)});
