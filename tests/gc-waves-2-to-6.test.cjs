"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

const WAVES = [
  ["wave2", "data/wave2-pses-2026-12/wave2-summary.json", 4],
  ["wave3", "data/wave3-psc-staffing-2026-12/wave3-summary.json", 4],
  ["wave4", "data/wave4-tbs-employers-2026-12/wave4-summary.json", 4],
  ["wave5", "data/wave5-silos-fte-2026-12/wave5-summary.json", 4],
  ["wave6", "data/wave6-historical-2026-12/wave6-summary.json", 4],
  ["wave7", "data/wave7-pdfs-html-2026-12/wave7-summary.json", 4],
  ["wave8", "data/wave8-pses-data-2026-12/wave8-summary.json", 3],
];

const FORBIDDEN_IDS = new Set([
  "GC-0515", // Spending DB (excluded by site policy)
  "GC-0460", // Vaccination data (excluded by site policy)
  "GC-0096", // Held SNPS 2018 edition discrepancy (use canonical GC-0084)
  "GC-0391", // Link-only per Dot ruling (likely 90.00% publisher error)
  "GC-0275", "GC-0276", // Held TBS dept x age EN/FR mismatch
  "GC-0279", "GC-0280", // Held TBS dept x FOL EN/FR mismatch
  "GC-0281", "GC-0282", // Held TBS dept x sex EN/FR mismatch
]);

test("Waves 2 to 8 summary JSONs, CSV outputs, suppression and policy guards", () => {
  let totalViews = 0;
  let totalSummaryRows = 0;

  for (const [waveKey, relPath, minViews] of WAVES) {
    const abs = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(abs), `Missing ${relPath}`);
    const raw = fs.readFileSync(abs, "utf8");
    assert.ok(!raw.includes("\u2014"), `Em dash found in ${relPath}`);
    assert.ok(!raw.includes("\ufffd"), `Replacement char U+FFFD found in ${relPath}`);

    const data = JSON.parse(raw);
    assert.equal(data.wave, waveKey);
    const views = Object.entries(data.views || {});
    assert.ok(views.length >= minViews, `${waveKey} should expose at least ${minViews} views`);

    for (const [vid, view] of views) {
      totalViews += 1;
      assert.ok(view.titleEn && view.titleFr, `${waveKey}:${vid} missing bilingual titles`);
      assert.ok(Array.isArray(view.cols) && view.cols.length >= 3, `${waveKey}:${vid} invalid cols`);
      assert.ok(Array.isArray(view.rows) && view.rows.length > 0, `${waveKey}:${vid} has no rows`);
      totalSummaryRows += view.rows.length;

      for (const sid of view.sourceIds || []) {
        assert.ok(!FORBIDDEN_IDS.has(sid), `Forbidden/held register ID ${sid} found in ${waveKey}:${vid}`);
        if (waveKey === "wave8") {
          assert.ok(sid !== "GC-0061" && sid !== "GC-0062", `Wave 8 must not duplicate PR #331 ${sid}`);
        }
      }

      if (view.csvPath) {
        const csvAbs = path.join(ROOT, view.csvPath);
        assert.ok(fs.existsSync(csvAbs), `Missing CSV ${view.csvPath} referenced by ${waveKey}:${vid}`);
        const csvText = fs.readFileSync(csvAbs, "utf8");
        assert.ok(!csvText.includes("\u2014"), `Em dash found in ${view.csvPath}`);
        assert.ok(!csvText.includes("\ufffd"), `U+FFFD found in ${view.csvPath}`);
        assert.ok(!csvText.includes(",9999,"), `Unscrubbed 9999 sentinel in ${view.csvPath}`);
        const lines = csvText.trim().split("\n");
        assert.ok(lines.length > 1, `CSV ${view.csvPath} is empty`);
        if (view.csvPath.includes("employment-only-fte")) {
          assert.ok(!csvText.toLowerCase().includes("spending"), "FTE CSV must never include spending columns");
        }
      }
    }
  }

  assert.ok(totalViews >= 35, `Expected at least 35 views across Waves 2-8, got ${totalViews}`);
  assert.ok(totalSummaryRows >= 2000, `Expected substantial summary rows, got ${totalSummaryRows}`);

  const deptIdxPath = path.join(ROOT, "data/waves-dept-index.json");
  assert.ok(fs.existsSync(deptIdxPath), "Missing data/waves-dept-index.json");
  const deptIdx = JSON.parse(fs.readFileSync(deptIdxPath, "utf8"));
  const orgKeys = Object.keys(deptIdx.orgs || {});
  assert.ok(orgKeys.length >= 70, `Expected >= 70 organizations in waves-dept-index.json, got ${orgKeys.length}`);
});

test("Shared gc-waves-evidence.js guards suppression, CSV injection and dark mode", () => {
  const js = fs.readFileSync(path.join(ROOT, "assets/gc-waves-evidence.js"), "utf8");
  assert.ok(!js.includes("\u2014"), "Em dash found in gc-waves-evidence.js");
  assert.ok(js.includes("Suppressed / unpublished"), "Missing EN suppression label");
  assert.ok(js.includes("Supprimé / non publié"), "Missing FR suppression label");
  assert.ok(js.includes('role="region"'), "Missing accessible table scroll region");
  assert.ok(js.includes("@container"), "Missing responsive @container table layout");
  assert.ok(js.includes("html[data-theme='dark']"), "Missing dark-mode tokens");
});
