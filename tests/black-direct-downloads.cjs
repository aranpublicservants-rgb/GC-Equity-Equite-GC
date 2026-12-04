'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'};res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
for(const [width,lang] of [[1280,'en'],[390,'fr']]){
const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true}),page=await ctx.newPage();
await page.goto('http://127.0.0.1:'+server.address().port+prefix+'communities/black/?lang='+lang);
await page.waitForSelector('#deptCmpOut .black-table-download');await page.locator('#dcmp1').selectOption({index:1});
const out=page.locator('#deptCmpOut'),button=out.locator('.black-table-download');
assert.equal(await button.count(),1);
assert.equal(await button.innerText(),lang==='fr'?'Télécharger le tableau affiché (CSV)':'Download displayed table (CSV)');
const expected=await out.locator('table').evaluate(t=>[Array.from(t.tHead.rows[t.tHead.rows.length-1].cells),...Array.from(t.tBodies).flatMap(b=>Array.from(b.rows).map(r=>Array.from(r.cells)))].map(r=>r.map(c=>{let s=c.textContent.trim();if(/^\s*[=+@]/.test(s)||/^\s*-(?!\d+(?:[.,]\d+)?$)/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n'));
const [dl]=await Promise.all([page.waitForEvent('download'),button.click()]);
assert.equal(dl.suggestedFilename(),'gc-equity-black-department-comparison-'+lang+'.csv');
assert.equal(fs.readFileSync(await dl.path(),'utf8'),'\ufeff'+expected);
assert.ok(await page.locator('#content .black-table-download').count()>1);await ctx.close();
}
console.log('PASS bilingual direct Black employee table and selected-comparison exports');
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
