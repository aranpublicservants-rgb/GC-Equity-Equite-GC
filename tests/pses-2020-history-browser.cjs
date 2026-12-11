/* Local-only browser proof for the exact historical reader. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const { chromium } = require("playwright");

const args = process.env.TEST_BASE;
if (!args || new URL(args).hostname !== "127.0.0.1") throw Error("Use a local fixture at 127.0.0.1.");
const base = new URL(args);
const root = path.resolve(__dirname, "..");
const d = require(path.join(root, "data/pses-history/pses-2020-confirmed-equity-results.json"));
const assetUrl = "https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/department-evidence.js";
const sourceDigest = "d3fcf2721e72c147049ded58b3d9c5d1479eb4a11ef6887c329596e9dd767b75";

async function rows(reader, group, topic, lang) {
  function fmt(n) {
    return n === null ? lang === "fr" ? "Non publié" : "Not published"
      : new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {style:"percent",maximumFractionDigits:0}).format(n / 100);
  }
  const wants = d.groups[group].results.filter(([code]) => d.questions[code][4] === topic);
  const got = await reader.locator("tbody tr").evaluateAll(trs => trs.map(tr => [
    tr.dataset.question, tr.cells[0].firstElementChild.textContent, tr.cells[0].querySelector("small").textContent, tr.cells[1].textContent
  ]));
  const i = lang === "fr" ? 1 : 0;
  assert.deepEqual(got,wants.map(([code,num])=>[code,d.questions[code][i],d.questions[code][2+i],fmt(num)]));
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME,headless:true,chromiumSandbox:true});
  try {
    for (const width of [320,390,1280]) for (const lang of ["en","fr"]) {
      const c = await browser.newContext({viewport:{width,height:850},colorScheme:"dark",acceptDownloads:true});
      await c.route("**/*",route => {
        const u = new URL(route.request().url());
        if (u.origin === base.origin) return route.continue();
        if (u.origin+u.pathname === assetUrl) {
          return route.fulfill({path:path.join(root,"systemic-change/department-evidence.js"),contentType:"text/javascript"});
        }
        return route.abort();
      });
      const p=await c.newPage();
      await p.goto(new URL("equity-history/?lang="+lang+"#pses-2020-equity",base).href,{waitUntil:"domcontentloaded"});
      const reader=p.locator("#pses-2020-equity"), gs=reader.locator("[data-p20-group]"), ts=reader.locator("[data-p20-topic]");
      await gs.waitFor({state:"visible"});
      assert.equal(await p.locator("html").getAttribute("lang"),lang);
      assert.equal(await gs.locator("option").count(),28);
      assert.equal(await ts.locator("option").count(),10);
      assert.deepEqual([await gs.inputValue(),await ts.inputValue()],["0","6"]);
      await rows(reader,0,6,lang);
      assert.match(await reader.locator('tr[data-question="Q64m"] td').textContent(),/^0/);
      await gs.selectOption("3");
      await rows(reader,3,6,lang);
      assert.match(await reader.locator('tr[data-question="Q62"] td').textContent(),/^17/);
      assert.equal(await reader.locator('tr[data-question="Q64m"] td').textContent(),lang==="fr"?"Non publié":"Not published");
      const a=reader.locator("[data-p20-download]");
      await a.focus();
      const pending=p.waitForEvent("download");
      await p.keyboard.press("Enter");
      const file=await pending;
      assert.equal(file.suggestedFilename(),"pses-2020-gc-0051-group-4-topic-7-"+lang+".csv");
      const csv=fs.readFileSync(await file.path(),"utf8");
      assert.match(csv,/"GC-0051","d3fcf2721e72c147049ded58b3d9c5d1479eb4a11ef6887c329596e9dd767b75".*"Black","G42".*"Q62".*"17","published"/);
      assert.match(csv,/"Black","G55".*"Q64m".*"","not_published"/);
      assert.equal(csv.trim().split("\r\n").length,17);
      assert.equal(await reader.locator("[data-p20-questionnaire]").getAttribute("href").then(s=>new URL(s).pathname.split("/")[1]),lang);
      const original=reader.locator("[data-p20-source]");
      await original.focus();
      const download=p.waitForEvent("download");
      await p.keyboard.press("Enter");
      const source=await download;
      assert.equal(crypto.createHash("sha256").update(fs.readFileSync(await source.path())).digest("hex"),sourceDigest);
      await ts.selectOption("5");
      await rows(reader,3,5,lang);
      assert.equal(await reader.locator(".fake-chart,canvas").count(),0);
      assert(await reader.locator("table").evaluate(t=>t.scrollWidth<=t.clientWidth+1&&t.getBoundingClientRect().right<=innerWidth+1));
      assert(await gs.evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1));
      assert.equal(await p.locator('#secnav a[href="#pses-2020-equity"]').count(),1);
      for(const sel of ["#wave6-hist","#wave7-reports","#timeline","#builder","#pses-2019-equity"]){
        assert.equal(await p.locator(sel).count(),1);
      }
      await gs.selectOption("2");
      await ts.selectOption("1");
      assert.equal(await reader.locator('tr[data-question="Q33"]').count(),0);
      await ts.selectOption("7");
      assert.equal(await reader.locator('tr[data-question="Q45"]').count(),0);
      await gs.selectOption("3");
      await ts.selectOption("9");
      assert.match(await reader.locator('tr[data-question="Q82"] td').textContent(),/^84/);
      assert.match(await reader.locator('tr[data-question="Q82"] th').textContent(),/COVID-19/);
      await ts.selectOption("5");
      const other=lang==="fr"?"en":"fr";
      const toggler = p.locator(".gce-global-language:visible, #langbtn:visible").first();
      await toggler.click();
      await p.waitForFunction(l=>document.documentElement.lang===l,other);
      assert.deepEqual([await gs.inputValue(),await ts.inputValue()],["3","5"]);
      await rows(reader,3,5,other);
      console.log(JSON.stringify({lang,width,groupFilter:28,topicFilter:10,source:"GC-0051",trust:"source workbook bytes",original:true,scopedCsv:true,knownZero:true,suppression:true,languageRetention:true}));
      await c.close();
    }
    const c=await browser.newContext({viewport:{width:390,height:850}});
    await c.route("**/*",route=>{
      const u=new URL(route.request().url());
      if(u.origin!==base.origin)return route.abort();
      return u.pathname.endsWith("pses-2020-confirmed-equity-results.json")?route.fulfill({status:503}):route.continue();
    });
    const p=await c.newPage();
    await p.goto(new URL("equity-history/?lang=fr#pses-2020-equity",base).href);
    const r=p.locator("#pses-2020-equity");
    await r.getByText("Le tableau n’a pas pu être chargé.",{exact:false}).waitFor();
    assert(await r.locator("table").isHidden());
    assert(await r.locator("[data-p20-source]").isVisible());
    console.log("Fail-closed fallback keeps original workbook visible.");
    await c.close();
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
