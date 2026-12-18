const OVERLAY={}; // After the four scoped candidate edits are materialized.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),fsp=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const {chromium}=require(process.env.GC_PLAYWRIGHT||'playwright');
const root=path.resolve(process.env.GC_PREVIEW_ROOT||'.'), prefix='/GC-Equity-Equite-GC/';
const dataPath='data/pses-2022-23/workload-comparisons.json', mapPath='data/pses-2022-23/workload-organization-routing.json';
const bytes=p=>p in OVERLAY?Buffer.from(OVERLAY[p]):fs.readFileSync(path.join(root,p));
const data=JSON.parse(bytes(dataPath)), routeMap=JSON.parse(bytes(mapPath));
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.csv':'text/csv'};
const server=http.createServer((req,res)=>{
  const raw=new URL(req.url,'http://127.0.0.1').pathname;
  if(req.method!=='GET'||!raw.startsWith(prefix))return res.writeHead(404).end();
  let p=decodeURIComponent(raw.slice(prefix.length)); if(p.endsWith('/')||!p)p+='index.html';
  if(!p||p.split('/').some(x=>x==='..'||x.startsWith('.'))||p.includes('\\'))return res.writeHead(404).end();
  try{const body=bytes(p);res.writeHead(200,{'Content-Type':(mime[path.extname(p)]||'application/octet-stream'), 'Cache-Control':'no-store'});res.end(body);}
  catch(_){if(!res.headersSent)res.writeHead(404);res.end();}
});
async function run(){
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const b=await chromium.launch({headless:true, ...(process.env.GC_CHROMIUM?{executablePath:process.env.GC_CHROMIUM,args:['--no-sandbox','--disable-gpu','--no-zygote']}:{} )});
 try{
  const cases=[...['cra/','dfo/','isc/','communications-security-establishment/'].flatMap(route=>['en','fr'].flatMap(lang=>[390,1280].map(width=>({route,lang,width})))),
   ...['en','fr'].flatMap(lang=>[390,1280].map(width=>({route:'public-service-employee-survey/',lang,width,national:true}))),
   {route:'dnd/',lang:'en',width:390,hold:true}];
  for(const {route,lang,width,national,hold} of cases){
   const ctx=await b.newContext({locale:lang+'-CA',viewport:{width,height:875},hasTouch:width===390,isMobile:width===390,acceptDownloads:true,serviceWorkers:'block'});
   try{
    const origin=new URL(base).origin;await ctx.route('**/*',x=>new URL(x.request().url()).origin===origin?x.continue():x.abort());
    const page=await ctx.newPage(),l=lang==='fr'?1:0;
    const select='#pses-2022-23-workload';
    // On the ISC reader, the saved Employee Experience link opens the detailed evidence.
    const detail=['isc/','dfo/'].includes(route)?(l?'#experience-fr':'#experience'):'';
    const loc=route+'?lang='+lang+(national?select:detail);
    const routingReceipt=hold?page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/'+mapPath)):null;
    const valueRequests=[];page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/'+dataPath))valueRequests.push(r.url());});
    const state=await page.goto(new URL(loc,base).href,{waitUntil:'domcontentloaded'});assert.equal(state.status(),200);
    await page.waitForFunction(l=>document.documentElement.lang.toLowerCase().startsWith(l),lang);
    if(hold){
     const response=await routingReceipt;assert.equal(response.status(),200);await response.finished();
     await page.waitForLoadState('networkidle');
     assert.equal(await page.locator('script[data-gce-department-workload]').count(),0);
     assert.equal(await page.locator('[id^=gc0053-department-workload]').count(),0);
     assert.equal(valueRequests.length,0);console.log('Held DND loaded route manifest but no GC-0053 values or UI');continue;
    }
    if(national){
     const v=page.locator(select),q=v.locator(select+'-question'),scope=v.locator(select+'-scope');
     await q.waitFor();
     assert.equal(await v.locator('tbody tr').count(),1);assert.match(await v.locator('tbody').innerText(),/73\s*%/);
     await q.selectOption('Q72b');assert.match(await v.locator('tbody').innerText(),/27\s*%/);
     await scope.selectOption('organizations');assert.equal(await v.locator('tbody tr').count(),66);
     console.log('Explorer baseline',lang,width);continue;
    }
    const code=routeMap.byPath[route],expected=data.rows.find(x=>x.organizationCode===code);
    const host=page.locator('#gc0053-department-workload'+(l?'-fr':''));
    await host.waitFor({state:'visible'}); assert.equal(await host.locator('tbody tr').count(),2);
    const scopes=await host.evaluate((x,l)=>{
     const sect=x.closest('section').parentElement,heading=sect.querySelector(':scope > h2');
     return {anchor:heading?.id,position:heading?.compareDocumentPosition(x), regionFits:x.querySelector('[role=region]').getBoundingClientRect().right<=innerWidth+1, pageWidth:document.documentElement.scrollWidth, viewWidth:innerWidth};
    },l);
    assert.equal(scopes.anchor,l?'experience-fr':'experience'); assert(scopes.position&4);
    assert(scopes.regionFits,'new table extends beyond viewport');
    const format=new Intl.NumberFormat(lang+'-CA');
    for(const [i,q] of ['Q17','Q72b'].entries()){
     const actual=host.locator('tbody tr').nth(i).locator('td');
     assert.equal((await actual.nth(1).innerText()).replace(/\s/g,''),format.format(expected[q].publishedPercent)+'%');
     assert.equal((await actual.nth(2).innerText()).replace(/\s/g,''),format.format(expected[q].publishedRoundedResponseCount).replace(/\s/g,''));
    }
    const links=host.getByRole('link'),target=new URL(await links.nth(1).getAttribute('href'));
    assert.equal(target.searchParams.get('lang'),lang);
    assert.equal(target.searchParams.get('psesWorkOrganization'),expected.organizationName[l]);assert.equal(target.hash,select);
    const pending=page.waitForEvent('download');await links.nth(2).click();const dl=await pending;
    assert.equal(dl.suggestedFilename(),'GC-0053-organization-'+code+'.csv');
    const csv=await fsp.readFile(await dl.path(),'utf8');
    assert.equal(csv.trim().split('\r\n').length,3);
    for(const q of ['Q17','Q72b'])assert(csv.includes('"'+q+'"')&&csv.includes('"'+expected[q].publishedPercent+'","'+expected[q].publishedRoundedResponseCount+'"'));
    await dl.delete();
    console.log('Scoped profile',route,lang,width,code,scopes);
   }finally{await ctx.close();}
  }
 }finally{await b.close();await new Promise(r=>server.close(r));}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});
