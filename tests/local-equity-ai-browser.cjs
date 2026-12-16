/* Exercise the published page controls without requiring external AI downloads.
   Also supports testing a deployed GitHub Pages URL via GCE_LIVE_URL. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.gz':'application/gzip','.svg':'image/svg+xml','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);return res.end()}if(!pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let file=path.resolve(root,pathname.slice(prefix.length));if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');const stat=fs.statSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':stat.size});fs.createReadStream(file).pipe(res)}catch{res.writeHead(404);res.end()}});
(async()=>{let browser;try{
 let base=process.env.GCE_LIVE_URL;if(!base){await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+prefix}if(!base.endsWith('/'))base+='/';
 browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 for(const lang of ['en','fr'])for(const width of [1280,390]){
  const ctx=await browser.newContext({viewport:{width,height:900},locale:lang==='fr'?'fr-CA':'en-CA'});await ctx.addInitScript(()=>{try{Object.defineProperty(window,'Summarizer',{configurable:true,value:undefined});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__gceTestCopied=text}}})}catch{}});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);
  await p.goto(base+'?lang='+lang,{waitUntil:'domcontentloaded'});await p.locator('#gce-home-ai-guide[href="#gce-assistant-question"]').click();await p.locator('#gce-local-query').waitFor({state:'visible'});
  await p.locator('#gce-local-query').fill(lang==='fr'?'mon gestionnaire refuse le télétravail':'my boss will not let me work from home');
  await p.locator('#gce-local-search button[type=submit]').click();
  await p.locator('#gce-local-search ol a[href*="duty-to-accommodate"]').first().waitFor({state:'visible'});
  // A named directory title uses the canonical resource even when generic words score highly elsewhere.
  await p.locator('#gce-local-query').fill(lang==='fr'?'Employés noirs de la fonction publique fédérale':'Office of the Chief Electoral Officer');
  await p.locator('#gce-local-search button[type=submit]').click();
  await p.waitForFunction(expected=>document.querySelector('#gce-local-search ol a')?.href.includes(expected),lang==='fr'?'/communities/black/':'/elections-canada/');
  assert.match(await p.locator('#gce-local-search ol a').first().getAttribute('href'),lang==='fr'?/communities\/black\//:/elections-canada\//);

  assert.equal(await p.locator('details#gce-safe-ai').count(),0);
  await p.goto(base+'?lang='+lang+'#gce-more-home',{waitUntil:'domcontentloaded'});
  const sources=p.locator('#gce-more-home');
  await sources.locator('a[href*="sources.html"]').waitFor({state:'visible'});
  assert.equal(await sources.locator('[data-gce-page-excerpts]').count(),0);
  assert.equal(await p.getByRole('heading',{name:lang==='fr'?'Passer des données à l’action':'Turn evidence into action',exact:true}).count(),0);
  await p.locator('#gce-home-ai-guide[href="#gce-assistant-question"]').click();
  const excerpts=p.locator('#gce-assistant-question #gce-local-excerpts');
  await excerpts.locator('summary').click();
  await excerpts.getByRole('button',{name:lang==='fr'?'Voir les extraits clés':'Show key excerpts',exact:true}).click();
  assert.ok(await excerpts.locator('[data-gce-page-excerpts] li').count()>0);
  assert.equal(await p.locator('[data-gce-page-excerpts]').count(),1);
  await p.goto(base+'website-directory/?lang='+lang,{waitUntil:'domcontentloaded'});
  const directoryAction=p.locator('#gce-local-tools .gce-local-panel').filter({has:p.getByRole('heading',{name:lang==='fr'?'Passer des données à l’action':'Turn evidence into action',exact:true})});
  await directoryAction.locator('a[href*="tool=changes"]').waitFor({state:'attached'});
  assert.deepEqual(await directoryAction.locator('a').evaluateAll((nodes,language)=>nodes.map(n=>{const u=new URL(n.href);u.searchParams.delete('lang');return u.pathname.replace(/^.*?\/GC-Equity-Equite-GC\//,'')+u.search;}),lang),['organizations.html','barrier-comparisons/','systemic-change/',lang==='fr'?'recourse/fr/':'recourse/','index.html?tool=changes']);
  await p.goto(base+'isc/?lang='+lang,{waitUntil:'domcontentloaded'});
  const findings=p.locator('#gce-key-findings');await findings.locator('select').waitFor({state:'visible'});
  const choices=await findings.locator('select option').count();assert.ok(choices>1);
  const rowRef=await findings.locator('.gce-source-row').first().innerText();assert.match(rowRef,/DEPT_E = /);assert.match(rowRef,/DESCRIP_E = /);assert.match(rowRef,/QUESTION = Q\d+/);assert.match(rowRef,/ANSCOUNT/);
  await findings.locator('select').selectOption({index:Math.min(1,choices-1)});
  await findings.getByRole('button',{name:lang==='fr'?'Créer une invite de note':'Create briefing prompt',exact:true}).click();
  const prompt=await findings.locator('textarea').inputValue();assert.match(prompt,/2024/);assert.match(prompt,/canada\.ca/);
  const branch=p.locator('#branch-results');await branch.scrollIntoViewIfNeeded();await branch.locator('#gce-branch-view').waitFor({timeout:60000});
  /* ISC opens on its own branch chart (#165); the compact comparison is the next choice. */
  assert.equal(await branch.locator('#gce-branch-view').inputValue(),'table');await branch.locator('figure.isc-branch-compare').waitFor({state:'visible',timeout:60000});
  await branch.locator('#gce-branch-view').selectOption('comparison');await branch.locator('.gce-branch-comparison-table').waitFor({state:'visible',timeout:60000});
  const compact=branch.locator('.gce-branch-comparison-table'), rows=compact.locator('tbody tr');
  assert.equal(await rows.count(),11,'one row per ISC branch');
  assert.equal(await compact.locator('thead th').count(),4);
  const labels=await compact.locator('thead').innerText();assert.match(labels,lang==='fr'?/Non racialisé/:/Non-racialized/);
  const expected=await rows.evaluateAll(rs=>rs.map(r=>{const cells=[...r.querySelectorAll('td')];const a=cells[0].dataset.value,b=cells[1].dataset.value;return {id:r.dataset.branchId,gap:cells[2].dataset.gap,expected:a===''||b===''?'':String(Math.round((Number(a)-Number(b))*100)/100)}}));
  assert.ok(expected.some(r=>r.gap===''));assert.ok(expected.some(r=>r.gap!==''));assert.ok(expected.every(r=>r.gap===r.expected),'gap equals published first minus second, missing stays unavailable');
  await branch.locator('#gce-branch-sort').selectOption('gap');const sorted=await rows.evaluateAll(rs=>rs.map(r=>r.lastElementChild.dataset.gap));const known=sorted.filter(v=>v!=='').map(v=>Math.abs(Number(v)));assert.deepEqual(known,[...known].sort((a,b)=>b-a));assert.equal(sorted.at(-1),'');
  const event=p.waitForEvent('download');await branch.locator('.gce-branch-comparison button').first().click();const download=await event;assert.match(download.suggestedFilename(),/Q65-branch-comparison/);const csv=fs.readFileSync(await download.path(),'utf8');assert.match(csv,/AGREE/);assert.match(csv,/Q65/);assert.equal(csv.trim().split(/\r?\n/).length,12);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4),'comparison does not overflow the page');
  await branch.locator('#gce-branch-view').selectOption('table');await branch.locator('.gce-branch-detail-table').waitFor({state:'visible'});
  const tools=branch.locator('.gce-local-table-tools').first();await tools.locator('.gce-local-table-toggle').click();const btn=tools.locator('button[data-local-label="brief"]');await btn.click();assert.ok((await btn.getAttribute('aria-label')).includes(':'));const branchPrompt=await branch.locator('.gce-local-copy').first().inputValue();assert.match(branchPrompt,/2024/);assert.match(branchPrompt,/canada\.ca/);
  await branch.locator('#gce-branch-group').selectOption('Black');
  await branch.locator('#gce-branch-unit').selectOption('203');
  await branch.locator('#gce-branch-view').selectOption('heatmap');
  const heatmap=branch.locator('section').filter({has:p.getByRole('heading',{name:lang==='fr'?'Carte thermique par direction et groupe':'Branch-by-group heatmap',exact:true})});
  await heatmap.locator('table').waitFor({state:'visible'});
  assert.match(await heatmap.locator('tbody').innerText(),lang==='fr'?/Indisponible/:/Unavailable/);
  await branch.getByRole('button',{name:lang==='fr'?'Copier le lien vers cette vue':'Copy link to this view',exact:true}).click();
  await p.waitForFunction(()=>typeof window.__gceTestCopied==='string'&&window.__gceTestCopied.includes('brpair=Black'));
  const shared=await p.evaluate(()=>window.__gceTestCopied),u=new URL(shared);
  assert.equal(u.searchParams.get('brorg'),'isc');assert.equal(u.searchParams.get('brq'),'Q65');assert.equal(u.searchParams.get('brunit'),'203');assert.equal(u.searchParams.get('brview'),'heatmap');
  await p.goto(shared,{waitUntil:'domcontentloaded'});
  await branch.locator('#gce-branch-view').waitFor({state:'visible'});
  assert.equal(await branch.locator('#gce-branch-view').inputValue(),'heatmap');assert.equal(await branch.locator('#gce-branch-group').inputValue(),'Black');assert.equal(await branch.locator('#gce-branch-unit').inputValue(),'203');
  await p.goto(base+'branch-equity.html?lang='+lang+'&org=isc&group=Black#q65-comparisons',{waitUntil:'domcontentloaded'});
  await p.locator('#q65-gap-group').waitFor({state:'visible'});
  assert.equal(await p.locator('#q65-gap-organization').inputValue(),'isc','department carried from profile');
  assert.equal(await p.locator('#q65-gap-group').inputValue(),'Black','group carried from profile');
  await p.goto(base+'branch-equity.html?lang='+lang+'&org=isc&q65org=dfo&group=Black&q65group=Racialized#q65-comparisons',{waitUntil:'domcontentloaded'});
  await p.locator('#q65-gap-group').waitFor({state:'visible'});
  assert.equal(await p.locator('#q65-gap-organization').inputValue(),'dfo','explicit saved Q65 organization takes priority');
  assert.equal(await p.locator('#q65-gap-group').inputValue(),'Racialized','explicit saved Q65 group takes priority');
  await p.goto(base+'branch-equity.html?lang='+lang+'#q65-comparisons',{waitUntil:'domcontentloaded'});
  const comparisons=p.locator('#q65-comparisons');await comparisons.locator('#q65-gap-group').waitFor({state:'visible'});
  await comparisons.locator('#q65-gap-group').selectOption('Racialized');await comparisons.locator('#q65-gap-organization').selectOption('isc');
  const firstLink=comparisons.locator('tbody a').first();await firstLink.waitFor({state:'visible'});const linked=new URL(await firstLink.getAttribute('href'));
  // ISC uses the dedicated exact-branch comparison link; verify the destination,
  // selected group, department and branch, not the retired generic link format.
  assert.ok(linked.pathname.endsWith('/branch-equity.html'));assert.equal(linked.hash,'#q65-comparisons');
  assert.equal(linked.searchParams.get('q65org'),'isc');assert.equal(linked.searchParams.get('q65group'),'Racialized');assert.ok(linked.searchParams.get('q65branch'));assert.equal(linked.searchParams.get('lang'),lang);
  const branchName=(await firstLink.innerText()).trim();assert.ok(branchName);
  await p.goto(linked.href,{waitUntil:'domcontentloaded'});await comparisons.locator('#q65-gap-group').waitFor({state:'visible'});
  assert.equal(await comparisons.locator('#q65-gap-organization').inputValue(),'isc');assert.equal(await comparisons.locator('#q65-gap-group').inputValue(),'Racialized');
  await comparisons.locator('#q65-gap-selected-branch').getByRole('button').waitFor({state:'visible'});
  assert.ok((await comparisons.locator('#q65-gap-selected-branch').innerText()).includes(branchName));assert.ok(await comparisons.locator('tbody tr').count()>0);
  // Other departments retain the generic branch-reader contract.
  await comparisons.locator('#q65-gap-organization').selectOption('dfo');
  const dfoLink=comparisons.locator('tbody a').first();await dfoLink.waitFor({state:'visible'});const generic=new URL(await dfoLink.getAttribute('href'));
  assert.equal(generic.searchParams.get('brorg'),'dfo');assert.equal(generic.searchParams.get('brq'),'Q65');assert.equal(generic.searchParams.get('brpair'),'Racialized');assert.ok(generic.searchParams.get('brunit'));assert.equal(generic.hash,'#branch-results');
  await p.goto(base+'accessibility-inclusion/?lang='+lang,{waitUntil:'domcontentloaded'});await p.waitForURL(u=>u.pathname.endsWith('/duty-to-accommodate/')&&u.hash==='#accessibility');await p.waitForFunction(l=>document.documentElement.lang===l,lang);await p.locator('h1').waitFor({state:'visible'});assert.match(await p.locator('h1').innerText(),lang==='fr'?/Accessibilité et obligation d’adaptation/:/Accessibility and the duty to accommodate/);
  const visible=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2);assert.ok(visible,'Accessibility landing page horizontally overflows');
  assert.deepEqual(errors,[],lang+' '+width+' JS errors');
  await ctx.close();console.log('Passed browser checks:',lang,width);
 }
}finally{await browser?.close();if(server.listening)server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
