const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
const model=JSON.parse(fs.readFileSync(path.join(root,'assets/workspace-data.json'),'utf8')),staff=JSON.parse(fs.readFileSync(path.join(root,'data/snps-2025-by-organization.json'),'utf8'));
const groups=[['women-femmes/','w','woman'],['communities/indigenous/','i','ind'],['accessibility-inclusion/disability-data.html','d','pwd'],['racialized-racises/','v','rac'],['communities/black/','b','black'],['pride-fierte/','lgbt','lgbt']];
const topics=['all','workforce','experience','staffing','pay','organizations','branches','sources'];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix,browser=await chromium.launch({headless:true});try{
 for(const width of [1280,390]){
  const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const page=await ctx.newPage();
  for(const [route,key,sourceGroup] of groups){
   const lang=width===390?'fr':'en',actual=route==='communities/indigenous/'&&lang==='fr'?'communities/indigenous/fr.html':route;
   await page.goto(base+actual+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:90000});
   const panel=page.locator('#gce-group-comparison-links');await panel.waitFor({state:'visible',timeout:30000});
   assert.equal(await panel.getAttribute('data-gce-group'),key);
   assert.deepEqual(await panel.locator('li[data-topic]').evaluateAll(items=>items.map(n=>n.dataset.topic)),topics);
   const routes=await panel.locator('li a').evaluateAll(items=>items.map(n=>n.href));
   for(const [i,href] of routes.entries()){if(key==='w'&&topics[i]==='pay'){assert.equal(new URL(href).hash,'#pay');continue}if(key==='lgbt'&&topics[i]==='staffing'){assert.equal(new URL(href).hash,'#staffing');continue}const u=new URL(href);assert.equal(u.searchParams.get('group'),key);assert.equal(u.searchParams.get('lang'),lang);if(topics[i]==='branches'){assert.equal(u.hash,'#department-data');assert.equal(u.searchParams.get('orgTopic'),'branches')}}
   if(['i','b'].includes(key)){
    const extra=page.locator('#gce-group-extra-evidence');await extra.waitFor({state:'visible'});await extra.locator('#gce-group-staffing-table > summary').click();await extra.locator('#gce-group-staffing-table').locator('tbody tr').first().waitFor({timeout:30000});
    const expected=Object.values(staff.orgs).filter(v=>v[sourceGroup]&&Object.values(v[sourceGroup]).some(x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x)))).length;
    assert.equal(await extra.locator('#gce-group-staffing-table').locator('tbody tr').count(),expected);
    await extra.locator('#gce-group-staffing-table').locator('select').first().selectOption('STA_13');
    await extra.locator('#gce-group-staffing-table').locator('select').nth(1).selectOption('Federal Public Service');
    const row=await extra.locator('#gce-group-staffing-table').locator('tbody tr').innerText();assert.match(row,new RegExp(String(staff.orgs['Federal Public Service'][sourceGroup].STA_13)+'%'));
    await extra.locator('#gce-group-salary-table > summary').click();await extra.locator('#gce-group-salary-table').locator('tbody tr').first().waitFor({timeout:30000}).catch(async e=>{throw Error('Salary table: '+await extra.locator('#gce-group-salary-table').innerText()+'; '+e.message)});assert.equal(await extra.locator('#gce-group-salary-table').locator('tbody tr').count(),9);
    const [dl]=await Promise.all([page.waitForEvent('download'),extra.locator('#gce-group-salary-table .gce-group-csv-download').click()]);
    const csv=fs.readFileSync(await dl.path(),'utf8');assert.match(csv,/2025/);assert.match(csv,/2017/);
   }
   await panel.locator('li[data-topic=experience] a').click();
   await page.locator('#public-survey-by-organization').waitFor({state:'visible',timeout:90000});
   assert.equal(await page.locator('#public-group-picker').inputValue(),key);assert.equal(await page.locator('#public-topic-picker').inputValue(),'experience');
   const count=Object.entries(model.EEG_DEPT).filter(([name])=>name!=='Public Service').flatMap(([name,v])=>Object.keys(model.PSES_QMETA).filter(q=>v[sourceGroup]?.[q]!==null&&v[sourceGroup]?.[q]!==undefined&&v[sourceGroup]?.[q]!==''&&Number.isFinite(Number(v[sourceGroup][q])))).length;
   const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#public-survey-by-organization .gce-download').click()]);
   const csv=fs.readFileSync(await dl.path(),'utf8');assert.equal(csv.trim().split(/\r?\n/).length,count+2,'source rows plus caption and header');
   await page.goto(base+'index.html?lang='+lang+'&group='+key+'&topic=sources#equity-data',{waitUntil:'domcontentloaded',timeout:90000});
   const collections=page.locator('#gce-raw-kind');await collections.waitFor({state:'visible',timeout:90000});
   const categories=await collections.locator('option').evaluateAll(x=>x.map(n=>n.value));
   for(const category of ['recommended','psc','women','tbs','derived','restored'])assert.ok(categories.includes(category),'keep all source collections '+key+' '+category);
   assert.equal(await collections.inputValue(),'recommended');
   const suggested=await page.locator('#gce-raw-file option').evaluateAll(x=>x.map(n=>n.textContent));
   assert.ok(suggested.length>0,'suggested group sources available');
   if(key==='lgbt')assert.ok(suggested.some(t=>/sexual orientation/i.test(t))&&suggested.some(t=>/identity/i.test(t)),'retain 2025 identity and orientation sources');
   await collections.selectOption('restored');assert.ok(await page.locator('#gce-raw-file option').count()>suggested.length||await page.locator('#gce-raw-file option').count()>0);
   await page.goto(base+'index.html?lang='+lang+'&group='+key+'&orgTopic=branches#department-data',{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(()=>document.querySelector('#org-picker')?.options.length>10);
   assert.equal(await page.locator('#org-group-picker').inputValue(),key);assert.equal(await page.locator('#org-topic-picker').inputValue(),'branches');
   console.log('PASS',key,lang,width,count,'published PSES organization/question rows');
  }
  await ctx.close();
 }
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
