'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://l').pathname));
 if(!f.startsWith(root))return res.writeHead(403).end();try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}});
const parse=t=>{const rows=[];let r=[],c='',q=false;t=t.replace(/^\ufeff/,'');for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}else if(ch==='\n'){r.push(c.replace(/\r$/,''));rows.push(r);r=[];c=''}else c+=ch}return rows.slice(1);};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/isc/';
 // source integrity: extracts equal the retained ISC source rows, blanks stay blank
 for(const [csv,src] of [['racialized-employees/isc-snps-2021-visible-minorities.csv','data/source-f5061dc91470.csv.gz'],['employees-with-disabilities/isc-snps-2021-disability.csv','data/source-d42ff91ccded.csv.gz']]){
  const rows=parse(fs.readFileSync(path.join(root,'isc',csv),'utf8')).filter(r=>r.length>8);
  const raw=require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,'isc',src))).toString('utf8');
  A.equal(rows.length,parse(raw).filter(r=>r.length>8).length,'row count');
  A.ok(rows.some(r=>r[7]===''&&r[9].startsWith('Not published')),'suppressed rows kept blank');
  A.ok(rows.every(r=>(r[7]===''&&r[8]==='')||(r[7]!==''&&r[8]!=='')));
  A.ok(!rows.some(r=>/black|noir/i.test(r[3])),'no Black subgroup in 2021');
 }
 const b=await chromium.launch();
 try{
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const ctx=await b.newContext({viewport:{width,height:900},acceptDownloads:true}),p=await ctx.newPage(),errs=[];
   p.on('pageerror',e=>errs.push(e.message));
   const fr=lang==='fr';
   for(const [route,expectGroups] of [['racialized-employees/',3],['employees-with-disabilities/',3]]){
    await p.goto(base+route+'?lang='+lang,{waitUntil:'networkidle'});
    const host=p.locator('#staffing-2021');await host.waitFor();
    await host.locator('.scroll-table > table').first().waitFor({state:'attached'});
    A.equal(await host.locator('.scroll-table > table').first().locator('thead th').count(),1+expectGroups*2);
    A.ok(/2021/.test(await host.locator('h3').textContent()));
    const first=await host.locator('select option').count();A.ok(first>60,'questions listed');
    const [dl]=await Promise.all([p.waitForEvent('download'),host.getByRole('button',{name:/Download this table|Télécharger ce tableau/}).click()]);
    A.match(dl.suggestedFilename(),/^isc-snps-2021-.*-(en|fr)\.csv$/);
    const text=fs.readFileSync(await dl.path(),'utf8');
    const lines=text.trim().split(/\r?\n/);A.equal(lines.length-1,await host.locator('.scroll-table > table').first().locator('tbody tr').count());
    A.equal(await host.locator('a[download]').count(),1);
    A.ok(await p.locator('html').getAttribute('lang').then(l=>l.startsWith(lang)));
    A.ok((await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))<=1,'no horizontal overflow '+route+lang+width);
    A.ok(/2021/.test(await p.locator('main, body').first().innerText()));
   }
   // Black page: comparison groups stay separate; no 2021 Black table
   await p.goto(base+'black-employees/'+(fr?'fr.html':'')+'?lang='+lang,{waitUntil:'networkidle'});
   const t=p.locator('[data-content="experience"] table');await t.waitFor();
   const heads=await t.locator('thead th').allTextContents();
   A.equal(heads.length,7);A.match(heads[2],fr?/ne sont pas noirs/:/not Black/);A.match(heads[3],fr?/ensemble/i:/All ISC respondents/);
   const rows=await t.locator('tbody tr').count();A.ok(rows>=2);
   const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('[data-content="experience"] button').first().click()]);
   const csv=fs.readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/);A.equal(csv.length-1,rows);A.equal(csv[0].split('","').length,7);
   A.equal(await p.locator('#staffing-2021').count(),0);
   A.match(await p.locator('#staffing-survey').innerText(),/2021/);
   A.deepEqual(errs,[]);
   await ctx.close();
  }
  console.log('PASS ISC 2021 extracts, Black comparison groups, downloads, EN/FR, 390 and 1280');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
