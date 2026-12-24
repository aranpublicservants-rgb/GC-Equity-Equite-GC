'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
const model=JSON.parse(fs.readFileSync(path.join(root,'assets/workspace-data.json'),'utf8'));
const staff=JSON.parse(fs.readFileSync(path.join(root,'data/snps-2025-by-organization.json'),'utf8'));
const groups=[['w','woman'],['i','ind'],['d','pwd'],['v','rac'],['b','black'],['lgbt','lgbt']];
const has=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
// Excel-friendly exports have a caption, a heading row and quoted cells.
const dataRows=csv=>csv.trim().split(/\r?\n/).slice(2).map(line=>
 [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replace(/""/g,'"')));
const rate=v=>has(v)?Number(v):null;
const outputRate=text=>/^-?\d+(?:[.,]\d+)?\s*%$/.test(text)?Number(text.replace('%','').replace(',','.').trim()):null;
const question=label=>label.split(' · ')[0];
const tuples=rows=>rows.map(row=>JSON.stringify(row)).sort();
async function checkBlackFlow(page, origin, language) {
  const assert = require('node:assert/strict');
  const fs = require('node:fs/promises');
  const fr = language === 'fr';
  const values = fr ? ['5,1 %','6,4 %','5,8 %','4 %'] : ['5.1%','6.4%','5.8%','4%'];
  const blackLabel = fr ? 'Employés noirs' : 'Black employees';
  const url = new URL('index.html?topic=workforce&lang='+language+'#equity-data', origin);
  await page.goto(url.href, {waitUntil:'domcontentloaded'});
  const card = page.locator('section#public-workforce-flow');
  await card.locator('tbody tr').last().waitFor({state:'visible'});
  const group = page.locator('#public-group-picker');
  const read = () => card.locator('tbody tr').evaluateAll(rr => rr.map(r => Array.from(r.cells, c => c.textContent.trim())));
  const csv = async () => {
    const button = card.locator('button.gce-download[data-file="public-workforce-flow"]');
    const [file] = await Promise.all([page.waitForEvent('download'), button.press('Enter')]);
    assert.equal(file.suggestedFilename(), 'public-workforce-flow.csv');
    return (await fs.readFile(await file.path(),'utf8')).replace(/^\uFEFF/, '').split('\r\n');
  };
  assert.equal(await group.inputValue(),'all');
  assert.deepEqual(model.FLOW25.black,{rep:5.1,h:6.4,p:5.8,s:4});
  assert.notDeepEqual(model.FLOW25.v,model.FLOW25.black);
  const all = await read();
  assert.equal(all.length,5);
  assert.deepEqual(all[4],[blackLabel,...values]);
  assert.equal((await csv())[6], all[4].map(v => '"'+v+'"').join(','));
  await group.selectOption('b');
  assert.deepEqual(await read(),[[blackLabel,...values]]);
  assert.deepEqual((await csv()).slice(2),[all[4].map(v => '"'+v+'"').join(',')]);
  await group.selectOption('v');
  assert.deepEqual(await read(),[all[3]]);
  assert.notDeepEqual(all[3].slice(1),all[4].slice(1));
  assert.equal(await page.locator('#public-topic-picker').inputValue(),'workforce');
  assert.equal(new URL(page.url()).hash,'#equity-data');
}

(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix,browser=await chromium.launch({headless:true});try{
 for(const [width,lang] of [[1280,'en'],[390,'fr']]){
  const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});const page=await ctx.newPage();
  for(const [key,group] of groups){
   const groupRoute={w:'women-femmes/',i:lang==='fr'?'communities/indigenous/fr.html':'communities/indigenous/',d:'accessibility-inclusion/disability-data.html',v:'racialized-racises/',b:'communities/black/',lgbt:'pride-fierte/'}[key];
   await page.goto(base+groupRoute+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:90000});
   const groupPanel=page.locator('#gce-group-comparison-links');
   await groupPanel.waitFor({state:'visible',timeout:30000});
   assert.equal(await groupPanel.count(),1);assert.equal(await groupPanel.getAttribute('data-gce-group'),key);
   assert.equal(await groupPanel.getAttribute('lang'),lang);
   await groupPanel.locator('summary').click();
   const groupLinks=await groupPanel.locator('li a').evaluateAll(xs=>xs.map(a=>a.href));
   assert.equal(groupLinks.length,4);
   const branch=new URL(groupLinks[3]);assert.equal(branch.searchParams.get('group'),key);assert.equal(branch.searchParams.get('lang'),lang);assert.equal(branch.searchParams.get('orgTopic'),'branches');assert.equal(branch.hash,'#department-data');
   assert.equal(new URL(groupLinks[0]).searchParams.get('topic'),'experience');
   assert.equal(await groupPanel.evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);

   await page.goto(base+'index.html?lang='+lang+'&group='+key+'&topic=experience#equity-data',{waitUntil:'domcontentloaded',timeout:90000});
   const survey=page.locator('#public-survey-by-organization');await survey.waitFor({state:'visible',timeout:90000});
   assert.equal(await page.locator('#public-group-picker').inputValue(),key);
   assert.equal(await page.locator('#org-group-picker').inputValue(),key);
   const expectedSurvey=Object.entries(model.EEG_DEPT).filter(([n])=>n!=='Public Service')
    .flatMap(([n,v])=>Object.keys(model.PSES_QMETA).filter(q=>has(v[group]?.[q]))
     .map(q=>[q,rate(model.PSES_DEPT[n]?.[q]),rate(v[group][q])]));
   const count=expectedSurvey.length;
   if(count){
    const [dl]=await Promise.all([page.waitForEvent('download'),survey.locator('.gce-download').click()]);
    const rows=dataRows(fs.readFileSync(await dl.path(),'utf8'));
    assert.equal(rows.length,count);
    assert.ok(rows.every(r=>r.length===4&&r[0]&&outputRate(r[3])!==null));
    assert.deepEqual(tuples(rows.map(r=>[question(r[1]),outputRate(r[2]),outputRate(r[3])])),tuples(expectedSurvey));
   } else assert.equal(await survey.locator('table').count(),0);
   const staffing=page.locator('#public-staffing-survey-by-organization');await staffing.waitFor();
   const expectedStaffing=Object.entries(staff.orgs).filter(([name])=>!['Federal Public Service','Public Service'].includes(name))
    .flatMap(([,v])=>Object.keys(staff.questions).filter(q=>has(v[group]?.[q]))
     .map(q=>[q,rate(v.all?.[q]),rate(v[group][q])]));
   const n=expectedStaffing.length;
   if(n){
    const [dl]=await Promise.all([page.waitForEvent('download'),staffing.locator('.gce-download').click()]);
    const rows=dataRows(fs.readFileSync(await dl.path(),'utf8'));
    assert.equal(rows.length,n);
    assert.ok(rows.every(r=>r.length===5&&r[0]&&r[2]&&outputRate(r[4])!==null));
    assert.deepEqual(tuples(rows.map(r=>[question(r[1]),outputRate(r[3]),outputRate(r[4])])),tuples(expectedStaffing));
   } else {
    assert.equal(await staffing.locator('table').count(),0);
    if(key==='lgbt')assert.equal(await staffing.locator('a[href*="pride-fierte"]').getAttribute('href'),'pride-fierte/?lang='+lang+'#staffing');
   }
   console.log('PASS group',key,lang,width,count,n);
  }
  await page.goto(base+'index.html?lang='+lang+'&group=b&topic=sources#equity-data',{waitUntil:'domcontentloaded'});
  const collections=page.locator('#gce-raw-kind');await collections.waitFor({timeout:90000});
  const categories=await collections.locator('option').evaluateAll(xs=>xs.map(x=>x.value));
  for(const c of ['recommended','psc','women','tbs','derived','restored'])assert.ok(categories.includes(c));
  await collections.selectOption('restored');assert.ok(await page.locator('#gce-raw-file option').count()>0);
  await ctx.close();
 }
 // Regression: the actual shared module must have JavaScript MIME, and an
 // unavailable CTA module must not block independent dashboards or manufacture zeros.
 for(const [width,lang] of [[1280,'en'],[390,'fr']]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  try{
   const moduleResponse=await context.request.get(base+'assets/cta-source-projection.js');
   assert.equal(moduleResponse.status(),200);assert.match(moduleResponse.headers()['content-type'],/javascript/i);
   let blocked=0,rawFallback=0;
   await context.route('**/assets/cta-source-projection.js*',route=>{blocked++;return route.abort();});
   await context.route('**/data/call-to-action-letters.json*',route=>{rawFallback++;return route.abort();});
   const page=await context.newPage();
   await page.goto(base+'index.html?lang='+lang+'&group=b#equity-data',{waitUntil:'domcontentloaded',timeout:90000});
   const survey=page.locator('#public-survey-by-organization');await survey.waitFor({state:'visible',timeout:90000});
   assert.equal(await page.locator('#public-group-picker').inputValue(),'b');
   assert.ok(await survey.locator('table tbody tr').count()>0,'independent verified survey remains visible');
   const staffing=page.locator('#public-staffing-survey-by-organization');await staffing.waitFor({state:'visible',timeout:90000});
   assert.ok(await staffing.locator('table tbody tr').count()>0,'independent staffing remains visible');
   assert.ok(await page.locator('#org-picker option').evaluateAll(xs=>xs.some(o=>o.value==='Indigenous Services Canada')),'verified organization picker remains available');
   for(const id of ['#public-cta','#public-cta-orgs']){
    const cta=page.locator(id);await cta.waitFor({state:'visible'});
    assert.match(await cta.innerText(),lang==='fr'?/temporairement indisponible/:/temporarily unavailable/);
    assert.equal(await cta.locator('table,.gce-download').count(),0,'unverified CTA never renders figures or export');
   }
   assert.ok(blocked>0,'test actually blocked the new module');assert.equal(rawFallback,0,'no raw unverified CTA fallback');
   console.log('PASS exact CTA module MIME and failure isolation',lang,width);
  }finally{await context.close()}
 }
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  const touch=width===390;
  const ctx=await browser.newContext({viewport:{width,height:900},isMobile:touch,hasTouch:touch,acceptDownloads:true,serviceWorkers:'block'});
  try{
   const host=new URL(base).origin;
   await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());
    return u.origin===host&&(u.protocol==='blob:'||['GET','HEAD'].includes(r.request().method()))?r.continue():r.abort();
   });
   await checkBlackFlow(await ctx.newPage(),base,lang);
   console.log('PASS Black workforce flow, both filters and CSVs',lang,width);
  }finally{await ctx.close()}
 }
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
