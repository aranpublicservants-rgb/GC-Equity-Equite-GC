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
    assert.ok((await guide.boundingBox()).x<width/2);
    assert.equal(await page.locator('#timeSearch').count(),1,'The history filter is a separate tool');
    assert.equal(await page.locator('#gce-global-shell nav a').count(),3);
    const expected=new URL('index.html',base);
    expected.searchParams.set('lang',lang);
    expected.hash='gce-front-door';
    await guide.press('Enter');
    await page.waitForURL(expected.href);
    assert.equal(await guide.count(),1,'The homepage must not duplicate its pinned launcher');
    assert.equal(await guide.getAttribute('id'),'gce-home-ai-guide');
    await checkIcon(guide);
    assert.equal(await guide.getByRole('button').count(),0,'No chart controls inside the homepage launcher');
    const input=page.locator('#gce-local-query');
    await input.waitFor();
    const ai=page.getByRole('button',{name:lang==='fr'?'Rechercher par sens (IA)':'Search by meaning (AI)',exact:true});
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

    // On the directory, reveal the equivalent local search without a round trip home.
    await page.goto(new URL('website-directory/?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    await guide.waitFor();
    assert.equal(await guide.getAttribute('href'),'#gce-local-search');
    await guide.click();
    assert.equal(new URL(page.url()).hash,'#gce-local-search');
    assert.ok(await page.locator('#gce-local-query').isVisible());
    await page.waitForFunction(()=>document.activeElement?.id==='gce-local-query');
    await input.fill('zzzqxxyvvqzzzxx');
    await input.press('Enter');
    await page.locator('#gce-local-search a[href*="website-directory"]').waitFor();
    await page.getByRole('button',{name:lang==='fr'?'Effacer':'Clear',exact:true}).click();
    assert.equal(await input.inputValue(),'');
    assert.equal(await page.locator('#gce-local-search a[href*="website-directory"]').count(),0);
    assert.ok(await page.locator('#route-query').isVisible(),'The directory filter is a separate tool');
    console.log('Site guide verified:',lang,width);
   }finally{await context.close()}
  }
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close());
