// Files published by one employer appear in that organization's profile, under All datasets,
// in English and French, on desktop and phone. The reports page keeps a pointer for each old link.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.pdf':'application/pdf','.xlsx':'application/octet-stream'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end();}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}});
const placement=JSON.parse(fs.readFileSync(path.join(root,'data/department-employer-files.json'),'utf8')).fromReportsCatalogue;
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;const browser=await chromium.launch({headless:true});
try{
 const cases=[
  {lang:'en',viewport:{width:1350,height:900},slug:'canadian-security-intelligence-service',hash:'data-library',must:['CSIS employment equity time series','Pay scale at CSIS, 2019'],open:'csis-ee-representation-2020.csv',button:'View table',hide:'Hide table',rows:'source rows'},
  {lang:'fr',viewport:{width:390,height:844},slug:'dnd',hash:'bibliotheque',must:['Répartition selon le genre du personnel civil de la Défense nationale, 2021 à 2024'],open:'dnd-civilians-workplace-representation-2019-2022.csv',button:'Afficher le tableau',hide:'Masquer le tableau',rows:'lignes sources'},
  {lang:'en',viewport:{width:390,height:844},slug:'communications-security-establishment',hash:'data-library',must:['CSE annual pay rate in dollars, UNI and UNMA levels'],open:'cse-employment-equity-2018.csv',button:'View table',hide:'Hide table',rows:'source rows'},
  {lang:'fr',viewport:{width:1350,height:900},slug:'cra',hash:'bibliotheque',must:['Rapport annuel de l’ARC sur l’équité en matière d’emploi, la diversité et l’inclusion 2024-2025'],open:null}
 ];
 for(const c of cases){
  const ctx=await browser.newContext({viewport:c.viewport});const page=await ctx.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(c.slug+': '+e.message));
  await page.goto(base+c.slug+'/?lang='+c.lang+'#'+c.hash,{waitUntil:'load'});
  const block=page.locator('#lang-'+c.lang+' .employer-files[lang="'+c.lang+'"]');
  await block.waitFor({state:'visible',timeout:30000});
  assert.equal(await page.locator('.employer-files').count(),2,c.slug+': one block per language');
  const section=page.locator('#lang-'+c.lang+' section').filter({has:page.locator('h2#'+c.hash)});
  assert.equal(await section.locator('.employer-files').count(),1,c.slug+': block sits inside All datasets');
  for(const title of c.must)assert.equal(await block.locator('h4',{hasText:title}).count(),1,c.slug+': missing '+title);
  for(const href of await block.locator('a[href^="../data/"]').evaluateAll(a=>a.map(x=>x.getAttribute('href')))){
   assert.ok(fs.existsSync(path.join(root,href.slice(3))),c.slug+': missing file '+href);
  }
  if(c.open){
   const link=block.locator('a[href$="'+c.open+'"]');assert.equal(await link.count(),1,c.slug+': file link');
   const toggle=link.locator('xpath=following-sibling::button[1]');
   assert.equal((await toggle.textContent()).trim(),c.button,c.slug+': button language');
   await toggle.click();
   const table=link.locator('xpath=following-sibling::div[1]//table');
   await table.waitFor({timeout:15000});
   assert.ok(await table.locator('tbody tr').count()>0,c.slug+': rows shown');
   assert.equal((await toggle.textContent()).trim(),c.hide);
   assert.ok((await link.locator('xpath=following-sibling::div[1]//p[@role="status"]').textContent()).includes(c.rows),c.slug+': status language');
   const panel=await link.locator('xpath=following-sibling::div[1]').boundingBox();
   assert.ok(panel.width<=c.viewport.width,c.slug+': table scrolls inside its panel');
  }
  assert.deepEqual(errors,[]);await ctx.close();
 }
 // Older links to reports.html anchors still lead somewhere: the pointer list, then the profile card.
 const ctx=await browser.newContext({viewport:{width:1200,height:900}});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'reports.html#cse-ee-2024-2025-original',{waitUntil:'load'});
 const pointer=page.locator('#department-files li#cse-ee-2024-2025-original a');
 assert.equal(await pointer.count(),1);
 for(const id of Object.keys(placement))assert.equal(await page.locator('#department-files li#'+id).count(),1,'pointer for '+id);
 assert.equal(await page.locator('#public-service .report-card[data-scope="agency"]').count(),0,'no single-employer report cards left on the reports page');
 await pointer.click();await page.waitForURL(u=>u.pathname.endsWith('/communications-security-establishment/')&&u.hash==='#cse-ee-2024-2025-original');
 await page.locator('#cse-ee-2024-2025-original').waitFor({state:'visible'});
 await page.goto(base+'reports.html?lang=fr',{waitUntil:'load'});
 const fr=page.locator('#department-files li#csis-ee-2020-original a');
 assert.match(await fr.getAttribute('href'),/canadian-security-intelligence-service\/\?lang=fr#csis-ee-2020-original-fr$/);
 const csis=JSON.parse(fs.readFileSync(path.join(root,'assets/equity-reports.json'),'utf8')).datasets.find(d=>d.id==='csis-ee-2020-original');
 assert.equal((await fr.textContent()).trim(),csis.title.fr,'pointer text switches to French');
 assert.deepEqual(errors,[]);await ctx.close();
 console.log('PASS: employer files inside four department profiles (English and French, desktop and phone), CSV previews in the right language, reports page pointers and old anchors');
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
