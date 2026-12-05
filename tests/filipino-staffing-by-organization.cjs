'use strict';
const A=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const live=process.env.GCE_TEST_LIVE_BASE;
const base=live||'http://127.0.0.1:8391/';
const parse=text=>text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).map(line=>Array.from(line.matchAll(/"((?:""|[^"])*)"(?:,|$)|([^,]+)(?:,|$)/g),m=>(m[1]??m[2]).replaceAll('""','"')));
const orgs=['National Defence','Royal Canadian Mounted Police'];
(async()=>{
 const original=parse(await fs.readFile(path.join(root,'racialized-racises/asian/staffing-barriers-organizations.csv'),'utf8'));
 const data=original.filter(row=>row[2]==='Filipino');
 const registry=new Map(JSON.parse(await fs.readFile(path.join(root,'assets/department-pages.json'),'utf8')).organizations.map(x=>[x.en,x.path]));
 A.equal(data.length,11);
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const width of [390,1280])for(const lang of ['en','fr']){
   const fr=lang==='fr';
   const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true});
   const response=await p.goto(new URL('communities/filipino/?lang='+lang+'#staffing-survey',base).href,{waitUntil:'load'});
   A.equal(response.status(),200);
   const related=p.locator('[data-filipino-related]:visible');
   A.equal(await related.count(),1);
   A.ok(await related.evaluate(n=>n.closest('.hero-copy')?.querySelector('h1')&&n.previousElementSibling?.classList.contains('lead')));
   const localLinks=related.locator('a:visible');
   A.equal(await localLinks.count(),2);
   for(const [index,expected] of ['racialized-racises/?lang='+lang,'racialized-racises/asian/'+(fr?'fr.html':'')].entries()){
    const target=new URL(expected,base);
    await localLinks.nth(index).click();
    await p.waitForURL(u=>u.origin===target.origin&&u.pathname===target.pathname&&(!target.searchParams.has('lang')||u.searchParams.get('lang')===lang));
    await p.waitForFunction(l=>document.documentElement.lang.toLowerCase().startsWith(l),lang);
    const back=p.locator('a[href*="communities/filipino/"][href*="lang='+lang+'"]:visible');
    A.equal(await back.count(),1);
    await back.click();
    await p.waitForURL(u=>u.origin===target.origin&&u.pathname===new URL('communities/filipino/',base).pathname&&u.searchParams.get('lang')===lang);
    await localLinks.nth(0).waitFor({state:'visible'});
   }
   const returned=await p.goto(new URL('communities/filipino/?lang='+lang+'#staffing-survey',base).href,{waitUntil:'load'});
   if(returned)A.equal(returned.status(),200);
   const view=p.locator('#filipino-staffing-organizations-'+lang);
   await view.locator('table').waitFor();
   A.equal(await p.locator('#filipino-staffing-organizations-'+(fr?'en':'fr')).isVisible(),false);
   const tableRows=await view.locator('tbody tr').evaluateAll(nodes=>nodes.map(tr=>({name:tr.cells[0].textContent.trim(),link:tr.querySelector('a').href,
    values:[...tr.cells].slice(1).map(c=>c.textContent.trim().replace(',','.'))})));
   A.equal(tableRows.length,11);
   for(const [i,row] of data.entries()){
    A.equal(tableRows[i].name,row[fr?1:0]);
    A.deepEqual(tableRows[i].values,row.slice(4));
    const comparison=orgs.includes(row[0]);
    const href=comparison?new URL('racialized-racises/asian/'+(fr?'fr.html':''),base):new URL(registry.get(row[0]),base);
    if(comparison){href.searchParams.set('organization',row[0]);href.hash='department-results';}
    else{href.searchParams.set('lang',lang);href.hash=fr?'embauche':'hiring';}
    const actual=new URL(tableRows[i].link);
    A.deepEqual([actual.origin,actual.pathname,actual.hash,[...actual.searchParams]],
      [href.origin,href.pathname,href.hash,[...href.searchParams]]);
   }
   const table=p.locator('#staffing-survey .body.'+lang).first();
   A.equal(await table.locator('tr[data-source-question="STA_14A"]').count(),1);
   A.match(await table.locator('tr[data-source-question="STA_14A"]').innerText(),fr?/14,3/:/14.3/);
   A.equal(await table.locator('a[href$="filipino-snps-2025-federal.csv"]').count(),1);
   const [download]=await Promise.all([p.waitForEvent('download'),view.locator('a[download]').click()]);
   A.equal(download.suggestedFilename(),'staffing-barriers-organizations.csv');
   A.deepEqual(parse(await fs.readFile(await download.path(),'utf8')).slice(1),data);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const org=orgs[fr?1:0];
   await view.locator('a[href*="organization='+encodeURIComponent(org)+'"]').click();
   await p.waitForURL(u=>u.searchParams.get('organization')===org&&u.hash==='#department-results');
   A.equal(await p.locator('#department-select').inputValue(),org);
   A.equal(await p.locator('#staffing-comparison-scope').isVisible(),true);
   console.log('PASS Filipino organization evidence, source CSV, scoped and related-page links',lang,width);
   await p.close();
  }
  const no=await b.newPage({javaScriptEnabled:false});
  A.equal((await no.goto(new URL('communities/filipino/#staffing-survey',base).href)).status(),200);
  A.equal(await no.locator('#filipino-staffing-organizations-en tbody tr').count(),11);
  A.ok(await no.locator('#filipino-staffing-organizations-en a[download]').isVisible());
  const fallback=no.locator('[data-filipino-related] a:visible');
  A.deepEqual(await fallback.evaluateAll(es=>es.map(e=>e.getAttribute('href'))),['../../racialized-racises/?lang=en','../../racialized-racises/asian/']);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
