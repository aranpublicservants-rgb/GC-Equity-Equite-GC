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
 for(const slug of ['duty-to-accommodate','recourse']){
  await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async lang=>{
   const p=await b.newPage({viewport:{width,height:900}});try{
    await p.goto(base+''+slug+'/?lang='+lang,{waitUntil:'domcontentloaded'});
    const c=p.locator('#compare-workplace-results');
    const jump=slug==='recourse'?p.locator('#start a[href="#compare-workplace-results"]'):p.locator('.first-visit [lang="'+lang+'"] a[href="#compare-workplace-results"]');
    A.match(await jump.innerText(),lang==='fr'?/^Comparer /:/^Compare /);
    await jump.click();
    A.equal(new URL(p.url()).hash,'#compare-workplace-results');
    A.equal(new URL(p.url()).pathname,'/'+slug+'/');
    await c.locator('meter').first().waitFor({timeout:16000});
    await p.waitForFunction(()=>{const y=document.querySelector('#compare-workplace-results h3').getBoundingClientRect().top;return y>=0&&y<innerHeight;},{},{timeout:5000});
    A.deepEqual(await c.locator('meter').evaluateAll(es=>es.map(x=>x.value)),slug==='recourse'?[11,11]:[64,67]);
    const choices=c.locator('select');A.equal(await choices.count(),slug==='recourse'?2:3);
    if(slug!=='recourse'){await choices.first().selectOption('Q87');A.deepEqual(await c.locator('meter').evaluateAll(es=>es.map(x=>x.value)),[70,77]);}
    await choices.last().selectOption('Treasury Board of Canada Secretariat');
    A.deepEqual(await c.locator('meter').evaluateAll(es=>es.map(x=>x.value)),slug==='recourse'?[11,14]:[70,76]);
    const [dl]=await Promise.all([p.waitForEvent('download'),c.getByRole('button',{name:lang==='fr'?'Télécharger la comparaison (CSV)':'Download comparison (CSV)',exact:true}).click()]);
    A.equal((await fs.readFile(await dl.path(),'utf8')).split('\r\n').length,3);
    console.log('PASS',slug,width,lang);
   }finally{await p.close();}
  })));
  const fallback=await b.newPage({viewport:{width:390,height:900}});
  try{
   await fallback.route('**/pses-2024-organization-source-cells.csv',route=>route.abort());
   await fallback.goto(base+slug+'/?lang=fr#compare-workplace-results',{waitUntil:'load'});
   const panel=fallback.locator('#compare-workplace-results');
   A.equal(await panel.count(),1);
   const backup=panel.getByRole('link',{name:/Consulter les tableaux comparatifs publiés/});
   A.ok(await backup.isVisible());
   A.match(await backup.getAttribute('href'),new RegExp('lang=fr#fr-'+(slug==='recourse'?'q72':'q86')+'$'));
   A.equal(await panel.locator('select').count(),0);
   console.log('PASS deep link and French table fallback',slug);
  }finally{await fallback.close();}
 }
 await Promise.all([390,1280].map(async width=>{const p=await b.newPage({viewport:{width,height:900}});try{
  await p.goto(base+'index.html?lang=en',{waitUntil:'domcontentloaded'});
  const start=p.locator('.gce-public-start');
  for(const dest of ['recourse/','duty-to-accommodate/'])A.ok(await start.locator('a[href*="'+dest+'"]').isVisible());
  console.log('PASS independent homepage links',width);
 }finally{await p.close();}}));
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1)});
