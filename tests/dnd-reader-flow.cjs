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
 const url=new URL('dnd/',live||'http://127.0.0.1:'+server.address().port+'/').href;
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
try{
 await Promise.all([390,1280].flatMap(w=>['en','fr'].map(async l=>{
  const p=await b.newPage({viewport:{width:w,height:900},ignoreHTTPSErrors:true,reducedMotion:'reduce'});
  try{
   if(process.env.GCE_TEST_OVERLAY)await p.route(u=>u.pathname===new URL(url).pathname,r=>r.fulfill({contentType:'text/html; charset=utf-8',path:path.join(root,'dnd/index.html')}));
   await p.goto(url+'?lang='+l,{waitUntil:'load',timeout:60000});
   await p.locator('#gce-global-shell').waitFor();
   A.equal(await p.locator('html').getAttribute('lang'),l);
   const lang=p.locator('#lang-'+l);
   const plot=lang.locator('.evidence-chart[data-chart="trend"]'), guide=lang.locator('.data-guide');
   await plot.locator('.chart-controls select').waitFor();
   await guide.locator('[data-topic]').first().waitFor();
   const chart=(await plot.locator('h3').boundingBox()).y,finder=(await guide.boundingBox()).y;
   A.ok(chart<finder && chart<(w===390?2900:1800));
   const order=await lang.locator('article > section > h2').evaluateAll(nodes=>nodes.map(n=>n.id));
   const nav=await lang.locator('.contents a[href^="#"]').evaluateAll(nodes=>nodes.map(n=>n.hash.slice(1)));
   const select=await lang.locator('.mobile-jump option').evaluateAll(nodes=>nodes.map(n=>n.value));
   for(const menu of [select,nav]) A.deepEqual(menu.filter(id=>order.includes(id)),order.filter(id=>menu.includes(id)));
   const scope=lang.locator('.scope-note');
   A.equal(await scope.locator('a').count(),3);
   await scope.locator('a').first().click();
   A.equal(new URL(p.url()).hash,l==='en'?'#who-works':'#effectif-civil');
   const group=plot.locator('.chart-controls select').first();
   const option=group.locator('option').filter({hasText:l==='en'?'Black':'noires'});
   await group.selectOption(await option.getAttribute('value'));
   const [csv]=await Promise.all([p.waitForEvent('download'),plot.locator('.chart-download button').first().click()]);
   A.match(fs.readFileSync(await csv.path(),'utf8'),/2025.{0,100}2[.,]5/);
   await guide.locator('[data-topic]').first().click();
   await guide.locator('.guide-answer').waitFor();
   console.log('PASS Defence evidence-first',w,l,'first civilian chart',Math.round(chart),'px');
  }finally{await p.close();}
 })));
}finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
