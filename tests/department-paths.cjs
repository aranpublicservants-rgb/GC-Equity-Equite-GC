// Run with a local static server and Playwright. Use --all for all registered profiles.
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const registry = require('../assets/department-pages.json').organizations;
const redirects = require('../data/department-duplicate-routes.json').routes;
const base = process.env.GCE_TEST_BASE_URL || 'http://127.0.0.1:8381/';
// Also detect topic redirects outside the duplicate-employer map (for example Youth).
const routes=new Map();
for(const org of registry){
  const source=fs.readFileSync(require('node:path').join(__dirname,'..',org.path,'index.html'),'utf8');
  const moved=source.match(/location\.replace\((?:new URL\()?["']\.\.\/([a-z0-9-]+\/)["']/);
  if(redirects[org.id])assert.equal(moved?.[1],redirects[org.id]+'/',org.path);
  if(moved)routes.set(org.path,moved[1]);
}
const profiles = registry.filter(o=>!routes.has(o.path));
const sample = ['dnd','isc','dfo','health-canada',profiles.find(o=>o.sections.length===8).id];
const chosen = profiles.filter(o=>process.argv.includes('--all') || sample.includes(o.id));
const tasks = chosen.flatMap(o=>['en','fr'].map(lang=>({o,lang})));
const results=[];
async function inspect(page,o,lang) {
  const url=new URL(o.path,base);
  url.searchParams.set('lang',lang);
  if(o.id!=='dnd')url.searchParams.set('departmentPreview','1');
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
  const root=page.locator('#lang-'+lang);
  await root.locator('.dept-paths').waitFor({timeout:15000});
  const readings=[];
  for(const width of [390,1280]){
    await page.setViewportSize({width,height:844});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const row=await root.evaluate(profile=>{
      const links=[...profile.querySelectorAll('.dept-paths a')];
      return {width:innerWidth,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
        title:profile.querySelector('h1').getBoundingClientRect().top,
        choices:links.map(a=>a.dataset.path),lastChoiceBottom:links.at(-1).getBoundingClientRect().bottom,
        wrongLanguage:links.some(a=>new URL(a.href).searchParams.get('lang')!==profile.lang),
        small:links.some(a=>a.getBoundingClientRect().height<44),
        headings:[...profile.querySelectorAll('article section:not(.dp-coverage-gap)>h2')].map(h=>h.id),
        broken:[...profile.querySelectorAll('nav.contents a[href^="#"]')].filter(a=>!profile.querySelector('[id="'+a.hash.slice(1)+'"]')).length};
    });
    const ids=row.headings;
    delete row.headings;
    readings.push(row);
    assert.ok(row.choices.length>0 && row.choices.length<=3);
    assert.equal(row.choices.includes('caf'),o.id==='dnd');
    assert.equal(row.choices.includes('experience'),ids.some(id=>['experience','experience-fr','harassment','harcelement','accommodation','mesures-adaptation','conduct','conduite','recourse','recours'].includes(id)),ids.join(' '));
    assert.equal(row.choices.includes('workforce'),ids.some(id=>['who-works','qui-travaille','effectif-civil','hiring','embauche','branches','secteurs','unites','identities','identites'].includes(id)),ids.join(' '));
    assert.ok(!row.broken && !row.small && !row.wrongLanguage);
    if(o.id==='dnd'){
      assert.equal(row.overflow,0);
      assert.ok(row.lastChoiceBottom<844);
    }
  }
  if(o.id==='dnd'){
    for(const key of ['workforce','experience','caf']){
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      const link=root.locator('[data-path="'+key+'"]');
      await link.focus();
      await Promise.all([page.waitForURL(u=>u.searchParams.get('deptView')===key),link.press('Enter')]);
      await root.locator('.dept-path-back').waitFor();
      const visible=await root.locator('article>section>h2:visible').evaluateAll(nodes=>nodes.map(n=>n.id));
      assert.equal(visible[0],{workforce:['who-works','effectif-civil'],experience:['experience','experience-fr'],caf:['caf','fac']}[key][lang==='fr'?1:0]);
      assert.equal(visible.length,{workforce:4,experience:5,caf:1}[key]);
      assert.equal(await root.locator('.dept-path-back').evaluate(a=>new URL(a.href).searchParams.has('deptView')),false);
    }
  }
  return readings;
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM});
  try{
    // Check the browser follows the expected route and carries the original query and hash.
    const redirectsPage=await browser.newPage();
    let destination;
    await redirectsPage.route('**/*',route=>{
      const request=route.request();
      if(!request.isNavigationRequest())return route.abort();
      if(new URL(request.url()).pathname===destination.pathname)return route.fulfill({contentType:'text/html',body:'<main id="topic">Destination</main>'});
      return route.continue();
    });
    for(const [from,to] of routes){
      for(const lang of ['en','fr']){
        const suffix='?lang='+lang+'&audit=1#topic';
        destination=new URL(to+suffix,base);
        await redirectsPage.goto(new URL(from+suffix,base).href,{waitUntil:'commit'});
        await redirectsPage.waitForURL(destination.href,{timeout:5000,waitUntil:'domcontentloaded'});
      }
    }
    await redirectsPage.close();
    console.log('Redirects verified in both languages',routes.size);
    const worker=async()=>{
      const context=await browser.newContext({reducedMotion:'reduce',colorScheme:'dark'});
      while(tasks.length){
        const {o,lang}=tasks.shift();
        const page=await context.newPage();
        try{results.push({path:o.path,lang,readings:await inspect(page,o,lang)});}
        catch(e){results.push({path:o.path,lang,error:String(e)});console.error(o.path,lang,String(e).slice(0,210));}
        finally{await page.close();}
        if(results.length%20===0)console.log('Checked',results.length);
      }
      await context.close();
    };
    await Promise.all(Array.from({length:Number(process.env.GCE_WORKERS||2)},worker));
    results.sort((a,b)=>(a.path+a.lang).localeCompare(b.path+b.lang));
    fs.writeFileSync(process.env.GCE_REPORT||'/tmp/department-paths.json',JSON.stringify(results,null,2));
    console.log('Profiles',chosen.length,'language views',results.length,'with horizontal overflow',results.filter(x=>x.readings?.some(m=>m.overflow)).length);
    assert.equal(results.filter(r=>r.error).length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
