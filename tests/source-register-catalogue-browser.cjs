'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,devices}=require('playwright');
const root=path.resolve(__dirname,'..'),status=JSON.parse(fs.readFileSync(path.join(root,'data/source-register-status.json'),'utf8'));
const included=status.rows.filter(x=>!x.excluded);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}fs.readFile(file,(e,b)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(b)})});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({headless:true});try{for(const [lang,options] of [['en',{viewport:{width:1366,height:900}}],['fr',{...devices['Pixel 5']}]]){
 const ctx=await browser.newContext(options),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'data-catalogue.html?lang='+lang);
 await page.waitForFunction(n=>document.querySelector('#count').textContent.includes(String(n)),included.length,{timeout:30000});
 for(const id of ['GC-0342','GC-0343','GC-0420','GC-0392','GC-0003','GC-0067']){
  await page.locator('#q').fill(id);await page.waitForFunction(()=>document.querySelectorAll('#records tr').length===1);const row=page.locator('#records tr');assert.ok(await row.locator('details a').count()>0,id+' stored links');
  const wanted=included.find(x=>x.id===id);const hrefs=await row.locator('a[href]').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  for(const h of wanted.hosted)assert.ok(hrefs.includes(h.startsWith('pses-data:')?'https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/tree/pses-data/'+h.slice(10):h),id+' '+h);
 }
 await page.locator('#q').fill('GC-0460');assert.equal(await page.locator('#records tr').count(),0,'excluded vaccination source is absent');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+3),'no page-level overflow');assert.deepEqual(errors,[]);await ctx.close();
 }console.log('PASS: source register catalogue, archived copies, branch partitions, excluded sources, English and French desktop/mobile');}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
