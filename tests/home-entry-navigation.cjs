const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const langs={
  en:{cards:['Departments and agencies','Equity groups','The whole public service','Resources and tools'],sections:['Browse topics for departments and agencies','Browse topics for equity groups'],assistant:'Site Assistant',accommodation:'Duty to Accommodate'},
  fr:{cards:['Ministères et organismes','Groupes visés par l’équité','L’ensemble de la fonction publique','Ressources et outils'],sections:['Parcourir les sujets pour les ministères et organismes','Parcourir les sujets pour les groupes visés par l’équité'],assistant:'Assistant du site',accommodation:'Obligation d’adaptation'}
};
const base=process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8371/';
async function verifySingleIndependenceNotice(page,lang){
  const notice=page.locator('#gce-home-footer-note:visible, #gcw-footer > p:first-child:visible');
  assert.equal(await notice.count(),1,'one visible independence notice');
  const text=await notice.innerText();
  assert.match(text,lang==='fr'?/ressource indépendante/i:/independent resource/i);
  assert.match(text,lang==='fr'?/site officiel du gouvernement du Canada/i:/official Government of Canada website/i);
}
async function openLegacy(page){
  const section=page.locator('#gce-legacy-home-links');
  if(!await section.evaluate(el=>el.open))await section.locator(':scope > summary').click();
  assert.equal(await section.evaluate(el=>el.open),true);
}
async function openTheme(page,col){
  await openLegacy(page);
  const theme=page.locator('.gce-hub-'+col+' .gce-sidebar-theme');
  if(!await theme.evaluate(d=>d.open))await theme.locator(':scope > summary').click();
  assert.equal(await page.locator('#gce-home-hub .gce-sidebar-theme[open]').count(),1);
}
async function verifyPublicDataEntry(page,lang){
  await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(({lang,first})=>document.documentElement.lang.startsWith(lang)&&document.querySelector('#gce-home-hub .gce-hub-card h2')?.textContent===first,{lang,first:langs[lang].cards[0]});
  await openLegacy(page);
  await openTheme(page,'public');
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
    const entry=page.locator('#gce-home-launch');
    const mainLinks=entry.locator('.gce-launch-entry');
    assert.equal(await mainLinks.count(),3);
    assert.equal(await mainLinks.locator('button, input, select, textarea, a, [role="button"], [tabindex="0"]').count(),0,'entry links cannot contain interactive controls');
    assert.deepEqual(await mainLinks.evaluateAll(links=>links.map(a=>{const u=new URL(a.href);return [u.pathname.endsWith('/website-directory/'),u.searchParams.get('lang'),u.hash]})),['data','groups','comparisons'].map(section=>[true,lang,'#'+section]));
    const positions=await mainLinks.evaluateAll(links=>links.map(a=>{const b=a.getBoundingClientRect();return [b.x,b.y,b.width]}));
    assert.ok(width<721?positions.every((p,i)=>!i||p[1]>positions[i-1][1]):positions.every((p,i)=>!i||(p[0]>positions[i-1][0]&&Math.abs(p[1]-positions[0][1])<2&&Math.abs(p[2]-positions[0][2])<2)));
    const allTools=entry.locator('.gce-launch-all');
    assert.equal(await allTools.evaluate(a=>{const u=new URL(a.href);return u.pathname.endsWith('/website-directory/')&&u.hash==='#resources-and-tools';}),true);
    assert.equal(await allTools.evaluate(a=>new URL(a.href).searchParams.get('lang')),lang);
    assert.deepEqual(await entry.locator('.gce-launch-tools h3').allTextContents(),lang==='fr'?['Aide en milieu de travail','Explorer et comparer','Outils de changement systémique']:['Workplace help','Explore and compare','Tools for systemic change']);
    const search=entry.locator('form[role="search"]');
    assert.equal(await search.locator('[name="tool"]').inputValue(),'search');
    assert.equal(await search.locator('[name="lang"]').inputValue(),lang);
    assert.equal(await search.locator('input[type="search"][name="q"]').isVisible(),true);
    assert.match(await search.getAttribute('action'),/index\.html$/);
    const rail=page.locator('#gce-legacy-home-links'), themes=rail.locator('.gce-sidebar-theme > summary');
    assert.equal(await rail.evaluate(d=>d.open),width>=1050);
    assert.equal(await themes.count(),4);
    assert.equal(await rail.locator('.gce-sidebar-theme[open]').count(),0);
    assert.equal(await rail.locator('.gce-sidebar-theme > summary:visible').count(),width>=1050?4:0);
    if(width>=1050){
      const [left,tools]=await Promise.all([rail.boundingBox(),entry.locator('.gce-launch-tools').boundingBox()]);
      assert.ok(left.x<tools.x&&Math.abs(left.y+left.height-tools.y-tools.height)<=1,'rail is left of and stops at Tools and resources');
    }
    assert.deepEqual(await entry.locator('.gce-launch-tools .gce-launch-grid>section').evaluateAll(nodes=>nodes.map(x=>x.querySelectorAll('li>a').length)),[5,5,5]);
    assert.equal(await page.locator('#gce-home-hub .gce-hub-card:visible').count(),0);
    await openLegacy(page);
    const cards=page.locator('#gce-home-hub .gce-hub-card');
    assert.deepEqual(await cards.locator('h2').allTextContents(),langs[lang].cards);
    assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(x=>new URL(x.href).hash)),['#department-data','#equity-groups','#equity-data','#resources-and-tools']);
    assert.equal(await page.locator('.gce-launch-group-links a[href*="youth-and-students/"]').count(),0,'Youth and students is not an equity group');
    assert.equal(await page.locator('.gce-launch-card:has(a.gce-launch-entry[href$="#comparisons"]) a[href*="youth-and-students/"]').count(),1,'Youth and students belongs with public service-wide data');
    assert.equal(await page.locator('#gce-home-hub .gce-hub-public a[href*="youth-and-students/"]').count(),1,'The public-data directory retains the youth page');
    const checks=require('./home-specialized-links.json');
    const french={
      'racism-hazard-prevention/':'racism-hazard-prevention/index-fr.html','career-development/':'career-development/index-fr.html','recourse/':'recourse/fr/',
      'communities/indigenous/':'communities/indigenous/fr.html','racialized-racises/asian/':'racialized-racises/asian/fr.html',
      'isc/black-employees/':'isc/black-employees/fr.html','isc/indigenous-employees/':'isc/indigenous-employees/fr.html'
    };
    // Count distinct visitor destinations. Ignore arbitrary filters and fragments,
    // except the four verified decision-tool tabs and the sections that replaced
    // separate pages when those pages were folded into a larger one.
    const foldedSections=['call-to-action.html#commitments-tracker','staffing.html#fswep-referral-requests','where-data-agree.html#guide','duty-to-accommodate#evidence-library','website-directory#community-resources','recourse#guided-support'];
    const home=await page.evaluate(()=>new URL('.',location.href).pathname);
    const specialized=await page.locator('#gce-home-hub .gce-public-lane a').evaluateAll(nodes=>nodes.map(a=>a.href));
    const toolKeys=['decision-equity-check','equity-impact-simulator','managers-equity-toolkit','hr-process-toolkit'];
    const destinations=specialized.map(href=>{
      const url=new URL(href),p=url.pathname.replace(/\/index\.html$/,'/').replace(/\/$/,'');
      if(p===home+'systemic-change/decision-tools'){
        const tool=url.searchParams.get('tool');
        assert.ok(toolKeys.includes(tool),'each direct decision-tool link names a real tab');
        return p+'?tool='+tool;
      }
      if(foldedSections.includes(p.slice(home.length)+url.hash))return p+url.hash;
      return p;
    });
    const pages=destinations.filter(p=>p!==home.replace(/\/$/,''));
    assert.equal(new Set(pages).size,pages.length,'each specialized visitor destination appears only once');
    assert.equal(pages.length,48,'all distinct specialized destinations are still visible');
    assert.ok(!pages.some(path=>path.includes('/isc/')||path.endsWith('/isc')),'ISC-specific pages are reached from the department profile');
    const matrix=page.locator('#gce-home-matrix');
    assert.equal(await matrix.count(),1,'one companion link, no duplicate card or link');
    assert.equal(await matrix.getAttribute('href'),'https://aranpublicservants-rgb.github.io/Interactive-data-matrix/?lang='+lang);
    assert.equal(await matrix.getAttribute('aria-describedby'),'gce-home-note-matrix');
    for(const [col,groups] of Object.entries(checks)){
      const card=page.locator('.gce-hub-'+col);
      assert.equal(await card.locator(':scope > details.gce-sidebar-theme').count(),1,'one native disclosure for each theme');
      assert.equal(await card.locator('.gce-public-lane details').count(),0,'no further nested menus after opening a theme');
      assert.equal(await card.locator('.gce-public-lane').count(),groups.length);
      for(const [i,[id,heading,en,fr,rows]] of groups.entries()){
        await openTheme(page,col);
        const section=card.locator('.gce-public-lane').nth(i), main=section.locator('h3'), links=section.locator('ul>li>a');
        assert.equal(await main.textContent(),lang==='fr'?fr:en);
        assert.equal(await links.count(),rows.length);
        const got=await links.evaluateAll(nodes=>nodes.map(a=>{
          const url=new URL(a.href),base=new URL('.',location.href),params=new URLSearchParams(url.search),language=params.get('lang');params.delete('lang');
          const path=a.id==='gce-home-matrix'?url.origin+url.pathname:url.pathname.slice(base.pathname.length);
          return {path:path+(params.size?'?'+params:''),hash:url.hash,language};
        }));
        const wanted=rows.map(([href])=>{
          const [raw,frag]=href.split('#'),[pathname,query]=raw.split('?'),path=(lang==='fr'&&french[pathname]?french[pathname]:pathname)+(query?'?'+query:'');
          return {path,hash:frag?'#'+frag:'',language:lang};
        });
        assert.deepEqual(got,wanted,'correct localized pages and section jumps for '+id);
        for(const [j,a] of (await links.all()).entries()){
          assert.equal(await a.innerText(),rows[j][lang==='fr'?2:1]);
          assert.equal(await a.isVisible(),true);
          assert.ok((await a.boundingBox()).height>=43.5);
        }
        if(col==='public'&&heading.startsWith('#')){
          await main.locator('a').focus();
          assert.equal(await main.locator('a').evaluate(e=>e===document.activeElement),true);
          await page.keyboard.press('Enter');
          await page.waitForURL(url=>url.hash===heading);
          await page.waitForFunction(id=>document.querySelector(id)?.open===true,heading);
          await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
          await page.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang);
          await openLegacy(page);
        }
      }
    }
    const homeHub=page.locator('#gce-home-hub');
    const descriptionLinks=homeHub.locator('.gce-public-lane a');
    // The branch survey link replaces two visible branch entries with one.
    assert.equal(await descriptionLinks.count(),60);
    const departments=homeHub.locator('.gce-hub-departments');
    assert.equal(await departments.locator('a[href*="branch-equity.html"]').count(),1);
    assert.equal(await departments.locator('a[href*="orgTopic=branches"]').count(),0);
    await openTheme(page,'departments');
    const findDepartment=homeHub.locator('#gce-home-lane-dept-find a');
    await findDepartment.waitFor({state:'visible'});
    assert.equal(await findDepartment.evaluate(a=>new URL(a.href).pathname.endsWith('/organizations.html')&&new URL(a.href).hash==='#static-org-directory'),true);
    assert.ok(await descriptionLinks.evaluateAll(links=>links.every(a=>{
      const note=document.getElementById(a.getAttribute('aria-describedby'));
      return note&&note.textContent===note.dataset[document.documentElement.lang==='fr'?'gceFr':'gceEn']&&note.textContent.endsWith('.');
    })),'each navigation link has a localized sentence');
    const sample=findDepartment;
    const more=page.locator('#'+await sample.getAttribute('aria-describedby'));
    assert.equal(await more.isVisible(),false);
    await sample.hover();
    await more.waitFor({state:'visible'});
    await page.locator('.gce-home-headline').hover();
    await more.waitFor({state:'hidden'});
    await page.keyboard.press('Tab');
    await sample.focus();
    await more.waitFor({state:'visible'});
    const descriptions=page.locator('#gce-home-note-toggle');
    await descriptions.click();
    assert.equal(await descriptions.getAttribute('aria-expanded'),'true');
    let visibleNotes=0;
    for(const col of Object.keys(checks)){
      await openTheme(page,col);
      const notes=homeHub.locator('.gce-hub-'+col+' .gce-home-link-note');
      const shown=await homeHub.locator('.gce-hub-'+col+' .gce-home-link-note:visible').count();
      assert.equal(shown,await notes.count(),'all descriptions in the open theme');
      visibleNotes+=shown;
    }
    assert.equal(visibleNotes,60);
    await descriptions.click();
    assert.equal(await descriptions.getAttribute('aria-expanded'),'false');
    const dataLane=page.locator('#gce-public-lane-data').locator('..');
    const dataGroups=[["Workforce, pay and staffing","Effectif, rémunération et dotation"],["Employee surveys and workplace barriers","Sondages auprès du personnel et obstacles en milieu de travail"],["Compare findings and check evidence","Comparer les résultats et évaluer les données probantes"]];
    assert.deepEqual(await dataLane.locator('.gce-home-data-cluster h4').allTextContents(),dataGroups.map(g=>g[lang==='fr'?1:0]));
    assert.deepEqual(await dataLane.locator('.gce-home-data-cluster').evaluateAll(groups=>groups.map(g=>g.querySelectorAll('li>a').length)),[6,2,5]);
    assert.equal(await page.locator('#gce-home-hub .gce-public-lane li a').filter({hasText:lang==='fr'?/appel à l’action/i:/call to action/i}).count(),1);
    await openTheme(page,'resources');
    const publicCard=page.locator('.gce-hub-resources');
    const accommodation=publicCard.getByRole('link',{name:langs[lang].accommodation,exact:true});
    assert.equal(await accommodation.count(),1);
    assert.equal(await accommodation.evaluate(x=>new URL(x.href).pathname.endsWith('/duty-to-accommodate/')),true);
    assert.equal(await accommodation.isVisible(),true);
    await verifySingleIndependenceNotice(page,lang);
    assert.doesNotMatch(await page.locator('.gce-hub-resources .gce-public-independent').innerText(),lang==='fr'?/ressource indépendante/:/independent resource/,'Resources should not repeat the notice');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'the updated third column does not introduce overflow');
    const assistant=page.locator('#gce-home-ai-guide');
    assert.equal((await assistant.textContent()).trim(),langs[lang].assistant);
    await assistant.click();
    await page.locator('#gce-topic-heading').waitFor();
    assert.equal(await page.locator('#gce-supporting-tools').evaluate(x=>x.open),true);
    console.log('Homepage choices, accommodation and Site Assistant passed:',lang,width);

    await page.goto(new URL('?lang='+lang+'&orgTopic=branches#department-data',base).href,{waitUntil:'domcontentloaded'});
    const branchPicker=page.locator('#department-data #org-topic-picker');
    await branchPicker.waitFor({state:'visible'});
    await page.waitForFunction(()=>document.getElementById('org-topic-picker')?.value==='branches');
    assert.equal(new URL(page.url()).searchParams.get('orgTopic'),'branches');
    assert.equal(new URL(page.url()).hash,'#department-data');

    await verifyPublicDataEntry(page,lang);

    // Check the A–Z link inside the opened Departments panel, not its shortcut on the home card.
    await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(({lang,first})=>document.documentElement.lang===lang&&document.querySelector('#gce-home-hub .gce-hub-card h2')?.textContent===first,{lang,first:langs[lang].cards[0]});
    await openLegacy(page);
    await openTheme(page,'departments');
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

async function verifyBarrierFinderNavigation(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width===390,hasTouch:width===390});
  try{
    await page.goto(new URL('barrier-finder.html?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    const outline=page.locator('.gce-page-layout > .gce-section-menu');
    await outline.waitFor({state:'visible'});
    assert.equal(await outline.count(),1);
    assert.equal(await page.locator('.bf-jump').isVisible(),false,'the redundant jump list is only a fallback');
    const destinations=await outline.locator('a[href^="#"]').evaluateAll(links=>links.map(a=>a.hash));
    for(const id of ['glance','journey','trend','departments','stages','next','method','sources'])assert.ok(destinations.includes('#'+id),id);
    await page.locator('#bf-journey-body tr').first().waitFor();
    console.log('Barrier Finder has one section menu:',lang,width);
  }finally{await page.close();}
}
async function verifyConsolidatedDestinations(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  try{
    await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(l=>document.documentElement.lang===l,lang);
    const hrefs=await page.locator('#gce-home-hub .gce-public-lane a').evaluateAll(nodes=>nodes.map(a=>a.href));
    for(const key of ['hr-process-toolkit','decision-equity-check','equity-impact-simulator','managers-equity-toolkit']){
      const matches=hrefs.filter(h=>{const u=new URL(h);return u.pathname.endsWith('/systemic-change/decision-tools/')&&u.searchParams.get('tool')===key;});
      assert.equal(matches.length,1,key);
      const u=new URL(matches[0]);assert.equal(u.searchParams.get('lang'),lang);
      await page.goto(u.href,{waitUntil:'domcontentloaded'});
      await page.locator('[data-tool-tab="'+key+'"][aria-selected="true"]').waitFor({state:'visible'});
      await page.locator('#tool-panel').waitFor({state:'visible'});
      assert.equal(await page.evaluate(()=>document.documentElement.lang),lang);
      assert.equal(new URL(page.url()).searchParams.get('tool'),key);
    }
    const trackers=hrefs.filter(h=>{const u=new URL(h);return u.pathname.endsWith('/call-to-action.html')&&u.hash==='#commitments-tracker';});
    assert.equal(trackers.length,1);
    assert.equal(new URL(trackers[0]).searchParams.get('lang'),lang);
    await page.goto(trackers[0],{waitUntil:'domcontentloaded'});
    await page.locator('#commitments-tracker').waitFor({state:'visible'});
    assert.equal(new URL(page.url()).hash,'#commitments-tracker');
    assert.equal(await page.evaluate(()=>document.documentElement.lang),lang);
    console.log('Four direct tool tabs and commitments section verified:',lang,width);
  }finally{await page.close();}
}
async function verifyResourcesBookmarks(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  try{
    for(const id of ['resources-and-tools','resources-and-tools-title']){
      await page.goto(new URL('?lang='+lang+'#'+id,base).href,{waitUntil:'domcontentloaded'});
      assert.equal(await page.locator('#gc-dashboard').getAttribute('data-home-view'),'home');
      assert.equal(await page.locator('#'+id).count(),1);
      assert.equal(await page.locator('#'+id).isVisible(),true);
      const credit=page.locator('#gcw-footer .gcw-credit a');
      await credit.waitFor({state:'visible'});
      assert.equal(await credit.innerText(),lang==='fr'?'Présenté par le Réseau des ambassadeurs de lutte contre le racisme':'Presented by the Anti-Racism Ambassadors Network');
      assert.equal(new URL(await credit.getAttribute('href'),base).pathname,lang==='fr'?'/aran-raar/fr.html':'/aran-raar/');
      await verifySingleIndependenceNotice(page,lang);
      assert.equal(await page.locator('#gce-home-launch .gce-launch-independent').count(),0);
      assert.equal(await page.locator('body .gce-global-note:visible').count(),0);
      const panel=page.locator('#resources-and-tools.gce-launch-tools');
      assert.equal(await panel.locator('h2').innerText(),lang==='fr'?'Outils et ressources':'Tools and resources');
      assert.deepEqual(await panel.locator('.gce-launch-grid > section').evaluateAll(groups=>groups.map(section=>section.querySelectorAll('li > a').length)),[5,5,5]);
      assert.equal(await panel.locator('a[href*="duty-to-accommodate/"]').count(),1);
      assert.equal(await panel.locator('a[href*="recourse/"]').count(),1);
    }
    await page.goto(new URL('?lang='+lang+'#gce-prompts',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#gc-dashboard').getAttribute('data-home-view'),'home');
    assert.equal(await page.locator('#gce-more-home').evaluate(panel=>panel.open),true);
    assert.equal(await page.locator('#gce-more-home #gce-prompts').count(),1);
    assert.equal(await page.locator('#gce-more-home #gce-prompts button').count(),0);
    await page.goto(new URL('?lang='+lang+'#gce-supporting-tools',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#gc-dashboard').getAttribute('data-home-view'),'help');
    assert.equal(await page.locator('#gce-supporting-tools').evaluate(panel=>panel.open),true);
    assert.equal(await page.locator('#resources-and-tools').isVisible(),false);
  }finally{await page.close();}
}
async function verifyLaunchSearchAndLegacyFragments(browser,lang,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  try{
    const home=new URL('?lang='+lang,base);
    await page.goto(home.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang);
    assert.equal(await page.locator('#gce-legacy-home-links').evaluate(d=>d.open),width>=1050);
    const search=page.locator('#gce-home-launch form');
    const query=lang==='fr'?'dotation':'staffing';
    await search.locator('input[name=q]').fill(query);
    await search.getByRole('button',{name:lang==='fr'?'Rechercher':'Search',exact:true}).click();
    await page.waitForURL(u=>u.searchParams.get('tool')==='search'&&u.searchParams.get('q')===query&&u.searchParams.get('lang')===lang);
    await page.locator('#gcw-dialog').waitFor({state:'visible'});
    assert.equal(await page.locator('#gcw-query').inputValue(),query);
    await page.locator('#gcw-search-results a[href]').first().waitFor({state:'visible'});
    await page.goto(new URL('?lang='+lang+'#gce-home-lane-dept-find',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('#gce-home-lane-dept-find a').waitFor({state:'visible'});
    assert.equal(await page.locator('#gce-legacy-home-links').evaluate(d=>d.open),true);
    await page.goto(home.href,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#gce-legacy-home-links').evaluate(d=>d.open),width>=1050);
    await page.evaluate(()=>{location.hash='gce-home-lane-dept-find';});
    await page.locator('#gce-home-lane-dept-find a').waitFor({state:'visible'});
    assert.equal(await page.locator('#gce-legacy-home-links').evaluate(d=>d.open),true);
  }finally{await page.close();}
}
async function verifyNoJavaScript(browser){
  const page=await browser.newPage({javaScriptEnabled:false});
  try {
    await page.goto(new URL('?lang=fr',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#department-data a[href*="organizations.html"][href$="#static-org-directory"]').getAttribute('href'),'organizations.html#static-org-directory');
    const column=page.locator('.gce-hub-public');
    assert.equal(await column.locator('.gce-public-lane li a').count(),require('./home-specialized-links.json').public.reduce((n,g)=>n+g[4].length,0));
    await openLegacy(page);
    await openTheme(page,'public');
    assert.equal(await column.locator('.gce-public-lane li a').first().isVisible(),true,'the third column subpages remain visible with JS off');
    console.log('Departments panel directory keeps the original link with JavaScript off');
    await page.goto(new URL('barrier-finder.html#sources',base).href,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('.bf-jump').isVisible(),true,'the fallback jump list survives without the shared shell');
    assert.equal(await page.locator('#sources noscript a[download]:visible').count(),6,'three data downloads are listed in English and French without JavaScript');
    const files=await page.locator('#sources noscript a[download]').evaluateAll(links=>[...new Set(links.map(a=>a.href))]);
    assert.equal(files.length,3);
    for(const url of files)assert.equal((await page.request.get(url)).ok(),true,url);
  } finally {await page.close();}
}
async function verifyTouchDescriptions(browser,lang){
  const page=await browser.newPage({viewport:{width:390,height:850},isMobile:true,hasTouch:true});
  try{
    await page.goto(new URL('?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
    assert.ok(await page.evaluate(()=>innerWidth<1050),'touch view uses the mobile layout');
    const legacy=page.locator('#gce-legacy-home-links');
    assert.equal(await legacy.evaluate(d=>d.open),false);
    await legacy.locator(':scope > summary').press('Enter');
    assert.equal(await legacy.evaluate(d=>d.open),true);
    const jumps=page.locator('#gce-legacy-home-links .gce-hub-jumps button');
    assert.equal(await jumps.count(),4);
    for(let i=0;i<4;i++){
      if(i===0)await jumps.nth(i).press('Enter');
      else await jumps.nth(i).tap();
      const cards=page.locator('#gce-legacy-home-links .gce-hub-card');
      assert.equal(await cards.nth(i).evaluate(a=>a===document.activeElement),true,'mobile jump opens its theme before focusing');
      assert.equal(await page.locator('#gce-legacy-home-links .gce-sidebar-theme[open]').count(),1);
    }
    await openTheme(page,'resources');
    const button=page.locator('#gce-home-note-toggle');
    await button.waitFor({state:'visible'});
    const note=page.locator('#gce-home-note-systemic-1');
    assert.equal(await note.isVisible(),false);
    await button.tap();
    assert.equal(await button.getAttribute('aria-expanded'),'true');
    assert.equal(await note.isVisible(),true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await button.tap();
    assert.equal(await note.isVisible(),false);
  }finally{await page.close();}
}
(async()=>{
  const b=await chromium.launch();
  try {for(const lang of Object.keys(langs))for(const width of [390,1280]){await verify(b,lang,width);await verifyBarrierFinderNavigation(b,lang,width);await verifyConsolidatedDestinations(b,lang,width);await verifyLaunchSearchAndLegacyFragments(b,lang,width);await verifyResourcesBookmarks(b,lang,width);}await verifyNoJavaScript(b);for(const lang of Object.keys(langs))await verifyTouchDescriptions(b,lang);}
  finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
