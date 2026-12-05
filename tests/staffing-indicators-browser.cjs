const A=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs/promises');
const http=require('node:http'),path=require('node:path'),root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{try{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)){res.writeHead(404).end();return;}
 if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');
 const body=await fs.readFile(f),mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv'};
 res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(body);
}catch{res.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const b=await chromium.launch({args:['--no-sandbox'],...(process.env.GCE_TEST_CHROMIUM?{executablePath:process.env.GCE_TEST_CHROMIUM}:{})});try{
 for(const route of ['staffing.html#staffing-performance','explorer.html#flows','youth-and-students/#youth-staffing-indicators']){
  await Promise.all([[390,'en'],[1360,'fr']].map(async ([width,lang])=>{
   const page=await b.newPage({viewport:{width,height:850},acceptDownloads:true});try{
    const [path,hash]=route.split('#');await page.goto(base+path+'?lang='+lang+'#'+hash,{waitUntil:'domcontentloaded'});
    const panel=page.locator('.gce-drf');await panel.locator('[data-source="GC-0258"] table').first().waitFor({timeout:12000});
    A.equal(await panel.locator('article[data-source]').count(),path.startsWith('youth')?1:3);
    const i9=panel.locator('[data-source="GC-0258"]');A.match(await i9.locator('table').first().innerText(),/52[.,]2/);
    const d=i9.locator(':scope > details');await d.locator('summary').click();await d.locator(':scope > label > select').selectOption('2023-2024');
    A.equal(await d.locator(':scope > .table-scroll tbody tr').count(),16);const [dl]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:lang==='fr'?'Télécharger le tableau affiché (CSV)':'Download displayed table (CSV)',exact:true}).click()]);
    A.equal((await fs.readFile(await dl.path(),'utf8')).split('\r\n').length,17);
    A.match(await panel.locator('p').first().innerText(),lang==='fr'?/ministère/:/departments/);
    if(!path.startsWith('youth')) A.match(await panel.locator('[data-source="GC-0259"] table').first().innerText(),/1834[\s\S]*69[.,]1/);
    console.log('PASS',route,lang,width);
   }finally{await page.close();}
  }));
 }
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1)});
