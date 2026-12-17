const assert=require("node:assert/strict"),fs=require("node:fs"),fsp=require("node:fs/promises"),http=require("node:http"),path=require("node:path");
const {chromium}=require(process.env.GC_PLAYWRIGHT||"playwright");
const root=path.resolve(process.env.GC_PREVIEW_ROOT||"."),prefix="/GC-Equity-Equite-GC/";
const reflowOnly=process.env.GC_PSES2018_REFLOW_ONLY==="1";
const jsonPath="data/wave16-pses-history-2026-12/wave16p22-summary.json";
const pagePath="public-service-employee-survey/index.html",selector="#pses-workplace-2018";
const mime={".html":"text/html",".js":"application/javascript",".mjs":"application/javascript",".json":"application/json",".csv":"text/csv",".css":"text/css",".woff2":"font/woff2",".svg":"image/svg+xml",".png":"image/png"};
const server=http.createServer((req,res)=>{
 try{
  const p=new URL(req.url,"http://127.0.0.1").pathname;
  if(/gc-0515|salary-disproportionality|departmental-edi-spending|decision-11|personnel-spending/i.test(p))return res.writeHead(404).end();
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
 const original="#gce-placed-pses-departments-2019-2024";
 const b=await chromium.launch({headless:true,...(process.env.GC_CHROMIUM?{executablePath:process.env.GC_CHROMIUM,args:["--no-sandbox","--disable-gpu","--no-zygote"]}:{})});
 const inScope=r=>new URL(r.request().url()).origin===origin;
 try{
  for(const locale of ["en","fr"])for(const width of reflowOnly?[320]:[390,1280]){
   const c=await b.newContext({locale:locale+"-CA",viewport:{width,height:850},isMobile:width<=390,hasTouch:width<=390,acceptDownloads:true,serviceWorkers:"block"});
   if(width===320)await c.addInitScript(()=>{
    const apply=()=>document.documentElement.style.setProperty("font-size","200%","important");
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",apply,{once:true});else apply();
   });
   await c.route("**/*",r=>inScope(r)?r.continue():r.abort());
   try{
    const p=await c.newPage(),host=p.locator(selector),control=host.locator("[data-workplace-2018-toggle]");
    const old=p.locator(original),detail=host.locator("[data-workplace-2018-panel]");
    const theme=detail.locator("#pses2018-theme"),q=detail.locator("#pses2018-question"),scope=detail.locator("#pses2018-organization");
    let sourceRequests=0;p.on("request",r=>{if(new URL(r.url()).pathname.endsWith(jsonPath))sourceRequests++;});
    await p.goto(base+pagePath+"?lang="+locale+original);
    await p.waitForFunction(l=>document.documentElement.lang.toLowerCase().startsWith(l),locale);
    await control.waitFor();await old.getByRole("heading",{name:/2024/}).first().waitFor();
    assert.equal(await detail.isVisible(),false);assert.equal(sourceRequests,0);
    const originalWidth=await p.evaluate(()=>document.documentElement.scrollWidth);
    if(width!==390){await control.focus();await p.keyboard.press("Enter");}else await control.tap();
    await detail.waitFor();assert.equal(await old.isVisible(),false);assert.equal(sourceRequests,1);
    assert.equal(await detail.locator('a[href^="https://www.canada.ca/"]').getAttribute("href"),locale==="fr"
      ?"https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2022-23/sondage-aupres-fonctionnaires-federaux-2022-23.html"
      :"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2022-23/2022-23-public-service-employee-survey.html");
    if(width!==390){assert(await theme.evaluate(e=>e===document.activeElement));await p.keyboard.press("Tab");assert(await q.evaluate(e=>e===document.activeElement));}
    assert.equal(await theme.locator("option").count(),4);
    assert.equal(await scope.locator("option").count(),67);
    assert.equal(await scope.inputValue(),"Public Service");
    await theme.selectOption("harassmentDiscrimination");await q.selectOption("Q64");
    const results=detail.locator("tbody tr");
    assert.equal(await results.count(),1);
    assert.match(await results.first().innerText(),locale==="fr"?/92\s*%.*Sans objet.*8\s*%/s:/92\s*%.*Not applicable.*8\s*%/s);
    await scope.selectOption("__named__");assert.equal(await results.count(),64);
    assert.equal(await results.filter({hasText:locale==="fr"?/Fonction publique fédérale \(total publié\)/:/Federal public service \(published total\)/}).count(),0);
    await scope.selectOption("Financial Consumer Agency of Canada");
    assert(await detail.getByRole("status").isVisible());
    assert.match(await detail.getByRole("status").innerText(),locale==="fr"?/n’a pas publié/:/did not release/);
    assert.equal(await detail.locator(".table-scroll").isVisible(),false);
    await scope.selectOption("Canada Revenue Agency");
    const grab=p.waitForEvent("download");await detail.locator('button[type="button"]').click();const dl=await grab;
    assert.equal(dl.suggestedFilename(),"GC-0052-2018-Q64-"+locale+".csv");
    const raw=await fsp.readFile(await dl.path(),"utf8");await dl.delete();
    assert.equal(raw.trim().split("\r\n").length,2);
    assert(raw.includes('"93","","7","27911","'+(locale==="fr"?"Sans objet":"Not applicable")+'","GC-0052"'));
    assert(raw.includes(locale==="fr"?'"Agence du revenu du Canada","2018"':'"Canada Revenue Agency","2018"'));
    assert(!raw.includes("161188"));
    const box=await detail.locator(".table-scroll").boundingBox();
    assert(box.x>=-1&&box.x+box.width<=p.viewportSize().width+1);
    if(width===320){
     assert.equal(await p.locator("html").evaluate(e=>e.style.fontSize),"200%");
     const check=await detail.evaluate(e=>({
      width:document.documentElement.scrollWidth,viewport:innerWidth,
      controls:[...e.querySelectorAll("select,button,summary")].every(x=>{const b=x.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1;})
     }));
     assert(check.controls&&check.width<=Math.max(originalWidth,check.viewport)+1,"2018 controls fit and add no global horizontal scroll");
    }
    await control.click();assert(await old.isVisible());assert(!(await detail.isVisible()));
    await control.click();assert(await detail.isVisible());assert.equal(await q.inputValue(),"Q64");assert.equal(sourceRequests,1);
    console.log("2018 Survey Explorer",locale,width,width===320?"200% text":"normal text","passed");
   }finally{await c.close();}
  }
  if(reflowOnly)return;
  const noJs=await b.newContext({javaScriptEnabled:false});
  try{
   await noJs.route("**/*",r=>inScope(r)?r.continue():r.abort());
   const p=await noJs.newPage();await p.goto(base+pagePath+"?lang=en"+selector);
   assert(await p.locator(original).isVisible());
   assert(await p.locator(selector+" [data-workplace-2018-fallback] a").isVisible());
   assert(!(await p.locator(selector+" [data-workplace-2018-toggle]").isVisible()));
  }finally{await noJs.close();}
  const off=await b.newContext({serviceWorkers:"block"});
  try{
   await off.route("**/*",r=>!inScope(r)||r.request().url().endsWith(jsonPath)?r.abort():r.continue());
   const p=await off.newPage();await p.goto(base+pagePath+"?lang=fr"+selector);
   await p.waitForFunction(()=>document.documentElement.lang.toLowerCase().startsWith("fr"));
   await p.locator(selector+" [data-workplace-2018-toggle]").click();
   await p.waitForFunction(()=>document.querySelector("#pses-workplace-2018 [data-workplace-2018-status]").textContent.includes("Impossible"));
   assert(await p.locator(original).isVisible());assert(await p.locator(selector+" [data-workplace-2018-fallback] a").isVisible());
   assert(!(await p.locator(selector+" [data-workplace-2018-panel]").isVisible()));
  }finally{await off.close();}
 }finally{await b.close();await new Promise(r=>server.close(r));}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});
