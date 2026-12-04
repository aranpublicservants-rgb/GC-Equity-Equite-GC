'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
const model=JSON.parse(fs.readFileSync(path.join(root,'assets/workspace-data.json'),'utf8'));
const staff=JSON.parse(fs.readFileSync(path.join(root,'data/snps-2025-by-organization.json'),'utf8'));
const groups=[['w','woman'],['i','ind'],['d','pwd'],['v','rac'],['b','black'],['lgbt','lgbt']];
const has=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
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
   const count=Object.entries(model.EEG_DEPT).filter(([n])=>n!=='Public Service').reduce((sum,[n,v])=>sum+Object.keys(model.PSES_QMETA).filter(q=>has(v[group]?.[q])).length,0);
   if(count){const [dl]=await Promise.all([page.waitForEvent('download'),survey.locator('.gce-download').click()]);const csv=fs.readFileSync(await dl.path(),'utf8');assert.equal(csv.trim().split(/\r?\n/).length,count+2);}
   else assert.equal(await survey.locator('table').count(),0);
   const staffing=page.locator('#public-staffing-survey-by-organization');await staffing.waitFor();
   const n=Object.entries(staff.orgs).filter(([name])=>!['Federal Public Service','Public Service'].includes(name)).reduce((sum,[name,v])=>sum+Object.keys(staff.questions).filter(q=>has(v[group]?.[q])).length,0);
   if(n){const [dl]=await Promise.all([page.waitForEvent('download'),staffing.locator('.gce-download').click()]);assert.equal(fs.readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/).length,n+2);}
   else assert.equal(await staffing.locator('table').count(),0);
   console.log('PASS group',key,lang,width,count,n);
  }
  await page.goto(base+'index.html?lang='+lang+'&group=b&topic=sources#equity-data',{waitUntil:'domcontentloaded'});
  const collections=page.locator('#gce-raw-kind');await collections.waitFor({timeout:90000});
  const categories=await collections.locator('option').evaluateAll(xs=>xs.map(x=>x.value));
  for(const c of ['recommended','psc','women','tbs','derived','restored'])assert.ok(categories.includes(c));
  await collections.selectOption('restored');assert.ok(await page.locator('#gce-raw-file option').count()>0);
  await ctx.close();
 }
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
