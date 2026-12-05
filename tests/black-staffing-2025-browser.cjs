"use strict";
const A=require("node:assert/strict"), fs=require("node:fs/promises"), path=require("node:path");
const {chromium}=require("playwright");
const live=process.env.GCE_TEST_LIVE_BASE, base=live||"http://127.0.0.1:8362/";
const csvPath="assets/black-staffing-2025-organizations.csv", route="communities/black/";
const id="#black-staffing-2025", flex=[390,1280];
async function comparison(page,area,year,lang){
 const button=area.locator('#black-staffing-'+year+'-comparison-csv');
 A.equal(await button.count(),1);
 A.equal(await button.innerText(),lang==="fr"?"Télécharger cette comparaison (CSV)":"Download this comparison (CSV)");
 const [d]=await Promise.all([page.waitForEvent("download"),button.click()]);
 A.equal(d.suggestedFilename(),"gc-equity-black-staffing-"+year+"-current-comparison-"+lang+".csv");
 const payload=await fs.readFile(await d.path(),"utf8");
 A.ok(payload.startsWith("\ufeff"));
 const [header,...body]=payload.slice(1).split("\r\n").map(line=>[...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replace(/""/g,'"')));
 A.equal(header.length,year===2025?9:8);
 A.equal(header[0],lang==="fr"?"Année du sondage":"Survey year");
 A.ok(body.every(r=>r.length===header.length&&r[0]===String(year)&&r[1]===(year===2025?"GC-0165":"GC-0140")&&r[4]===(lang==="fr"?"Répondants noirs":"Black respondents")));
 return body;
}
(async()=>{
 const expected=await fs.readFile(path.join(__dirname,"..",csvPath));
 const rows=expected.toString("utf8").split("\r\n").slice(1).filter(Boolean).map(line=>line.slice(1,-1).split('","'));
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try {
  for(const lang of ["en","fr"])for(const width of flex){
   const p=await browser.newPage({viewport:{width,height:844},acceptDownloads:true,ignoreHTTPSErrors:!!live});
   try{
    const response=await p.goto(base+route+"?lang="+lang+id,{waitUntil:"domcontentloaded"});
    A.equal(response.status(),200);
    const area=p.locator(id), plot=area.locator(".black-read-chart"), select=area.locator("#black-staffing-2025-org"), table=area.locator(":scope > .black-chart-block > .tblwrap > table");
    await plot.waitFor({state:"visible"});
    A.equal(await area.locator("a[download]").count(),1);
    A.equal(await select.locator("option").count(),31);
    A.equal(await select.inputValue(),"Indigenous Services Canada");
    A.equal(await plot.locator("ol li").count(),2);
    A.match(await plot.innerText(),lang==="en"?/16\.6%[\s\S]*25\.7%/:/16,6\s*%[\s\S]*25,7\s*%/);
    A.equal(await plot.evaluate(e=>getComputedStyle(e).borderBlockStartColor),"rgb(178, 56, 68)");
    A.equal(await table.isVisible(),true);
    const got=await table.locator("tbody tr").evaluateAll(xs=>xs.map(r=>Array.from(r.cells,c=>c.textContent.trim())));
    A.equal(got.length,31);
    const index=lang==="en"?0:1;
    for(const record of rows){
     const x=got.find(r=>r[0]===record[index]);
     A.ok(x,"missing row "+record[index]);
     A.deepEqual(x.slice(1,4).map(v=>v.replace(",",".")),record.slice(4,7));
     A.equal(x[4].replace(/[\s,]/gu,""),record[7]);
    }
    A.equal(got[0][0],rows[0][index],"public-service aggregate must remain first");
    const roles=lang==="fr"?["Fonction publique fédérale","Organisme sélectionné"]:["Federal public service","Selected organization"];
    const selectRecord=name=>rows.find(x=>x[0]===name);
    const compact=x=>[x[2],x[5],x[6],x[7],x[8]];
    const expected2025=(org,role)=>["STA_14A",roles[role],org[index],org[4],org[7]];
    A.deepEqual((await comparison(p,area,2025,lang)).map(compact),[expected2025(rows[0],0),expected2025(selectRecord("Indigenous Services Canada"),1)]);
    await select.selectOption("Fisheries and Oceans Canada");
    A.match(await plot.innerText(),lang==="en"?/23\.3%/:/23,3\s*%/);
    A.deepEqual((await comparison(p,area,2025,lang)).map(compact),[expected2025(rows[0],0),expected2025(selectRecord("Fisheries and Oceans Canada"),1)]);
    await select.selectOption("Public Service Commission of Canada");
    A.match(await plot.locator("ol li").last().innerText(),/0\s*%/);
    A.equal(await plot.locator("ol li").last().locator(".black-reading-fill").evaluate(e=>e.style.width),"0%");
    A.deepEqual((await comparison(p,area,2025,lang)).map(compact),[expected2025(rows[0],0),expected2025(selectRecord("Public Service Commission of Canada"),1)]);
    await select.selectOption("");
    A.equal(await plot.locator("ol li").count(),1);
    A.deepEqual((await comparison(p,area,2025,lang)).map(compact),[expected2025(rows[0],0)]);

    const earlier=p.locator("#black-staffing-2023"), earlierSelect=earlier.locator("#black-staffing-org");
    const compactEarlier=x=>[x[2],x[5],x[6],x[7]];
    const earlierOrg=lang==="fr"?"Pêches et Océans Canada":"Fisheries and Oceans Canada";
    const earlierBase=lang==="fr"?"Fonction publique fédérale":"Federal public service";
    await earlierSelect.selectOption("Fisheries and Oceans Canada");
    A.deepEqual((await comparison(p,earlier,2023,lang)).map(compactEarlier),[
     ["STA_56",roles[0],earlierBase,"50.2"],["STA_56",roles[1],earlierOrg,"53.4"],
     ["STA_57",roles[0],earlierBase,"22.4"],["STA_57",roles[1],earlierOrg,"16.2"]
    ]);
    await earlierSelect.selectOption("Canada School of Public Service");
    const suppressed=await comparison(p,earlier,2023,lang);
    A.equal(suppressed.length,4);
    A.deepEqual(compactEarlier(suppressed[3]),["STA_57",roles[1],lang==="fr"?"École de la fonction publique du Canada":"Canada School of Public Service",lang==="fr"?"Non publié":"Not published"]);
    await earlierSelect.selectOption("");
    A.deepEqual((await comparison(p,earlier,2023,lang)).map(compactEarlier),[
     ["STA_56",roles[0],earlierBase,"50.2"],["STA_57",roles[0],earlierBase,"22.4"]
    ]);
    A.equal(await select.inputValue(),"","selects are independent across cycles");
    A.equal(await earlier.locator("tbody tr").count(),43);
    A.equal(await p.locator("#black-staffing-2023 .black-table-download").isVisible(),true);
    A.equal(await p.locator("#black-survey-chart").isVisible(),true);
    A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"page should fit phone without horizontal scrolling");
    const downloaded=p.waitForEvent("download");
    await area.locator("a[download]").click();
    const dl=await downloaded;
    A.equal(dl.suggestedFilename(),path.basename(csvPath));
    A.deepEqual(await fs.readFile(await dl.path()),expected);
    console.log("PASS Black staffing chart + 31 exact displayed 2025 rows, source CSV, 2023 and 2024 controls",lang,width);
   }finally{await p.close();}
  }
  const n=await browser.newPage({javaScriptEnabled:false,acceptDownloads:true,ignoreHTTPSErrors:!!live});
  await n.goto(base+route);
  A.equal(await n.locator("main a[href$='"+csvPath+"']").isVisible(),true);
  await n.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
