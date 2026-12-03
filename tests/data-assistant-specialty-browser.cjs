const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');const F=require(root+'/gc-data-assistant-formats.js');const catalogue=require(root+'/assets/assistant-catalogue.json');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');const s=fs.statSync(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','content-length':s.size});fs.createReadStream(file).pipe(res);}catch{res.writeHead(404);res.end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({...(process.env.GCE_CHROMIUM_EXECUTABLE?{executablePath:process.env.GCE_CHROMIUM_EXECUTABLE}:{}),headless:true});
 try{
 const routes=catalogue.datasets.filter(e=>F.route(e,'en'));
 assert.equal(routes.filter(e=>F.route(e,'en').kind==='workbook').length,6);
 assert.equal(routes.filter(e=>F.route(e,'en').kind==='dfo').length,2);
 assert.equal(F.route({...routes[0],path:'data/other.xlsx'},'en'),null);
 for(const [lang,width] of [['en',1366],['fr',390]]){
 const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});const p=await ctx.newPage();p.setDefaultTimeout(18000);
 for(const e of routes){
  const view=F.route(e,lang),loc=new URL(base);loc.hash='data-assistant';loc.searchParams.set('lang',lang);loc.searchParams.set('gcaDataset',e.id);
  loc.searchParams.set('gcaScope',view.kind==='dfo'?'org':'public');
  if(view.kind==='dfo')loc.searchParams.set('gcaOrg',e.organizationScope);
  await p.goto(loc.href,{waitUntil:'domcontentloaded'});
  const target=p.locator('[data-dataset="'+e.id+'"] a').filter({hasText:lang==='fr'?/Parcourir ce classeur|Ouvrir le tableau du sondage du MPO/:/Browse this workbook|Open DFO survey table/});
  const expected=new URL(view.path,base);if(lang==='en')expected.searchParams.delete('lang');assert.equal(await target.getAttribute('href'),expected.href);
  await target.click();
  if(view.kind==='workbook'){
   await p.locator('#table tbody tr').first().waitFor();
   const selected=p.locator('#sheet');const choices=await selected.locator('option').count();assert(choices>0);
   if(choices>1){await selected.selectOption({index:choices-1});await p.locator('#table tbody tr').first().waitFor();const sheet=await selected.locator('option:checked').innerText();assert.equal(new URL(p.url()).searchParams.get('sheet'),sheet);await p.reload({waitUntil:'domcontentloaded'});await p.locator('#table tbody tr').first().waitFor();assert.equal(await selected.locator('option:checked').innerText(),sheet);}
   assert.equal(await p.locator('#title').innerText(),e[lang]);
   assert.equal(await p.locator('#original').getAttribute('href'),e.path);
   assert.equal(await p.locator('#publisher').getAttribute('href'),e.source);
   await p.locator('#search').fill('!no-match-for-specialty-fixture!');assert.equal(await p.locator('#export').isEnabled(),false);
   await p.locator('#search').fill('');
   const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);assert(fs.statSync(await dl.path()).size>4);
   assert.equal(new URL(await p.locator('#back').evaluate(x=>x.href)).searchParams.get('gcaDataset'),e.id);
  }else{
   const library=p.locator('.library[data-lang="'+lang+'"]');
   await library.locator('.record-table tbody tr').first().waitFor();
   assert.equal(await library.locator('.dataset-picker').inputValue(),new URL(view.path,base).searchParams.get('dataset'));
   assert(await library.locator('button.download-rows').isEnabled());
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'reflow '+view.kind+' '+lang);
  console.log('PASS',lang,width,e.id,view.kind);
 }
 await ctx.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
