const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const langs={
  en:{cards:['Departments and agencies','Equity groups','Equity across the federal public service'],sections:['Browse topics for departments and agencies','Browse topics for equity groups'],assistant:'Site Assistant',accommodation:'Duty to Accommodate'},
  fr:{cards:['Ministères et organismes','Groupes visés par l’équité','Équité dans l’ensemble de la fonction publique fédérale'],sections:['Parcourir les sujets pour les ministères et organismes','Parcourir les sujets pour les groupes visés par l’équité'],assistant:'Assistant du site',accommodation:'Obligation d’adaptation'}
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
    const lanes=publicCard.locator('.gce-public-lane');
    const expected=[{
      heading:['Compare workforce, hiring and survey data','Comparer les données sur l’effectif, l’embauche et les sondages'],
      parent:'#barrier-start',
      links:['barrier-comparisons/','public-service-employee-survey/','?topic=workforce#equity-data','staffing.html','?topic=pay#equity-data','where-data-agree.html','sources.html']
    },{
      heading:['Workplace resources: racism prevention, accommodation and recourse','Ressources en milieu de travail : prévention du racisme, adaptation et recours'],
      parent:'#guided-start',
      links:[lang==='fr'?'racism-hazard-prevention/index-fr.html':'racism-hazard-prevention/','duty-to-accommodate/',lang==='fr'?'recourse/fr/':'recourse/','accessibility-inclusion/',lang==='fr'?'career-development/index-fr.html':'career-development/','youth-and-students/']
    },{
      heading:['Equity history, commitments and progress','Histoire de l’équité, engagements et progrès'],
      parent:'#public-accountability',
      links:['equity-history/','equity-history/employee-networks/','call-to-action.html','departmental-plans-2026-27/','systemic-change/']
    }];
    assert.equal(await lanes.count(),3,'the third card has three named link groups');
    assert.equal(await publicCard.locator('details').count(),0,'the subpages should not be hidden inside disclosures');
    for(const [i,lane] of expected.entries()){
      const section=lanes.nth(i),heading=section.locator(':scope>h3>a'),links=section.locator(':scope>ul>li>a');
      assert.equal(await heading.textContent(),lane.heading[lang==='fr'?1:0]);
      assert.equal(await heading.getAttribute('href'),lane.parent);
      const hrefs=await links.evaluateAll(nodes=>nodes.map(a=>{
        const url=new URL(a.href), relative=url.pathname.slice(new URL('.',location.href).pathname.length),topic=url.searchParams.get('topic');
        return {destination:relative+(topic?'?topic='+topic:'')+url.hash,lang:url.searchParams.get('lang')};
      }));
      assert.deepEqual(hrefs,lane.links.map(destination=>({destination,lang})),'all direct subpages use their intended language and location');
      for(const a of await links.all()){
        assert.equal(await a.isVisible(),true,'subpage links are visible without clicking');
        assert.ok((await a.boundingBox()).height>=43.5,'subpage links have a usable touch target');
      }
      await heading.focus();
      assert.equal(await heading.evaluate(e=>e===document.activeElement),true);
      await page.keyboard.press('Enter');
      await page.waitForURL(url=>url.hash===lane.parent);
      await page.waitForFunction(id=>document.querySelector(id)?.open===true,lane.parent);
      await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang);
    }
    const accommodation=publicCard.getByRole('link',{name:langs[lang].accommodation,exact:true});
    assert.equal(await accommodation.count(),1);
    assert.equal(await accommodation.evaluate(x=>new URL(x.href).pathname.endsWith('/duty-to-accommodate/')),true);
    assert.equal(await accommodation.isVisible(),true);
    assert.match(await publicCard.locator('.gce-public-independent').innerText(),lang==='fr'?/ressource indépendante/:/independent resource/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'the updated third column does not introduce overflow');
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
    const column=page.locator('.gce-hub-public');
    assert.equal(await column.locator('.gce-public-lane li a').count(),18);
    assert.equal(await column.locator('.gce-public-lane li a').first().isVisible(),true,'the third column subpages remain visible with JS off');
    console.log('Departments panel directory keeps the original link with JavaScript off');
  } finally {await page.close();}
}
(async()=>{
  const b=await chromium.launch();
  try {for(const lang of Object.keys(langs))for(const width of [390,1280])await verify(b,lang,width);await verifyNoJavaScript(b);}
  finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
