const A=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs/promises');
const http=require('node:http'),path=require('node:path'),root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{try{
 const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
 res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(await fs.readFile(f));
}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
const views=['applicants','detail','students','organizations'];
const staticCounts=page=>page.locator('#st-static table').evaluateAll(tables=>tables.map(t=>[...t.rows].length));
const opens=page=>Promise.all(views.map(id=>page.locator('#'+id).isVisible()));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/staffing.html';
const b=await chromium.launch({args:['--no-sandbox'],executablePath:process.env.GCE_TEST_CHROMIUM});
try{
 for(const width of [390,1280])for(const lang of ['en','fr']){
  const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true});
  const url=base+'?lang='+lang;
  try{
   await p.goto(url+'#students',{waitUntil:'domcontentloaded'});
   const selector=p.locator('#st-recruitment-view');await selector.waitFor();
   A.equal(await selector.inputValue(),'all');A.deepEqual(await opens(p),[true,true,true,true]);A.equal(new URL(p.url()).hash,'#students');
   A.equal(await p.locator('#st-static').evaluate(x=>x.nextElementSibling.id),'files');
   A.equal(await p.locator('#static-staffing-table').getAttribute('open'),'');
   const loadedCounts=await staticCounts(p);A.equal(loadedCounts.length,5);A.equal(loadedCounts.reduce((a,b)=>a+b,0),95);
   A.match(await p.locator('label[for="st-recruitment-view"]').innerText(),lang==='fr'?/facultatif/:/optional/);
   const [csv]=await Promise.all([p.waitForEvent('download'),p.locator('#st-dl-funnel').click()]);
   A.match(csv.suggestedFilename(),/^psc-applicants-appointments-/);
   A.ok((await fs.readFile(await csv.path(),'utf8')).split('\n').length>3);
   const annual=p.locator('#st-annual-advertisements');
   const annualPath='data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2026-2027.csv';
   A.equal(await annual.count(),1);A.equal(await annual.isVisible(),true);
   // The existing local table toolbar may attach before or after the first paint.
   A.equal(await annual.evaluate(x=>{
    const sibling=x.nextElementSibling;
    const tableSibling=sibling?.classList.contains('gce-local-table-tools')?sibling.nextElementSibling:sibling;
    return tableSibling?.querySelector('table')?.id||tableSibling?.id;
   }),'st-files-t');
   const regional=p.locator('#staffing-activities-by-region');
   A.equal(await regional.locator('[data-ar1q-reader]').getAttribute('data-no-visual'),'');
   await regional.locator('tbody tr').first().waitFor();
   A.deepEqual(await regional.locator('select').evaluateAll(nodes=>nodes.map(el=>el.id)),['ar1q-year','ar1q-activity']);
   const annualContext=annual.locator('#st-annual-coverage'), dashboardContext=annual.locator('#st-dashboard-coverage');
   const annualText=(await annualContext.innerText()).replace(/\s+/gu,' '), dashboardText=(await dashboardContext.innerText()).replace(/\s+/gu,' ');
   A.match(annualText,lang==='fr'?/2 429 identifiants.*30 octobre 2026/s:/2,429 distinct advertisement IDs.*October 30, 2026/s);
   A.match(annualText,lang==='fr'?/non une date limite officielle.*n’est pas disponible.*supprimés.*ouvertes.*ne signifie pas zéro/s:/not a formal reporting cutoff.*total is unavailable.*suppressed.*still open.*Missing counts do not mean zero/s);
   A.doesNotMatch(annualText,/1[ ,]405|\b898\b/);
   A.match(dashboardText,lang==='fr'?/1 405 annonces.*premier trimestre de 2026–2027.*avant 2015–2016/s:/1,405 advertisements.*first quarter of 2026–27.*before 2015–16/s);
   A.doesNotMatch(dashboardText,/2[ ,]429|\b898\b/);
   const annualLink=annual.locator('a[download][href="'+annualPath+'"]');
   A.equal(await annualLink.count(),1);
   A.equal(await annualLink.getAttribute('aria-describedby'),'st-annual-coverage st-dashboard-coverage');
   A.equal(await annual.locator('a[href*="7df1073a-d291-4ca8-a863-8b171d1fc322"]').getAttribute('href'),'https://open.canada.ca/data/'+lang+'/dataset/e61c8587-2cc9-4775-b34e-f1041ad00410/resource/7df1073a-d291-4ca8-a863-8b171d1fc322');
   A.equal(await dashboardContext.locator('a').getAttribute('href'),'https://open.canada.ca/data/'+lang+'/dataset/26ffad36-ca9b-431c-8f6d-a6df02665e2c/resource/e41a2a80-1af8-47d6-b993-c051686bc1fa');
   A.equal(await annual.locator('a[download][href="staffing-advertisement-source-notes.txt"]').count(),1);
   A.equal(await p.locator('#st-files-t tbody tr').count(),55);
   A.equal(await p.locator('#st-files-t a[download][href="data/psc/advs.csv"]').count(),1);
   A.equal(await p.locator('#st-files-t a[download][href="data/psc/adv_type.csv"]').count(),1);
   const filesFilter=p.locator('#st-filter');
   await filesFilter.fill('advs.csv');A.equal(await p.locator('#st-files-t tbody tr').count(),1);
   A.equal(await annual.count(),1);
   await filesFilter.fill('');A.equal(await p.locator('#st-files-t tbody tr').count(),55);
   await selector.selectOption('organizations');A.deepEqual(await opens(p),[false,false,false,true]);
   const [orgCSV]=await Promise.all([p.waitForEvent('download'),p.locator('#st-dl-org').click()]);
   A.equal(orgCSV.suggestedFilename(),'psc-appointments-self-identification.csv');
   A.equal(new URL(p.url()).searchParams.get('staffview'),'organizations');
   await selector.selectOption('all');A.deepEqual(await opens(p),[true,true,true,true]);
   await p.goto(url+'&staffview=students#detail',{waitUntil:'domcontentloaded'});
   await selector.waitFor();A.equal(await selector.inputValue(),'detail');
   await p.route('**/data/psc/psc-equity.json',r=>r.abort());
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.locator('#st-loading').filter({hasText:/could not be loaded|pas pu être chargées/}).waitFor();
   A.equal(await p.locator('#st-static').isVisible(),true);A.equal(await p.locator('#static-staffing-table').getAttribute('open'),'');
   A.deepEqual(await staticCounts(p),loadedCounts);A.equal(await p.locator('#st-static').evaluate(x=>x.nextElementSibling.id),'applicants');
   console.log('PASS Staffing all evidence, direct CSV, bookmarks, scoped selector, open fallback',lang,width);
  }finally{await p.close();}
 }
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1)});
