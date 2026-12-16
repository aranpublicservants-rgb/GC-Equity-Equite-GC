'use strict';
const assert=require('node:assert/strict');
const route='organizations.html', hash='#static-org-directory';
const profileSelector='#org-profile-groups li:not([data-directory-alias])>a';
const analytics=['wave4-tbs','quarterly-federal-employment','monthly-federal-employment','wave5-silos','march-workplace-by-organization','work-location-tenure','workforce-size-employment','wave7-reports','gce-placed-orgs-pses','gce-placed-orgs-pses-2022','gce-placed-orgs-accommodation','gce-placed-orgs-staffing','gce-placed-orgs-official-languages','gce-placed-orgs-snps-history','gce-placed-organizations-fps-population-national','gce-placed-organizations-ee-snapshot-workforce','gce-placed-staffing-sos2017-organizations'];
async function verifyOrganizationFinder({page,base,lang='en',width,noJS=false,keyboard=true,follow=false}){
  const current=new URL(route+'?lang='+lang+hash,base);
  let release;
  if(follow&&width===390&&!noJS){
    const hold=new Promise(ok=>{release=ok;});
    await page.route('**/assets/organization-acronyms.json',async route=>{await hold;await route.fallback();});
  }
  const loaded=await page.goto(current.href,{waitUntil:'domcontentloaded'});
  assert.equal(loaded?.status(),200);
  const root=page.locator(hash), field=root.locator('input[type=search]');
  const links=root.locator(profileSelector), visible=()=>root.locator(profileSelector+':visible');
  assert.equal(await root.count(),1);
  assert.equal(await page.locator('#org-profile-groups details[id^="org-alpha-"]').count(),21);
  assert.equal(await links.count(),231);
  for(const slug of ['bank-of-canada-museum','environmental-protection-review-canada']){
    assert.equal(await root.locator('a[href*="'+slug+'/"]').count(),0);
  }
  assert.equal(await root.locator('[data-directory-alias]').count(),13);
  assert.equal(await page.locator('a[href="youth/"]').count(),1);
  assert.equal(await page.locator('#category,#details,#rows,#org-directory-pager').count(),0);
  assert.equal(await page.getByRole('columnheader',{name:'Published coverage',exact:true}).count(),0);
  assert.equal(await root.locator('table,button').count(),0);
  for(const id of analytics)assert.equal(await page.locator('#'+id).count(),1,id);
  if(noJS){
    assert.equal(await field.isVisible(),false);
    assert.equal(await visible().count(),231);
    assert.equal(await root.locator(profileSelector+' span[lang=fr]:visible').count(),231);
    assert.equal(await root.locator(profileSelector+' span[lang=en]:visible').count(),231);
    return {noJS:true,profiles:231,analytics:analytics.length};
  }
  await field.waitFor({state:'visible'});
  if(release){
    try{
      await field.fill('MPO');
      assert.equal(await visible().count(),0);
      assert.match(await root.getByRole('status').innerText(),lang==='fr'?/Recherche dans les sigles/:/Checking acronyms/);
      await field.press('Enter');
      assert.equal(new URL(page.url()).pathname,current.pathname);
    }finally{ release(); }
    const dfo=visible().filter({hasText:'Fisheries and Oceans Canada'});
    await dfo.waitFor({state:'visible'});
    assert.equal(await visible().count(),1);
    assert.equal(await dfo.getAttribute('href'),new URL('dfo/?lang='+lang,base).href);
    await field.fill('');
  }
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await visible().count(),231);
  assert.equal(await root.locator('a[href="#org-alpha-Y"]').isVisible(),false);
  const expectedHrefs=await links.evaluateAll(list=>list.map(a=>a.href));
  assert.equal(new Set(expectedHrefs).size,231);
  assert.ok(expectedHrefs.every(href=>new URL(href).searchParams.get('lang')===lang));
  await field.fill('Indigenous Services Canada');
  assert.equal(await visible().count(),1);
  assert.equal(await visible().locator('span:visible').textContent(),lang==='fr'?'Services aux Autochtones Canada':'Indigenous Services Canada');
  assert.equal(await visible().getAttribute('href'),new URL('isc/?lang='+lang,base).href);
  assert.deepEqual(await root.locator('.org-alpha-index a:visible').evaluateAll(links=>links.map(a=>a.hash)),['#org-alpha-I']);
  await field.fill('Fisheries Oceans');
  assert.equal(await visible().count(),1);
  assert.equal(await visible().getAttribute('href'),new URL('dfo/?lang='+lang,base).href);
  for(const acronym of ['ISC','SAC','CSE','CST','ATSSC']){
    await field.fill(acronym);
    await visible().first().waitFor({state:'visible'});
    assert.equal(await visible().count(),1);
    assert.equal(await visible().getAttribute('href'),new URL(({ISC:'isc',SAC:'isc',CSE:'communications-security-establishment',CST:'communications-security-establishment',ATSSC:'administrative-tribunals-support-service-of-canada'})[acronym]+'/?lang='+lang,base).href);
  }
  await field.fill('Commissioner of Lobbying of Canada (Office of the)');
  await visible().first().waitFor({state:'visible'});
  assert.equal(await visible().count(),1);
  assert.equal(await visible().getAttribute('href'),new URL('office-of-the-commissioner-of-lobbying-of-canada/?lang='+lang,base).href);
  await field.fill('a-ZZZ-no-such-entry');
  assert.equal(await visible().count(),0);
  assert.match(await root.getByRole('status').textContent(),lang==='fr'?/Aucun ministère ou organisme/:/No matching departments/);
  await field.fill('Canada');
  assert.ok(await visible().count()>1);
  if(keyboard){
    await field.press('Enter');
    assert.equal(new URL(page.url()).pathname,current.pathname);
    assert.equal(await visible().first().evaluate(a=>a===document.activeElement),true);
  }
  await field.fill('SAC');
  await visible().first().waitFor({state:'visible'});
  await page.reload({waitUntil:'domcontentloaded'});
  await visible().first().waitFor({state:'visible'});
  assert.equal(await field.inputValue(),'SAC');
  assert.equal(new URL(page.url()).hash,hash);
  const other=lang==='fr'?'en':'fr';
  if(keyboard){
    const toggle=page.locator('.gce-global-language:visible').first();
    await toggle.waitFor({state:'visible'});
    await toggle.focus(); await toggle.press('Enter');
    await page.waitForFunction(l=>document.documentElement.lang.startsWith(l),other);
    await visible().first().waitFor({state:'visible'});
    assert.equal(await visible().getAttribute('href'),new URL('isc/?lang='+other,base).href);
    assert.equal(new URL(page.url()).hash,hash);
    assert.equal(await field.inputValue(),'SAC');
  }
  await field.fill('');
  assert.equal(await visible().count(),231);
  const goto=root.locator('.org-alpha-index a[href="#org-alpha-D"]');
  assert.ok(await goto.evaluate(a=>{const r=a.getBoundingClientRect();return r.width>=44&&r.height>=44;}));
  await goto.focus();await goto.press('Enter');
  assert.equal(new URL(page.url()).hash,'#org-alpha-D');
  assert.equal(await root.locator('#org-alpha-D').getAttribute('open'),'');
  await page.waitForFunction(()=>document.activeElement===document.querySelector('#org-alpha-D summary'));
  if(width){
    const size=await root.evaluate(el=>({finder:el.getBoundingClientRect().width,document:document.documentElement.scrollWidth,screen:innerWidth}));
    assert.ok(size.finder<=width+1&&size.document<=width+2,JSON.stringify(size));
  }
  if(follow){
    await field.fill('ISC');
    await page.waitForFunction(()=> {
      const input=document.querySelector('#static-org-directory input');
      const shown=[...document.querySelectorAll('#org-profile-groups li:not([data-directory-alias])>a')].filter(a=>a.getClientRects().length);
      return input.value==='ISC'&&shown.length===1&&new URL(shown[0].href).pathname.endsWith('/isc/');
    });
    assert.equal(new URL(page.url()).hash,hash);
    const expected=new URL('isc/?lang='+(keyboard?other:lang),base).href;
    assert.equal(await visible().getAttribute('href'),expected);
    const opening=page.waitForURL(expected,{waitUntil:'domcontentloaded'});
    try{
      if(width===390)await visible().click();else await field.press('Enter');
      await opening;
    }catch(error){error.message+='; actual URL during activation: '+page.url();throw error;}
    assert.equal(page.url(),expected);
    assert.match(await page.title(),/Equity at ISC|Équité à SAC|Indigenous Services Canada|Services aux Autochtones Canada/i);
    assert.equal(await page.locator('#lang-'+(keyboard?other:lang)).count(),1);
  }
  return {profiles:231,legacyRedirectLinks:13,legacyLetters:21,analytics:analytics.length,keyboard,localizedAcronyms:true};
}
const assets=new Set([route,'assets/gc-organization-profile-finder.js','assets/organization-acronyms.json','assets/department-pages.json','gc-workspace.css','gc-workspace.js','gc-shared-shell.css','gc-shared-shell.js','assets/aran-shell.css','assets/aran-workspace.css','assets/aran-shell.js']);
module.exports={route,assets,verifyOrganizationFinder};
