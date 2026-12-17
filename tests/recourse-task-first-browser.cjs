/* Recourse has one page-level navigation and puts the finder before secondary tools. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const prefix='/GC-Equity-Equite-GC/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const href=new URL(req.url,'http://localhost');
 if(!href.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}
 let file=path.resolve(root,decodeURIComponent(href.pathname.slice(prefix.length)));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 try{
  if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
  const bytes=fs.readFileSync(file);
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(bytes);
 }catch{res.writeHead(404);res.end()}
});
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
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'recourse/?lang='+lang,{waitUntil:'domcontentloaded'});
    const heading=page.locator('#t-hero');
    await heading.waitFor();
    await page.locator('#gce-global-shell .gce-global-language').waitFor();
    await page.locator('.gce-section-menu').waitFor();
    await page.waitForFunction(()=>document.querySelector('#main')?.firstElementChild?.classList.contains('hero'));
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.match(await heading.innerText(),lang==='fr'?/Comprendre vos recours au travail/i:/Understand your workplace recourse options/i);
    assert.ok((await heading.boundingBox()).y<900,'The first screen should show the page title');
    assert.equal(await page.locator('body>.nav').count(),0);
    assert.equal(await page.locator('a.skip-link[href="#main"]').count(),1);
    assert.equal(await page.locator('#gce-global-shell').count(),1);
    assert.equal(await page.locator('main>.hero #t-warning').count(),1);
    assert.ok(await page.locator('main>.hero a[href*="#guided-support"]').first().isVisible() || await page.locator('#t-hero1').isVisible());
    assert.ok(await page.locator('#start a[href*="./cases/"]').count() || await page.locator('#start a[href*="/recourse/cases/"]').count());
    const filter=page.locator('#search');
    await filter.fill(lang==='fr'?'racisme':'racism');
    await page.waitForFunction(()=>document.querySelector('#issues .card'));
    assert.match(await page.locator('#issues').innerText(),lang==='fr'?/racisme/i:/racism/i);
    await page.locator('#start a[href="#union"]').click();
    await page.waitForURL(u=>u.hash==='#union');
    assert.ok(await page.locator('#employer option').count()>1);
    assert.ok(await page.locator('#group option').count()>1);
    assert.equal(await page.locator('section#sourcessection').count(),1);
    assert.deepEqual(errors,[]);
    await page.locator('#gce-global-shell .gce-global-language').click();
    await page.waitForFunction(prior=>document.documentElement.lang!==prior,lang);
    console.log('Recourse task flow verified:',lang,width);
   } finally {await context.close()}
  }
 } finally {await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close());
