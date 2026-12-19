const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const BASE=process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8381/';
const profiles=['health-canada','canadian-heritage','canada-school-of-public-service','canada-border-services-agency','environment-and-climate-change-canada','transport-canada','atlantic-canada-opportunities-agency','canada-economic-development-for-quebec-regions','federal-economic-development-agency-for-southern-ontario','accessibility-standards-canada','administrative-tribunals-support-service-of-canada','agriculture-and-agri-food-canada','courts-administration-service','department-of-finance-canada','department-of-justice-canada'];
const maps={
 en:{work:'who-works',guide:'data-guide',library:'data-library',survey:'experience'},
 fr:{work:'qui-travaille',guide:'guide-donnees',library:'bibliotheque',survey:'experience-fr'}
};
async function snapshot(page,lang){
 return page.evaluate(l=>{
  const root=document.getElementById('lang-'+l),article=root.querySelector('article');
  const section=document.querySelector('#lang-'+l+' .page-grid > article');
  const ids=[...section.children].map(e=>e.getAttribute('aria-labelledby')).filter(Boolean);
  const tables=[...article.querySelectorAll('table')].filter(e=>!e.closest('[data-finance-survey-reader]')).map(e=>{
   // This flag is attached asynchronously by the shared table enhancer.
   // Compare all authored table markup, but not the enhancer's transient marker.
   const copy=e.cloneNode(true);copy.removeAttribute('data-gce-local');
   return copy.outerHTML.replace(/\s+/g,' ');
  }).sort();
  const hrefs=[...article.querySelectorAll('a[href]')].filter(e=>!e.closest('[data-finance-survey-reader]')).map(e=>e.getAttribute('href')).sort();
  return {ids,tables,hrefs};
 },lang);
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(BASE.startsWith('https:')&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
try{
 for(const width of [390,1280]) for(const lang of ['en','fr']){
  const context=await browser.newContext({viewport:{width,height:850},ignoreHTTPSErrors:true});
  const page=await context.newPage();
  const original=process.env.GCE_DEPT_BASELINE_JS?await context.newPage():null;
  if(original)await original.route('**/assets/department-page.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(process.env.GCE_DEPT_BASELINE_JS)}));
  for(const profile of profiles){
   const path=profile+'/?lang='+lang, key=maps[lang],href=new URL(path,BASE).href;
   for(const p of [page,original].filter(Boolean)){
    await p.goto(href,{waitUntil:'domcontentloaded'});
    await p.locator('#lang-'+lang+' .dp-org-search').waitFor({state:'attached',timeout:20000});
    await p.locator('#lang-'+lang+' nav.contents .gce-dept-topic').first().waitFor({state:'attached'});
   }
   for(const p of [page,original].filter(Boolean)){
    await p.locator('#lang-'+lang+' section[aria-labelledby="'+key.survey+'"] .dp-bars .dp-bar').first().waitFor({state:'attached',timeout:30000});
    await p.waitForLoadState('load');
   }
   const root=page.locator('#lang-'+lang),article=root.locator('article');
   const target=article.locator('#'+key.work).locator('..');
   const guide=article.locator('section[aria-labelledby="'+key.guide+'"]');
   const layout=await snapshot(page,lang);
   assert.equal(await page.locator('main').getAttribute('data-reader-first'),'pilot');
   assert.ok(layout.ids.indexOf(key.work)<layout.ids.indexOf(key.guide));
   assert.equal(layout.ids.indexOf(key.library)+1,layout.ids.indexOf(key.guide));
   assert.equal(await root.locator('nav.contents').count(),1);
   for(const menu of ['nav.contents a[href^="#"]','.mobile-jump option']){
    const ids=await root.locator(menu).evaluateAll(es=>es.map(e=>e.value||e.hash.slice(1)));
    assert.ok(ids.includes(key.work)&&ids.includes(key.guide)&&ids.includes(key.library));
    assert.ok(ids.indexOf(key.work)<ids.indexOf(key.guide)&&ids.indexOf(key.library)<ids.indexOf(key.guide));
   }
   const selectors=article.locator('.dp-selectors');
   assert.equal(await selectors.evaluate(e=>e.nextElementSibling?.getAttribute('aria-labelledby')),key.survey);
   const readerPrefix=profile==='canadian-heritage'?'pch':profile==='canada-border-services-agency'?'cbsa':profile==='transport-canada'?'transport':profile==='department-of-justice-canada'?'justice':profile==='environment-and-climate-change-canada'?'eccc':null;
   if(readerPrefix){
    const reader=article.locator('[data-'+readerPrefix+'-reader]');
    assert.equal(await reader.count(),1);
    const active=reader.locator('[data-'+readerPrefix+'-result] > table');
    await active.waitFor({state:'visible'});
    assert.equal(await active.count(),1);
    const archive=article.locator('[data-'+readerPrefix+'-master]');
    assert.equal(await archive.getAttribute('aria-expanded'),'false');
    assert.equal(await target.locator('table').first().isVisible(),false);
    await archive.focus();
    await archive.press('Enter');
    assert.equal(await archive.getAttribute('aria-expanded'),'true');
    await target.locator('table').first().waitFor({state:'visible'});
   }
   assert.ok(await target.locator('table').first().isVisible());
   const exp=article.locator('section[aria-labelledby="'+key.survey+'"] .dp-bars').first();
   const surveyReader=article.locator('[data-finance-survey-reader]');
   if(await surveyReader.count()){
    assert.equal(profile,'department-of-finance-canada');
    const result=surveyReader.locator('table');
    await result.waitFor({state:'visible'});
    assert.equal(await result.count(),1);
    assert.equal(await article.locator('.dp-survey table:visible,.dp-trend table:visible,.dp-group-trends table:visible').count(),0);
    const ref=exp.locator('xpath=ancestor::details[1]');
    assert.equal(await ref.getAttribute('open'),null);
    const summary=ref.locator(':scope > summary');
    await summary.focus();
    await summary.press('Enter');
    await exp.waitFor({state:'visible'});
    await summary.press('Enter');
    await exp.waitFor({state:'hidden'});
    const picks=surveyReader.locator('select');
    await picks.nth(1).selectOption('Q72');
    await picks.nth(2).selectOption('Woman');
    const [download]=await Promise.all([page.waitForEvent('download'),surveyReader.locator('button').click()]);
    assert.equal(download.suggestedFilename(),'finance-pses-2024-'+lang+'.csv');
    const csv=fs.readFileSync(await download.path(),'utf8');
    const missing=lang==='fr'?'Non publié ou non comparable':'Not published or not comparable';
    assert.equal(csv.trim().split(/\r?\n/).length,2);
    assert.ok(csv.includes('"'+missing+'","'+missing+'","Q72",'));
    assert.match(csv,/EEINFODV\.csv/);
    assert.doesNotMatch(csv,/"(?:0%|0 %|275)"/);
    await picks.nth(1).selectOption('Q12');
    await picks.nth(2).selectOption('all');
    await summary.press('Enter');
    await exp.waitFor({state:'visible'});
   }
   assert.ok(await exp.isVisible());
   const border=await exp.evaluate(e=>{const s=getComputedStyle(e),c=s.borderTopColor.match(/\d+/g)?.map(Number);return parseInt(s.borderTopWidth)>0&&c?.[0]>c?.[1]+45;});
   assert.ok(border,'existing red chart divider retained');
   assert.equal(await guide.locator('details').getAttribute('open'),null);
   assert.ok(await guide.locator('details .gce-department-first-visit a').count()>0);
   if(original){
    const before=await snapshot(original,lang);
    assert.deepEqual([...layout.ids].sort(),[...before.ids].sort());
    assert.deepEqual(layout.tables,before.tables,'rendered table markup preserved');
    assert.deepEqual(layout.hrefs,before.hrefs,'rendered source URLs preserved');
   }
   await page.evaluate(id=>location.hash=id,key.guide);
   await guide.locator('details[open]').waitFor({state:'visible'});
   const button=target.locator('button.dp-static-export').first();
   if(await button.count()){
    const [csv]=await Promise.all([page.waitForEvent('download'),button.click()]);
    assert.match(csv.suggestedFilename(),/\.csv$/);
    assert.ok(fs.statSync(await csv.path()).size>30);
   }
   console.log('PASS',profile,lang,width,layout.tables.length,layout.hrefs.length);
  }
  await context.close();
 }
 // Unselected / bespoke profiles are not silently pulled into the pilot.
 const p=await browser.newPage();
 for(const slug of ['shared-services-canada','canadian-nuclear-safety-commission']){
  await p.goto(new URL(slug+'/',BASE).href);
  await p.locator('#lang-en .gce-department-first-visit').waitFor({state:'attached'});
  assert.notEqual(await p.locator('main').getAttribute('data-reader-first'),'pilot');
  assert.equal(await p.locator('.gce-department-topic-finder').count(),0);
  console.log('PASS untouched',slug);
 }
 await p.close();
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
