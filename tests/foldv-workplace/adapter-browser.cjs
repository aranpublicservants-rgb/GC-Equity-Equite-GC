const assert=require("node:assert/strict"),fs=require("node:fs"),fsp=require("node:fs/promises"),http=require("node:http"),path=require("node:path");
const {chromium}=require(process.env.GC_PLAYWRIGHT||"playwright");
const root=path.resolve(process.env.GC_PREVIEW_ROOT||"."),prefix="/GC-Equity-Equite-GC/";
const csvPath="data/wave8-pses-data-2026-12/pses-2024-official-languages-foldv-by-department.csv";
const pagePath="public-service-employee-survey/index.html",selector="#wave8-pses-data";
const mime={".html":"text/html",".js":"application/javascript",".mjs":"application/javascript",".json":"application/json",".csv":"text/csv",".css":"text/css",".woff2":"font/woff2",".svg":"image/svg+xml",".png":"image/png"};
const server=http.createServer((req,res)=>{
 try{
  const p=new URL(req.url,"http://127.0.0.1").pathname;
  if(req.method!=="GET"||!p.startsWith(prefix))return res.writeHead(404).end();
  let rel=decodeURIComponent(p.slice(prefix.length));if(!rel||rel.endsWith("/"))rel+="index.html";
  if(!rel||rel.split("/").some(x=>x.startsWith("."))||rel.includes("\\"))return res.writeHead(404).end();
  const file=path.join(root,rel),bytes=fs.readFileSync(file);
  res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream","Cache-Control":"no-store"}).end(bytes);
 }catch(_){if(!res.headersSent)res.writeHead(404);res.end();}
});
async function run(){
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 const base="http://127.0.0.1:"+server.address().port+prefix,origin=new URL(base).origin;
 const b=await chromium.launch({headless:true,...(process.env.GC_CHROMIUM?{executablePath:process.env.GC_CHROMIUM,args:["--no-sandbox","--disable-gpu","--no-zygote"]}:{})});
 try{
  for(const locale of ["en","fr"])for(const width of [390,1280]){
   const c=await b.newContext({locale:locale+"-CA",viewport:{width,height:850},isMobile:width===390,hasTouch:width===390,acceptDownloads:true,serviceWorkers:"block"});
   await c.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   try{
    const p=await c.newPage(),host=p.locator(selector),control=host.locator("[data-foldv-switch]");
    const old=host.locator("[data-foldv-original]"),detail=host.locator("[data-foldv-enhanced]");
    const org=detail.locator("#foldv-workplace-org"),q=detail.locator("#foldv-workplace-question");
    let sourceRequests=0;p.on("request",r=>{if(new URL(r.url()).pathname.endsWith(csvPath))sourceRequests++;});
    await p.goto(base+pagePath+"?lang="+locale+selector);
    await p.waitForFunction(x=>document.documentElement.lang.toLowerCase().startsWith(x),locale);
    await control.waitFor();await old.waitFor();
    const originalHeading=old.getByRole("heading",{name:locale==="fr"?/première langue officielle/i:/first official language/i});
    await originalHeading.waitFor();assert(!await detail.isVisible());assert.equal(sourceRequests,0);
    if(width===1280){await control.focus();await p.keyboard.press("Enter");}else await control.tap();
    await detail.waitFor();assert(!await old.isVisible());assert.equal(sourceRequests,1);
    assert.equal(await detail.locator('a[href^="https://open.canada.ca/data/"]').getAttribute("href"),"https://open.canada.ca/data/"+locale+"/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f");
    if(width===1280)assert.equal(await org.evaluate(e=>e===document.activeElement),true);
    assert.equal(await org.locator("option").count(),71);
    assert.equal(await org.locator('option[value="00"]').count(),0);
    await org.selectOption("32");
    const rows=detail.locator("tbody tr");
    assert.equal(await rows.count(),6);
    assert.equal(await rows.filter({hasText:locale==="fr"?"Non publié":"Not published"}).count(),2);
    assert.equal(await rows.filter({hasText:/0\s*%/}).filter({hasText:/\b10\b/}).count(),1);
    const heading=detail.locator("#foldv-workplace-wording");
    assert.match(await heading.innerText(),locale==="fr"?/comment est votre santé mentale/:/how is your mental health/);
    const button=detail.locator('button[type="button"]');
    async function downloadCheck(id,question){
     const event=p.waitForEvent("download");await button.click();const dl=await event;
     assert.equal(dl.suggestedFilename(),"GC-0081-"+id+"-"+question+"-"+locale+".csv");
     const raw=await fsp.readFile(await dl.path(),"utf8");
     assert.equal(raw.trim().split("\r\n").length,7);
     for(const row of raw.trim().split("\r\n").slice(1)){
      assert(row.startsWith('"2024","'+id+'",'));assert(row.includes(',"'+question+'",'));
     }
     await dl.delete();return raw;
    }
    const ac=await downloadCheck("32","Q77");
    assert(ac.includes('"0","10","GC-0081",""'));
    assert(ac.includes('"","","GC-0081","'+(locale==="fr"?"Non publié":"Not published")+'"'));
    await org.selectOption("17");await q.selectOption("Q81");
    assert.match(await heading.innerText(),locale==="fr"?/milieu de travail est sain/:/would describe my workplace/);
    await downloadCheck("17","Q81");
    const box=await detail.locator(".table-scroll").boundingBox(),vp=p.viewportSize();
    assert(box.x>=-1&&box.x+box.width<=vp.width+1,"focusable results table region extends beyond viewport");
    await control.click();await originalHeading.waitFor();assert(!await detail.isVisible());
    await control.click();await detail.waitFor();assert.equal(await org.inputValue(),"17");assert.equal(await q.inputValue(),"Q81");assert.equal(sourceRequests,1);
    console.log("FOLDV independent reader",locale,width,"passed");
   }finally{await c.close();}
  }
  const noJs=await b.newContext({javaScriptEnabled:false});
  try{
   await noJs.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const p=await noJs.newPage();await p.goto(base+pagePath+"?lang=en"+selector);
   assert(await p.locator(selector+" [data-foldv-original]").isVisible());
   assert(await p.locator(selector+' a[href$="pses-2024-official-languages-foldv-by-department.csv"]').isVisible());
   assert(!(await p.locator(selector+" [data-foldv-switch]").isVisible()));
   assert(!(await p.locator(selector+" [data-foldv-enhanced]").isVisible()));
  }finally{await noJs.close();}
  const off=await b.newContext({serviceWorkers:"block"});
  try{
   await off.route("**/*",r=>new URL(r.request().url()).origin!==origin||r.request().url().endsWith(csvPath)?r.abort():r.continue());
   const p=await off.newPage();await p.goto(base+pagePath+"?lang=fr"+selector);
   await p.locator(selector+" [data-foldv-switch]").click();
   await p.waitForFunction(()=>document.querySelector("#wave8-pses-data [data-foldv-status]").textContent.includes("n’ont pas pu"));
   assert(await p.locator(selector+" [data-foldv-original]").isVisible());
   assert(!(await p.locator(selector+" [data-foldv-enhanced]").isVisible()));
  }finally{await off.close();}
 }finally{await b.close();await new Promise(r=>server.close(r));}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});
