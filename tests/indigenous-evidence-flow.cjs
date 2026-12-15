'use strict';
const {chromium}=require('playwright'), A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE, route='communities/indigenous/';
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream'});
 fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
const en=['experience','representation','staffing','leadership','subgroups','compare','organization','linkages','scan','request','intro','sources'];
const fr=['experience','representation','staff','subgroups','orgs','scan','request','sources'];
async function assertRepresentationJumpStaysCurrent(p){
 const menu=p.locator('nav.tabs #tabbar');
 const choice=menu.locator('[data-tab=representation]');
 if(!await choice.isVisible())await p.locator('details:has(nav.tabs)').first().locator(':scope>summary').click();
 await choice.click();
 A.equal(new URL(p.url()).hash,'#view-representation');
 // Let the explicit jump hand back to ordinary scroll tracking, then check the announced location.
 await p.evaluate(async()=>{
  await new Promise(r=>setTimeout(r,300));
  window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 });
 A.equal(await menu.locator('button[aria-current=location]').count(),1);
 A.equal(await choice.getAttribute('aria-current'),'location');
 A.equal(await p.locator('html').evaluate(()=>document.activeElement.id),'view-representation');
}
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=live||'http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const width of [390,1280]){
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844},acceptDownloads:true});
   try{
    await p.goto(base+route+'?lang=en',{waitUntil:'domcontentloaded'});
    const nav=p.locator('nav.tabs #tabbar');
    A.deepEqual(await nav.locator('button[data-tab]').evaluateAll(n=>n.map(e=>e.dataset.tab)),en);
    A.equal(await nav.locator('button[aria-current=location]').getAttribute('data-tab'),'experience');
    A.deepEqual(await p.locator('#main>section.view').evaluateAll(n=>n.map(e=>e.id.slice(5))),en);
    A.ok(await p.locator('#view-experience #pillarBlocks table').count()>0,'existing pillar tables still populate');
    A.equal(await p.locator('#view-experience #static-indigenous-data').count(),1);
    await assertRepresentationJumpStaysCurrent(p);
    await p.locator('#repChart svg[role=img]').waitFor();
    A.ok(await p.locator('#subChart svg[role=img]').isVisible(),'other charts stay open');
    const before=await p.locator('#repSummary').textContent();
    A.match(before,/organizations shown are below/);
    await p.locator('#repTier').selectOption('s');
    A.equal(await p.locator('#repTier').inputValue(),'s');
    const after=await p.locator('#repSummary').textContent();
    A.match(after,/organizations shown are below/);
    A.notEqual(after,before,'Small size filter changes the representation chart summary');
    const download=async(id,name)=>{
     const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#'+id).click()]);
     A.equal(d.suggestedFilename(),name);
     return fs.readFileSync(await d.path(),'utf8').split('\n');
    };
    await p.locator('#repSort').selectOption('name');
    const filtered=await download('repFilteredCsv','indigenous-representation-current-results.csv');
    const all=await download('repCsv','indigenous-representation.csv');
    A.equal(filtered.length,26);
    A.equal(all.length,57);
    A.equal(filtered[0],all[0]);
    A.ok(filtered.slice(1).every(line=>all.includes(line)&&Number(line.split(',').at(-2))<1000));
    const chartNames=await p.locator('#repChart svg rect title').allTextContents();
    const csvNames=filtered.slice(1).map(line=>line.match(/^(?:"((?:""|[^"])*)"|([^,]*)),/).slice(1).find(v=>v!==undefined).replace(/""/g,'"'));
    A.deepEqual(csvNames,chartNames.map(title=>title.replace(/: [\d.]+% \(availability 4\.0%\)$/,'')),'filtered download order matches chart order');
    await p.locator('#repTier').selectOption('all');
    const allCurrent=await download('repFilteredCsv','indigenous-representation-current-results.csv');
    A.equal(allCurrent.length,57,'current results include matching rows beyond the 45 plotted');
    A.deepEqual(await download('repCsv','indigenous-representation.csv'),all,'the all-organizations CSV stays identical when using filters');
    await p.goto(base+route+'?lang=fr#snps-2025-staffing-barriers',{waitUntil:'domcontentloaded'});
    await p.waitForURL(u=>u.pathname.endsWith('/fr.html'));
    A.equal(new URL(p.url()).hash,'#snps-2025-staffing-barriers');
    A.match(await p.locator('html').getAttribute('lang'),/^fr/);
    await p.locator('#view-staffing #snps-2025-staffing-barriers').waitFor();
    A.deepEqual(await p.locator('nav.tabs #tabbar button[data-tab]').evaluateAll(n=>n.map(e=>e.dataset.tab)),en,'French page has the same twelve views as English');
    A.deepEqual(await p.locator('#main>section.view').evaluateAll(n=>n.map(e=>e.id.slice(5))),en);
    A.ok(await p.locator('#view-experience #pillarBlocks table').count()>0);
    A.ok(await p.locator('#repChart svg[role=img]').isVisible());
    for(const id of ['repTier','repSort','subQ','cmpQ','orgSel','scanRef','scanMin'])A.equal(await p.locator('#'+id).count(),1,id);
    // original French static tables are kept
    A.deepEqual(await p.locator('#tableaux-statiques section[id]').evaluateAll(n=>n.map(e=>e.id)),fr);
    A.deepEqual(await p.locator('#tableaux-statiques .static-table-links[role="group"][aria-label="Sur cette page"]>a').evaluateAll(n=>n.map(e=>e.hash.slice(1))),fr);
    A.ok(await p.locator('#tableaux-statiques #representation table').count()>0);
    A.ok(await p.locator('#tableaux-statiques #orgs table').count()>0);
    await assertRepresentationJumpStaysCurrent(p);
    console.log('PASS Indigenous evidence first EN/FR',width);
   }finally{await p.close()}
  }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
