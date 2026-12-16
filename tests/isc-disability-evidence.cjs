const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE;
const root=process.env.GCE_TEST_REPO_ROOT||path.resolve(__dirname,'..');
const local=http.createServer((req,res)=>{
 const r=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local.test').pathname));
 if(r!==root&&!r.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 try{
  const f=fs.statSync(r).isDirectory()?path.join(r,'index.html'):r,ext=path.extname(f);
  res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=UTF-8','.css':'text/css','.js':'application/javascript','.csv':'text/csv'})[ext]||'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}
});
const csvLines=file=>fs.readFileSync(file,'utf8').replace(/^\ufeff/,'').trimEnd().split(/\r?\n/);
const route='isc/employees-with-disabilities/';
(async()=>{
 if(!live)await new Promise(resolve=>local.listen(0,'127.0.0.1',resolve));
 const base=live||'http://127.0.0.1:'+local.address().port+'/';
 const browser=await chromium.launch({
  executablePath:process.env.GCE_TEST_CHROMIUM,
  ...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})
 });
 try{
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const fr=lang==='fr',p=await browser.newPage({viewport:{width,height:850},acceptDownloads:true,ignoreHTTPSErrors:!!live});
   if(live)p.on('response',r=>{if(r.status()===429&&new URL(r.url()).host===new URL(base).host){console.error('HTTP 429',r.url(),r.headers()['retry-after']);process.exit(29);}});
   const r=await p.goto(new URL(route+'?lang='+lang,base).href,{waitUntil:'load'}); A.equal(r.status(),200);
   const title=p.locator('main h1'),menu=p.locator('.gce-section-menu');
   await menu.waitFor();
   A.equal(await menu.count(),1);
   A.equal(await title.innerText(),fr?'Personnel en situation de handicap à Services aux Autochtones Canada':'Employees with disabilities at Indigenous Services Canada');
   const a11y=await p.locator('html').getAttribute('lang');
   A.equal(a11y,lang+'-CA');
   A.equal(await menu.evaluate(n=>n.parentElement.matches('main')),width===390);
   if(width===390)A.ok((await title.boundingBox()).y<(await menu.boundingBox()).y,'title before phone menu');
   const newEvidence=p.locator('#staffing-disability-types-2025');
   A.equal(await newEvidence.locator('figure.isd-chart:visible').count(),1,'new disability-type chart');
   A.equal(await p.locator('figure.isd-chart:visible').count()-await newEvidence.locator('figure.isd-chart:visible').count(),4,'preserve existing charts');
   A.equal(await newEvidence.locator('table').count(),7);
   A.equal(await newEvidence.locator('tbody tr').count(),110);
   A.match(await newEvidence.locator('table').first().innerText(),fr?/24 %.*79.*14 %/s:/24%.*79.*14%/s);
   A.match(await newEvidence.locator('a[data-href-en]').getAttribute('href'),/resource\/00b9cfee-3b00-4d2a-980b-72c81017af74/);
   const exact=await p.request.get(new URL(route+'staffing-disability-types-2025.csv',base).href);
   const full=await p.request.get(new URL('data/snps-wave1-2026-12/snps-2025-disability-types.csv',base).href);
   A.equal(exact.status(),200);A.equal(full.status(),200);
   const fullLines=(await full.text()).trimEnd().split(/\\r?\\n/);
   const expected=[fullLines[0],...fullLines.slice(1).filter(line=>line.includes(',Indigenous Services Canada,'))];
   A.equal(expected.length,111);
   A.deepEqual((await exact.text()).trimEnd().split(/\\r?\\n/),expected,'exact published ISC subset');
   A.equal(await p.locator('figure.isd-chart').first().evaluate(n=>getComputedStyle(n).borderTopColor),'rgb(178, 56, 68)');
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'no page overflow');
   A.match(await p.locator('#representation tbody tr').last().innerText(),fr?/750[\s\S]*8,9 %.*12,0 %/s:/750[\s\S]*8.9%.*12.0%/s);
   const accommodation=p.locator('#accommodation');
   A.match(await accommodation.locator('table').first().locator('tr').filter({hasText:'Q86'}).innerText(),fr?/67 % \(430\).*63 % \(430\)/s:/67% \(430\).*63% \(430\)/s);
   A.match(await p.locator('#workplace tr').filter({hasText:'Q72'}).innerText(),fr?/Supprimé/:/Suppressed/);
   const b=p.locator('#branches'),question=p.locator('#branch-question');
   A.equal(await b.locator('[data-branch-question]:visible').count(),1);
   A.equal(await b.locator('[data-branch-question="Q65"] tbody tr').count(),11);
   await question.selectOption('Q87');
   A.ok(await b.locator('[data-branch-question="Q87"]').isVisible());
   A.match(await b.locator('[data-branch-question="Q87"]').innerText(),fr?/Non publié/:/Not published/);
   const d=p.waitForEvent('download');await p.locator('#branch-filtered').click();const exportFile=await d;
   A.equal(exportFile.suggestedFilename(),'isc-disability-branches-Q87-'+lang+'.csv');
   const csv=csvLines(await exportFile.path());A.equal(csv.length,12);A.match(csv.join('\n'),fr?/Non publié/:/Not published/);
   A.match(await p.locator('#staffing tr').filter({hasText:'STA_14A'}).innerText(),fr?/17,7 % .*10,3 %/s:/17.7% \(1,115\).*10.3% \(1,836\)/s);
   A.match(await accommodation.locator('#earlier-workplace-surveys tr').filter({hasText:'Q85'}).first().innerText(),fr?/70 % \(175\) Q85.*67 % \(430\) Q86/s:/70% \(175\) Q85.*67% \(430\) Q86/s);
   A.match(await p.locator('#staffing-2023 tbody tr').first().innerText(),fr?/25,5 % \(805\).*12,1 % \(2 527\)/s:/25.5% \(805\).*12.1% \(2,527\)/s);
   for(const [f,n] of [['representation.csv',5],['workplace-survey.csv',54],['branch-survey.csv',594],['staffing-survey.csv',62],['disability-subgroups.csv',459],['workplace-survey-history.csv',76],['staffing-survey-2023.csv',490]]){
    const file=await p.request.get(new URL(route+f,base).href);
    A.equal(file.status(),200);
    const csvText=await file.text();A.equal(csvText.trimEnd().split(/\r?\n/).length,n+1,f);
   }
   await p.locator('#lang').evaluate(n=>n.click());
   A.equal(await question.inputValue(),'Q87');
   A.equal(new URL(p.url()).searchParams.get('lang'),fr?'en':'fr');
   await p.close();
   console.log('PASS ISC disability evidence',lang,width);
  }
  const p=await browser.newPage({javaScriptEnabled:false,ignoreHTTPSErrors:!!live});
  A.equal((await p.goto(new URL(route,base).href)).status(),200);
  A.equal(await p.locator('[data-branch-question]:visible').count(),7);
  const addedDownloads=p.locator('#staffing-disability-types-2025 a[download]');
  A.equal(await addedDownloads.count(),2);
  A.equal(await p.locator('section a[download]').count()-await addedDownloads.count(),8,'preserve original no-JS downloads');
  A.equal(await p.locator('#staffing-disability-types-2025 tbody tr').count(),110);
  await p.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{if(local.listening)local.close();});
