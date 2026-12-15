'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const hub = 'systemic-change/index.html';
const tree = process.env.GCE_SYSTEMIC_BASE_SHA;
const repository = process.env.GCE_SYSTEMIC_GIT_TREE || root;
const tasks = ['department-evidence-explorer/', 'decision-tools/?tool=hr-process-toolkit', 'decision-tools/?tool=decision-equity-check', '../call-to-action.html'];
/* Address of a task link in the no-JavaScript list; the tracker link opens its section of the Call to Action page. */
const taskHref = (task, lang, base) => new URL('systemic-change/' + task + (task.includes('?') ? '&' : '?') + 'lang=' + lang + (task.endsWith('call-to-action.html') ? '#commitments-tracker' : ''), base).href;
const assetTypes = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml'};
const assetCache = new Map();
const assetPaths = new Set([hub,'systemic-change/tools.css','systemic-change/tools-content.js','systemic-change/tools.js',
  'gc-shared-shell.css','gc-shared-shell.js','gc-built-in-ai.js','assets/workplace-support-nav.js','website-directory/index.html',
  'systemic-change/department-evidence-explorer/index.html','systemic-change/decision-tools/index.html','call-to-action.html']);

async function load(file, baseline){
  if (assetCache.has(file+'|'+baseline)) return assetCache.get(file+'|'+baseline);
  let bytes;
  if (tree && (file !== hub || baseline)) bytes=execFileSync('git',['show',tree+':'+file],{cwd:repository,maxBuffer:20*1024*1024,stdio:['ignore','pipe','ignore']});
  else bytes=await fs.readFile(path.join(root,file));
  assetCache.set(file+'|'+baseline,bytes);
  return bytes;
}
async function snapshot(p) {
  return p.locator('#main').evaluate(main => {
    const children=[...main.children];
    const cards=[...main.querySelectorAll(':scope > .cards')];
    const listings=children.filter(n => n.matches('section.notice') &&
      [...n.querySelectorAll('a[href]')].some(a=>a.pathname.endsWith('/website-directory/')));
    const context=children.find(n=>n.matches('p.notice'));
    return {
      first:children[0]?.tagName,
      count:cards.reduce((total,c)=>total+c.querySelectorAll('article.card').length,0),
      cardIndexes:cards.map(c=>children.indexOf(c)),
      h2:children.filter(n=>n.matches('h2')).map(x=>x.textContent),
      directory:listings.map(x=>children.indexOf(x)),
      context:context ? children.indexOf(context) : -1,
      links:[...main.querySelectorAll('a[href]')].map(a=>{
        const target=new URL(a.href);
        target.searchParams.delete('baseline');
        return [target.href,a.textContent.trim()];
      }).sort(),
      taskLinks:[...main.querySelectorAll('.cards .card h3 a')].map(a=>a.href)
    };
  });
}
function ordered(now, locale, org) {
  assert.equal(now.first,'H2','first main content is a task category, not a generic directory or context notice');
  assert.equal(now.directory.length,1,'one full directory link card retained');
  assert.ok(now.cardIndexes.length>1);
  assert.ok(now.cardIndexes.every(i=>i<now.directory[0]),'every quick choice precedes the complete directory');
  if(org)assert.ok(now.context>Math.max(...now.cardIndexes) && now.context<now.directory[0],'clear department notice remains after tasks');
  else assert.equal(now.context,-1,'no unneeded context notice');
  assert.ok(now.taskLinks.length>=10);
  for(const endpoint of ['department-evidence-explorer/','equity-under-austerity/','call-to-action.html']){
    const selected=now.taskLinks.filter(a=>new URL(a).pathname.endsWith('/'+endpoint));
    assert.equal(selected.length,1,'one preserved '+endpoint);
    const u=new URL(selected[0]);
    assert.equal(u.searchParams.get('lang'),locale);
    assert.equal(u.searchParams.get('org'),org||null);
  }
}

(async()=>{
 const server=http.createServer(async(req,res)=>{
   try{
     const url=new URL(req.url,'http://localhost');
     if(!url.pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
     let file=decodeURIComponent(url.pathname.slice(prefix.length));
     if(file.endsWith('/'))file+='index.html';
     if(!assetPaths.has(file)){res.writeHead(404);res.end();return;}
     const bytes=await load(file,url.searchParams.has('baseline'));
     res.writeHead(200,{'Content-Type':assetTypes[path.extname(file)]||'application/octet-stream'});
     res.end(bytes);
   }catch(e){res.writeHead(404);res.end();}
 });
 const serve=!process.env.GCE_SYSTEMIC_TEST_BASE;
 if(serve)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=process.env.GCE_SYSTEMIC_TEST_BASE || `http://127.0.0.1:${server.address().port}${prefix}`;
 let b;
 try{
  b=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM || undefined});
  for(const lang of ['en','fr'])for(const width of [390,1280]) {
   const initial=new URL('systemic-change/?lang='+lang+'&org=esdc',base).href;
   const context=await b.newContext({viewport:{width,height:860}});
   try{
    const p=await context.newPage();
    assert.equal((await p.goto(initial)).status(),200);
    await p.locator('#main .cards').first().waitFor();
    await p.locator('#gce-global-shell').waitFor();
    assert.equal(await p.locator('html').getAttribute('lang'),lang);
    assert.equal(await p.locator('#systemic-start-en').count(),0,'fallback does not duplicate the full live tools');
    const now=await snapshot(p);
    ordered(now,lang,'esdc');
    if (tree && serve) {
      const old=await context.newPage();
      assert.equal((await old.goto(initial+'&baseline=1')).status(),200);
      await old.locator('#main .cards').first().waitFor();
      const before=await snapshot(old);
      assert.ok(before.directory[0]<before.cardIndexes[0],'pinned baseline reproduces the directory-first defect');
      assert.deepEqual(now.links,before.links,'keep all original link targets, text and options');
      assert.equal(now.count,before.count,'all original cards retained');
      assert.deepEqual(now.h2,before.h2,'alphabetical/meaningful category order retained');
      await old.close();
    }
    const alternative=lang==='en'?'fr':'en';
    const sharedToggle=p.locator('#gce-global-shell button.gce-global-language');
    const nativeToggle=p.locator('#switch');
    if(await sharedToggle.isVisible())await sharedToggle.click();
    else await nativeToggle.click();
    assert.equal(await p.locator('html').getAttribute('lang'),alternative);
    assert.equal(new URL(p.url()).searchParams.get('org'),'esdc');
    await p.waitForFunction(() => document.querySelector('#main')?.firstElementChild?.tagName==='H2');
    ordered(await snapshot(p),alternative,'esdc');
    const clear=p.locator('#main > p.notice > a');
    const u=new URL(await clear.getAttribute('href'));
    assert.equal(u.searchParams.get('org'),null);
    assert.equal(u.searchParams.get('lang'),alternative);
    await clear.click();
    await p.locator('#main .cards').first().waitFor();
    ordered(await snapshot(p),alternative,'');
   }finally{await context.close();}
   const off=await b.newContext({viewport:{width,height:860},javaScriptEnabled:false});
   try{
    const p=await off.newPage();
    assert.equal((await p.goto(initial)).status(),200);
    assert.equal(await p.locator('main').count(),1);
    assert.equal(await p.locator('h1').count(),1);
    const fallback=p.locator('#systemic-start-'+lang);
    await fallback.getByRole('heading',{name:lang==='fr'?'Choisir une tâche':'Choose a task'}).waitFor();
    assert.equal(await fallback.getByRole('link').count(),5);
    const hrefs=await fallback.locator('a').evaluateAll(links=>links.map(a=>a.href));
    assert.deepEqual(hrefs.slice(0,-1),tasks.map(task=>taskHref(task,lang,base)));
    assert.equal(hrefs.at(-1),new URL('website-directory/?lang='+lang+'#browse',base).href);
    assert.equal((await p.request.get(hrefs[0])).status(),200,'first task destination exists');
    assert.equal((await p.request.get(hrefs.at(-1))).status(),200,'complete directory destination exists');
   }finally{await off.close();}
   console.log('PASS Systemic Change',lang,width,'with and without JavaScript');
  }
 }finally{ if(b)await b.close();if(serve)await new Promise(r=>server.close(r)); }
})().catch(e=>{console.error(e);process.exitCode=1;});
