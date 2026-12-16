'use strict';
const assert=require('node:assert/strict');
const route='organizations.html',home='index.html',anchor='#static-org-directory';
const assets=new Set([route,home,'assets/gc-organization-profile-finder.js','assets/organization-acronyms.json','assets/department-pages.json','gc-workspace.css','gc-workspace.js','gc-shared-shell.css','gc-shared-shell.js','assets/aran-shell.css','assets/aran-workspace.css','assets/aran-shell.js']);
const copy={
 en:{prefix:'Indigenous S',name:'Indigenous Services Canada',home:'Find a department or agency',compare:'Compare departments'},
 fr:{prefix:'Services aux Aut',name:'Services aux Autochtones Canada',home:'Trouver un ministère ou un organisme',compare:'Comparer les ministères'}
};
async function verifyTypeahead({page,base,lang,width,native=false,noJS=false}){
 const a=copy[lang];
 if(native){
  const homeResp=await page.goto(new URL(home+'?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
  assert.equal(homeResp?.status(),200);
  const find=page.locator('#gce-home-lane-dept-find a');
  // The approved homepage now places legacy links inside native disclosures.
  // Open the same controls a visitor uses before asserting the link is visible.
  for(const disclosure of [page.locator('#gce-legacy-home-links'),page.locator('#gce-home-hub .gce-hub-departments > details')]){
   if(await disclosure.count()===1 && !(await disclosure.evaluate(el=>el.open)))await disclosure.locator(':scope > summary').click();
  }
  await find.waitFor({state:'visible'});
  const entry=new URL(await find.getAttribute('href'),page.url());
  assert.ok(entry.pathname.endsWith('/organizations.html'));assert.equal(entry.hash,anchor);
  const compare=new URL(await page.locator('#gce-home-lane-dept-measures a').getAttribute('href'),page.url());
  assert.ok(compare.pathname.endsWith('/index.html'));assert.equal(compare.hash,'#department-data');
  assert.equal(await page.locator('#gce-home-lane-dept-find').locator('xpath=..').locator('a[href*="official-employer-publications"]').count(),0);
 }
 const response=await page.goto(new URL(route+'?lang='+lang+anchor,base).href,{waitUntil:'domcontentloaded'});
 assert.equal(response?.status(),200);
 const root=page.locator(anchor);
 const canonical=root.locator('#org-profile-groups li:not([data-directory-alias])>a');
 for(const slug of ['bank-of-canada-museum','environmental-protection-review-canada']){
  assert.equal(await root.locator('a[href*="'+slug+'/"]').count(),0);
 }
 assert.equal(await canonical.count(),231);
 if(noJS){
   assert.equal(await root.locator('input').isVisible(),false);
   assert.equal(await root.locator('#org-profile-groups li:not([data-directory-alias])>a:visible').count(),231);
   return {noJS:true,profiles:231};
 }
 const field=root.getByRole('combobox'),box=root.getByRole('listbox'),items=box.getByRole('option');
 await field.waitFor({state:'visible'}); assert.equal(await field.getAttribute('aria-expanded'),'false');
 // The desktop contents rail must clear the full sticky header in either locale.
 if(width===1280){
  await page.waitForFunction(()=>document.body.dataset.gceStickyReader==='fit'&&document.querySelector('aside.gce-section-menu'));
  const geometry=await page.evaluate(()=>{const h=document.getElementById('gce-global-shell'),m=document.querySelector('aside.gce-section-menu'),s=getComputedStyle(m);
    return {header:h.getBoundingClientRect().height,top:parseFloat(s.top),maxHeight:parseFloat(s.maxHeight),viewport:innerHeight,position:s.position};});
  assert.equal(geometry.position,'sticky');
  assert.ok(geometry.top>=geometry.header,'contents rail must clear sticky header');
  assert.ok(geometry.top+geometry.maxHeight<=geometry.viewport+1,'contents rail must fit below header');
 }
 await field.fill(a.prefix.slice(0,1));assert.equal(await field.getAttribute('aria-expanded'),'false');
 if(lang==='en'){
  await field.fill('Indig');await box.waitFor({state:'visible'});
  const labels=await items.allTextContents();
  assert.ok(labels.includes('Indigenous Services Canada'));
  assert.ok(labels.includes('Indigenous and Northern Affairs Canada'));
 }
 await field.fill(a.prefix);await box.waitFor({state:'visible'});assert.equal(await field.getAttribute('aria-expanded'),'true');
 assert.equal(await items.first().innerText(),a.name);
 assert.ok((await items.count())<=8);
 assert.equal(await items.first().getAttribute('href'),new URL('isc/?lang='+lang,base).href);
 await field.press('ArrowDown');
 assert.equal(await field.getAttribute('aria-activedescendant'),await items.first().getAttribute('id'));
 assert.equal(await items.first().getAttribute('aria-selected'),'true');
 await field.press('Escape');assert.equal(await field.getAttribute('aria-expanded'),'false');
 assert.equal(await field.inputValue(),a.prefix);
 assert.equal(await canonical.filter({hasText:a.name}).count(),1);
 await field.fill('DFO');await box.waitFor({state:'visible'});
 assert.equal(await items.count(),1);
 assert.equal(await items.first().getAttribute('href'),new URL('dfo/?lang='+lang,base).href);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'sideways scrolling at width '+width);
 await field.fill(lang==='fr'?'GCC':'CCG');await box.waitFor({state:'visible'});
 assert.equal(await items.count(),1);
 assert.equal(await items.first().getAttribute('href'),new URL('dfo/?lang='+lang+(lang==='fr'?'#unite-':'#unit-')+'canadian-coast-guard',base).href);
 await field.fill(a.prefix);await box.waitFor({state:'visible'});
 if(native){
  const url=new URL('isc/?lang='+lang,base).href;
  const nav=page.waitForURL(url,{waitUntil:'domcontentloaded'});
  if(width===390)await items.first().click();
  else{await field.press('ArrowDown');await field.press('Enter');}
  await nav;assert.equal(page.url(),url);assert.match(await page.title(),/Equity at ISC|Équité à SAC/i);
 }
 return {profiles:231,interactiveSuggestions:true,keyboardNavigation:true,acronymMatch:true,routeOpened:native};
}
module.exports={route,home,anchor,assets,verifyTypeahead};
