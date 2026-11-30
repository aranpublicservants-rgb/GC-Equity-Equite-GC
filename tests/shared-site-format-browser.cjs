const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
const pages=['index.html','website-directory/','companion-sites/','isc/','dfo/','dnd/','cra/','esdc/','recourse/','duty-to-accommodate/','career-development/','systemic-change/','accessibility-inclusion/','resource-library/','racism-hazard-prevention/','evidence-review.html','staffing.html'];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;const browser=await chromium.launch({headless:true});try{
for(const width of [1280,390]){const ctx=await browser.newContext({viewport:{width,height:900}});const page=await ctx.newPage();for(const route of pages){
await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});const shell=page.locator('#gce-global-shell');await shell.waitFor({state:'visible',timeout:30000});assert.equal(await shell.count(),1,route);const links=await shell.locator('nav a').evaluateAll(a=>a.map(x=>new URL(x.href).pathname+new URL(x.href).hash));assert.deepEqual(links,[prefix+'index.html#department-data',prefix+'index.html#equity-groups',prefix+'index.html#equity-data']);assert.equal(await shell.evaluate(e=>e.scrollWidth>e.clientWidth+2),false,'Shared header must reflow: '+route+' '+width);
if(['index.html','isc/','companion-sites/','duty-to-accommodate/'].includes(route)){const lang=await page.locator('html').getAttribute('lang');await shell.locator('.gce-global-language').click({timeout:30000});await page.waitForFunction(old=>document.documentElement.lang.slice(0,2)!==old.slice(0,2),lang);await page.waitForFunction(()=>document.querySelector('#gce-global-shell nav a')?.href.includes('lang='+document.documentElement.lang.slice(0,2)));}
const reference=await page.evaluate(()=>({stylesheet:[...document.querySelectorAll('link[rel="stylesheet"]')].some(el=>el.href.includes('gc-shared-shell.css?v=20261130-recourse-2')),ink:getComputedStyle(document.querySelector('#gce-global-shell .gce-global-brand')).backgroundColor}));assert.equal(reference.stylesheet,true,'recourse stylesheet missing or stale: '+route);assert.equal(reference.ink,'rgb(21, 59, 89)','reference identity badge: '+route);
if(route==='index.html'){const hero=await page.locator('#gc-dashboard>.gce-intro').evaluate(el=>({background:getComputedStyle(el).backgroundImage,font:getComputedStyle(el.querySelector('h1')).fontFamily}));assert.match(hero.background,/linear-gradient/,'GC Equity must have the reference hero');assert.match(hero.font,/system-ui/,'GC Equity must use recourse typography');}
console.log('PASS shared header',width,route);
}
// Test both newly integrated group hubs with their actual published fixtures, not invented rows.
for(const hub of ['pride-fierte','racialized-racises']){
 const survey=JSON.parse(fs.readFileSync(path.join(root,hub,'data/survey-2024.json'),'utf8'));
 const orgs=JSON.parse(fs.readFileSync(path.join(root,hub,'data/pses-orgs-2024.json'),'utf8')).orgs;
 const branchIndex=JSON.parse(fs.readFileSync(path.join(root,hub,'data/branches/index.json'),'utf8'));
 const q=survey.q.find(x=>x.id==='Q65'),group=survey.groups[0],org=orgs.find(x=>x.branch),dept=branchIndex.depts.find(x=>String(x.id)===String(org.id))||branchIndex.depts[0],unit=dept.branches[0];
 assert.ok(q&&group&&org&&dept&&unit,'published fixture exists: '+hub);
 const p=new URLSearchParams({lang:'en',qxView:'group',qxGroup:group.id,qxTopic:q.ind_en,qxQuestion:q.id,profileOrg:String(org.id),brDept:String(dept.id),brBranch:String(unit.id),brView:'branch',brMeasure:'Q65'});
 await page.goto(base+hub+'/?'+p+'#explorer',{waitUntil:'domcontentloaded',timeout:90000});
 await page.locator('#qxOut table').waitFor({timeout:60000});
 await page.locator('#profileOut table').first().waitFor({timeout:60000});
 await page.locator('#brOut table').waitFor({timeout:60000});
 assert.equal(await page.locator('#qxTheme').inputValue(),q.ind_en,hub+' topic restored');
 assert.equal(await page.locator('#evidence-actions ul.en a').count(),5,hub+' action pathways');
 assert.equal(await page.locator('#qxGroup').inputValue(),group.id,hub+' group restored');
 assert.equal(await page.locator('#qxQuestion').inputValue(),q.id,hub+' question restored');
 assert.equal(await page.locator('#brDept').inputValue(),String(dept.id),hub+' branch department restored');
 assert.equal(await page.locator('#brBranch').inputValue(),String(unit.id),hub+' branch restored');
 assert.equal(new URL(page.url()).searchParams.get('profileOrg'),String(org.id));
 const groupCount=await page.locator('#qxQuestion optgroup').count();
 await page.locator('#gce-global-shell .gce-global-language').click();
 await page.waitForFunction(()=>document.documentElement.lang.startsWith('fr'));
 assert.equal(await page.locator('#qxTheme').inputValue(),q.ind_en,hub+' topic retained in French');
 assert.equal(await page.locator('#qxQuestion optgroup').count(),groupCount,hub+' no duplicated groups');
 assert.equal(await page.locator('#brBranch').inputValue(),String(unit.id));
 assert.equal(await page.locator('[data-hub-download]:enabled').count(),3);
 assert.equal(await page.locator('[data-hub-share]:enabled').count(),3);
 assert.match(await page.locator('[data-hub-download="survey"]').textContent(),/Télécharger/);
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-hub-download="survey"]').click()]);
 assert.match(download.suggestedFilename(),/survey-fr\.csv$/);
 assert.equal(new URL(page.url()).searchParams.get('lang'),'fr');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#brOut table').waitFor({timeout:60000});
 assert.equal(await page.locator('#brBranch').inputValue(),String(unit.id),hub+' branch survives reload');
 assert.equal(await page.locator('#qxTheme').inputValue(),q.ind_en);
 assert.equal(await page.locator('html').getAttribute('lang'),'fr-CA');
 await page.locator('#gce-global-shell .gce-global-language').click();
 await page.waitForFunction(()=>document.documentElement.lang.startsWith('en'));
 assert.equal(await page.locator('#qxQuestion optgroup').count(),groupCount);
 assert.equal(await page.locator('#qxTheme').inputValue(),q.ind_en);
 assert.equal(new URL(page.url()).searchParams.get('lang'),'en');
 console.log('PASS group hub deep links, language, export and reload',width,hub);
 // A failed optional staffing file must not take down the PSES organization profile.
 const optional=hub==='pride-fierte'?'snps-orgs.json':'snps-2025-orgs.json';
 await page.route('**/'+optional,route=>route.abort());
 await page.goto(base+hub+'/?lang=en&profileOrg='+encodeURIComponent(org.id)+'#departments',{waitUntil:'domcontentloaded'});
 await page.locator('#profileOut table').first().waitFor({timeout:60000});
 assert.match(await page.locator('#profileOut').innerText(),/Staffing data could not be loaded/);
 await page.unroute('**/'+optional);
 // Force an older branch response to arrive after the newer selection.
 const d1=branchIndex.depts[0],d2=branchIndex.depts[1];
 await page.route('**/'+hub+'/data/branches/'+d1.id+'.json',async route=>{await new Promise(r=>setTimeout(r,700));await route.continue();});
 await page.goto(base+hub+'/?lang=en#branches',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#brDept').options.length>2);
 await page.locator('input[name="brView"][value="measure"]').check();
 await page.locator('#brDept').selectOption(String(d1.id));
 await page.locator('#brDept').selectOption(String(d2.id));
 await page.locator('#brOut table').waitFor({timeout:60000});
 await page.waitForTimeout(850);
 assert.equal(await page.locator('#brDept').inputValue(),String(d2.id));
 assert.ok((await page.locator('#brOut caption').innerText()).includes(d2.en));
 assert.equal(new URL(page.url()).searchParams.get('brDept'),String(d2.id));
 await page.unroute('**/'+hub+'/data/branches/'+d1.id+'.json');
 console.log('PASS group hub optional data failure and rapid branch switching',width,hub);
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
assert.equal(await page.locator('#evidence-actions').isVisible(),true,'women action section available in French');
assert.equal(await page.locator('#evidence-actions ul.fr a:visible').count(),4);
assert.equal(await page.locator('a.skip[href="#main"],a.gce-global-skip[href="#main"]').count(),1,'one same-target skip link');
await page.goto(base+'communities/black/?lang=fr',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#black-evidence-actions').waitFor({state:'visible'});
assert.equal(await page.locator('#black-evidence-actions a').count(),4);
assert.ok((await page.locator('#black-evidence-actions a[href*="recourse/fr/"]').getAttribute('href')).includes('lang=fr'));
assert.equal(await page.locator('a.skip[href="#content"],a.gce-global-skip[href="#content"]').count(),1);
await page.goto(base+'youth-and-students/?lang=fr',{waitUntil:'domcontentloaded',timeout:90000});
assert.equal(await page.locator('#youth-action-h').textContent(),'Passer des données à l’action');
assert.equal(await page.locator('#youth-action-h + ul a').count(),3);
await page.locator('#lang').click();
await page.goto(base+'youth-and-students/',{waitUntil:'domcontentloaded',timeout:90000});
assert.equal(await page.locator('html').getAttribute('lang'),'en','youth preference survives navigation');
await page.goto(base+'accessibility-inclusion/?lang=fr',{waitUntil:'domcontentloaded',timeout:90000});
assert.equal(await page.locator('#access-action-fr').isVisible(),true);
assert.equal(await page.locator('#access-action-fr + ul a').count(),3);
await page.goto(base+'duty-to-accommodate/?lang=fr',{waitUntil:'domcontentloaded',timeout:90000});
const accommodationLink=page.locator('main a[data-href-fr*="fr-q86"]');
assert.equal(new URL(await accommodationLink.getAttribute('href'),page.url()).hash,'#fr-q86');
assert.equal(new URL(await accommodationLink.getAttribute('href'),page.url()).searchParams.get('lang'),'fr');
await page.locator('#static-accommodation-table summary').click();
assert.match(await page.locator('#static-accommodation-table th').nth(1).textContent(),/mesures d’adaptation/);
assert.equal(await page.locator('#static-accommodation-table [role="region"]').getAttribute('aria-label'),'Tableau statique des mesures d’adaptation par organisme');
await page.locator('#enLang').click();
assert.equal(new URL(await accommodationLink.getAttribute('href'),page.url()).hash,'#en-q86');
console.log('PASS evidence-to-action group pages and localized accommodation links',width);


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
for(const id of ['q72','q86','q87','q88','rep-w','rep-i','rep-d','rep-v']){assert.equal(await page.locator('#en-'+id+' .gce-evidence-next a').count(),1,id+' English action');assert.equal(await page.locator('#fr-'+id+' .gce-evidence-next a').count(),1,id+' French action');}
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
