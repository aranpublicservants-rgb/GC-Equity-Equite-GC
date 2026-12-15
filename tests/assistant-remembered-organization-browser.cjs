/* The assistant offers a previously chosen department back, for the current browser tab only.
   Run by tests/data-assistant-browser.cjs, so no workflow change is needed. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const openDisplay=async p=>{const a=p.locator('#gce-global-shell details.gce-aran-access');if(await a.count()&&!await a.evaluate(e=>e.open))await a.locator(':scope > summary').click();await p.locator('#gce-display-theme').waitFor({state:'visible'});},closeDisplay=async p=>{const a=p.locator('#gce-global-shell details.gce-aran-access');if(await a.count()&&await a.evaluate(e=>e.open)){await p.keyboard.press('Escape');if(await a.evaluate(e=>e.open))await a.locator(':scope > summary').click();}};
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
const ORG='Fisheries and Oceans Canada';
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/index.html';
 const browser=await chromium.launch();
 async function toOrganizationStep(page,lang){
  await page.goto(base+'?lang='+lang);
  await page.locator('#gce-home-ai-guide[href="#gce-assistant-question"]').click();await page.locator('#gce-guided-finder > summary').click();
  await page.locator('#gca-choices [data-answer=org]').click();
  await page.locator('#gca-choices button[data-organization]').first().waitFor();
 }
 for(const lang of ['en','fr']){
  const context=await browser.newContext({viewport:{width:1100,height:900}});
  const page=await context.newPage();
  await toOrganizationStep(page,lang);
  assert.equal(await page.locator('.gca-remembered').count(),0,'Nothing is offered on a fresh visit ('+lang+')');
  await page.locator('#gca-choices button[data-organization="'+ORG+'"]').click();
  assert.ok((await page.locator('#gca-answer-list').textContent()).includes('Pêches')||(await page.locator('#gca-answer-list').textContent()).includes('Fisheries'),'The explicit choice is applied ('+lang+')');
  // Same tab, reload: the choice is offered back but never applied on its own.
  await toOrganizationStep(page,lang);
  assert.equal(await page.locator('.gca-remembered').count(),1,'The earlier department is offered after a reload in the same tab ('+lang+')');
  assert.equal(await page.locator('#gca-answer-list').getByText(/Fisheries|Pêches/).count(),0,'The offer must not preselect the department ('+lang+')');
  const stored=await page.evaluate(()=>sessionStorage.getItem('gcEquityAssistantOrganization'));
  assert.equal(stored,ORG);
  assert.equal(await page.evaluate(()=>localStorage.getItem('gcEquityAssistantOrganization')),null,'Never written to localStorage');
  // The new element must be accessible in every theme.
  await page.addScriptTag({path:require.resolve('axe-core')});
  await openDisplay(page);
  for(const theme of ['light','dark','contrast']){
   await page.locator('#gce-display-theme').selectOption(theme);
   const violations=await page.evaluate(async()=>(await axe.run('#data-assistant',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>v.id+':'+v.nodes.length));
   assert.deepEqual(violations,[],'Accessibility violations in the remembered-department offer ('+lang+', '+theme+')');
  }
  await page.locator('#gce-display-theme').selectOption('light');await closeDisplay(page);
  const use=page.locator('.gca-remembered button').first();
  assert.ok(/Fisheries|Pêches/.test(await use.textContent()),'The offer names the department ('+lang+')');
  await use.click();
  assert.ok(/Fisheries|Pêches/.test(await page.locator('#gca-answer-list').textContent()),'Using it again applies it ('+lang+')');
  // Forgetting removes the offer and the stored value.
  await toOrganizationStep(page,lang);
  await page.locator('.gca-remembered button').nth(1).click();
  assert.equal(await page.locator('.gca-remembered').count(),0,'Forget removes the offer ('+lang+')');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('gcEquityAssistantOrganization')),null,'Forget clears storage ('+lang+')');
  await context.close();
  // A new browser context (another tab or visit) never sees it.
  const other=await browser.newContext();const p2=await other.newPage();await toOrganizationStep(p2,lang);
  assert.equal(await p2.locator('.gca-remembered').count(),0,'Another context starts clean ('+lang+')');
  await other.close();
 }
 // Storage that throws must not break the assistant.
 const blocked=await browser.newContext();const pb=await blocked.newPage();
 await pb.addInitScript(()=>{Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked');}});});
 await toOrganizationStep(pb,'en');await pb.locator('#gca-choices button[data-organization="'+ORG+'"]').click();
 assert.ok((await pb.locator('#gca-answer-list').textContent()).includes('Fisheries'),'The assistant still works when storage is blocked');
 await blocked.close();
 await browser.close();server.close();
 console.log('PASS assistant remembered department: opt-in, tab-only, bilingual, forgettable, storage-failure safe');
})().catch(e=>{console.error(e);process.exit(1);});
