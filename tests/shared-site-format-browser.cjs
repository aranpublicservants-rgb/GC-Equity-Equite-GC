const {chromium,devices}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
const pages=['index.html','website-directory/','companion-sites/','isc/','dfo/','dnd/','cra/','esdc/','recourse/','duty-to-accommodate/','career-development/','systemic-change/','accessibility-inclusion/','resource-library/','racism-hazard-prevention/','evidence-review.html','staffing.html'];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;const browser=await chromium.launch({headless:true});try{
for(const width of [1280,390]){const ctx=await browser.newContext(width===390?{...devices['Pixel 5'],viewport:{width,height:844},acceptDownloads:true}:{viewport:{width,height:900},acceptDownloads:true});const page=await ctx.newPage();for(const route of pages){
await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});const shell=page.locator('#gce-global-shell');await shell.waitFor({state:'visible',timeout:30000});assert.equal(await shell.count(),1,route);const links=await shell.locator('nav a').evaluateAll(a=>a.map(x=>new URL(x.href).pathname+new URL(x.href).hash));assert.deepEqual(links,[prefix+'index.html#department-data',prefix+'index.html#equity-groups',prefix+'index.html#equity-data']);assert.equal(await shell.evaluate(e=>e.scrollWidth>e.clientWidth+2),false,'Shared header must reflow: '+route+' '+width);
if(['index.html','isc/','companion-sites/','duty-to-accommodate/'].includes(route)){const lang=await page.locator('html').getAttribute('lang');await shell.locator('.gce-global-language').click({timeout:30000});await page.waitForFunction(old=>document.documentElement.lang.slice(0,2)!==old.slice(0,2),lang);await page.waitForFunction(()=>document.querySelector('#gce-global-shell nav a')?.href.includes('lang='+document.documentElement.lang.slice(0,2)));}
const reference=await page.evaluate(()=>({stylesheet:[...document.querySelectorAll('link[rel="stylesheet"]')].some(el=>el.href.includes('gc-shared-shell.css?v=20261130-recourse-2')),ink:getComputedStyle(document.querySelector('#gce-global-shell .gce-global-brand')).backgroundColor}));assert.equal(reference.stylesheet,true,'recourse stylesheet missing or stale: '+route);assert.equal(reference.ink,'rgb(21, 59, 89)','reference identity badge: '+route);
if(route==='index.html'){const hero=await page.locator('#gc-dashboard>.gce-intro').evaluate(el=>({background:getComputedStyle(el).backgroundImage,font:getComputedStyle(el.querySelector('h1')).fontFamily}));assert.match(hero.background,/linear-gradient/,'GC Equity must have the reference hero');assert.match(hero.font,/system-ui/,'GC Equity must use recourse typography');}
if(['index.html','isc/','recourse/','duty-to-accommodate/','career-development/','systemic-change/','accessibility-inclusion/'].includes(route)){
 fs.mkdirSync(path.join(root,'qa-screenshots'),{recursive:true});
 await page.screenshot({path:path.join(root,'qa-screenshots','shared-'+width+'-'+route.replace(/[^a-z0-9]+/gi,'-')+'.png'),fullPage:false});
}
console.log('PASS shared header',width,route);
}
// Main content precedes optional help; the existing local navigation is sticky on desktop.
await page.goto(base+'index.html?lang=en',{waitUntil:'domcontentloaded',timeout:90000});
const homeOrder=await page.evaluate(()=>Array.from(document.querySelectorAll('.gce-home-content > [id]')).map(x=>x.id));
assert.ok(homeOrder.indexOf('department-data')<homeOrder.indexOf('equity-groups')&&homeOrder.indexOf('equity-groups')<homeOrder.indexOf('equity-data')&&homeOrder.indexOf('equity-data')<homeOrder.indexOf('gce-front-door'),'main areas precede optional search');
assert.equal(await page.locator('.gce-home-contents .gce-primary-choice').count(),3);
assert.equal(await page.locator('.gce-home-contents').evaluate(e=>getComputedStyle(e).position),width>850?'sticky':'static');
assert.equal(await page.locator('#equity-groups a[href*="youth-and-students/"]').count(),0);
assert.equal(await page.locator('#guided-start a[href*="youth-and-students/"]').count(),1);
assert.equal(await page.locator('#equity-data').evaluate(e=>Boolean(e.querySelector('#public-output').compareDocumentPosition(e.querySelector('#related-public-resources'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
await page.waitForFunction(()=>document.querySelectorAll('#public-output table').length>0,null,{timeout:120000});
await page.locator('#public-topic-picker').selectOption('staffing');
await page.locator('#barrier-start > summary').click();
assert.equal(await page.locator('#barrier-start a[href*="staffing.html"]').isVisible(),true);
assert.equal(await page.locator('#barrier-start a[href*="departmental-plans-2026-27/"]').isVisible(),false);
await page.locator('#public-topic-picker').selectOption('commitments');
assert.equal(await page.locator('#barrier-start a[href*="departmental-plans-2026-27/"]').isVisible(),true);
assert.equal(await page.locator('#barrier-start a[href*="staffing.html"]').isVisible(),false);
await page.goto(base+'organizations.html?lang=fr&q=Indigenous%20Services%20Canada',{waitUntil:'domcontentloaded',timeout:90000});
const direct=page.locator('#rows a.org-profile-link').first();
await direct.waitFor({state:'visible',timeout:120000});
const directURL=new URL(await direct.getAttribute('href'),page.url());
assert.equal(directURL.pathname,prefix+'isc/');
assert.equal(directURL.searchParams.get('lang'),'fr');
await page.goto(base+'companion-sites/?lang=fr',{waitUntil:'domcontentloaded',timeout:90000});
assert.equal(await page.locator('#rights a[href*="youth-and-students/"]').count(),1);
const registry=JSON.parse(fs.readFileSync(path.join(root,'website-directory/routes.json'),'utf8'));
assert.equal(registry.find(r=>r.path==='youth-and-students/').group,'rights');
// The original section links form a single responsive contents menu on evidence pages.
for(const route of ['where-data-agree.html','staffing.html','call-to-action.html']) {
  for(const lang of ['en','fr']) {
    await page.goto(base+route+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:90000});
    const menu=page.locator('.gce-evidence-contents');
    await menu.waitFor({state:'visible'});
    assert.equal(await menu.count(),1);
    assert.equal(await menu.evaluate(e=>getComputedStyle(e).position),width>850?'sticky':'static');
    const targets=await menu.locator('a[href^="#"]').evaluateAll(a=>a.map(x=>({hash:x.hash,exists:!!document.getElementById(x.hash.slice(1))})));
    assert.ok(targets.length>=5&&targets.every(x=>x.exists),route+' keeps all section links');
    assert.equal(new Set(targets.map(x=>x.hash)).size,targets.length,route+' has no duplicate section links');
    assert.equal(await page.locator('.gce-evidence-layout').evaluate(e=>e.scrollWidth>e.clientWidth+3),false,route+' layout reflows');
  }
}
// Reference layout: real destinations with one local navigation in both languages.
for(const route of ['companion-sites/','sources.html','accessibility-inclusion/','duty-to-accommodate/','women-femmes/','racialized-racises/','pride-fierte/']){
 for(const lang of ['en','fr']){
  await page.goto(base+route+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:90000});
  const menu=page.locator('.gce-reference-contents');
  await menu.waitFor({state:'visible',timeout:30000});
  assert.equal(await menu.count(),1,route);
  assert.equal(await menu.evaluate(e=>getComputedStyle(e).position),width>850?'sticky':'static',route);
  const targets=await menu.locator('a[href^="#"]').evaluateAll(a=>a.map(x=>({id:x.hash.slice(1),exists:!!document.getElementById(x.hash.slice(1))})));
  assert.ok(targets.length>=4&&targets.every(x=>x.exists),route+' menu must link to existing sections');
  assert.equal(new Set(targets.map(x=>x.id)).size,targets.length,route+' unique local links');
  assert.equal(await page.locator('.gce-reference-layout').evaluate(e=>e.scrollWidth>e.clientWidth+3),false,route+' layout reflows');
  const anchor=menu.locator('a[href^="#"]').first();
  const hash=await anchor.getAttribute('href');
  if(width===390)await anchor.tap();else await anchor.click();
  await page.waitForFunction(h=>location.hash===h,hash);
  assert.equal(await page.evaluate(h=>Boolean(document.getElementById(h.slice(1))?.getClientRects().length),hash),true,route+' selected section is rendered');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+3),false,route+' navigation must not cause sideways page scrolling');
 }
}
for(const route of ['career-development/','career-development/index-fr.html']){
 await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});
 assert.equal(await page.locator('main .first-visit').count(),0);
 assert.equal(await page.locator('main h1').count(),1);
 assert.ok(await page.locator('.desktop-toc nav a').count()>=10);
 const support=await page.locator('footer a[href*="/recourse/"]').evaluateAll(links=>links.map(a=>new URL(a.href).pathname));
 assert.ok(support.includes(prefix+'recourse/'),'career footer points to canonical GC Equity recourse');
}
// French equity-group navigation preserves the language and the canonical French Indigenous route.
await page.goto(base+'index.html?lang=fr#equity-groups',{waitUntil:'domcontentloaded',timeout:90000});
await page.waitForFunction(()=>document.documentElement.lang.startsWith('fr'));
const indigenous=page.locator('#equity-groups a[href*="communities/indigenous/"]');
assert.match(await indigenous.getAttribute('href'),/communities\/indigenous\/fr\.html\?lang=fr/);
assert.equal(await page.locator('#equity-groups a[href*="accessibility-inclusion/disability-data.html"]').count(),1);
await page.goto(base+'women-femmes/?lang=en',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#gce-global-shell .gce-global-language').click();
await page.waitForFunction(()=>document.documentElement.lang.startsWith('fr'));
console.log('PASS equity-group language continuity',width);
// A focused barrier measure keeps complete published rows and the original exports.
await page.goto(base+'barrier-comparisons/?lang=en',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#barrier-measure').waitFor({state:'visible'});
assert.equal(await page.locator('#barrier-measure').inputValue(),'q72');
assert.equal(await page.locator('#en-q86').isVisible(),false);
await page.locator('#barrier-measure').selectOption('q86');
assert.equal(await page.locator('#en-q86').isVisible(),true);
await page.locator('#barrier-organization').fill('Canada');
const total=await page.locator('#en-q86 tbody tr').count(),visible=await page.locator('#en-q86 tbody tr:visible').count();
assert.ok(visible>0&&visible<total,'search narrows the displayed rows only');
await page.locator('#barrier-organization').fill('no-matching-organization-91827');
assert.equal(await page.locator('#en-q86 tbody tr:visible').count(),0);
assert.equal(await page.locator('#en-q86 tbody tr').count(),total);
await page.locator('.barrier-reset').click();
assert.equal(await page.locator('#barrier-measure').inputValue(),'all');
assert.equal(await page.locator('#en-q86 tbody tr:visible').count(),total);
await page.goto(base+'barrier-comparisons/?lang=fr#fr-q87',{waitUntil:'domcontentloaded',timeout:90000});
assert.equal(await page.locator('#barrier-measure').inputValue(),'q87');
assert.equal(await page.locator('#fr-q87').isVisible(),true);
assert.equal(await page.locator('#fr-q72').isVisible(),false);
console.log('PASS barrier measure and organization filters',width);
// Indigenous analytical sections support direct links and keyboard navigation.
await page.goto(base+'communities/indigenous/#view-experience',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#view-experience').waitFor({state:'visible'});
assert.equal(await page.locator('#tab-experience').getAttribute('aria-selected'),'true');
assert.equal(await page.locator('#view-intro').isVisible(),false);
await page.locator('#tab-representation').click();
assert.equal(new URL(page.url()).hash,'#view-representation');
assert.equal(await page.locator('#tab-representation').getAttribute('aria-selected'),'true');
await page.goBack();await page.locator('#view-experience').waitFor({state:'visible'});
console.log('PASS Indigenous direct links and tab navigation',width);
// Organization and employee group selections carry from one tool to the next.
await page.goto(base+'where-data-agree.html?lang=en&group=black&org=Fisheries%20and%20Oceans%20Canada',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#gce-global-shell nav a').first().click();
// The home page receives both values, then opens the dedicated department page with the group kept.
await page.waitForURL(u=>/\/dfo\/$/.test(new URL(u).pathname),{timeout:120000});
assert.equal(new URL(page.url()).searchParams.get('group'),'b','employee group carried to the department page');
console.log('PASS selections carried',width);
// An explicit public-service-wide navigation choice must not inherit the selected employer.
await page.goto(base+'where-data-agree.html?lang=en&group=black&org=Fisheries%20and%20Oceans%20Canada',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#gce-global-shell nav a').nth(2).click();
await page.waitForURL(u=>new URL(u).pathname===prefix+'index.html'&&new URL(u).hash==='#equity-data',{timeout:30000});
assert.equal(new URL(page.url()).searchParams.has('org'),false,'public view must not carry a department');
assert.equal(new URL(page.url()).searchParams.has('dept'),false,'public view must not carry a department alias');
console.log('PASS public-service navigation clears employer',width);
await ctx.close()}
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
