/* The universal guide uses the existing browser search, not a new or paid service. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}
 let file=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 try {
  if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
  const body=fs.readFileSync(file);
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});
  res.end(body);
 } catch {res.writeHead(404);res.end()}
});
const select='#gce-home-ai-guide,#gce-global-shell .gce-global-ai-guide';

async function checkIcon(guide){
 const icon=guide.locator('.gce-site-assistant-icon[aria-hidden="true"]');
 assert.equal(await icon.count(),1,'The search icon is decorative');
 assert.ok((await icon.boundingBox()).width>=16,'The magnifying glass is visible');
 assert.equal(await guide.locator('svg,button').count(),0,'The launcher is not treated as a chart');
}

async function test(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const options={headless:true};
 if(process.env.GCE_CHROMIUM_EXECUTABLE)options.executablePath=process.env.GCE_CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch(options);
 try{
  for(const lang of ['en','fr'])for(const width of [320,390,1366]){
   const context=await browser.newContext({viewport:{width,height:900}});
   try{
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    const page=await context.newPage();
    const label=lang==='fr'?'Assistant du site':'Site Assistant';
    const start=new URL('equity-history/employee-networks/',base);
    start.searchParams.set('lang',lang);
    start.searchParams.set('org','Fisheries and Oceans Canada');
    start.searchParams.set('group','w');
    await page.goto(start.href,{waitUntil:'domcontentloaded'});
    const guide=page.locator(select);
    await guide.waitFor();
    assert.equal(await guide.count(),1);
    assert.equal(await guide.innerText(),label);
    await checkIcon(guide);
    const guideBox=await guide.boundingBox();
    if(width>720){
     // Owner decision (Dec 15): the Site Assistant sits at the right of the ARAN header row, as on every other ARAN page.
     const row=await page.locator('#gce-global-shell .gce-aran-product').boundingBox();
     assert.ok(guideBox.x>width/2&&guideBox.x+guideBox.width>=row.x+row.width-8,'On computers the Site Assistant sits at the right of the header row');
    }else assert.ok(guideBox.x<width/2);
    assert.equal(await page.locator('#timeSearch').count(),1,'The history filter is a separate tool');
    assert.equal(await page.locator('#gce-global-shell nav a').count(),3);
    const expected=new URL('index.html',base);
    expected.searchParams.set('lang',lang);
    expected.hash='gce-supporting-tools';
    await guide.press('Enter');
    await page.waitForURL(expected.href);
    assert.equal(await guide.count(),1,'The homepage must not duplicate its pinned launcher');
    assert.equal(await guide.getAttribute('id'),'gce-home-ai-guide');
    await checkIcon(guide);
    assert.equal(await guide.getByRole('button').count(),0,'No chart controls inside the homepage launcher');
    await page.locator('#gce-topic-browser [data-topic-picker] button').first().waitFor();
    assert.equal(await page.locator('#gce-assistant-question').evaluate(el=>el.open),false,'Browsing is the default');
    assert.equal(await page.locator('#gce-guided-finder').evaluate(el=>el.open),false,'The dataset filter is optional');
    await page.locator('#gce-guided-finder > summary').click();
    const option=id=>page.locator('#gca-choices [data-answer="'+id+'"]');
    await option('public').waitFor();
    assert.equal(await option('org').isVisible(),true);
    const box=await option('public').boundingBox();
    assert.ok(box.height>=44&&box.x+box.width<=width+1,'The category is easy to tap and fits the screen');
    assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'gce-local-query','Guided entry does not open a phone keyboard');
    await option('public').click();
    await option('experience').click();
    await option('i').click();
    await option('harassment').waitFor();
    assert.equal(await option('discrimination').isVisible(),true);
    await option('harassment').click();
    await page.locator('#gca-datasets article').first().waitFor();
    await page.locator('.gce-keyword-jump a').click();
    const langButton=page.locator('#gce-global-shell #gcw-lang');
    assert.equal(await langButton.getAttribute('aria-hidden'),null,'The visible homepage language control is exposed');
    assert.equal(await langButton.evaluate(e=>e.tabIndex),0,'The language switch is reachable by keyboard');
    const input=page.locator('#gce-local-query');
    await input.waitFor();
    const ai=page.getByRole('button',{name:lang==='fr'?'Rechercher par sens':'Search by meaning',exact:true});
    assert.equal(await ai.isVisible(),false,'Optional search does not clutter the main form');
    await page.getByText(lang==='fr'?'Autres options de recherche':'More search options',{exact:true}).click();
    assert.ok(await ai.isVisible(),'The optional local AI action remains available');
    await input.fill(lang==='fr'?'mesures d’adaptation au travail':'workplace accommodation');
    await input.press('Enter');
    const result=page.locator('#gce-local-search ol a').first();
    await result.waitFor();
    const url=new URL(await result.getAttribute('href'));
    assert.ok(url.pathname.includes('/duty-to-accommodate/'));
    assert.equal(url.searchParams.get('lang'),lang);
    await result.click();
    await page.waitForURL(u=>u.pathname.endsWith('/duty-to-accommodate/'));

    // The directory has its own filter, but the Site Assistant opens the same guided choices.
    await page.goto(new URL('website-directory/?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    await guide.waitFor();
    assert.ok(await page.locator('#route-query').isVisible(),'The directory filter is a separate tool');
    assert.equal(await guide.getAttribute('href'),expected.href);
    await guide.click();await page.waitForURL(expected.href);
    await page.locator('#gce-topic-heading').waitFor();
    await page.locator('#gce-guided-finder > summary').click();
    await option('org').click();
    await page.locator('#gca-org-search').fill('Fisheries');
    const matchingOrg=page.locator('#gca-choices button[data-organization="Fisheries and Oceans Canada"]');
    await matchingOrg.click();await option('staffing').waitFor();
    await page.locator('.gce-keyword-jump a').click();
    await input.fill('zzzqxxyvvqzzzxx');
    await input.press('Enter');
    await page.locator('#gce-local-search a[href*="website-directory"]').waitFor();
    await page.getByRole('button',{name:lang==='fr'?'Effacer':'Clear',exact:true}).click();
    assert.equal(await input.inputValue(),'');
    assert.equal(await page.locator('#gce-local-search a[href*="website-directory"]').count(),0);
    await page.goto(new URL('dfo/?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    const departmentEntry=page.locator('#gce-department-datasets');await departmentEntry.waitFor();
    const departmentUrl=new URL(await departmentEntry.getAttribute('href'));
    assert.equal(departmentUrl.hash,'#data-assistant');assert.equal(departmentUrl.searchParams.get('gcaOrg'),'Fisheries and Oceans Canada');
    await departmentEntry.click();await page.locator('#gca-results article').first().waitFor();
    assert.match(await page.locator('#gca-answer-list').textContent(),/Fisheries|Pêches/);
    // The shared department entry must work on standard profiles as well as DFO.
    await page.goto(new URL('accessibility-standards-canada/?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    const genericEntry=page.locator('#gce-department-datasets');
    await genericEntry.waitFor();
    assert.equal(await genericEntry.count(),1);
    const genericUrl=new URL(await genericEntry.getAttribute('href'));
    assert.equal(genericUrl.hash,'#data-assistant');
    assert.equal(genericUrl.searchParams.get('gcaOrg'),'Accessibility Standards Canada');
    assert.equal(genericUrl.searchParams.get('gcaScope'),'org');
    assert.match(await genericEntry.textContent(),lang==='fr'?/Parcourir les jeux de données/:/Browse datasets/);
    console.log('Site guide verified:',lang,width);
   }finally{await context.close()}
  }
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close());
