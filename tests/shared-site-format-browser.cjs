const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
const pages=['index.html','website-directory/','isc/','dfo/','dnd/','cra/','esdc/','recourse/','duty-to-accommodate/','career-development/','systemic-change/','racism-hazard-prevention/','data-coverage.html','staffing.html'];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;const browser=await chromium.launch({headless:true,...(process.env.GCE_CHROMIUM_EXECUTABLE?{executablePath:process.env.GCE_CHROMIUM_EXECUTABLE}:{})});try{
for(const width of [1280,390]){const ctx=await browser.newContext({viewport:{width,height:900}});const page=await ctx.newPage();for(const route of pages){
await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});const shell=page.locator('#gce-global-shell');await shell.waitFor({state:'visible',timeout:30000});assert.equal(await shell.count(),1,route);if(route==='career-development/')await shell.locator(':scope > .career-aran-band #lang').waitFor({state:'visible',timeout:10000});const links=await shell.locator('nav a').evaluateAll(a=>a.map(x=>new URL(x.href).pathname+new URL(x.href).hash));assert.deepEqual(links,[prefix+'index.html#department-data',prefix+'index.html#equity-groups',prefix+'index.html#equity-data']);assert.equal(await shell.evaluate(e=>e.scrollWidth>e.clientWidth+2),false,'Shared header must reflow: '+route+' '+width);
if(['index.html','isc/','duty-to-accommodate/','racism-hazard-prevention/'].includes(route)){const lang=await page.locator('html').getAttribute('lang');await shell.locator(route==='index.html'?'#gcw-lang':'.gce-global-language').click({timeout:30000});await page.waitForFunction(old=>document.documentElement.lang.slice(0,2)!==old.slice(0,2),lang);await page.waitForFunction(()=>document.querySelector('#gce-global-shell nav a')?.href.includes('lang='+document.documentElement.lang.slice(0,2)));}
const identityBand={'duty-to-accommodate/':'dta','racism-hazard-prevention/':'hazard'}[route];
if(route==='career-development/'){
 const band=shell.locator(':scope > .career-aran-band');
 assert.equal(await band.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(45, 96, 153)','ARAN identity band: '+route);
}else if(identityBand){
 const band=shell.locator(':scope > .'+identityBand+'-identity-line');
 await band.locator('.gce-global-brand').waitFor({state:'visible'});
 assert.equal(await band.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(45, 96, 153)','ARAN identity band: '+route);
}
const reference=await page.evaluate(()=>({stylesheet:[...document.querySelectorAll('link[rel="stylesheet"]')].some(el=>el.href.includes('gc-shared-shell.css?v=20261130-recourse-2')),ink:getComputedStyle(document.querySelector('#gce-global-shell .gce-global-brand')).backgroundColor,aran:document.body.classList.contains('gce-aran-shell'),identity:(el=>el&&getComputedStyle(el).backgroundColor)(document.querySelector('#gce-global-shell .gce-aran-identity'))}));assert.equal(reference.stylesheet,true,'recourse stylesheet missing or stale: '+route);// Pages on the shared ARAN header (assets/aran-shell.js) show ARAN's blue identity line in place of the older brand badge.
if(reference.aran)assert.equal(reference.identity,'rgb(45, 96, 153)','ARAN identity line: '+route);
else assert.equal(reference.ink,route==='index.html'?'rgb(45, 96, 153)':(identityBand||route==='career-development/')?'rgba(0, 0, 0, 0)':'rgb(234, 243, 251)','reference identity treatment: '+route);
if(route==='index.html'){
 const home=page.locator('#gc-dashboard'),menu=page.locator('#gce-home-sidebar'),toggle=page.locator('#gce-home-menu-toggle');
 assert.equal(await home.getAttribute('data-home-view'),'home');
 assert.equal(await page.locator('#department-data').isVisible(),false,'no department filters on landing');
 assert.equal(await page.locator('#equity-groups').isVisible(),false,'no group cards on landing');
 assert.equal(await page.locator('#equity-data').isVisible(),false,'no public tables on landing');
 assert.equal(await page.locator('#gce-supporting-tools').isVisible(),false,'no help panels on landing');
 // ARAN header (assets/aran-shell.js): the three-area navigation row shows on computers and sits behind the phone menu; the homepage keeps its own phone Menu, so the header's Menu is hidden there.
 if(width===390){assert.equal(await shell.locator('nav').isVisible(),false,'no duplicate primary menu on phones');assert.equal(await shell.locator('.gce-aran-menu').isVisible(),false,'one Menu button on phones');}else assert.equal(await shell.locator('.gce-aran-nav-row nav').isVisible(),true,'ARAN navigation row');
 const hero=await page.locator('#gc-dashboard .gce-intro h1').evaluate(el=>getComputedStyle(el).fontFamily);
 assert.match(hero,/system-ui/,'shared typography');
 if(width===390){assert.equal(await menu.isVisible(),false,'mobile menu closed initially');assert.equal(await toggle.isVisible(),true,'mobile navigation available');await toggle.click();assert.equal(await menu.isVisible(),true);await page.keyboard.press('Escape');assert.equal(await menu.isVisible(),false);}else{assert.equal(await menu.isVisible(),false,'homepage exception: no desktop sidebar');assert.equal(await toggle.isVisible(),false);assert.ok(await page.evaluate(()=>Math.abs(document.querySelector('.gce-home-content').getBoundingClientRect().width-document.querySelector('.gce-home-layout').getBoundingClientRect().width)<2),'homepage uses full layout width');}
 assert.equal(await menu.locator('#gce-home-back').getAttribute('aria-current'),'page');
 const launch=page.locator('#gce-home-launch');
 assert.equal(await launch.locator('.gce-launch-entry:visible').count(),3,'Three primary entries by default');
 assert.equal(await launch.locator('.gce-launch-tools:visible').count(),1,'Tools and resources available by default');
 const cards=page.locator('#gce-home-hub .gce-hub-card');assert.equal(await cards.count(),4);
 assert.equal(await page.locator('#gce-home-hub .gce-hub-card:visible').count(),0,'Legacy directory not duplicated on landing');
 const legacy=page.locator('#gce-legacy-home-links');
 if(!await legacy.evaluate(d=>d.open))await legacy.locator(':scope > summary').click();
 let visibleDescriptions=0;
 for(const card of await cards.all()){
  await card.locator('..').locator(':scope > summary').click();
  visibleDescriptions+=await card.locator('.gce-hub-description:visible').count();
  assert.ok(await card.isVisible());
  assert.equal(await card.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
  assert.equal(await card.evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(185, 202, 216)','ARAN card line');
  assert.equal(await card.locator('.gce-hub-card-heading').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(234, 243, 251)');
  assert.equal(await card.locator('svg[aria-hidden=true]').count(),1);
 }
 assert.equal(await page.locator('.gce-home-headline').evaluate(e=>getComputedStyle(e).backgroundImage),'none','open ARAN hero, no boxed band');
 assert.match(await page.locator('#gc-dashboard .gce-home-content>.gce-intro').evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient\(120deg/,'ARAN hero gradient');
 assert.equal(await page.locator('#gc-dashboard .gce-home-content>.gce-intro').evaluate(e=>getComputedStyle(e).borderTopWidth),'0px','hero is not boxed');
 assert.equal(visibleDescriptions,4);
 assert.equal(await page.locator('#gce-home-hub').evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(185, 202, 216)','ARAN divider between title panel and three cards');
 assert.equal(await page.locator('#gce-home-hub').evaluate(e=>parseFloat(getComputedStyle(e).borderTopWidth)),1,'visible divider');
 await shell.locator('.gce-aran-utility-button').click();await page.locator('#gce-display-theme').waitFor({state:'visible'});await page.locator('#gce-display-size').waitFor({state:'visible'});await page.keyboard.press('Escape');await page.locator('#gce-display-theme').waitFor({state:'hidden'});
 await cards.first().locator('..').locator(':scope > summary').click();
 await cards.first().click();await page.locator('#org-picker').waitFor({state:'visible'});
 assert.equal(await home.getAttribute('data-home-view'),'departments');assert.equal(await page.locator('#equity-data').isVisible(),false);
 if(width===390){assert.equal(await menu.isVisible(),false);await toggle.click();assert.equal(await menu.isVisible(),true);assert.ok(await menu.evaluate(e=>Math.abs(e.getBoundingClientRect().left)<2));}
 else{assert.equal(await menu.isVisible(),true);assert.equal(await menu.evaluate(e=>getComputedStyle(e).position),'sticky');assert.ok(await page.evaluate(()=>document.getElementById('gce-home-sidebar').getBoundingClientRect().right<document.querySelector('.gce-home-content').getBoundingClientRect().left));}
 await menu.locator('a[href="#equity-groups"]').click();assert.equal(await page.locator('#equity-groups').isVisible(),true);assert.equal(await page.locator('#department-data').isVisible(),false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+3),false);
}
if(route==='career-development/'){
 const checkContents=async()=>{
  assert.equal(await page.locator('.career-aran-contents:visible, .desktop-toc:visible, .gce-section-menu:visible, .gce-legacy-mobile-menu:visible').count(),1);
  assert.equal(await page.locator('.career-aran-contents').isVisible(),width<=850);
  assert.equal(await page.locator('.desktop-toc').isVisible(),width>850);
  assert.equal(await shell.locator('.gce-global-ai-guide:visible').count(),1);
  assert.equal(await shell.locator('.gce-global-language:visible').count(),0);
  assert.equal(await shell.locator('#lang:visible').count(),1);
 };
 await page.goto(base+route+'?lang=en#plan',{waitUntil:'domcontentloaded'});
 const native=shell.locator('.career-aran-band #lang');
 await native.waitFor({state:'visible'});
 await checkContents();
 await native.press('Enter');
 await page.waitForFunction(()=>document.documentElement.lang==='fr'&&document.activeElement?.id==='lang');
 assert.equal(new URL(page.url()).hash,'#plan');
 await checkContents();
 const access=shell.locator('.career-aran-access > summary');
 await access.press('Enter');
 for(const [id,cls] of [['text-size','large-text'],['contrast','high-contrast']]){
  const button=shell.locator('.career-aran-access #'+id);
  assert.ok(await button.isVisible());
  const initial=(await button.getAttribute('aria-pressed'))==='true';
  await button.press('Space');
  assert.equal(await button.getAttribute('aria-pressed'),String(!initial));
  assert.equal(await page.locator('html').evaluate((e,c)=>e.classList.contains(c),cls),!initial);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+3),false);
  await button.press('Space');
  assert.equal(await button.getAttribute('aria-pressed'),String(initial));
 }
 await access.press('Enter');
 assert.equal(await shell.locator('#contrast').isVisible(),false);
 if(width<=850){
  await page.locator('.career-aran-contents > summary').press('Enter');
  const picker=page.locator('#section-jump');
  if(await picker.inputValue()==='applications')await picker.selectOption('pathways');
  await picker.selectOption('applications');
  await page.waitForFunction(()=>document.activeElement?.id==='applications');
 }
}
console.log('PASS shared header',width,route);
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
assert.equal(await page.locator('.gce-barrier-filter-menu>details').evaluate(e=>e.open),true,'comparison filters are visible without an extra tap');
await page.locator('.gce-barrier-filter-menu #barrier-measure').waitFor({state:'visible'});
assert.equal(await page.locator('.gce-section-menu').count(),1,'barrier comparison has one section sidebar');
assert.equal(await page.locator('.gce-barrier-filter-menu #barrier-organization').count(),1,'original organization filter stays available');
assert.equal(await page.locator('#barrier-measure').inputValue(),'q72');
assert.equal(await page.locator('#en-q72').isVisible(),true);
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
assert.equal(await page.locator('#barrier-measure').inputValue(),'q72');
assert.equal(await page.locator('#en-q72').isVisible(),true);
assert.equal(await page.locator('#en-q86').isVisible(),false);
await page.locator('#barrier-measure').selectOption('all');
assert.equal(await page.locator('#en-q86 tbody tr:visible').count(),total);
await page.goto(base+'barrier-comparisons/?lang=fr#fr-q87',{waitUntil:'domcontentloaded',timeout:90000});
assert.equal(await page.locator('#barrier-measure').inputValue(),'q87');
assert.equal(await page.locator('#fr-q87').isVisible(),true);
assert.equal(await page.locator('#fr-q72').isVisible(),false);
console.log('PASS barrier measure and organization filters',width);
await page.goto(base+'duty-to-accommodate/?lang=en',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('.gce-section-menu').waitFor({state:'visible'});
const jump=page.locator('nav.jump');
const jumpTargets=await jump.locator('a[href^="#"]').evaluateAll(links=>links.map(a=>a.hash));
assert.ok(jumpTargets.length>=6);
assert.equal(await jump.isVisible(),false,'redundant accommodation jump list hidden only after all links are available');
for(const hash of jumpTargets)assert.equal(await page.locator('.gce-section-menu a[href="'+hash+'"]').count(),1,'preserve '+hash);
await page.locator('#gce-global-shell .gce-global-language').click();
await page.waitForFunction(()=>document.documentElement.lang==='fr');
for(const hash of jumpTargets)assert.equal(await page.locator('.gce-section-menu a[href="'+hash+'"]').count(),1,'French navigation retains '+hash);
console.log('PASS consolidated accommodation section navigation',width);
// Held network tracker: the stable route displays only neutral guidance, never the held evidence.
const heldTrackerRequests=[];const heldTrackerListener=r=>heldTrackerRequests.push({type:r.resourceType(),url:r.url()});page.on('request',heldTrackerListener);
await page.goto(base+'equity-history/employee-networks/support-tracker/?lang=fr#funded-networks',{waitUntil:'load',timeout:90000});
await page.locator('[data-gce-held-network-tracker="1"]').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),'fr');
assert.match(await page.locator('#tracker-status').innerText(),/Données en cours d’examen/);assert.equal(await page.locator('.org,main table,#trk-search,#trk-filter select,input[type=search]').count(),0);
assert.equal(await page.locator('.legacy-anchor').count(),106);assert.equal(new URL(page.url()).hash,'#funded-networks');assert.equal(await page.evaluate(()=>document.activeElement?.id),'tracker-status');
assert.equal(await page.locator('header nav a').count(),3);assert.equal(await page.locator('header').evaluate(e=>e.scrollWidth>e.clientWidth+2),false);
await page.locator('button[data-theme-option="contrast"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'contrast');await page.locator('button[data-text-option="larger"]').click();assert.equal(await page.locator('html').getAttribute('data-text'),'larger');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'Neutral page must reflow');
await page.locator('a[hreflang="en"]').click();await page.waitForURL(u=>u.searchParams.get('lang')==='en');assert.equal(new URL(page.url()).hash,'#funded-networks');assert.match(await page.locator('#tracker-status').innerText(),/Evidence under review/);assert.equal(await page.locator('.org,main table,main input,main select').count(),0);
page.off('request',heldTrackerListener);assert.ok(heldTrackerRequests.every(r=>r.type==='document'||new URL(r.url).pathname.endsWith('/favicon.ico')),'Held page must not fetch data or scripts');
console.log('PASS bilingual neutral tracker, zero held results, old bookmark and accessible controls',width);
// Indigenous analytical sections support direct links and keyboard navigation.
await page.goto(base+'communities/indigenous/#view-experience',{waitUntil:'domcontentloaded',timeout:90000});
await page.locator('#view-experience').waitFor({state:'visible'});
assert.equal(await page.locator('#tab-experience').getAttribute('aria-current'),'location');
assert.equal(await page.locator('#view-intro').isVisible(),true);assert.equal(await page.locator('#view-representation').isVisible(),true);
const indigenousMenu=page.locator('.gce-native-section-menu>details');
if(!await page.locator('#tab-representation').isVisible())await indigenousMenu.locator('summary').click();
await page.locator('#tab-representation').click();
assert.equal(new URL(page.url()).hash,'#view-representation');
assert.equal(await page.locator('#tab-representation').getAttribute('aria-current'),'location');
assert.equal(await page.locator('#tab-experience').getAttribute('aria-current'),null);
assert.equal(await page.locator('#view-experience').isVisible(),true);assert.equal(await page.locator('#view-representation').isVisible(),true);
await page.goBack();await page.locator('#view-experience').waitFor({state:'visible'});
assert.equal(await page.locator('#tab-experience').getAttribute('aria-current'),'location');
console.log('PASS Indigenous direct links and continuous evidence',width);
// Organization and employee group selections carry from one tool to the next.
await page.goto(base+'where-data-agree.html?lang=en&group=black&org=Fisheries%20and%20Oceans%20Canada',{waitUntil:'domcontentloaded',timeout:90000});
// On phones the ARAN header keeps the site navigation behind its Menu button, as a reader would open it.
const aranMenu=page.locator('#gce-global-shell .gce-aran-menu-toggle');if(await aranMenu.isVisible())await aranMenu.click();
await page.locator('#gce-global-shell nav a').first().click();
// The home page receives both values, then opens the dedicated department page with the group kept.
await page.waitForURL(u=>/\/dfo\/$/.test(new URL(u).pathname),{timeout:120000});
assert.equal(new URL(page.url()).searchParams.get('group'),'b','employee group carried to the department page');
console.log('PASS selections carried',width);
// An explicit public-service-wide navigation choice must not inherit the selected employer.
await page.goto(base+'where-data-agree.html?lang=en&group=black&org=Fisheries%20and%20Oceans%20Canada',{waitUntil:'domcontentloaded',timeout:90000});
if(await page.locator('#gce-global-shell .gce-aran-menu-toggle').isVisible())await page.locator('#gce-global-shell .gce-aran-menu-toggle').click();
await page.locator('#gce-global-shell nav a').nth(2).click();
await page.waitForURL(u=>new URL(u).pathname===prefix+'index.html'&&new URL(u).hash==='#equity-data',{timeout:30000});
assert.equal(new URL(page.url()).searchParams.has('org'),false,'public view must not carry a department');
assert.equal(new URL(page.url()).searchParams.has('dept'),false,'public view must not carry a department alias');
console.log('PASS public-service navigation clears employer',width);
// Regression: every generated outline follows actual language changes, including
// the branch survey page where the menu was reported to stay in French.
for(const route of ['explorer.html','organizations.html','staffing.html','barrier-finder.html','sources.html','call-to-action.html','branch-equity.html']){
 await page.goto(base+route+'?lang=en',{waitUntil:'domcontentloaded',timeout:90000});
 const menu=page.locator('.gce-section-menu:not(.gce-native-section-menu) nav');
 await menu.locator('a[href^="#"]').first().waitFor({state:'attached',timeout:30000});
 const snapshot=()=>page.evaluate(()=>{
  const nav=document.querySelector('.gce-section-menu:not(.gce-native-section-menu) nav');
  return Object.fromEntries([...nav.querySelectorAll('a[href^="#"]')].map(a=>[a.hash,a.textContent.trim()]));
 });
 for(const next of ['fr','en']){
  const prior=await snapshot();
  // Keep the page changing after the switch, as busy tables and charts do.
  // A refresh that waits for the page to go quiet would never arrive.
  await page.evaluate(()=>{const main=document.querySelector('main');window.__gceBusy=setInterval(()=>{const c=document.createComment('busy');main.append(c);setTimeout(()=>c.remove(),20);},40);});
  await page.locator('#gce-global-shell .gce-global-language').click({timeout:30000});
  await page.waitForFunction(({next,prior})=>{
   if(!document.documentElement.lang.toLowerCase().startsWith(next))return false;
   const nav=document.querySelector('.gce-section-menu:not(.gce-native-section-menu) nav');
   if(!nav)return false;
   const tidy=s=>s.replace(/\s+/g,' ').trim();
   const pairs=[...nav.querySelectorAll('a[href^="#"]')].map(a=>{
    let target;try{target=document.getElementById(decodeURIComponent(a.hash.slice(1)))}catch{return null;}
    const h=target?.matches('h1,h2,h3')?target:target?.querySelector('h2,h3');
    return h?{hash:a.hash,label:tidy(a.textContent),heading:tidy(h.innerText||h.textContent||'')}:null;
   }).filter(x=>x&&x.heading);
   return pairs.length>0&&pairs.some(x=>prior[x.hash]&&prior[x.hash]!==x.label)&&pairs.every(x=>x.label===x.heading);
  },{next,prior},{timeout:30000});
  await page.evaluate(()=>clearInterval(window.__gceBusy));
 }
 if(route==='sources.html'){
  // The locale event must refresh the generated outline before returning,
  // rather than wait for the ordinary 250ms data-render timer.
  const sync=await page.evaluate(()=>{
   const nav=document.querySelector('.gce-section-menu:not(.gce-native-section-menu) nav');
   const pairs=[...nav.querySelectorAll('a[href^="#"]')].map(a=>{
    const target=document.getElementById(decodeURIComponent(a.hash.slice(1)));
    return {a,h:target?.matches('h2,h3')?target:target?.querySelector('h2,h3')};
   });
   const pair=pairs.find(x=>x.h?.id==='source-navigation-title')||pairs.find(x=>x.h);
   if(!pair)return false;
   const probe='GC Equity locale refresh test';
   pair.h.textContent=probe;
   document.dispatchEvent(new Event('langchange'));
   return [...nav.querySelectorAll('a[href^="#"]')].some(a=>a.hash===pair.a.hash&&a.textContent===probe);
  });
  assert.equal(sync,true,'Generated outline refresh must be synchronous for langchange');
 }
 console.log('PASS bilingual generated outline',route,width);
}
await ctx.close()}
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
