'use strict';
const { chromium }=require('playwright'), A=require('node:assert/strict'), fs=require('node:fs/promises');
const http=require('node:http'),path=require('node:path');
const allowed=new Set(['where-data-agree.html','where-data-agree.js','data/where-data-agree.json','gc-shared-shell.css','gc-shared-shell.js','gc-workspace.css','gc-workspace.js','assets/data-visuals.js','assets/data-visuals.css']);
const root=path.resolve(__dirname,'..'), types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
 const f=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
 if(req.method!=='GET'||!allowed.has(f)){res.writeHead(404).end();return;}
 try{const body=await fs.readFile(path.join(root,f));res.writeHead(200,{'Content-Type':types[path.extname(f)]+'; charset=utf-8','Cache-Control':'no-store'}).end(body);}
 catch{res.writeHead(404).end();}
});
let base;
function csv(text){return text.replace(/^\ufeff/,'').split(/\r?\n/).filter(Boolean).map(line=>{const cells=[];let v='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(q&&line[i+1]==='"'){v+='"';i++;}else q=!q;}else if(c===','&&!q){cells.push(v);v='';}else v+=c;}cells.push(v);return cells;});}
const n=s=>s.replace(/\s+/g,' ').trim();
(async()=>{
 await new Promise((ok,bad)=>server.listen(0,'127.0.0.1',ok).once('error',bad));
 base='http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{for(const lang of ['en','fr'])for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:844},acceptDownloads:true,serviceWorkers:'block'});
  await p.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await p.goto(base+'where-data-agree.html?lang='+lang+'#gaps');
  await p.locator('#wda-gap-group option').first().waitFor({state:'attached'});
  const get=()=>p.locator('#wda-gap-body tr th').allTextContents();
  const download=async (name,count)=>{
    const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#wda-gap-csv').click()]);
    A.equal(d.suggestedFilename(),name); const [head,...rows]=csv(await fs.readFile(await d.path(),'utf8'));
    A.equal(rows.length,count); if(lang==='fr') A.equal(head[0],'Organisation');else A.equal(head[0],'Organization');
    A.deepEqual(rows.map(r=>n(r[0])),(await get()).map(n));
    A.match(n(rows[0][0]),lang==='fr'?/Ensemble de la fonction publique/:/Public service as a whole/);
    return rows;
  };
  await p.selectOption('#wda-gap-group','black');await p.selectOption('#wda-gap-q','Q65');
  await p.selectOption('#wda-gap-show','grew');
  await download('where-data-agree-gaps-black-Q65.csv',3);
  await p.locator('#wda-gap-head [data-sort="name"]').click();
  await download('where-data-agree-gaps-black-Q65.csv',3);
  await p.locator('#wda-gap-head [data-sort="name"]').click();
  await download('where-data-agree-gaps-black-Q65.csv',3);
  await p.selectOption('#wda-gap-show','all');
  const all=await download('where-data-agree-gaps-black-Q65.csv',43);
  A.ok(all.some(r=>r.includes('0'))&&all.some(r=>r.includes('')));
  await p.selectOption('#wda-gap-group','pwd');await p.selectOption('#wda-gap-show','shrank');
  await download('where-data-agree-gaps-pwd-Q65.csv',2);
  A.equal(await p.inputValue('#wda-gap-show'),'shrank');
  console.log('PASS selected table, exact scope, current order, preserved benchmark',lang,width);
  await p.close();
  const staffingPage=async()=>{
    const page=await b.newPage({viewport:{width,height:844},acceptDownloads:true,serviceWorkers:'block'});
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    await page.goto(base+'where-data-agree.html?lang='+lang+'#staffing');
    await page.locator('#wda-staff-group option').first().waitFor({state:'attached'});
    return page;
  };
  let sp=await staffingPage();
  const tableNumber=text=>{
    const s=n(text);
    if(!s||/^(Not published|Non publié|Not available|Non disponible)$/.test(s))return '';
    return Number(s.replace(/[\s%]/g,'').replace('−','-').replace(lang==='fr'?',':/,/g,lang==='fr'?'.':''));
  };
  const staffing=async (g,q)=>{
    const displayed=await sp.locator('#wda-staff-body tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent)));
    const [d]=await Promise.all([sp.waitForEvent('download'),sp.locator('#wda-staff-csv').click()]);
    A.equal(d.suggestedFilename(),'where-data-agree-staffing-'+g+'-'+q+'.csv');
    const [head,...rows]=csv(await fs.readFile(await d.path(),'utf8'));
    A.equal(head[0],lang==='fr'?'Organisation':'Organization');
    A.deepEqual(rows.map(r=>[n(r[0]),...r.slice(1).map(v=>v===''?'':Number(v))]),
      displayed.map(r=>[n(r[0]),...r.slice(1).map(tableNumber)]));
    A.match(rows[0][0],lang==='fr'?/Ensemble de la fonction publique/:/Public service as a whole/);
    return rows;
  };
  await sp.selectOption('#wda-staff-group','woman'); await sp.selectOption('#wda-staff-q','STA_01E');
  const original=await staffing('woman','STA_01E'); A.equal(original.length,69);
  A.ok(original.some(r=>r.slice(1).includes(''))&&original.some(r=>r.slice(1).includes('0')));
  await sp.locator('#wda-staff-head [data-ssort="name"]').click();
  const az=await staffing('woman','STA_01E');
  await sp.locator('#wda-staff-head [data-ssort="name"]').click();
  const za=await staffing('woman','STA_01E');
  A.notDeepEqual(az.map(r=>r[0]),za.map(r=>r[0]));
  A.deepEqual([...az].sort(),[...original].sort()); A.deepEqual([...za].sort(),[...original].sort());
  await sp.close();
  sp=await staffingPage();
  await sp.locator('#wda-staff-head [data-ssort="change"]').click();
  await staffing('woman','STA_01E');
  await sp.selectOption('#wda-staff-group','pwd'); await sp.selectOption('#wda-staff-q','STA_01A');
  await staffing('pwd','STA_01A');
  await sp.close();
  console.log('PASS staffing CSV rows, values and visible order in each sort and after filter changes',lang,width);
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
