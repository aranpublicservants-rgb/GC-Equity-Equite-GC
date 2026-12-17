"use strict";
const A=require("node:assert/strict"), Fs=require("node:fs/promises");
const {createHash}=require("node:crypto"), {chromium}=require("playwright");

const fixture=process.env.GCE_FIXTURE_BASE;
const base=new URL(fixture || process.env.GCE_PRODUCTION_BASE || "");
const production="https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/";
if(fixture) A.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname), "fixture must be loopback");
else A.equal(base.href,production,"production URL must match the official published site exactly");
const htmlHash=process.env.GCE_EXPECTED_HTML_SHA256;
A.match(htmlHash || "",/^[a-f0-9]{64}$/,"pin the exact HTML bytes for this checked stage");
const sha=b=>createHash("sha256").update(b).digest("hex");
const norm=s=>String(s).replace(/\s+/gu," ").trim();
const digits=s=>String(s).replace(/\D/g,"");
const asset="assets/org-workforce-tbs.js";
const jsHash="fc2f4481f58ce0ee24a05b76ad0b75dfaa8569e8d9a9403e5ad1198985d2877e";
const id="workforce-size-employment";
const sourceId="f0d12b41-54dc-4784-ad2b-83dffed2ab84";
const dir="data/open-canada-2026-11/tbs-fps-population-2010-2026/";
const stem="population-of-the-federal-public-service-by-";
const fullPath=(series,lang)=>dir+stem+series+"-march-2026-"+lang+".csv";
const pathname=p=>new URL(p,base).pathname;
const labels={
 en:{
  title:"Workforce size and employment type",
  totals:"Download original employer totals (CSV)",
  tenure:"Download original employment type counts (CSV)",
  filtered:"Download matching rows (CSV)",
  nearby:"Where federal public servants work, by employment type",
  medianPlace:"National Capital Region (NCR)",
  indeterminate:"Indeterminate",
  ag:"Agriculture and Agri-Food Canada",
  noRows:/No published result/,
  source:"https://open.canada.ca/data/en/dataset/"+sourceId,
  full:["b8c69a374789066ad444bdb2dc1031e081ec71a6effcd950d634218e39229284","3e8ae08e4819c3f4dcdfcbc5edce4e43344e3ef51c571a51f861936945d38740"]
 },
 fr:{
  title:"Effectif et durée d’emploi",
  totals:"Télécharger les effectifs d’origine par organisme (CSV)",
  tenure:"Télécharger les effectifs d’origine par durée d’emploi (CSV)",
  filtered:"Télécharger les lignes correspondantes (CSV)",
  nearby:"Lieu de travail des fonctionnaires fédéraux, selon le type d’emploi",
  medianPlace:"Région de la capitale nationale (RCN)",
  indeterminate:"Durée indéterminée",
  ag:"Agriculture et Agroalimentaire Canada",
  noRows:/Aucun résultat publié/,
  source:"https://ouvert.canada.ca/data/fr/dataset/"+sourceId,
  full:["65c7c1acdd55e219bfa97ddb80dadfec7bab05d088ea8f54612ba904f207af91","e20affaec6ab3b99876cfaa23291653d4de1d93d3a255e32b7ffd00244d0c2b5"]
 }
};
async function viaKeyboard(page,locator) {
 A.equal(await locator.count(),1,"require exactly one matching native control");
 await locator.focus();
 const [d]=await Promise.all([page.waitForEvent("download"),locator.press("Enter")]);
 try{return {bytes:await Fs.readFile(await d.path()),name:d.suggestedFilename()};}
 finally{await d.delete();}
}
async function testCase(browser,l,width){
 const c=await browser.newContext({viewport:{width,height:820},acceptDownloads:true});
 let rejected=false,rejectLimited;
 const early429=new Promise((_,reject)=>{rejectLimited=reject;});
 // All navigation and requests stay same-origin. Do not retry a rate-limited case.
 c.on("response",response=>{
  if(rejected||response.status()!==429||new URL(response.url()).origin!==base.origin) return;
  rejected=true;
  const retryAfter=response.headers()["retry-after"]??null;
  console.error(JSON.stringify({rateLimited:true,retryAfter,url:response.url()}));
  const stop=Error("HTTP 429: stopped all remaining browser cases");
  stop.retryAfter=retryAfter; stop.temporary=true;
  rejectLimited(stop);
  void c.close().catch(()=>{});
 });
 try{
  await Promise.race([early429,(async()=>{
   await c.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(20000);
   const script=p.waitForResponse(r=>new URL(r.url()).pathname===pathname(asset));
   void script.catch(()=>{});
   const response=await p.goto(new URL("organizations.html?lang="+l+"#"+id,base).href,{waitUntil:"domcontentloaded"});
   A.equal(response.status(),200); A.equal(sha(await response.body()),htmlHash);
   const js=await script; A.equal(js.status(),200); A.equal(sha(await js.body()),jsHash);
   const locale=(lang)=>p.waitForFunction(lang=>document.documentElement.lang.toLowerCase().startsWith(lang),lang);
   await locale(l);
   const b=p.locator("#"+id), rows=b.locator("tbody tr"), filters=b.locator("select");
   await rows.first().waitFor();
   const y=filters.nth(0), employer=filters.nth(1), t=labels[l];
   const sectionIds=["wave5-silos","work-location-tenure",id,"wave7-reports"];
   A.deepEqual(await p.locator(sectionIds.map(x=>"#"+x).join(",")).evaluateAll(xs=>xs.map(x=>x.id)),sectionIds);
   A.equal(await b.count(),1);A.equal(await b.getByRole("table").count(),1);
   A.equal(await filters.count(),3); A.equal(await y.inputValue(),"2026");A.equal(await rows.count(),93);
   A.equal(norm(await b.getByRole("heading",{level:2}).innerText()),t.title);
   const box=await b.boundingBox(); A.ok(box&&box.width<=width+1,"new reader fits its viewport");
   A.equal(await b.locator('a:not([download])').filter({hasText:/Source/}).first().getAttribute("href"),t.source);
   const old=p.locator("#work-location-tenure"), oldPlace=old.locator("#work-location-place");
   A.equal(await old.count(),1);A.equal(norm(await old.getByRole("heading",{level:2}).innerText()),t.nearby);
   await old.locator("tbody tr").first().waitFor();
   A.equal(await old.locator("#work-location-year").inputValue(),"2026");
   A.equal(await old.locator("tbody tr").count(),69);
   await oldPlace.selectOption({label:t.medianPlace});
   A.equal(await old.locator("tbody tr").count(),5);
   A.equal(digits(await old.locator("tbody tr").filter({hasText:t.indeterminate}).locator("td").last().innerText()),"133072");
   A.equal(await rows.count(),93,"neighbor filter must not change this table");
   const yData=await viaKeyboard(p,b.getByRole("link",{name:t.totals,exact:true}));
   const nData=await viaKeyboard(p,b.getByRole("link",{name:t.tenure,exact:true}));
   A.deepEqual([sha(yData.bytes),sha(nData.bytes)],t.full);
   A.equal(yData.name,fullPath("department-or-agency",l).split("/").at(-1));
   A.equal(nData.name,fullPath("department-and-tenure",l).split("/").at(-1));
   const matching=()=>b.getByRole("button",{name:labels[l].filtered,exact:true});
   await employer.selectOption("Assisted Human Reproduction Canada");
   A.equal(await rows.count(),0);A.match(await b.getByRole("status").innerText(),t.noRows);
   A.ok(await matching().isDisabled(),"unlisted organization is not zero or an exportable row");
   await y.selectOption("2010");
   A.equal(await rows.count(),1);A.equal(digits(await rows.first().locator("td").nth(1).innerText()),"14");
   await employer.selectOption("Agriculture and Agri-Food Canada");
   A.equal(await rows.count(),1);A.equal(digits(await rows.first().locator("td").nth(1).innerText()),"6938");
   const breakdown=filters.nth(2);
   await breakdown.selectOption("Alberta");
   await b.getByRole("heading",{name:l==="fr"?"Effectif selon le lieu de travail":"Workforce size by work location",exact:true}).waitFor();
   await rows.first().waitFor();
   A.equal(await rows.count(),1);
   A.equal(digits(await rows.first().locator("td").last().innerText()),"523");
   const loc=await viaKeyboard(p,matching());
   A.equal(loc.name,"tbs-workforce-location-2010-"+l+".csv");
   A.match(loc.bytes.toString("utf8"),/"523"/);
   await breakdown.selectOption("tenure");
   await b.getByRole("heading",{name:t.title,exact:true}).waitFor();
   const d=await viaKeyboard(p,matching());
   A.equal(d.name,"tbs-workforce-size-employment-type-2010-"+l+".csv");
   A.equal(d.bytes.subarray(0,3).toString("hex"),"efbbbf");
   const csv=d.bytes.toString("utf8").trimEnd().split(/\r?\n/);
   A.equal(csv.length,2);A.match(csv[1],/"6938"/);A.ok(csv[1].includes(t.ag));
   const other=l==="en"?"fr":"en", actual=p.locator("#gce-global-shell .gce-global-language:visible");
   const toggle=await actual.count()?actual:p.locator("#gcw-lang:visible");
   A.equal(await toggle.count(),1,"require current shared language control");
   await toggle.focus();await toggle.press("Enter");await locale(other);
   await b.getByRole("heading",{name:labels[other].title,exact:true}).waitFor();
   A.equal(await employer.inputValue(),"Agriculture and Agri-Food Canada"); A.equal(await y.inputValue(),"2010");
   A.equal(norm(await rows.first().locator("th").innerText()),labels[other].ag);
   A.equal(norm(await old.getByRole("heading",{level:2}).innerText()),labels[other].nearby);
   const switched=await viaKeyboard(p,b.getByRole("button",{name:labels[other].filtered,exact:true}));
   A.match(switched.bytes.toString("utf8"),/"6938"/);A.ok(switched.bytes.toString("utf8").includes(labels[other].ag));
   console.log(JSON.stringify({fixture:Boolean(fixture),lang:l,width,defaultRows:93,adjacent699Rows:69,adjacentNcr:133072,caseAbsentNotZero:true,headcount2010:6938,sourceHashes:t.full,nativeFilteredSHA256:sha(d.bytes),switchedFilteredSHA256:sha(switched.bytes),pass:true}));
  })()]);
 } finally{await c.close().catch(()=>{});}
}
(async()=>{
 const launch={headless:true,chromiumSandbox:true,executablePath:process.env.CHROMIUM};
 if(!fixture&&process.env.HTTPS_PROXY) launch.proxy={server:process.env.HTTPS_PROXY};
 const browser=await chromium.launch(launch);
 try {
  // One context at a time, stop at the first failed or rate-limited case.
  for(const lang of ["en","fr"]) for(const width of [320,390,1280]) await testCase(browser,lang,width);
 } finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=e.temporary?75:1;});
