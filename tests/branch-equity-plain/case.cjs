'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const route='branch-equity.html';
const dataPath='assets/branch-q65-gaps.json';
const orgIndex='assets/department-branch-index.json';
const coverageCsv='data/wave5-silos-fte-2026-12/branch-q65-coverage-by-organization.csv';
const coverage='#gce-placed-branch-q65-coverage';
const dataAssets={manifest:dataPath,index:orgIndex,coverageCsv};
const top='#q65-comparisons';
const exact=new Set([route,'gc-workspace.css','gc-workspace.js','gc-shared-shell.css','gc-shared-shell.js',
 'assets/aran-shell.css','assets/aran-workspace.css','assets/aran-shell.js','assets/gc-waves-evidence.js','assets/branch-q65-gaps.js','assets/data-visuals.js',
 dataPath,orgIndex,coverageCsv,'data/view-summaries.json']);
const srcDigest='822febc55b68564378ed1ef4a13a816284eb019d';
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
async function fixtures(){
 const raw=await fs.readFile(dataPath);
 assert.equal(blob(raw),srcDigest);
 const m=JSON.parse(raw), index=JSON.parse(await fs.readFile(orgIndex,'utf8')),
   registry=JSON.parse(await fs.readFile('data/view-summaries.json','utf8'));
 const sums=registry.summaries.wave5;
 assert.equal(typeof sums,'string');
 const shards=await Promise.all(m.shards.map(async f=>JSON.parse(await fs.readFile(f,'utf8'))));
 const orgs=Object.assign({},...shards.map(shard=>shard.organizations));
 assert.equal(Object.keys(orgs).length,66);assert.equal(m.totalComparisons,2739);
 return {m,index,orgs,assets:new Set([...exact,sums,...m.shards])};
}
const localText={
 en:{head:'Compare reported discrimination by branch',clear:'Clear filters',intro:'Tools on this page',more:'More filters and sorting',gHigher:'13 points higher',
  empty:'No published results match',a:'25 responses',b:'720 responses',coverage:'Where comparisons are available',coverageCaption:'Published comparisons by department or agency',
  coverageSearch:'Find a department or agency',contrast:'Read percentages and response counts',notes:'How the results are calculated'},
 fr:{head:'Comparer la discrimination déclarée par direction',clear:'Effacer les filtres',intro:'Outils de cette page',more:'Filtres et options de tri',gHigher:'13 points de plus',
  empty:'Aucun résultat publié ne correspond',a:'25 réponses',b:'720 réponses',coverage:'Où les comparaisons sont disponibles',coverageCaption:'Comparaisons publiées par ministère ou organisme',
  coverageSearch:'Rechercher un ministère ou un organisme',contrast:'Lire les pourcentages et les nombres de réponses',notes:'Comment les résultats sont calculés'}
};
async function verifyBranch({page,base,lang,width,fsx,native=false,noJS=false}){
 const url=String(new URL(route+'?lang='+lang+(native?'&org=isc&group=Black':'')+top,base));
 const nav=await page.goto(url,{waitUntil:'domcontentloaded'});
 assert.equal(nav?.status(),200);
 const x=localText[lang], block=page.locator(top), h=block.locator('h2'); assert.equal(await h.count(),1);
 if(noJS){
   assert.ok(await page.getByRole('link',{name:'Find a department’s branch results',exact:true}).count());
   assert.equal(await page.locator(coverage+' a[href="'+coverageCsv+'"]').count(),1);
   return {noJS:true,directoryLink:true,sourceDownload:true};
 }
 await block.locator('#q65-gap-organization').waitFor({state:'visible'});
 assert.equal(await h.innerText(),x.head);
 assert.equal(await page.getByRole('heading',{name:x.intro,exact:true}).count(),1);
 const filters=n=>block.locator('#q65-gap-'+n);
 const agency=filters('organization'),group=filters('group'),branch=filters('branch'),min=filters('min'),sort=filters('sort'),higher=filters('higher'),status=filters('status'),download=filters('download');
 if(native){
   assert.equal(await agency.inputValue(),'isc');assert.equal(await group.inputValue(),'Black');
 } else {
   assert.equal(await branch.isVisible(),false);
   await agency.selectOption('isc');await group.selectOption('Black');
 }
 assert.equal(await branch.isVisible(),true);
 assert.ok(await status.innerText().then(s=>s.includes(fsx.index.isc[lang])));
 assert.equal(await block.locator('tbody tr').count(),3);
 assert.deepEqual(fsx.orgs.isc.rows.find(r=>r[0]==='209'&&r[1]==='Black'),['209','Black',21,8,25,720,13]);
 await branch.selectOption('209');
 assert.equal(await block.locator('tbody tr').count(),1);
 assert.equal(new URL(page.url()).searchParams.get('q65branch'),'209');
 assert.equal(new URL(page.url()).searchParams.get('q65org'),'isc');
 assert.equal(new URL(page.url()).searchParams.has('org'),false);
 const row=await block.locator('tbody tr').innerText();
 for(const text of [x.a,x.b,x.gHigher,'21','8'])assert.ok(row.includes(text),row);
 assert.equal(await block.locator('tbody a').count(),1);
 const href=await block.locator('tbody a').getAttribute('href');
 assert.equal(new URL(href).searchParams.get('q65branch'),'209');
 assert.equal(new URL(href).hash,top);
 const quarter=block.getByText(x.more,{exact:true});
 assert.equal(await min.isVisible(),false);
 await quarter.focus();await quarter.press('Enter');
 assert.equal(await min.isVisible(),true);
 const pair=fsx.m.groups.find(g=>g.key==='Black');
 assert.deepEqual(await higher.locator('option').allTextContents().then(a=>a.slice(1)),pair.members.map(y=>y[lang]));
 await min.selectOption('50');
 assert.equal(await block.locator('tbody tr').count(),0);
 assert.ok((await status.innerText()).includes(x.empty));
 assert.equal(await download.isEnabled(),false);
 await min.selectOption('0');
 assert.equal(await download.isEnabled(),true);
 await sort.selectOption('name');
 assert.equal(new URL(page.url()).searchParams.get('q65sort'),'name');
 if(native){
   const pending=page.waitForEvent('download');await download.focus();await download.press('Enter');
   const file=await pending;
   assert.equal(file.suggestedFilename(),'GC-Equity-Q65-branch-comparisons-'+lang+'.csv');
   const raw=(await fs.readFile(await file.path())).toString('utf8');
   const lines=raw.split('\r\n');
   assert.equal(lines.length,2);
   const quote=n=>'"'+String(n).replace(/"/g,'""')+'"';
   const unit=fsx.index.isc.branches.find(z=>String(z.id)==='209');
   assert.equal(lines[1],[fsx.index.isc[lang],unit[lang],...pair.members.map(y=>y[lang]),21,8,25,720,13,fsx.m.year,'Q65',fsx.m.source,href].map(quote).join(','));
   await file.delete();
 }
 const cov=page.locator(coverage);
 await cov.locator('tbody tr').first().waitFor({state:'visible'});
 assert.equal(await cov.locator('tbody tr').count(),width<=640?10:66);
 assert.equal(await cov.locator('caption').innerText(),x.coverageCaption);
 const coverageSearch=cov.getByRole('searchbox',{name:x.coverageSearch});
 assert.equal(await coverageSearch.count(),1);
 await coverageSearch.fill(lang==='fr'?'Tribunal des anciens combattants':'Veterans Review');
 await cov.locator('tbody tr').first().waitFor({state:'visible'});
 await page.waitForFunction(id=>document.querySelector(id)?.querySelectorAll('tbody tr').length===1,coverage);
 assert.match(await cov.locator('tbody tr').innerText(),lang==='fr'?/combattants/i:/Veterans Review/i);
 await coverageSearch.fill('');
 if(native){
   await page.reload({waitUntil:'domcontentloaded'});await branch.waitFor({state:'visible'});assert.equal(await branch.inputValue(),'209');
   const toggle=page.locator('.gce-global-language:visible').first();await toggle.focus();await toggle.press('Enter');
   const next=lang==='fr'?'en':'fr';await page.waitForFunction(z=>document.documentElement.lang.startsWith(z),next);
   assert.equal(await branch.inputValue(),'209');
   assert.ok((await block.locator('tbody tr').innerText()).includes(localText[next].gHigher));
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page overflows horizontally');
 if(width===390){assert.equal(await block.locator('tbody tr').evaluate(e=>getComputedStyle(e).display),'grid');}
 await filters('reset').click();
 assert.equal(await branch.isVisible(),false);
 assert.equal(await agency.inputValue(),'');assert.equal(await group.inputValue(),'');
 assert.equal(new URL(page.url()).searchParams.has('q65org'),false);
 assert.equal(new URL(page.url()).searchParams.has('q65branch'),false);

 // Use the same results table for ranked and complete views. A single branch cannot qualify a department.
 const explorer=page.locator('#branch-chart-options #gce-chart-explorer');
 await explorer.waitFor({state:'attached'});
 assert.equal(await page.locator('#gce-chart-explorer').count(),1);
 assert.equal(await explorer.evaluate(e=>e.open),false);
 const mode=filters('view');
 await mode.selectOption('top');
 assert.equal(await block.locator('tbody tr').count(),0);
 assert.equal(await download.isEnabled(),false);
 assert.equal(await branch.isVisible(),false);
 assert.equal(new URL(page.url()).searchParams.get('q65view'),'top');
 await group.selectOption('Black');
 const qualifying=Object.entries(fsx.orgs).flatMap(([slug,o])=>{
  const eligible=o.rows.filter(r=>r[1]==='Black'&&r[4]>=20&&r[5]>=20);
  return new Set(eligible.map(r=>r[0])).size<4?[]:eligible.filter(r=>r[6]!==0).map(r=>({slug,id:r[0],gap:r[6]}));
 }).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)||a.slug.localeCompare(b.slug)||a.id.localeCompare(b.id)).slice(0,15);
 assert.equal(qualifying.length,15);
 assert.equal(await block.locator('tbody tr').count(),15);
 assert.deepEqual(await block.locator('tbody th a').evaluateAll(els=>els.map(a=>{const u=new URL(a.href);return [u.searchParams.get('q65org')??u.searchParams.get('brorg'),u.searchParams.get('q65branch')??u.searchParams.get('brunit')]})),qualifying.map(r=>[r.slug,r.id]));
 await agency.selectOption('isc');
 assert.equal(await block.locator('tbody tr').count(),0);
 assert.equal(await download.isEnabled(),false);
 await mode.selectOption('all');
 assert.equal(await branch.isVisible(),true);
 assert.equal(await block.locator('tbody tr').count(),3);
 await filters('reset').click();
 const first=fsx.orgs.dfo.rows.find(r=>r[1]==='Black');
 assert.ok(first);
 await agency.selectOption('dfo');await group.selectOption('Black');await branch.selectOption(first[0]);
 assert.equal(await block.locator('tbody tr').count(),1);
 const otherHref=new URL(await block.locator('tbody a').getAttribute('href'));
 assert.equal(otherHref.hash,'#branch-results');assert.equal(otherHref.searchParams.get('brunit'),first[0]);
 return {lang,width,publishedCount:fsx.m.totalComparisons,coverageOrganizations:66,matchedSelectedBranch:true,nativeCsv:native};
}
module.exports={route,dataAssets,fixtures,verifyBranch};
