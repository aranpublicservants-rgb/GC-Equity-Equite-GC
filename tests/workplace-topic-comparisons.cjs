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
    if(slug==='duty-to-accommodate'){
     const layout=await p.evaluate(()=>{
      const first=document.querySelector('.first-visit'),title=document.querySelector('#top h1');
      const ids=[...document.querySelectorAll('#content > section[id]')].map(s=>s.id);
      const aux=document.querySelector('.section-descriptions');
      return {titleBeforeShortcuts:!!(title.compareDocumentPosition(first)&Node.DOCUMENT_POSITION_FOLLOWING),ids,optionalCards:aux.matches('details:not([open])'),descAfterAudit:!!(document.querySelector('#accessibility').compareDocumentPosition(aux)&Node.DOCUMENT_POSITION_FOLLOWING)};
     });
     A.equal(layout.titleBeforeShortcuts,true);
     A.deepEqual(layout.ids.filter(x=>['evidence','employees','accessibility'].includes(x)),['employees','evidence','accessibility']);
     A.equal(layout.optionalCards,true);
     A.equal(layout.descAfterAudit,true);
     const audience=p.locator('.first-visit [lang="'+lang+'"]');
     for(const target of ['employees','medical','privacy','unresolved','compare-workplace-results','accessibility']){
      A.ok(await audience.locator('[href="#'+target+'"]').isVisible(),'missing direct shortcut: '+target);
     }
     await p.locator('.gce-section-menu').waitFor({state:'attached'});
     for(const target of ['evidence','employees','accessibility','official']){
      await p.locator('.gce-section-menu nav a[href="#'+target+'"]').waitFor({state:'attached'});
     }
     A.equal(await p.locator('header.top nav>a:visible').count(),0);
    }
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
 await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async lang=>{const p=await b.newPage({viewport:{width,height:900}});try{
  await p.goto(base+'index.html?lang='+lang,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
  const start=p.locator('.gce-launch-tools .gce-launch-grid > section').first();
  A.ok(await start.isVisible());
  const targets=['recourse/','duty-to-accommodate/'];
  const checkLinks=async scope=>{
   A.equal(await scope.locator('details').count(),0);
   for(const dest of targets){
    const link=scope.locator('a[href*="'+dest+'"]');
    A.equal(await link.count(),1);
    A.ok(await link.isVisible());
    const to=new URL(await link.getAttribute('href'),base);
    A.equal(to.pathname,new URL(dest==='recourse/'&&lang==='fr'?'recourse/fr/':dest,base).pathname);
    A.equal(to.searchParams.get('lang'),lang);
   }
  };
  await checkLinks(start);
  const legacy=p.locator('#gce-legacy-home-links');
  A.equal(await legacy.evaluate(panel=>panel.open),width>=1050);
  if(width<1050)await legacy.locator(':scope > summary').click();
  await legacy.locator('.gce-hub-resources .gce-sidebar-theme > summary').click();
  A.equal(await legacy.locator('.gce-sidebar-theme[open]').count(),1);
  const oldLane=legacy.locator('.gce-public-lane[aria-labelledby="gce-public-lane-resources"]');
  A.equal(await oldLane.count(),1);
  for(const dest of targets){
   const link=oldLane.locator('a').filter({hasText:dest==='recourse/'?(lang==='fr'?/^Recours, plaintes et délais$/:/^Recourse, complaints and deadlines$/):(lang==='fr'?/^Obligation d’adaptation$/:/^Duty to Accommodate$/)});
   A.equal(await link.count(),1);
   A.ok(await link.isVisible());
   A.equal(new URL(await link.getAttribute('href'),base).pathname,new URL(dest==='recourse/'&&lang==='fr'?'recourse/fr/':dest,base).pathname);
  }
  A.equal(await oldLane.locator('details').count(),0);
  console.log('PASS independent homepage links and optional directory preserved',width,lang);
 }finally{await p.close();}})));
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1)});
