/* Exercise the reported search failures through the actual modal in both languages. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.csv':'text/csv'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res)}catch{res.writeHead(404);res.end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/',browser=await chromium.launch();
 try{for(const lang of ['en','fr'])for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:850}});
  await page.goto(base+'index.html?tool=search&lang='+lang);
  const query=page.locator('#gcw-query'),results=page.locator('#gcw-search-results');await query.waitFor();
  async function search(value){await query.fill(value);await page.locator('#gcw-search-form button[type="submit"]').click();await page.waitForFunction(q=>document.querySelector('#gcw-query')?.value===q&&document.querySelectorAll('#gcw-search-results .gcw-result').length>0,value);}
  await search(lang==='fr'?'Fierté':'Pride');
  const pride=results.locator('h3 a[href*="pride-fierte/"]');await pride.first().waitFor();
  assert.match(await pride.first().innerText(),lang==='fr'?/Fierté.*2ELGBTQIA/:/Pride.*2SLGBTQIA/);
  assert.equal(new URL(await pride.first().getAttribute('href')).searchParams.get('lang'),lang==='fr'?'fr':null);
  await search('dotation');await results.locator('h3 a[href*="staffing.html"]').first().waitFor();
  const hrefs=await results.locator('h3 a').evaluateAll(aa=>aa.map(a=>a.href));assert.equal(hrefs.length,new Set(hrefs).size,'one result per destination');
  assert.ok(hrefs.some(h=>h.includes('staffing.html')),'staffing files remain discoverable');
  if(lang==='fr'){
   await search('méthodologie');await results.locator('h3 a').filter({hasText:'Méthodologie et piste de vérification'}).first().waitFor();
  }
  assert.equal(await page.locator('#gcw-dialog').evaluate(d=>d.scrollWidth>d.clientWidth+3),false,'search modal fits the viewport');
  await page.close();console.log('PASS workspace search',lang,width);
 }}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
