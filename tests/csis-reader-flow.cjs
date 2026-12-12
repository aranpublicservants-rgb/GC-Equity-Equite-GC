'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE;
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=live||'http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM, ...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async lang=>{
   const page=await browser.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844}});
   if(process.env.GCE_TEST_OVERLAY)await page.route(url=>url.pathname.endsWith('/canadian-security-intelligence-service/') || /\/(department-page|gc-shared-shell)\.js$/.test(url.pathname),route=>{
    const u=new URL(route.request().url()),js=u.pathname.endsWith('.js');
    const file=js?(u.pathname.endsWith('/gc-shared-shell.js')?'gc-shared-shell.js':'assets/department-page.js'):'canadian-security-intelligence-service/index.html';
    return route.fulfill({path:path.join(root,file),contentType:js?'application/javascript; charset=utf-8':'text/html; charset=utf-8'});
   });
   try{
    const fr=lang==='fr',overview=fr?'apercu':'at-a-glance',workforce=fr?'qui-travaille':'who-works',library=fr?'bibliotheque':'data-library',guide=fr?'guide-donnees':'data-guide';
    const historical='csis-occupation-2017-18-'+lang;
    await page.goto(base+'canadian-security-intelligence-service/?lang='+lang,{waitUntil:'domcontentloaded'});
    const profile=page.locator('#lang-'+lang), menu=profile.locator('.gce-dept-menu-disclosure'),article=profile.locator('article');
    const gap=fr?'experience-fr':'experience';
    await profile.locator('.dp-org-search').waitFor({state:'attached'});
    await profile.locator('#'+gap).waitFor();
    assert.deepEqual(await article.locator(':scope>section>h2').evaluateAll(x=>x.slice(0,2).map(h=>h.id)),[overview,workforce]);
    assert.equal(await article.locator('.gce-department-first-visit').count(),0);
    const facts=await page.evaluate(({overview,lib,guide,historical,workforce})=>({
     order:!!(document.getElementById(lib).compareDocumentPosition(document.getElementById(guide)) & Node.DOCUMENT_POSITION_FOLLOWING),
     inWorkforce:document.getElementById(historical).parentElement.getAttribute('aria-labelledby')===workforce,
     width:document.documentElement.scrollWidth
    }),{overview,lib:library,guide,historical,workforce});
    assert(facts.order&&facts.inWorkforce&&facts.width<=width+2);
    await page.locator('[data-gce-profile-tools] #gce-chart-explorer').waitFor();
    const titleBox=await profile.locator('h1').boundingBox();
    const before=await page.locator('#gce-global-shell').boundingBox();
    assert(titleBox.y<450,`profile title near the top: ${lang} ${width}px, title y=${titleBox.y}, header height=${before.height}`);
    const overviewBox=await profile.locator('#'+overview).boundingBox();
    assert(overviewBox.y < 844, `overview is visible at ${width}px in ${lang}`);
    assert.equal(await page.locator('.gce-profile-display-menu').evaluate(x=>x.open),false);
    const filters=profile.locator('.csis-profile-filters');
    assert.equal(await filters.evaluate(x=>x.open),false);
    await filters.locator('summary').click();
    assert(await filters.locator('.dp-org-search').isVisible());
    await filters.locator('summary').click();
    if(width===390)await menu.locator('summary').click();
    assert(await menu.locator('.gce-dept-topic-title').count()>=5);
    assert.equal(await menu.locator('a[href="#'+gap+'"]').count(),1);
    await menu.locator('a[href="#'+workforce+'"]').click();
    assert.equal(new URL(page.url()).hash,'#'+workforce);
    const table=profile.locator('#'+historical);
    assert(await table.isVisible());
    assert.equal(await table.locator('tbody tr').count(),13);
    const periodGap=table.locator('p.csis-occupation-gap');
    assert.equal(await periodGap.count(),1);
    assert(await periodGap.isVisible());
    assert.equal(await periodGap.innerText(),fr?"Cette page ne présente pas de ventilation vérifiée par groupe professionnel pour le SCRS en 2016-2017. Les résultats de 2017-2018 ne comblent pas cette lacune.":"This page does not show a verified CSIS occupational group breakdown for 2016–17. The 2017–18 results do not fill that gap.");
    if(fr){
     const publisher='https://www.canada.ca/fr/conseil-prive/organisation/';
     const publication2021=publisher+'greffier/appel-action-faveur-lutte-contre-racisme-equite-inclusion-fonction-publique-federale/lettres-mise-en-oeuvre/2/service-canadien-renseignement-securite.html';
     const publication2024=publisher+'a-propos-appel-action/autoevaluation-orientations-suivre/3/service-canadien-renseignement-securite.html';
     assert.equal(await profile.locator('a[href="'+publication2021+'"]').count(),2);
     assert.equal(await profile.locator('a[href="'+publication2024+'"]').count(),3);
    }
    const source=await table.locator('p.source a[download]').evaluate(a=>a.href);
    assert((await page.request.get(source)).ok());
    const cardId=fr?'csis-age-2018-2019-original-fr':'csis-age-2018-2019-original';
    const card=profile.locator('#'+cardId), gapHeader=fr?'lacunes':'missing';
    const note=card.locator('p').nth(1);
    assert(await note.isVisible());
    assert.match(await note.innerText(),fr?/90,00\s*%.*55 ans.*Aucun correctif.*tendance/:/90\.00%.*aged 55.*No correction.*trend/);
    const firstGap=profile.locator('section[aria-labelledby="'+gapHeader+'"] tbody tr').first();
    assert.match(await firstGap.innerText(),fr?/effectif.*SAFF.*données historiques/s:/workforce.*PSES.*Historical workforce/s);
    assert.equal(await card.locator('a[href*="479112da-a42a-4bf7-91bc-f40f810050a9"]').count(),1);
    const csv=await card.locator('a[href$=".csv"]').evaluate(a=>a.href);
    const csvRes=await page.request.get(csv);
    assert(csvRes.ok());
    assert.match(await csvRes.text(),/55 and over,41\.10%,90\.00%,5\.80%,17\.30%/);
    const viewer=card.getByRole('button',{name:fr?'Afficher le tableau':'View table',exact:true});
    assert.equal(await viewer.getAttribute('aria-expanded'),'false');
    assert.equal(await card.locator('table').count(),0);
    await viewer.click();
    const csvTable=card.locator('table');
    await csvTable.waitFor();
    assert.equal(await csvTable.count(),1);
    const ageHead=csvTable.getByRole('columnheader',{name:'Aboriginal Peoples - Autochtones',exact:true});
    assert.equal(await ageHead.count(),1);
    assert.equal(await ageHead.getAttribute('scope'),'col');
    const ageRow=csvTable.getByRole('row').filter({has:page.getByRole('rowheader',{name:'55 and over',exact:true})});
    assert.equal(await ageRow.count(),1);
    assert.equal(await ageRow.getByRole('rowheader',{name:'55 and over',exact:true}).getAttribute('scope'),'row');
    const ageCell=ageRow.getByRole('cell',{name:'90.00%',exact:true});
    assert.equal(await ageCell.count(),1);
    assert(await ageCell.isVisible());
    assert.equal(await ageCell.evaluate(el=>el.cellIndex),await ageHead.evaluate(el=>el.cellIndex));
    assert.equal(await note.getAttribute('role'),'note');
    const noteId=await note.getAttribute('id');
    assert(noteId);
    assert.equal(await ageCell.getAttribute('aria-describedby'),noteId);
    assert.equal(await csvTable.locator('td.flagged').count(),1);
    assert(await ageCell.evaluate(el=>el.classList.contains('flagged')));
    assert.deepEqual(await ageCell.evaluate(el=>{const s=getComputedStyle(el);return [s.borderInlineStartWidth,s.borderInlineStartColor,s.fontWeight];}),['3px','rgb(178, 56, 68)','700']);
    assert.equal(await ageRow.locator('td:not(.flagged)').count(),3);
    await page.evaluate(()=>document.documentElement.dataset.gceDisplayTheme='dark');
    assert.equal(await ageCell.evaluate(el=>getComputedStyle(el).borderInlineStartColor),'rgb(255, 137, 149)');
    await page.evaluate(()=>document.documentElement.dataset.gceDisplayTheme='contrast');
    assert(await ageCell.evaluate(el=>{const s=getComputedStyle(el);return s.borderInlineStartWidth==='3px'&&s.borderInlineStartColor===s.color;}));
    await page.evaluate(()=>delete document.documentElement.dataset.gceDisplayTheme);
    console.log('PASS CSIS profile',lang,width);
   } finally {await page.close()}
  })));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
