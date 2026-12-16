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
const route='barrier-comparisons/';
(async()=>{
 if(!live)await new Promise(resolve=>local.listen(0,'127.0.0.1',resolve));
 const base=live||'http://127.0.0.1:'+local.address().port+'/';
 const browser=await chromium.launch({
  executablePath:process.env.GCE_TEST_CHROMIUM,
  ...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})
 });
 try{
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true,ignoreHTTPSErrors:!!live});
   if(live)page.on('response',r=>{if(r.status()===429&&new URL(r.url()).host===new URL(base).host){console.error('HTTP 429',r.url(),r.headers()['retry-after']);process.exit(29);}});
   await page.goto(new URL(route+'?lang='+lang,base).href,{waitUntil:'load'});
   const defaultChoice=page.locator('#barrier-measure');
   await defaultChoice.waitFor();
   const visibleQuestionTables=()=>page.locator('article:not([hidden]) :is(section[id$="-q72"],section[id$="-q86"],section[id$="-q87"],section[id$="-q88"]) table:visible').count();
   A.equal(await defaultChoice.inputValue(),'q72','default opens one question');
   A.equal(await visibleQuestionTables(),1);
   A.equal(await page.locator('#'+lang+'-occupational-barriers').isVisible(),true,'distinct occupation evidence remains visible');
   await page.locator('#barrier-organization').fill('statistics');
   const sentinel=async k=>page.locator('#'+lang+'-'+k+' tbody tr:not([hidden])').allTextContents();
   const baseline=await sentinel('q72');
   A.equal(baseline.length,1);
   for(const k of ['q86','q87','q88']){
    await defaultChoice.selectOption(k);
    A.equal(await visibleQuestionTables(),1);
    A.equal(await page.locator('#barrier-organization').inputValue(),'statistics');
    const values=await sentinel(k);
    A.equal(values.length,1);
    A.notDeepEqual(values,baseline,'switch shows the selected question’s original values');
   }
   await page.locator('.bc-nav a[data-bc-section="q86"]').click();
   A.equal(await defaultChoice.inputValue(),'q86','section link switches directly to its question');
   A.equal(await visibleQuestionTables(),1,'opening a named question does not reveal duplicate tables');
   A.equal(await page.locator('#barrier-organization').inputValue(),'statistics');
   if(!await defaultChoice.isVisible())await page.locator('.gce-barrier-filter-menu > details > summary').click();
   await defaultChoice.selectOption('all');
   A.equal(await visibleQuestionTables(),4,'readers can still see all question tables');
   await page.locator('.barrier-reset').click();
   A.equal(await defaultChoice.inputValue(),'q72');
   A.equal(await page.locator('#barrier-organization').inputValue(),'');
   const response=await page.goto(new URL(route+'?lang='+lang+'&measure=q72',base).href,{waitUntil:'load'});
   A.equal(response.status(),200);
   const menu=page.locator('.gce-barrier-filter-menu');
   await menu.waitFor();
   A.equal(await menu.count(),1);
   A.equal(await page.locator('#barrier-measure').count(),1);
   A.equal(await menu.evaluate((node,l)=>node.parentElement.id===l,lang),width===390);
   if(width===390){
    const h1=await page.locator('article:not([hidden]) h1').boundingBox(),box=await menu.boundingBox();
    A.ok(h1.y<box.y && h1.y<850,'phone title comes first and fits initial viewport');
   }
   else A.equal(await menu.evaluate(n=>n.parentElement.classList.contains('gce-page-layout')),true);
   const search=page.locator('#barrier-organization'),measure=page.locator('#barrier-measure');
   const q72=page.locator('#'+lang+'-q72'),rows=q72.locator('tbody tr');
   const download=async(selector,filename,section=q72)=>{
    const event=page.waitForEvent('download');
    await section.locator(selector).click();const d=await event;
    A.equal(d.suggestedFilename(),filename);return csvLines(await d.path());
   };
   A.equal(await rows.count(),44);
   await search.fill('statistics');
   A.equal(await q72.locator('tbody tr:not([hidden])').count(),1);
   const filtered=await download('[data-download-filtered]',lang+'-q72-filtered.csv');
   A.equal(filtered.length,2);
   A.match(filtered[1],lang==='en'?/Statistics Canada/:/Statistique Canada/);
   A.doesNotMatch(filtered[1],/Canada Revenue Agency|Agence du revenu du Canada/);
   const full=await download('[data-download]',lang+'-q72.csv');
   A.equal(full.length,45);
   A.ok(full.includes(filtered[1]));
   await search.fill('zzz-no-published-organization-zzz');
   A.equal(await q72.locator('tbody tr:not([hidden])').count(),0);
   A.equal(await q72.locator('[data-download-filtered]').isDisabled(),true);
   A.equal(await q72.locator('[data-download]').isEnabled(),true);
   await search.fill('');
   await q72.locator('[data-sort]').first().click();
   const expected=await rows.evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>'"'+c.textContent.trim().replace(/"/g,'""')+'"').join(',')));
   const sorted=await download('[data-download-filtered]',lang+'-q72-filtered.csv');
   A.deepEqual(sorted.slice(1),expected,'filtered export follows the displayed sort');
   await measure.selectOption('rep');
   const repGroup=page.locator('#barrier-rep-group'),groupCounts=[['w',69],['i',56],['d',63],['v',67]];
   const checkGroup=async(g,n)=>{
    const section=page.locator('#'+lang+'-rep-'+g);
    await section.waitFor();
    A.equal(await repGroup.inputValue(),g);
    A.equal(await page.locator('article:not([hidden]) section[id*="-rep-"]:not([hidden])').count(),1);
    A.equal(await section.locator('tbody tr:not([hidden])').count(),n);
    A.equal(await section.locator('.bc-row:not(.bc-ps)').count(),n);
   };
   await checkGroup('w',69);
   A.equal(await page.getByLabel(lang==='en'?'Equity group':'Groupe d’équité',{exact:true}).count(),1);
   for(const [g,n] of groupCounts){await repGroup.selectOption(g);await checkGroup(g,n);}
   const groupLink=page.locator('.bc-nav a[data-bc-section="rep-w"]');
   await groupLink.focus();await page.keyboard.press('Enter');
   await checkGroup('w',69);
   A.equal(await page.evaluate(()=>document.activeElement.id),lang+'-rep-w');
   if(!await repGroup.isVisible())await menu.locator('summary').first().click();
   await repGroup.focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
   await checkGroup('i',56);
   A.equal(await page.evaluate(()=>document.activeElement.id),'barrier-rep-group');
   for(const [g,n] of groupCounts){
    await page.evaluate(id=>{location.hash=id;},lang+'-rep-'+g);
    await checkGroup(g,n);
   }
   await measure.selectOption('q72'); await search.fill('statistics');
   const broader=page.locator('#'+lang+' .barrier-explorer-js a');
   A.equal(await broader.count(),1);
   A.equal(await broader.getAttribute('href'),'../explorer.html?lang='+lang+'#pses');
   A.ok(await broader.evaluate(a=>{const p=a.closest('p');return p.previousElementSibling?.tagName==='P'&&p.closest('article').querySelector('h1').nextElementSibling===p.previousElementSibling;}),'scope follows the title before the topic index');
   await broader.click();
   await page.waitForURL(u=>u.pathname.endsWith('/explorer.html')&&u.searchParams.get('lang')===lang&&u.hash==='#pses');
   const employeeSurvey=page.locator('#view-pses.active');
   await employeeSurvey.waitFor({state:'visible'});
   A.match(await employeeSurvey.locator('h2').first().innerText(),lang==='en'?/Employee survey/i:/Sondage.*SAFF/i);
   await page.goBack({waitUntil:'domcontentloaded'});
   await page.waitForURL(u=>u.pathname.endsWith('/barrier-comparisons/')&&u.searchParams.get('lang')===lang&&u.searchParams.get('orgSearch')==='statistics');
   await menu.waitFor();
   A.equal(await measure.inputValue(),'q72');
   A.equal(await search.inputValue(),'statistics');
   A.equal(await q72.locator('tbody tr:not([hidden])').count(),1);
   const backCsv=await download('[data-download-filtered]',lang+'-q72-filtered.csv');
   A.deepEqual(backCsv,filtered,'Back preserves the same visible rows and scoped export');
   const alternate=lang==='en'?'fr':'en';
   await page.locator('header a[hreflang="'+alternate+'"]').first().evaluate(a=>a.click());
   await page.waitForURL(u=>u.searchParams.get('lang')===alternate);
   await menu.waitFor();
   A.equal(await measure.inputValue(),'q72');
   A.equal(await search.inputValue(),'statistics');
   A.equal(await page.locator('#'+alternate+'-q72 tbody tr:not([hidden])').count(),1);
   await page.setViewportSize({width:width===390?1280:390,height:850});
   await page.waitForFunction(({alternate,width})=>{
    const a=document.querySelector('.gce-barrier-filter-menu');
    return width===390?a?.parentElement.classList.contains('gce-page-layout'):a?.parentElement.id===alternate;
   },{alternate,width});
   A.equal(await search.inputValue(),'statistics','reparenting does not reset filter state');
   if(!live){
    const nojs=await browser.newPage({javaScriptEnabled:false,viewport:{width,height:850}});
    try{
     await nojs.goto(new URL(route+'?lang='+lang,base).href);
     const nojsRep=nojs.locator('section[id*="-rep-"]');
     A.equal(await nojsRep.count(),8,'original English and French representation sections remain without JavaScript');
     A.equal(await nojsRep.locator('tbody tr').count(),510,'all original bilingual representation rows are present');
     A.equal(await nojs.locator('#barrier-rep-group').count(),0,'the filter is not required to read the original tables');
     const native=nojs.locator('#'+lang+' p a[href$="#view-pses"]:visible');
     A.equal(await native.count(),1);
     A.equal(await nojs.locator('#'+lang+' .barrier-explorer-js a:visible').count(),0);
     await native.click();
     await nojs.waitForURL(u=>u.pathname.endsWith('/explorer.html')&&u.searchParams.get('lang')===lang&&u.hash==='#view-pses');
     A.equal(await nojs.evaluate(()=>document.querySelector(':target')?.id),'view-pses');
     await nojs.locator('#view-pses').waitFor({state:'visible'});
    }finally{await nojs.close();}
   }
   await page.close();
   console.log('PASS Barrier Comparisons',lang,width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{if(local.listening)local.close();});
