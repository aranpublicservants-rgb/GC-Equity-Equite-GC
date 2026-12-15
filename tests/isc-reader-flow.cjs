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
  A.ok(order.indexOf(who)<order.indexOf(guide));A.ok(order.indexOf(guide)>order.indexOf(l==='en'?'data-library':'bibliotheque'));
  const hiring=l==='en'?'hiring':'embauche';
  A.equal(order.indexOf(hiring),order.indexOf(who)+1,'Hiring follows workforce representation in both languages');
  const relatedIds=['equity-explorer/','racialized-employees/'];
  for(const id of relatedIds){
   const link=lang.locator('a[href*="/isc/'+id+'"]');
   A.equal(await link.count(),1);
   A.ok(new URL(await link.getAttribute('href'),url).pathname.endsWith('/isc/'+id));
   if(l==='fr')A.equal(new URL(await link.getAttribute('href')).searchParams.get('lang'),'fr');
  }
  const group=lang.locator('.guide-group');await group.selectOption('Black');
  await lang.locator('[data-guide-topic="representation"]').click();
  const data=lang.locator('.isc-guide-answer table');await data.waitFor({timeout:25000});
  A.match(await data.innerText(),l==='en'?/4\.5%/:/4,5 %/);
  const [csv]=await Promise.all([p.waitForEvent('download'),lang.locator('section[aria-labelledby="'+who+'"] .table-tools button').first().click()]);
  const downloaded=fs.readFileSync(await csv.path(),'utf8');
  A.match(downloaded, l==='en'?/Black employees.{0,40}380/:/Personnes noires.{0,40}380/);
  console.log('PASS',width,l,'title',Math.round(title.y),'px, filtered data and CSV');
 }finally{await p.close();}
})))}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
