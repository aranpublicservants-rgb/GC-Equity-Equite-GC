'use strict';
// The French Indigenous tool must show the same figures as the English tool.
const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),route='communities/indigenous/';
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream'});
 fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}
});
const nums=t=>(t.match(/-?\d+(?:[.,]\d+)?/g)||[]).map(x=>x.replace(',','.'));
// numbers in a table's cells, without the question code or label cells
const grid=async(p,sel)=>p.locator(sel+' tbody tr').evaluateAll(rs=>rs.map(r=>[...r.cells].slice(1).map(c=>c.textContent.replace(/\u00a0/g,' ').trim())));
const csvOf=async(p,id)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#'+id).click()]);return fs.readFileSync(await d.path(),'utf8').split('\n').slice(1).filter(Boolean).map(l=>l.split(',').slice(-3));};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM});
 try{
  const out={};
  for(const lang of ['en','fr']){
   const p=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(base+route+(lang==='fr'?'fr.html':'')+'?lang='+lang,{waitUntil:'domcontentloaded'});
   A.equal(await p.locator('html').getAttribute('lang'),lang);
   await p.locator('#repChart svg').waitFor();
   const o={};
   o.pillars=await p.locator('#pillarBlocks table tbody tr').evaluateAll(rs=>rs.map(r=>[...r.cells].slice(1).map(c=>c.textContent.replace(/\u00a0/g,' ').trim())));
   o.repCsv=await csvOf(p,'repCsv');
   o.repFiltered=await csvOf(p,'repFilteredCsv');
   o.repSummary=nums(await p.locator('#repSummary').textContent());
   o.sub=await grid(p,'#subTable');
   o.orgs=await p.locator('#orgSel option').count();
   // ISC, one organization view
   await p.locator('#orgSel').selectOption('Indigenous Services Canada');
   o.orgIsc=await p.locator('#orgCard table').first().evaluate(t=>[...t.tBodies[0].rows].map(r=>[...r.cells].slice(1).map(c=>c.textContent.replace(/\u00a0/g,' ').trim())));
   o.orgRep=nums(await p.locator('#orgCard p').first().textContent());
   // comparison chart for Q42
   await p.locator('#cmpQ').selectOption('Q42');
   o.cmp=(await p.locator('#cmpChart svg rect title').allTextContents()).map(t=>nums(t.split(/:\s|\s:/).pop()).join(' '));
   // scan
   await p.locator('#scanMin').selectOption('5');
   o.scan=await p.locator('#scanTable tbody tr').evaluateAll(rs=>rs.map(r=>[...r.cells].slice(2).map(c=>c.textContent.replace(/\u00a0/g,' ').replace(/[^\d% ]/g,'').trim())));
   o.scanCsv=(await (async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#scanCsv').click()]);return fs.readFileSync(await d.path(),'utf8').split('\n').slice(1).filter(Boolean).length;})());
   // subgroup chart
   o.expCsv=(await (async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#expCsv').click()]);return fs.readFileSync(await d.path(),'utf8').split('\n').slice(1).filter(Boolean).map(l=>l.split(',').slice(-3));})());
   // tools French readers need
   for(const id of ['repTier','repSort','subQ','cmpQ','orgSel','scanRef','scanMin','reqOrg','reqText'])A.equal(await p.locator('#'+id).count(),1,id);
   A.equal(await p.locator('#tabbar button').count(),12);
   A.deepEqual(errors,[]);
   out[lang]=o;await p.close();
  }
  const clean=v=>JSON.parse(JSON.stringify(v).replace(/\u00a0/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/ ?%/g,'%'));
  for(const k of ['repCsv','repFiltered','repSummary','sub','orgs','orgIsc','orgRep','cmp','scan','scanCsv','expCsv']){
   A.deepEqual(clean(out.fr[k]),clean(out.en[k]),'same figures in French and English: '+k);
  }
  // pillars: same percentages and gaps per row
  A.deepEqual(clean(out.fr.pillars),clean(out.en.pillars),'same figures in French and English: pillars');
  console.log(out.en.repCsv.length,out.en.pillars.length,out.en.scan.length);A.equal(out.en.repCsv.length,56);A.equal(out.en.pillars.length,34);A.equal(out.en.scan.length,98);
  // the script data block is the same object in both files
  const grab=f=>fs.readFileSync(path.join(root,route,f),'utf8').match(/^const (DATA|PROF)=.*$/mg).join('\n');
  A.equal(grab('fr.html'),grab('index.html'),'DATA and PROF are byte-identical');
  console.log('PASS Indigenous French and English figures match');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
