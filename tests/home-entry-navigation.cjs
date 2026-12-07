const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const langs={
  en:{cards:['Departments and agencies','Equity groups','Equity across the public service'],sections:['Browse topics for departments and agencies','Browse topics for equity groups'],moreTopics:'More topics',publicTopics:['Explore published data','Compare evidence','Find workplace rights and support','Understand equity history'],assistant:'Site Assistant',accommodation:'Duty to Accommodate'},
  fr:{cards:['Ministères et organismes','Groupes visés par l’équité','Équité dans l’ensemble de la fonction publique'],sections:['Parcourir les sujets pour les ministères et organismes','Parcourir les sujets pour les groupes visés par l’équité'],moreTopics:'Autres sujets',publicTopics:['Explorer les données publiées','Comparer les données','Connaître ses droits et trouver du soutien','Comprendre l’histoire de l’équité'],assistant:'Assistant du site',accommodation:'Obligation d’adaptation'}
};
const base=process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8371/';
async function verifyPublicDataEntry(page,lang){
  await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(({lang,first})=>document.documentElement.lang.startsWith(lang)&&document.querySelector('#gce-home-hub .gce-hub-card h2')?.textContent===first,{lang,first:langs[lang].cards[0]});
  const publicCard=page.locator('.gce-hub-public .gce-hub-card');
  await publicCard.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(url=>url.hash==='#equity-data');
  const explore=page.locator('.gce-public-task-grid a').filter({has:page.locator('strong').filter({hasText:lang==='fr'?/^Explorer un jeu de données$/:/^Explore a dataset$/})});
  assert.equal(await explore.count(),1);
  assert.equal(await explore.getAttribute('href'),'#public-data-filter-heading','Explore a dataset must start at the filters, not below them');
  await explore.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(url=>url.hash==='#public-data-filter-heading');
  await page.waitForFunction(()=>['public-data-filter-heading','public-group-picker','public-topic-picker'].every(id=>{
    const r=document.getElementById(id).getBoundingClientRect();
    return r.height>0&&r.top>=0&&r.bottom<=window.innerHeight;
  }));
  assert.equal(await page.locator('#gce-public-tables').evaluate(x=>x.open),true);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'public-group-picker');

  // Existing bookmarks must still open the detailed data tables directly.
  await page.goto('about:blank');
  await page.goto(new URL('?lang='+lang+'#gce-public-tables',base).href,{waitUntil:'domcontentloaded'});
  await page.locator('#gce-public-tables>summary').waitFor({state:'visible'});
  assert.deepEqual(await page.evaluate(()=>[location.hash,document.getElementById('gc-dashboard').dataset.homeView,document.getElementById('gce-public-tables').open]),['#gce-public-tables','public',true]);
  console.log('Public data filters, keyboard entry and legacy tables link passed:',lang,page.viewportSize().width);
}
async function verify(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  try {
    await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(({lang,first})=>document.documentElement.lang.startsWith(lang)&&document.querySelector('#gce-home-hub .gce-hub-card h2')?.textContent===first,{lang,first:langs[lang].cards[0]});
    const cards=page.locator('#gce-home-hub .gce-hub-card');
    assert.deepEqual(await cards.locator('h2').allTextContents(),langs[lang].cards);
    assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(x=>new URL(x.href).hash)),['#department-data','#equity-groups','#equity-data']);
    for(const [i,name] of ['departments','groups'].entries()){
      const summary=page.locator('.gce-hub-'+name+' .gce-hub-links>summary');
      await summary.waitFor();
      await page.waitForFunction(({name,label})=>document.querySelector('.gce-hub-'+name+' .gce-hub-links>summary')?.getAttribute('aria-label')===label,{name,label:langs[lang].sections[i]});
    }
    const publicCard=page.locator('.gce-hub-public');
    const publicTopics=publicCard.getByRole('group',{name:langs[lang].moreTopics,exact:true});
    assert.equal(await publicTopics.count(),1,'the third card should have one named topic group, without an outer disclosure');
    assert.equal(await publicTopics.evaluate(x=>x.tagName==='DIV'&&x.getAttribute('aria-labelledby')==='gce-public-topic-list-title'),true);
    const topics=publicTopics.locator(':scope>details.gce-public-topic');
    const summaries=topics.locator(':scope>summary');
    assert.deepEqual(await summaries.allTextContents(),langs[lang].publicTopics);
    assert.equal(await summaries.count(),4);
    const hrefs=await publicCard.locator('a[href]').evaluateAll(links=>links.map(link=>{
      const url=new URL(link.href);
      const relative=url.pathname.slice(new URL('.',location.href).pathname.length);
      const topic=url.searchParams.get('topic');
      return relative+(topic?'?topic='+topic:'')+url.hash;
    }));
    assert.deepEqual(hrefs,[
      '#equity-data','barrier-comparisons/','duty-to-accommodate/','recourse/','equity-history/',
      '?topic=workforce#equity-data','?topic=experience#equity-data','?topic=staffing#equity-data',
      '?topic=pay#equity-data','?topic=commitments#equity-data','where-data-agree.html','sources.html',
      'accessibility-inclusion/','racism-hazard-prevention/','career-development/',
      'youth-and-students/','systemic-change/','equity-history/employee-networks/'
    ]);
    for(const [i,count] of [5,2,5,1].entries()){
      const topic=topics.nth(i), summary=summaries.nth(i), links=topic.locator('li>a');
      assert.equal(await summary.isVisible(),true,'visibility must not depend on opening an outer disclosure');
      assert.equal(await links.count(),count);
      assert.equal(await links.first().isVisible(),false);
      await summary.focus();
      assert.equal(await summary.evaluate(x=>document.activeElement===x),true);
      await page.keyboard.press('Enter');
      await links.first().waitFor({state:'visible'});
      assert.equal(await publicTopics.locator('details[open]').count(),1);
      await page.keyboard.press('Space');
      await links.first().waitFor({state:'hidden'});
    }
    const accommodation=page.locator('.gce-hub-public a').filter({hasText:langs[lang].accommodation});
    assert.equal(await accommodation.count(),1);
    assert.equal(await accommodation.evaluate(x=>new URL(x.href).pathname.endsWith('/duty-to-accommodate/')),true);
    assert.equal(await accommodation.isVisible(),true);
    assert.equal(await page.locator('.gce-public-start a').evaluateAll(xs=>xs.filter(x=>new URL(x.href).pathname.endsWith('/recourse/')).length),1);
    const assistant=page.locator('#gce-home-ai-guide');
    assert.equal((await assistant.textContent()).trim(),langs[lang].assistant);
    await assistant.click();
    await page.locator('#gce-topic-heading').waitFor();
    assert.equal(await page.locator('#gce-supporting-tools').evaluate(x=>x.open),true);
    console.log('Homepage choices, accommodation and Site Assistant passed:',lang,width);

    await verifyPublicDataEntry(page,lang);

    // Check the A–Z link inside the opened Departments panel, not its shortcut on the home card.
    await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(({lang,first})=>document.documentElement.lang===lang&&document.querySelector('#gce-home-hub .gce-hub-card h2')?.textContent===first,{lang,first:langs[lang].cards[0]});
    await cards.first().click();
    const directory=page.locator('#department-data a[href*="organizations.html"][href$="#static-org-directory"]');
    assert.equal(await directory.count(),1);
    await directory.click();
    await page.waitForURL(url=>url.pathname.endsWith('/organizations.html')&&url.searchParams.get('lang')===lang&&url.hash==='#static-org-directory');
    await page.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    await page.goBack({waitUntil:'domcontentloaded'});
    await directory.waitFor({state:'visible'});
    assert.deepEqual(await page.evaluate(()=>[document.documentElement.lang,location.hash,document.getElementById('gc-dashboard').dataset.homeView]),[lang,'#department-data','departments']);
    console.log('Departments panel directory locale, anchor and Back passed:',lang,width);
  } finally {await page.close();}
}

async function verifyNoJavaScript(browser){
  const page=await browser.newPage({javaScriptEnabled:false});
  try {
    await page.goto(new URL('?lang=fr',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#department-data a[href*="organizations.html"][href$="#static-org-directory"]').getAttribute('href'),'organizations.html#static-org-directory');
    console.log('Departments panel directory keeps the original link with JavaScript off');
  } finally {await page.close();}
}
(async()=>{
  const b=await chromium.launch();
  try {for(const lang of Object.keys(langs))for(const width of [390,1280])await verify(b,lang,width);await verifyNoJavaScript(b);}
  finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
