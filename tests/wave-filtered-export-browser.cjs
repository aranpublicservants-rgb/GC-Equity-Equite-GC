"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const asset = "assets/gc-waves-evidence.js";
const summary = "data/wave5-silos-fte-2026-12/wave5-summary.json";
const html = lang => '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="evidence" class="gce-wave-mount" data-gce-wave="wave5" data-gce-views="infobase_historical_fiscal_fte"></section></main><script src="/'+asset+'" defer></script></html>';
(async () => {
  const json = JSON.parse(await fs.readFile(path.join(root, summary), "utf8"));
  const source = json.views.infobase_historical_fiscal_fte;
  const browser = await chromium.launch({headless:true});
  try {
    for (const lang of ["en","fr"]) for (const width of [390,1280]) {
      const ctx = await browser.newContext({viewport:{width,height:850},acceptDownloads:true});
      try {
        const page = await ctx.newPage();
        await page.route("http://gce.test/**", async route => {
          const p = new URL(route.request().url()).pathname.slice(1);
          if (!p) return route.fulfill({contentType:"text/html",body:html(lang)});
          if (p===asset || p===summary) return route.fulfill({contentType:p===asset?"text/javascript":"application/json",body:await fs.readFile(path.join(root,p))});
          return route.abort();
        });
        await page.goto("http://gce.test/");
        const panel=page.locator("#evidence"), table=panel.locator("table");
        await table.waitFor({state:"visible"});
        const year=panel.getByLabel(lang==="fr"?"Exercice":"Fiscal year",{exact:true});
        const org=panel.getByLabel(lang==="fr"?"Organisme":"Organization",{exact:true});
        await year.selectOption("2018-2019");
        await org.selectOption("__all__");
        const expected=source.rows.filter(r=>r[1]==="2018-2019");
        assert.ok(expected.length>10);
        const displayed=await table.locator("tbody tr").count();
        if(width===390) assert.ok(displayed<expected.length,"phone display must be shorter than filtered export");
        const button=panel.getByRole("button",{name:lang==="fr"?"Télécharger les lignes filtrées (CSV)":"Download filtered rows (CSV)",exact:true});
        const allLink=panel.getByRole("link",{name:lang==="fr"?"Télécharger le jeu de données complet (CSV)":"Download entire dataset (CSV)",exact:true});
        assert.ok((await allLink.getAttribute("href")).endsWith(source.csvPath));
        const getDownload=async () => {
          const [download]=await Promise.all([page.waitForEvent("download"),button.click()]);
          const file=await download.path();
          return (await fs.readFile(file,"utf8")).replace(/^\ufeff/,"").trimEnd().split(/\r?\n/);
        };
        const csv=await getDownload();
        assert.equal(csv.length,expected.length+1,"all matching rows, not only visible rows");
        await org.selectOption("Canada Border Services Agency");
        const one=await getDownload();
        assert.equal(one.length,2);
        assert.ok(one[1].includes(lang==="fr"?"Agence des services frontaliers du Canada":"Canada Border Services Agency"));
        assert.ok(one[1].includes('"13963","13956"'));
        assert.ok(one[1].includes("GC-0366/GC-0367"));
        console.log("Verified shared filtered CSV:",lang,width);
      } finally { await ctx.close(); }
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
