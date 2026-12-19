'use strict';
const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript; charset=utf-8','.json':'application/json','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=new URL('isc/',live||'http://127.0.0.1:'+server.address().port+'/').href;
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
try{await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async l=>{
 const p=await b.newPage({viewport:{width,height:900},ignoreHTTPSErrors:true,reducedMotion:'reduce'});
 try{
  if(process.env.GCE_TEST_OVERLAY)await p.route(x=>x.pathname===new URL(url).pathname,r=>r.fulfill({contentType:'text/html; charset=utf-8',path:path.join(root,'isc/index.html')}));
  await p.goto(url+'?lang='+l+'&iscqa=patched',{waitUntil:'load',timeout:60000});
  await p.locator('#gce-global-shell').waitFor();
  const lang=p.locator('#lang-'+l),guide=l==='en'?'data-guide':'guide-donnees', who=l==='en'?'who-works':'qui-travaille';
  A.equal(await p.locator('html').getAttribute('lang'),l);
  const title=await lang.locator('h1').boundingBox();
  A.ok(title.y<850,JSON.stringify(title));
  const order=await lang.locator('article > section > h2').evaluateAll(nodes=>nodes.map(n=>n.id));
  const select=await lang.locator('.mobile-jump option').evaluateAll(nodes=>nodes.map(n=>n.value));
  const nav=await lang.locator('.contents li a[href^="#"]').evaluateAll(nodes=>nodes.map(n=>n.hash.slice(1)));
  // Shared scripts may add related links, but the original static headings must stay in order in both menus.
  A.deepEqual(select.filter(id=>order.includes(id)),order.filter(id=>select.includes(id)));
  A.deepEqual(nav.filter(id=>order.includes(id)),order.filter(id=>nav.includes(id)));
  // ISC benchmark: exact eight-category sequence, with every existing section still present.
  const benchmark=l==='en'?["at-a-glance","who-works","hiring","experience","harassment","accommodation","recourse","branches","promised","planned","accessibility-plan","missing","actions","data-guide","data-library","publications","requests","sources"]:["apercu","qui-travaille","embauche","experience-fr","harcelement","mesures-adaptation","recours","unites","promesses","plans","plan-accessibilite","manquant","agir","guide-donnees","bibliotheque","publications-fr","demandes","sources-fr"];
  A.deepEqual(order.filter(id=>benchmark.includes(id)),benchmark);
  A.equal(await lang.locator('.isc-benchmark-nav > li').count(),8);
  A.equal(await lang.locator('.isc-benchmark-nav details > summary').count(),4);
  A.equal(await lang.locator('.mobile-jump optgroup').count(),4);
  A.ok(order.indexOf(who)<order.indexOf(guide));
  A.ok(order.indexOf(guide)<order.indexOf(l==='en'?'data-library':'bibliotheque'));
  const relatedIds=['equity-explorer/','racialized-employees/'];
  for(const id of relatedIds){
   const link=lang.locator('a[href*="/isc/'+id+'"]');
   A.equal(await link.count(),1);
   A.ok(new URL(await link.getAttribute('href'),url).pathname.endsWith('/isc/'+id));
   if(l==='fr')A.equal(new URL(await link.getAttribute('href')).searchParams.get('lang'),'fr');
  }
  const group=lang.locator('.guide-group');await group.selectOption('Black');
  await lang.locator('.guide-topic').selectOption('all');
  const data=lang.locator('.isc-guide-answer table');await data.waitFor({timeout:25000});
  A.match(await data.innerText(),l==='en'?/4\.5%/:/4,5 %/);
  const blackRows=data.locator('[data-isc-result]');
  const blackHistory=blackRows.filter({hasText:'GC-0061'});
  await blackHistory.first().waitFor({timeout:25000});
  A.equal(await blackHistory.count(),15);
  const blackStaffing=blackRows.filter({hasText:'GC-0140'});
  await blackStaffing.first().waitFor({timeout:25000});
  A.equal(await blackStaffing.count(),1);
  A.equal(await blackRows.filter({hasNotText:/GC-0061|GC-0140/}).count(),39);
  A.match(await data.innerText(),/26\s*%/);
  A.equal(await lang.locator('section[aria-labelledby="'+who+'"] .isc-detail-body').isVisible(),false);
  const [unified]=await Promise.all([p.waitForEvent('download'),lang.locator('.guide-download').click()]);
  const unifiedCsv=fs.readFileSync(await unified.path(),'utf8');
  A.match(unifiedCsv,/STA_14A/);
  A.match(unifiedCsv,/GC-0061[^\r\n]*2022–23/);
  A.match(unifiedCsv,/"STA_57"[^\r\n]*"30\.3"[^\r\n]*"133"/);
  for(const [key,rate,n] of [['Black','30.3',133],['Arab','22.8',40],['Latin American','30.3',47],['South Asian','26.5',159],['subgroup:Chinese','22.6',104],['subgroup:Filipino','12.7',38]]){
   await group.selectOption(key);
   const row=data.locator('[data-isc-result]').filter({hasText:'GC-0140'});
   await row.first().waitFor({timeout:25000});
   A.equal(await row.count(),1);
   const result=await row.locator('td').nth(0).innerText();
   A.ok(result.replace(/[\s\u00a0\u202f]/g,'').includes((l==='en'?rate:rate.replace('.',','))+'%'));
   A.ok(result.includes(String(n)));
   A.match(result,l==='en'?/weighted survey base/:/base pondérée du sondage/);
   A.doesNotMatch(await row.locator('td').nth(1).innerText(),/%/);
  }
  for(const [key,rate,n] of [['Hearing disability','44.3',50],['Mental health-related disability','25.8',316],['Mobility Disability','27.3',58],['Seeing disability','37.3',44],['Sensory or environmental disability','33.3',108]]){
   await group.selectOption(key==='Mobility Disability'?'subgroup:Mobility':'breakdown:GC-0167:'+key);
   const historical=data.locator('[data-isc-result]').filter({hasText:'GC-0142'});
   await historical.waitFor({timeout:25000});
   A.equal(await historical.count(),1);
   const result=await historical.locator('td').nth(0).innerText();
   A.ok(result.replace(/[\s\u00a0\u202f]/g,'').includes((l==='en'?rate:rate.replace('.',','))+'%'));
   A.ok(result.includes(String(n)));
   A.doesNotMatch(await historical.locator('td').nth(1).innerText(),/%/);
   A.match(await historical.locator('details p').textContent(),l==='fr'?/sa définition peut avoir changé/:/not proof that its definition stayed the same/);
   A.ok(await data.locator('[data-isc-result]').filter({hasText:'GC-0167'}).count()>0);
  }
  const [disabilityCsv]=await Promise.all([p.waitForEvent('download'),lang.locator('.guide-download').click()]);
  const disability=fs.readFileSync(await disabilityCsv.path(),'utf8');
  A.match(disability,/"STA_57"[^\r\n]*GC-0142[^\r\n]*"2023","33.3"/);
  A.match(disability,/GC-0167[^\r\n]*2025/);
  await group.selectOption('breakdown:GC-0167:Dexterity disability');
  A.equal(await data.locator('[data-isc-result]').filter({hasText:'GC-0142'}).count(),0);
  A.ok(await data.locator('[data-isc-result]').filter({hasText:'GC-0167'}).count()>0);
  await group.selectOption('Another sexual orientation');
  A.equal(await data.locator('[data-isc-result]').filter({hasText:'GC-0161'}).count(),7);
  A.equal(await data.locator('th[scope=rowgroup]').count(),3);
  A.match(await data.innerText(),l==='en'?/weighted survey base/:/base pondérée du sondage/);
  A.match(await data.innerText(),/GC-0161/);
  A.equal(await group.locator('option[value="subgroup:Mobility"]').count(),1);
  A.equal(await group.locator('option[value="breakdown:disability-type:Mobility"],option[value="breakdown:GC-0167:Mobility Disability"]').count(),0);
  await group.selectOption('subgroup:Mobility');
  await lang.locator('.guide-topic').selectOption('representation');
  A.equal(await data.locator('[data-isc-result]').count(),1);
  A.match(await data.innerText(),l==='en'?/1\.3%/:/1,3 %/);
  await lang.locator('.guide-topic').selectOption('all');
  A.equal(await group.inputValue(),'subgroup:Mobility');
  await group.selectOption('First Nation');
  A.match(await data.innerText(),l==='en'?/18\.4%/:/18,4 %/);
  A.match(await data.innerText(),/GC-0166/);
  await group.selectOption('workforce:Japanese');
  A.equal(await data.locator('[data-isc-result]').count(),5);
  A.match(await data.innerText(),l==='en'?/Suppressed/:/Supprimé/);
  A.equal(await lang.locator('.isc-master-reveal').getAttribute('aria-expanded'),'false');
  await lang.locator('.isc-master-reveal').click();
  await lang.locator('section[aria-labelledby="'+who+'"] .isc-detail-toggle').click();
  const [csv]=await Promise.all([p.waitForEvent('download'),lang.locator('section[aria-labelledby="'+who+'"] .table-tools button').first().click()]);
  const downloaded=fs.readFileSync(await csv.path(),'utf8');
  A.match(downloaded, l==='en'?/Black employees.{0,40}380/:/Personnes noires.{0,40}380/);
  console.log('PASS',width,l,'title',Math.round(title.y),'px, filtered data and CSV');
 }finally{await p.close();}
})))}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
