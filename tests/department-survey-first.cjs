'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const BASE=process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8391/';
const WORKFORCE='../data/restored/16c75ddc-475b-4e62-b883-d5517181c9cf.csv';
const PROFILES={
 'office-of-the-correctional-investigator':{rows:14,group:false},
 'parks-canada':{rows:17,group:true}
};
const MAPS={
 en:{first:'at-a-glance',work:'who-works',experience:'experience',harm:'harassment',accommodation:'accommodation',hiring:'hiring',guide:'data-guide',library:'data-library',gap:'missing',label:'Executive headcounts',caption:'Published executive population by year'},
 fr:{first:'apercu',work:'qui-travaille',experience:'experience-fr',harm:'harcelement',accommodation:'mesures-adaptation',hiring:'embauche',guide:'guide-donnees',library:'bibliotheque',gap:'lacunes',label:'Effectif des cadres',caption:'Population publiée des cadres par année'}
};
const rootFor=(page,lang)=>page.locator('#lang-'+lang);
const articleFor=(page,lang)=>rootFor(page,lang).locator('.page-grid > article');
const inSection=(page,lang,id)=>articleFor(page,lang).locator(':scope > section[aria-labelledby="'+id+'"]');
const extract=async(p,l)=>articleFor(p,l).evaluate(article=>{
 const ws=s=>s.replace(/\s+/g,' ').trim();
 return {
  sections:[...article.querySelectorAll(':scope > section[aria-labelledby]')].map(e=>e.getAttribute('aria-labelledby')),
  tables:[...article.querySelectorAll('table')].map(e=>ws(e.outerHTML)).sort(),
  hrefs:[...article.querySelectorAll('a[href]')].map(e=>e.getAttribute('href')).sort()
 };
});
async function ready(p,url,l,key){
 await p.goto(url,{waitUntil:'load'});
 await rootFor(p,l).locator('.dp-org-search').waitFor({state:'attached',timeout:25000});
 await rootFor(p,l).locator('nav.contents .gce-dept-topic').first().waitFor({state:'attached'});
 await inSection(p,l,key.experience).locator('.dp-bars .dp-bar').first().waitFor({state:'visible',timeout:25000});
 let previous='',same=0;
 for(let n=0;n<28;n++){
  const observed=await extract(p,l),fingerprint=JSON.stringify(observed);
  if(previous===fingerprint){if(++same===4)return observed;}
  else {previous=fingerprint;same=0;}
  await new Promise(resolve=>setTimeout(resolve,220));
 }
 throw Error('Published table and link inventory did not settle for '+url);
}
async function csv(page,scope){
 const button=scope.locator('button.dp-static-export').first();
 await button.waitFor({state:'visible'});
 const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);
 assert.match(file.suggestedFilename(),/\.csv$/i);
 return fs.readFileSync(await file.path());
}
function ordered(list,...ids){
 const positions=ids.map(x=>list.indexOf(x));
 assert.ok(positions.every((v,i)=>v>=0&&(!i||v>positions[i-1])),ids.join(' < ')+' in '+list.join(', '));
}
(async()=>{
 const live=BASE.startsWith('https:');
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const width of [390,1280])for(const [lang,k] of Object.entries(MAPS)){
   const c=await b.newContext({viewport:{width,height:850},ignoreHTTPSErrors:live,acceptDownloads:true});
   const page=await c.newPage();
   const before=process.env.GCE_DEPT_BASELINE_JS?await c.newPage():null;
   if(before)await before.route('**/assets/department-page.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(process.env.GCE_DEPT_BASELINE_JS)}));
   for(const [slug,wanted] of Object.entries(PROFILES)){
    const url=new URL(slug+'/?lang='+lang,BASE).href;
    const [changed,original]=await Promise.all([ready(page,url,lang,k),before&&ready(before,url,lang,k)]);
    const root=rootFor(page,lang),article=articleFor(page,lang);
    assert.equal(await page.locator('main').getAttribute('data-reader-first'),'survey');
    assert.equal(changed.sections[0],k.first);
    ordered(changed.sections,k.first,k.experience,k.harm,k.accommodation,k.work,k.hiring,k.library,k.guide);
    assert.equal(changed.sections.indexOf(k.guide),changed.sections.indexOf(k.library)+1);
    assert.equal(await root.locator('nav.contents').count(),1);
    for(const selector of ['nav.contents a[href^="#"]','.mobile-jump option']){
     const ids=await root.locator(selector).evaluateAll(nodes=>nodes.map(e=>e.value||e.hash.slice(1)));
     ordered(ids,k.first,k.experience,k.harm,k.accommodation,k.work,k.hiring,k.library,k.guide);
     assert.ok(ids.includes(k.gap));
    }
    const selector=article.locator('.dp-selectors');
    assert.equal(await selector.evaluate(e=>e.nextElementSibling?.getAttribute('aria-labelledby')),k.experience);
    const work=inSection(page,lang,k.work),survey=inSection(page,lang,k.experience);
    if(slug==='parks-canada'){
     // The active GC-0419 hold leaves stable anchors and explicit review notices, not tables or downloads.
     const held=root.locator('section[data-source="GC-0419"]');
     assert.equal(await held.count(),6);
     const ids=['t1-representation-by-province','t2-representation-vs-lma','t3-promotions-by-eeog','t4-recruitment-by-eeog','t5-separations-by-eeog','t6-salary-ranges'];
     assert.deepEqual((await held.evaluateAll(nodes=>nodes.map(n=>n.id))).sort(),ids.map(id=>'parks-ee-2024-25-'+id+'-'+lang).sort());
     for(const section of [work,inSection(page,lang,k.hiring)]){
      assert.equal(await section.locator('section[data-source="GC-0419"]').count(),3);
     }
     assert.equal(await held.locator('table,a,button,select').count(),0);
     assert.equal(await held.locator('[role="status"]').count(),6);
     const note=lang==='fr'?'La source demeure suspendue. Aucun résultat ni téléchargement n’est disponible.':'This source remains held. No results or downloads are available.';
     assert.ok((await held.locator('[role="status"]').allTextContents()).every(text=>text.trim()===note));
     assert.ok(await held.first().isVisible());
    }
    assert.equal(await work.locator('h2').textContent(),k.label);
    const workforce=work.locator('table').filter({has:page.getByText(k.caption,{exact:true})});
    assert.equal(await workforce.count(),1,'one original executive headcount table');
    assert.equal(await workforce.locator('caption').textContent(),k.caption);
    assert.equal(await workforce.locator('tbody tr').count(),wanted.rows);
    assert.equal(await workforce.isVisible(),true);
    assert.ok(await work.locator(':scope > p').first().textContent().then(t=>lang==='fr'?t.includes('cadres seulement'):t.includes('headcounts only')));
    const plot=survey.locator('.dp-bars').first();
    assert.ok(await plot.isVisible());
    assert.ok(await plot.evaluate(e=>{const s=getComputedStyle(e),c=s.borderTopColor.match(/\d+/g)?.map(Number);return parseInt(s.borderTopWidth)>0&&c?.[0]>c?.[1]+45;}));
    const gap=inSection(page,lang,k.gap);
    assert.ok(await gap.locator('h2').isVisible());
    const notes=survey.locator('.dp-survey-coverage-note');
    assert.equal(await notes.count(),wanted.group?0:1);
    const chosen=selector.locator('.dp-group').first();
    const choices=await chosen.locator('option').evaluateAll(o=>o.map(x=>x.value));
    if(wanted.group)assert.ok(choices.includes('Racialized'));
    const guide=inSection(page,lang,k.guide);
    assert.equal(await guide.locator('details').getAttribute('open'),null);
    assert.ok(await guide.locator('details .gce-department-first-visit a').count());
    const raw=await page.request.get(new URL(await work.locator('a[href="'+WORKFORCE+'"]').getAttribute('href'),url).href);
    assert.equal(raw.status(),200);
    const rawText=await raw.text();
    assert.ok(rawText.includes('Executives'));
    if(original){
     assert.deepEqual([...changed.sections].sort(),[...original.sections].sort());
     assert.deepEqual(changed.tables,original.tables,'rendered tables and cell values preserved');
     assert.deepEqual(changed.hrefs,original.hrefs,'all original source URLs and deep links preserved');
    }
    const workCSV=await csv(page,work),surveyCSV=await csv(page,survey);
    assert.equal(workCSV.toString().trim().split(/\r?\n/).length,wanted.rows+1);
    {const [notes]=await Promise.all([page.waitForEvent('download'),work.locator('button.dp-static-export').nth(1).click()]),text=fs.readFileSync(await notes.path(),'utf8');
     assert.ok(['Organi','Population','Source'].every(word=>text.includes(word)),'source notes name the organization, population and source');}
    assert.ok(surveyCSV.length>100);
    if(before){
     assert.deepEqual(workCSV,await csv(before,inSection(before,lang,k.work)),'executive table CSV byte-identical');
     assert.deepEqual(surveyCSV,await csv(before,inSection(before,lang,k.experience)),'survey table CSV byte-identical');
    }
    if(wanted.group){
     await chosen.selectOption('Racialized');
     const updated=await csv(page,survey);
     assert.notDeepEqual(updated,surveyCSV,'changing group presents its own survey entries');
     if(before){
      await rootFor(before,lang).locator('.dp-selectors .dp-group').first().selectOption('Racialized');
      assert.deepEqual(updated,await csv(before,inSection(before,lang,k.experience)),'filtered survey CSV byte-identical');
     }
    }
    await page.evaluate(id=>location.hash=id,k.guide);
    await guide.locator('details[open]').waitFor({state:'visible'});
    await page.evaluate(id=>location.hash=id,k.work);
    await page.waitForFunction(id=>location.hash==='#'+id&&!!document.getElementById(id)?.getClientRects().length,k.work);
    console.log('PASS',slug,lang,width,changed.tables.length,changed.hrefs.length,'workforce CSV',workCSV.length,'survey CSV',surveyCSV.length);
   }
   await c.close();
  }
  const guard=await b.newPage();
  await guard.goto(new URL('national-research-council-of-canada/?lang=en',BASE).href,{waitUntil:'load'});
  assert.equal(await guard.locator('main').getAttribute('data-reader-first'),null);
  await guard.locator('section[aria-labelledby="who-works"] caption').filter({hasText:'Representation and labour market availability'}).waitFor({state:'visible'});
  assert.ok(await guard.locator('section[aria-labelledby="who-works"] a[href="../data/nrc-ee-representation-2022-2025.csv"]').count());
  console.log('PASS untouched NRC representation guard');
  // CER publishes the approved whole-workforce tables; its report must retain the standard order.
  // Parks Canada is tested above as executive-only while its whole-workforce source remains held.
  for(const [slug,anchor,caption] of [['canada-energy-regulator','cer','Table 1. Designated Group Totals by Province']]){
   for(const lang of ['en','fr']){
    const k=MAPS[lang];
    await guard.goto(new URL(slug+'/?lang='+lang,BASE).href,{waitUntil:'load'});
    await rootFor(guard,lang).locator('.dp-org-search').waitFor({state:'attached',timeout:25000});
    assert.equal(await guard.locator('main').getAttribute('data-reader-first'),null,slug+' keeps the standard order');
    const block=inSection(guard,lang,k.work).locator('#'+anchor+'-ee-2024-25-who-'+lang);
    assert.equal(await block.count(),1,slug+' '+lang+' report block in the workforce section');
    assert.ok(await block.locator('table').count()>=1);
    if(lang==='en')await block.locator('caption').filter({hasText:caption}).first().waitFor({state:'attached'});
    assert.ok(await block.locator('a[href$="-'+lang+'.csv"][download]').count()>=1);
    console.log('PASS full workforce guard',slug,lang);
   }
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
